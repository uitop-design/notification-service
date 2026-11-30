import { Injectable, Logger } from '@nestjs/common';
import {
  type ChannelAdapter,
  DeliveryError,
  type DeliveryReceipt,
  type OutboundMessage,
} from './channel';
import { DeliverySimulator } from './delivery-simulator';

const GSM_SEGMENT = 160;
const MAX_SEGMENTS = 6;

/**
 * Simulated SMS gateway. Numbers ending in `0000` are reported unreachable.
 */
@Injectable()
export class SmsAdapter implements ChannelAdapter {
  readonly channel = 'sms' as const;
  private readonly logger = new Logger(SmsAdapter.name);

  constructor(private readonly simulator: DeliverySimulator) {}

  async send(message: OutboundMessage): Promise<DeliveryReceipt> {
    const segments = Math.ceil(message.body.length / GSM_SEGMENT);
    if (segments > MAX_SEGMENTS) {
      throw new DeliveryError('MESSAGE_TOO_LONG', `SMS needs ${segments} segments`, false);
    }
    await this.simulator.roundTrip(80, 300);

    if (message.destination.endsWith('0000')) {
      throw new DeliveryError(
        'UNREACHABLE_NUMBER',
        `${message.destination} is not reachable`,
        false,
      );
    }
    this.simulator.maybeFailTransiently('SMS gateway');

    const providerMessageId = this.simulator.messageId('sm');
    this.logger.debug(`sms (${segments} segment) -> ${message.destination} (${providerMessageId})`);
    return { providerMessageId };
  }
}
