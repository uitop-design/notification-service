export const CHANNELS = ['email', 'sms', 'webhook'] as const;
export type Channel = (typeof CHANNELS)[number];

export const PRIORITIES = ['normal', 'critical'] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface OutboundMessage {
  notificationId: string;
  channel: Channel;
  destination: string;
  subject: string | null;
  body: string;
  attempt: number;
}

export interface DeliveryReceipt {
  providerMessageId: string;
}

/**
 * Raised by adapters. `retryable: false` means trying again cannot help
 * (bad address, number unreachable) and the message goes straight to the dead-letter list.
 */
export class DeliveryError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'DeliveryError';
  }
}

export interface ChannelAdapter {
  readonly channel: Channel;
  send(message: OutboundMessage): Promise<DeliveryReceipt>;
}
