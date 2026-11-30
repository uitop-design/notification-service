import { Module } from '@nestjs/common';
import { ChannelsModule } from '../channels/channels.module';
import { DeliveriesController } from './deliveries.controller';
import { DeliveriesService } from './deliveries.service';
import { DeliveryQueue } from './delivery.queue';
import { DeliveryWorker } from './delivery.worker';

@Module({
  imports: [ChannelsModule],
  controllers: [DeliveriesController],
  providers: [DeliveryQueue, DeliveryWorker, DeliveriesService],
  exports: [DeliveryQueue],
})
export class DeliveryModule {}
