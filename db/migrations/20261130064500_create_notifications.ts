import type { Knex } from 'knex';

const STATUSES = ['queued', 'scheduled', 'sending', 'retrying', 'delivered', 'skipped', 'dead'];

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('notifications', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('recipient_id').notNullable().references('recipients.id').onDelete('CASCADE');
    table.uuid('template_id').notNullable().references('templates.id');
    table.enu('channel', ['email', 'sms', 'webhook']).notNullable();
    table.enu('priority', ['normal', 'critical']).notNullable();
    table.enu('status', STATUSES).notNullable();
    table.string('destination', 2048);
    table.string('subject', 300);
    table.text('body').notNullable();
    table.jsonb('variables').notNullable().defaultTo('{}');
    table.integer('attempts').notNullable().defaultTo(0);
    table.integer('max_attempts').notNullable();
    table.string('skip_reason', 40);
    table.text('last_error');
    table.string('idempotency_key', 200);
    table.timestamp('scheduled_for', { useTz: true });
    table.timestamp('next_attempt_at', { useTz: true });
    table.timestamp('delivered_at', { useTz: true });
    table.timestamps(true, true);
    table.index(['recipient_id', 'created_at']);
    table.index(['status']);
  });

  await knex.schema.createTable('idempotency_keys', (table) => {
    table.string('key', 200).primary();
    table.string('request_hash', 64).notNullable();
    table.jsonb('notification_ids').notNullable().defaultTo('[]');
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('expires_at', { useTz: true }).notNullable();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('idempotency_keys');
  await knex.schema.dropTableIfExists('notifications');
}
