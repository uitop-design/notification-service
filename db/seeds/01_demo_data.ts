import type { Knex } from 'knex';

const recipients = {
  maya: '0b6f1c52-3a8e-4f43-9a51-1c2d7e9b4a01',
  jonas: '0b6f1c52-3a8e-4f43-9a51-1c2d7e9b4a02',
  priya: '0b6f1c52-3a8e-4f43-9a51-1c2d7e9b4a03',
  tom: '0b6f1c52-3a8e-4f43-9a51-1c2d7e9b4a04',
  acme: '0b6f1c52-3a8e-4f43-9a51-1c2d7e9b4a05',
};

const templates = {
  shippedEmail: '5c0e8d1a-7b2f-4d6e-8a3c-2f1e0d9c8b01',
  shippedSms: '5c0e8d1a-7b2f-4d6e-8a3c-2f1e0d9c8b02',
  resetEmail: '5c0e8d1a-7b2f-4d6e-8a3c-2f1e0d9c8b03',
  resetSms: '5c0e8d1a-7b2f-4d6e-8a3c-2f1e0d9c8b04',
  invoiceEmail: '5c0e8d1a-7b2f-4d6e-8a3c-2f1e0d9c8b05',
  invoiceWebhook: '5c0e8d1a-7b2f-4d6e-8a3c-2f1e0d9c8b06',
  digestEmail: '5c0e8d1a-7b2f-4d6e-8a3c-2f1e0d9c8b07',
};

const notifications = {
  delivered: '9a4b3c2d-1e0f-4a5b-8c7d-6e5f4a3b2c01',
  retried: '9a4b3c2d-1e0f-4a5b-8c7d-6e5f4a3b2c02',
  bounced: '9a4b3c2d-1e0f-4a5b-8c7d-6e5f4a3b2c03',
  optedOut: '9a4b3c2d-1e0f-4a5b-8c7d-6e5f4a3b2c04',
  webhook: '9a4b3c2d-1e0f-4a5b-8c7d-6e5f4a3b2c05',
};

function minutesAgo(minutes: number): Date {
  return new Date(Date.now() - minutes * 60_000);
}

export async function seed(knex: Knex): Promise<void> {
  await knex('dead_letters').del();
  await knex('delivery_attempts').del();
  await knex('idempotency_keys').del();
  await knex('notifications').del();
  await knex('templates').del();
  await knex('recipient_preferences').del();
  await knex('recipients').del();

  await knex('recipients').insert([
    {
      id: recipients.maya,
      external_id: 'usr_1001',
      name: 'Maya Fischer',
      email: 'maya.fischer@example.com',
      phone: '+4915112345678',
      timezone: 'Europe/Berlin',
      quiet_hours_start: '22:00',
      quiet_hours_end: '07:00',
    },
    {
      id: recipients.jonas,
      external_id: 'usr_1002',
      name: 'Jonas Berg',
      email: 'jonas@flaky.test',
      phone: '+4917623456789',
      timezone: 'Europe/Stockholm',
    },
    {
      id: recipients.priya,
      external_id: 'usr_1003',
      name: 'Priya Raman',
      email: 'priya.raman@example.com',
      phone: '+14155550123',
      timezone: 'America/Los_Angeles',
      quiet_hours_start: '21:30',
      quiet_hours_end: '08:00',
    },
    {
      id: recipients.tom,
      external_id: 'usr_1004',
      name: 'Tom Okafor',
      email: 'tom.okafor@bounce.test',
      phone: '+447700900000',
      timezone: 'Europe/London',
    },
    {
      id: recipients.acme,
      external_id: 'org_acme',
      name: 'Acme Billing',
      webhook_url: 'https://hooks.acme.example/notifications',
      timezone: 'UTC',
    },
  ]);

  await knex('recipient_preferences').insert([
    { recipient_id: recipients.priya, channel: 'sms', enabled: false },
    { recipient_id: recipients.maya, channel: 'email', enabled: true },
  ]);

  await knex('templates').insert([
    {
      id: templates.shippedEmail,
      key: 'order.shipped',
      channel: 'email',
      subject: 'Your order {{orderNumber}} is on its way',
      body: 'Hi {{firstName}}, order {{orderNumber}} left our warehouse. Track it here: {{trackingUrl}}',
      variables: JSON.stringify(['firstName', 'orderNumber', 'trackingUrl']),
    },
    {
      id: templates.shippedSms,
      key: 'order.shipped',
      channel: 'sms',
      body: 'Order {{orderNumber}} shipped. Track: {{trackingUrl}}',
      variables: JSON.stringify(['orderNumber', 'trackingUrl']),
    },
    {
      id: templates.resetEmail,
      key: 'auth.password-reset',
      channel: 'email',
      priority: 'critical',
      subject: 'Reset your password',
      body: 'Hi {{firstName}}, use code {{code}} to reset your password. It expires in 15 minutes.',
      variables: JSON.stringify(['code', 'firstName']),
    },
    {
      id: templates.resetSms,
      key: 'auth.password-reset',
      channel: 'sms',
      priority: 'critical',
      body: 'Your reset code is {{code}}. Valid for 15 minutes.',
      variables: JSON.stringify(['code']),
    },
    {
      id: templates.invoiceEmail,
      key: 'billing.invoice-paid',
      channel: 'email',
      subject: 'Invoice {{invoiceNumber}} paid',
      body: 'We received {{amount}} for invoice {{invoiceNumber}}. Thank you!',
      variables: JSON.stringify(['amount', 'invoiceNumber']),
    },
    {
      id: templates.invoiceWebhook,
      key: 'billing.invoice-paid',
      channel: 'webhook',
      subject: 'invoice.paid',
      body: '{"invoice":"{{invoiceNumber}}","amount":"{{amount}}"}',
      variables: JSON.stringify(['amount', 'invoiceNumber']),
    },
    {
      id: templates.digestEmail,
      key: 'digest.weekly',
      channel: 'email',
      subject: 'Your week: {{count}} updates',
      body: 'Hi {{firstName}}, here is what happened this week: {{summary}}',
      variables: JSON.stringify(['count', 'firstName', 'summary']),
    },
  ]);

  const shippedVars = {
    firstName: 'Maya',
    orderNumber: 'A-20931',
    trackingUrl: 'https://track.example/A-20931',
  };

  await knex('notifications').insert([
    {
      id: notifications.delivered,
      recipient_id: recipients.maya,
      template_id: templates.shippedEmail,
      channel: 'email',
      priority: 'normal',
      status: 'delivered',
      destination: 'maya.fischer@example.com',
      subject: 'Your order A-20931 is on its way',
      body: 'Hi Maya, order A-20931 left our warehouse. Track it here: https://track.example/A-20931',
      variables: JSON.stringify(shippedVars),
      attempts: 1,
      max_attempts: 5,
      delivered_at: minutesAgo(118),
      created_at: minutesAgo(120),
      updated_at: minutesAgo(118),
    },
    {
      id: notifications.retried,
      recipient_id: recipients.jonas,
      template_id: templates.digestEmail,
      channel: 'email',
      priority: 'normal',
      status: 'delivered',
      destination: 'jonas@flaky.test',
      subject: 'Your week: 4 updates',
      body: 'Hi Jonas, here is what happened this week: 2 new comments, 1 mention, 1 shared file',
      variables: JSON.stringify({
        firstName: 'Jonas',
        count: 4,
        summary: '2 new comments, 1 mention, 1 shared file',
      }),
      attempts: 3,
      max_attempts: 5,
      delivered_at: minutesAgo(89),
      created_at: minutesAgo(90),
      updated_at: minutesAgo(89),
    },
    {
      id: notifications.bounced,
      recipient_id: recipients.tom,
      template_id: templates.resetEmail,
      channel: 'email',
      priority: 'critical',
      status: 'dead',
      destination: 'tom.okafor@bounce.test',
      subject: 'Reset your password',
      body: 'Hi Tom, use code 482913 to reset your password. It expires in 15 minutes.',
      variables: JSON.stringify({ firstName: 'Tom', code: '482913' }),
      attempts: 1,
      max_attempts: 5,
      last_error: '550 mailbox tom.okafor@bounce.test does not exist',
      created_at: minutesAgo(45),
      updated_at: minutesAgo(45),
    },
    {
      id: notifications.optedOut,
      recipient_id: recipients.priya,
      template_id: templates.shippedSms,
      channel: 'sms',
      priority: 'normal',
      status: 'skipped',
      skip_reason: 'OPTED_OUT',
      destination: '+14155550123',
      body: 'Order B-11872 shipped. Track: https://track.example/B-11872',
      variables: JSON.stringify({
        firstName: 'Priya',
        orderNumber: 'B-11872',
        trackingUrl: 'https://track.example/B-11872',
      }),
      attempts: 0,
      max_attempts: 5,
      created_at: minutesAgo(30),
      updated_at: minutesAgo(30),
    },
    {
      id: notifications.webhook,
      recipient_id: recipients.acme,
      template_id: templates.invoiceWebhook,
      channel: 'webhook',
      priority: 'normal',
      status: 'delivered',
      destination: 'https://hooks.acme.example/notifications',
      subject: 'invoice.paid',
      body: '{"invoice":"INV-2026-0412","amount":"1,240.00 EUR"}',
      variables: JSON.stringify({ invoiceNumber: 'INV-2026-0412', amount: '1,240.00 EUR' }),
      attempts: 1,
      max_attempts: 5,
      delivered_at: minutesAgo(12),
      created_at: minutesAgo(12),
      updated_at: minutesAgo(12),
    },
  ]);

  await knex('delivery_attempts').insert([
    {
      notification_id: notifications.delivered,
      recipient_id: recipients.maya,
      channel: 'email',
      attempt: 1,
      outcome: 'delivered',
      provider_message_id: 'em_4f1c9a2b7d3e8f0a1b2c',
      duration_ms: 132,
      created_at: minutesAgo(118),
    },
    {
      notification_id: notifications.retried,
      recipient_id: recipients.jonas,
      channel: 'email',
      attempt: 1,
      outcome: 'failed',
      error_code: 'SMTP_TEMPORARY',
      error_message: '421 service not available, try again later',
      duration_ms: 97,
      created_at: minutesAgo(90),
    },
    {
      notification_id: notifications.retried,
      recipient_id: recipients.jonas,
      channel: 'email',
      attempt: 2,
      outcome: 'failed',
      error_code: 'SMTP_TEMPORARY',
      error_message: '421 service not available, try again later',
      duration_ms: 154,
      created_at: minutesAgo(89.9),
    },
    {
      notification_id: notifications.retried,
      recipient_id: recipients.jonas,
      channel: 'email',
      attempt: 3,
      outcome: 'delivered',
      provider_message_id: 'em_8e2d1c0b9a8f7e6d5c4b',
      duration_ms: 88,
      created_at: minutesAgo(89),
    },
    {
      notification_id: notifications.bounced,
      recipient_id: recipients.tom,
      channel: 'email',
      attempt: 1,
      outcome: 'failed',
      error_code: 'MAILBOX_NOT_FOUND',
      error_message: '550 mailbox tom.okafor@bounce.test does not exist',
      duration_ms: 61,
      created_at: minutesAgo(45),
    },
    {
      notification_id: notifications.webhook,
      recipient_id: recipients.acme,
      channel: 'webhook',
      attempt: 1,
      outcome: 'delivered',
      provider_message_id: 'wh_1a2b3c4d5e6f7a8b9c0d',
      duration_ms: 204,
      created_at: minutesAgo(12),
    },
  ]);

  await knex('dead_letters').insert({
    notification_id: notifications.bounced,
    channel: 'email',
    error_code: 'MAILBOX_NOT_FOUND',
    error_message: '550 mailbox tom.okafor@bounce.test does not exist',
    attempts: 1,
    created_at: minutesAgo(45),
  });
}
