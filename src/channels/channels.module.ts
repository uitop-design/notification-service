import { Module } from '@nestjs/common';
import { ChannelRegistry } from './channel-registry';
import { DeliverySimulator } from './delivery-simulator';
import { EmailAdapter } from './email.adapter';
import { SmsAdapter } from './sms.adapter';
import { WebhookAdapter } from './webhook.adapter';

@Module({
  providers: [DeliverySimulator, EmailAdapter, SmsAdapter, WebhookAdapter, ChannelRegistry],
  exports: [ChannelRegistry],
})
export class ChannelsModule {}
