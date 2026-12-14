import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  apiErrorResponse,
  getRequestIp,
  getSessionUser,
  verifyApiCsrf,
} from '@/lib/auth/session';
import { assertCan, ForbiddenError } from '@/lib/permissions';
import { MAX_UPLOAD_BYTES, uploadVerifiedFile } from '@/lib/storage';
import { recordAudit } from '@/lib/audit';

const folderSchema = z.enum(['equipment', 'proofs', 'logos']);

export async function POST(req: Request) {
  try {
    verifyApiCsrf(req);
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Authentification requise.' },
        { status: 401 }
      );
    }

    const formData = await req.formData();
    const folderRaw = String(formData.get('folder') ?? 'proofs');
    const folder = folderSchema.parse(folderRaw);

    if (folder === 'proofs') {
      assertCan(user, 'create', 'finance');
    } else if (folder === 'equipment') {
      assertCan(user, 'create', 'equipment');
    } else if (folder === 'logos') {
      assertCan(user, 'manage_settings', 'settings');
    } else {
      throw new ForbiddenError();
    }

    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Aucun fichier valide fourni.' },
        { status: 400 }
      );
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: 'Fichier trop volumineux (maximum 5 Mo).' },
        { status: 400 }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const uploaded = await uploadVerifiedFile({ folder, bytes });
    const ip = await getRequestIp();

    await recordAudit({
      actorId: user.id,
      action: 'storage.upload',
      entity: 'files',
      entityId: uploaded.url,
      afterData: {
        folder,
        mime: uploaded.mime,
        sizeBytes: bytes.length,
      },
      ip,
    });

    return NextResponse.json(uploaded, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
