import Link from 'next/link';
import { ActionForm } from '@/components/ActionForm';
import { forgotPasswordAction } from '@/app/actions/auth-actions';

export default function ForgotPasswordPage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-5">
      <div className="w-full max-w-md st-panel-ink p-7 md:p-9">
        <h1 className="font-display text-2xl mb-2">Mot de passe oublié</h1>
        <p className="text-sm mb-6" style={{ color: 'var(--color-ink-muted)' }}>
          Saisissez votre adresse email. Vous recevrez un lien à usage unique valable 30 minutes.
        </p>

        <ActionForm action={forgotPasswordAction} className="space-y-4">
          <div>
            <label htmlFor="reset-email" className="st-label">
              Adresse email
            </label>
            <input
              id="reset-email"
              name="email"
              type="email"
              required
              className="st-input"
              placeholder="prenom@seventruth.sn"
            />
          </div>
          <button type="submit" className="st-btn-primary w-full">
            Envoyer le lien de réinitialisation
          </button>
        </ActionForm>

        <div
          className="mt-6 pt-4 border-t text-xs"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <Link href="/login" className="underline">
            Retour à la connexion
          </Link>
        </div>
      </div>
    </main>
  );
}
