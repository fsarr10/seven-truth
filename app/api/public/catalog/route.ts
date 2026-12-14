import { NextResponse } from 'next/server';
import { and, asc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';

export const dynamic = 'force-dynamic';

/**
 * Read-only public catalog endpoint prepared for the future external showcase website (site vitrine Seven Truth).
 * Exposes ONLY active public rooms and public packages — zero internal users, bookings, or ledger figures.
 */
export async function GET() {
  const db = getDb();

  const [publicRooms, publicPackages] = await Promise.all([
    db
      .select({
        id: schema.rooms.id,
        slug: schema.rooms.slug,
        name: schema.rooms.name,
        description: schema.rooms.description,
        hourlyRateFcfa: schema.rooms.hourlyRateFcfa,
      })
      .from(schema.rooms)
      .where(
        and(eq(schema.rooms.active, true), eq(schema.rooms.publicVisible, true))
      )
      .orderBy(asc(schema.rooms.name)),
    db
      .select({
        id: schema.roomPackages.id,
        roomId: schema.roomPackages.roomId,
        name: schema.roomPackages.name,
        description: schema.roomPackages.description,
        durationMinutes: schema.roomPackages.durationMinutes,
        priceFcfa: schema.roomPackages.priceFcfa,
      })
      .from(schema.roomPackages)
      .where(
        and(
          eq(schema.roomPackages.active, true),
          eq(schema.roomPackages.publicVisible, true)
        )
      )
      .orderBy(asc(schema.roomPackages.priceFcfa)),
  ]);

  return NextResponse.json({
    rooms: publicRooms,
    packages: publicPackages,
  });
}
