'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { loginAction } from '@/app/actions/auth-actions';
import { GlassButton } from '@/components/liquid-glass/LiquidGlassEngine';

export function LoginFormClient() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setError(null);
    startTransition(async () => {
      const res = await loginAction(formData);
      if (!res.ok) {
        setError(res.error ?? 'Connexion refusée.');
        return;
      }
      router.push('/dashboard');
      router.refresh();
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          data-testid="login-error"
          className="p-3 text-sm border rounded-sm"
          style={{
            backgroundColor: 'var(--color-accent-soft)',
            borderColor: 'var(--color-accent)',
            color: 'var(--color-accent)',
          }}
        >
          {error}
        </div>
      )}

      <div>
        <label htmlFor="email" className="st-label">
          Adresse email professionnelle
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="st-input"
          placeholder="prenom@seventruth.sn"
        />
      </div>

      <div>
        <label htmlFor="password" className="st-label">
          Mot de passe
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="st-input"
        />
      </div>

      <GlassButton
        type="submit"
        variant="red"
        disabled={isPending}
        className="w-full"
      >
        {isPending ? 'Vérification en cours…' : 'Se connecter'}
      </GlassButton>
    </form>
  );
}
