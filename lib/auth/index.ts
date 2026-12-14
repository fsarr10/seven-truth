import crypto from 'node:crypto';
import NextAuth, { CredentialsSignin, type DefaultSession } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { DrizzleAdapter } from '@auth/drizzle-adapter';
import { and, eq, gt } from 'drizzle-orm';
import { getDb, schema } from '../db';
import { RateLimitError } from '../rate-limit';
import { AccountLockedError, authenticateCredentials } from './credentials';
import type { Role } from '../permissions';

declare module 'next-auth' {
  interface User {
    role?: Role;
    active?: boolean;
  }
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: Role;
      active: boolean;
    } & DefaultSession['user'];
  }
}

export class AccountLockedLoginError extends CredentialsSignin {
  override code = 'account_locked';
}

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export const SESSION_COOKIE_NAME =
  process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== 'false'
    ? '__Secure-seventruth.session-token'
    : 'seventruth.session-token';

const isSecureCookie =
  process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE !== 'false';

export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const db = getDb();
  const adapter = DrizzleAdapter(db, {
    usersTable: schema.users,
    accountsTable: schema.accounts,
    sessionsTable: schema.sessions,
    verificationTokensTable: schema.verificationTokens,
  });

  return {
    adapter,
    trustHost: true,
    secret: process.env.AUTH_SECRET,
    pages: {
      signIn: '/login',
    },
    session: {
      strategy: 'jwt',
      maxAge: SESSION_TTL_SECONDS,
    },
    cookies: {
      sessionToken: {
        name: SESSION_COOKIE_NAME,
        options: {
          httpOnly: true,
          sameSite: 'lax',
          path: '/',
          secure: isSecureCookie,
        },
      },
    },
    jwt: {
      async encode({ token }) {
        if (!token?.sub) return '';
        if (typeof token.sessionToken === 'string' && token.sessionToken.length > 0) {
          const existing = await db
            .select({ sessionToken: schema.sessions.sessionToken })
            .from(schema.sessions)
            .where(
              and(
                eq(schema.sessions.sessionToken, token.sessionToken),
                gt(schema.sessions.expires, new Date())
              )
            )
            .limit(1);
          if (existing[0]) {
            return existing[0].sessionToken;
          }
        }
        const sessionToken = crypto.randomUUID();
        const expires = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
        await db.insert(schema.sessions).values({
          sessionToken,
          userId: token.sub,
          expires,
        });
        return sessionToken;
      },
      async decode({ token }) {
        if (!token) return null;
        const rows = await db
          .select({
            sessionToken: schema.sessions.sessionToken,
            expires: schema.sessions.expires,
            userId: schema.users.id,
            email: schema.users.email,
            name: schema.users.name,
            role: schema.users.role,
            active: schema.users.active,
          })
          .from(schema.sessions)
          .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
          .where(
            and(
              eq(schema.sessions.sessionToken, token),
              gt(schema.sessions.expires, new Date())
            )
          )
          .limit(1);

        const row = rows[0];
        if (!row || !row.active) {
          return null;
        }

        return {
          sub: row.userId,
          email: row.email,
          name: row.name,
          role: row.role,
          active: row.active,
          sessionToken: row.sessionToken,
        };
      },
    },
    providers: [
      Credentials({
        name: 'Identifiants Seven Truth',
        credentials: {
          email: { label: 'Email', type: 'email' },
          password: { label: 'Mot de passe', type: 'password' },
        },
        async authorize(credentials, request) {
          const ip =
            request?.headers?.get('x-forwarded-for') ??
            request?.headers?.get('x-real-ip') ??
            null;
          try {
            return await authenticateCredentials(
              String(credentials?.email ?? ''),
              String(credentials?.password ?? ''),
              ip
            );
          } catch (err) {
            if (err instanceof AccountLockedError || err instanceof RateLimitError) {
              throw new AccountLockedLoginError();
            }
            return null;
          }
        },
      }),
    ],
    callbacks: {
      async jwt({ token, user }) {
        if (user) {
          token.sub = user.id;
          token.role = user.role;
          token.active = true;
        }
        return token;
      },
      async session({ session, token }) {
        if (token?.sub && token?.role) {
          session.user = {
            ...session.user,
            id: token.sub,
            email: String(token.email ?? ''),
            name: String(token.name ?? ''),
            role: token.role as Role,
            active: Boolean(token.active),
          };
        }
        return session;
      },
    },
    events: {
      async signOut(message) {
        const tokenObj = 'token' in message ? message.token : null;
        const st =
          tokenObj && typeof tokenObj.sessionToken === 'string'
            ? tokenObj.sessionToken
            : null;
        if (st) {
          await db
            .delete(schema.sessions)
            .where(eq(schema.sessions.sessionToken, st));
        }
      },
    },
  };
});
