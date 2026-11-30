import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { CHANNELS } from '../channels/channel';
import { AppError } from '../common/app-error';
import { type Page, paginationSchema } from '../common/pagination';
import { DeliveryQueue } from '../delivery/delivery.queue';
import { Notification } from '../notifications/notification.model';
import { DeadLetter } from './dead-letter.model';

export const listDeadLettersSchema = paginationSchema.extend({
  channel: z.enum(CHANNELS).optional(),
  errorCode: z.string().min(1).max(60).optional(),
  includeRequeued: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

export type ListDeadLettersQuery = z.infer<typeof listDeadLettersSchema>;

@Injectable()
export class DeadLettersService {
  constructor(private readonly deliveryQueue: DeliveryQueue) {}

  async list(query: ListDeadLettersQuery): Promise<Page<DeadLetter>> {
    const builder = DeadLetter.query().orderBy('createdAt', 'desc');
    if (!query.includeRequeued) builder.whereNull('requeuedAt');
    if (query.channel) builder.where('channel', query.channel);
    if (query.errorCode) builder.where('errorCode', query.errorCode);
    const { results, total } = await builder.range(query.offset, query.offset + query.limit - 1);
    return { items: results, total, limit: query.limit, offset: query.offset };
  }

  /**
   * Gives a dead notification a fresh round of attempts. The attempt counter on the
   * notification keeps growing, so the delivery log stays readable across rounds.
   */
  async requeue(id: string): Promise<Notification> {
    const notification = await DeadLetter.transaction(async (trx) => {
      const entry = await DeadLetter.query(trx).findById(id).forUpdate();
      if (!entry) throw AppError.notFound('Dead letter', id);
      if (entry.requeuedAt) {
        throw AppError.conflict('ALREADY_REQUEUED', `Dead letter ${id} was already requeued`);
      }
      await entry.$query(trx).patch({ requeuedAt: new Date() });
      return Notification.query(trx).patchAndFetchById(entry.notificationId, {
        status: 'queued',
        lastError: null,
        nextAttemptAt: null,
      });
    });

    await this.deliveryQueue.enqueue(notification.id, 0, `${notification.id}-r${Date.now()}`);
    return notification;
  }
}
