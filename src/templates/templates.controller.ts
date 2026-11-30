import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CHANNELS } from '../channels/channel';
import { openApiSchema } from '../common/openapi';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { Template } from './template.model';
import {
  type CreateTemplateInput,
  createTemplateSchema,
  type ListTemplatesQuery,
  listTemplatesSchema,
  type PreviewTemplateInput,
  previewTemplateSchema,
  type UpdateTemplateInput,
  updateTemplateSchema,
} from './templates.schemas';
import { type RenderedTemplate, TemplatesService } from './templates.service';

@ApiTags('templates')
@Controller('templates')
export class TemplatesController {
  constructor(private readonly templates: TemplatesService) {}

  @Get()
  @ApiOperation({ summary: 'List templates' })
  @ApiQuery({ name: 'channel', required: false, enum: CHANNELS })
  @ApiQuery({ name: 'key', required: false })
  list(
    @Query(new ZodValidationPipe(listTemplatesSchema)) query: ListTemplatesQuery,
  ): Promise<Template[]> {
    return this.templates.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a template' })
  get(@Param('id', ParseUUIDPipe) id: string): Promise<Template> {
    return this.templates.get(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a template; variables are detected from {{placeholders}}' })
  @ApiBody({ schema: openApiSchema(createTemplateSchema) })
  create(
    @Body(new ZodValidationPipe(createTemplateSchema)) body: CreateTemplateInput,
  ): Promise<Template> {
    return this.templates.create(body);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update subject, body or priority' })
  @ApiBody({ schema: openApiSchema(updateTemplateSchema) })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateTemplateSchema)) body: UpdateTemplateInput,
  ): Promise<Template> {
    return this.templates.update(id, body);
  }

  @Post(':id/preview')
  @ApiOperation({ summary: 'Render a template with sample variables' })
  @ApiBody({ schema: openApiSchema(previewTemplateSchema) })
  async preview(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(previewTemplateSchema)) body: PreviewTemplateInput,
  ): Promise<RenderedTemplate> {
    const template = await this.templates.get(id);
    return this.templates.render(template, body.variables);
  }
}
