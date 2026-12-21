import Link from 'next/link';
import { requirePageUser } from '@/lib/auth/session';
import { can } from '@/lib/permissions';
import { ForbiddenView } from '@/components/ForbiddenView';
import { formatFcfa, resolvePeriod } from '@/lib/format';
import { getPeriodFinancialReport } from '@/lib/finance';
import { computeRoomOccupancy } from '@/lib/reservations';
import { getAdminOperationalAlerts } from '@/lib/alerts';
import {
  AnimatedProgressBar,
  StaggerCard,
  StaggerGroup,
} from '@/components/MotionPrimitives';
import { PatronRevenueExpenseChart } from '@/components/PatronCharts';
import {
  GlassActionButton,
  GlassCard,
} from '@/components/liquid-glass/LiquidGlassEngine';

export default async function AdminDashboardPage() {
  const user = await requirePageUser();
  if (!can(user, 'read', 'admin_dashboard')) {
    return <ForbiddenView />;
  }

  const now = new Date();
  const period = resolvePeriod('month', now);
  const [finance, occupancy, prevOccupancy, alerts] = await Promise.all([
    getPeriodFinancialReport(user, period),
    computeRoomOccupancy(user, period.from, period.to),
    computeRoomOccupancy(user, period.prevFrom, period.prevTo),
    getAdminOperationalAlerts(user),
  ]);

  const totalSessions = occupancy.reduce(
    (acc, r) => acc + r.completedSessionsCount,
    0
  );
  const prevTotalSessions = prevOccupancy.reduce(
    (acc, r) => acc + r.completedSessionsCount,
    0
  );

  return (
    <div className="space-y-8" data-testid="admin-dashboard">
      {/* Masthead with ONE single primary action */}
      <header className="pb-6 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono-num text-xs text-neutral-500">
            ADMINISTRATION · {finance.period.label.toUpperCase()}
          </p>
          <h1 className="font-display text-2xl md:text-3xl text-violet-deep pt-0.5">
            Pilotage Seven Truth
          </h1>
        </div>

        <GlassActionButton href="/finance">
          Saisir une écriture financière
        </GlassActionButton>
      </header>

      {/* 4 Liquid Glass KPI Cards */}
      <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerCard>
          <GlassCard className="p-5">
            <p className="text-xs font-medium text-neutral-500">Recettes du mois</p>
            <p className="font-sans font-semibold text-xl md:text-2xl text-violet-deep leading-none mt-2">
              {formatFcfa(finance.totalInFcfa)}
            </p>
            <p className="font-mono-num text-xs text-neutral-500 mt-2">
              M-1 : {formatFcfa(finance.prevTotalInFcfa)}
            </p>
          </GlassCard>
        </StaggerCard>

        <StaggerCard>
          <GlassCard className="p-5">
            <p className="text-xs font-medium text-neutral-500">Dépenses du mois</p>
            <p className="font-sans font-semibold text-xl md:text-2xl text-violet-deep leading-none mt-2">
              {formatFcfa(finance.totalOutFcfa)}
            </p>
            <p className="font-mono-num text-xs text-neutral-500 mt-2">
              M-1 : {formatFcfa(finance.prevTotalOutFcfa)}
            </p>
          </GlassCard>
        </StaggerCard>

        <StaggerCard>
          <GlassCard className="p-5">
            <p className="text-xs font-medium text-neutral-500">Solde net</p>
            <p
              className="font-sans font-semibold text-xl md:text-2xl leading-none mt-2"
              style={{
                color: finance.netBalanceFcfa < 0 ? '#D7261E' : '#111111',
              }}
            >
              {formatFcfa(finance.netBalanceFcfa)}
            </p>
            <p className="font-mono-num text-xs text-neutral-500 mt-2">
              M-1 : {formatFcfa(finance.prevNetBalanceFcfa)}
            </p>
          </GlassCard>
        </StaggerCard>

        <StaggerCard>
          <GlassCard className="p-5">
            <p className="text-xs font-medium text-neutral-500">Sessions réalisées</p>
            <p className="font-sans font-semibold text-xl md:text-2xl text-violet-deep leading-none mt-2">
              {totalSessions}
            </p>
            <p className="font-mono-num text-xs text-neutral-500 mt-2">
              M-1 : {prevTotalSessions} réalisée(s)
            </p>
          </GlassCard>
        </StaggerCard>
      </StaggerGroup>

      {/* Two-Column Editorial Layout: Main Chart & Modules + Dedicated Alerts Column */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-8">
          <section className="border border-ink bg-paper p-6 space-y-4">
            <div className="flex items-baseline justify-between pb-3 border-b border-ink">
              <h2 className="font-display text-xl">
                COURBES DU MOIS ({finance.period.label.toUpperCase()})
              </h2>
              <span className="font-mono-num text-xs text-neutral-500">
                FCFA / JOUR
              </span>
            </div>
            <PatronRevenueExpenseChart data={finance.timeline} />
          </section>

          <section className="border border-ink bg-paper p-6 space-y-4">
            <div className="flex items-baseline justify-between pb-3 border-b border-ink">
              <h2 className="font-display text-xl leading-none">
                OCCUPATION DES SALLES
              </h2>
              <Link
                href="/reservations"
                className="font-mono-num text-xs underline text-ink"
              >
                Ouvrir le calendrier
              </Link>
            </div>
            <div className="space-y-4">
              {occupancy.map((rm) => (
                <div key={rm.roomId} className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-medium">{rm.roomName}</span>
                    <span className="font-mono-num text-xs">
                      {rm.occupancyPercent}% ({rm.bookedHours}h / {rm.availableHours}h)
                    </span>
                  </div>
                  <AnimatedProgressBar
                    percent={rm.occupancyPercent}
                    color="var(--color-ink)"
                  />
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Dedicated Alerts & Quick Module Index Column */}
        <aside className="lg:col-span-4 space-y-6">
          <section
            aria-label="Alertes opérationnelles"
            className="border border-ink bg-paper p-5 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-ink">
              <h2 className="font-display text-xl leading-none">ALERTES</h2>
              <span
                className={
                  alerts.length > 0
                    ? 'st-badge st-badge-accent'
                    : 'st-badge'
                }
              >
                {alerts.length}
              </span>
            </div>

            {alerts.length === 0 ? (
              <p className="text-sm text-neutral-700">
                Aucune alerte en cours. Cautions, retours matériel et justificatifs sont à jour.
              </p>
            ) : (
              <div className="divide-y divide-neutral-300">
                {alerts.map((al) => (
                  <Link
                    key={al.id}
                    href={al.href}
                    className="block py-3 first:pt-0 last:pb-0 no-underline group"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className="font-semibold text-sm group-hover:underline"
                        style={{
                          color:
                            al.severity === 'critical' ? '#D7261E' : '#111111',
                        }}
                      >
                        {al.title}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-700 mt-0.5">
                      {al.detail}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="border border-ink bg-neutral-50 p-5 space-y-3">
            <h2 className="font-display text-xl leading-none pb-3 border-b border-ink">
              ACCÈS MODULES
            </h2>
            <nav aria-label="Accès rapides modules" className="divide-y divide-neutral-300 text-sm">
              {[
                { href: '/reservations', label: 'Planning des 3 salles', code: '01' },
                { href: '/equipment', label: 'Parc matériel & cautions', code: '02' },
                { href: '/projects', label: 'Projets & livrables équipes', code: '03' },
                { href: '/patron', label: 'Vue transparence patron', code: '04' },
                { href: '/admin/users', label: 'Comptes & invitations', code: '05' },
                { href: '/admin/audit', label: 'Journal d’audit immuable', code: '06' },
                { href: '/admin/settings', label: 'Tarifs, formules & horaires', code: '07' },
              ].map((m) => (
                <Link
                  key={m.href}
                  href={m.href}
                  className="py-2.5 flex items-center justify-between no-underline hover:underline"
                >
                  <span className="font-medium">{m.label}</span>
                  <span className="font-mono-num text-xs text-neutral-500">
                    {m.code}
                  </span>
                </Link>
              ))}
            </nav>
          </section>
        </aside>
      </div>
    </div>
  );
}
