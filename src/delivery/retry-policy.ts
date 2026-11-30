import type { JobsOptions } from 'bullmq';

export interface RetryPolicy {
  maxAttempts: number;
  baseDelayMs: number;
}

/**
 * Wait before attempt `n + 1` after `n` failed attempts: base * 2^(n-1).
 * With a 2s base: 2s, 4s, 8s, 16s. Matches BullMQ's built-in exponential backoff.
 */
export function backoffDelayMs(failedAttempts: number, policy: RetryPolicy): number {
  return policy.baseDelayMs * 2 ** Math.max(failedAttempts - 1, 0);
}

export function deliveryJobOptions(
  jobId: string,
  delayMs: number,
  policy: RetryPolicy,
): JobsOptions {
  return {
    jobId,
    delay: Math.max(delayMs, 0),
    attempts: policy.maxAttempts,
    backoff: { type: 'exponential', delay: policy.baseDelayMs },
    removeOnComplete: { age: 24 * 3600, count: 5000 },
    removeOnFail: { age: 7 * 24 * 3600 },
  };
}
