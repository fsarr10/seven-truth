import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { put } from '@vercel/blob';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export type AllowedMime =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'application/pdf';

const EXTENSION_BY_MIME: Record<AllowedMime, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

/**
 * Inspects file magic bytes (never trusting client-provided Content-Type or filename)
 * and blocks executables (ELF, PE/MZ, scripts, HTML/SVG).
 */
export function detectSafeMimeFromBytes(buf: Buffer): AllowedMime {
  if (buf.length < 12) {
    throw new Error('Fichier invalide ou trop court.');
  }
  if (buf.length > MAX_UPLOAD_BYTES) {
    throw new Error('Fichier trop volumineux (maximum 5 Mo).');
  }

  // Explicitly reject executable signatures (ELF 0x7F 'E' 'L' 'F', Windows MZ 0x4D 0x5A, shebang #!)
  if (
    (buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) ||
    (buf[0] === 0x4d && buf[1] === 0x5a) ||
    (buf[0] === 0x23 && buf[1] === 0x21)
  ) {
    throw new Error('Type de fichier interdit : exécutable détecté.');
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  // PDF: "%PDF-"
  if (buf.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }

  throw new Error(
    'Format non autorisé. Seuls les fichiers JPEG, PNG, WebP et PDF authentiques sont acceptés.'
  );
}

function getSigningSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    return 'seven-truth-dev-storage-signing-secret-2026';
  }
  return secret;
}

export function signStorageUrl(key: string, ttlSeconds = 60 * 60 * 24 * 365): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${key}:${exp}`)
    .digest('hex');
  return `/api/files/${encodeURIComponent(key)}?exp=${exp}&sig=${sig}`;
}

export function verifyStorageSignature(
  key: string,
  expStr: string | null,
  sig: string | null
): boolean {
  if (!expStr || !sig) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${key}:${exp}`)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } catch {
    return false;
  }
}

export async function uploadVerifiedFile(opts: {
  folder: 'equipment' | 'proofs' | 'logos';
  bytes: Buffer;
}): Promise<{ url: string; mime: AllowedMime }> {
  const mime = detectSafeMimeFromBytes(opts.bytes);
  const ext = EXTENSION_BY_MIME[mime];
  const randomId = crypto.randomBytes(20).toString('hex');
  const objectKey = `${opts.folder}-${randomId}.${ext}`;

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (blobToken) {
    const uploaded = await put(`${opts.folder}/${randomId}.${ext}`, opts.bytes, {
      access: 'public',
      addRandomSuffix: true,
      contentType: mime,
      token: blobToken,
    });
    return { url: uploaded.url, mime };
  }

  // Private storage directory outside public/ served exclusively via HMAC-signed URL
  const storageDir = path.resolve(process.cwd(), '.storage');
  await fs.mkdir(storageDir, { recursive: true });
  await fs.writeFile(path.join(storageDir, objectKey), opts.bytes);

  return {
    url: signStorageUrl(objectKey),
    mime,
  };
}
