import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session';
import { getDefaultHomePath } from '@/lib/permissions';
import { LoginFormClient } from './LoginFormClient';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) {
    redirect(getDefaultHomePath(user.role));
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-5">
      <div className="w-full max-w-md st-panel-ink p-7 md:p-9">
        <div className="flex items-center gap-3 mb-6">
          <span
            className="font-display inline-flex items-center justify-center w-10 h-10 text-xl"
            style={{
              backgroundColor: 'var(--color-ink)',
              color: 'var(--color-paper)',
            }}
          >
            7T
          </span>
          <div>
            <h1 className="font-display text-2xl leading-none">Seven Truth</h1>
            <p className="text-xs mt-1" style={{ color: 'var(--color-ink-muted)' }}>
              Espace interne — Thiès, Sénégal
            </p>
          </div>
        </div>

        <p className="text-sm mb-6" style={{ color: 'var(--color-ink-muted)' }}>
          Accès réservé aux membres habilités du label. Aucun compte public ne peut être créé sans invitation de l’administrateur.
        </p>

        <LoginFormClient />

        <div
          className="mt-6 pt-4 border-t flex items-center justify-between text-xs"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <Link href="/forgot-password" className="underline">
            Mot de passe oublié ?
          </Link>
          <span style={{ color: 'var(--color-ink-subtle)' }}>
            Fuseau Africa/Dakar
          </span>
        </div>
      </div>
    </main>
  );
}
