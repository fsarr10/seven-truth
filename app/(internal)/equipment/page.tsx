import { requirePageUser } from '@/lib/auth/session';
import { can, canSeeFinancialAmounts } from '@/lib/permissions';
import { ForbiddenView } from '@/components/ForbiddenView';
import { formatDakarDateTime, formatFcfa, getDakarParts } from '@/lib/format';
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
      <header className="pb-6 border-b border-ink flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-num text-xs text-neutral-500">
            INVENTAIRE & SORTIES · THIÈS
          </p>
          <h1 className="font-display text-2xl md:text-3xl leading-none mt-1">
            PARC MATÉRIEL
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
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
          className="p-4 border border-vermilion bg-vermilion-tint"
        >
          <h2 className="font-semibold text-sm text-vermilion mb-1">
            Retours en retard ({overdueRentals.length})
          </h2>
          <ul className="text-xs space-y-1 text-ink">
            {overdueRentals.map((r) => (
              <li key={r.id}>
                <strong>{r.equipmentName}</strong> — sorti par {r.renterName} (retour attendu le{' '}
                {formatDakarDateTime(r.dueAt)})
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {canCheckout && (
          <section className="lg:col-span-5 border border-ink bg-paper p-5">
            <h2 className="font-display text-xl mb-4 pb-2 border-b border-ink">
              SORTIE DE MATÉRIEL
            </h2>
            <EquipmentCheckoutFormClient
              availableItems={availableItems}
              defaultDueDate={defaultDueDate}
              showPrices={showPrices}
            />
          </section>
        )}

        <section
          className={
            canCheckout
              ? 'lg:col-span-7 border border-ink bg-paper p-5'
              : 'lg:col-span-12 border border-ink bg-paper p-5'
          }
        >
          <h2 className="font-display text-xl mb-4 pb-2 border-b border-ink">
            SORTIES & RETOURS ({rentals.length})
          </h2>
          {rentals.length === 0 ? (
            <p className="text-sm text-neutral-500">
              Aucune sortie enregistrée.
            </p>
          ) : (
            <div className="space-y-3">
              {rentals.slice(0, 20).map((r) => (
                <article
                  key={r.id}
                  className="p-3.5 border text-sm"
                  style={{
                    borderColor: r.isOverdue ? '#D7261E' : '#111111',
                    backgroundColor: r.returnedAt ? '#F5F1E6' : '#FAF7F0',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong>{r.equipmentName}</strong> — {r.renterName}
                    </div>
                    {r.returnedAt ? (
                      <span className="st-badge">
                        Retourné le {formatDakarDateTime(r.returnedAt)}
                      </span>
                    ) : r.isOverdue ? (
                      <span className="st-badge st-badge-accent">
                        En retard ({formatDakarDateTime(r.dueAt)})
                      </span>
                    ) : (
                      <span className="st-badge st-badge-positive">
                        En sortie · retour {formatDakarDateTime(r.dueAt)}
                      </span>
                    )}
                  </div>

                  {r.conditionNote && (
                    <p className="text-xs text-neutral-700 mt-1">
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
                            : ' (À restituer)'}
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

      {/* Catalog: Mobile Cards (< 768px) + Desktop Table (>= 768px) */}
      <section className="space-y-4">
        <h2 className="font-display text-xl md:text-2xl pb-3 border-b border-ink">
          CATALOGUE DU MATÉRIEL ({items.length})
        </h2>

        {items.length === 0 ? (
          <p className="text-sm text-neutral-500">
            Aucun équipement enregistré pour le moment.
          </p>
        ) : (
          <>
            <div className="md:hidden space-y-3">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="border border-ink bg-paper p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-semibold text-base block">
                        {item.name}
                      </span>
                      <span className="font-mono-num text-xs text-neutral-500">
                        {item.category} · Qté {item.quantity}
                      </span>
                    </div>
                    <span
                      className={
                        item.status === 'available'
                          ? 'st-badge st-badge-positive'
                          : item.status === 'lost'
                            ? 'st-badge st-badge-accent'
                            : 'st-badge'
                      }
                    >
                      {EQUIPMENT_STATUS_LABELS[item.status]}
                    </span>
                  </div>
                  {showPrices && (
                    <div className="pt-2 border-t border-neutral-200 flex justify-between font-mono-num text-xs">
                      <span>
                        Tarif :{' '}
                        {'dailyRateFcfa' in item &&
                        typeof item.dailyRateFcfa === 'number'
                          ? formatFcfa(item.dailyRateFcfa)
                          : '—'}
                      </span>
                      <span>
                        Caution :{' '}
                        {'depositFcfa' in item &&
                        typeof item.depositFcfa === 'number'
                          ? formatFcfa(item.depositFcfa)
                          : '—'}
                      </span>
                    </div>
                  )}
                </article>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto border border-ink">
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
                      <td className="font-medium">{item.name}</td>
                      <td>{item.category}</td>
                      <td className="font-mono-num text-xs">
                        {item.serialNumber ?? '—'}
                      </td>
                      <td className="font-mono-num text-xs">
                        {item.quantity}
                        {item.isConsumable &&
                          item.quantity <= item.minQuantity && (
                            <span className="st-badge st-badge-accent ml-2">
                              Stock bas
                            </span>
                          )}
                      </td>
                      <td>
                        <span
                          className={
                            item.status === 'available'
                              ? 'st-badge st-badge-positive'
                              : item.status === 'lost'
                                ? 'st-badge st-badge-accent'
                                : 'st-badge'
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
          </>
        )}
      </section>

      {isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <section className="lg:col-span-5 border border-ink bg-paper p-5">
            <h2 className="font-display text-xl mb-4 pb-2 border-b border-ink">
              AJOUTER UNE FICHE MATÉRIEL
            </h2>
            <AdminCreateEquipmentFormClient />
          </section>

          {canAudit && (
            <section className="lg:col-span-7 border border-ink bg-paper p-5 space-y-4">
              <div className="pb-2 border-b border-ink">
                <h2 className="font-display text-xl">INVENTAIRE MENSUEL</h2>
                <p className="text-xs text-neutral-500 mt-1">
                  Validation mensuelle de l’état physique. Tout écart est tracé dans le journal d’audit.
                </p>
              </div>
              <AdminMonthlyAuditFormClient
                items={items as EquipmentCardItem[]}
                currentMonth={todayParts.monthFirstDay.slice(0, 7)}
              />
              {audits.length > 0 && (
                <div className="pt-3 border-t border-neutral-300">
                  <h3 className="text-xs font-semibold mb-2">
                    Derniers inventaires validés :
                  </h3>
                  <ul className="space-y-1 text-xs">
                    {audits.slice(0, 5).map((a) => (
                      <li key={a.id} className="flex justify-between">
                        <span className="font-mono-num font-semibold">
                          {a.month.slice(0, 7)}
                        </span>
                        <span className="text-neutral-500">
                          Par {a.auditedByName} le{' '}
                          {formatDakarDateTime(a.createdAt)}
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
