import { and, asc, eq, gte, inArray, lt } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from './db';
import {
  assertCan,
  canSeeFinancialAmounts,
  sanitizeForRole,
  type PermissionUser,
} from './permissions';
import { getAppSettings } from './settings';
import { assertIntegerFcfa, getDakarParts } from './format';
import { recordAudit } from './audit';
import { PAYMENT_METHODS, recordTransactionInTx, type PaymentMethod } from './finance';

export const RESERVATION_STATUSES = [
  'pending',
  'confirmed',
  'done',
  'cancelled',
] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  done: 'Réalisée',
  cancelled: 'Annulée',
};

const WEEKDAY_NAMES_FR = [
  'dimanche',
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
];

export const createReservationSchema = z.object({
  roomId: z.string().uuid('Salle invalide.'),
  packageId: z.string().uuid().nullable().optional(),
  clientName: z.string().trim().min(2, 'Nom du client requis.').max(140),
  clientPhone: z.string().trim().max(40).nullable().optional(),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  status: z.enum(['pending', 'confirmed']).optional().default('pending'),
  notes: z.string().trim().max(500).nullable().optional(),
  // Optional immediate deposit collection (admin only)
  collectDepositNow: z.boolean().optional().default(false),
  customDepositFcfa: z.number().int().min(0).optional(),
  depositMethod: z.enum(PAYMENT_METHODS).optional().default('cash'),
  depositReference: z.string().trim().max(120).nullable().optional(),
});

export const updateReservationStatusSchema = z.object({
  reservationId: z.string().uuid(),
  status: z.enum(RESERVATION_STATUSES),
  refundMethod: z.enum(PAYMENT_METHODS).optional().default('cash'),
  refundReference: z.string().trim().max(120).nullable().optional(),
  reason: z.string().trim().max(300).nullable().optional(),
});

export interface ScheduleRuleConfig {
  openingHour: number;
  closingHour: number;
  closedWeekdays: number[];
}

/**
 * Enforces the configurable noise & schedule policy in Africa/Dakar timezone
 * (by default 10h–19h, closed on Sunday [0]). Never hardcoded: uses app_settings.
 */
export function validateReservationSchedule(
  startsAt: Date,
  endsAt: Date,
  rules: ScheduleRuleConfig
): void {
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    throw new Error('Dates de début ou de fin invalides.');
  }
  if (endsAt.getTime() <= startsAt.getTime()) {
    throw new Error("L'heure de fin doit être postérieure à l'heure de début.");
  }

  const startParts = getDakarParts(startsAt);
  const endParts = getDakarParts(endsAt);

  if (startParts.isoDate !== endParts.isoDate) {
    throw new Error(
      'Une réservation doit commencer et se terminer le même jour (fuseau Africa/Dakar).'
    );
  }

  if (rules.closedWeekdays.includes(startParts.weekday)) {
    const dayLabel = WEEKDAY_NAMES_FR[startParts.weekday] ?? 'ce jour';
    throw new Error(
      `Règle d'horaires : aucune réservation n'est autorisée le ${dayLabel}.`
    );
  }

  const startMinutes = startParts.hour * 60 + startParts.minute;
  const endMinutes = endParts.hour * 60 + endParts.minute;
  const openMinutes = rules.openingHour * 60;
  const closeMinutes = rules.closingHour * 60;

  if (startMinutes < openMinutes || endMinutes > closeMinutes) {
    throw new Error(
      `Règle de bruit : les réservations sont autorisées uniquement entre ${rules.openingHour}h00 et ${rules.closingHour}h00 (heure de Dakar).`
    );
  }
}

export function calculateReservationPrice(opts: {
  startsAt: Date;
  endsAt: Date;
  hourlyRateFcfa: number;
  packagePriceFcfa?: number | null;
  defaultDepositPercent: number;
}): { totalFcfa: number; recommendedDepositFcfa: number; durationHours: number } {
  const durationMs = opts.endsAt.getTime() - opts.startsAt.getTime();
  const durationHours = durationMs / (1000 * 60 * 60);
  const totalFcfa =
    opts.packagePriceFcfa !== null && opts.packagePriceFcfa !== undefined
      ? opts.packagePriceFcfa
      : Math.round(durationHours * opts.hourlyRateFcfa);

  assertIntegerFcfa(totalFcfa, { allowZero: true });
  const recommendedDepositFcfa = Math.round(
    (totalFcfa * opts.defaultDepositPercent) / 100
  );
  return { totalFcfa, recommendedDepositFcfa, durationHours };
}

export function buildPgTstzRange(startsAt: Date, endsAt: Date): string {
  return `[${startsAt.toISOString()},${endsAt.toISOString()})`;
}

export async function createReservation(opts: {
  actor: PermissionUser;
  input: z.input<typeof createReservationSchema>;
  ip?: string | null;
}) {
  assertCan(opts.actor, 'create', 'reservations');
  const parsed = createReservationSchema.parse(opts.input);
  const settings = await getAppSettings();

  validateReservationSchedule(parsed.startsAt, parsed.endsAt, {
    openingHour: settings.openingHour,
    closingHour: settings.closingHour,
    closedWeekdays: settings.closedWeekdays,
  });

  const db = getDb();

  const created = await db.transaction(async (tx) => {
    const roomRows = await tx
      .select()
      .from(schema.rooms)
      .where(eq(schema.rooms.id, parsed.roomId))
      .limit(1);

    const room = roomRows[0];
    if (!room || !room.active) {
      throw new Error('Salle introuvable ou inactive.');
    }

    let pkgPrice: number | null = null;
    if (parsed.packageId) {
      const pkgRows = await tx
        .select()
        .from(schema.roomPackages)
        .where(eq(schema.roomPackages.id, parsed.packageId))
        .limit(1);
      const pkg = pkgRows[0];
      if (!pkg || !pkg.active) {
        throw new Error('Formule introuvable ou inactive.');
      }
      pkgPrice = pkg.priceFcfa;
    }

    // photo_video creates internal shooting reservations (0 FCFA external billing unless admin creates client booking)
    const isFinanceActor = canSeeFinancialAmounts(opts.actor);
    const pricing = calculateReservationPrice({
      startsAt: parsed.startsAt,
      endsAt: parsed.endsAt,
      hourlyRateFcfa: isFinanceActor ? room.hourlyRateFcfa : 0,
      packagePriceFcfa: isFinanceActor ? pkgPrice : 0,
      defaultDepositPercent: settings.defaultDepositPercent,
    });

    const depositFcfa = isFinanceActor
      ? parsed.customDepositFcfa ?? pricing.recommendedDepositFcfa
      : 0;

    let reservation;
    try {
      const [row] = await tx
        .insert(schema.reservations)
        .values({
          roomId: room.id,
          packageId: parsed.packageId ?? null,
          clientName: parsed.clientName,
          clientPhone: parsed.clientPhone ?? null,
          startsAt: parsed.startsAt,
          endsAt: parsed.endsAt,
          period: buildPgTstzRange(parsed.startsAt, parsed.endsAt),
          status:
            parsed.collectDepositNow && depositFcfa > 0
              ? 'confirmed'
              : parsed.status,
          totalFcfa: pricing.totalFcfa,
          depositFcfa,
          notes: parsed.notes ?? null,
          createdBy: opts.actor.id,
        })
        .returning();
      reservation = row!;
    } catch (err) {
      const code = (err as { code?: string })?.code;
      const msg = err instanceof Error ? err.message : String(err);
      if (code === '23P01' || msg.includes('reservations_no_overlap')) {
        throw new Error(
          'Conflit de réservation : cette salle est déjà réservée sur ce créneau horaire.'
        );
      }
      throw err;
    }

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'reservation.create',
        entity: 'reservations',
        entityId: reservation.id,
        afterData: reservation,
        ip: opts.ip,
      },
      tx
    );

    // Record deposit payment transaction when requested by admin
    if (isFinanceActor && parsed.collectDepositNow && depositFcfa > 0) {
      assertCan(opts.actor, 'create', 'finance');
      await recordTransactionInTx(tx, {
        actor: opts.actor,
        input: {
          direction: 'in',
          amountFcfa: depositFcfa,
          category: 'Location salle',
          method: parsed.depositMethod,
          reference: parsed.depositReference ?? null,
          reservationId: reservation.id,
          proofPending: false,
          note: `Acompte réservation ${room.name} — ${parsed.clientName}`,
        },
        ip: opts.ip,
      });
    }

    return reservation;
  });

  return sanitizeForRole(opts.actor, created);
}

/**
 * Updates reservation status. If cancelled after a deposit/payment was collected,
 * automatically writes a refund ('out') transaction linked to the reservation!
 */
export async function updateReservationStatus(opts: {
  actor: PermissionUser;
  input: z.input<typeof updateReservationStatusSchema>;
  ip?: string | null;
}) {
  const parsed = updateReservationStatusSchema.parse(opts.input);
  const actionNeeded = parsed.status === 'cancelled' ? 'cancel' : 'update';
  assertCan(opts.actor, actionNeeded, 'reservations');

  const db = getDb();

  const updated = await db.transaction(async (tx) => {
    const existingRows = await tx
      .select()
      .from(schema.reservations)
      .where(eq(schema.reservations.id, parsed.reservationId))
      .limit(1);

    const before = existingRows[0];
    if (!before) {
      throw new Error('Réservation introuvable.');
    }

    // Non-admin team member (photo_video) cannot cancel a reservation that already has financial transactions
    const linkedTxs = await tx
      .select()
      .from(schema.transactions)
      .where(eq(schema.transactions.reservationId, before.id));

    let netCollectedFcfa = 0;
    for (const t of linkedTxs) {
      if (t.direction === 'in') netCollectedFcfa += t.amountFcfa;
      else netCollectedFcfa -= t.amountFcfa;
    }

    if (parsed.status === 'cancelled' && netCollectedFcfa > 0) {
      // Only a user with finance write rights (admin) can cancel a paid reservation and emit the refund ledger entry
      assertCan(opts.actor, 'create', 'finance');
    }

    let afterRow;
    try {
      const [row] = await tx
        .update(schema.reservations)
        .set({ status: parsed.status })
        .where(eq(schema.reservations.id, before.id))
        .returning();
      afterRow = row!;
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === '23P01') {
        throw new Error(
          'Impossible de réactiver cette réservation : un autre créneau occupe désormais la salle.'
        );
      }
      throw err;
    }

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: `reservation.status_${parsed.status}`,
        entity: 'reservations',
        entityId: before.id,
        beforeData: { status: before.status },
        afterData: { status: afterRow.status, reason: parsed.reason ?? null },
        ip: opts.ip,
      },
      tx
    );

    if (
      before.status !== 'cancelled' &&
      parsed.status === 'cancelled' &&
      netCollectedFcfa > 0
    ) {
      await recordTransactionInTx(tx, {
        actor: opts.actor,
        input: {
          direction: 'out',
          amountFcfa: netCollectedFcfa,
          category: 'Location salle',
          method: parsed.refundMethod,
          reference: parsed.refundReference ?? null,
          reservationId: before.id,
          proofPending: false,
          note: `Remboursement acompte suite à annulation réservation (${before.clientName})${
            parsed.reason ? ` — ${parsed.reason}` : ''
          }`,
        },
        ip: opts.ip,
      });
    }

    return afterRow;
  });

  return sanitizeForRole(opts.actor, updated);
}

export async function listReservationsInWindow(
  actor: PermissionUser,
  opts: {
    from: Date;
    to: Date;
    roomId?: string;
    statuses?: ReservationStatus[];
  }
) {
  assertCan(actor, 'read', 'reservations');
  const db = getDb();

  const conditions = [
    lt(schema.reservations.startsAt, opts.to),
    gte(schema.reservations.endsAt, opts.from),
  ];
  if (opts.roomId) {
    conditions.push(eq(schema.reservations.roomId, opts.roomId));
  }
  if (opts.statuses && opts.statuses.length > 0) {
    conditions.push(inArray(schema.reservations.status, opts.statuses));
  }

  const rows = await db
    .select({
      id: schema.reservations.id,
      roomId: schema.reservations.roomId,
      roomName: schema.rooms.name,
      packageId: schema.reservations.packageId,
      clientName: schema.reservations.clientName,
      clientPhone: schema.reservations.clientPhone,
      startsAt: schema.reservations.startsAt,
      endsAt: schema.reservations.endsAt,
      status: schema.reservations.status,
      totalFcfa: schema.reservations.totalFcfa,
      depositFcfa: schema.reservations.depositFcfa,
      notes: schema.reservations.notes,
      createdAt: schema.reservations.createdAt,
    })
    .from(schema.reservations)
    .innerJoin(schema.rooms, eq(schema.reservations.roomId, schema.rooms.id))
    .where(and(...conditions))
    .orderBy(asc(schema.reservations.startsAt));

  return sanitizeForRole(actor, rows);
}

export interface RoomOccupancyStat {
  roomId: string;
  roomName: string;
  bookedHours: number;
  availableHours: number;
  occupancyPercent: number;
  completedSessionsCount: number;
}

/**
 * Calculates room occupancy rate over [from, to) based on active operating hours in app_settings.
 */
export async function computeRoomOccupancy(
  actor: PermissionUser,
  from: Date,
  to: Date
): Promise<RoomOccupancyStat[]> {
  assertCan(actor, 'read', 'reservations');
  const db = getDb();
  const settings = await getAppSettings();
  const dailyHours = Math.max(1, settings.closingHour - settings.openingHour);

  // Count open operating days in [from, to) in Africa/Dakar
  let openDays = 0;
  for (
    let cursor = from.getTime();
    cursor < to.getTime();
    cursor += 24 * 60 * 60 * 1000
  ) {
    const parts = getDakarParts(new Date(cursor));
    if (!settings.closedWeekdays.includes(parts.weekday)) {
      openDays += 1;
    }
  }
  const availableHoursPerRoom = Math.max(dailyHours, openDays * dailyHours);

  const allRooms = await db
    .select()
    .from(schema.rooms)
    .where(eq(schema.rooms.active, true))
    .orderBy(asc(schema.rooms.name));

  const bookings = await db
    .select()
    .from(schema.reservations)
    .where(
      and(
        lt(schema.reservations.startsAt, to),
        gte(schema.reservations.endsAt, from),
        inArray(schema.reservations.status, ['confirmed', 'done'])
      )
    );

  return allRooms.map((room) => {
    const roomBookings = bookings.filter((b) => b.roomId === room.id);
    let bookedMs = 0;
    let completedCount = 0;
    for (const b of roomBookings) {
      const start = Math.max(b.startsAt.getTime(), from.getTime());
      const end = Math.min(b.endsAt.getTime(), to.getTime());
      if (end > start) {
        bookedMs += end - start;
      }
      if (b.status === 'done') {
        completedCount += 1;
      }
    }
    const bookedHours = Math.round((bookedMs / (1000 * 60 * 60)) * 10) / 10;
    const occupancyPercent =
      openDays === 0
        ? 0
        : Math.min(
            100,
            Math.round((bookedHours / availableHoursPerRoom) * 1000) / 10
          );

    return {
      roomId: room.id,
      roomName: room.name,
      bookedHours,
      availableHours: openDays * dailyHours,
      occupancyPercent,
      completedSessionsCount: completedCount,
    };
  });
}
