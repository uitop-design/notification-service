import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { openApiSchema } from '../common/openapi';
import type { Page } from '../common/pagination';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { Recipient } from './recipient.model';
import {
  type CreateRecipientInput,
  createRecipientSchema,
  type ListRecipientsQuery,
  listRecipientsSchema,
  type PreferencesInput,
  preferencesSchema,
  type UpdateRecipientInput,
  updateRecipientSchema,
} from './recipients.schemas';
import { RecipientsService } from './recipients.service';

@ApiTags('recipients')
@Controller('recipients')
export class RecipientsController {
  constructor(private readonly recipients: RecipientsService) {}

  @Get()
  @ApiOperation({ summary: 'List recipients with their channel preferences' })
  @ApiQuery({ name: 'search', required: false, description: 'Matches name or externalId' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  list(
    @Query(new ZodValidationPipe(listRecipientsSchema)) query: ListRecipientsQuery,
  ): Promise<Page<Recipient>> {
    return this.recipients.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a recipient' })
  get(@Param('id', ParseUUIDPipe) id: string): Promise<Recipient> {
    return this.recipients.get(id);
  }

  @Post()
  @ApiOperation({ summary: 'Register a recipient and their addresses' })
  @ApiBody({ schema: openApiSchema(createRecipientSchema) })
  create(
    @Body(new ZodValidationPipe(createRecipientSchema)) body: CreateRecipientInput,
  ): Promise<Recipient> {
    return this.recipients.create(body);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update contact details or time zone' })
  @ApiBody({ schema: openApiSchema(updateRecipientSchema) })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateRecipientSchema)) body: UpdateRecipientInput,
  ): Promise<Recipient> {
    return this.recipients.update(id, body);
  }

  @Put(':id/preferences')
  @ApiOperation({ summary: 'Switch channels on/off and set quiet hours (null clears them)' })
  @ApiBody({ schema: openApiSchema(preferencesSchema) })
  setPreferences(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(preferencesSchema)) body: PreferencesInput,
  ): Promise<Recipient> {
    return this.recipients.setPreferences(id, body);
  }
}
