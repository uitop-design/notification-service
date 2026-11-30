import knex from 'knex';
import config from '../knexfile';

async function main(): Promise<void> {
  const command = process.argv[2] ?? 'latest';
  const db = knex(config);
  try {
    if (command === 'latest') {
      const [batch, files]: [number, string[]] = await db.migrate.latest();
      console.log(files.length ? `Batch ${batch}: ${files.join(', ')}` : 'Already up to date');
    } else if (command === 'rollback') {
      const [batch, files]: [number, string[]] = await db.migrate.rollback();
      console.log(
        files.length ? `Rolled back batch ${batch}: ${files.join(', ')}` : 'Nothing to roll back',
      );
    } else {
      throw new Error(`Unknown command "${command}", use latest or rollback`);
    }
  } finally {
    await db.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
