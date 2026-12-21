import type { Metadata } from 'next';
import Link from 'next/link';
import { SITE_META } from '@/content/site-data';
import { PageFadeShell } from '@/components/ExperienceProviders';

export const metadata: Metadata = {
  title: 'Mentions légales et confidentialité',
  description:
    'Mentions légales et politique de confidentialité de Seven Truth à Thiès, Sénégal.',
};

export default function MentionsLegalesPage() {
  return (
    <PageFadeShell>
      <div className="min-h-screen bg-paper text-ink">
        <header className="border-b border-neutral-200 bg-paper">
          <div className="st-container h-16 flex items-center justify-between">
            <Link
              href="/"
              className="no-underline inline-flex items-center"
              aria-label="Seven Truth, accueil"
            >
              <img
                src="/images/seven-truth-logo.png"
                alt="Seven Truth"
                width={122}
                height={71}
                className="h-9 w-auto block"
              />
            </Link>
            <Link
              href="/#contact"
              className="st-btn-accent text-sm py-2 px-4 min-h-0 h-10 no-underline"
            >
              Contact
            </Link>
          </div>
        </header>

        <main className="st-container py-16 max-w-3xl space-y-10">
          <div className="space-y-3 pb-6 border-b border-neutral-200">
            <span className="st-placeholder-tag">
              [MENTIONS LÉGALES À VALIDER PAR LA DIRECTION]
            </span>
            <h1 className="font-display text-3xl leading-none pt-2">
              MENTIONS LÉGALES ET CONFIDENTIALITÉ
            </h1>
          </div>

          <section className="space-y-3">
            <h2 className="font-display text-xl">01 / ÉDITEUR DU SITE</h2>
            <p className="text-base text-neutral-700">
              <strong>Seven Truth</strong> : label musical, studio de tournage et production audiovisuelle.
              <br />
              Adresse : {SITE_META.addressDisplay}, Thiès, Sénégal.
              <br />
              Téléphone : {SITE_META.phoneDisplay} · Email : {SITE_META.email}.
              <br />
              Réalisation technique : <strong>{SITE_META.techCredit}</strong>.
              <br />
              NINEA et RCCM : <span className="font-mono-num">[À FOURNIR]</span>.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-xl">02 / HORAIRES D’ACTIVITÉ</h2>
            <p className="text-base text-neutral-700">
              {SITE_META.hoursDisplay}.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-xl">
              03 / POLITIQUE DE CONFIDENTIALITÉ
            </h2>
            <p className="text-base text-neutral-700">
              Les informations saisies dans le formulaire de contact (nom, téléphone, type de projet et message) sont transmises uniquement avec votre accord explicite pour répondre à votre demande. Aucune donnée n’est vendue ni cédée à des tiers. Pour toute rectification ou suppression, écrivez à {SITE_META.email}.
            </p>
          </section>

          <div className="pt-6 border-t border-neutral-200">
            <Link href="/" className="st-btn-outline no-underline">
              Retour à l’accueil
            </Link>
          </div>
        </main>
      </div>
    </PageFadeShell>
  );
}
