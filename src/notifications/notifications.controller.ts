import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CHANNELS } from '../channels/channel';
import { openApiSchema } from '../common/openapi';
import type { Page } from '../common/pagination';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { NOTIFICATION_STATUSES, type Notification } from './notification.model';
import {
  type CreateNotificationInput,
  createNotificationSchema,
  idempotencyKeySchema,
  type ListNotificationsQuery,
  listNotificationsSchema,
} from './notifications.schemas';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  private readonly idempotencyKeyPipe = new ZodValidationPipe(idempotencyKeySchema.optional());

  constructor(private readonly notifications: NotificationsService) {}

  @Post()
  @HttpCode(202)
  @ApiOperation({
    summary: 'Send a notification',
    description:
      'Renders the template for each channel it exists in (or the given subset), applies preferences and quiet hours, and queues delivery.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description:
      'Retries with the same key and body return the first result instead of sending again',
  })
  @ApiBody({ schema: openApiSchema(createNotificationSchema) })
  @ApiResponse({ status: 202, description: 'Accepted; one notification per channel' })
  @ApiResponse({ status: 409, description: 'Idempotency-Key reused with a different body' })
  @ApiResponse({ status: 422, description: 'Template variables missing' })
  async create(
    @Body(new ZodValidationPipe(createNotificationSchema)) body: CreateNotificationInput,
    @Headers('idempotency-key') rawIdempotencyKey: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ notifications: Notification[] }> {
    const idempotencyKey = this.idempotencyKeyPipe.transform(rawIdempotencyKey);
    const result = await this.notifications.create(body, idempotencyKey);
    if (idempotencyKey) {
      res.setHeader('Idempotent-Replayed', String(result.replayed));
    }
    return { notifications: result.notifications };
  }

  @Get()
  @ApiOperation({ summary: 'List notifications' })
  @ApiQuery({ name: 'recipientId', required: false })
  @ApiQuery({ name: 'channel', required: false, enum: CHANNELS })
  @ApiQuery({ name: 'status', required: false, enum: NOTIFICATION_STATUSES })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  list(
    @Query(new ZodValidationPipe(listNotificationsSchema)) query: ListNotificationsQuery,
  ): Promise<Page<Notification>> {
    return this.notifications.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a notification with its delivery attempts' })
  get(@Param('id', ParseUUIDPipe) id: string): Promise<Notification> {
    return this.notifications.get(id);
  }
}
