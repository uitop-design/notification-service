import { Model } from 'objection';
import type { Channel } from '../channels/channel';

export class DeadLetter extends Model {
  static override tableName = 'dead_letters';

  id!: string;
  notificationId!: string;
  channel!: Channel;
  errorCode!: string;
  errorMessage!: string;
  attempts!: number;
  createdAt!: Date;
  requeuedAt!: Date | null;
}
