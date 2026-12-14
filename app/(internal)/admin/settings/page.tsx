import { requirePageUser } from '@/lib/auth/session';
import { can } from '@/lib/permissions';
import {
  getAppSettings,
  listFinanceCategories,
  listPackagesForUser,
  listRoomsForUser,
} from '@/lib/settings';
import { ForbiddenView } from '@/components/ForbiddenView';
import { ActionForm } from '@/components/ActionForm';
import {
  createCategoryAction,
  updateSettingsAction,
  upsertPackageAction,
  upsertRoomAction,
} from '@/app/actions/admin-actions';
import { formatFcfa } from '@/lib/format';

const WEEKDAYS = [
  { idx: 0, label: 'Dimanche' },
  { idx: 1, label: 'Lundi' },
  { idx: 2, label: 'Mardi' },
  { idx: 3, label: 'Mercredi' },
  { idx: 4, label: 'Jeudi' },
  { idx: 5, label: 'Vendredi' },
  { idx: 6, label: 'Samedi' },
];

export default async function AdminSettingsPage() {
  const user = await requirePageUser();
  if (!can(user, 'read', 'settings')) {
    return <ForbiddenView />;
  }

  const [settings, rooms, packages, categories] = await Promise.all([
    getAppSettings(),
    listRoomsForUser(user),
    listPackagesForUser(user),
    listFinanceCategories(user),
  ]);

  return (
    <div className="space-y-8">
      <header
        className="pb-5 border-b"
        style={{ borderColor: 'var(--color-border-strong)' }}
      >
        <h1 className="font-display text-3xl md:text-4xl leading-none">
          Paramètres Seven Truth
        </h1>
        <p className="text-sm mt-2" style={{ color: 'var(--color-ink-muted)' }}>
          Configuration de l’entreprise, règles d’horaires et de bruit, tarifs des salles, formules et catégories financières.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Identité & Horaires */}
        <section className="lg:col-span-6 st-panel-ink p-5">
          <h2 className="font-display text-xl mb-4">
            Entreprise, acompte & règles d’horaires
          </h2>
          <ActionForm
            action={updateSettingsAction}
            resetOnSuccess={false}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="set-name" className="st-label">
                  Nom de l’entreprise
                </label>
                <input
                  id="set-name"
                  name="companyName"
                  type="text"
                  defaultValue={settings.companyName}
                  required
                  className="st-input"
                />
              </div>
              <div>
                <label htmlFor="set-loc" className="st-label">
                  Localisation
                </label>
                <input
                  id="set-loc"
                  name="companyLocation"
                  type="text"
                  defaultValue={settings.companyLocation}
                  required
                  className="st-input"
                />
              </div>
            </div>

            <div>
              <label htmlFor="set-logo" className="st-label">
                URL du logo (optionnel)
              </label>
              <input
                id="set-logo"
                name="logoUrl"
                type="text"
                defaultValue={settings.logoUrl ?? ''}
                placeholder="https://..."
                className="st-input"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="set-open" className="st-label">
                  Ouverture (h)
                </label>
                <input
                  id="set-open"
                  name="openingHour"
                  type="number"
                  min={0}
                  max={23}
                  defaultValue={settings.openingHour}
                  required
                  className="st-input font-mono-num"
                />
              </div>
              <div>
                <label htmlFor="set-close" className="st-label">
                  Fermeture (h)
                </label>
                <input
                  id="set-close"
                  name="closingHour"
                  type="number"
                  min={1}
                  max={24}
                  defaultValue={settings.closingHour}
                  required
                  className="st-input font-mono-num"
                />
              </div>
              <div>
                <label htmlFor="set-dep" className="st-label">
                  Acompte (%)
                </label>
                <input
                  id="set-dep"
                  name="defaultDepositPercent"
                  type="number"
                  min={0}
                  max={100}
                  defaultValue={settings.defaultDepositPercent}
                  required
                  className="st-input font-mono-num"
                />
              </div>
            </div>

            <div>
              <span className="st-label">Jours fermés (règle de bruit)</span>
              <div className="flex flex-wrap gap-3 pt-1">
                {WEEKDAYS.map((d) => (
                  <label
                    key={d.idx}
                    className="inline-flex items-center gap-1.5 text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      name="closedWeekdays"
                      value={d.idx}
                      defaultChecked={settings.closedWeekdays.includes(d.idx)}
                    />
                    {d.label}
                  </label>
                ))}
              </div>
            </div>

            <button type="submit" className="st-btn-primary w-full">
              Enregistrer les paramètres généraux
            </button>
          </ActionForm>
        </section>

        {/* Catégories financières */}
        <section className="lg:col-span-6 st-panel-ink p-5 space-y-4">
          <h2 className="font-display text-xl">Catégories financières</h2>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <span key={c.id} className="st-badge">
                {c.label}
              </span>
            ))}
          </div>

          <ActionForm action={createCategoryAction} className="flex items-end gap-2 pt-2">
            <div className="flex-1">
              <label htmlFor="cat-label" className="st-label">
                Nouvelle catégorie
              </label>
              <input
                id="cat-label"
                name="label"
                type="text"
                required
                placeholder="Ex: Prestation extérieure"
                className="st-input"
              />
            </div>
            <div className="w-36">
              <label htmlFor="cat-dir" className="st-label">
                Sens
              </label>
              <select id="cat-dir" name="directionHint" className="st-select">
                <option value="both">Mixte</option>
                <option value="in">Recette</option>
                <option value="out">Dépense</option>
              </select>
            </div>
            <button type="submit" className="st-btn-primary whitespace-nowrap">
              Ajouter
            </button>
          </ActionForm>
        </section>
      </div>

      {/* Salles & Tarifs */}
      <section className="st-panel-ink p-5 space-y-4">
        <h2 className="font-display text-2xl">Salles et tarifs horaires</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {rooms.map((rm) => (
            <ActionForm
              key={rm.id}
              action={upsertRoomAction}
              resetOnSuccess={false}
              className="p-4 border rounded-sm space-y-2.5"
            >
              <input type="hidden" name="id" value={rm.id} />
              <input type="hidden" name="slug" value={rm.slug} />
              <div>
                <label className="st-label">Nom de la salle</label>
                <input
                  name="name"
                  type="text"
                  defaultValue={rm.name}
                  required
                  className="st-input"
                />
              </div>
              <div>
                <label className="st-label">Taux horaire (FCFA)</label>
                <input
                  name="hourlyRateFcfa"
                  type="number"
                  min={0}
                  defaultValue={'hourlyRateFcfa' in rm ? rm.hourlyRateFcfa : 0}
                  required
                  className="st-input font-mono-num"
                />
              </div>
              <div>
                <label className="st-label">Description</label>
                <input
                  name="description"
                  type="text"
                  defaultValue={rm.description ?? ''}
                  className="st-input text-xs"
                />
              </div>
              <button type="submit" className="st-btn-secondary w-full text-xs">
                Mettre à jour
              </button>
            </ActionForm>
          ))}
        </div>
      </section>

      {/* Formules / Packs */}
      <section className="st-panel-ink p-5 space-y-4">
        <h2 className="font-display text-2xl">Formules (packs)</h2>
        <div className="overflow-x-auto border rounded-sm" style={{ borderColor: 'var(--color-border)' }}>
          <table className="st-table">
            <thead>
              <tr>
                <th>Formule</th>
                <th>Durée</th>
                <th className="text-right">Tarif</th>
              </tr>
            </thead>
            <tbody>
              {packages.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="font-medium">{p.name}</div>
                    {p.description && (
                      <div className="text-xs" style={{ color: 'var(--color-ink-muted)' }}>
                        {p.description}
                      </div>
                    )}
                  </td>
                  <td className="font-mono-num text-xs">
                    {Math.round((p.durationMinutes / 60) * 10) / 10}h
                  </td>
                  <td className="font-mono-num text-right font-semibold">
                    {'priceFcfa' in p && typeof p.priceFcfa === 'number'
                      ? formatFcfa(p.priceFcfa)
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ActionForm
          action={upsertPackageAction}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end pt-2"
        >
          <div>
            <label htmlFor="pkg-room" className="st-label">
              Salle liée
            </label>
            <select id="pkg-room" name="roomId" className="st-select">
              <option value="">Toutes salles</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pkg-name" className="st-label">
              Nom du pack
            </label>
            <input
              id="pkg-name"
              name="name"
              type="text"
              required
              placeholder="Pack Journée Complète"
              className="st-input"
            />
          </div>
          <div>
            <label htmlFor="pkg-dur" className="st-label">
              Durée (minutes)
            </label>
            <input
              id="pkg-dur"
              name="durationMinutes"
              type="number"
              min={30}
              defaultValue={240}
              required
              className="st-input font-mono-num"
            />
          </div>
          <div>
            <label htmlFor="pkg-price" className="st-label">
              Tarif (FCFA)
            </label>
            <input
              id="pkg-price"
              name="priceFcfa"
              type="number"
              min={0}
              required
              className="st-input font-mono-num"
            />
          </div>
          <button type="submit" className="st-btn-primary">
            Créer la formule
          </button>
        </ActionForm>
      </section>
    </div>
  );
}
