import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '../db';
import { verifyPassword } from './password';
import { recordAudit } from '../audit';
import { checkAndConsumeRateLimit, resetRateLimit } from '../rate-limit';
import type { Role } from '../permissions';

export class AccountLockedError extends Error {
  public readonly statusCode = 423;

  constructor(
    message = 'Compte temporairement verrouillé pendant 15 minutes suite à 5 tentatives échouées.'
  ) {
    super(message);
    this.name = 'AccountLockedError';
  }
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(256),
});

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_MINUTES = 15;

export async function authenticateCredentials(
  rawEmail: string,
  rawPassword: string,
  ip?: string | null
): Promise<{
  id: string;
  email: string;
  name: string;
  role: Role;
} | null> {
  const parsed = loginSchema.safeParse({
    email: rawEmail,
    password: rawPassword,
  });
  if (!parsed.success) {
    return null;
  }

  const { email, password } = parsed.data;
  const db = getDb();
  const now = new Date();

  const rlKey = `login:${ip ?? 'unknown'}:${email}`;
  await checkAndConsumeRateLimit(
    {
      key: rlKey,
      maxAttempts: 10,
      windowSeconds: 15 * 60,
      blockSeconds: 15 * 60,
    },
    db,
    now
  );

  const rows = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);

  const user = rows[0];
  if (!user || !user.active) {
    return null;
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > now.getTime()) {
    throw new AccountLockedError();
  }

  const ok = await verifyPassword(user.passwordHash, password);
  if (!ok) {
    const nextFailed = user.failedLogins + 1;
    const shouldLock = nextFailed >= MAX_FAILED_ATTEMPTS;
    const lockedUntil = shouldLock
      ? new Date(now.getTime() + LOCKOUT_MINUTES * 60 * 1000)
      : null;

    await db
      .update(schema.users)
      .set({
        failedLogins: nextFailed,
        lockedUntil,
        updatedAt: now,
      })
      .where(eq(schema.users.id, user.id));

    await recordAudit(
      {
        actorId: user.id,
        action: shouldLock ? 'auth.account_locked' : 'auth.login_failed',
        entity: 'users',
        entityId: user.id,
        beforeData: { failedLogins: user.failedLogins },
        afterData: { failedLogins: nextFailed, lockedUntil },
        ip,
      },
      db
    );

    if (shouldLock) {
      throw new AccountLockedError();
    }
    return null;
  }

  if (user.failedLogins > 0 || user.lockedUntil) {
    await db
      .update(schema.users)
      .set({
        failedLogins: 0,
        lockedUntil: null,
        updatedAt: now,
      })
      .where(eq(schema.users.id, user.id));
  }
  await resetRateLimit(rlKey, db);

  await recordAudit(
    {
      actorId: user.id,
      action: 'auth.login_success',
      entity: 'users',
      entityId: user.id,
      afterData: { role: user.role },
      ip,
    },
    db
  );

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}
