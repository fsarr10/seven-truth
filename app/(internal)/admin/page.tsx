import Link from 'next/link';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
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
  const avgOccupancy =
    occupancy.length > 0
      ? Math.round(
          (occupancy.reduce((a, r) => a + r.occupancyPercent, 0) /
            occupancy.length) *
            10
        ) / 10
      : 0;

  return (
    <div className="space-y-8" data-testid="admin-dashboard">
      <header
        className="pb-5 border-b flex flex-col lg:flex-row lg:items-end justify-between gap-4"
        style={{ borderColor: 'var(--color-border-strong)' }}
      >
        <div>
          <p className="text-xs font-medium mb-1" style={{ color: 'var(--color-ink-muted)' }}>
            Console d’administration — {finance.period.label}
          </p>
          <h1 className="font-display text-3xl md:text-4xl leading-none">
            Pilotage Seven Truth
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/finance" className="st-btn-primary text-xs no-underline">
            Saisir une transaction
          </Link>
          <Link href="/reservations" className="st-btn-secondary text-xs no-underline">
            Nouvelle réservation
          </Link>
          <Link href="/admin/users" className="st-btn-secondary text-xs no-underline">
            Comptes & rôles
          </Link>
          <Link href="/admin/audit" className="st-btn-secondary text-xs no-underline">
            Journal d’audit
          </Link>
        </div>
      </header>

      {/* Operational Alerts */}
      <section aria-label="Alertes opérationnelles" className="space-y-3">
        <h2 className="font-display text-xl flex items-center gap-2">
          <AlertTriangle
            className="w-5 h-5"
            style={{ color: 'var(--color-accent)' }}
            aria-hidden="true"
          />
          Alertes opérationnelles ({alerts.length})
        </h2>

        {alerts.length === 0 ? (
          <div
            className="p-4 border rounded-sm text-sm"
            style={{
              backgroundColor: 'var(--color-positive-soft)',
              borderColor: 'var(--color-positive)',
              color: 'var(--color-positive)',
            }}
          >
            Aucune alerte critique : toutes les cautions, locations, réservations et justificatifs sont à jour.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {alerts.map((al) => (
              <Link
                key={al.id}
                href={al.href}
                className="p-4 border rounded-sm flex items-start gap-3 no-underline transition-transform hover:-translate-y-0.5"
                style={{
                  backgroundColor:
                    al.severity === 'critical'
                      ? 'var(--color-accent-soft)'
                      : 'var(--color-warning-soft)',
                  borderColor:
                    al.severity === 'critical'
                      ? 'var(--color-accent)'
                      : 'var(--color-warning)',
                  color: 'var(--color-ink)',
                }}
              >
                <ShieldAlert
                  className="w-4 h-4 shrink-0 mt-0.5"
                  style={{
                    color:
                      al.severity === 'critical'
                        ? 'var(--color-accent)'
                        : 'var(--color-warning)',
                  }}
                  aria-hidden="true"
                />
                <div>
                  <div className="font-semibold text-sm">{al.title}</div>
                  <div
                    className="text-xs mt-0.5"
                    style={{ color: 'var(--color-ink-muted)' }}
                  >
                    {al.detail}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Monthly KPIs vs Previous Month */}
      <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StaggerCard>
          <article className="st-panel-ink p-4 h-full">
            <p className="text-xs font-medium mb-1" style={{ color: 'var(--color-ink-muted)' }}>
              Recettes du mois
            </p>
            <p className="font-mono-num text-xl font-bold">
              {formatFcfa(finance.totalInFcfa)}
            </p>
            <p className="font-mono-num text-xs mt-1" style={{ color: 'var(--color-ink-muted)' }}>
              M-1 : {formatFcfa(finance.prevTotalInFcfa)}
            </p>
          </article>
        </StaggerCard>

        <StaggerCard>
          <article className="st-panel-ink p-4 h-full">
            <p className="text-xs font-medium mb-1" style={{ color: 'var(--color-ink-muted)' }}>
              Dépenses du mois
            </p>
            <p className="font-mono-num text-xl font-bold">
              {formatFcfa(finance.totalOutFcfa)}
            </p>
            <p className="font-mono-num text-xs mt-1" style={{ color: 'var(--color-ink-muted)' }}>
              M-1 : {formatFcfa(finance.prevTotalOutFcfa)}
            </p>
          </article>
        </StaggerCard>

        <StaggerCard>
          <article className="st-panel-ink p-4 h-full">
            <p className="text-xs font-medium mb-1" style={{ color: 'var(--color-ink-muted)' }}>
              Solde net
            </p>
            <p
              className="font-mono-num text-xl font-bold"
              style={{
                color:
                  finance.netBalanceFcfa < 0
                    ? 'var(--color-accent)'
                    : 'var(--color-ink)',
              }}
            >
              {formatFcfa(finance.netBalanceFcfa)}
            </p>
            <p className="font-mono-num text-xs mt-1" style={{ color: 'var(--color-ink-muted)' }}>
              M-1 : {formatFcfa(finance.prevNetBalanceFcfa)}
            </p>
          </article>
        </StaggerCard>

        <StaggerCard>
          <article className="st-panel-ink p-4 h-full">
            <p className="text-xs font-medium mb-1" style={{ color: 'var(--color-ink-muted)' }}>
              Sessions réalisées
            </p>
            <p className="font-mono-num text-xl font-bold">{totalSessions}</p>
            <p className="font-mono-num text-xs mt-1" style={{ color: 'var(--color-ink-muted)' }}>
              M-1 : {prevTotalSessions} session(s)
            </p>
          </article>
        </StaggerCard>

        <StaggerCard>
          <article className="st-panel-ink p-4 h-full">
            <p className="text-xs font-medium mb-1" style={{ color: 'var(--color-ink-muted)' }}>
              Occupation moyenne
            </p>
            <p className="font-mono-num text-xl font-bold">{avgOccupancy}%</p>
            <p className="font-mono-num text-xs mt-1" style={{ color: 'var(--color-ink-muted)' }}>
              Sur {occupancy.length} salle(s) active(s)
            </p>
          </article>
        </StaggerCard>
      </StaggerGroup>

      {/* Chart & Room Occupancy */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 st-panel-ink p-5">
          <h2 className="font-display text-xl mb-3">
            Flux financiers du mois ({finance.period.label})
          </h2>
          <PatronRevenueExpenseChart data={finance.timeline} />
        </section>

        <section className="lg:col-span-5 st-panel-ink p-5 space-y-3">
          <h2 className="font-display text-xl mb-2">
            Occupation des salles
          </h2>
          {occupancy.map((rm) => (
            <div key={rm.roomId} className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">{rm.roomName}</span>
                <span className="font-mono-num text-xs">
                  {rm.occupancyPercent}% ({rm.bookedHours}h)
                </span>
              </div>
              <AnimatedProgressBar
                percent={rm.occupancyPercent}
                color="var(--color-accent)"
              />
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
