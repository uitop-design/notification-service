import { z } from 'zod';
import { CHANNELS } from '../channels/channel';
import { isValidTimezone } from './quiet-hours';

const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24h HH:MM');

const contactFields = {
  name: z.string().trim().min(1).max(200),
  email: z.email().max(320).nullable().optional(),
  phone: z
    .string()
    .regex(/^\+[1-9]\d{6,14}$/, 'Use E.164 format, e.g. +4915112345678')
    .nullable()
    .optional(),
  webhookUrl: z
    .url({ protocol: /^https?$/ })
    .max(2048)
    .nullable()
    .optional(),
  timezone: z.string().refine(isValidTimezone, 'Unknown IANA time zone').default('UTC'),
};

export const createRecipientSchema = z.object({
  externalId: z.string().trim().min(1).max(120),
  ...contactFields,
});

export const updateRecipientSchema = z
  .object({
    name: contactFields.name.optional(),
    email: contactFields.email,
    phone: contactFields.phone,
    webhookUrl: contactFields.webhookUrl,
    timezone: z.string().refine(isValidTimezone, 'Unknown IANA time zone').optional(),
  })
  .refine((r) => Object.values(r).some((v) => v !== undefined), 'Nothing to update');

export const preferencesSchema = z.object({
  channels: z.partialRecord(z.enum(CHANNELS), z.boolean()).default({}),
  quietHours: z
    .object({ start: clockTime, end: clockTime })
    .refine((q) => q.start !== q.end, 'Start and end must differ')
    .nullable()
    .optional(),
});

export const listRecipientsSchema = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export type CreateRecipientInput = z.infer<typeof createRecipientSchema>;
export type UpdateRecipientInput = z.infer<typeof updateRecipientSchema>;
export type PreferencesInput = z.infer<typeof preferencesSchema>;
export type ListRecipientsQuery = z.infer<typeof listRecipientsSchema>;
