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
      <header className="pb-6 border-b border-ink flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-num text-xs text-neutral-500">
            TRAÇABILITÉ · REGISTRE EN LECTURE SEULE
          </p>
          <h1 className="font-display text-2xl md:text-3xl leading-none mt-1">
            JOURNAL D’AUDIT
          </h1>
        </div>
        <span className="st-badge">{entries.length} écriture(s)</span>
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

      {/* Mobile Cards (< 768px) */}
      <div className="md:hidden space-y-3">
        {entries.map((e) => (
          <article
            key={e.id}
            className="border border-ink bg-paper p-4 space-y-2 text-xs"
          >
            <div className="flex items-center justify-between font-mono-num">
              <strong className="text-ink">{e.action}</strong>
              <span className="text-neutral-500">
                {formatDakarDateTime(e.at)}
              </span>
            </div>
            <div className="text-neutral-700">
              {e.actorName ?? 'Système'} · {e.entity} #{e.entityId.slice(0, 8)}
            </div>
          </article>
        ))}
      </div>

      {/* Desktop Table (>= 768px) */}
      <div className="hidden md:block overflow-x-auto border border-ink">
        <table className="st-table">
          <thead>
            <tr>
              <th>Date (Dakar)</th>
              <th>Auteur</th>
              <th>Action</th>
              <th>Module / ID</th>
              <th>IP</th>
              <th>Données</th>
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
                  <div className="text-neutral-500">{e.actorEmail ?? ''}</div>
                </td>
                <td className="font-mono-num text-xs font-semibold">
                  {e.action}
                </td>
                <td className="font-mono-num text-xs">
                  {e.entity}
                  <div className="text-neutral-500">
                    {e.entityId.slice(0, 12)}
                  </div>
                </td>
                <td className="font-mono-num text-xs">{e.ip ?? '—'}</td>
                <td className="text-xs max-w-md">
                  <details>
                    <summary className="cursor-pointer underline">
                      Inspecter JSON
                    </summary>
                    <pre className="mt-1 p-2 bg-neutral-50 border border-neutral-300 overflow-x-auto font-mono-num text-xs">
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
