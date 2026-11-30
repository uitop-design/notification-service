import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('recipients', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('external_id', 120).notNullable().unique();
    table.string('name', 200).notNullable();
    table.string('email', 320);
    table.string('phone', 20);
    table.string('webhook_url', 2048);
    table.string('timezone', 64).notNullable().defaultTo('UTC');
    table.string('quiet_hours_start', 5);
    table.string('quiet_hours_end', 5);
    table.timestamps(true, true);
  });

  await knex.schema.createTable('recipient_preferences', (table) => {
    table.uuid('recipient_id').notNullable().references('recipients.id').onDelete('CASCADE');
    table.enu('channel', ['email', 'sms', 'webhook']).notNullable();
    table.boolean('enabled').notNullable().defaultTo(true);
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.primary(['recipient_id', 'channel']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('recipient_preferences');
  await knex.schema.dropTableIfExists('recipients');
}
