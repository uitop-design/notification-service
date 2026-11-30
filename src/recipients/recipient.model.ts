import { Model, type RelationMappings } from 'objection';
import type { Channel } from '../channels/channel';

export class RecipientPreference extends Model {
  static override tableName = 'recipient_preferences';
  static override idColumn = ['recipientId', 'channel'];

  recipientId!: string;
  channel!: Channel;
  enabled!: boolean;
  updatedAt!: Date;
}

export class Recipient extends Model {
  static override tableName = 'recipients';

  id!: string;
  externalId!: string;
  name!: string;
  email!: string | null;
  phone!: string | null;
  webhookUrl!: string | null;
  timezone!: string;
  quietHoursStart!: string | null;
  quietHoursEnd!: string | null;
  createdAt!: Date;
  updatedAt!: Date;
  preferences?: RecipientPreference[];

  static override get relationMappings(): RelationMappings {
    return {
      preferences: {
        relation: Model.HasManyRelation,
        modelClass: RecipientPreference,
        join: { from: 'recipients.id', to: 'recipient_preferences.recipient_id' },
      },
    };
  }

  override $beforeUpdate(): void {
    this.updatedAt = new Date();
  }

  /** Where a message for the channel goes, or null when the recipient has no such address. */
  destinationFor(channel: Channel): string | null {
    switch (channel) {
      case 'email':
        return this.email;
      case 'sms':
        return this.phone;
      case 'webhook':
        return this.webhookUrl;
    }
  }

  /** Channels are on unless the recipient switched them off. */
  isChannelEnabled(channel: Channel): boolean {
    const preference = this.preferences?.find((p) => p.channel === channel);
    return preference?.enabled ?? true;
  }
}
