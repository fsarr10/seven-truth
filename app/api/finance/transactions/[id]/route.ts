import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { apiErrorResponse, getSessionUser, verifyApiCsrf } from '@/lib/auth/session';
import { assertCan, ForbiddenError } from '@/lib/permissions';
import { getDb, schema } from '@/lib/db';

const idSchema = z.string().uuid('Identifiant de transaction invalide.');

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    // Crucial acceptance rule: non-finance role (e.g. influenceur) receives 403 even with exact UUID
    assertCan(user, 'read', 'finance');

    const { id } = await context.params;
    const validId = idSchema.parse(id);
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.transactions)
      .where(eq(schema.transactions.id, validId))
      .limit(1);

    if (!rows[0]) {
      return NextResponse.json({ error: 'Transaction introuvable.' }, { status: 404 });
    }
    return NextResponse.json({ transaction: rows[0] });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function PATCH(req: Request) {
  try {
    verifyApiCsrf(req);
    const user = await getSessionUser();
    assertCan(user, 'update', 'finance');
    throw new ForbiddenError(
      'Registre immuable : une transaction validée ne peut pas être modifiée. Utilisez une écriture de contre-passation.'
    );
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function DELETE(req: Request) {
  try {
    verifyApiCsrf(req);
    const user = await getSessionUser();
    assertCan(user, 'update', 'finance');
    throw new ForbiddenError(
      'Registre immuable : une transaction validée ne peut pas être supprimée.'
    );
  } catch (err) {
    return apiErrorResponse(err);
  }
}
