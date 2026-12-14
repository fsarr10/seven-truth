import Link from 'next/link';
import { Download, FileText } from 'lucide-react';
import { requirePageUser } from '@/lib/auth/session';
import { can, DOMAIN_LABELS, type ProjectDomain } from '@/lib/permissions';
import { ForbiddenView } from '@/components/ForbiddenView';
import {
  formatDakarDate,
  formatDakarDateTime,
  formatFcfa,
  resolvePeriod,
  type PeriodPreset,
} from '@/lib/format';
import {
  MONEY_DIRECTIONS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type MoneyDirection,
  type PaymentMethod,
} from '@/lib/finance';
import { listFinanceCategories } from '@/lib/settings';
import { getPatronPeriodBundle } from '@/lib/patron-report';
import { PatronRevenueExpenseChart } from '@/components/PatronCharts';
import {
  AnimatedProgressBar,
  StaggerCard,
  StaggerGroup,
} from '@/components/MotionPrimitives';
import {
  SortableTransactionsTable,
  type SerializedTransactionRow,
} from '@/components/SortableTransactionsTable';

const PRESET_OPTIONS: Array<{ value: PeriodPreset; label: string }> = [
  { value: 'today', label: "Aujourd'hui" },
  { value: '7d', label: '7 jours' },
  { value: 'month', label: 'Mois' },
  { value: 'quarter', label: 'Trimestre' },
  { value: 'year', label: 'Année' },
];

export default async function PatronDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    preset?: string;
    from?: string;
    to?: string;
    direction?: string;
    method?: string;
    category?: string;
    search?: string;
  }>;
}) {
  const user = await requirePageUser();
  if (!can(user, 'read', 'patron_dashboard')) {
    return <ForbiddenView />;
  }

  const sp = await searchParams;
  const rawPreset = (sp.preset ?? 'month') as PeriodPreset;
  const preset: PeriodPreset = [
    'today',
    '7d',
    'month',
    'quarter',
    'year',
    'custom',
  ].includes(rawPreset)
    ? rawPreset
    : 'month';

  const direction = MONEY_DIRECTIONS.includes(sp.direction as MoneyDirection)
    ? (sp.direction as MoneyDirection)
    : undefined;
  const method = PAYMENT_METHODS.includes(sp.method as PaymentMethod)
    ? (sp.method as PaymentMethod)
    : undefined;
  const category = sp.category?.trim() || undefined;
  const search = sp.search?.trim() || undefined;

  const period = resolvePeriod(preset, new Date(), sp.from, sp.to);
  const [bundle, categories] = await Promise.all([
    getPatronPeriodBundle(user, period, {
      direction,
      method,
      category,
      search,
    }),
    listFinanceCategories(user),
  ]);

  const { finance } = bundle;

  const exportParams = new URLSearchParams();
  exportParams.set('preset', period.preset);
  if (period.preset === 'custom') {
    exportParams.set('from', period.fromIsoDate);
    exportParams.set('to', period.toIsoDateInclusive);
  }
  if (direction) exportParams.set('direction', direction);
  if (method) exportParams.set('method', method);
  if (category) exportParams.set('category', category);
  if (search) exportParams.set('search', search);

  const serializedTx: SerializedTransactionRow[] = finance.transactions.map(
    (t) => ({
      ...t,
      occurredAt: t.occurredAt.toISOString(),
      recordedAt: t.recordedAt.toISOString(),
    })
  );

  return (
    <div className="space-y-8" data-testid="patron-dashboard">
      {/* Header & Exports */}
      <header
        className="pb-6 border-b flex flex-col lg:flex-row lg:items-end justify-between gap-4"
        style={{ borderColor: 'var(--color-border-strong)' }}
      >
        <div>
          <p className="text-xs font-medium mb-1" style={{ color: 'var(--color-ink-muted)' }}>
            Vue direction en lecture seule — {bundle.companyLocation}
          </p>
          <h1 className="font-display text-3xl md:text-4xl leading-none">
            Transparence financière — {finance.period.label}
          </h1>
          <p className="font-mono-num text-xs mt-2" style={{ color: 'var(--color-ink-muted)' }}>
            Période du {finance.period.fromIsoDate} au {finance.period.toIsoDateInclusive} (Africa/Dakar)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={`/api/exports/csv?${exportParams.toString()}`}
            className="st-btn-secondary no-underline"
            data-testid="patron-export-csv"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Exporter CSV
          </a>
          <a
            href={`/api/exports/pdf?${exportParams.toString()}`}
            className="st-btn-accent no-underline"
            data-testid="patron-export-pdf"
          >
            <FileText className="w-4 h-4" aria-hidden="true" />
            Compte rendu PDF
          </a>
        </div>
      </header>

      {/* Period Selector (URL-persisted) */}
      <section aria-label="Sélecteur de période" className="st-panel p-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESET_OPTIONS.map((opt) => {
              const active = period.preset === opt.value;
              const q = new URLSearchParams();
              q.set('preset', opt.value);
              if (direction) q.set('direction', direction);
              if (method) q.set('method', method);
              if (category) q.set('category', category);
              if (search) q.set('search', search);

              return (
                <Link
                  key={opt.value}
                  href={`/patron?${q.toString()}`}
                  className={
                    active
                      ? 'st-btn-primary text-xs px-3 py-1.5 no-underline'
                      : 'st-btn-secondary text-xs px-3 py-1.5 no-underline'
                  }
                >
                  {opt.label}
                </Link>
              );
            })}
          </div>

          <form method="GET" action="/patron" className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="preset" value="custom" />
            {direction && <input type="hidden" name="direction" value={direction} />}
            {method && <input type="hidden" name="method" value={method} />}
            {category && <input type="hidden" name="category" value={category} />}
            {search && <input type="hidden" name="search" value={search} />}
            <div>
              <label htmlFor="patron-from" className="st-label">
                Du
              </label>
              <input
                id="patron-from"
                type="date"
                name="from"
                defaultValue={period.fromIsoDate}
                className="st-input text-xs py-1"
              />
            </div>
            <div>
              <label htmlFor="patron-to" className="st-label">
                Au
              </label>
              <input
                id="patron-to"
                type="date"
                name="to"
                defaultValue={period.toIsoDateInclusive}
                className="st-input text-xs py-1"
              />
            </div>
            <button type="submit" className="st-btn-secondary text-xs">
              Appliquer
            </button>
          </form>
        </div>
      </section>

      {/* Hero KPI Figures */}
      <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StaggerCard>
          <article className="st-panel-ink p-5 h-full" data-testid="kpi-recettes">
            <p className="text-sm font-medium mb-2" style={{ color: 'var(--color-ink-muted)' }}>
              Recettes de la période
            </p>
            <p className="font-display text-3xl md:text-4xl leading-none mb-2">
              <span className="font-mono-num font-bold tracking-tight">
                {formatFcfa(finance.totalInFcfa)}
              </span>
            </p>
            <p className="font-mono-num text-xs" style={{ color: 'var(--color-ink-muted)' }}>
              {finance.inChangePercent !== null
                ? `${finance.inChangePercent >= 0 ? '+' : ''}${finance.inChangePercent}% vs période précédente (${formatFcfa(finance.prevTotalInFcfa)})`
                : `Période précédente : ${formatFcfa(finance.prevTotalInFcfa)}`}
            </p>
          </article>
        </StaggerCard>

        <StaggerCard>
          <article className="st-panel-ink p-5 h-full" data-testid="kpi-depenses">
            <p className="text-sm font-medium mb-2" style={{ color: 'var(--color-ink-muted)' }}>
              Dépenses de la période
            </p>
            <p className="font-display text-3xl md:text-4xl leading-none mb-2">
              <span className="font-mono-num font-bold tracking-tight">
                {formatFcfa(finance.totalOutFcfa)}
              </span>
            </p>
            <p className="font-mono-num text-xs" style={{ color: 'var(--color-ink-muted)' }}>
              {finance.outChangePercent !== null
                ? `${finance.outChangePercent >= 0 ? '+' : ''}${finance.outChangePercent}% vs période précédente (${formatFcfa(finance.prevTotalOutFcfa)})`
                : `Période précédente : ${formatFcfa(finance.prevTotalOutFcfa)}`}
            </p>
          </article>
        </StaggerCard>

        <StaggerCard>
          <article className="st-panel-ink p-5 h-full" data-testid="kpi-solde">
            <p className="text-sm font-medium mb-2" style={{ color: 'var(--color-ink-muted)' }}>
              Solde net
            </p>
            <p
              className="font-display text-3xl md:text-4xl leading-none mb-2"
              style={{
                color:
                  finance.netBalanceFcfa < 0
                    ? 'var(--color-accent)'
                    : 'var(--color-ink)',
              }}
            >
              <span className="font-mono-num font-bold tracking-tight">
                {formatFcfa(finance.netBalanceFcfa)}
              </span>
            </p>
            <p className="font-mono-num text-xs" style={{ color: 'var(--color-ink-muted)' }}>
              Période précédente : {formatFcfa(finance.prevNetBalanceFcfa)}
            </p>
          </article>
        </StaggerCard>
      </StaggerGroup>

      {/* Payment Method Breakdown & Room Occupancy */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="st-panel-ink p-5">
          <h2 className="font-display text-xl mb-4">
            Répartition des recettes par moyen de paiement
          </h2>
          <div className="space-y-3">
            {finance.byMethod.map((item) => (
              <div
                key={item.method}
                className="p-3 border rounded-sm"
                style={{
                  borderColor: 'var(--color-border)',
                  backgroundColor: 'var(--color-paper-2)',
                }}
              >
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="font-medium">
                    {item.label}{' '}
                    <span
                      className="text-xs font-normal"
                      style={{ color: 'var(--color-ink-muted)' }}
                    >
                      ({item.count} encaissement{item.count > 1 ? 's' : ''})
                    </span>
                  </span>
                  <span className="font-mono-num font-semibold">
                    {formatFcfa(item.amountFcfa)} ({item.percentage}%)
                  </span>
                </div>
                <AnimatedProgressBar percent={item.percentage} color="var(--color-ink)" />
              </div>
            ))}
          </div>
        </div>

        <div className="st-panel-ink p-5">
          <h2 className="font-display text-xl mb-4">
            Taux d’occupation des salles
          </h2>
          <div className="space-y-3">
            {bundle.occupancy.map((rm) => (
              <div
                key={rm.roomId}
                className="p-3 border rounded-sm"
                style={{
                  borderColor: 'var(--color-border)',
                  backgroundColor: 'var(--color-paper-2)',
                }}
              >
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="font-medium">{rm.roomName}</span>
                  <span className="font-mono-num font-semibold">
                    {rm.occupancyPercent}% ({rm.bookedHours}h / {rm.availableHours}h)
                  </span>
                </div>
                <AnimatedProgressBar percent={rm.occupancyPercent} color="var(--color-accent)" />
                <p
                  className="text-xs mt-1"
                  style={{ color: 'var(--color-ink-muted)' }}
                >
                  {rm.completedSessionsCount} session(s) terminée(s) sur la période
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Revenue vs Expense Chart */}
      <section className="st-panel-ink p-5">
        <h2 className="font-display text-xl mb-4">
          Évolution des recettes et dépenses dans le temps
        </h2>
        <PatronRevenueExpenseChart data={finance.timeline} />
      </section>

      {/* Ce qui a été réalisé : Sessions, Projets livrés, Matériel loué */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl">
          Ce qui a été réalisé sur la période
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Sessions réalisées */}
          <div className="st-panel-ink p-4">
            <h3 className="font-semibold text-base mb-3">
              Sessions terminées ({bundle.completedSessions.length})
            </h3>
            {bundle.completedSessions.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                Aucune session marquée réalisée sur cette période.
              </p>
            ) : (
              <ul className="space-y-2.5 text-sm">
                {bundle.completedSessions.slice(0, 12).map((s) => (
                  <li
                    key={s.id}
                    className="pb-2 border-b last:border-b-0"
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    <div className="font-medium">
                      {s.roomName} — {s.clientName}
                    </div>
                    <div
                      className="font-mono-num text-xs mt-0.5"
                      style={{ color: 'var(--color-ink-muted)' }}
                    >
                      {formatDakarDate(s.startsAt)} ({s.durationHours}h) —{' '}
                      {formatFcfa(s.totalFcfa)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Projets livrés */}
          <div className="st-panel-ink p-4">
            <h3 className="font-semibold text-base mb-3">
              Projets livrés ({bundle.deliveredProjects.length})
            </h3>
            {bundle.deliveredProjects.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                Aucun projet livré sur cette période.
              </p>
            ) : (
              <ul className="space-y-2.5 text-sm">
                {bundle.deliveredProjects.slice(0, 12).map((p) => (
                  <li
                    key={p.id}
                    className="pb-2 border-b last:border-b-0"
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    <div className="font-medium">{p.title}</div>
                    <div
                      className="text-xs mt-0.5"
                      style={{ color: 'var(--color-ink-muted)' }}
                    >
                      {DOMAIN_LABELS[p.domain as ProjectDomain] ?? p.domain}
                      {p.ownerName ? ` — ${p.ownerName}` : ''}
                      {p.deliveredAt
                        ? ` (${formatDakarDate(p.deliveredAt)})`
                        : ''}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Matériel loué / sorti */}
          <div className="st-panel-ink p-4">
            <h3 className="font-semibold text-base mb-3">
              Matériel sorti ou loué ({bundle.rentalsInPeriod.length})
            </h3>
            {bundle.rentalsInPeriod.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                Aucune sortie de matériel sur cette période.
              </p>
            ) : (
              <ul className="space-y-2.5 text-sm">
                {bundle.rentalsInPeriod.slice(0, 12).map((r) => (
                  <li
                    key={r.id}
                    className="pb-2 border-b last:border-b-0"
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    <div className="font-medium">
                      {r.equipmentName} — {r.renterName}
                    </div>
                    <div
                      className="font-mono-num text-xs mt-0.5"
                      style={{ color: 'var(--color-ink-muted)' }}
                    >
                      Sortie {formatDakarDateTime(r.outAt)} —{' '}
                      {r.returnedAt ? 'Retourné' : 'En sortie'}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Chronological Filterable & Sortable Transactions Ledger */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl">
              Entrées et sorties d’argent
            </h2>
            <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
              Registre chronologique immuable. Cliquez sur un en-tête de colonne pour trier.
            </p>
          </div>
        </div>

        {/* URL-saved Filters */}
        <form
          method="GET"
          action="/patron"
          className="st-panel p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <input type="hidden" name="preset" value={period.preset} />
          {period.preset === 'custom' && (
            <>
              <input type="hidden" name="from" value={period.fromIsoDate} />
              <input type="hidden" name="to" value={period.toIsoDateInclusive} />
            </>
          )}

          <div>
            <label htmlFor="f-direction" className="st-label">
              Sens
            </label>
            <select
              id="f-direction"
              name="direction"
              defaultValue={direction ?? ''}
              className="st-select"
            >
              <option value="">Toutes (entrées & sorties)</option>
              <option value="in">Entrées uniquement</option>
              <option value="out">Sorties uniquement</option>
            </select>
          </div>

          <div>
            <label htmlFor="f-method" className="st-label">
              Moyen de paiement
            </label>
            <select
              id="f-method"
              name="method"
              defaultValue={method ?? ''}
              className="st-select"
            >
              <option value="">Tous les moyens</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {PAYMENT_METHOD_LABELS[m]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-category" className="st-label">
              Catégorie
            </label>
            <select
              id="f-category"
              name="category"
              defaultValue={category ?? ''}
              className="st-select"
            >
              <option value="">Toutes les catégories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.label}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-search" className="st-label">
              Recherche (réf., note, auteur)
            </label>
            <input
              id="f-search"
              type="text"
              name="search"
              defaultValue={search ?? ''}
              placeholder="Ex: WAVE-..."
              className="st-input"
            />
          </div>

          <div className="flex items-center gap-2">
            <button type="submit" className="st-btn-primary flex-1">
              Filtrer
            </button>
            <Link
              href={`/patron?preset=${period.preset}`}
              className="st-btn-secondary no-underline"
            >
              Effacer
            </Link>
          </div>
        </form>

        <SortableTransactionsTable rows={serializedTx} />
      </section>
    </div>
  );
}
