import Link from 'next/link';
import { requirePageUser } from '@/lib/auth/session';
import {
  can,
  canSeeFinancialAmounts,
  DOMAIN_LABELS,
  getRoleDomain,
  PROJECT_DOMAINS,
  type ProjectDomain,
} from '@/lib/permissions';
import { ForbiddenView } from '@/components/ForbiddenView';
import { formatDakarDate, formatFcfa } from '@/lib/format';
import { listProjectsForUser } from '@/lib/projects';
import {
  CreateProjectFormClient,
  ProjectInlineActionsClient,
  TaskStatusSelectorClient,
} from './ProjectsClient';

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ domain?: string }>;
}) {
  const user = await requirePageUser();
  if (!can(user, 'read', 'projects')) {
    return <ForbiddenView />;
  }

  const sp = await searchParams;
  const userDomain = getRoleDomain(user.role);
  const requestedDomain = PROJECT_DOMAINS.includes(sp.domain as ProjectDomain)
    ? (sp.domain as ProjectDomain)
    : undefined;

  if (userDomain && requestedDomain && requestedDomain !== userDomain) {
    return (
      <ForbiddenView message="Vous ne pouvez consulter que les projets de votre domaine d'activité." />
    );
  }

  const projects = await listProjectsForUser(user, requestedDomain);
  const canEdit = can(user, 'create', 'projects');
  const showBudget = canSeeFinancialAmounts(user);
  const allowedDomains: ProjectDomain[] = userDomain
    ? [userDomain]
    : [...PROJECT_DOMAINS];

  return (
    <div className="space-y-8">
      <header
        className="pb-5 border-b flex flex-col md:flex-row md:items-end justify-between gap-4"
        style={{ borderColor: 'var(--color-border-strong)' }}
      >
        <div>
          <h1 className="font-display text-3xl md:text-4xl leading-none">
            Projets & livrables
            {userDomain ? ` — ${DOMAIN_LABELS[userDomain]}` : ''}
          </h1>
          <p className="text-sm mt-2" style={{ color: 'var(--color-ink-muted)' }}>
            Suivi des tâches, statuts de validation et liens de livrables par domaine.
          </p>
        </div>

        {!userDomain && (
          <div className="flex flex-wrap gap-1.5">
            <Link
              href="/projects"
              className={
                !requestedDomain
                  ? 'st-btn-primary text-xs no-underline'
                  : 'st-btn-secondary text-xs no-underline'
              }
            >
              Tous
            </Link>
            {PROJECT_DOMAINS.map((d) => (
              <Link
                key={d}
                href={`/projects?domain=${d}`}
                className={
                  requestedDomain === d
                    ? 'st-btn-primary text-xs no-underline'
                    : 'st-btn-secondary text-xs no-underline'
                }
              >
                {DOMAIN_LABELS[d]}
              </Link>
            ))}
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {canEdit && (
          <section className="lg:col-span-4 st-panel-ink p-5">
            <h2 className="font-display text-xl mb-3">Nouveau projet</h2>
            <CreateProjectFormClient
              allowedDomains={allowedDomains}
              showBudget={showBudget}
            />
          </section>
        )}

        <section
          className={canEdit ? 'lg:col-span-8 space-y-4' : 'lg:col-span-12 space-y-4'}
        >
          {projects.length === 0 ? (
            <div className="st-panel-ink p-6 text-sm" style={{ color: 'var(--color-ink-muted)' }}>
              Aucun projet enregistré dans ce domaine pour le moment.
            </div>
          ) : (
            projects.map((project) => (
              <article key={project.id} className="st-panel-ink p-5">
                <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                  <div>
                    <span className="st-badge mr-2">
                      {DOMAIN_LABELS[project.domain]}
                    </span>
                    <h2 className="font-display text-2xl inline align-middle">
                      {project.title}
                    </h2>
                  </div>

                  {project.deliveredAt ? (
                    <span className="st-badge st-badge-positive">
                      Livré le {formatDakarDate(project.deliveredAt)}
                    </span>
                  ) : (
                    <span className="st-badge st-badge-warning">En production</span>
                  )}
                </div>

                {project.description && (
                  <p className="text-sm mb-2" style={{ color: 'var(--color-ink-muted)' }}>
                    {project.description}
                  </p>
                )}

                <div
                  className="flex flex-wrap gap-4 text-xs font-mono-num mb-4"
                  style={{ color: 'var(--color-ink-subtle)' }}
                >
                  {project.ownerName && <span>Responsable : {project.ownerName}</span>}
                  {project.dueDate && <span>Échéance : {project.dueDate}</span>}
                  {showBudget &&
                    'budgetFcfa' in project &&
                    typeof project.budgetFcfa === 'number' && (
                      <span>Budget : {formatFcfa(project.budgetFcfa)}</span>
                    )}
                </div>

                {/* Tasks list */}
                <div className="space-y-2 mb-3">
                  <h3 className="text-xs font-semibold">
                    Tâches ({project.tasks.length})
                  </h3>
                  {project.tasks.length === 0 ? (
                    <p className="text-xs" style={{ color: 'var(--color-ink-subtle)' }}>
                      Aucune tâche ajoutée.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {project.tasks.map((t) => (
                        <div
                          key={t.id}
                          className="p-2.5 border rounded-sm flex flex-wrap items-center justify-between gap-2 text-sm"
                          style={{
                            borderColor: 'var(--color-border)',
                            backgroundColor: 'var(--color-paper-2)',
                          }}
                        >
                          <div>
                            <span className="font-medium">{t.title}</span>
                            <span
                              className="text-xs ml-2"
                              style={{ color: 'var(--color-ink-muted)' }}
                            >
                              {t.assigneeName ? `(${t.assigneeName})` : ''}
                              {t.dueDate ? ` — Échéance ${t.dueDate}` : ''}
                            </span>
                          </div>
                          <TaskStatusSelectorClient
                            taskId={t.id}
                            currentStatus={t.status}
                            canEdit={canEdit}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Deliverables */}
                {project.deliverables.length > 0 && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold">
                      Livrables ({project.deliverables.length})
                    </h3>
                    <ul className="flex flex-wrap gap-2">
                      {project.deliverables.map((d) => (
                        <li key={d.id}>
                          <a
                            href={d.url}
                            target="_blank"
                            rel="noreferrer"
                            className="st-badge underline"
                          >
                            {d.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <ProjectInlineActionsClient
                  projectId={project.id}
                  isDelivered={Boolean(project.deliveredAt)}
                  canEdit={canEdit}
                />
              </article>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
