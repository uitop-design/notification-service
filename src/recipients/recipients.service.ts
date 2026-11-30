import { Injectable } from '@nestjs/common';
import { type TransactionOrKnex, UniqueViolationError } from 'objection';
import { CHANNELS } from '../channels/channel';
import { AppError } from '../common/app-error';
import type { Page } from '../common/pagination';
import { Recipient, RecipientPreference } from './recipient.model';
import type {
  CreateRecipientInput,
  ListRecipientsQuery,
  PreferencesInput,
  UpdateRecipientInput,
} from './recipients.schemas';

@Injectable()
export class RecipientsService {
  async list(query: ListRecipientsQuery): Promise<Page<Recipient>> {
    const builder = Recipient.query().withGraphFetched('preferences').orderBy('name');
    if (query.search) {
      const term = `%${query.search}%`;
      builder.where((q) => q.whereILike('name', term).orWhereILike('externalId', term));
    }
    const { results, total } = await builder.page(
      Math.floor(query.offset / query.limit),
      query.limit,
    );
    return { items: results, total, limit: query.limit, offset: query.offset };
  }

  async get(id: string, trx?: TransactionOrKnex): Promise<Recipient> {
    const recipient = await Recipient.query(trx).findById(id).withGraphFetched('preferences');
    if (!recipient) throw AppError.notFound('Recipient', id);
    return recipient;
  }

  async create(input: CreateRecipientInput): Promise<Recipient> {
    try {
      const recipient = await Recipient.query().insert({
        externalId: input.externalId,
        name: input.name,
        email: input.email ?? null,
        phone: input.phone ?? null,
        webhookUrl: input.webhookUrl ?? null,
        timezone: input.timezone,
      });
      return this.get(recipient.id);
    } catch (error) {
      if (error instanceof UniqueViolationError) {
        throw AppError.conflict(
          'RECIPIENT_EXISTS',
          `Recipient with externalId "${input.externalId}" already exists`,
        );
      }
      throw error;
    }
  }

  async update(id: string, input: UpdateRecipientInput): Promise<Recipient> {
    const recipient = await this.get(id);
    await recipient.$query().patch(input);
    return this.get(id);
  }

  async setPreferences(id: string, input: PreferencesInput): Promise<Recipient> {
    await Recipient.transaction(async (trx) => {
      const recipient = await this.get(id, trx);
      for (const channel of CHANNELS) {
        const enabled = input.channels[channel];
        if (enabled === undefined) continue;
        await RecipientPreference.query(trx)
          .insert({ recipientId: id, channel, enabled, updatedAt: new Date() })
          .onConflict(['recipientId', 'channel'])
          .merge(['enabled', 'updatedAt']);
      }
      if (input.quietHours !== undefined) {
        await recipient.$query(trx).patch({
          quietHoursStart: input.quietHours?.start ?? null,
          quietHoursEnd: input.quietHours?.end ?? null,
        });
      }
    });
    return this.get(id);
  }
}
