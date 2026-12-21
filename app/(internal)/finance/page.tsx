import { requirePageUser } from '@/lib/auth/session';
import { can } from '@/lib/permissions';
import { ForbiddenView } from '@/components/ForbiddenView';
import {
  formatDakarDateTime,
  formatFcfa,
  getDakarParts,
  resolvePeriod,
  type PeriodPreset,
} from '@/lib/format';
import {
  getPeriodFinancialReport,
  listClosedMonths,
  listRecurringExpenses,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
} from '@/lib/finance';
import { listFinanceCategories } from '@/lib/settings';
import { ActionForm } from '@/components/ActionForm';
import {
  closeMonthAction,
  generateRecurringAction,
  upsertRecurringExpenseAction,
} from '@/app/actions/finance-actions';
import {
  AdminLedgerWithReversalClient,
  FinanceEntryFormClient,
} from './FinanceClient';
import type { SerializedTransactionRow } from '@/components/SortableTransactionsTable';

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{ preset?: string }>;
}) {
  const user = await requirePageUser();
  // Only admin writes to finance; patron uses /patron read-only view
  if (!can(user, 'create', 'finance')) {
    return (
      <ForbiddenView message="La gestion et l'écriture du registre financier sont réservées à l'administrateur." />
    );
  }

  const sp = await searchParams;
  const preset = ((sp.preset ?? 'month') as PeriodPreset) || 'month';
  const now = new Date();
  const nowParts = getDakarParts(now);
  const period = resolvePeriod(preset, now);

  const [report, categories, recurringList, closedMonthsList] = await Promise.all([
    getPeriodFinancialReport(user, period),
    listFinanceCategories(user),
    listRecurringExpenses(user),
    listClosedMonths(user),
  ]);

  const serializedTx: SerializedTransactionRow[] = report.transactions.map((t) => ({
    ...t,
    occurredAt: t.occurredAt.toISOString(),
    recordedAt: t.recordedAt.toISOString(),
  }));

  const currentYearMonth = nowParts.monthFirstDay.slice(0, 7);

  return (
    <div className="space-y-8">
      <header
        className="pb-5 border-b flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        style={{ borderColor: 'var(--color-border-strong)' }}
      >
        <div>
          <h1 className="font-display text-3xl md:text-4xl leading-none">
            Registre financier & clôtures
          </h1>
          <p className="text-sm mt-2" style={{ color: 'var(--color-ink-muted)' }}>
            Registre immuable protégé par trigger Postgres. Toute correction s’effectue par contre-passation référencée.
          </p>
        </div>
        <div className="flex items-center gap-3 font-mono-num text-sm">
          <span>Entrées : {formatFcfa(report.totalInFcfa)}</span>
          <span>Sorties : {formatFcfa(report.totalOutFcfa)}</span>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Opaque white transaction form (never glass/blur) */}
        <section className="lg:col-span-5 bg-white border border-neutral-200 rounded-[16px] p-5">
          <h2 className="font-display text-xl mb-1">
            Nouvelle écriture financière
          </h2>
          <p className="text-xs mb-4" style={{ color: 'var(--color-ink-muted)' }}>
            Une fois validée, l’écriture ne pourra plus être modifiée ni supprimée.
          </p>
          <FinanceEntryFormClient
            categories={categories}
            todayIso={nowParts.isoDate}
          />
        </section>

        {/* Right column: Recurring Fixed Charges & Monthly Close */}
        <div className="lg:col-span-7 space-y-6">
          <section className="st-panel-ink p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl">
                  Charges fixes récurrentes
                </h2>
                <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                  Modèles générés chaque mois (loyer 150 000 FCFA, électricité, eau, wifi, publicité).
                </p>
              </div>

              <ActionForm action={generateRecurringAction} resetOnSuccess={false}>
                <div className="flex items-center gap-2">
                  <input
                    type="month"
                    name="month"
                    defaultValue={currentYearMonth}
                    className="st-input text-xs py-1 w-36"
                    aria-label="Mois à générer"
                  />
                  <button type="submit" className="st-btn-primary text-xs whitespace-nowrap">
                    Générer le mois
                  </button>
                </div>
              </ActionForm>
            </div>

            <div className="overflow-x-auto border rounded-sm" style={{ borderColor: 'var(--color-border)' }}>
              <table className="st-table">
                <thead>
                  <tr>
                    <th>Libellé</th>
                    <th>Catégorie</th>
                    <th>Jour</th>
                    <th>Moyen</th>
                    <th className="text-right">Montant</th>
                  </tr>
                </thead>
                <tbody>
                  {recurringList.map((rec) => (
                    <tr key={rec.id}>
                      <td className="font-medium">{rec.label}</td>
                      <td>{rec.category}</td>
                      <td className="font-mono-num">Le {rec.dayOfMonth}</td>
                      <td>{PAYMENT_METHOD_LABELS[rec.method]}</td>
                      <td className="font-mono-num text-right font-semibold">
                        {formatFcfa(rec.amountFcfa)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <details className="pt-2">
              <summary className="text-xs font-semibold cursor-pointer">
                Ajouter un nouveau modèle de charge fixe
              </summary>
              <ActionForm
                action={upsertRecurringExpenseAction}
                className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <div>
                  <label htmlFor="rec-label" className="st-label">
                    Libellé
                  </label>
                  <input
                    id="rec-label"
                    name="label"
                    type="text"
                    required
                    placeholder="Ex: Maintenance groupe électrogène"
                    className="st-input"
                  />
                </div>
                <div>
                  <label htmlFor="rec-amount" className="st-label">
                    Montant (FCFA)
                  </label>
                  <input
                    id="rec-amount"
                    name="amountFcfa"
                    type="number"
                    min={1}
                    required
                    className="st-input font-mono-num"
                  />
                </div>
                <div>
                  <label htmlFor="rec-cat" className="st-label">
                    Catégorie
                  </label>
                  <select id="rec-cat" name="category" className="st-select">
                    {categories.map((c) => (
                      <option key={c.id} value={c.label}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="rec-day" className="st-label">
                      Jour (1-28)
                    </label>
                    <input
                      id="rec-day"
                      name="dayOfMonth"
                      type="number"
                      min={1}
                      max={28}
                      defaultValue={5}
                      required
                      className="st-input font-mono-num"
                    />
                  </div>
                  <div>
                    <label htmlFor="rec-method" className="st-label">
                      Moyen
                    </label>
                    <select id="rec-method" name="method" className="st-select">
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {PAYMENT_METHOD_LABELS[m]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <button type="submit" className="st-btn-secondary w-full">
                    Enregistrer le modèle récurrent
                  </button>
                </div>
              </ActionForm>
            </details>
          </section>

          {/* Clôture mensuelle */}
          <section className="st-panel-ink p-5 space-y-4">
            <div>
              <h2 className="font-display text-xl">Clôture mensuelle</h2>
              <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                Un mois clôturé est verrouillé côté serveur et côté base Postgres : aucune écriture datée dans ce mois ne sera plus acceptée.
              </p>
            </div>

            <ActionForm
              action={closeMonthAction}
              className="flex flex-col sm:flex-row items-end gap-2.5"
            >
              <div>
                <label htmlFor="close-month" className="st-label">
                  Mois à clôturer
                </label>
                <input
                  id="close-month"
                  name="month"
                  type="month"
                  required
                  className="st-input font-mono-num"
                />
              </div>
              <div className="flex-1 w-full">
                <label htmlFor="close-note" className="st-label">
                  Note de clôture
                </label>
                <input
                  id="close-note"
                  name="note"
                  type="text"
                  placeholder="Validation comptable mensuelle"
                  className="st-input"
                />
              </div>
              <button type="submit" className="st-btn-accent whitespace-nowrap">
                Clôturer définitivement
              </button>
            </ActionForm>

            {closedMonthsList.length > 0 && (
              <div className="pt-2">
                <p className="text-xs font-semibold mb-2">Mois clôturés :</p>
                <ul className="space-y-1 text-xs">
                  {closedMonthsList.map((cm) => (
                    <li
                      key={cm.month}
                      className="flex items-center justify-between py-1 border-b"
                      style={{ borderColor: 'var(--color-border)' }}
                    >
                      <span className="font-mono-num font-semibold">
                        {cm.month.slice(0, 7)}
                      </span>
                      <span style={{ color: 'var(--color-ink-muted)' }}>
                        Par {cm.closedByName ?? 'Admin'} le{' '}
                        {formatDakarDateTime(cm.closedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Ledger list with reversal button */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl">
          Écritures du mois en cours ({report.period.label})
        </h2>
        <AdminLedgerWithReversalClient rows={serializedTx} />
      </section>
    </div>
  );
}
