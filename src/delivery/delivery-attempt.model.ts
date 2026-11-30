import { Model } from 'objection';
import type { Channel } from '../channels/channel';

export const DELIVERY_OUTCOMES = ['delivered', 'failed'] as const;
export type DeliveryOutcome = (typeof DELIVERY_OUTCOMES)[number];

export class DeliveryAttempt extends Model {
  static override tableName = 'delivery_attempts';

  id!: string;
  notificationId!: string;
  recipientId!: string;
  channel!: Channel;
  attempt!: number;
  outcome!: DeliveryOutcome;
  providerMessageId!: string | null;
  errorCode!: string | null;
  errorMessage!: string | null;
  durationMs!: number;
  createdAt!: Date;
}
