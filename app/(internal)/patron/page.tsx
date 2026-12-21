import Link from 'next/link';
import { ArrowDownRight, ArrowUpRight, Download, Eye, FileText } from 'lucide-react';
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
import {
  GlassBadge,
  GlassCard,
} from '@/components/liquid-glass/LiquidGlassEngine';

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
    <div className="space-y-10" data-testid="patron-dashboard">
      {/* Masthead & Read-only Banner */}
      <div className="st-glass px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
        <GlassBadge>
          <Eye className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.5} aria-hidden={true} />
          Lecture seule
        </GlassBadge>
        <span className="text-neutral-500">
          Tableau de bord direction · Aucune modification possible depuis cette vue
        </span>
      </div>

      {/* Masthead & Period Filter */}
      <header className="pb-6 border-b border-neutral-200 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-1.5">
          <p className="font-mono-num text-xs text-neutral-500">
            DIRECTION · {bundle.companyLocation.toUpperCase()}
          </p>
          <h1 className="font-display text-2xl md:text-3xl text-violet-deep pt-0.5">
            {finance.period.label}
          </h1>
          <p className="font-mono-num text-xs text-neutral-500">
            Du {finance.period.fromIsoDate} au {finance.period.toIsoDateInclusive} (Thiès · UTC+0)
          </p>
        </div>

        <div className="space-y-2">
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
                      ? 'st-btn-primary text-xs px-3 py-1.5 min-h-0 h-9 no-underline'
                      : 'st-btn-secondary text-xs px-3 py-1.5 min-h-0 h-9 no-underline'
                  }
                >
                  {opt.label}
                </Link>
              );
            })}
          </div>

          <form method="GET" action="/patron" className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="preset" value="custom" />
            {direction && <input type="hidden" name="direction" value={direction} />}
            {method && <input type="hidden" name="method" value={method} />}
            {category && <input type="hidden" name="category" value={category} />}
            {search && <input type="hidden" name="search" value={search} />}
            <input
              aria-label="Date de début"
              type="date"
              name="from"
              defaultValue={period.fromIsoDate}
              className="st-input font-mono-num text-xs py-1 min-h-0 h-8 w-36"
            />
            <input
              aria-label="Date de fin"
              type="date"
              name="to"
              defaultValue={period.toIsoDateInclusive}
              className="st-input font-mono-num text-xs py-1 min-h-0 h-8 w-36"
            />
            <button type="submit" className="st-btn-secondary text-xs py-1 px-3 min-h-0 h-8">
              OK
            </button>
          </form>
        </div>
      </header>

      {/* 1. Four Liquid Glass KPI Cards */}
      <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerCard>
          <GlassCard className="p-5">
            <article data-testid="kpi-recettes" className="space-y-2">
              <p className="text-xs font-medium text-neutral-500">
                Recettes de la période
              </p>
              <p className="font-sans font-semibold text-xl md:text-2xl text-violet-deep leading-none">
                {formatFcfa(finance.totalInFcfa)}
              </p>
              <p className="inline-flex items-center gap-1 text-xs font-medium text-status-success">
                <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden={true} />
                {finance.inChangePercent !== null
                  ? `${finance.inChangePercent >= 0 ? '+' : ''}${finance.inChangePercent} % vs période précédente`
                  : `Préc. : ${formatFcfa(finance.prevTotalInFcfa)}`}
              </p>
            </article>
          </GlassCard>
        </StaggerCard>

        <StaggerCard>
          <GlassCard className="p-5">
            <article data-testid="kpi-depenses" className="space-y-2">
              <p className="text-xs font-medium text-neutral-500">
                Dépenses de la période
              </p>
              <p className="font-sans font-semibold text-xl md:text-2xl text-violet-deep leading-none">
                {formatFcfa(finance.totalOutFcfa)}
              </p>
              <p className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500">
                <ArrowDownRight className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden={true} />
                {finance.outChangePercent !== null
                  ? `${finance.outChangePercent >= 0 ? '+' : ''}${finance.outChangePercent} % vs période précédente`
                  : `Préc. : ${formatFcfa(finance.prevTotalOutFcfa)}`}
              </p>
            </article>
          </GlassCard>
        </StaggerCard>

        <StaggerCard>
          <GlassCard className="p-5">
            <article data-testid="kpi-solde" className="space-y-2">
              <p className="text-xs font-medium text-neutral-500">
                Solde net
              </p>
              <p
                className="font-sans font-semibold text-xl md:text-2xl leading-none"
                style={{
                  color: finance.netBalanceFcfa < 0 ? '#D7261E' : '#111111',
                }}
              >
                {formatFcfa(finance.netBalanceFcfa)}
              </p>
              <p className="text-xs text-neutral-500">
                Préc. : {formatFcfa(finance.prevNetBalanceFcfa)}
              </p>
            </article>
          </GlassCard>
        </StaggerCard>

        <StaggerCard>
          <GlassCard className="p-5">
            <article className="space-y-2">
              <p className="text-xs font-medium text-neutral-500">
                Sessions &amp; livrables
              </p>
              <p className="font-sans font-semibold text-xl md:text-2xl text-violet-deep leading-none">
                {bundle.completedSessions.length + bundle.deliveredProjects.length}
              </p>
              <p className="text-xs text-neutral-500">
                {bundle.completedSessions.length} session(s), {bundle.deliveredProjects.length} projet(s)
              </p>
            </article>
          </GlassCard>
        </StaggerCard>
      </StaggerGroup>

      {/* 2. Horizontal Bars by Payment Method & Room Occupancy */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="border border-ink bg-paper p-6 space-y-4">
          <div className="flex items-baseline justify-between pb-3 border-b border-ink">
            <h2 className="font-display text-xl leading-none">
              RECETTES PAR MOYEN DE PAIEMENT
            </h2>
            <span className="font-mono-num text-xs text-neutral-500">
              BARRES HORIZONTALES
            </span>
          </div>
          <div className="space-y-4">
            {finance.byMethod.map((item) => (
              <div key={item.method} className="space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-3 text-sm">
                  <span className="font-medium">
                    {item.label}{' '}
                    <span className="font-mono-num text-xs text-neutral-500">
                      ({item.count})
                    </span>
                  </span>
                  <span className="font-mono-num text-sm font-semibold shrink-0">
                    {formatFcfa(item.amountFcfa)} · {item.percentage}%
                  </span>
                </div>
                <AnimatedProgressBar
                  percent={item.percentage}
                  color="var(--color-ink)"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="border border-ink bg-paper p-6 space-y-4">
          <div className="flex items-baseline justify-between pb-3 border-b border-ink">
            <h2 className="font-display text-xl leading-none">
              OCCUPATION DES SALLES
            </h2>
            <span className="font-mono-num text-xs text-neutral-500">
              PLAGE 10H–19H
            </span>
          </div>
          <div className="space-y-4">
            {bundle.occupancy.map((rm) => (
              <div key={rm.roomId} className="space-y-1.5">
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium">
                    {rm.roomName}{' '}
                    <span className="font-mono-num text-xs text-neutral-500">
                      ({rm.completedSessionsCount} session{rm.completedSessionsCount > 1 ? 's' : ''})
                    </span>
                  </span>
                  <span className="font-mono-num text-sm font-semibold">
                    {rm.occupancyPercent}% ({rm.bookedHours}h / {rm.availableHours}h)
                  </span>
                </div>
                <AnimatedProgressBar
                  percent={rm.occupancyPercent}
                  color="var(--color-accent)"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Sober Curves Chart (Recettes vs Dépenses, no fill) */}
      <section className="border border-ink bg-paper p-6 space-y-4">
        <div className="flex items-baseline justify-between pb-3 border-b border-ink">
          <h2 className="font-display text-xl">
            ÉVOLUTION DES RECETTES ET DÉPENSES
          </h2>
          <span className="font-mono-num text-xs text-neutral-500">
            FCFA / JOUR
          </span>
        </div>
        <PatronRevenueExpenseChart data={finance.timeline} />
      </section>

      {/* 4. Filterable & Sortable Transactions Ledger */}
      <section className="space-y-4">
        <div className="pb-3 border-b border-ink flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <h2 className="font-display text-xl md:text-2xl leading-none">
            DERNIÈRES TRANSACTIONS ({serializedTx.length})
          </h2>
          <span className="font-mono-num text-xs text-neutral-500">
            REGISTRE IMMUABLE · MONTANTS ALIGNÉS À DROITE
          </span>
        </div>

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
              <option value="">Entrées & sorties</option>
              <option value="in">Entrées</option>
              <option value="out">Sorties</option>
            </select>
          </div>

          <div>
            <label htmlFor="f-method" className="st-label">
              Moyen
            </label>
            <select
              id="f-method"
              name="method"
              defaultValue={method ?? ''}
              className="st-select"
            >
              <option value="">Tous</option>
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
              <option value="">Toutes</option>
              {categories.map((c) => (
                <option key={c.id} value={c.label}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="f-search" className="st-label">
              Référence ou note
            </label>
            <input
              id="f-search"
              type="text"
              name="search"
              defaultValue={search ?? ''}
              placeholder="WAVE-..."
              className="st-input font-mono-num"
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
              RAZ
            </Link>
          </div>
        </form>

        <SortableTransactionsTable rows={serializedTx} />
      </section>

      {/* 5. Ce qui a été réalisé */}
      <section className="space-y-4">
        <div className="pb-3 border-b border-ink">
          <h2 className="font-display text-xl md:text-2xl leading-none">
            CE QUI A ÉTÉ RÉALISÉ
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="border border-ink bg-paper p-5 space-y-3">
            <h3 className="font-mono-num text-xs font-semibold text-neutral-500">
              SESSIONS TERMINÉES ({bundle.completedSessions.length})
            </h3>
            {bundle.completedSessions.length === 0 ? (
              <p className="text-sm text-neutral-500">
                Aucune session marquée terminée sur cette période.
              </p>
            ) : (
              <ul className="divide-y divide-neutral-200 text-sm">
                {bundle.completedSessions.slice(0, 10).map((s) => (
                  <li key={s.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="font-medium">
                      {s.roomName} — {s.clientName}
                    </div>
                    <div className="font-mono-num text-xs text-neutral-500 mt-0.5">
                      {formatDakarDate(s.startsAt)} · {s.durationHours}h ·{' '}
                      {formatFcfa(s.totalFcfa)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border border-ink bg-paper p-5 space-y-3">
            <h3 className="font-mono-num text-xs font-semibold text-neutral-500">
              PROJETS LIVRÉS ({bundle.deliveredProjects.length})
            </h3>
            {bundle.deliveredProjects.length === 0 ? (
              <p className="text-sm text-neutral-500">
                Aucun projet livré sur cette période.
              </p>
            ) : (
              <ul className="divide-y divide-neutral-200 text-sm">
                {bundle.deliveredProjects.slice(0, 10).map((p) => (
                  <li key={p.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="font-medium">{p.title}</div>
                    <div className="text-xs text-neutral-500 mt-0.5">
                      {DOMAIN_LABELS[p.domain as ProjectDomain] ?? p.domain}
                      {p.ownerName ? ` · ${p.ownerName}` : ''}
                      {p.deliveredAt
                        ? ` (${formatDakarDate(p.deliveredAt)})`
                        : ''}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border border-ink bg-paper p-5 space-y-3">
            <h3 className="font-mono-num text-xs font-semibold text-neutral-500">
              MATÉRIEL SORTI ({bundle.rentalsInPeriod.length})
            </h3>
            {bundle.rentalsInPeriod.length === 0 ? (
              <p className="text-sm text-neutral-500">
                Aucune sortie matériel sur cette période.
              </p>
            ) : (
              <ul className="divide-y divide-neutral-200 text-sm">
                {bundle.rentalsInPeriod.slice(0, 10).map((r) => (
                  <li key={r.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="font-medium">
                      {r.equipmentName} · {r.renterName}
                    </div>
                    <div className="font-mono-num text-xs text-neutral-500 mt-0.5">
                      {formatDakarDateTime(r.outAt)} ·{' '}
                      {r.returnedAt ? 'Retourné' : 'En sortie'}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* 6. Sober Export Buttons at the Bottom */}
      <footer className="pt-6 border-t border-ink flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-semibold text-sm">
            Exports comptables certifiés ({finance.period.label})
          </h2>
          <p className="text-xs text-neutral-500">
            Les totaux exportés correspondent à la somme exacte des écritures du registre Neon.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={`/api/exports/csv?${exportParams.toString()}`}
            className="st-btn-secondary no-underline"
            data-testid="patron-export-csv"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Télécharger CSV
          </a>
          <a
            href={`/api/exports/pdf?${exportParams.toString()}`}
            className="st-btn-primary no-underline"
            data-testid="patron-export-pdf"
          >
            <FileText className="w-4 h-4" aria-hidden="true" />
            Compte rendu PDF
          </a>
        </div>
      </footer>
    </div>
  );
}
