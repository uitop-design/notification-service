import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('templates', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('key', 100).notNullable();
    table.enu('channel', ['email', 'sms', 'webhook']).notNullable();
    table.enu('priority', ['normal', 'critical']).notNullable().defaultTo('normal');
    table.string('subject', 300);
    table.text('body').notNullable();
    table.jsonb('variables').notNullable().defaultTo('[]');
    table.timestamps(true, true);
    table.unique(['key', 'channel']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('templates');
}
