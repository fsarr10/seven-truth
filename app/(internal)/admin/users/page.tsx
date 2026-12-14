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
      <header
        className="pb-5 border-b flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        style={{ borderColor: 'var(--color-border-strong)' }}
      >
        <div>
          <h1 className="font-display text-3xl md:text-4xl leading-none">
            Comptes & permissions
          </h1>
          <p className="text-sm mt-2" style={{ color: 'var(--color-ink-muted)' }}>
            Création par invitation email uniquement. La désactivation révoque immédiatement les sessions actives.
          </p>
        </div>
        <span className="st-badge font-mono-num">{usersList.length} compte(s)</span>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-4 st-panel-ink p-5">
          <h2 className="font-display text-xl mb-3">Inviter un membre</h2>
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

            <button type="submit" className="st-btn-primary w-full">
              Créer et envoyer l’invitation
            </button>
          </ActionForm>
        </section>

        <section className="lg:col-span-8 st-panel-ink p-5 overflow-x-auto">
          <h2 className="font-display text-xl mb-3">Équipe enregistrée</h2>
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
                        {u.name} {isSelf && <span className="st-badge ml-1">Vous</span>}
                      </div>
                      <div
                        className="font-mono-num text-xs"
                        style={{ color: 'var(--color-ink-muted)' }}
                      >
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
                          className="st-select text-xs py-1 w-40"
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                        {!isSelf && (
                          <button type="submit" className="st-btn-secondary text-xs py-1 px-2">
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
                        <ActionForm action={toggleUserActiveAction} resetOnSuccess={false}>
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
                                ? 'st-btn-accent text-xs py-1 px-2.5'
                                : 'st-btn-secondary text-xs py-1 px-2.5'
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
        </section>
      </div>
    </div>
  );
}
