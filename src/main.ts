import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { HttpErrorFilter } from './common/http-error.filter';
import { getEnv, loadDotEnv } from './config/env';

async function bootstrap(): Promise<void> {
  loadDotEnv();
  const env = getEnv();

  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.useGlobalFilters(new HttpErrorFilter());

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Notification Service')
      .setDescription('Templates, recipients and preferences, queued delivery with retries')
      .setVersion('0.1.0')
      .build(),
  );
  SwaggerModule.setup('docs', app, document);

  await app.listen(env.PORT);
  Logger.log(`API on http://localhost:${env.PORT}, docs on /docs`, 'Bootstrap');
}

void bootstrap();
