import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, schema } from '@/lib/db';

const providerSchema = z.enum(['wave', 'orange_money']);

/**
 * Prepared webhook endpoint for future Wave & Orange Money automatic reconciliation (Phase 2).
 * Currently records verified webhook envelopes in `payment_webhook_events` without mutating the financial ledger.
 */
export async function POST(req: Request) {
  const configuredSecret = process.env.PAYMENT_WEBHOOK_SECRET?.trim();
  if (!configuredSecret) {
    return NextResponse.json(
      {
        status: 'disabled',
        message:
          'Intégration automatique Wave / Orange Money non activée dans cette phase (saisie manuelle avec référence unique).',
      },
      { status: 501 }
    );
  }

  const providedSig = req.headers.get('x-webhook-signature');
  if (!providedSig || providedSig !== configuredSecret) {
    return NextResponse.json({ error: 'Signature webhook invalide.' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const parsedProvider = providerSchema.safeParse(searchParams.get('provider'));
  if (!parsedProvider.success) {
    return NextResponse.json({ error: 'Provider inconnu.' }, { status: 400 });
  }

  const payload = await req.json().catch(() => null);
  if (!payload || typeof payload !== 'object') {
    return NextResponse.json({ error: 'Payload JSON invalide.' }, { status: 400 });
  }

  const db = getDb();
  await db.insert(schema.paymentWebhookEvents).values({
    provider: parsedProvider.data,
    externalEventId:
      typeof (payload as { id?: unknown }).id === 'string'
        ? (payload as { id: string }).id
        : null,
    payload,
    signatureValid: true,
  });

  return NextResponse.json({ received: true }, { status: 202 });
}
