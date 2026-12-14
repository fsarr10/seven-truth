import { asc, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from './db';
import {
  assertCan,
  canSeeFinancialAmounts,
  sanitizeForRole,
  type PermissionUser,
} from './permissions';
import { recordAudit } from './audit';
import { PAYMENT_METHODS, recordTransactionInTx } from './finance';

export const EQUIPMENT_STATUSES = [
  'available',
  'rented',
  'maintenance',
  'lost',
] as const;
export type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number];

export const EQUIPMENT_STATUS_LABELS: Record<EquipmentStatus, string> = {
  available: 'Disponible',
  rented: 'Loué / Sorti',
  maintenance: 'Maintenance',
  lost: 'Perdu',
};

export const upsertEquipmentSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, 'Nom du matériel requis.').max(140),
  category: z.string().trim().min(2, 'Catégorie requise.').max(80),
  photoUrl: z.string().trim().max(600).nullable().optional(),
  serialNumber: z.string().trim().max(100).nullable().optional(),
  purchasedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  purchaseCostFcfa: z.number().int().min(0).nullable().optional(),
  dailyRateFcfa: z.number().int().min(0).default(0),
  depositFcfa: z.number().int().min(0).default(0),
  isConsumable: z.boolean().default(false),
  quantity: z.number().int().min(0).default(1),
  minQuantity: z.number().int().min(0).default(0),
  status: z.enum(EQUIPMENT_STATUSES).default('available'),
});

export const checkoutEquipmentSchema = z.object({
  equipmentId: z.string().uuid(),
  reservationId: z.string().uuid().nullable().optional(),
  renterName: z.string().trim().min(2, 'Nom de la personne requis.').max(140),
  renterPhone: z.string().trim().max(40).nullable().optional(),
  outAt: z.coerce.date().optional(),
  dueAt: z.coerce.date(),
  outCondition: z.string().trim().min(2, 'État constaté requis.').max(300),
  // Financial fields (used only when admin records external rental / deposit)
  collectDepositFcfa: z.number().int().min(0).optional().default(0),
  rentalFeeFcfa: z.number().int().min(0).optional().default(0),
  paymentMethod: z.enum(PAYMENT_METHODS).optional().default('cash'),
  paymentReference: z.string().trim().max(120).nullable().optional(),
});

export const returnEquipmentSchema = z
  .object({
    rentalId: z.string().uuid(),
    returnedAt: z.coerce.date().optional(),
    returnCondition: z.string().trim().min(2, 'État au retour requis.').max(300),
    nextEquipmentStatus: z
      .enum(['available', 'maintenance', 'lost'])
      .default('available'),
    depositWithheldFcfa: z.number().int().min(0).default(0),
    withheldReason: z.string().trim().max(400).nullable().optional(),
    refundDepositNow: z.boolean().optional().default(true),
    refundMethod: z.enum(PAYMENT_METHODS).optional().default('cash'),
    refundReference: z.string().trim().max(120).nullable().optional(),
  })
  .superRefine((val, ctx) => {
    if (
      val.depositWithheldFcfa > 0 &&
      (!val.withheldReason || val.withheldReason.trim().length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['withheldReason'],
        message: 'Toute retenue sur caution doit obligatoirement être justifiée.',
      });
    }
  });

export const monthlyInventoryAuditSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}(-01)?$/),
  notes: z.string().trim().max(500).nullable().optional(),
  items: z
    .array(
      z.object({
        equipmentId: z.string().uuid(),
        observedStatus: z.enum(EQUIPMENT_STATUSES),
        observedQuantity: z.number().int().min(0),
        discrepancyNote: z.string().trim().max(300).nullable().optional(),
      })
    )
    .min(1),
});

export async function listEquipmentForUser(actor: PermissionUser) {
  assertCan(actor, 'read', 'equipment');
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.equipment)
    .orderBy(asc(schema.equipment.category), asc(schema.equipment.name));
  return sanitizeForRole(actor, rows);
}

export async function listEquipmentRentalsForUser(
  actor: PermissionUser,
  opts: { activeOnly?: boolean } = {}
) {
  assertCan(actor, 'read', 'equipment_rentals');
  const db = getDb();
  const rows = await db
    .select({
      id: schema.equipmentRentals.id,
      equipmentId: schema.equipmentRentals.equipmentId,
      equipmentName: schema.equipment.name,
      equipmentCategory: schema.equipment.category,
      reservationId: schema.equipmentRentals.reservationId,
      renterName: schema.equipmentRentals.renterName,
      renterPhone: schema.equipmentRentals.renterPhone,
      outAt: schema.equipmentRentals.outAt,
      dueAt: schema.equipmentRentals.dueAt,
      returnedAt: schema.equipmentRentals.returnedAt,
      outCondition: schema.equipmentRentals.outCondition,
      returnCondition: schema.equipmentRentals.returnCondition,
      rentalFeeFcfa: schema.equipmentRentals.rentalFeeFcfa,
      depositFcfa: schema.equipmentRentals.depositFcfa,
      depositSettled: schema.equipmentRentals.depositSettled,
      depositWithheldFcfa: schema.equipmentRentals.depositWithheldFcfa,
      withheldReason: schema.equipmentRentals.withheldReason,
      conditionNote: schema.equipmentRentals.conditionNote,
    })
    .from(schema.equipmentRentals)
    .innerJoin(
      schema.equipment,
      eq(schema.equipmentRentals.equipmentId, schema.equipment.id)
    )
    .where(opts.activeOnly ? isNull(schema.equipmentRentals.returnedAt) : undefined)
    .orderBy(desc(schema.equipmentRentals.outAt));

  const now = Date.now();
  const enriched = rows.map((r) => ({
    ...r,
    isOverdue: !r.returnedAt && r.dueAt.getTime() < now,
  }));

  return sanitizeForRole(actor, enriched);
}

export async function upsertEquipmentByAdmin(opts: {
  actor: PermissionUser;
  input: z.input<typeof upsertEquipmentSchema>;
  ip?: string | null;
}) {
  assertCan(opts.actor, opts.input.id ? 'update' : 'create', 'equipment');
  const parsed = upsertEquipmentSchema.parse(opts.input);
  const db = getDb();

  return db.transaction(async (tx) => {
    if (parsed.id) {
      const beforeRows = await tx
        .select()
        .from(schema.equipment)
        .where(eq(schema.equipment.id, parsed.id))
        .limit(1);

      const [updated] = await tx
        .update(schema.equipment)
        .set({
          name: parsed.name,
          category: parsed.category,
          photoUrl: parsed.photoUrl ?? beforeRows[0]?.photoUrl ?? null,
          serialNumber: parsed.serialNumber ?? null,
          purchasedAt: parsed.purchasedAt ?? null,
          purchaseCostFcfa: parsed.purchaseCostFcfa ?? null,
          dailyRateFcfa: parsed.dailyRateFcfa,
          depositFcfa: parsed.depositFcfa,
          isConsumable: parsed.isConsumable,
          quantity: parsed.quantity,
          minQuantity: parsed.minQuantity,
          status: parsed.status,
        })
        .where(eq(schema.equipment.id, parsed.id))
        .returning();

      await recordAudit(
        {
          actorId: opts.actor.id,
          action: 'equipment.update',
          entity: 'equipment',
          entityId: parsed.id,
          beforeData: beforeRows[0] ?? null,
          afterData: updated,
          ip: opts.ip,
        },
        tx
      );
      return updated!;
    }

    const [created] = await tx
      .insert(schema.equipment)
      .values({
        name: parsed.name,
        category: parsed.category,
        photoUrl: parsed.photoUrl ?? null,
        serialNumber: parsed.serialNumber ?? null,
        purchasedAt: parsed.purchasedAt ?? null,
        purchaseCostFcfa: parsed.purchaseCostFcfa ?? null,
        dailyRateFcfa: parsed.dailyRateFcfa,
        depositFcfa: parsed.depositFcfa,
        isConsumable: parsed.isConsumable,
        quantity: parsed.quantity,
        minQuantity: parsed.minQuantity,
        status: parsed.status,
      })
      .returning();

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'equipment.create',
        entity: 'equipment',
        entityId: created!.id,
        afterData: created,
        ip: opts.ip,
      },
      tx
    );
    return created!;
  });
}

export async function checkoutEquipment(opts: {
  actor: PermissionUser;
  input: z.input<typeof checkoutEquipmentSchema>;
  ip?: string | null;
}) {
  assertCan(opts.actor, 'checkout', 'equipment_rentals');
  const parsed = checkoutEquipmentSchema.parse(opts.input);
  const outAt = parsed.outAt ?? new Date();
  if (parsed.dueAt.getTime() <= outAt.getTime()) {
    throw new Error('La date de retour prévue doit être postérieure à la sortie.');
  }

  const isFinanceActor = canSeeFinancialAmounts(opts.actor);
  const depositFcfa = isFinanceActor ? parsed.collectDepositFcfa ?? 0 : 0;
  const rentalFeeFcfa = isFinanceActor ? parsed.rentalFeeFcfa ?? 0 : 0;

  if ((depositFcfa > 0 || rentalFeeFcfa > 0) && !isFinanceActor) {
    assertCan(opts.actor, 'create', 'finance');
  }

  const db = getDb();
  const created = await db.transaction(async (tx) => {
    const eqRows = await tx
      .select()
      .from(schema.equipment)
      .where(eq(schema.equipment.id, parsed.equipmentId))
      .limit(1);

    const item = eqRows[0];
    if (!item) {
      throw new Error('Matériel introuvable.');
    }
    if (item.status !== 'available') {
      throw new Error(
        `Ce matériel n'est pas disponible actuellement (état : ${EQUIPMENT_STATUS_LABELS[item.status]}).`
      );
    }

    await tx
      .update(schema.equipment)
      .set({ status: 'rented' })
      .where(eq(schema.equipment.id, item.id));

    const [rental] = await tx
      .insert(schema.equipmentRentals)
      .values({
        equipmentId: item.id,
        reservationId: parsed.reservationId ?? null,
        renterName: parsed.renterName,
        renterPhone: parsed.renterPhone ?? null,
        outAt,
        dueAt: parsed.dueAt,
        outCondition: parsed.outCondition,
        conditionNote: parsed.outCondition,
        rentalFeeFcfa,
        depositFcfa,
        depositSettled: depositFcfa === 0,
        createdBy: opts.actor.id,
      })
      .returning();

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'equipment.checkout',
        entity: 'equipment_rentals',
        entityId: rental!.id,
        beforeData: { equipmentStatus: item.status },
        afterData: rental,
        ip: opts.ip,
      },
      tx
    );

    if (isFinanceActor && rentalFeeFcfa > 0) {
      await recordTransactionInTx(tx, {
        actor: opts.actor,
        input: {
          direction: 'in',
          amountFcfa: rentalFeeFcfa,
          category: 'Location matériel',
          method: parsed.paymentMethod,
          reference: parsed.paymentReference ?? null,
          rentalId: rental!.id,
          proofPending: false,
          note: `Location matériel ${item.name} — ${parsed.renterName}`,
        },
        ip: opts.ip,
      });
    }

    if (isFinanceActor && depositFcfa > 0) {
      const depositRef =
        parsed.paymentReference && rentalFeeFcfa > 0
          ? `${parsed.paymentReference}-CAUTION`
          : parsed.paymentReference ?? null;

      await recordTransactionInTx(tx, {
        actor: opts.actor,
        input: {
          direction: 'in',
          amountFcfa: depositFcfa,
          category: 'Location matériel',
          method: parsed.paymentMethod,
          reference: depositRef,
          rentalId: rental!.id,
          proofPending: false,
          note: `Caution encaissée matériel ${item.name} — ${parsed.renterName}`,
        },
        ip: opts.ip,
      });
    }

    return rental!;
  });

  return sanitizeForRole(opts.actor, created);
}

export async function returnEquipment(opts: {
  actor: PermissionUser;
  input: z.input<typeof returnEquipmentSchema>;
  ip?: string | null;
}) {
  assertCan(opts.actor, 'return', 'equipment_rentals');
  const parsed = returnEquipmentSchema.parse(opts.input);
  const returnedAt = parsed.returnedAt ?? new Date();
  const isFinanceActor = canSeeFinancialAmounts(opts.actor);

  const db = getDb();
  const updated = await db.transaction(async (tx) => {
    const rentalRows = await tx
      .select()
      .from(schema.equipmentRentals)
      .where(eq(schema.equipmentRentals.id, parsed.rentalId))
      .limit(1);

    const rental = rentalRows[0];
    if (!rental) {
      throw new Error('Fiche de sortie introuvable.');
    }
    if (rental.returnedAt) {
      throw new Error('Ce matériel a déjà été marqué comme retourné.');
    }
    if (parsed.depositWithheldFcfa > rental.depositFcfa) {
      throw new Error(
        'Le montant retenu ne peut pas dépasser la caution encaissée.'
      );
    }

    // If a financial deposit needs refund/withholding settlement, require finance authority
    const hasFinancialDeposit = rental.depositFcfa > 0;
    if (hasFinancialDeposit && !isFinanceActor && parsed.depositWithheldFcfa > 0) {
      assertCan(opts.actor, 'create', 'finance');
    }

    const refundableFcfa = Math.max(
      0,
      rental.depositFcfa - parsed.depositWithheldFcfa
    );
    const willSettleNow =
      !hasFinancialDeposit ||
      (isFinanceActor && (parsed.refundDepositNow || refundableFcfa === 0));

    const [afterRental] = await tx
      .update(schema.equipmentRentals)
      .set({
        returnedAt,
        returnCondition: parsed.returnCondition,
        depositWithheldFcfa: parsed.depositWithheldFcfa,
        withheldReason: parsed.withheldReason ?? null,
        depositSettled: willSettleNow,
        conditionNote: `Sortie: ${rental.outCondition ?? '-'} | Retour: ${parsed.returnCondition}`,
      })
      .where(eq(schema.equipmentRentals.id, rental.id))
      .returning();

    await tx
      .update(schema.equipment)
      .set({ status: parsed.nextEquipmentStatus })
      .where(eq(schema.equipment.id, rental.equipmentId));

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'equipment.return',
        entity: 'equipment_rentals',
        entityId: rental.id,
        beforeData: rental,
        afterData: afterRental,
        ip: opts.ip,
      },
      tx
    );

    if (
      hasFinancialDeposit &&
      isFinanceActor &&
      parsed.refundDepositNow &&
      refundableFcfa > 0
    ) {
      await recordTransactionInTx(tx, {
        actor: opts.actor,
        input: {
          direction: 'out',
          amountFcfa: refundableFcfa,
          category: 'Location matériel',
          method: parsed.refundMethod,
          reference: parsed.refundReference ?? null,
          rentalId: rental.id,
          proofPending: false,
          note: `Restitution caution matériel (${rental.renterName})${
            parsed.depositWithheldFcfa > 0
              ? ` — Retenue: ${parsed.depositWithheldFcfa} FCFA (${parsed.withheldReason})`
              : ''
          }`,
        },
        ip: opts.ip,
      });
    }

    return afterRental!;
  });

  return sanitizeForRole(opts.actor, updated);
}

export async function submitMonthlyInventoryAudit(opts: {
  actor: PermissionUser;
  input: z.input<typeof monthlyInventoryAuditSchema>;
  ip?: string | null;
}) {
  assertCan(opts.actor, 'inventory_audit', 'equipment');
  const parsed = monthlyInventoryAuditSchema.parse(opts.input);
  const monthDate =
    parsed.month.length === 7 ? `${parsed.month}-01` : parsed.month;

  const db = getDb();
  return db.transaction(async (tx) => {
    const [audit] = await tx
      .insert(schema.inventoryAudits)
      .values({
        month: monthDate,
        auditedBy: opts.actor.id,
        notes: parsed.notes ?? null,
      })
      .returning();

    let discrepanciesCount = 0;

    for (const itemInput of parsed.items) {
      const currentRows = await tx
        .select()
        .from(schema.equipment)
        .where(eq(schema.equipment.id, itemInput.equipmentId))
        .limit(1);

      const current = currentRows[0];
      if (!current) continue;

      const hasDiscrepancy =
        current.status !== itemInput.observedStatus ||
        current.quantity !== itemInput.observedQuantity;

      if (hasDiscrepancy) {
        discrepanciesCount += 1;
      }

      await tx.insert(schema.inventoryAuditItems).values({
        auditId: audit!.id,
        equipmentId: current.id,
        expectedStatus: current.status,
        observedStatus: itemInput.observedStatus,
        expectedQuantity: current.quantity,
        observedQuantity: itemInput.observedQuantity,
        hasDiscrepancy,
        discrepancyNote: itemInput.discrepancyNote ?? null,
      });

      if (hasDiscrepancy) {
        await tx
          .update(schema.equipment)
          .set({
            status: itemInput.observedStatus,
            quantity: itemInput.observedQuantity,
          })
          .where(eq(schema.equipment.id, current.id));
      }
    }

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'equipment.monthly_inventory_audit',
        entity: 'inventory_audits',
        entityId: audit!.id,
        afterData: {
          month: monthDate,
          itemsChecked: parsed.items.length,
          discrepanciesCount,
        },
        ip: opts.ip,
      },
      tx
    );

    return { audit: audit!, discrepanciesCount };
  });
}

export async function listInventoryAudits(actor: PermissionUser) {
  assertCan(actor, 'read', 'equipment');
  const db = getDb();
  return db
    .select({
      id: schema.inventoryAudits.id,
      month: schema.inventoryAudits.month,
      notes: schema.inventoryAudits.notes,
      createdAt: schema.inventoryAudits.createdAt,
      auditedByName: schema.users.name,
    })
    .from(schema.inventoryAudits)
    .innerJoin(schema.users, eq(schema.inventoryAudits.auditedBy, schema.users.id))
    .orderBy(desc(schema.inventoryAudits.createdAt))
    .limit(24);
}
