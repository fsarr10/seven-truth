import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { apiErrorResponse, getSessionUser } from '@/lib/auth/session';
import { ForbiddenError, UnauthorizedError, assertCan } from '@/lib/permissions';
import { detectSafeMimeFromBytes, verifyStorageSignature } from '@/lib/storage';

export async function GET(
  req: Request,
  context: { params: Promise<{ key: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      throw new UnauthorizedError();
    }

    const { key } = await context.params;
    if (!/^[a-z]+-[a-f0-9]+\.(jpg|png|webp|pdf)$/.test(key)) {
      throw new ForbiddenError('Clé de fichier invalide.');
    }

    if (key.startsWith('proofs-')) {
      assertCan(user, 'read', 'finance');
    } else if (key.startsWith('equipment-')) {
      assertCan(user, 'read', 'equipment');
    }

    const { searchParams } = new URL(req.url);
    const validSig = verifyStorageSignature(
      key,
      searchParams.get('exp'),
      searchParams.get('sig')
    );
    if (!validSig) {
      throw new ForbiddenError('Signature URL expirée ou invalide.');
    }

    const filePath = path.resolve(process.cwd(), '.storage', key);
    const bytes = await fs.readFile(filePath);
    const mime = detectSafeMimeFromBytes(bytes);

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        'Content-Type': mime,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
