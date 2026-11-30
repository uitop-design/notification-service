import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('delivery_attempts', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('notification_id').notNullable().references('notifications.id').onDelete('CASCADE');
    table.uuid('recipient_id').notNullable();
    table.enu('channel', ['email', 'sms', 'webhook']).notNullable();
    table.integer('attempt').notNullable();
    table.enu('outcome', ['delivered', 'failed']).notNullable();
    table.string('provider_message_id', 120);
    table.string('error_code', 60);
    table.text('error_message');
    table.integer('duration_ms').notNullable();
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.index(['notification_id']);
    table.index(['recipient_id', 'created_at']);
    table.index(['channel', 'outcome', 'created_at']);
  });

  await knex.schema.createTable('dead_letters', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('notification_id').notNullable().references('notifications.id').onDelete('CASCADE');
    table.enu('channel', ['email', 'sms', 'webhook']).notNullable();
    table.string('error_code', 60).notNullable();
    table.text('error_message').notNullable();
    table.integer('attempts').notNullable();
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('requeued_at', { useTz: true });
    table.index(['requeued_at', 'created_at']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('dead_letters');
  await knex.schema.dropTableIfExists('delivery_attempts');
}
