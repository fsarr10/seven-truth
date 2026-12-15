import Link from 'next/link';
import { requirePageUser } from '@/lib/auth/session';
import { can, DOMAIN_LABELS, ROLE_LABELS } from '@/lib/permissions';
import { formatDakarDateTime, getDakarParts } from '@/lib/format';
import { getMyWorkspaceData, POST_STATUS_LABELS } from '@/lib/projects';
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

  // Single primary action per role
  const primaryAction = can(user, 'read', 'content_posts')
    ? { href: '/content', label: 'Planifier une publication' }
    : can(user, 'read', 'reservations')
      ? { href: '/reservations', label: 'Réserver un créneau salle' }
      : { href: '/projects', label: 'Ouvrir mes projets' };

  return (
    <div className="space-y-8" data-testid="my-workspace">
      <header className="pb-6 border-b border-ink flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="font-mono-num text-xs text-neutral-500">
            {ROLE_LABELS[user.role].toUpperCase()}
            {data.domain ? ` · ${DOMAIN_LABELS[data.domain].toUpperCase()}` : ''} · {todayIso}
          </p>
          <h1 className="font-display text-2xl md:text-3xl">
            MES TÂCHES & MON PLANNING
          </h1>
        </div>

        <Link href={primaryAction.href} className="st-btn-accent no-underline">
          {primaryAction.label}
        </Link>
      </header>

      <StaggerGroup className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* 01 / Mes tâches */}
        <StaggerCard className="lg:col-span-7 border border-ink bg-paper p-5 md:p-6 space-y-4">
          <div className="flex items-baseline justify-between pb-3 border-b border-ink">
            <h2 className="font-display text-xl leading-none">
              01 / MES TÂCHES
            </h2>
            <span className="font-mono-num text-xs text-neutral-500">
              {data.myTasks.length} ASSIGNÉE(S)
            </span>
          </div>

          {data.myTasks.length === 0 ? (
            <p className="text-sm text-neutral-700">
              Aucune tâche directe en attente. Retrouvez les projets de votre équipe ci-dessous.
            </p>
          ) : (
            <div className="divide-y divide-neutral-300">
              {data.myTasks.map((t) => (
                <div
                  key={t.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-base">{t.title}</div>
                    <div className="font-mono-num text-xs text-neutral-500 mt-0.5">
                      {t.projectTitle}
                      {t.dueDate ? ` · Échéance ${t.dueDate}` : ''}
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
        </StaggerCard>

        {/* 02 / Mon planning */}
        <StaggerCard className="lg:col-span-5 border border-ink bg-neutral-50 p-5 md:p-6 space-y-4">
          <div className="flex items-baseline justify-between pb-3 border-b border-ink">
            <h2 className="font-display text-xl leading-none">
              02 / MON PLANNING
            </h2>
            <span className="font-mono-num text-xs text-neutral-500">
              14 JOURS
            </span>
          </div>

          {user.role === 'influenceur' && (
            <div className="space-y-2.5">
              {data.myContentPosts.length === 0 ? (
                <p className="text-sm text-neutral-700">
                  Aucune publication programmée.
                </p>
              ) : (
                <ul className="divide-y divide-neutral-300 text-sm">
                  {data.myContentPosts.slice(0, 6).map((p) => (
                    <li
                      key={p.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-medium block">{p.title}</span>
                        <span className="font-mono-num text-xs text-neutral-500">
                          {p.platform.toUpperCase()} ·{' '}
                          {p.scheduledAt
                            ? formatDakarDateTime(p.scheduledAt)
                            : 'Brouillon'}
                        </span>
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
            <div className="space-y-2.5">
              {upcomingRooms.length === 0 ? (
                <p className="text-sm text-neutral-700">
                  Aucun tournage réservé dans les 14 prochains jours.
                </p>
              ) : (
                <ul className="divide-y divide-neutral-300 text-sm">
                  {upcomingRooms.slice(0, 8).map((r) => (
                    <li key={r.id} className="py-2.5 first:pt-0 last:pb-0">
                      <div className="font-medium">
                        {r.roomName} — {r.clientName}
                      </div>
                      <div className="font-mono-num text-xs text-neutral-500">
                        {formatDakarDateTime(r.startsAt)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {!can(user, 'read', 'reservations') && user.role !== 'influenceur' && (
            <p className="text-sm text-neutral-700">
              Vos jalons suivent le calendrier des projets{' '}
              {data.domain ? DOMAIN_LABELS[data.domain] : 'de votre équipe'}.
            </p>
          )}
        </StaggerCard>
      </StaggerGroup>

      {/* 03 / Projets du domaine */}
      <section className="space-y-4">
        <div className="pb-3 border-b border-ink flex items-baseline justify-between">
          <h2 className="font-display text-xl md:text-2xl leading-none">
            03 / PROJETS DU DOMAINE ({data.domainProjects.length})
          </h2>
          <Link href="/projects" className="font-mono-num text-xs underline text-ink">
            Gérer les projets
          </Link>
        </div>

        {data.domainProjects.length === 0 ? (
          <div className="border border-ink bg-paper p-5 text-sm text-neutral-700">
            Aucun projet ouvert dans ce domaine.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.domainProjects.map((p) => (
              <article
                key={p.id}
                className="border border-ink bg-paper p-5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-xs text-neutral-500">
                    {DOMAIN_LABELS[p.domain].toUpperCase()}
                  </span>
                  <span
                    className={
                      p.deliveredAt ? 'st-badge st-badge-positive' : 'st-badge'
                    }
                  >
                    {p.deliveredAt ? 'Livré' : 'En cours'}
                  </span>
                </div>
                <h3 className="font-semibold text-lg">{p.title}</h3>
                <p className="font-mono-num text-xs text-neutral-500">
                  {p.tasks.length} tâche(s) · {p.deliverables.length} livrable(s)
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
