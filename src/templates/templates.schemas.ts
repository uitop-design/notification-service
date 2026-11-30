import { z } from 'zod';
import { CHANNELS, PRIORITIES } from '../channels/channel';

export const templateKeySchema = z
  .string()
  .min(2)
  .max(100)
  .regex(/^[a-z0-9]+(?:[._-][a-z0-9]+)*$/, 'Use lowercase words joined by ".", "_" or "-"');

export const variablesSchema = z
  .record(
    z.string().regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/),
    z.union([z.string(), z.number(), z.boolean()]),
  )
  .default({});

const templateFields = {
  priority: z.enum(PRIORITIES).default('normal'),
  subject: z.string().min(1).max(300).nullable().optional(),
  body: z.string().min(1).max(5000),
};

export const createTemplateSchema = z
  .object({ key: templateKeySchema, channel: z.enum(CHANNELS), ...templateFields })
  .refine((t) => t.channel !== 'email' || Boolean(t.subject), {
    path: ['subject'],
    message: 'Email templates need a subject',
  });

export const updateTemplateSchema = z
  .object({
    priority: templateFields.priority.optional(),
    subject: templateFields.subject,
    body: templateFields.body.optional(),
  })
  .refine((t) => Object.values(t).some((v) => v !== undefined), 'Nothing to update');

export const listTemplatesSchema = z.object({
  channel: z.enum(CHANNELS).optional(),
  key: templateKeySchema.optional(),
});

export const previewTemplateSchema = z.object({ variables: variablesSchema });

export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;
export type ListTemplatesQuery = z.infer<typeof listTemplatesSchema>;
export type PreviewTemplateInput = z.infer<typeof previewTemplateSchema>;
