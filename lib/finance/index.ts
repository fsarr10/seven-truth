import { and, asc, desc, eq, gte, inArray, lt } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema, type DbTransaction } from '../db';
import { assertCan, type PermissionUser } from '../permissions';
import {
  assertIntegerFcfa,
  computePercentChange,
  getDakarParts,
  parseDakarDateTime,
  type ResolvedPeriod,
} from '../format';
import { recordAudit } from '../audit';

export const PAYMENT_METHODS = ['cash', 'wave', 'orange_money', 'other'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Espèces',
  wave: 'Wave',
  orange_money: 'Orange Money',
  other: 'Autre',
};

export const MONEY_DIRECTIONS = ['in', 'out'] as const;
export type MoneyDirection = (typeof MONEY_DIRECTIONS)[number];

export const recordTransactionSchema = z
  .object({
    occurredAt: z.coerce.date().optional(),
    direction: z.enum(MONEY_DIRECTIONS),
    amountFcfa: z.number().int().positive('Le montant doit être un entier positif en FCFA.'),
    category: z.string().trim().min(2, 'Catégorie requise.').max(100),
    method: z.enum(PAYMENT_METHODS),
    reference: z.string().trim().max(120).nullable().optional(),
    reservationId: z.string().uuid().nullable().optional(),
    rentalId: z.string().uuid().nullable().optional(),
    proofUrl: z.string().trim().max(600).nullable().optional(),
    proofPending: z.boolean().optional().default(false),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .superRefine((val, ctx) => {
    if (
      (val.method === 'wave' || val.method === 'orange_money') &&
      (!val.reference || val.reference.trim().length === 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['reference'],
        message:
          'La référence de transaction est obligatoire pour Wave et Orange Money.',
      });
    }
  });

export const reverseTransactionSchema = z.object({
  transactionId: z.string().uuid(),
  reason: z.string().trim().min(3, "Motif d'annulation requis.").max(400),
  reversalReference: z.string().trim().max(120).nullable().optional(),
  occurredAt: z.coerce.date().optional(),
});

export const closeMonthSchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}(-01)?$/, 'Format de mois attendu : YYYY-MM ou YYYY-MM-01'),
  note: z.string().trim().max(300).nullable().optional(),
});

export const upsertRecurringExpenseSchema = z.object({
  id: z.string().uuid().optional(),
  label: z.string().trim().min(2).max(140),
  amountFcfa: z.number().int().positive(),
  category: z.string().trim().min(2).max(100),
  method: z.enum(PAYMENT_METHODS).default('cash'),
  dayOfMonth: z.number().int().min(1).max(28),
  active: z.boolean().default(true),
});

export function normalizeMonthFirstDay(monthInput: string): string {
  return monthInput.length === 7 ? `${monthInput}-01` : monthInput;
}

export async function assertMonthOpen(
  occurredAt: Date,
  txOrDb: DbTransaction | ReturnType<typeof getDb> = getDb()
): Promise<void> {
  const { monthFirstDay } = getDakarParts(occurredAt);
  const closed = await txOrDb
    .select({ month: schema.closedMonths.month })
    .from(schema.closedMonths)
    .where(eq(schema.closedMonths.month, monthFirstDay))
    .limit(1);

  if (closed[0]) {
    throw new Error(
      `Le mois ${monthFirstDay.slice(0, 7)} est clôturé : aucune nouvelle écriture financière n'est autorisée.`
    );
  }
}

function translatePgFinanceError(err: unknown): never {
  const msg = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: string })?.code;
  if (code === '23505' || msg.includes('transactions_method_reference_uq')) {
    throw new Error(
      'Cette référence de transaction a déjà été utilisée pour ce moyen de paiement.'
    );
  }
  if (msg.includes('clôturé') || code === '55000') {
    throw new Error(msg);
  }
  throw err instanceof Error ? err : new Error(msg);
}

export async function recordTransactionInTx(
  tx: DbTransaction,
  opts: {
    actor: PermissionUser;
    input: z.infer<typeof recordTransactionSchema>;
    ip?: string | null;
    skipPermissionCheck?: boolean;
  }
) {
  if (!opts.skipPermissionCheck) {
    assertCan(opts.actor, 'create', 'finance');
  }
  const parsed = recordTransactionSchema.parse(opts.input);
  assertIntegerFcfa(parsed.amountFcfa);

  const occurredAt = parsed.occurredAt ?? new Date();
  await assertMonthOpen(occurredAt, tx);

  const normalizedRef =
    parsed.reference && parsed.reference.trim().length > 0
      ? parsed.reference.trim()
      : null;

  try {
    const [created] = await tx
      .insert(schema.transactions)
      .values({
        occurredAt,
        direction: parsed.direction,
        amountFcfa: parsed.amountFcfa,
        category: parsed.category,
        method: parsed.method,
        reference: normalizedRef,
        reservationId: parsed.reservationId ?? null,
        rentalId: parsed.rentalId ?? null,
        proofUrl: parsed.proofUrl ?? null,
        proofPending: parsed.proofPending ?? false,
        note: parsed.note ?? null,
        recordedBy: opts.actor.id,
      })
      .returning();

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'transaction.create',
        entity: 'transactions',
        entityId: created!.id,
        beforeData: null,
        afterData: created,
        ip: opts.ip,
      },
      tx
    );

    return created!;
  } catch (err) {
    translatePgFinanceError(err);
  }
}

export async function recordTransaction(opts: {
  actor: PermissionUser;
  input: z.infer<typeof recordTransactionSchema>;
  ip?: string | null;
}) {
  assertCan(opts.actor, 'create', 'finance');
  const db = getDb();
  return db.transaction((tx) => recordTransactionInTx(tx, opts));
}

/**
 * Immutable accounting reversal (contre-passation): creates an offsetting entry referencing `reverses_id`.
 * Never modifies or deletes the original row.
 */
export async function reverseTransaction(opts: {
  actor: PermissionUser;
  input: z.infer<typeof reverseTransactionSchema>;
  ip?: string | null;
}) {
  assertCan(opts.actor, 'reverse', 'finance');
  const parsed = reverseTransactionSchema.parse(opts.input);
  const db = getDb();

  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(schema.transactions)
      .where(eq(schema.transactions.id, parsed.transactionId))
      .limit(1);

    const original = rows[0];
    if (!original) {
      throw new Error("Écriture d'origine introuvable.");
    }
    if (original.reversesId) {
      throw new Error("Impossible d'annuler une écriture qui est déjà une contre-passation.");
    }

    const existingReversal = await tx
      .select({ id: schema.transactions.id })
      .from(schema.transactions)
      .where(eq(schema.transactions.reversesId, original.id))
      .limit(1);

    if (existingReversal[0]) {
      throw new Error('Cette écriture a déjà fait l’objet d’une annulation.');
    }

    const occurredAt = parsed.occurredAt ?? new Date();
    await assertMonthOpen(occurredAt, tx);

    const oppositeDirection: MoneyDirection =
      original.direction === 'in' ? 'out' : 'in';

    let reversalRef: string | null = null;
    if (parsed.reversalReference && parsed.reversalReference.trim().length > 0) {
      reversalRef = parsed.reversalReference.trim();
    } else if (original.reference) {
      reversalRef = `ANNUL-${original.reference}`;
    } else if (
      original.method === 'wave' ||
      original.method === 'orange_money'
    ) {
      reversalRef = `ANNUL-${original.id.slice(0, 8)}`;
    }

    try {
      const [reversal] = await tx
        .insert(schema.transactions)
        .values({
          occurredAt,
          direction: oppositeDirection,
          amountFcfa: original.amountFcfa,
          category: original.category,
          method: original.method,
          reference: reversalRef,
          reservationId: original.reservationId,
          rentalId: original.rentalId,
          reversesId: original.id,
          note: `Annulation écriture #${original.id.slice(0, 8)} : ${parsed.reason}`,
          recordedBy: opts.actor.id,
        })
        .returning();

      await recordAudit(
        {
          actorId: opts.actor.id,
          action: 'transaction.reverse',
          entity: 'transactions',
          entityId: reversal!.id,
          beforeData: { reversedTransactionId: original.id },
          afterData: reversal,
          ip: opts.ip,
        },
        tx
      );

      return reversal!;
    } catch (err) {
      translatePgFinanceError(err);
    }
  });
}

export async function closeMonthByAdmin(opts: {
  actor: PermissionUser;
  input: z.infer<typeof closeMonthSchema>;
  ip?: string | null;
}) {
  assertCan(opts.actor, 'close_month', 'finance');
  const parsed = closeMonthSchema.parse(opts.input);
  const monthFirstDay = normalizeMonthFirstDay(parsed.month);
  const db = getDb();

  return db.transaction(async (tx) => {
    const existing = await tx
      .select()
      .from(schema.closedMonths)
      .where(eq(schema.closedMonths.month, monthFirstDay))
      .limit(1);

    if (existing[0]) {
      throw new Error(`Le mois ${monthFirstDay.slice(0, 7)} est déjà clôturé.`);
    }

    const [closed] = await tx
      .insert(schema.closedMonths)
      .values({
        month: monthFirstDay,
        closedBy: opts.actor.id,
        note: parsed.note ?? null,
      })
      .returning();

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'finance.close_month',
        entity: 'closed_months',
        entityId: monthFirstDay,
        afterData: closed,
        ip: opts.ip,
      },
      tx
    );

    return closed!;
  });
}

export async function listClosedMonths(actor: PermissionUser) {
  assertCan(actor, 'read', 'finance');
  const db = getDb();
  return db
    .select({
      month: schema.closedMonths.month,
      note: schema.closedMonths.note,
      closedAt: schema.closedMonths.closedAt,
      closedByName: schema.users.name,
    })
    .from(schema.closedMonths)
    .leftJoin(schema.users, eq(schema.closedMonths.closedBy, schema.users.id))
    .orderBy(desc(schema.closedMonths.month));
}

export async function listRecurringExpenses(actor: PermissionUser) {
  assertCan(actor, 'read', 'finance');
  const db = getDb();
  return db
    .select()
    .from(schema.recurringExpenses)
    .orderBy(asc(schema.recurringExpenses.dayOfMonth), asc(schema.recurringExpenses.label));
}

export async function upsertRecurringExpense(opts: {
  actor: PermissionUser;
  input: z.infer<typeof upsertRecurringExpenseSchema>;
  ip?: string | null;
}) {
  assertCan(opts.actor, 'create', 'finance');
  const parsed = upsertRecurringExpenseSchema.parse(opts.input);
  assertIntegerFcfa(parsed.amountFcfa);
  const db = getDb();

  return db.transaction(async (tx) => {
    if (parsed.id) {
      const before = await tx
        .select()
        .from(schema.recurringExpenses)
        .where(eq(schema.recurringExpenses.id, parsed.id))
        .limit(1);

      const [updated] = await tx
        .update(schema.recurringExpenses)
        .set({
          label: parsed.label,
          amountFcfa: parsed.amountFcfa,
          category: parsed.category,
          method: parsed.method,
          dayOfMonth: parsed.dayOfMonth,
          active: parsed.active,
        })
        .where(eq(schema.recurringExpenses.id, parsed.id))
        .returning();

      await recordAudit(
        {
          actorId: opts.actor.id,
          action: 'recurring_expense.update',
          entity: 'recurring_expenses',
          entityId: parsed.id,
          beforeData: before[0] ?? null,
          afterData: updated,
          ip: opts.ip,
        },
        tx
      );
      return updated!;
    }

    const [created] = await tx
      .insert(schema.recurringExpenses)
      .values({
        label: parsed.label,
        amountFcfa: parsed.amountFcfa,
        category: parsed.category,
        method: parsed.method,
        dayOfMonth: parsed.dayOfMonth,
        active: parsed.active,
      })
      .returning();

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'recurring_expense.create',
        entity: 'recurring_expenses',
        entityId: created!.id,
        afterData: created,
        ip: opts.ip,
      },
      tx
    );
    return created!;
  });
}

/**
 * Generates monthly recurring fixed charges (e.g. Loyer 150 000 FCFA, électricité, eau, wifi, publicité)
 * idempotently for a given month (YYYY-MM). Safe to run on a daily or monthly cron job.
 */
export async function generateMonthlyRecurringExpenses(opts: {
  actorId: string;
  month?: string; // YYYY-MM or YYYY-MM-01, defaults to current Dakar month
  ip?: string | null;
}): Promise<{ generatedCount: number; skippedCount: number; monthFirstDay: string }> {
  const db = getDb();
  const nowParts = getDakarParts(new Date());
  const monthFirstDay = opts.month
    ? normalizeMonthFirstDay(opts.month)
    : nowParts.monthFirstDay;

  await assertMonthOpen(parseDakarDateTime(monthFirstDay, '12:00'), db);

  const templates = await db
    .select()
    .from(schema.recurringExpenses)
    .where(eq(schema.recurringExpenses.active, true));

  let generatedCount = 0;
  let skippedCount = 0;
  const yearMonthPrefix = monthFirstDay.slice(0, 7); // YYYY-MM

  for (const tpl of templates) {
    const existing = await db
      .select({ id: schema.transactions.id })
      .from(schema.transactions)
      .where(
        and(
          eq(schema.transactions.recurringExpenseId, tpl.id),
          eq(schema.transactions.recurringPeriod, monthFirstDay)
        )
      )
      .limit(1);

    if (existing[0]) {
      skippedCount += 1;
      continue;
    }

    const dayPadded = String(tpl.dayOfMonth).padStart(2, '0');
    const occurredAt = parseDakarDateTime(`${yearMonthPrefix}-${dayPadded}`, '09:00');
    const autoRef =
      tpl.method === 'wave' || tpl.method === 'orange_money'
        ? `REC-${yearMonthPrefix}-${tpl.id.slice(0, 8)}`
        : null;

    await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(schema.transactions)
        .values({
          occurredAt,
          direction: 'out',
          amountFcfa: tpl.amountFcfa,
          category: tpl.category,
          method: tpl.method,
          reference: autoRef,
          recurringExpenseId: tpl.id,
          recurringPeriod: monthFirstDay,
          note: `Charge fixe mensuelle (${yearMonthPrefix}) : ${tpl.label}`,
          recordedBy: opts.actorId,
        })
        .returning();

      await recordAudit(
        {
          actorId: opts.actorId,
          action: 'transaction.generate_recurring',
          entity: 'transactions',
          entityId: created!.id,
          afterData: created,
          ip: opts.ip,
        },
        tx
      );
    });

    generatedCount += 1;
  }

  return { generatedCount, skippedCount, monthFirstDay };
}

export interface TransactionFilter {
  direction?: MoneyDirection;
  method?: PaymentMethod;
  category?: string;
  search?: string;
}

export interface TransactionRowView {
  id: string;
  occurredAt: Date;
  direction: MoneyDirection;
  amountFcfa: number;
  category: string;
  method: PaymentMethod;
  reference: string | null;
  reservationId: string | null;
  rentalId: string | null;
  reversesId: string | null;
  reversedById: string | null;
  proofUrl: string | null;
  proofPending: boolean;
  note: string | null;
  recordedById: string;
  recordedByName: string;
  recordedAt: Date;
}

export interface PaymentMethodBreakdownItem {
  method: PaymentMethod;
  label: string;
  amountFcfa: number;
  percentage: number;
  count: number;
}

export interface DailyTimelinePoint {
  date: string; // YYYY-MM-DD in Africa/Dakar
  label: string; // DD/MM
  inFcfa: number;
  outFcfa: number;
}

export interface PeriodFinancialReport {
  period: ResolvedPeriod;
  totalInFcfa: number;
  totalOutFcfa: number;
  netBalanceFcfa: number;
  prevTotalInFcfa: number;
  prevTotalOutFcfa: number;
  prevNetBalanceFcfa: number;
  inChangePercent: number | null;
  outChangePercent: number | null;
  byMethod: PaymentMethodBreakdownItem[];
  timeline: DailyTimelinePoint[];
  transactions: TransactionRowView[];
}

export async function getPeriodFinancialReport(
  actor: PermissionUser,
  period: ResolvedPeriod,
  filter: TransactionFilter = {}
): Promise<PeriodFinancialReport> {
  assertCan(actor, 'read', 'finance');
  const db = getDb();

  // Fetch all transactions in current period [from, to)
  const currentRows = await db
    .select({
      id: schema.transactions.id,
      occurredAt: schema.transactions.occurredAt,
      direction: schema.transactions.direction,
      amountFcfa: schema.transactions.amountFcfa,
      category: schema.transactions.category,
      method: schema.transactions.method,
      reference: schema.transactions.reference,
      reservationId: schema.transactions.reservationId,
      rentalId: schema.transactions.rentalId,
      reversesId: schema.transactions.reversesId,
      proofUrl: schema.transactions.proofUrl,
      proofPending: schema.transactions.proofPending,
      note: schema.transactions.note,
      recordedById: schema.transactions.recordedBy,
      recordedByName: schema.users.name,
      recordedAt: schema.transactions.recordedAt,
    })
    .from(schema.transactions)
    .innerJoin(schema.users, eq(schema.transactions.recordedBy, schema.users.id))
    .where(
      and(
        gte(schema.transactions.occurredAt, period.from),
        lt(schema.transactions.occurredAt, period.to)
      )
    )
    .orderBy(desc(schema.transactions.occurredAt), desc(schema.transactions.recordedAt));

  // Fetch previous period rows for exact evolution calculation
  const prevRows = await db
    .select({
      direction: schema.transactions.direction,
      amountFcfa: schema.transactions.amountFcfa,
    })
    .from(schema.transactions)
    .where(
      and(
        gte(schema.transactions.occurredAt, period.prevFrom),
        lt(schema.transactions.occurredAt, period.prevTo)
      )
    );

  // Map reversed transactions (even if reversed in a later period)
  const currentIds = currentRows.map((r) => r.id);
  const reversedByMap = new Map<string, string>();
  if (currentIds.length > 0) {
    const reversals = await db
      .select({
        id: schema.transactions.id,
        reversesId: schema.transactions.reversesId,
      })
      .from(schema.transactions)
      .where(inArray(schema.transactions.reversesId, currentIds));
    for (const rev of reversals) {
      if (rev.reversesId) {
        reversedByMap.set(rev.reversesId, rev.id);
      }
    }
  }

  let totalInFcfa = 0;
  let totalOutFcfa = 0;
  const methodSums: Record<PaymentMethod, { amount: number; count: number }> = {
    cash: { amount: 0, count: 0 },
    wave: { amount: 0, count: 0 },
    orange_money: { amount: 0, count: 0 },
    other: { amount: 0, count: 0 },
  };

  const dailyMap = new Map<string, { inFcfa: number; outFcfa: number }>();

  for (const row of currentRows) {
    if (row.direction === 'in') {
      totalInFcfa += row.amountFcfa;
      methodSums[row.method].amount += row.amountFcfa;
      methodSums[row.method].count += 1;
    } else {
      totalOutFcfa += row.amountFcfa;
    }

    const dayIso = getDakarParts(row.occurredAt).isoDate;
    const existingDay = dailyMap.get(dayIso) ?? { inFcfa: 0, outFcfa: 0 };
    if (row.direction === 'in') {
      existingDay.inFcfa += row.amountFcfa;
    } else {
      existingDay.outFcfa += row.amountFcfa;
    }
    dailyMap.set(dayIso, existingDay);
  }

  let prevTotalInFcfa = 0;
  let prevTotalOutFcfa = 0;
  for (const row of prevRows) {
    if (row.direction === 'in') prevTotalInFcfa += row.amountFcfa;
    else prevTotalOutFcfa += row.amountFcfa;
  }

  const netBalanceFcfa = totalInFcfa - totalOutFcfa;
  const prevNetBalanceFcfa = prevTotalInFcfa - prevTotalOutFcfa;

  const byMethod: PaymentMethodBreakdownItem[] = PAYMENT_METHODS.map((method) => {
    const amountFcfa = methodSums[method].amount;
    const percentage =
      totalInFcfa > 0 ? Math.round((amountFcfa / totalInFcfa) * 1000) / 10 : 0;
    return {
      method,
      label: PAYMENT_METHOD_LABELS[method],
      amountFcfa,
      percentage,
      count: methodSums[method].count,
    };
  });

  // Build sorted timeline points across the period days (capped cleanly for year/quarter)
  const timeline: DailyTimelinePoint[] = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([isoDate, vals]) => ({
      date: isoDate,
      label: `${isoDate.slice(8, 10)}/${isoDate.slice(5, 7)}`,
      inFcfa: vals.inFcfa,
      outFcfa: vals.outFcfa,
    }));

  // Apply optional UI/URL filters to the transaction list while period totals reflect exact period ledger
  const searchLower = filter.search?.trim().toLowerCase();
  const filteredTransactions: TransactionRowView[] = currentRows
    .map((r) => ({
      ...r,
      reversedById: reversedByMap.get(r.id) ?? null,
    }))
    .filter((r) => {
      if (filter.direction && r.direction !== filter.direction) return false;
      if (filter.method && r.method !== filter.method) return false;
      if (filter.category && r.category !== filter.category) return false;
      if (searchLower) {
        const hay = `${r.category} ${r.reference ?? ''} ${r.note ?? ''} ${r.recordedByName}`.toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    });

  return {
    period,
    totalInFcfa,
    totalOutFcfa,
    netBalanceFcfa,
    prevTotalInFcfa,
    prevTotalOutFcfa,
    prevNetBalanceFcfa,
    inChangePercent: computePercentChange(totalInFcfa, prevTotalInFcfa),
    outChangePercent: computePercentChange(totalOutFcfa, prevTotalOutFcfa),
    byMethod,
    timeline,
    transactions: filteredTransactions,
  };
}
