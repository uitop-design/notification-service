import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { Inject, Injectable } from '@nestjs/common';
import { ENV, type Env } from '../config/env';
import { DeliveryError } from './channel';

/**
 * Shared behaviour of the simulated providers: network latency and a configurable
 * rate of transient failures, so retries and backoff can be watched locally.
 */
@Injectable()
export class DeliverySimulator {
  constructor(@Inject(ENV) private readonly env: Env) {}

  async roundTrip(minMs: number, maxMs: number): Promise<number> {
    const latency = Math.round(minMs + Math.random() * (maxMs - minMs));
    await sleep(latency);
    return latency;
  }

  maybeFailTransiently(provider: string): void {
    if (Math.random() < this.env.SIMULATED_FAILURE_RATE) {
      throw new DeliveryError('PROVIDER_UNAVAILABLE', `${provider} timed out`, true);
    }
  }

  messageId(prefix: string): string {
    return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 20)}`;
  }

  get webhookSecret(): string {
    return this.env.WEBHOOK_SIGNING_SECRET;
  }
}
