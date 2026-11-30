import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { Queue } from 'bullmq';
import { ENV, type Env } from '../config/env';
import { redisConnection } from './redis-connection';
import { deliveryJobOptions, type RetryPolicy } from './retry-policy';

export const DELIVERY_QUEUE_NAME = 'notification-delivery';

export interface DeliveryJobData {
  notificationId: string;
}

@Injectable()
export class DeliveryQueue implements OnApplicationShutdown {
  readonly queue: Queue<DeliveryJobData>;
  readonly policy: RetryPolicy;

  constructor(@Inject(ENV) env: Env) {
    this.queue = new Queue<DeliveryJobData>(DELIVERY_QUEUE_NAME, {
      connection: redisConnection(env.REDIS_URL),
    });
    this.policy = { maxAttempts: env.RETRY_MAX_ATTEMPTS, baseDelayMs: env.RETRY_BASE_DELAY_MS };
  }

  /**
   * One job per notification. The notification id doubles as job id, so a
   * repeated enqueue of the same notification is ignored by BullMQ.
   */
  async enqueue(notificationId: string, delayMs = 0, jobId = notificationId): Promise<void> {
    await this.queue.add(
      'deliver',
      { notificationId },
      deliveryJobOptions(jobId, delayMs, this.policy),
    );
  }

  async onApplicationShutdown(): Promise<void> {
    await this.queue.close();
  }
}
