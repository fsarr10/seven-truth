import fs from 'node:fs/promises';
import path from 'node:path';

export interface OutboundEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/**
 * Sends transactional emails (invitations and one-time password resets).
 * Uses Resend HTTP API when RESEND_API_KEY is configured in production;
 * otherwise writes structured JSON messages into `.outbox/` (outside public webroot, never logged to stdout)
 * so local development and Playwright E2E tests can inspect delivered links without leaking PII to console.
 */
export async function sendTransactionalEmail(msg: OutboundEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.EMAIL_FROM?.trim() || 'Seven Truth <ne-pas-repondre@seventruth.sn>';

  if (apiKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [msg.to],
        subject: msg.subject,
        text: msg.text,
        html: msg.html,
      }),
    });
    if (!res.ok) {
      throw new Error(`Échec d'envoi d'email (HTTP ${res.status})`);
    }
    return;
  }

  const outboxDir = path.resolve(process.cwd(), '.outbox');
  await fs.mkdir(outboxDir, { recursive: true });
  const filePath = path.join(
    outboxDir,
    `${Date.now()}-${msg.to.replace(/[^a-zA-Z0-9._-]/g, '_')}.json`
  );
  await fs.writeFile(
    filePath,
    JSON.stringify(
      {
        from,
        to: msg.to,
        subject: msg.subject,
        text: msg.text,
        html: msg.html,
        sentAt: new Date().toISOString(),
      },
      null,
      2
    ),
    'utf8'
  );
}
