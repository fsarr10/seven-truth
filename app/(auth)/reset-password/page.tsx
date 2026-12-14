import Link from 'next/link';
import { ActionForm } from '@/components/ActionForm';
import { resetPasswordAction } from '@/app/actions/auth-actions';

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; mode?: string }>;
}) {
  const params = await searchParams;
  const token = params.token ?? '';
  const isInvite = params.mode === 'invite';

  return (
    <main className="min-h-screen flex items-center justify-center p-5">
      <div className="w-full max-w-md st-panel-ink p-7 md:p-9">
        <h1 className="font-display text-2xl mb-2">
          {isInvite ? 'Activer votre compte' : 'Nouveau mot de passe'}
        </h1>
        <p className="text-sm mb-6" style={{ color: 'var(--color-ink-muted)' }}>
          {isInvite
            ? 'Choisissez un mot de passe personnel (8 caractères minimum) pour finaliser votre accès Seven Truth.'
            : 'Définissez votre nouveau mot de passe (8 caractères minimum). Ce lien est à usage unique.'}
        </p>

        {!token ? (
          <div
            role="alert"
            className="p-3 text-sm border rounded-sm mb-4"
            style={{
              backgroundColor: 'var(--color-accent-soft)',
              borderColor: 'var(--color-accent)',
              color: 'var(--color-accent)',
            }}
          >
            Jeton manquant dans l’URL. Veuillez utiliser le lien complet reçu par email.
          </div>
        ) : (
          <ActionForm action={resetPasswordAction} className="space-y-4">
            <input type="hidden" name="token" value={token} />
            <div>
              <label htmlFor="new-password" className="st-label">
                Nouveau mot de passe
              </label>
              <input
                id="new-password"
                name="password"
                type="password"
                minLength={8}
                required
                className="st-input"
              />
            </div>
            <div>
              <label htmlFor="confirm-password" className="st-label">
                Confirmer le mot de passe
              </label>
              <input
                id="confirm-password"
                name="confirmPassword"
                type="password"
                minLength={8}
                required
                className="st-input"
              />
            </div>
            <button type="submit" className="st-btn-primary w-full">
              Enregistrer le mot de passe
            </button>
          </ActionForm>
        )}

        <div
          className="mt-6 pt-4 border-t text-xs"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <Link href="/login" className="underline">
            Aller à la page de connexion
          </Link>
        </div>
      </div>
    </main>
  );
}
