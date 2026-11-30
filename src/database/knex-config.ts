import type { Knex } from 'knex';
import { knexSnakeCaseMappers } from 'objection';

export function buildKnexConfig(connectionString: string): Knex.Config {
  return {
    client: 'pg',
    connection: connectionString,
    pool: { min: 0, max: 10 },
    migrations: { tableName: 'knex_migrations' },
    ...knexSnakeCaseMappers(),
  };
}
