import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import knex, { type Knex } from 'knex';
import { Model } from 'objection';
import { ENV, type Env } from '../config/env';
import { buildKnexConfig } from './knex-config';

export const KNEX = Symbol('KNEX');

@Global()
@Module({
  providers: [
    {
      provide: KNEX,
      inject: [ENV],
      useFactory: (env: Env): Knex => {
        const instance = knex(buildKnexConfig(env.DATABASE_URL));
        Model.knex(instance);
        return instance;
      },
    },
  ],
  exports: [KNEX],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(KNEX) private readonly db: Knex) {}

  async onApplicationShutdown(): Promise<void> {
    await this.db.destroy();
  }
}
