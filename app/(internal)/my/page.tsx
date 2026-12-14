import Link from 'next/link';
import { requirePageUser } from '@/lib/auth/session';
import {
  can,
  DOMAIN_LABELS,
  ROLE_LABELS,
} from '@/lib/permissions';
import { formatDakarDateTime, getDakarParts } from '@/lib/format';
import {
  getMyWorkspaceData,
  POST_STATUS_LABELS,
} from '@/lib/projects';
import { listReservationsInWindow } from '@/lib/reservations';
import { TaskStatusSelectorClient } from '@/app/(internal)/projects/ProjectsClient';
import { StaggerCard, StaggerGroup } from '@/components/MotionPrimitives';

export default async function MyWorkspacePage() {
  const user = await requirePageUser();
  const data = await getMyWorkspaceData(user);

  const now = new Date();
  const in14Days = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  const upcomingRooms = can(user, 'read', 'reservations')
    ? await listReservationsInWindow(user, { from: now, to: in14Days })
    : [];

  const todayIso = getDakarParts(now).isoDate;

  return (
    <div className="space-y-8" data-testid="my-workspace">
      <header
        className="pb-5 border-b flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        style={{ borderColor: 'var(--color-border-strong)' }}
      >
        <div>
          <p className="text-xs font-medium mb-1" style={{ color: 'var(--color-ink-muted)' }}>
            {ROLE_LABELS[user.role]}
            {data.domain ? ` — Domaine ${DOMAIN_LABELS[data.domain]}` : ''}
          </p>
          <h1 className="font-display text-3xl md:text-4xl leading-none">
            Mes tâches & mon planning
          </h1>
          <p className="font-mono-num text-xs mt-2" style={{ color: 'var(--color-ink-muted)' }}>
            Date du jour (Dakar) : {todayIso}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/projects" className="st-btn-secondary text-xs no-underline">
            Voir les projets du domaine
          </Link>
          {can(user, 'read', 'content_posts') && (
            <Link href="/content" className="st-btn-primary text-xs no-underline">
              Calendrier de publication
            </Link>
          )}
          {can(user, 'read', 'reservations') && (
            <Link href="/reservations" className="st-btn-primary text-xs no-underline">
              Calendrier des salles
            </Link>
          )}
        </div>
      </header>

      <StaggerGroup className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Mes tâches */}
        <StaggerCard>
          <section className="st-panel-ink p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl">
                Mes tâches ({data.myTasks.length})
              </h2>
            </div>

            {data.myTasks.length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
                Aucune tâche ne vous est assignée directement pour l’instant. Consultez les projets de votre domaine ci-dessous.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.myTasks.map((t) => (
                  <div
                    key={t.id}
                    className="p-3 border rounded-sm flex flex-wrap items-center justify-between gap-2 text-sm"
                    style={{
                      borderColor: 'var(--color-border)',
                      backgroundColor: 'var(--color-paper-2)',
                    }}
                  >
                    <div>
                      <div className="font-medium">{t.title}</div>
                      <div
                        className="text-xs"
                        style={{ color: 'var(--color-ink-muted)' }}
                      >
                        Projet : {t.projectTitle}
                        {t.dueDate ? ` — Échéance ${t.dueDate}` : ''}
                      </div>
                    </div>
                    <TaskStatusSelectorClient
                      taskId={t.id}
                      currentStatus={t.status}
                      canEdit={can(user, 'update', {
                        kind: 'tasks',
                        domain: t.domain,
                      })}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        </StaggerCard>

        {/* Mon planning */}
        <StaggerCard>
          <section className="st-panel-ink p-5 space-y-4">
            <h2 className="font-display text-2xl">Mon planning</h2>

            {user.role === 'influenceur' && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold">
                  Publications à venir ({data.myContentPosts.length})
                </h3>
                {data.myContentPosts.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                    Aucune publication planifiée.
                  </p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {data.myContentPosts.slice(0, 6).map((p) => (
                      <li
                        key={p.id}
                        className="p-2.5 border rounded-sm flex items-center justify-between gap-2"
                        style={{
                          borderColor: 'var(--color-border)',
                          backgroundColor: 'var(--color-paper-2)',
                        }}
                      >
                        <div>
                          <span className="font-medium">{p.title}</span>
                          <p
                            className="font-mono-num text-xs"
                            style={{ color: 'var(--color-ink-muted)' }}
                          >
                            {p.platform} —{' '}
                            {p.scheduledAt
                              ? formatDakarDateTime(p.scheduledAt)
                              : 'À planifier'}
                          </p>
                        </div>
                        <span className="st-badge">
                          {POST_STATUS_LABELS[p.status]}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {can(user, 'read', 'reservations') && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold">
                  Tournages & salles (14 prochains jours)
                </h3>
                {upcomingRooms.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                    Aucune réservation de salle prévue dans les 14 prochains jours.
                  </p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {upcomingRooms.slice(0, 8).map((r) => (
                      <li
                        key={r.id}
                        className="p-2.5 border rounded-sm"
                        style={{
                          borderColor: 'var(--color-border)',
                          backgroundColor: 'var(--color-paper-2)',
                        }}
                      >
                        <div className="font-medium">
                          {r.roomName} — {r.clientName}
                        </div>
                        <div
                          className="font-mono-num text-xs"
                          style={{ color: 'var(--color-ink-muted)' }}
                        >
                          {formatDakarDateTime(r.startsAt)}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {!can(user, 'read', 'reservations') && user.role !== 'influenceur' && (
              <p className="text-sm" style={{ color: 'var(--color-ink-muted)' }}>
                Vos échéances proviennent des projets et livrables assignés dans votre domaine ({data.domain ? DOMAIN_LABELS[data.domain] : 'Équipe'}).
              </p>
            )}
          </section>
        </StaggerCard>
      </StaggerGroup>

      {/* Projets du domaine */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl">
          Projets de mon domaine ({data.domainProjects.length})
        </h2>
        {data.domainProjects.length === 0 ? (
          <div className="st-panel-ink p-5 text-sm" style={{ color: 'var(--color-ink-muted)' }}>
            Aucun projet actif. Créez-en un depuis l’onglet « Projets ».
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.domainProjects.map((p) => (
              <article key={p.id} className="st-panel-ink p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="st-badge">{DOMAIN_LABELS[p.domain]}</span>
                  <span
                    className={
                      p.deliveredAt
                        ? 'st-badge st-badge-positive'
                        : 'st-badge st-badge-warning'
                    }
                  >
                    {p.deliveredAt ? 'Livré' : 'En cours'}
                  </span>
                </div>
                <h3 className="font-semibold text-base">{p.title}</h3>
                <p className="text-xs font-mono-num" style={{ color: 'var(--color-ink-muted)' }}>
                  {p.tasks.length} tâche(s) — {p.deliverables.length} livrable(s)
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
