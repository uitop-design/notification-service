import { z } from 'zod';
import { CHANNELS } from '../channels/channel';
import { paginationSchema } from '../common/pagination';
import { templateKeySchema, variablesSchema } from '../templates/templates.schemas';
import { NOTIFICATION_STATUSES } from './notification.model';

export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(8, 'Idempotency-Key must be at least 8 characters')
  .max(200)
  .regex(/^[\w.:-]+$/, 'Idempotency-Key may contain letters, digits, "_", "-", "." and ":"');

export const createNotificationSchema = z.object({
  recipientId: z.uuid(),
  template: templateKeySchema,
  channels: z
    .array(z.enum(CHANNELS))
    .min(1)
    .refine((list) => new Set(list).size === list.length, 'Channels must be unique')
    .optional(),
  variables: variablesSchema,
});

export const listNotificationsSchema = paginationSchema.extend({
  recipientId: z.uuid().optional(),
  channel: z.enum(CHANNELS).optional(),
  status: z.enum(NOTIFICATION_STATUSES).optional(),
});

export type CreateNotificationInput = z.infer<typeof createNotificationSchema>;
export type ListNotificationsQuery = z.infer<typeof listNotificationsSchema>;
