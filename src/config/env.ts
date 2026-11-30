import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  RETRY_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
  RETRY_BASE_DELAY_MS: z.coerce.number().int().min(100).default(2000),
  SIMULATED_FAILURE_RATE: z.coerce.number().min(0).max(1).default(0.1),
  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(50).default(5),
  IDEMPOTENCY_TTL_HOURS: z.coerce.number().int().positive().default(24),
  WEBHOOK_SIGNING_SECRET: z.string().min(16).default('local-dev-webhook-secret'),
});

export type Env = z.infer<typeof envSchema>;

export const ENV = Symbol('ENV');

let cached: Env | undefined;

export function loadDotEnv(file = '.env'): void {
  const path = resolve(process.cwd(), file);
  if (existsSync(path)) {
    process.loadEnvFile(path);
  }
}

export function getEnv(): Env {
  if (cached) return cached;
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  cached = result.data;
  return cached;
}
