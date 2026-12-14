'use server';

import { revalidatePath } from 'next/cache';
import { requireActionPermission } from '@/lib/auth/session';
import {
  closeMonthByAdmin,
  generateMonthlyRecurringExpenses,
  recordTransaction,
  reverseTransaction,
  upsertRecurringExpense,
  type MoneyDirection,
  type PaymentMethod,
} from '@/lib/finance';
import { parseDakarDateTime } from '@/lib/format';
import { uploadVerifiedFile } from '@/lib/storage';
import { ForbiddenError, UnauthorizedError } from '@/lib/permissions';

export interface FinanceActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  statusCode?: number;
}

function handleErr(err: unknown): FinanceActionResult {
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

export async function createTransactionAction(
  formData: FormData
): Promise<FinanceActionResult> {
  try {
    const { user, ip } = await requireActionPermission('create', 'finance');

    let proofUrl: string | null =
      String(formData.get('proofUrl') ?? '').trim() || null;
    const proofFile = formData.get('proofFile');
    if (proofFile instanceof File && proofFile.size > 0) {
      const bytes = Buffer.from(await proofFile.arrayBuffer());
      const uploaded = await uploadVerifiedFile({ folder: 'proofs', bytes });
      proofUrl = uploaded.url;
    }

    const dateStr = String(formData.get('date') ?? '').trim();
    const timeStr = String(formData.get('time') ?? '12:00').trim() || '12:00';
    const occurredAt = dateStr
      ? parseDakarDateTime(dateStr, timeStr)
      : new Date();

    await recordTransaction({
      actor: user,
      input: {
        occurredAt,
        direction: String(formData.get('direction') ?? 'in') as MoneyDirection,
        amountFcfa: Number(formData.get('amountFcfa') ?? 0),
        category: String(formData.get('category') ?? '').trim(),
        method: String(formData.get('method') ?? 'cash') as PaymentMethod,
        reference: String(formData.get('reference') ?? '').trim() || null,
        reservationId: String(formData.get('reservationId') ?? '').trim() || null,
        proofUrl,
        proofPending: formData.get('proofPending') === 'on' && !proofUrl,
        note: String(formData.get('note') ?? '').trim() || null,
      },
      ip,
    });

    revalidatePath('/finance');
    revalidatePath('/patron');
    revalidatePath('/admin');
    return { ok: true, message: 'Écriture financière validée dans le registre.' };
  } catch (err) {
    return handleErr(err);
  }
}

export async function reverseTransactionAction(
  formData: FormData
): Promise<FinanceActionResult> {
  try {
    const { user, ip } = await requireActionPermission('reverse', 'finance');
    await reverseTransaction({
      actor: user,
      input: {
        transactionId: String(formData.get('transactionId') ?? ''),
        reason: String(formData.get('reason') ?? '').trim(),
        reversalReference:
          String(formData.get('reversalReference') ?? '').trim() || null,
      },
      ip,
    });

    revalidatePath('/finance');
    revalidatePath('/patron');
    revalidatePath('/admin');
    return {
      ok: true,
      message: 'Écriture de contre-passation enregistrée.',
    };
  } catch (err) {
    return handleErr(err);
  }
}

export async function closeMonthAction(
  formData: FormData
): Promise<FinanceActionResult> {
  try {
    const { user, ip } = await requireActionPermission('close_month', 'finance');
    const month = String(formData.get('month') ?? '').trim();
    const note = String(formData.get('note') ?? '').trim() || null;

    await closeMonthByAdmin({
      actor: user,
      input: { month, note },
      ip,
    });

    revalidatePath('/finance');
    revalidatePath('/admin');
    return {
      ok: true,
      message: `Le mois ${month} est désormais verrouillé.`,
    };
  } catch (err) {
    return handleErr(err);
  }
}

export async function upsertRecurringExpenseAction(
  formData: FormData
): Promise<FinanceActionResult> {
  try {
    const { user, ip } = await requireActionPermission('create', 'finance');
    const id = String(formData.get('id') ?? '').trim() || undefined;

    await upsertRecurringExpense({
      actor: user,
      input: {
        id,
        label: String(formData.get('label') ?? '').trim(),
        amountFcfa: Number(formData.get('amountFcfa') ?? 0),
        category: String(formData.get('category') ?? 'Charge fixe').trim(),
        method: String(formData.get('method') ?? 'cash') as PaymentMethod,
        dayOfMonth: Number(formData.get('dayOfMonth') ?? 5),
        active: formData.get('active') !== 'false',
      },
      ip,
    });

    revalidatePath('/finance');
    return { ok: true, message: 'Modèle de charge fixe enregistré.' };
  } catch (err) {
    return handleErr(err);
  }
}

export async function generateRecurringAction(
  formData: FormData
): Promise<FinanceActionResult> {
  try {
    const { user, ip } = await requireActionPermission('create', 'finance');
    const month = String(formData.get('month') ?? '').trim() || undefined;

    const res = await generateMonthlyRecurringExpenses({
      actorId: user.id,
      month,
      ip,
    });

    revalidatePath('/finance');
    revalidatePath('/patron');
    revalidatePath('/admin');
    return {
      ok: true,
      message: `Charges mensuelles (${res.monthFirstDay.slice(0, 7)}) : ${res.generatedCount} écriture(s) générée(s), ${res.skippedCount} déjà présente(s).`,
    };
  } catch (err) {
    return handleErr(err);
  }
}
