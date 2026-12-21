import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { contactFormSchema } from '@/lib/contact-schema';
import { SITE_META } from '@/content/site-data';

export async function POST(req: Request) {
  const contentType = req.headers.get('content-type') ?? '';
  let rawPayload: Record<string, unknown>;
  let isHtmlFormPost = false;

  if (
    contentType.includes('application/x-www-form-urlencoded') ||
    contentType.includes('multipart/form-data')
  ) {
    isHtmlFormPost = true;
    const formData = await req.formData();
    const entries = Object.fromEntries(formData.entries());
    rawPayload = {
      ...entries,
      consent: entries.consent === 'on' || entries.consent === 'true',
    };
  } else {
    rawPayload = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  }

  const parsed = contactFormSchema.safeParse(rawPayload);
  if (!parsed.success) {
    const firstMessage =
      parsed.error.issues[0]?.message ?? 'Données du formulaire invalides.';
    if (isHtmlFormPost) {
      const redirectUrl = new URL('/#contact', req.url);
      redirectUrl.searchParams.set('contactError', firstMessage);
      return NextResponse.redirect(redirectUrl, { status: 303 });
    }
    return NextResponse.json(
      { ok: false, error: firstMessage },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const referenceCode = `ST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  const emailBody = [
    `Bonjour Seven Truth,`,
    `Nouvelle demande de contact (${referenceCode}) :`,
    `Nom : ${data.name}`,
    `Téléphone : ${data.phone}`,
    `Type de projet : ${data.projectType}`,
    `Message : ${data.message}`,
  ].join('\n');

  const mailtoUrl = `mailto:${SITE_META.email}?subject=${encodeURIComponent(
    `Demande ${referenceCode} : ${data.projectType}`
  )}&body=${encodeURIComponent(emailBody)}`;

  if (isHtmlFormPost) {
    const redirectUrl = new URL('/#contact', req.url);
    redirectUrl.searchParams.set('contactSent', referenceCode);
    return NextResponse.redirect(redirectUrl, { status: 303 });
  }

  return NextResponse.json(
    {
      ok: true,
      contact: {
        referenceCode,
        name: data.name,
        projectType: data.projectType,
        mailtoUrl,
      },
    },
    { status: 201 }
  );
}
