# Notification Service

A small backend that sends notifications to people through email, SMS and webhooks. Callers pick a
template and a recipient. The service renders the message for each channel, respects the
recipient's preferences and quiet hours, and delivers through a queue with retries. Messages that
keep failing go to a dead-letter list.

## Features

- Templates with `{{variable}}` placeholders, one per channel under a shared key, plus a preview endpoint
- Channels: email, SMS and webhook. Each one is an adapter behind a single interface (delivery is simulated)
- Recipient preferences: switch channels on or off per recipient
- Quiet hours in the recipient's time zone. Email and SMS wait until the window ends, critical templates skip the wait
- BullMQ delivery queue with exponential backoff retries
- Dead-letter list for permanent failures and used-up retries, with a requeue endpoint
- `Idempotency-Key` header on `POST /notifications`, so a retried request does not send twice
- Delivery log of every attempt with filters (recipient, channel, outcome, error code, time range)
- Swagger UI at `/docs`, generated from the same Zod schemas that validate requests

## Stack

- NestJS 11, TypeScript (strict)
- PostgreSQL + Knex (migrations and seeds in TypeScript) + Objection.js
- Redis + BullMQ: delivery queue, delayed jobs, retries
- Zod for request and env validation, Swagger (OpenAPI 3)
- Biome for lint and format

## Setup

```bash
cp .env.example .env
docker compose up -d
npm install
npm run db:migrate
npm run db:seed
npm run dev              # API on http://localhost:3000, Swagger on /docs
```

Send a notification to a seeded recipient:

```bash
curl -X POST http://localhost:3000/notifications \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: order-A-30001-shipped' \
  -d '{
    "recipientId": "0b6f1c52-3a8e-4f43-9a51-1c2d7e9b4a01",
    "template": "order.shipped",
    "variables": { "firstName": "Maya", "orderNumber": "A-30001", "trackingUrl": "https://track.example/A-30001" }
  }'
```

Other scripts: `npm run build`, `npm start`, `npm run typecheck`, `npm run lint`, `npm run db:rollback`.

## Environment

| Variable                 | Default                                                 | Description                                       |
| ------------------------ | ------------------------------------------------------- | ------------------------------------------------- |
| `PORT`                   | `3000`                                                  | HTTP port                                         |
| `DATABASE_URL`           | `postgres://notify:notify@localhost:5432/notifications` | PostgreSQL connection string                      |
| `REDIS_URL`              | `redis://localhost:6379`                                | Redis for BullMQ                                  |
| `POSTGRES_PORT`          | `5432`                                                  | Host port used by `docker compose`                |
| `REDIS_PORT`             | `6379`                                                  | Host port used by `docker compose`                |
| `RETRY_MAX_ATTEMPTS`     | `5`                                                     | Delivery attempts per notification (1-10)         |
| `RETRY_BASE_DELAY_MS`    | `2000`                                                  | First retry delay, doubled for every next attempt |
| `SIMULATED_FAILURE_RATE` | `0.1`                                                   | Share of sends that fail for a temporary reason   |
| `WORKER_CONCURRENCY`     | `5`                                                     | Jobs processed in parallel                        |
| `IDEMPOTENCY_TTL_HOURS`  | `24`                                                    | How long an idempotency key is remembered         |
| `WEBHOOK_SIGNING_SECRET` | -                                                       | HMAC secret for webhook signatures                |

## Channels and adapters

Every channel implements one interface:

```ts
interface ChannelAdapter {
  readonly channel: 'email' | 'sms' | 'webhook';
  send(message: OutboundMessage): Promise<DeliveryReceipt>;
}
```

`ChannelRegistry` maps a channel to its adapter. The worker only talks to the registry, so a real
provider (SES, Twilio, an HTTP client) replaces a simulated one without touching the delivery code.
Adapters throw `DeliveryError(code, message, retryable)`. The `retryable` flag decides what
happens next.

The simulated adapters add network latency, fail at `SIMULATED_FAILURE_RATE`, and react to test
addresses so each path can be tried by hand:

| Channel | Address                 | Result                                           |
| ------- | ----------------------- | ------------------------------------------------ |
| email   | `*@bounce.test`         | `MAILBOX_NOT_FOUND`, permanent                   |
| email   | `*@flaky.test`          | `SMTP_TEMPORARY` on attempts 1-2, then delivered |
| sms     | number ending in `0000` | `UNREACHABLE_NUMBER`, permanent                  |
| sms     | body over 6 segments    | `MESSAGE_TOO_LONG`, permanent                    |
| webhook | host `down.test`        | `HTTP_503`, temporary                            |
| webhook | host `gone.test`        | `HTTP_410`, permanent                            |

The webhook adapter builds the signed request a real sender would POST
(`X-Signature: t=<unix>,v1=<hmac-sha256 of "t.body">`).

The recipient's address for a channel comes from the profile (`email`, `phone`, `webhookUrl`).
If the address is missing, the notification is stored as `skipped` with reason `NO_ADDRESS`.

## Retry and dead-letter policy

Notification status flow:

```
queued | scheduled -> sending -> delivered
                         |
                         +-> retrying -> sending ...
                         +-> dead (dead-letter list)
skipped  (opted out or no address, never queued)
```

- Each notification is one BullMQ job. The notification id is the job id, so the same
  notification cannot be queued twice.
- Temporary failures are retried with exponential backoff: `RETRY_BASE_DELAY_MS * 2^(n-1)`.
  With the defaults: 2s, 4s, 8s, 16s, five attempts in total. `nextAttemptAt` on the
  notification shows when the next try happens.
- Permanent failures (`retryable: false`) skip the remaining attempts.
- When attempts run out or the failure is permanent, the notification becomes `dead` and a row is
  added to `dead_letters` with the last error code and message. The job ends with BullMQ's
  `UnrecoverableError`.
- `POST /dead-letters/:id/requeue` gives the notification a fresh set of attempts. The attempt
  counter keeps growing, so the delivery log reads as one history. Each dead letter can be
  requeued once.
- Every attempt, successful or not, is written to `delivery_attempts` with its duration, provider
  message id or error code.

## Quiet hours

Recipients can set a window such as `22:00` to `07:00`. The window is read in the recipient's IANA
time zone and may cross midnight.

- If an email or SMS is created inside the window, it is stored as `scheduled` with
  `scheduledFor` set to the end of the window, and the job is delayed until then.
- Webhooks are machine-to-machine and ignore quiet hours.
- Templates with `priority: "critical"` (password resets, security alerts) ignore quiet hours.
- Channel opt-outs are checked first. An opted-out channel is `skipped` with reason `OPTED_OUT`.

```bash
curl -X PUT http://localhost:3000/recipients/<id>/preferences \
  -H 'Content-Type: application/json' \
  -d '{ "channels": { "sms": false }, "quietHours": { "start": "22:00", "end": "07:00" } }'
```

## Idempotency

`POST /notifications` accepts an optional `Idempotency-Key` header (8-200 characters).

- The key is saved with a SHA-256 hash of the request body (keys sorted) and the ids of the
  notifications it created. It is kept for `IDEMPOTENCY_TTL_HOURS`.
- Same key and same body: no new notifications. The first result comes back again with
  `Idempotent-Replayed: true`.
- Same key and a different body: `409 IDEMPOTENCY_KEY_REUSED`.
- The key is claimed in the same transaction that inserts the notifications. If two identical
  requests arrive together, the second waits for the first to commit and then replays its result.

## API

| Method | Path                          | Body / query                                                                    |
| ------ | ----------------------------- | ------------------------------------------------------------------------------- |
| POST   | `/notifications`              | `{ recipientId, template, channels?, variables }`, header `Idempotency-Key`     |
| GET    | `/notifications`              | `?recipientId&channel&status&limit&offset`                                      |
| GET    | `/notifications/:id`          | Notification with its delivery attempts                                         |
| GET    | `/deliveries`                 | `?notificationId&recipientId&channel&outcome&errorCode&from&to&limit&offset`    |
| GET    | `/dead-letters`               | `?channel&errorCode&includeRequeued&limit&offset`                               |
| POST   | `/dead-letters/:id/requeue`   | -                                                                               |
| GET    | `/templates`                  | `?channel&key`                                                                  |
| POST   | `/templates`                  | `{ key, channel, priority?, subject?, body }`                                   |
| GET    | `/templates/:id`              | -                                                                               |
| PATCH  | `/templates/:id`              | `{ priority?, subject?, body? }`                                                |
| POST   | `/templates/:id/preview`      | `{ variables }`                                                                 |
| GET    | `/recipients`                 | `?search&limit&offset`                                                          |
| POST   | `/recipients`                 | `{ externalId, name, email?, phone?, webhookUrl?, timezone? }`                  |
| GET    | `/recipients/:id`             | -                                                                               |
| PATCH  | `/recipients/:id`             | `{ name?, email?, phone?, webhookUrl?, timezone? }`                             |
| PUT    | `/recipients/:id/preferences` | `{ channels: { email?, sms?, webhook? }, quietHours?: { start, end } \| null }` |
| GET    | `/health`                     | Database check and queue counts                                                 |

Errors use one shape: `{ "error": { "code", "message", "details?" } }`. Codes include
`VALIDATION_ERROR` (400), `*_NOT_FOUND` (404), `TEMPLATE_EXISTS`, `RECIPIENT_EXISTS`,
`IDEMPOTENCY_KEY_REUSED`, `ALREADY_REQUEUED` (409) and `MISSING_VARIABLES` (422).

## Project structure

```
db/
  migrations/          Knex migrations (TypeScript)
  seeds/               demo recipients, templates and delivery history
scripts/               migrate and seed runners
src/
  channels/            adapter interface, email/sms/webhook adapters, registry
  common/              errors, Zod pipe, OpenAPI helper, pagination
  config/              env validation
  database/            Knex + Objection setup
  dead-letters/        dead-letter list and requeue
  delivery/            queue, worker, retry policy, delivery log
  health/
  notifications/       create/list, idempotency
  recipients/          profiles, preferences, quiet hours
  templates/           templates and rendering
```
