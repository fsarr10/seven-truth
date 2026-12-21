import { requirePageUser } from '@/lib/auth/session';
import { can } from '@/lib/permissions';
import { ForbiddenView } from '@/components/ForbiddenView';
import { formatDakarDateTime, getDakarParts } from '@/lib/format';
import { listContentPosts, POST_STATUS_LABELS } from '@/lib/projects';
import { ActionForm } from '@/components/ActionForm';
import { upsertContentPostAction } from '@/app/actions/project-actions';

export default async function ContentCalendarPage() {
  const user = await requirePageUser();
  if (!can(user, 'read', 'content_posts')) {
    return (
      <ForbiddenView message="Le calendrier de publication est réservé à l'équipe influence, à la direction et à l'administrateur." />
    );
  }

  const posts = await listContentPosts(user);
  const canEdit = can(user, 'create', 'content_posts');
  const todayIso = getDakarParts(new Date()).isoDate;

  return (
    <div className="space-y-8">
      <header
        className="pb-5 border-b flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        style={{ borderColor: 'var(--color-border-strong)' }}
      >
        <div>
          <h1 className="font-display text-3xl md:text-4xl leading-none">
            Calendrier de publication (Influence)
          </h1>
          <p className="text-sm mt-2" style={{ color: 'var(--color-ink-muted)' }}>
            Planification des podcasts, sketches et vidéos publicitaires sur TikTok, YouTube et autres canaux.
          </p>
        </div>
        <span className="st-badge font-mono-num">
          {posts.length} publication(s)
        </span>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {canEdit && (
          <section className="lg:col-span-4 st-panel-ink p-5">
            <h2 className="font-display text-xl mb-3">
              Planifier un contenu
            </h2>
            <ActionForm action={upsertContentPostAction} className="space-y-3">
              <div>
                <label htmlFor="post-platform" className="st-label">
                  Plateforme
                </label>
                <select
                  id="post-platform"
                  name="platform"
                  className="st-select"
                  required
                >
                  <option value="tiktok">TikTok</option>
                  <option value="youtube">YouTube</option>
                  <option value="autre">Autre</option>
                </select>
              </div>

              <div>
                <label htmlFor="post-title" className="st-label">
                  Titre du contenu
                </label>
                <input
                  id="post-title"
                  name="title"
                  type="text"
                  required
                  placeholder="Ex: Sketch Studio Thiès — Épisode 4"
                  className="st-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="post-date" className="st-label">
                    Date planifiée
                  </label>
                  <input
                    id="post-date"
                    name="scheduledDate"
                    type="date"
                    defaultValue={todayIso}
                    className="st-input"
                  />
                </div>
                <div>
                  <label htmlFor="post-time" className="st-label">
                    Heure (Thiès · UTC+0)
                  </label>
                  <input
                    id="post-time"
                    name="scheduledTime"
                    type="time"
                    defaultValue="18:00"
                    className="st-input"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="post-status" className="st-label">
                  Statut
                </label>
                <select id="post-status" name="status" className="st-select">
                  <option value="draft">Brouillon</option>
                  <option value="scheduled">Planifié</option>
                  <option value="published">Publié</option>
                </select>
              </div>

              <div>
                <label htmlFor="post-url" className="st-label">
                  Lien publié (optionnel)
                </label>
                <input
                  id="post-url"
                  name="publishedUrl"
                  type="url"
                  placeholder="https://..."
                  className="st-input"
                />
              </div>

              <div>
                <label htmlFor="post-notes" className="st-label">
                  Notes
                </label>
                <input
                  id="post-notes"
                  name="notes"
                  type="text"
                  placeholder="Accroche, hashtags, sponsor..."
                  className="st-input"
                />
              </div>

              <button type="submit" className="st-btn-primary w-full">
                Enregistrer la publication
              </button>
            </ActionForm>
          </section>
        )}

        <section className={canEdit ? 'lg:col-span-8 space-y-3' : 'lg:col-span-12 space-y-3'}>
          {posts.length === 0 ? (
            <div className="st-panel-ink p-6 text-sm" style={{ color: 'var(--color-ink-muted)' }}>
              Aucune publication planifiée pour le moment.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {posts.map((post) => (
                <article key={post.id} className="st-panel-ink p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="st-badge capitalize">{post.platform}</span>
                    <span
                      className={
                        post.status === 'published'
                          ? 'st-badge st-badge-positive'
                          : post.status === 'scheduled'
                            ? 'st-badge st-badge-warning'
                            : 'st-badge'
                      }
                    >
                      {POST_STATUS_LABELS[post.status]}
                    </span>
                  </div>
                  <h2 className="font-semibold text-base">{post.title}</h2>
                  <p
                    className="font-mono-num text-xs"
                    style={{ color: 'var(--color-ink-muted)' }}
                  >
                    {post.scheduledAt
                      ? `Planifié le ${formatDakarDateTime(post.scheduledAt)}`
                      : 'Date non fixée'}
                    {post.ownerName ? ` — ${post.ownerName}` : ''}
                  </p>
                  {post.notes && (
                    <p className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                      {post.notes}
                    </p>
                  )}
                  {post.publishedUrl && (
                    <a
                      href={post.publishedUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs underline inline-block"
                    >
                      Voir la publication
                    </a>
                  )}
                  {canEdit && post.status !== 'published' && (
                    <ActionForm
                      action={upsertContentPostAction}
                      resetOnSuccess={false}
                      className="pt-2 border-t flex gap-2"
                    >
                      <input type="hidden" name="id" value={post.id} />
                      <input type="hidden" name="platform" value={post.platform} />
                      <input type="hidden" name="title" value={post.title} />
                      <input
                        type="hidden"
                        name="status"
                        value={post.status === 'draft' ? 'scheduled' : 'published'}
                      />
                      <button type="submit" className="st-btn-secondary text-xs py-1 px-2">
                        {post.status === 'draft'
                          ? 'Passer en Planifié'
                          : 'Marquer Publié'}
                      </button>
                    </ActionForm>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
