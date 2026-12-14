import { requirePageUser } from '@/lib/auth/session';
import { can, canSeeFinancialAmounts } from '@/lib/permissions';
import { ForbiddenView } from '@/components/ForbiddenView';
import {
  formatDakarDateTime,
  formatFcfa,
  getDakarParts,
} from '@/lib/format';
import {
  EQUIPMENT_STATUS_LABELS,
  listEquipmentForUser,
  listEquipmentRentalsForUser,
  listInventoryAudits,
} from '@/lib/equipment';
import {
  AdminCreateEquipmentFormClient,
  AdminMonthlyAuditFormClient,
  EquipmentCheckoutFormClient,
  EquipmentReturnFormClient,
  type EquipmentCardItem,
} from './EquipmentClient';

export default async function EquipmentPage() {
  const user = await requirePageUser();
  if (!can(user, 'read', 'equipment')) {
    return <ForbiddenView />;
  }

  const [items, rentals, audits] = await Promise.all([
    listEquipmentForUser(user),
    listEquipmentRentalsForUser(user),
    listInventoryAudits(user),
  ]);

  const showPrices = canSeeFinancialAmounts(user);
  const isAdmin = user.role === 'admin';
  const canCheckout = can(user, 'checkout', 'equipment_rentals');
  const canReturn = can(user, 'return', 'equipment_rentals');
  const canAudit = can(user, 'inventory_audit', 'equipment');

  const todayParts = getDakarParts(new Date());
  const defaultDueDate = getDakarParts(
    new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
  ).isoDate;

  const availableItems = items.filter(
    (i) => i.status === 'available'
  ) as EquipmentCardItem[];
  const overdueRentals = rentals.filter((r) => r.isOverdue);

  return (
    <div className="space-y-8">
      <header
        className="pb-5 border-b flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        style={{ borderColor: 'var(--color-border-strong)' }}
      >
        <div>
          <h1 className="font-display text-3xl md:text-4xl leading-none">
            Parc matériel & locations
          </h1>
          <p className="text-sm mt-2" style={{ color: 'var(--color-ink-muted)' }}>
            Suivi des sorties, retours, alertes de retard et inventaire mensuel.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 font-mono-num text-xs">
          <span className="st-badge">{items.length} fiche(s)</span>
          <span className="st-badge st-badge-positive">
            {availableItems.length} disponible(s)
          </span>
          {overdueRentals.length > 0 && (
            <span className="st-badge st-badge-accent">
              {overdueRentals.length} retard(s)
            </span>
          )}
        </div>
      </header>

      {overdueRentals.length > 0 && (
        <section
          role="alert"
          className="p-4 border rounded-sm"
          style={{
            backgroundColor: 'var(--color-accent-soft)',
            borderColor: 'var(--color-accent)',
          }}
        >
          <h2
            className="font-semibold text-sm mb-1"
            style={{ color: 'var(--color-accent)' }}
          >
            Alertes de retour en retard ({overdueRentals.length})
          </h2>
          <ul className="text-xs space-y-1">
            {overdueRentals.map((r) => (
              <li key={r.id}>
                <strong>{r.equipmentName}</strong> — sorti par {r.renterName} (retour attendu le{' '}
                {formatDakarDateTime(r.dueAt)})
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {canCheckout && (
          <section className="lg:col-span-5 st-panel-ink p-5">
            <h2 className="font-display text-xl mb-3">Sortie de matériel</h2>
            <EquipmentCheckoutFormClient
              availableItems={availableItems}
              defaultDueDate={defaultDueDate}
              showPrices={showPrices}
            />
          </section>
        )}

        <section
          className={
            canCheckout ? 'lg:col-span-7 st-panel-ink p-5' : 'lg:col-span-12 st-panel-ink p-5'
          }
        >
          <h2 className="font-display text-xl mb-3">
            Sorties actives & historique récent ({rentals.length})
          </h2>
          {rentals.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
              Aucune sortie de matériel enregistrée.
            </p>
          ) : (
            <div className="space-y-3">
              {rentals.slice(0, 20).map((r) => (
                <article
                  key={r.id}
                  className="p-3 border rounded-sm text-sm"
                  style={{
                    borderColor: r.isOverdue
                      ? 'var(--color-accent)'
                      : 'var(--color-border)',
                    backgroundColor: r.returnedAt
                      ? 'var(--color-paper-2)'
                      : 'var(--color-paper)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong>{r.equipmentName}</strong> — {r.renterName}
                    </div>
                    {r.returnedAt ? (
                      <span className="st-badge st-badge-positive">
                        Retourné le {formatDakarDateTime(r.returnedAt)}
                      </span>
                    ) : r.isOverdue ? (
                      <span className="st-badge st-badge-accent">
                        En retard (prévu {formatDakarDateTime(r.dueAt)})
                      </span>
                    ) : (
                      <span className="st-badge st-badge-warning">
                        En sortie — retour prévu {formatDakarDateTime(r.dueAt)}
                      </span>
                    )}
                  </div>

                  {r.conditionNote && (
                    <p
                      className="text-xs mt-1"
                      style={{ color: 'var(--color-ink-muted)' }}
                    >
                      État : {r.conditionNote}
                    </p>
                  )}

                  {showPrices &&
                    'depositFcfa' in r &&
                    typeof r.depositFcfa === 'number' &&
                    r.depositFcfa > 0 && (
                      <p className="font-mono-num text-xs mt-1">
                        Caution : {formatFcfa(r.depositFcfa)}
                        {'depositWithheldFcfa' in r &&
                        typeof r.depositWithheldFcfa === 'number' &&
                        r.depositWithheldFcfa > 0
                          ? ` (Retenue : ${formatFcfa(r.depositWithheldFcfa)} — ${r.withheldReason ?? ''})`
                          : r.depositSettled
                            ? ' (Restituée)'
                            : ' (Non encore restituée)'}
                      </p>
                    )}

                  {!r.returnedAt && canReturn && (
                    <EquipmentReturnFormClient
                      rentalId={r.id}
                      equipmentName={r.equipmentName}
                      depositFcfa={
                        'depositFcfa' in r && typeof r.depositFcfa === 'number'
                          ? r.depositFcfa
                          : 0
                      }
                      showPrices={showPrices}
                    />
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Catalog */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl">Inventaire du matériel</h2>
        {items.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
            Aucun équipement enregistré pour le moment.
          </p>
        ) : (
          <div className="overflow-x-auto border rounded-sm" style={{ borderColor: 'var(--color-border-strong)' }}>
            <table className="st-table">
              <thead>
                <tr>
                  <th>Équipement</th>
                  <th>Catégorie</th>
                  <th>N° série</th>
                  <th>Quantité</th>
                  <th>État</th>
                  {showPrices && <th className="text-right">Tarif / jour</th>}
                  {showPrices && <th className="text-right">Caution</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="font-medium">
                      {item.name}
                      {item.photoUrl && (
                        <span className="ml-2 text-xs underline">
                          <a href={item.photoUrl} target="_blank" rel="noreferrer">
                            Photo
                          </a>
                        </span>
                      )}
                    </td>
                    <td>{item.category}</td>
                    <td className="font-mono-num text-xs">
                      {item.serialNumber ?? '—'}
                    </td>
                    <td className="font-mono-num text-xs">
                      {item.quantity}
                      {item.isConsumable && item.quantity <= item.minQuantity && (
                        <span className="st-badge st-badge-accent ml-2">Stock bas</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={
                          item.status === 'available'
                            ? 'st-badge st-badge-positive'
                            : item.status === 'rented'
                              ? 'st-badge st-badge-warning'
                              : 'st-badge st-badge-accent'
                        }
                      >
                        {EQUIPMENT_STATUS_LABELS[item.status]}
                      </span>
                    </td>
                    {showPrices && (
                      <td className="font-mono-num text-right">
                        {'dailyRateFcfa' in item &&
                        typeof item.dailyRateFcfa === 'number'
                          ? formatFcfa(item.dailyRateFcfa)
                          : '—'}
                      </td>
                    )}
                    {showPrices && (
                      <td className="font-mono-num text-right">
                        {'depositFcfa' in item &&
                        typeof item.depositFcfa === 'number'
                          ? formatFcfa(item.depositFcfa)
                          : '—'}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Admin-only Create & Monthly Inventory Audit */}
      {isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 st-panel-ink p-5">
            <h2 className="font-display text-xl mb-3">
              Ajouter une fiche matériel
            </h2>
            <AdminCreateEquipmentFormClient />
          </section>

          {canAudit && (
            <section className="lg:col-span-7 st-panel-ink p-5 space-y-4">
              <div>
                <h2 className="font-display text-xl">Inventaire mensuel</h2>
                <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                  L’administrateur valide l’état physique de chaque article. Tout écart est tracé dans l’audit.
                </p>
              </div>
              <AdminMonthlyAuditFormClient
                items={items as EquipmentCardItem[]}
                currentMonth={todayParts.monthFirstDay.slice(0, 7)}
              />
              {audits.length > 0 && (
                <div className="pt-3 border-t" style={{ borderColor: 'var(--color-border)' }}>
                  <h3 className="text-xs font-semibold mb-2">
                    Derniers inventaires validés :
                  </h3>
                  <ul className="space-y-1 text-xs">
                    {audits.slice(0, 5).map((a) => (
                      <li key={a.id} className="flex justify-between">
                        <span className="font-mono-num font-semibold">
                          {a.month.slice(0, 7)}
                        </span>
                        <span style={{ color: 'var(--color-ink-muted)' }}>
                          Validé par {a.auditedByName} le {formatDakarDateTime(a.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
