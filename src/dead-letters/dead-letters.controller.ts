import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CHANNELS } from '../channels/channel';
import type { Page } from '../common/pagination';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { Notification } from '../notifications/notification.model';
import type { DeadLetter } from './dead-letter.model';
import {
  DeadLettersService,
  type ListDeadLettersQuery,
  listDeadLettersSchema,
} from './dead-letters.service';

@ApiTags('dead-letters')
@Controller('dead-letters')
export class DeadLettersController {
  constructor(private readonly deadLetters: DeadLettersService) {}

  @Get()
  @ApiOperation({ summary: 'Notifications that ran out of attempts or failed permanently' })
  @ApiQuery({ name: 'channel', required: false, enum: CHANNELS })
  @ApiQuery({ name: 'errorCode', required: false })
  @ApiQuery({ name: 'includeRequeued', required: false, enum: ['true', 'false'] })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  list(
    @Query(new ZodValidationPipe(listDeadLettersSchema)) query: ListDeadLettersQuery,
  ): Promise<Page<DeadLetter>> {
    return this.deadLetters.list(query);
  }

  @Post(':id/requeue')
  @HttpCode(202)
  @ApiOperation({ summary: 'Queue the notification again with a fresh set of attempts' })
  requeue(@Param('id', ParseUUIDPipe) id: string): Promise<Notification> {
    return this.deadLetters.requeue(id);
  }
}
