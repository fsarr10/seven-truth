'use server';

import { AuthError } from 'next-auth';
import { signIn, signOut } from '@/lib/auth';
import { getRequestIp } from '@/lib/auth/session';
import { requestPasswordResetEmail, resetPasswordSchema } from '@/lib/auth/users';
import { consumePasswordTokenAndSetPassword } from '@/lib/auth/tokens';

export interface ActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

export async function loginAction(formData: FormData): Promise<ActionResult> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');

  if (!email || !password) {
    return { ok: false, error: 'Veuillez renseigner votre email et votre mot de passe.' };
  }

  try {
    await signIn('credentials', {
      email,
      password,
      redirect: false,
    });
    return { ok: true };
  } catch (err) {
    if (err instanceof AuthError) {
      if ((err as { code?: string }).code === 'account_locked' || err.message.includes('account_locked')) {
        return {
          ok: false,
          error:
            'Compte temporairement bloqué (15 minutes) après 5 tentatives échouées.',
        };
      }
      return {
        ok: false,
        error: 'Identifiants invalides ou compte désactivé.',
      };
    }
    return {
      ok: false,
      error: 'Impossible de finaliser la connexion.',
    };
  }
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: '/login' });
}

export async function forgotPasswordAction(
  formData: FormData
): Promise<ActionResult> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const ip = await getRequestIp();

  try {
    await requestPasswordResetEmail({ email, ip });
    return {
      ok: true,
      message:
        'Si un compte actif correspond à cet email, un lien à usage unique (valide 30 minutes) vient d’être envoyé.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur lors de la demande.',
    };
  }
}

export async function resetPasswordAction(
  formData: FormData
): Promise<ActionResult> {
  const token = String(formData.get('token') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirmPassword') ?? '');

  if (password !== confirm) {
    return { ok: false, error: 'Les deux mots de passe ne correspondent pas.' };
  }

  const parsed = resetPasswordSchema.safeParse({ token, password });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Données invalides.',
    };
  }

  const ip = await getRequestIp();
  try {
    await consumePasswordTokenAndSetPassword({
      rawToken: parsed.data.token,
      newPassword: parsed.data.password,
      ip,
    });
    return {
      ok: true,
      message:
        'Votre mot de passe a été enregistré. Vous pouvez maintenant vous connecter.',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Lien invalide ou expiré.',
    };
  }
}
