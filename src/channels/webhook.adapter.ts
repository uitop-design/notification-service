import { createHmac } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import {
  type ChannelAdapter,
  DeliveryError,
  type DeliveryReceipt,
  type OutboundMessage,
} from './channel';
import { DeliverySimulator } from './delivery-simulator';

/**
 * Simulated webhook sender. Builds the signed request a real sender would POST
 * (`X-Signature: t=<unix>,v1=<hmac>`), but does not open a connection.
 * Host `down.test` answers 503, `gone.test` answers 410.
 */
@Injectable()
export class WebhookAdapter implements ChannelAdapter {
  readonly channel = 'webhook' as const;
  private readonly logger = new Logger(WebhookAdapter.name);

  constructor(private readonly simulator: DeliverySimulator) {}

  async send(message: OutboundMessage): Promise<DeliveryReceipt> {
    const url = new URL(message.destination);
    const payload = JSON.stringify({
      id: message.notificationId,
      subject: message.subject,
      body: message.body,
    });
    const signature = this.sign(payload, Math.floor(Date.now() / 1000));
    await this.simulator.roundTrip(30, 250);

    if (url.hostname === 'gone.test') {
      throw new DeliveryError('HTTP_410', `${url.origin} answered 410 Gone`, false);
    }
    if (url.hostname === 'down.test') {
      throw new DeliveryError('HTTP_503', `${url.origin} answered 503 Service Unavailable`, true);
    }
    this.simulator.maybeFailTransiently(`Webhook ${url.host}`);

    this.logger.debug(`POST ${url.href} (${signature})`);
    return { providerMessageId: this.simulator.messageId('wh') };
  }

  private sign(payload: string, timestamp: number): string {
    const digest = createHmac('sha256', this.simulator.webhookSecret)
      .update(`${timestamp}.${payload}`)
      .digest('hex');
    return `t=${timestamp},v1=${digest}`;
  }
}
