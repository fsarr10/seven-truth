import { and, desc, eq, gte, lt } from 'drizzle-orm';
import { getDb, schema } from './db';
import { assertCan, type PermissionUser } from './permissions';
import { parseDakarDateTime } from './format';

export interface AuditFilter {
  actorId?: string;
  entity?: string;
  fromDate?: string; // YYYY-MM-DD
  toDate?: string; // YYYY-MM-DD
  limit?: number;
}

export async function listAuditEntriesForAdmin(
  actor: PermissionUser,
  filter: AuditFilter = {}
) {
  assertCan(actor, 'read', 'audit_log');
  const db = getDb();

  const conditions = [];
  if (filter.actorId) {
    conditions.push(eq(schema.auditLog.actorId, filter.actorId));
  }
  if (filter.entity) {
    conditions.push(eq(schema.auditLog.entity, filter.entity));
  }
  if (filter.fromDate) {
    conditions.push(
      gte(schema.auditLog.at, parseDakarDateTime(filter.fromDate, '00:00'))
    );
  }
  if (filter.toDate) {
    const endExclusive = new Date(
      parseDakarDateTime(filter.toDate, '00:00').getTime() + 24 * 60 * 60 * 1000
    );
    conditions.push(lt(schema.auditLog.at, endExclusive));
  }

  return db
    .select({
      id: schema.auditLog.id,
      actorId: schema.auditLog.actorId,
      actorName: schema.users.name,
      actorEmail: schema.users.email,
      actorRole: schema.users.role,
      action: schema.auditLog.action,
      entity: schema.auditLog.entity,
      entityId: schema.auditLog.entityId,
      beforeData: schema.auditLog.beforeData,
      afterData: schema.auditLog.afterData,
      ip: schema.auditLog.ip,
      at: schema.auditLog.at,
    })
    .from(schema.auditLog)
    .leftJoin(schema.users, eq(schema.auditLog.actorId, schema.users.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(schema.auditLog.id))
    .limit(filter.limit ?? 200);
}
