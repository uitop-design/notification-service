import { Injectable } from '@nestjs/common';
import { UniqueViolationError } from 'objection';
import type { Channel } from '../channels/channel';
import { AppError } from '../common/app-error';
import { extractVariables, missingVariables, render, type TemplateVariables } from './render';
import { Template } from './template.model';
import type {
  CreateTemplateInput,
  ListTemplatesQuery,
  UpdateTemplateInput,
} from './templates.schemas';

export interface RenderedTemplate {
  subject: string | null;
  body: string;
  missing: string[];
}

@Injectable()
export class TemplatesService {
  async list(query: ListTemplatesQuery): Promise<Template[]> {
    const builder = Template.query().orderBy(['key', 'channel']);
    if (query.channel) builder.where('channel', query.channel);
    if (query.key) builder.where('key', query.key);
    return await builder;
  }

  async get(id: string): Promise<Template> {
    const template = await Template.query().findById(id);
    if (!template) throw AppError.notFound('Template', id);
    return template;
  }

  /** Templates sharing a key, one per channel, optionally limited to some channels. */
  async findByKey(key: string, channels?: Channel[]): Promise<Template[]> {
    const builder = Template.query().where('key', key).orderBy('channel');
    if (channels?.length) builder.whereIn('channel', channels);
    const templates = await builder;
    if (templates.length === 0) {
      const scope = channels?.length ? ` for ${channels.join(', ')}` : '';
      throw new AppError(404, 'TEMPLATE_NOT_FOUND', `No template "${key}"${scope}`);
    }
    return templates;
  }

  async create(input: CreateTemplateInput): Promise<Template> {
    try {
      return await Template.query().insert({
        key: input.key,
        channel: input.channel,
        priority: input.priority,
        subject: input.subject ?? null,
        body: input.body,
        variables: extractVariables(input.subject, input.body),
      });
    } catch (error) {
      if (error instanceof UniqueViolationError) {
        throw AppError.conflict(
          'TEMPLATE_EXISTS',
          `Template "${input.key}" already exists for ${input.channel}`,
        );
      }
      throw error;
    }
  }

  async update(id: string, input: UpdateTemplateInput): Promise<Template> {
    const template = await this.get(id);
    const subject = input.subject === undefined ? template.subject : input.subject;
    const body = input.body ?? template.body;
    if (template.channel === 'email' && !subject) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Email templates need a subject');
    }
    return template.$query().patchAndFetch({
      priority: input.priority ?? template.priority,
      subject,
      body,
      variables: extractVariables(subject, body),
    });
  }

  render(template: Template, variables: TemplateVariables): RenderedTemplate {
    return {
      subject: template.subject ? render(template.subject, variables) : null,
      body: render(template.body, variables),
      missing: missingVariables(template.variables, variables),
    };
  }
}
