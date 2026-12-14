import { headers, cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { and, eq, gt } from 'drizzle-orm';
import { ZodError } from 'zod';
import { auth, SESSION_COOKIE_NAME } from './index';
import { getDb, schema } from '../db';
import {
  assertCan,
  ForbiddenError,
  UnauthorizedError,
  type PermissionAction,
  type PermissionResource,
  type PermissionUser,
  type ResourceKind,
  type Role,
} from '../permissions';
import { RateLimitError } from '../rate-limit';

export interface AuthenticatedUser extends PermissionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  active: boolean;
}

/**
 * Resolves the currently authenticated user directly verified against Neon's `sessions` and `users` tables.
 * If the user was deactivated (`active = false`), returns `null` immediately.
 */
export async function getSessionUser(): Promise<AuthenticatedUser | null> {
  const session = await auth();
  if (session?.user?.id && session.user.active) {
    return {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      role: session.user.role,
      active: session.user.active,
    };
  }

  // Direct cookie fallback check against DB sessions
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const db = getDb();
  const rows = await db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      role: schema.users.role,
      active: schema.users.active,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
    .where(
      and(
        eq(schema.sessions.sessionToken, rawToken),
        gt(schema.sessions.expires, new Date())
      )
    )
    .limit(1);

  const u = rows[0];
  if (!u || !u.active) return null;
  return u;
}

export async function requirePageUser(): Promise<AuthenticatedUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }
  return user;
}

export async function requirePagePermission(
  action: PermissionAction,
  resource: ResourceKind | PermissionResource
): Promise<AuthenticatedUser> {
  const user = await requirePageUser();
  assertCan(user, action, resource);
  return user;
}

export async function requireActionPermission(
  action: PermissionAction,
  resource: ResourceKind | PermissionResource
): Promise<{ user: AuthenticatedUser; ip: string | null }> {
  const user = await getSessionUser();
  assertCan(user, action, resource);
  const ip = await getRequestIp();
  return { user: user!, ip };
}

export async function getRequestIp(): Promise<string | null> {
  try {
    const h = await headers();
    return h.get('x-forwarded-for') ?? h.get('x-real-ip') ?? null;
  } catch {
    return null;
  }
}

/**
 * Verifies Origin / Host header match on mutating API Route Handlers to prevent CSRF attacks.
 */
export function verifyApiCsrf(req: Request): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return;
  }
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (!origin || !host) {
    throw new ForbiddenError('Requête refusée : en-tête Origin manquant (protection CSRF).');
  }
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ForbiddenError('Requête refusée : en-tête Origin invalide.');
  }
  if (originHost !== host) {
    throw new ForbiddenError('Requête refusée : origine non autorisée (CSRF).');
  }
}

export function apiErrorResponse(err: unknown): NextResponse {
  if (err instanceof UnauthorizedError) {
    return NextResponse.json({ error: err.message }, { status: 401 });
  }
  if (err instanceof ForbiddenError) {
    return NextResponse.json({ error: err.message }, { status: 403 });
  }
  if (err instanceof RateLimitError) {
    return NextResponse.json(
      { error: err.message },
      {
        status: 429,
        headers: { 'Retry-After': String(err.retryAfterSeconds) },
      }
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: 'Données invalides.',
        issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
      { status: 400 }
    );
  }
  if (err instanceof Error) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
  return NextResponse.json({ error: 'Erreur interne du serveur.' }, { status: 500 });
}
