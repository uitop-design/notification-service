import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { type Job, UnrecoverableError, Worker } from 'bullmq';
import { DeliveryError } from '../channels/channel';
import { ChannelRegistry } from '../channels/channel-registry';
import { ENV, type Env } from '../config/env';
import { DeadLetter } from '../dead-letters/dead-letter.model';
import { FINAL_STATUSES, Notification } from '../notifications/notification.model';
import { DELIVERY_QUEUE_NAME, type DeliveryJobData, DeliveryQueue } from './delivery.queue';
import { DeliveryAttempt } from './delivery-attempt.model';
import { redisConnection } from './redis-connection';
import { backoffDelayMs } from './retry-policy';

@Injectable()
export class DeliveryWorker implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(DeliveryWorker.name);
  private worker?: Worker<DeliveryJobData>;

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly channels: ChannelRegistry,
    private readonly deliveryQueue: DeliveryQueue,
  ) {}

  onApplicationBootstrap(): void {
    this.worker = new Worker<DeliveryJobData>(DELIVERY_QUEUE_NAME, (job) => this.process(job), {
      connection: redisConnection(this.env.REDIS_URL),
      concurrency: this.env.WORKER_CONCURRENCY,
    });
    this.worker.on('error', (error) => this.logger.error(`Worker error: ${error.message}`));
  }

  async onApplicationShutdown(): Promise<void> {
    await this.worker?.close();
  }

  async process(job: Job<DeliveryJobData>): Promise<void> {
    const notification = await Notification.query().findById(job.data.notificationId);
    if (!notification || FINAL_STATUSES.includes(notification.status)) return;
    if (!notification.destination) {
      throw new UnrecoverableError(`Notification ${notification.id} has no destination`);
    }

    const attempt = notification.attempts + 1;
    await notification
      .$query()
      .patch({ status: 'sending', attempts: attempt, nextAttemptAt: null });

    const startedAt = Date.now();
    try {
      const receipt = await this.channels.get(notification.channel).send({
        notificationId: notification.id,
        channel: notification.channel,
        destination: notification.destination,
        subject: notification.subject,
        body: notification.body,
        attempt,
      });
      await Notification.transaction(async (trx) => {
        await DeliveryAttempt.query(trx).insert({
          notificationId: notification.id,
          recipientId: notification.recipientId,
          channel: notification.channel,
          attempt,
          outcome: 'delivered',
          providerMessageId: receipt.providerMessageId,
          durationMs: Date.now() - startedAt,
        });
        await notification
          .$query(trx)
          .patch({ status: 'delivered', deliveredAt: new Date(), lastError: null });
      });
    } catch (error) {
      await this.handleFailure(job, notification, attempt, Date.now() - startedAt, error);
    }
  }

  private async handleFailure(
    job: Job<DeliveryJobData>,
    notification: Notification,
    attempt: number,
    durationMs: number,
    error: unknown,
  ): Promise<never> {
    const failure =
      error instanceof DeliveryError
        ? error
        : new DeliveryError(
            'ADAPTER_ERROR',
            error instanceof Error ? error.message : String(error),
            true,
          );
    const jobAttempts = job.opts.attempts ?? 1;
    const exhausted = job.attemptsMade + 1 >= jobAttempts;
    const goesDead = !failure.retryable || exhausted;

    await Notification.transaction(async (trx) => {
      await DeliveryAttempt.query(trx).insert({
        notificationId: notification.id,
        recipientId: notification.recipientId,
        channel: notification.channel,
        attempt,
        outcome: 'failed',
        errorCode: failure.code,
        errorMessage: failure.message,
        durationMs,
      });
      if (goesDead) {
        await notification.$query(trx).patch({ status: 'dead', lastError: failure.message });
        await DeadLetter.query(trx).insert({
          notificationId: notification.id,
          channel: notification.channel,
          errorCode: failure.code,
          errorMessage: failure.message,
          attempts: attempt,
        });
      } else {
        const delay = backoffDelayMs(job.attemptsMade + 1, this.deliveryQueue.policy);
        await notification.$query(trx).patch({
          status: 'retrying',
          lastError: failure.message,
          nextAttemptAt: new Date(Date.now() + delay),
        });
      }
    });

    if (goesDead) {
      this.logger.warn(`Notification ${notification.id} dead-lettered: ${failure.code}`);
      throw new UnrecoverableError(failure.message);
    }
    throw failure;
  }
}
