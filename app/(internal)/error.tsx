'use client';

import React from 'react';
import Link from 'next/link';

export default function InternalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="st-panel-ink p-8 max-w-xl mx-auto my-8" role="alert">
      <p
        className="font-mono-num text-sm font-semibold mb-2"
        style={{ color: 'var(--color-accent)' }}
      >
        Incident d’affichage ou accès refusé
      </p>
      <h1 className="font-display text-3xl mb-3">
        Impossible de charger cette vue
      </h1>
      <p className="text-sm mb-6" style={{ color: 'var(--color-ink-muted)' }}>
        {error.message || 'Une erreur est survenue lors de la récupération des données.'}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={reset} className="st-btn-primary">
          Réessayer
        </button>
        <Link href="/dashboard" className="st-btn-secondary no-underline">
          Retourner à mon accueil
        </Link>
      </div>
    </section>
  );
}
