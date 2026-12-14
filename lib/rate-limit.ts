import { eq } from 'drizzle-orm';
import { getDb, schema, type DbExecutor } from './db';

export class RateLimitError extends Error {
  public readonly statusCode = 429;
  public readonly retryAfterSeconds: number;

  constructor(message: string, retryAfterSeconds: number) {
    super(message);
    this.name = 'RateLimitError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface RateLimitConfig {
  key: string;
  maxAttempts: number;
  windowSeconds: number;
  blockSeconds: number;
}

/**
 * Database-backed rate limiter so limits hold across serverless function instances on Vercel + Neon.
 */
export async function checkAndConsumeRateLimit(
  cfg: RateLimitConfig,
  executor: DbExecutor = getDb(),
  now: Date = new Date()
): Promise<void> {
  const existing = await executor
    .select()
    .from(schema.rateLimits)
    .where(eq(schema.rateLimits.key, cfg.key))
    .limit(1);

  const row = existing[0];

  if (row?.blockedUntil && row.blockedUntil.getTime() > now.getTime()) {
    const retryAfter = Math.ceil((row.blockedUntil.getTime() - now.getTime()) / 1000);
    throw new RateLimitError(
      `Trop de tentatives. Réessayez dans ${Math.ceil(retryAfter / 60)} minute(s).`,
      retryAfter
    );
  }

  if (
    !row ||
    now.getTime() - row.windowStartsAt.getTime() > cfg.windowSeconds * 1000
  ) {
    await executor
      .insert(schema.rateLimits)
      .values({
        key: cfg.key,
        count: 1,
        windowStartsAt: now,
        blockedUntil: null,
      })
      .onConflictDoUpdate({
        target: schema.rateLimits.key,
        set: {
          count: 1,
          windowStartsAt: now,
          blockedUntil: null,
        },
      });
    return;
  }

  const nextCount = row.count + 1;
  if (nextCount > cfg.maxAttempts) {
    const blockedUntil = new Date(now.getTime() + cfg.blockSeconds * 1000);
    await executor
      .update(schema.rateLimits)
      .set({ count: nextCount, blockedUntil })
      .where(eq(schema.rateLimits.key, cfg.key));

    throw new RateLimitError(
      `Trop de tentatives. Réessayez dans ${Math.ceil(cfg.blockSeconds / 60)} minute(s).`,
      cfg.blockSeconds
    );
  }

  await executor
    .update(schema.rateLimits)
    .set({ count: nextCount })
    .where(eq(schema.rateLimits.key, cfg.key));
}

export async function resetRateLimit(
  key: string,
  executor: DbExecutor = getDb()
): Promise<void> {
  await executor.delete(schema.rateLimits).where(eq(schema.rateLimits.key, key));
}
