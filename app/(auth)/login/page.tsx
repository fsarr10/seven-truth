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
    <main className="min-h-screen flex items-center justify-center p-5 bg-paper text-ink">
      <div className="w-full max-w-md border border-ink bg-paper p-7 md:p-9 space-y-6">
        <div className="pb-4 border-b border-ink flex items-center justify-between gap-3">
          <div>
            <img
              src="/images/seven-truth-logo.png"
              alt="Seven Truth"
              width={140}
              height={81}
              className="h-11 w-auto block"
            />
            <h1 className="sr-only">SEVEN TRUTH</h1>
            <p className="font-mono-num text-xs text-neutral-500 mt-1.5">
              ESPACE INTERNE · THIÈS, SÉNÉGAL
            </p>
          </div>
          <span className="font-mono-num text-xs px-2 py-0.5 border border-ink shrink-0">
            ACCÈS PRIVÉ
          </span>
        </div>

        <p className="text-sm text-neutral-700">
          Connexion réservée aux membres du label. Les comptes sont ouverts uniquement sur invitation de l’administrateur.
        </p>

        <LoginFormClient />

        <div className="pt-4 border-t border-neutral-300 flex items-center justify-between text-xs">
          <Link href="/forgot-password" className="underline">
            Mot de passe oublié ?
          </Link>
          <span className="font-mono-num text-neutral-500">AFRICA/DAKAR</span>
        </div>
      </div>
    </main>
  );
}
