import { requirePageUser } from '@/lib/auth/session';
import { can, ROLE_LABELS, ROLES } from '@/lib/permissions';
import { listUsersForAdmin } from '@/lib/auth/users';
import { ForbiddenView } from '@/components/ForbiddenView';
import { ActionForm } from '@/components/ActionForm';
import {
  changeUserRoleAction,
  inviteUserAction,
  toggleUserActiveAction,
} from '@/app/actions/admin-actions';
import { formatDakarDateTime } from '@/lib/format';

export default async function AdminUsersPage() {
  const user = await requirePageUser();
  if (!can(user, 'read', 'users')) {
    return <ForbiddenView />;
  }

  const usersList = await listUsersForAdmin(user);

  return (
    <div className="space-y-8">
      <header className="pb-6 border-b border-ink flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-num text-xs text-neutral-500">
            ADMINISTRATION · ACCÈS & RÔLES
          </p>
          <h1 className="font-display text-2xl md:text-3xl leading-none mt-1">
            COMPTES DE L’ÉQUIPE
          </h1>
        </div>
        <span className="st-badge">{usersList.length} compte(s)</span>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-4 border border-ink bg-paper p-5">
          <h2 className="font-display text-xl mb-4 pb-2 border-b border-ink">
            INVITER UN MEMBRE
          </h2>
          <ActionForm action={inviteUserAction} className="space-y-3">
            <div>
              <label htmlFor="inv-name" className="st-label">
                Nom complet
              </label>
              <input
                id="inv-name"
                name="name"
                type="text"
                required
                placeholder="Ex: Awa Diop"
                className="st-input"
              />
            </div>

            <div>
              <label htmlFor="inv-email" className="st-label">
                Adresse email
              </label>
              <input
                id="inv-email"
                name="email"
                type="email"
                required
                placeholder="awa@seventruth.sn"
                className="st-input"
              />
            </div>

            <div>
              <label htmlFor="inv-role" className="st-label">
                Rôle attribué
              </label>
              <select id="inv-role" name="role" className="st-select" required>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" className="st-btn-accent w-full">
              Créer et envoyer l’invitation
            </button>
          </ActionForm>
        </section>

        <section className="lg:col-span-8 space-y-4">
          {/* Mobile Card List (< 768px) */}
          <div className="md:hidden space-y-3">
            {usersList.map((u) => {
              const isSelf = u.id === user.id;
              return (
                <article
                  key={u.id}
                  className="border border-ink bg-paper p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-semibold block">
                        {u.name} {isSelf && '(Vous)'}
                      </span>
                      <span className="font-mono-num text-xs text-neutral-500">
                        {u.email}
                      </span>
                    </div>
                    <span
                      className={
                        u.active
                          ? 'st-badge st-badge-positive'
                          : 'st-badge st-badge-accent'
                      }
                    >
                      {u.active ? 'Actif' : 'Désactivé'}
                    </span>
                  </div>

                  {!isSelf && (
                    <div className="pt-2 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-2">
                      <ActionForm
                        action={changeUserRoleAction}
                        resetOnSuccess={false}
                        className="flex items-center gap-1.5"
                      >
                        <input type="hidden" name="userId" value={u.id} />
                        <select
                          name="role"
                          defaultValue={u.role}
                          aria-label={`Rôle de ${u.name}`}
                          className="st-select text-xs py-1 min-h-0 h-8 w-40"
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="submit"
                          className="st-btn-secondary text-xs py-1 px-2 min-h-0 h-8"
                        >
                          OK
                        </button>
                      </ActionForm>

                      <ActionForm
                        action={toggleUserActiveAction}
                        resetOnSuccess={false}
                      >
                        <input type="hidden" name="userId" value={u.id} />
                        <input
                          type="hidden"
                          name="active"
                          value={u.active ? 'false' : 'true'}
                        />
                        <button
                          type="submit"
                          className={
                            u.active
                              ? 'st-btn-accent text-xs py-1 px-2.5 min-h-0 h-8'
                              : 'st-btn-secondary text-xs py-1 px-2.5 min-h-0 h-8'
                          }
                        >
                          {u.active ? 'Désactiver' : 'Réactiver'}
                        </button>
                      </ActionForm>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Desktop Table (>= 768px) */}
          <div className="hidden md:block border border-ink bg-paper overflow-x-auto">
            <table className="st-table">
              <thead>
                <tr>
                  <th>Membre</th>
                  <th>Rôle</th>
                  <th>Statut</th>
                  <th>Créé le</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {usersList.map((u) => {
                  const isSelf = u.id === user.id;
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="font-medium">
                          {u.name}{' '}
                          {isSelf && <span className="st-badge ml-1">Vous</span>}
                        </div>
                        <div className="font-mono-num text-xs text-neutral-500">
                          {u.email}
                        </div>
                      </td>
                      <td>
                        <ActionForm
                          action={changeUserRoleAction}
                          resetOnSuccess={false}
                          className="flex items-center gap-1.5"
                        >
                          <input type="hidden" name="userId" value={u.id} />
                          <select
                            name="role"
                            defaultValue={u.role}
                            disabled={isSelf}
                            aria-label={`Rôle de ${u.name}`}
                            className="st-select text-xs py-1 min-h-0 h-9 w-44"
                          >
                            {ROLES.map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABELS[r]}
                              </option>
                            ))}
                          </select>
                          {!isSelf && (
                            <button
                              type="submit"
                              className="st-btn-secondary text-xs py-1 px-2.5 min-h-0 h-9"
                            >
                              OK
                            </button>
                          )}
                        </ActionForm>
                      </td>
                      <td>
                        <span
                          className={
                            u.active
                              ? 'st-badge st-badge-positive'
                              : 'st-badge st-badge-accent'
                          }
                        >
                          {u.active ? 'Actif' : 'Désactivé'}
                        </span>
                      </td>
                      <td className="font-mono-num text-xs whitespace-nowrap">
                        {formatDakarDateTime(u.createdAt)}
                      </td>
                      <td>
                        {!isSelf && (
                          <ActionForm
                            action={toggleUserActiveAction}
                            resetOnSuccess={false}
                          >
                            <input type="hidden" name="userId" value={u.id} />
                            <input
                              type="hidden"
                              name="active"
                              value={u.active ? 'false' : 'true'}
                            />
                            <button
                              type="submit"
                              className={
                                u.active
                                  ? 'st-btn-accent text-xs py-1 px-3 min-h-0 h-9'
                                  : 'st-btn-secondary text-xs py-1 px-3 min-h-0 h-9'
                              }
                            >
                              {u.active ? 'Désactiver' : 'Réactiver'}
                            </button>
                          </ActionForm>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
