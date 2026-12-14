import Link from 'next/link';

export function ForbiddenView({
  message = "Vous ne disposez pas des autorisations requises pour consulter ou modifier cette ressource.",
}: {
  message?: string;
}) {
  return (
    <section
      aria-labelledby="forbidden-heading"
      className="st-panel-ink p-8 max-w-xl mx-auto my-8"
    >
      <p
        className="font-mono-num text-sm font-semibold mb-2"
        style={{ color: 'var(--color-accent)' }}
      >
        Erreur HTTP 403 — Accès refusé
      </p>
      <h1 id="forbidden-heading" className="font-display text-3xl mb-3">
        Accès non autorisé
      </h1>
      <p className="text-sm mb-6" style={{ color: 'var(--color-ink-muted)' }}>
        {message}
      </p>
      <Link href="/dashboard" className="st-btn-primary no-underline">
        Retourner à mon espace
      </Link>
    </section>
  );
}
