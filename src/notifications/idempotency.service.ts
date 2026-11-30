import { Inject, Injectable } from '@nestjs/common';
import type { Transaction } from 'objection';
import { AppError } from '../common/app-error';
import { ENV, type Env } from '../config/env';
import { IdempotencyKey } from './idempotency-key.model';

export type IdempotencyLookup = { kind: 'new' } | { kind: 'replay'; notificationIds: string[] };

/**
 * Stores `Idempotency-Key` -> request hash + created notification ids.
 * Same key + same body replays the first response; same key + different body is a 409.
 */
@Injectable()
export class IdempotencyService {
  constructor(@Inject(ENV) private readonly env: Env) {}

  async lookup(key: string, requestHash: string): Promise<IdempotencyLookup> {
    const record = await IdempotencyKey.query().findById(key);
    if (!record) return { kind: 'new' };
    if (record.expiresAt.getTime() <= Date.now()) {
      await IdempotencyKey.query().deleteById(key);
      return { kind: 'new' };
    }
    if (record.requestHash !== requestHash) {
      throw AppError.conflict(
        'IDEMPOTENCY_KEY_REUSED',
        'This Idempotency-Key was already used with a different request body',
      );
    }
    return { kind: 'replay', notificationIds: record.notificationIds };
  }

  /**
   * Claims the key inside the creating transaction. A concurrent request with the
   * same key blocks on the primary key until we commit, then sees `false`.
   */
  async claim(trx: Transaction, key: string, requestHash: string): Promise<boolean> {
    const inserted = await IdempotencyKey.knexQuery()
      .transacting(trx)
      .insert({
        key,
        requestHash,
        notificationIds: JSON.stringify([]),
        expiresAt: new Date(Date.now() + this.env.IDEMPOTENCY_TTL_HOURS * 3600 * 1000),
      })
      .onConflict('key')
      .ignore()
      .returning('key');
    return inserted.length > 0;
  }

  async complete(trx: Transaction, key: string, notificationIds: string[]): Promise<void> {
    await IdempotencyKey.query(trx).patch({ notificationIds }).where('key', key);
  }
}
