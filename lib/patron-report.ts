import { and, desc, eq, gte, lt } from 'drizzle-orm';
import { getDb, schema } from './db';
import { assertCan, type PermissionUser } from './permissions';
import {
  getPeriodFinancialReport,
  type PeriodFinancialReport,
  type TransactionFilter,
} from './finance';
import {
  computeRoomOccupancy,
  listReservationsInWindow,
  type RoomOccupancyStat,
} from './reservations';
import { listDeliveredProjectsInWindow } from './projects';
import { getAppSettings } from './settings';
import type { ResolvedPeriod } from './format';

export interface PatronPeriodBundle {
  companyName: string;
  companyLocation: string;
  logoUrl: string | null;
  finance: PeriodFinancialReport;
  occupancy: RoomOccupancyStat[];
  completedSessions: Array<{
    id: string;
    roomName: string;
    clientName: string;
    startsAt: Date;
    endsAt: Date;
    durationHours: number;
    totalFcfa: number;
  }>;
  deliveredProjects: Array<{
    id: string;
    domain: string;
    title: string;
    ownerName: string | null;
    deliveredAt: Date | null;
  }>;
  rentalsInPeriod: Array<{
    id: string;
    equipmentName: string;
    renterName: string;
    outAt: Date;
    returnedAt: Date | null;
    rentalFeeFcfa: number;
    depositFcfa: number;
  }>;
}

export async function getPatronPeriodBundle(
  actor: PermissionUser,
  period: ResolvedPeriod,
  filter: TransactionFilter = {}
): Promise<PatronPeriodBundle> {
  assertCan(actor, 'read', 'patron_dashboard');
  const db = getDb();

  const [settings, finance, occupancy, doneReservations, deliveredProjects, rentals] =
    await Promise.all([
      getAppSettings(),
      getPeriodFinancialReport(actor, period, filter),
      computeRoomOccupancy(actor, period.from, period.to),
      listReservationsInWindow(actor, {
        from: period.from,
        to: period.to,
        statuses: ['done'],
      }),
      listDeliveredProjectsInWindow(actor, period.from, period.to),
      db
        .select({
          id: schema.equipmentRentals.id,
          equipmentName: schema.equipment.name,
          renterName: schema.equipmentRentals.renterName,
          outAt: schema.equipmentRentals.outAt,
          returnedAt: schema.equipmentRentals.returnedAt,
          rentalFeeFcfa: schema.equipmentRentals.rentalFeeFcfa,
          depositFcfa: schema.equipmentRentals.depositFcfa,
        })
        .from(schema.equipmentRentals)
        .innerJoin(
          schema.equipment,
          eq(schema.equipmentRentals.equipmentId, schema.equipment.id)
        )
        .where(
          and(
            gte(schema.equipmentRentals.outAt, period.from),
            lt(schema.equipmentRentals.outAt, period.to)
          )
        )
        .orderBy(desc(schema.equipmentRentals.outAt)),
    ]);

  const completedSessions = doneReservations.map((r) => ({
    id: r.id,
    roomName: r.roomName,
    clientName: r.clientName,
    startsAt: r.startsAt,
    endsAt: r.endsAt,
    durationHours:
      Math.round(
        ((r.endsAt.getTime() - r.startsAt.getTime()) / (1000 * 60 * 60)) * 10
      ) / 10,
    totalFcfa: r.totalFcfa ?? 0,
  }));

  return {
    companyName: settings.companyName,
    companyLocation: settings.companyLocation,
    logoUrl: settings.logoUrl,
    finance,
    occupancy,
    completedSessions,
    deliveredProjects,
    rentalsInPeriod: rentals,
  };
}
