import { Model } from 'objection';
import type { Channel, Priority } from '../channels/channel';

export class Template extends Model {
  static override tableName = 'templates';
  static override jsonAttributes = ['variables'];

  id!: string;
  key!: string;
  channel!: Channel;
  priority!: Priority;
  subject!: string | null;
  body!: string;
  variables!: string[];
  createdAt!: Date;
  updatedAt!: Date;

  override $beforeUpdate(): void {
    this.updatedAt = new Date();
  }
}
