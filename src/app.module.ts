import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { DeadLettersModule } from './dead-letters/dead-letters.module';
import { DeliveryModule } from './delivery/delivery.module';
import { HealthModule } from './health/health.module';
import { NotificationsModule } from './notifications/notifications.module';
import { RecipientsModule } from './recipients/recipients.module';
import { TemplatesModule } from './templates/templates.module';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    TemplatesModule,
    RecipientsModule,
    DeliveryModule,
    NotificationsModule,
    DeadLettersModule,
    HealthModule,
  ],
})
export class AppModule {}
