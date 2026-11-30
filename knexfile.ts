import { join } from 'node:path';
import type { Knex } from 'knex';
import { getEnv, loadDotEnv } from './src/config/env';
import { buildKnexConfig } from './src/database/knex-config';

loadDotEnv();

const base = buildKnexConfig(getEnv().DATABASE_URL);

const config: Knex.Config = {
  ...base,
  migrations: {
    ...base.migrations,
    directory: join(__dirname, 'db/migrations'),
    loadExtensions: ['.ts'],
  },
  seeds: {
    directory: join(__dirname, 'db/seeds'),
    loadExtensions: ['.ts'],
  },
};

export default config;
