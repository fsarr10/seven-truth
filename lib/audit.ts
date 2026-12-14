import net from 'node:net';
import { getDb, schema, type DbExecutor } from './db';

export interface AuditEntryInput {
  actorId: string | null;
  action: string;
  entity: string;
  entityId: string;
  beforeData?: unknown;
  afterData?: unknown;
  ip?: string | null;
}

function sanitizeIp(rawIp?: string | null): string | null {
  if (!rawIp) return null;
  const first = rawIp.split(',')[0]?.trim();
  if (!first) return null;
  // Strip IPv4 port if present (e.g. 127.0.0.1:54321)
  const withoutPort =
    first.includes('.') && first.includes(':') && !first.includes('::')
      ? first.split(':')[0] ?? first
      : first;
  return net.isIP(withoutPort) !== 0 ? withoutPort : null;
}

const REDACTED_AUDIT_KEYS = new Set([
  'password',
  'passwordHash',
  'password_hash',
  'token',
  'tokenHash',
  'token_hash',
  'sessionToken',
  'session_token',
]);

function scrubSensitive(data: unknown): unknown {
  if (data === null || data === undefined) return null;
  if (data instanceof Date) return data.toISOString();
  if (Array.isArray(data)) return data.map(scrubSensitive);
  if (typeof data === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
      if (REDACTED_AUDIT_KEYS.has(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = scrubSensitive(v);
      }
    }
    return out;
  }
  return data;
}

/**
 * Records an immutable audit trail entry inside the caller's DB transaction (or directly on pool).
 * Sensitive secrets/hashes are automatically scrubbed before JSONB serialization.
 */
export async function recordAudit(
  entry: AuditEntryInput,
  executor: DbExecutor = getDb()
): Promise<void> {
  await executor.insert(schema.auditLog).values({
    actorId: entry.actorId,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId,
    beforeData:
      entry.beforeData === undefined ? null : scrubSensitive(entry.beforeData),
    afterData:
      entry.afterData === undefined ? null : scrubSensitive(entry.afterData),
    ip: sanitizeIp(entry.ip),
  });
}

/**
 * Wraps any write mutation inside a Neon Pool PostgreSQL transaction and guarantees
 * an immutable audit_log entry is committed atomically alongside the business write.
 */
export async function withAuditedTransaction<T>(
  fn: (tx: Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0]) => Promise<{
    result: T;
    audit: AuditEntryInput | AuditEntryInput[];
  }>
): Promise<T> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const { result, audit } = await fn(tx);
    const entries = Array.isArray(audit) ? audit : [audit];
    for (const item of entries) {
      await recordAudit(item, tx);
    }
    return result;
  });
}
