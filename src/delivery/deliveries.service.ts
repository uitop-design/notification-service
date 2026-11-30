import { Injectable } from '@nestjs/common';
import type { Page } from '../common/pagination';
import type { DeliveryLogQuery } from './deliveries.schemas';
import { DeliveryAttempt } from './delivery-attempt.model';

@Injectable()
export class DeliveriesService {
  async log(query: DeliveryLogQuery): Promise<Page<DeliveryAttempt>> {
    const builder = DeliveryAttempt.query().orderBy('createdAt', 'desc').orderBy('attempt', 'desc');

    if (query.notificationId) builder.where('notificationId', query.notificationId);
    if (query.recipientId) builder.where('recipientId', query.recipientId);
    if (query.channel) builder.where('channel', query.channel);
    if (query.outcome) builder.where('outcome', query.outcome);
    if (query.errorCode) builder.where('errorCode', query.errorCode);
    if (query.from) builder.where('createdAt', '>=', new Date(query.from));
    if (query.to) builder.where('createdAt', '<=', new Date(query.to));

    const { results, total } = await builder.range(query.offset, query.offset + query.limit - 1);
    return { items: results, total, limit: query.limit, offset: query.offset };
  }
}
