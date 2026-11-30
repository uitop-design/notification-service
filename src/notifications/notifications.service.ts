import { createHash } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import type { PartialModelObject } from 'objection';
import type { Channel } from '../channels/channel';
import { AppError } from '../common/app-error';
import type { Page } from '../common/pagination';
import { DeliveryQueue } from '../delivery/delivery.queue';
import { quietHoursDelayMs } from '../recipients/quiet-hours';
import type { Recipient } from '../recipients/recipient.model';
import { RecipientsService } from '../recipients/recipients.service';
import type { Template } from '../templates/template.model';
import { TemplatesService } from '../templates/templates.service';
import { IdempotencyService } from './idempotency.service';
import { Notification, type SkipReason } from './notification.model';
import type { CreateNotificationInput, ListNotificationsQuery } from './notifications.schemas';

export interface CreateNotificationsResult {
  replayed: boolean;
  notifications: Notification[];
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => [k, canonical(v)]);
    return Object.fromEntries(entries);
  }
  return value;
}

function requestHash(input: CreateNotificationInput): string {
  return createHash('sha256')
    .update(JSON.stringify(canonical(input)))
    .digest('hex');
}

/** Webhooks are machine-to-machine, so quiet hours only hold back email and SMS. */
const QUIET_HOURS_CHANNELS: readonly Channel[] = ['email', 'sms'];

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly recipients: RecipientsService,
    private readonly templates: TemplatesService,
    private readonly idempotency: IdempotencyService,
    private readonly deliveryQueue: DeliveryQueue,
  ) {}

  async create(
    input: CreateNotificationInput,
    idempotencyKey?: string,
  ): Promise<CreateNotificationsResult> {
    const hash = requestHash(input);
    if (idempotencyKey) {
      const lookup = await this.idempotency.lookup(idempotencyKey, hash);
      if (lookup.kind === 'replay') {
        return { replayed: true, notifications: await this.findMany(lookup.notificationIds) };
      }
    }

    const recipient = await this.recipients.get(input.recipientId);
    const templates = await this.templates.findByKey(input.template, input.channels);
    const now = new Date();
    const rows = templates.map((template) =>
      this.plan(recipient, template, input, now, idempotencyKey),
    );

    const created = await Notification.transaction(async (trx) => {
      if (idempotencyKey && !(await this.idempotency.claim(trx, idempotencyKey, hash))) {
        return null;
      }
      const inserted = await Notification.query(trx).insert(rows).returning('*');
      if (idempotencyKey) {
        await this.idempotency.complete(
          trx,
          idempotencyKey,
          inserted.map((n) => n.id),
        );
      }
      return inserted;
    });

    if (!created) {
      // A parallel request with the same key won the race; answer with its result.
      return this.create(input, idempotencyKey);
    }

    await this.enqueue(created);
    return { replayed: false, notifications: created };
  }

  async get(id: string): Promise<Notification> {
    const notification = await Notification.query()
      .findById(id)
      .withGraphFetched('deliveryAttempts(byAttempt)')
      .modifiers({ byAttempt: (q) => q.orderBy('attempt') });
    if (!notification) throw AppError.notFound('Notification', id);
    return notification;
  }

  async list(query: ListNotificationsQuery): Promise<Page<Notification>> {
    const builder = Notification.query().orderBy('createdAt', 'desc');
    if (query.recipientId) builder.where('recipientId', query.recipientId);
    if (query.channel) builder.where('channel', query.channel);
    if (query.status) builder.where('status', query.status);
    const { results, total } = await builder.range(query.offset, query.offset + query.limit - 1);
    return { items: results, total, limit: query.limit, offset: query.offset };
  }

  private plan(
    recipient: Recipient,
    template: Template,
    input: CreateNotificationInput,
    now: Date,
    idempotencyKey: string | undefined,
  ): PartialModelObject<Notification> {
    const rendered = this.templates.render(template, input.variables);
    if (rendered.missing.length > 0) {
      throw new AppError(
        422,
        'MISSING_VARIABLES',
        `Template "${template.key}" (${template.channel}) needs: ${rendered.missing.join(', ')}`,
        { channel: template.channel, missing: rendered.missing },
      );
    }

    const destination = recipient.destinationFor(template.channel);
    const skipReason = this.skipReason(recipient, template.channel, destination);
    const holdMs = skipReason ? 0 : this.quietHoursHold(recipient, template, now);

    return {
      recipientId: recipient.id,
      templateId: template.id,
      channel: template.channel,
      priority: template.priority,
      status: skipReason ? 'skipped' : holdMs > 0 ? 'scheduled' : 'queued',
      skipReason,
      destination,
      subject: rendered.subject,
      body: rendered.body,
      variables: input.variables,
      maxAttempts: this.deliveryQueue.policy.maxAttempts,
      scheduledFor: holdMs > 0 ? new Date(now.getTime() + holdMs) : null,
      idempotencyKey: idempotencyKey ?? null,
    };
  }

  private skipReason(
    recipient: Recipient,
    channel: Channel,
    destination: string | null,
  ): SkipReason | null {
    if (!recipient.isChannelEnabled(channel)) return 'OPTED_OUT';
    if (!destination) return 'NO_ADDRESS';
    return null;
  }

  /** Critical templates (password resets, security alerts) ignore quiet hours. */
  private quietHoursHold(recipient: Recipient, template: Template, now: Date): number {
    if (template.priority === 'critical' || !QUIET_HOURS_CHANNELS.includes(template.channel))
      return 0;
    if (!recipient.quietHoursStart || !recipient.quietHoursEnd) return 0;
    return quietHoursDelayMs(now, {
      start: recipient.quietHoursStart,
      end: recipient.quietHoursEnd,
      timezone: recipient.timezone,
    });
  }

  private async enqueue(notifications: Notification[]): Promise<void> {
    for (const notification of notifications) {
      if (notification.status === 'skipped') continue;
      const delay = notification.scheduledFor
        ? notification.scheduledFor.getTime() - Date.now()
        : 0;
      await this.deliveryQueue.enqueue(notification.id, delay);
    }
    this.logger.log(`Accepted ${notifications.length} notification(s)`);
  }

  private async findMany(ids: string[]): Promise<Notification[]> {
    if (ids.length === 0) return [];
    return Notification.query().findByIds(ids).orderBy('channel');
  }
}
