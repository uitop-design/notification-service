import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Knex } from 'knex';
import { KNEX } from '../database/database.module';
import { DeliveryQueue } from '../delivery/delivery.queue';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    @Inject(KNEX) private readonly db: Knex,
    private readonly deliveryQueue: DeliveryQueue,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Database and Redis connectivity plus queue depth' })
  async check(): Promise<{ status: 'ok'; queue: Record<string, number> }> {
    try {
      await this.db.raw('select 1');
      const queue = await this.deliveryQueue.queue.getJobCounts(
        'waiting',
        'delayed',
        'active',
        'failed',
      );
      return { status: 'ok', queue };
    } catch {
      throw new ServiceUnavailableException('Database or Redis is not reachable');
    }
  }
}
