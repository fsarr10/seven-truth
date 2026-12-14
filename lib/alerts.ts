import { and, eq, gt, isNull, lte } from 'drizzle-orm';
import { getDb, schema } from './db';
import { assertCan, type PermissionUser } from './permissions';
import { formatDakarDateTime, formatFcfa } from './format';

export interface OperationalAlert {
  id: string;
  severity: 'critical' | 'warning';
  category:
    | 'overdue_rental'
    | 'unsettled_deposit'
    | 'low_stock'
    | 'pending_proof'
    | 'pending_reservation';
  title: string;
  detail: string;
  href: string;
}

export async function getAdminOperationalAlerts(
  actor: PermissionUser
): Promise<OperationalAlert[]> {
  assertCan(actor, 'read', 'admin_dashboard');
  const db = getDb();
  const now = new Date();
  const alerts: OperationalAlert[] = [];

  // 1. Overdue equipment rentals (location en retard)
  const overdueRentals = await db
    .select({
      id: schema.equipmentRentals.id,
      renterName: schema.equipmentRentals.renterName,
      dueAt: schema.equipmentRentals.dueAt,
      equipmentName: schema.equipment.name,
    })
    .from(schema.equipmentRentals)
    .innerJoin(
      schema.equipment,
      eq(schema.equipmentRentals.equipmentId, schema.equipment.id)
    )
    .where(
      and(
        isNull(schema.equipmentRentals.returnedAt),
        lte(schema.equipmentRentals.dueAt, now)
      )
    );

  for (const r of overdueRentals) {
    alerts.push({
      id: `overdue-${r.id}`,
      severity: 'critical',
      category: 'overdue_rental',
      title: `Location en retard : ${r.equipmentName}`,
      detail: `Sorti par ${r.renterName} — retour attendu le ${formatDakarDateTime(r.dueAt)}`,
      href: '/equipment',
    });
  }

  // 2. Unreturned equipment deposits (caution de matériel non restituée)
  const unsettledDeposits = await db
    .select({
      id: schema.equipmentRentals.id,
      renterName: schema.equipmentRentals.renterName,
      depositFcfa: schema.equipmentRentals.depositFcfa,
      depositWithheldFcfa: schema.equipmentRentals.depositWithheldFcfa,
      equipmentName: schema.equipment.name,
      returnedAt: schema.equipmentRentals.returnedAt,
    })
    .from(schema.equipmentRentals)
    .innerJoin(
      schema.equipment,
      eq(schema.equipmentRentals.equipmentId, schema.equipment.id)
    )
    .where(
      and(
        gt(schema.equipmentRentals.depositFcfa, 0),
        eq(schema.equipmentRentals.depositSettled, false)
      )
    );

  for (const d of unsettledDeposits) {
    const remaining = d.depositFcfa - d.depositWithheldFcfa;
    if (remaining > 0) {
      alerts.push({
        id: `deposit-${d.id}`,
        severity: d.returnedAt ? 'critical' : 'warning',
        category: 'unsettled_deposit',
        title: `Caution non restituée : ${formatFcfa(remaining)}`,
        detail: `${d.equipmentName} (${d.renterName})${
          d.returnedAt ? ' — matériel déjà retourné' : ' — matériel en sortie'
        }`,
        href: '/equipment',
      });
    }
  }

  // 3. Low consumable stock (stock de consommables bas)
  const consumables = await db
    .select()
    .from(schema.equipment)
    .where(eq(schema.equipment.isConsumable, true));

  for (const c of consumables) {
    if (c.quantity <= c.minQuantity) {
      alerts.push({
        id: `stock-${c.id}`,
        severity: c.quantity === 0 ? 'critical' : 'warning',
        category: 'low_stock',
        title: `Stock consommable bas : ${c.name}`,
        detail: `Quantité restante : ${c.quantity} (seuil d'alerte : ${c.minQuantity})`,
        href: '/equipment',
      });
    }
  }

  // 4. Transactions awaiting proof (encaissement en attente de justificatif)
  const pendingProofs = await db
    .select({
      id: schema.transactions.id,
      amountFcfa: schema.transactions.amountFcfa,
      category: schema.transactions.category,
      occurredAt: schema.transactions.occurredAt,
    })
    .from(schema.transactions)
    .where(
      and(
        eq(schema.transactions.proofPending, true),
        isNull(schema.transactions.proofUrl)
      )
    );

  for (const tx of pendingProofs) {
    alerts.push({
      id: `proof-${tx.id}`,
      severity: 'warning',
      category: 'pending_proof',
      title: `Justificatif en attente : ${formatFcfa(tx.amountFcfa)}`,
      detail: `${tx.category} du ${formatDakarDateTime(tx.occurredAt)}`,
      href: '/finance',
    });
  }

  // 5. Pending reservations starting within 24h without confirmation
  const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const urgentPending = await db
    .select({
      id: schema.reservations.id,
      clientName: schema.reservations.clientName,
      startsAt: schema.reservations.startsAt,
      roomName: schema.rooms.name,
    })
    .from(schema.reservations)
    .innerJoin(schema.rooms, eq(schema.reservations.roomId, schema.rooms.id))
    .where(
      and(
        eq(schema.reservations.status, 'pending'),
        lte(schema.reservations.startsAt, next24h)
      )
    );

  for (const r of urgentPending) {
    alerts.push({
      id: `pending-res-${r.id}`,
      severity: 'warning',
      category: 'pending_reservation',
      title: `Réservation non confirmée : ${r.roomName}`,
      detail: `${r.clientName} — créneau prévu le ${formatDakarDateTime(r.startsAt)}`,
      href: '/reservations',
    });
  }

  return alerts;
}
