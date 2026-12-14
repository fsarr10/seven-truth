'use server';

import { revalidatePath } from 'next/cache';
import { requireActionPermission } from '@/lib/auth/session';
import {
  changeUserRoleByAdmin,
  inviteUserByAdmin,
  setUserActiveByAdmin,
} from '@/lib/auth/users';
import {
  createFinanceCategoryByAdmin,
  updateAppSettings,
  upsertPackageByAdmin,
  upsertRoomByAdmin,
} from '@/lib/settings';
import { ForbiddenError, UnauthorizedError, type Role } from '@/lib/permissions';

export interface AdminActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  inviteUrl?: string;
  statusCode?: number;
}

function handleActionError(err: unknown): AdminActionResult {
  if (err instanceof ForbiddenError) {
    return { ok: false, error: err.message, statusCode: 403 };
  }
  if (err instanceof UnauthorizedError) {
    return { ok: false, error: err.message, statusCode: 401 };
  }
  return {
    ok: false,
    error: err instanceof Error ? err.message : 'Action refusée.',
  };
}

export async function inviteUserAction(
  formData: FormData
): Promise<AdminActionResult> {
  try {
    const { user, ip } = await requireActionPermission('manage_users', 'users');
    const email = String(formData.get('email') ?? '').trim().toLowerCase();
    const name = String(formData.get('name') ?? '').trim();
    const role = String(formData.get('role') ?? '') as Role;

    const res = await inviteUserByAdmin({
      actor: user,
      input: { email, name, role },
      ip,
    });

    revalidatePath('/admin/users');
    return {
      ok: true,
      message: `Invitation envoyée à ${res.user.email}.`,
      inviteUrl: res.inviteUrl,
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function changeUserRoleAction(
  formData: FormData
): Promise<AdminActionResult> {
  try {
    const userId = String(formData.get('userId') ?? '');
    const role = String(formData.get('role') ?? '') as Role;
    const { user, ip } = await requireActionPermission('manage_users', {
      kind: 'users',
      targetUserId: userId,
      newRole: role,
    });

    await changeUserRoleByAdmin({
      actor: user,
      input: { userId, role },
      ip,
    });

    revalidatePath('/admin/users');
    return { ok: true, message: 'Rôle mis à jour.' };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function toggleUserActiveAction(
  formData: FormData
): Promise<AdminActionResult> {
  try {
    const { user, ip } = await requireActionPermission('manage_users', 'users');
    const userId = String(formData.get('userId') ?? '');
    const active = String(formData.get('active') ?? '') === 'true';

    await setUserActiveByAdmin({
      actor: user,
      input: { userId, active },
      ip,
    });

    revalidatePath('/admin/users');
    return {
      ok: true,
      message: active
        ? 'Compte réactivé.'
        : 'Compte désactivé et sessions révoquées.',
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function updateSettingsAction(
  formData: FormData
): Promise<AdminActionResult> {
  try {
    const { user, ip } = await requireActionPermission(
      'manage_settings',
      'settings'
    );
    const closedDaysRaw = formData.getAll('closedWeekdays').map(Number);

    await updateAppSettings({
      actor: user,
      input: {
        companyName: String(formData.get('companyName') ?? 'Seven Truth'),
        companyLocation: String(formData.get('companyLocation') ?? 'Thiès, Sénégal'),
        logoUrl: String(formData.get('logoUrl') ?? '').trim() || null,
        openingHour: Number(formData.get('openingHour') ?? 10),
        closingHour: Number(formData.get('closingHour') ?? 19),
        closedWeekdays: closedDaysRaw,
        defaultDepositPercent: Number(formData.get('defaultDepositPercent') ?? 50),
      },
      ip,
    });

    revalidatePath('/admin/settings');
    revalidatePath('/reservations');
    revalidatePath('/patron');
    return { ok: true, message: 'Paramètres enregistrés.' };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function upsertRoomAction(
  formData: FormData
): Promise<AdminActionResult> {
  try {
    const { user, ip } = await requireActionPermission(
      'manage_settings',
      'settings'
    );
    const id = String(formData.get('id') ?? '').trim() || undefined;
    const name = String(formData.get('name') ?? '').trim();
    const slugRaw = String(formData.get('slug') ?? '').trim();
    const slug =
      slugRaw ||
      name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

    await upsertRoomByAdmin({
      actor: user,
      input: {
        id,
        slug,
        name,
        description: String(formData.get('description') ?? '').trim() || null,
        hourlyRateFcfa: Number(formData.get('hourlyRateFcfa') ?? 0),
        active: formData.get('active') !== 'false',
      },
      ip,
    });

    revalidatePath('/admin/settings');
    revalidatePath('/reservations');
    return { ok: true, message: 'Salle enregistrée.' };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function upsertPackageAction(
  formData: FormData
): Promise<AdminActionResult> {
  try {
    const { user, ip } = await requireActionPermission(
      'manage_settings',
      'settings'
    );
    const id = String(formData.get('id') ?? '').trim() || undefined;
    const roomId = String(formData.get('roomId') ?? '').trim() || null;

    await upsertPackageByAdmin({
      actor: user,
      input: {
        id,
        roomId,
        name: String(formData.get('name') ?? '').trim(),
        description: String(formData.get('description') ?? '').trim() || null,
        durationMinutes: Number(formData.get('durationMinutes') ?? 120),
        priceFcfa: Number(formData.get('priceFcfa') ?? 0),
        active: formData.get('active') !== 'false',
      },
      ip,
    });

    revalidatePath('/admin/settings');
    revalidatePath('/reservations');
    return { ok: true, message: 'Formule enregistrée.' };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function createCategoryAction(
  formData: FormData
): Promise<AdminActionResult> {
  try {
    const { user, ip } = await requireActionPermission(
      'manage_settings',
      'settings'
    );
    await createFinanceCategoryByAdmin({
      actor: user,
      input: {
        label: String(formData.get('label') ?? '').trim(),
        directionHint: (String(formData.get('directionHint') ?? 'both') as
          | 'in'
          | 'out'
          | 'both'),
      },
      ip,
    });

    revalidatePath('/admin/settings');
    revalidatePath('/finance');
    return { ok: true, message: 'Catégorie ajoutée.' };
  } catch (err) {
    return handleActionError(err);
  }
}
