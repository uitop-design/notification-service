import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CHANNELS } from '../channels/channel';
import type { Page } from '../common/pagination';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { type DeliveryLogQuery, deliveryLogQuerySchema } from './deliveries.schemas';
import { DeliveriesService } from './deliveries.service';
import { DELIVERY_OUTCOMES, type DeliveryAttempt } from './delivery-attempt.model';

@ApiTags('deliveries')
@Controller('deliveries')
export class DeliveriesController {
  constructor(private readonly deliveries: DeliveriesService) {}

  @Get()
  @ApiOperation({ summary: 'Delivery log: every attempt with outcome, error and timing' })
  @ApiQuery({ name: 'notificationId', required: false })
  @ApiQuery({ name: 'recipientId', required: false })
  @ApiQuery({ name: 'channel', required: false, enum: CHANNELS })
  @ApiQuery({ name: 'outcome', required: false, enum: DELIVERY_OUTCOMES })
  @ApiQuery({ name: 'errorCode', required: false, example: 'SMTP_TEMPORARY' })
  @ApiQuery({ name: 'from', required: false, description: 'ISO date-time, inclusive' })
  @ApiQuery({ name: 'to', required: false, description: 'ISO date-time, inclusive' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  log(
    @Query(new ZodValidationPipe(deliveryLogQuerySchema)) query: DeliveryLogQuery,
  ): Promise<Page<DeliveryAttempt>> {
    return this.deliveries.log(query);
  }
}
