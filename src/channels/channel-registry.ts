import { Injectable } from '@nestjs/common';
import type { Channel, ChannelAdapter } from './channel';
import { EmailAdapter } from './email.adapter';
import { SmsAdapter } from './sms.adapter';
import { WebhookAdapter } from './webhook.adapter';

@Injectable()
export class ChannelRegistry {
  private readonly adapters: ReadonlyMap<Channel, ChannelAdapter>;

  constructor(email: EmailAdapter, sms: SmsAdapter, webhook: WebhookAdapter) {
    this.adapters = new Map<Channel, ChannelAdapter>(
      [email, sms, webhook].map((adapter) => [adapter.channel, adapter]),
    );
  }

  get(channel: Channel): ChannelAdapter {
    const adapter = this.adapters.get(channel);
    if (!adapter) throw new Error(`No adapter registered for channel ${channel}`);
    return adapter;
  }
}
