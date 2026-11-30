import { Injectable, Logger } from '@nestjs/common';
import {
  type ChannelAdapter,
  DeliveryError,
  type DeliveryReceipt,
  type OutboundMessage,
} from './channel';
import { DeliverySimulator } from './delivery-simulator';

/**
 * Simulated SMTP/ESP provider.
 * Test domains: `bounce.test` hard-bounces, `flaky.test` fails the first two attempts.
 */
@Injectable()
export class EmailAdapter implements ChannelAdapter {
  readonly channel = 'email' as const;
  private readonly logger = new Logger(EmailAdapter.name);

  constructor(private readonly simulator: DeliverySimulator) {}

  async send(message: OutboundMessage): Promise<DeliveryReceipt> {
    const domain = message.destination.split('@')[1]?.toLowerCase() ?? '';
    await this.simulator.roundTrip(40, 180);

    if (domain === 'bounce.test') {
      throw new DeliveryError(
        'MAILBOX_NOT_FOUND',
        `550 mailbox ${message.destination} does not exist`,
        false,
      );
    }
    if (domain === 'flaky.test' && message.attempt <= 2) {
      throw new DeliveryError('SMTP_TEMPORARY', '421 service not available, try again later', true);
    }
    this.simulator.maybeFailTransiently('Email provider');

    const providerMessageId = this.simulator.messageId('em');
    this.logger.debug(
      `email "${message.subject ?? ''}" -> ${message.destination} (${providerMessageId})`,
    );
    return { providerMessageId };
  }
}
