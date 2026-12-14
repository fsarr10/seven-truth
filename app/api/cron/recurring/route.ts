import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { apiErrorResponse, getRequestIp, getSessionUser } from '@/lib/auth/session';
import { ForbiddenError, assertCan } from '@/lib/permissions';
import { getDb, schema } from '@/lib/db';
import { generateMonthlyRecurringExpenses } from '@/lib/finance';

function verifyCronSecret(authHeader: string | null): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || !authHeader) return false;
  const expected = `Bearer ${secret}`;
  if (authHeader.length !== expected.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(authHeader),
    Buffer.from(expected)
  );
}

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('authorization');
    const isCron = verifyCronSecret(authHeader);
    let actorId: string;

    if (isCron) {
      const db = getDb();
      const admins = await db
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(eq(schema.users.role, 'admin'))
        .limit(1);
      if (!admins[0]) {
        throw new ForbiddenError('Aucun administrateur système trouvé.');
      }
      actorId = admins[0].id;
    } else {
      const user = await getSessionUser();
      assertCan(user, 'create', 'finance');
      actorId = user!.id;
    }

    const { searchParams } = new URL(req.url);
    const month = searchParams.get('month') ?? undefined;
    const ip = await getRequestIp();

    const result = await generateMonthlyRecurringExpenses({
      actorId,
      month,
      ip,
    });

    return NextResponse.json(result);
  } catch (err) {
    return apiErrorResponse(err);
  }
}
