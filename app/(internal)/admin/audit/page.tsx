import Link from 'next/link';
import { requirePageUser } from '@/lib/auth/session';
import { can } from '@/lib/permissions';
import { listUsersForAdmin } from '@/lib/auth/users';
import { listAuditEntriesForAdmin } from '@/lib/audit-queries';
import { ForbiddenView } from '@/components/ForbiddenView';
import { formatDakarDateTime } from '@/lib/format';

const ENTITIES = [
  'transactions',
  'closed_months',
  'reservations',
  'equipment',
  'equipment_rentals',
  'inventory_audits',
  'projects',
  'tasks',
  'content_posts',
  'users',
  'app_settings',
  'rooms',
  'room_packages',
  'files',
];

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{
    actorId?: string;
    entity?: string;
    fromDate?: string;
    toDate?: string;
  }>;
}) {
  const user = await requirePageUser();
  if (!can(user, 'read', 'audit_log')) {
    return <ForbiddenView />;
  }

  const sp = await searchParams;
  const actorId = sp.actorId?.trim() || undefined;
  const entity = sp.entity?.trim() || undefined;
  const fromDate = sp.fromDate?.trim() || undefined;
  const toDate = sp.toDate?.trim() || undefined;

  const [entries, usersList] = await Promise.all([
    listAuditEntriesForAdmin(user, { actorId, entity, fromDate, toDate }),
    listUsersForAdmin(user),
  ]);

  return (
    <div className="space-y-8">
      <header
        className="pb-5 border-b flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        style={{ borderColor: 'var(--color-border-strong)' }}
      >
        <div>
          <h1 className="font-display text-3xl md:text-4xl leading-none">
            Journal d’audit immuable
          </h1>
          <p className="text-sm mt-2" style={{ color: 'var(--color-ink-muted)' }}>
            Historique complet des écritures (verrouillé par trigger Postgres).
          </p>
        </div>
        <span className="st-badge font-mono-num">{entries.length} entrée(s)</span>
      </header>

      <form
        method="GET"
        action="/admin/audit"
        className="st-panel p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
      >
        <div>
          <label htmlFor="aud-actor" className="st-label">
            Personne
          </label>
          <select
            id="aud-actor"
            name="actorId"
            defaultValue={actorId ?? ''}
            className="st-select"
          >
            <option value="">Tous les utilisateurs</option>
            {usersList.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="aud-entity" className="st-label">
            Module / Table
          </label>
          <select
            id="aud-entity"
            name="entity"
            defaultValue={entity ?? ''}
            className="st-select"
          >
            <option value="">Tous les modules</option>
            {ENTITIES.map((ent) => (
              <option key={ent} value={ent}>
                {ent}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="aud-from" className="st-label">
            Du
          </label>
          <input
            id="aud-from"
            name="fromDate"
            type="date"
            defaultValue={fromDate ?? ''}
            className="st-input"
          />
        </div>

        <div>
          <label htmlFor="aud-to" className="st-label">
            Au
          </label>
          <input
            id="aud-to"
            name="toDate"
            type="date"
            defaultValue={toDate ?? ''}
            className="st-input"
          />
        </div>

        <div className="flex gap-2">
          <button type="submit" className="st-btn-primary flex-1">
            Filtrer
          </button>
          <Link href="/admin/audit" className="st-btn-secondary no-underline">
            RAZ
          </Link>
        </div>
      </form>

      <div className="overflow-x-auto border rounded-sm" style={{ borderColor: 'var(--color-border-strong)' }}>
        <table className="st-table">
          <thead>
            <tr>
              <th>Date (Dakar)</th>
              <th>Auteur</th>
              <th>Action</th>
              <th>Module / ID</th>
              <th>IP</th>
              <th>Données (avant / après)</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td className="font-mono-num text-xs whitespace-nowrap">
                  {formatDakarDateTime(e.at)}
                </td>
                <td className="text-xs">
                  <div className="font-medium">{e.actorName ?? 'Système'}</div>
                  <div style={{ color: 'var(--color-ink-subtle)' }}>
                    {e.actorEmail ?? ''}
                  </div>
                </td>
                <td className="font-mono-num text-xs font-semibold">{e.action}</td>
                <td className="font-mono-num text-xs">
                  {e.entity}
                  <div style={{ color: 'var(--color-ink-subtle)' }}>
                    {e.entityId.slice(0, 12)}
                  </div>
                </td>
                <td className="font-mono-num text-xs">{e.ip ?? '—'}</td>
                <td className="text-xs max-w-md">
                  <details>
                    <summary className="cursor-pointer underline">
                      Inspecter JSON
                    </summary>
                    <pre
                      className="mt-1 p-2 rounded-sm overflow-x-auto font-mono-num text-[11px]"
                      style={{ backgroundColor: 'var(--color-paper-2)' }}
                    >
                      {JSON.stringify(
                        { before: e.beforeData, after: e.afterData },
                        null,
                        2
                      )}
                    </pre>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
