import crypto from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '../db';
import {
  assertCan,
  ForbiddenError,
  ROLES,
  type PermissionUser,
  type Role,
} from '../permissions';
import { hashPassword } from './password';
import { createOneTimePasswordToken } from './tokens';
import { sendTransactionalEmail } from '../mail';
import { recordAudit } from '../audit';
import { checkAndConsumeRateLimit } from '../rate-limit';

export const inviteUserSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email invalide.'),
  name: z.string().trim().min(2, 'Nom requis (2 caractères minimum).').max(120),
  role: z.enum(ROLES),
});

export const updateUserRoleSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(ROLES),
});

export const toggleUserActiveSchema = z.object({
  userId: z.string().uuid(),
  active: z.boolean(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email invalide.'),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(20),
  password: z
    .string()
    .min(8, 'Le mot de passe doit contenir au moins 8 caractères.')
    .max(200),
});

function getAppBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000').replace(
    /\/$/,
    ''
  );
}

/**
 * Admin-only account creation with email invitation link. No public registration exists.
 */
export async function inviteUserByAdmin(opts: {
  actor: PermissionUser;
  input: z.infer<typeof inviteUserSchema>;
  ip?: string | null;
}) {
  assertCan(opts.actor, 'manage_users', {
    kind: 'users',
    newRole: opts.input.role,
  });
  const parsed = inviteUserSchema.parse(opts.input);
  const db = getDb();

  await checkAndConsumeRateLimit(
    {
      key: `email:invite:${opts.actor.id}`,
      maxAttempts: 20,
      windowSeconds: 3600,
      blockSeconds: 1800,
    },
    db
  );

  // Set an unusable random password until the invitee sets their own via the one-time token
  const placeholderHash = await hashPassword(
    crypto.randomBytes(32).toString('hex')
  );

  const { createdUser, rawToken } = await db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, parsed.email))
      .limit(1);

    if (existing[0]) {
      throw new Error('Un compte avec cette adresse email existe déjà.');
    }

    const [inserted] = await tx
      .insert(schema.users)
      .values({
        email: parsed.email,
        name: parsed.name,
        passwordHash: placeholderHash,
        role: parsed.role,
        active: true,
      })
      .returning({
        id: schema.users.id,
        email: schema.users.email,
        name: schema.users.name,
        role: schema.users.role,
        active: schema.users.active,
        createdAt: schema.users.createdAt,
      });

    const user = inserted!;
    const tokenRes = await createOneTimePasswordToken(
      {
        userId: user.id,
        purpose: 'invite',
        ttlMinutes: 60 * 48,
      },
      tx
    );

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'user.invite',
        entity: 'users',
        entityId: user.id,
        beforeData: null,
        afterData: {
          email: user.email,
          name: user.name,
          role: user.role,
        },
        ip: opts.ip,
      },
      tx
    );

    return { createdUser: user, rawToken: tokenRes.rawToken };
  });

  const inviteUrl = `${getAppBaseUrl()}/reset-password?token=${encodeURIComponent(rawToken)}&mode=invite`;

  await sendTransactionalEmail({
    to: createdUser.email,
    subject: 'Invitation à rejoindre l’espace interne Seven Truth',
    text: `Bonjour ${createdUser.name},\n\nVous avez été invité(e) sur l'espace interne Seven Truth avec le rôle "${createdUser.role}".\nActivez votre compte via ce lien à usage unique :\n${inviteUrl}\n`,
    html: `<p>Bonjour <strong>${createdUser.name}</strong>,</p><p>Vous avez été invité(e) sur l'espace interne <strong>Seven Truth</strong>.</p><p><a href="${inviteUrl}">Définir mon mot de passe et activer mon accès</a></p>`,
  });

  return { user: createdUser, inviteUrl };
}

/**
 * Admin changes a user's role. Guardrail: an admin CANNOT remove their own admin role.
 */
export async function changeUserRoleByAdmin(opts: {
  actor: PermissionUser;
  input: z.infer<typeof updateUserRoleSchema>;
  ip?: string | null;
}) {
  const parsed = updateUserRoleSchema.parse(opts.input);

  if (parsed.userId === opts.actor.id && parsed.role !== 'admin') {
    throw new ForbiddenError(
      'Garde-fou : un administrateur ne peut pas se retirer son propre rôle admin.'
    );
  }

  assertCan(opts.actor, 'manage_users', {
    kind: 'users',
    targetUserId: parsed.userId,
    newRole: parsed.role,
  });

  const db = getDb();
  return db.transaction(async (tx) => {
    const existingRows = await tx
      .select({
        id: schema.users.id,
        email: schema.users.email,
        role: schema.users.role,
        active: schema.users.active,
      })
      .from(schema.users)
      .where(eq(schema.users.id, parsed.userId))
      .limit(1);

    const before = existingRows[0];
    if (!before) {
      throw new Error('Utilisateur introuvable.');
    }

    const [updated] = await tx
      .update(schema.users)
      .set({ role: parsed.role, updatedAt: new Date() })
      .where(eq(schema.users.id, parsed.userId))
      .returning({
        id: schema.users.id,
        email: schema.users.email,
        name: schema.users.name,
        role: schema.users.role,
        active: schema.users.active,
      });

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'user.change_role',
        entity: 'users',
        entityId: parsed.userId,
        beforeData: { role: before.role },
        afterData: { role: parsed.role },
        ip: opts.ip,
      },
      tx
    );

    return updated!;
  });
}

/**
 * Admin deactivates or reactivates an account.
 * A deactivated account loses ALL database sessions immediately in the same transaction.
 */
export async function setUserActiveByAdmin(opts: {
  actor: PermissionUser;
  input: z.infer<typeof toggleUserActiveSchema>;
  ip?: string | null;
}) {
  const parsed = toggleUserActiveSchema.parse(opts.input);
  assertCan(opts.actor, 'manage_users', 'users');

  if (parsed.userId === opts.actor.id && !parsed.active) {
    throw new ForbiddenError(
      'Garde-fou : un administrateur ne peut pas désactiver son propre compte.'
    );
  }

  const db = getDb();
  return db.transaction(async (tx) => {
    const existingRows = await tx
      .select({
        id: schema.users.id,
        active: schema.users.active,
      })
      .from(schema.users)
      .where(eq(schema.users.id, parsed.userId))
      .limit(1);

    const before = existingRows[0];
    if (!before) {
      throw new Error('Utilisateur introuvable.');
    }

    const [updated] = await tx
      .update(schema.users)
      .set({
        active: parsed.active,
        failedLogins: parsed.active ? 0 : undefined,
        lockedUntil: parsed.active ? null : undefined,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, parsed.userId))
      .returning({
        id: schema.users.id,
        email: schema.users.email,
        name: schema.users.name,
        role: schema.users.role,
        active: schema.users.active,
      });

    if (!parsed.active) {
      // Immediate revocation of every active session in Neon
      await tx
        .delete(schema.sessions)
        .where(eq(schema.sessions.userId, parsed.userId));
    }

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: parsed.active ? 'user.reactivate' : 'user.deactivate',
        entity: 'users',
        entityId: parsed.userId,
        beforeData: { active: before.active },
        afterData: { active: parsed.active },
        ip: opts.ip,
      },
      tx
    );

    return updated!;
  });
}

/**
 * Initiates a password reset email with a single-use token expiring in 30 minutes.
 * Always responds uniformly so email enumeration is impossible, and rate-limits requests.
 */
export async function requestPasswordResetEmail(opts: {
  email: string;
  ip?: string | null;
}): Promise<void> {
  const parsed = forgotPasswordSchema.parse({ email: opts.email });
  const db = getDb();

  await checkAndConsumeRateLimit(
    {
      key: `email:reset:${opts.ip ?? 'unknown'}:${parsed.email}`,
      maxAttempts: 3,
      windowSeconds: 30 * 60,
      blockSeconds: 30 * 60,
    },
    db
  );

  const rows = await db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      active: schema.users.active,
    })
    .from(schema.users)
    .where(eq(schema.users.email, parsed.email))
    .limit(1);

  const user = rows[0];
  if (!user || !user.active) {
    // Do not disclose whether account exists
    return;
  }

  const { rawToken } = await db.transaction(async (tx) => {
    const tokenRes = await createOneTimePasswordToken(
      {
        userId: user.id,
        purpose: 'reset',
        ttlMinutes: 30,
      },
      tx
    );

    await recordAudit(
      {
        actorId: user.id,
        action: 'user.request_password_reset',
        entity: 'users',
        entityId: user.id,
        afterData: { expiresInMinutes: 30 },
        ip: opts.ip,
      },
      tx
    );

    return tokenRes;
  });

  const resetUrl = `${getAppBaseUrl()}/reset-password?token=${encodeURIComponent(rawToken)}`;

  await sendTransactionalEmail({
    to: user.email,
    subject: 'Réinitialisation de votre mot de passe — Seven Truth',
    text: `Bonjour ${user.name},\n\nVous avez demandé la réinitialisation de votre mot de passe Seven Truth.\nCe lien à usage unique expire dans 30 minutes :\n${resetUrl}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez cet email.`,
    html: `<p>Bonjour <strong>${user.name}</strong>,</p><p>Utilisez ce lien à usage unique (valide <strong>30 minutes</strong>) pour définir un nouveau mot de passe :</p><p><a href="${resetUrl}">Réinitialiser mon mot de passe</a></p>`,
  });
}

export async function listUsersForAdmin(actor: PermissionUser) {
  assertCan(actor, 'read', 'users');
  const db = getDb();
  return db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      role: schema.users.role,
      active: schema.users.active,
      failedLogins: schema.users.failedLogins,
      lockedUntil: schema.users.lockedUntil,
      createdAt: schema.users.createdAt,
    })
    .from(schema.users)
    .orderBy(desc(schema.users.createdAt));
}
