'use server';

import { revalidatePath } from 'next/cache';
import { requireActionPermission } from '@/lib/auth/session';
import {
  createReservation,
  updateReservationStatus,
  type ReservationStatus,
} from '@/lib/reservations';
import type { PaymentMethod } from '@/lib/finance';
import { parseDakarDateTime } from '@/lib/format';
import { ForbiddenError, UnauthorizedError } from '@/lib/permissions';

export interface ReservationActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  statusCode?: number;
}

function handleErr(err: unknown): ReservationActionResult {
  if (err instanceof ForbiddenError) {
    return { ok: false, error: err.message, statusCode: 403 };
  }
  if (err instanceof UnauthorizedError) {
    return { ok: false, error: err.message, statusCode: 401 };
  }
  return {
    ok: false,
    error: err instanceof Error ? err.message : 'Réservation refusée.',
  };
}

export async function createReservationAction(
  formData: FormData
): Promise<ReservationActionResult> {
  try {
    const { user, ip } = await requireActionPermission('create', 'reservations');

    const dateStr = String(formData.get('date') ?? '').trim();
    const startTimeStr = String(formData.get('startTime') ?? '').trim();
    const endTimeStr = String(formData.get('endTime') ?? '').trim();

    const startsAt = parseDakarDateTime(dateStr, startTimeStr);
    const endsAt = parseDakarDateTime(dateStr, endTimeStr);

    const customDepositStr = String(formData.get('customDepositFcfa') ?? '').trim();
    const customDepositFcfa =
      customDepositStr !== '' ? Number(customDepositStr) : undefined;

    await createReservation({
      actor: user,
      input: {
        roomId: String(formData.get('roomId') ?? ''),
        packageId: String(formData.get('packageId') ?? '').trim() || null,
        clientName: String(formData.get('clientName') ?? '').trim(),
        clientPhone: String(formData.get('clientPhone') ?? '').trim() || null,
        startsAt,
        endsAt,
        status:
          (String(formData.get('status') ?? 'pending') as
            | 'pending'
            | 'confirmed'),
        notes: String(formData.get('notes') ?? '').trim() || null,
        collectDepositNow: formData.get('collectDepositNow') === 'on',
        customDepositFcfa,
        depositMethod:
          (String(formData.get('depositMethod') ?? 'cash') as PaymentMethod),
        depositReference:
          String(formData.get('depositReference') ?? '').trim() || null,
      },
      ip,
    });

    revalidatePath('/reservations');
    revalidatePath('/finance');
    revalidatePath('/patron');
    revalidatePath('/admin');
    return { ok: true, message: 'Réservation enregistrée.' };
  } catch (err) {
    return handleErr(err);
  }
}

export async function updateReservationStatusAction(
  formData: FormData
): Promise<ReservationActionResult> {
  try {
    const status = String(formData.get('status') ?? '') as ReservationStatus;
    const action = status === 'cancelled' ? 'cancel' : 'update';
    const { user, ip } = await requireActionPermission(action, 'reservations');

    await updateReservationStatus({
      actor: user,
      input: {
        reservationId: String(formData.get('reservationId') ?? ''),
        status,
        refundMethod:
          (String(formData.get('refundMethod') ?? 'cash') as PaymentMethod),
        refundReference:
          String(formData.get('refundReference') ?? '').trim() || null,
        reason: String(formData.get('reason') ?? '').trim() || null,
      },
      ip,
    });

    revalidatePath('/reservations');
    revalidatePath('/finance');
    revalidatePath('/patron');
    revalidatePath('/admin');
    return { ok: true, message: 'Statut de la réservation mis à jour.' };
  } catch (err) {
    return handleErr(err);
  }
}
