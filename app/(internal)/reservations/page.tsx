import Link from 'next/link';
import { requirePageUser } from '@/lib/auth/session';
import { can, canSeeFinancialAmounts } from '@/lib/permissions';
import { ForbiddenView } from '@/components/ForbiddenView';
import {
  formatDakarDate,
  formatDakarTime,
  formatFcfa,
  getDakarParts,
  parseDakarDateTime,
} from '@/lib/format';
import {
  getAppSettings,
  listPackagesForUser,
  listRoomsForUser,
} from '@/lib/settings';
import {
  listReservationsInWindow,
  RESERVATION_STATUS_LABELS,
} from '@/lib/reservations';
import {
  CreateReservationFormClient,
  ReservationStatusControlsClient,
} from './ReservationsClient';

const WEEKDAY_FR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

export default async function ReservationsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; view?: string }>;
}) {
  const user = await requirePageUser();
  if (!can(user, 'read', 'reservations')) {
    return <ForbiddenView />;
  }

  const sp = await searchParams;
  const view = sp.view === 'day' ? 'day' : 'week';
  const todayIso = getDakarParts(new Date()).isoDate;
  const baseDateIso =
    sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : todayIso;

  const baseStart = parseDakarDateTime(baseDateIso, '00:00');
  const windowFrom = baseStart;
  const windowTo =
    view === 'day'
      ? new Date(baseStart.getTime() + 24 * 60 * 60 * 1000)
      : new Date(baseStart.getTime() + 7 * 24 * 60 * 60 * 1000);

  const prevDateIso = getDakarParts(
    new Date(
      baseStart.getTime() - (view === 'day' ? 1 : 7) * 24 * 60 * 60 * 1000
    )
  ).isoDate;
  const nextDateIso = getDakarParts(windowTo).isoDate;

  const [settings, rooms, packages, bookings] = await Promise.all([
    getAppSettings(),
    listRoomsForUser(user),
    listPackagesForUser(user),
    listReservationsInWindow(user, { from: windowFrom, to: windowTo }),
  ]);

  const showPrices = canSeeFinancialAmounts(user);
  const canCreate = can(user, 'create', 'reservations');
  const canUpdate = can(user, 'update', 'reservations');
  const canManageFinance = can(user, 'create', 'finance');

  const closedNames = settings.closedWeekdays
    .map((d) => WEEKDAY_FR[d] ?? '')
    .filter(Boolean)
    .join(', ');

  return (
    <div className="space-y-8">
      <header
        className="pb-5 border-b flex flex-col md:flex-row md:items-end justify-between gap-4"
        style={{ borderColor: 'var(--color-border-strong)' }}
      >
        <div>
          <h1 className="font-display text-3xl md:text-4xl leading-none">
            Planning et réservations des salles
          </h1>
          <p className="text-sm mt-2" style={{ color: 'var(--color-ink-muted)' }}>
            Plage autorisée : {settings.openingHour}h00 à {settings.closingHour}h00
            {closedNames ? ` — Fermé : ${closedNames}` : ''} (anti-conflit garanti par Postgres GiST).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/reservations?view=day&date=${baseDateIso}`}
            className={
              view === 'day'
                ? 'st-btn-primary text-xs no-underline'
                : 'st-btn-secondary text-xs no-underline'
            }
          >
            Vue jour
          </Link>
          <Link
            href={`/reservations?view=week&date=${baseDateIso}`}
            className={
              view === 'week'
                ? 'st-btn-primary text-xs no-underline'
                : 'st-btn-secondary text-xs no-underline'
            }
          >
            Vue semaine
          </Link>
          <Link
            href={`/reservations?view=${view}&date=${prevDateIso}`}
            className="st-btn-secondary text-xs no-underline"
          >
            Précédent
          </Link>
          <Link
            href={`/reservations?view=${view}&date=${todayIso}`}
            className="st-btn-secondary text-xs no-underline"
          >
            Aujourd’hui
          </Link>
          <Link
            href={`/reservations?view=${view}&date=${nextDateIso}`}
            className="st-btn-secondary text-xs no-underline"
          >
            Suivant
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {canCreate && (
          <section className="xl:col-span-4 st-panel-ink p-5">
            <h2 className="font-display text-xl mb-1">Nouvelle réservation</h2>
            <p className="text-xs mb-4" style={{ color: 'var(--color-ink-muted)' }}>
              {showPrices
                ? 'Le tarif et l’acompte sont calculés automatiquement.'
                : 'Réservation de créneau studio / tournage équipe.'}
            </p>
            <CreateReservationFormClient
              rooms={rooms}
              packages={packages}
              defaultDate={baseDateIso}
              openingHour={settings.openingHour}
              closingHour={settings.closingHour}
              defaultDepositPercent={settings.defaultDepositPercent}
              showPrices={showPrices}
            />
          </section>
        )}

        {/* Calendar Grid: One Column per Room */}
        <section className={canCreate ? 'xl:col-span-8 space-y-4' : 'xl:col-span-12 space-y-4'}>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl">
              {view === 'day'
                ? `Journée du ${formatDakarDate(windowFrom)}`
                : `Semaine du ${formatDakarDate(windowFrom)} au ${formatDakarDate(
                    new Date(windowTo.getTime() - 1000)
                  )}`}
            </h2>
            <span className="font-mono-num text-xs" style={{ color: 'var(--color-ink-muted)' }}>
              {bookings.length} réservation(s)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {rooms.map((room) => {
              const roomBookings = bookings.filter((b) => b.roomId === room.id);
              return (
                <div key={room.id} className="st-panel-ink p-4 flex flex-col">
                  <div
                    className="pb-3 mb-3 border-b"
                    style={{ borderColor: 'var(--color-border-strong)' }}
                  >
                    <h3 className="font-display text-lg">{room.name}</h3>
                    {showPrices &&
                      'hourlyRateFcfa' in room &&
                      typeof room.hourlyRateFcfa === 'number' && (
                        <p
                          className="font-mono-num text-xs"
                          style={{ color: 'var(--color-ink-muted)' }}
                        >
                          {formatFcfa(room.hourlyRateFcfa)} / heure
                        </p>
                      )}
                  </div>

                  {roomBookings.length === 0 ? (
                    <p
                      className="text-xs py-6 text-center"
                      style={{ color: 'var(--color-ink-subtle)' }}
                    >
                      Aucun créneau réservé sur cette plage.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {roomBookings.map((b) => (
                        <article
                          key={b.id}
                          className="p-3 border rounded-sm text-sm"
                          style={{
                            borderColor:
                              b.status === 'cancelled'
                                ? 'var(--color-border)'
                                : 'var(--color-border-strong)',
                            backgroundColor:
                              b.status === 'cancelled'
                                ? 'var(--color-paper-3)'
                                : 'var(--color-paper-2)',
                            opacity: b.status === 'cancelled' ? 0.7 : 1,
                          }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <strong className="leading-snug">{b.clientName}</strong>
                            <span
                              className={
                                b.status === 'confirmed' || b.status === 'done'
                                  ? 'st-badge st-badge-positive'
                                  : b.status === 'cancelled'
                                    ? 'st-badge st-badge-accent'
                                    : 'st-badge st-badge-warning'
                              }
                            >
                              {RESERVATION_STATUS_LABELS[b.status]}
                            </span>
                          </div>

                          <p className="font-mono-num text-xs mt-1">
                            {formatDakarDate(b.startsAt)} —{' '}
                            {formatDakarTime(b.startsAt)} à{' '}
                            {formatDakarTime(b.endsAt)}
                          </p>

                          {b.clientPhone && (
                            <p
                              className="font-mono-num text-xs mt-0.5"
                              style={{ color: 'var(--color-ink-muted)' }}
                            >
                              Tél : {b.clientPhone}
                            </p>
                          )}

                          {showPrices &&
                            'totalFcfa' in b &&
                            typeof b.totalFcfa === 'number' && (
                              <p className="font-mono-num text-xs mt-1 font-semibold">
                                Total : {formatFcfa(b.totalFcfa)}
                                {'depositFcfa' in b &&
                                typeof b.depositFcfa === 'number'
                                  ? ` (Acompte : ${formatFcfa(b.depositFcfa)})`
                                  : ''}
                              </p>
                            )}

                          {b.notes && (
                            <p
                              className="text-xs mt-1"
                              style={{ color: 'var(--color-ink-muted)' }}
                            >
                              {b.notes}
                            </p>
                          )}

                          {canUpdate && (
                            <ReservationStatusControlsClient
                              reservationId={b.id}
                              currentStatus={b.status}
                              canManageFinance={canManageFinance}
                            />
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
