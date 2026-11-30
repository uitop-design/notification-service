import { basename } from 'node:path';
import knex from 'knex';
import config from '../knexfile';

async function main(): Promise<void> {
  const db = knex(config);
  try {
    const [files]: [string[]] = await db.seed.run();
    console.log(`Ran seeds: ${files.map((file) => basename(file)).join(', ')}`);
  } finally {
    await db.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
