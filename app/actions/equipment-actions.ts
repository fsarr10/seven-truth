'use server';

import { revalidatePath } from 'next/cache';
import { requireActionPermission } from '@/lib/auth/session';
import {
  checkoutEquipment,
  returnEquipment,
  submitMonthlyInventoryAudit,
  upsertEquipmentByAdmin,
  type EquipmentStatus,
} from '@/lib/equipment';
import type { PaymentMethod } from '@/lib/finance';
import { parseDakarDateTime } from '@/lib/format';
import { uploadVerifiedFile } from '@/lib/storage';
import { ForbiddenError, UnauthorizedError } from '@/lib/permissions';

export interface EquipmentActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  statusCode?: number;
}

function handleErr(err: unknown): EquipmentActionResult {
  if (err instanceof ForbiddenError) {
    return { ok: false, error: err.message, statusCode: 403 };
  }
  if (err instanceof UnauthorizedError) {
    return { ok: false, error: err.message, statusCode: 401 };
  }
  return {
    ok: false,
    error: err instanceof Error ? err.message : 'Opération refusée.',
  };
}

export async function upsertEquipmentAction(
  formData: FormData
): Promise<EquipmentActionResult> {
  try {
    const id = String(formData.get('id') ?? '').trim() || undefined;
    const { user, ip } = await requireActionPermission(
      id ? 'update' : 'create',
      'equipment'
    );

    let photoUrl: string | null =
      String(formData.get('photoUrl') ?? '').trim() || null;
    const photoFile = formData.get('photoFile');
    if (photoFile instanceof File && photoFile.size > 0) {
      const bytes = Buffer.from(await photoFile.arrayBuffer());
      const uploaded = await uploadVerifiedFile({ folder: 'equipment', bytes });
      photoUrl = uploaded.url;
    }

    const costRaw = String(formData.get('purchaseCostFcfa') ?? '').trim();

    await upsertEquipmentByAdmin({
      actor: user,
      input: {
        id,
        name: String(formData.get('name') ?? '').trim(),
        category: String(formData.get('category') ?? '').trim(),
        photoUrl,
        serialNumber: String(formData.get('serialNumber') ?? '').trim() || null,
        purchasedAt: String(formData.get('purchasedAt') ?? '').trim() || null,
        purchaseCostFcfa: costRaw !== '' ? Number(costRaw) : null,
        dailyRateFcfa: Number(formData.get('dailyRateFcfa') ?? 0),
        depositFcfa: Number(formData.get('depositFcfa') ?? 0),
        isConsumable: formData.get('isConsumable') === 'on',
        quantity: Number(formData.get('quantity') ?? 1),
        minQuantity: Number(formData.get('minQuantity') ?? 0),
        status:
          (String(formData.get('status') ?? 'available') as EquipmentStatus),
      },
      ip,
    });

    revalidatePath('/equipment');
    revalidatePath('/admin');
    return { ok: true, message: 'Fiche matériel enregistrée.' };
  } catch (err) {
    return handleErr(err);
  }
}

export async function checkoutEquipmentAction(
  formData: FormData
): Promise<EquipmentActionResult> {
  try {
    const { user, ip } = await requireActionPermission(
      'checkout',
      'equipment_rentals'
    );
    const dueDateStr = String(formData.get('dueDate') ?? '').trim();
    const dueTimeStr = String(formData.get('dueTime') ?? '18:00').trim() || '18:00';
    const dueAt = parseDakarDateTime(dueDateStr, dueTimeStr);

    await checkoutEquipment({
      actor: user,
      input: {
        equipmentId: String(formData.get('equipmentId') ?? ''),
        renterName: String(formData.get('renterName') ?? '').trim(),
        renterPhone: String(formData.get('renterPhone') ?? '').trim() || null,
        dueAt,
        outCondition: String(formData.get('outCondition') ?? '').trim(),
        collectDepositFcfa: Number(formData.get('collectDepositFcfa') ?? 0),
        rentalFeeFcfa: Number(formData.get('rentalFeeFcfa') ?? 0),
        paymentMethod:
          (String(formData.get('paymentMethod') ?? 'cash') as PaymentMethod),
        paymentReference:
          String(formData.get('paymentReference') ?? '').trim() || null,
      },
      ip,
    });

    revalidatePath('/equipment');
    revalidatePath('/finance');
    revalidatePath('/patron');
    revalidatePath('/admin');
    return { ok: true, message: 'Sortie de matériel enregistrée.' };
  } catch (err) {
    return handleErr(err);
  }
}

export async function returnEquipmentAction(
  formData: FormData
): Promise<EquipmentActionResult> {
  try {
    const { user, ip } = await requireActionPermission(
      'return',
      'equipment_rentals'
    );

    await returnEquipment({
      actor: user,
      input: {
        rentalId: String(formData.get('rentalId') ?? ''),
        returnCondition: String(formData.get('returnCondition') ?? '').trim(),
        nextEquipmentStatus: (String(
          formData.get('nextEquipmentStatus') ?? 'available'
        ) as 'available' | 'maintenance' | 'lost'),
        depositWithheldFcfa: Number(formData.get('depositWithheldFcfa') ?? 0),
        withheldReason:
          String(formData.get('withheldReason') ?? '').trim() || null,
        refundDepositNow: formData.get('refundDepositNow') !== 'false',
        refundMethod:
          (String(formData.get('refundMethod') ?? 'cash') as PaymentMethod),
        refundReference:
          String(formData.get('refundReference') ?? '').trim() || null,
      },
      ip,
    });

    revalidatePath('/equipment');
    revalidatePath('/finance');
    revalidatePath('/patron');
    revalidatePath('/admin');
    return { ok: true, message: 'Retour de matériel enregistré.' };
  } catch (err) {
    return handleErr(err);
  }
}

export async function submitInventoryAuditAction(
  formData: FormData
): Promise<EquipmentActionResult> {
  try {
    const { user, ip } = await requireActionPermission(
      'inventory_audit',
      'equipment'
    );
    const month = String(formData.get('month') ?? '').trim();
    const notes = String(formData.get('notes') ?? '').trim() || null;
    const equipmentIds = formData.getAll('equipmentId').map(String);

    const items = equipmentIds.map((eqId) => ({
      equipmentId: eqId,
      observedStatus: String(
        formData.get(`observedStatus_${eqId}`) ?? 'available'
      ) as EquipmentStatus,
      observedQuantity: Number(formData.get(`observedQuantity_${eqId}`) ?? 1),
      discrepancyNote:
        String(formData.get(`discrepancyNote_${eqId}`) ?? '').trim() || null,
    }));

    const res = await submitMonthlyInventoryAudit({
      actor: user,
      input: { month, notes, items },
      ip,
    });

    revalidatePath('/equipment');
    revalidatePath('/admin');
    return {
      ok: true,
      message: `Inventaire mensuel validé (${res.discrepanciesCount} écart(s) enregistré(s)).`,
    };
  } catch (err) {
    return handleErr(err);
  }
}
