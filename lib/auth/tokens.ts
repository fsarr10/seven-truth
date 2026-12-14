import crypto from 'node:crypto';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { getDb, schema, type DbExecutor } from '../db';
import { hashPassword } from './password';
import { recordAudit } from '../audit';

export function hashOneTimeToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateRawToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export async function createOneTimePasswordToken(
  opts: {
    userId: string;
    purpose: 'reset' | 'invite';
    ttlMinutes?: number;
  },
  executor: DbExecutor = getDb()
): Promise<{ rawToken: string; expiresAt: Date }> {
  const ttl = opts.ttlMinutes ?? (opts.purpose === 'reset' ? 30 : 60 * 48);
  const rawToken = generateRawToken();
  const tokenHash = hashOneTimeToken(rawToken);
  const expiresAt = new Date(Date.now() + ttl * 60 * 1000);

  await executor.insert(schema.passwordResetTokens).values({
    userId: opts.userId,
    tokenHash,
    purpose: opts.purpose,
    expiresAt,
  });

  return { rawToken, expiresAt };
}

export async function consumePasswordTokenAndSetPassword(opts: {
  rawToken: string;
  newPassword: string;
  ip?: string | null;
}): Promise<{ userId: string; email: string }> {
  const tokenHash = hashOneTimeToken(opts.rawToken.trim());
  const newHash = await hashPassword(opts.newPassword);
  const db = getDb();

  return db.transaction(async (tx) => {
    const now = new Date();
    const rows = await tx
      .select()
      .from(schema.passwordResetTokens)
      .where(
        and(
          eq(schema.passwordResetTokens.tokenHash, tokenHash),
          isNull(schema.passwordResetTokens.usedAt),
          gt(schema.passwordResetTokens.expiresAt, now)
        )
      )
      .limit(1);

    const tokenRow = rows[0];
    if (!tokenRow) {
      throw new Error('Lien invalide, déjà utilisé ou expiré (validité 30 minutes).');
    }

    const [updatedToken] = await tx
      .update(schema.passwordResetTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(schema.passwordResetTokens.id, tokenRow.id),
          isNull(schema.passwordResetTokens.usedAt)
        )
      )
      .returning({ id: schema.passwordResetTokens.id });

    if (!updatedToken) {
      throw new Error('Ce lien a déjà été utilisé.');
    }

    const [updatedUser] = await tx
      .update(schema.users)
      .set({
        passwordHash: newHash,
        failedLogins: 0,
        lockedUntil: null,
        updatedAt: now,
      })
      .where(eq(schema.users.id, tokenRow.userId))
      .returning({
        id: schema.users.id,
        email: schema.users.email,
        active: schema.users.active,
      });

    if (!updatedUser || !updatedUser.active) {
      throw new Error('Compte introuvable ou désactivé.');
    }

    // Revoke existing sessions on password reset for security
    await tx
      .delete(schema.sessions)
      .where(eq(schema.sessions.userId, updatedUser.id));

    await recordAudit(
      {
        actorId: updatedUser.id,
        action:
          tokenRow.purpose === 'invite'
            ? 'user.accept_invitation'
            : 'user.reset_password',
        entity: 'users',
        entityId: updatedUser.id,
        beforeData: { purpose: tokenRow.purpose },
        afterData: { passwordUpdated: true },
        ip: opts.ip,
      },
      tx
    );

    return { userId: updatedUser.id, email: updatedUser.email };
  });
}
