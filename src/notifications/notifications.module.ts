import { Module } from '@nestjs/common';
import { DeliveryModule } from '../delivery/delivery.module';
import { RecipientsModule } from '../recipients/recipients.module';
import { TemplatesModule } from '../templates/templates.module';
import { IdempotencyService } from './idempotency.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [RecipientsModule, TemplatesModule, DeliveryModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, IdempotencyService],
})
export class NotificationsModule {}
