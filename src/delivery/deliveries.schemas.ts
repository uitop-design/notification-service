import { z } from 'zod';
import { CHANNELS } from '../channels/channel';
import { paginationSchema } from '../common/pagination';
import { DELIVERY_OUTCOMES } from './delivery-attempt.model';

export const deliveryLogQuerySchema = paginationSchema
  .extend({
    notificationId: z.uuid().optional(),
    recipientId: z.uuid().optional(),
    channel: z.enum(CHANNELS).optional(),
    outcome: z.enum(DELIVERY_OUTCOMES).optional(),
    errorCode: z.string().min(1).max(60).optional(),
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
  })
  .refine((q) => !q.from || !q.to || new Date(q.from) <= new Date(q.to), {
    path: ['to'],
    message: '"to" must not be before "from"',
  });

export type DeliveryLogQuery = z.infer<typeof deliveryLogQuerySchema>;
