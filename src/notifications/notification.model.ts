import { Model, type RelationMappings } from 'objection';
import type { Channel, Priority } from '../channels/channel';
import { DeliveryAttempt } from '../delivery/delivery-attempt.model';
import type { TemplateVariables } from '../templates/render';

export const NOTIFICATION_STATUSES = [
  'queued',
  'scheduled',
  'sending',
  'retrying',
  'delivered',
  'skipped',
  'dead',
] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export const SKIP_REASONS = ['OPTED_OUT', 'NO_ADDRESS'] as const;
export type SkipReason = (typeof SKIP_REASONS)[number];

/** Statuses after which the worker leaves a notification alone. */
export const FINAL_STATUSES: readonly NotificationStatus[] = ['delivered', 'skipped', 'dead'];

export class Notification extends Model {
  static override tableName = 'notifications';
  static override jsonAttributes = ['variables'];

  id!: string;
  recipientId!: string;
  templateId!: string;
  channel!: Channel;
  priority!: Priority;
  status!: NotificationStatus;
  destination!: string | null;
  subject!: string | null;
  body!: string;
  variables!: TemplateVariables;
  attempts!: number;
  maxAttempts!: number;
  skipReason!: SkipReason | null;
  lastError!: string | null;
  idempotencyKey!: string | null;
  scheduledFor!: Date | null;
  nextAttemptAt!: Date | null;
  deliveredAt!: Date | null;
  createdAt!: Date;
  updatedAt!: Date;
  deliveryAttempts?: DeliveryAttempt[];

  static override get relationMappings(): RelationMappings {
    return {
      deliveryAttempts: {
        relation: Model.HasManyRelation,
        modelClass: DeliveryAttempt,
        join: { from: 'notifications.id', to: 'delivery_attempts.notificationId' },
      },
    };
  }

  override $beforeUpdate(): void {
    this.updatedAt = new Date();
  }
}
