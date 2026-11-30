import { Model } from 'objection';

export class IdempotencyKey extends Model {
  static override tableName = 'idempotency_keys';
  static override idColumn = 'key';
  static override jsonAttributes = ['notificationIds'];

  key!: string;
  requestHash!: string;
  notificationIds!: string[];
  createdAt!: Date;
  expiresAt!: Date;
}
