import { NextResponse } from 'next/server';
import {
  apiErrorResponse,
  getRequestIp,
  getSessionUser,
  verifyApiCsrf,
} from '@/lib/auth/session';
import { assertCan } from '@/lib/permissions';
import {
  createReservation,
  createReservationSchema,
  listReservationsInWindow,
} from '@/lib/reservations';
import { resolvePeriod, type PeriodPreset } from '@/lib/format';

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    assertCan(user, 'read', 'reservations');

    const { searchParams } = new URL(req.url);
    const preset = (searchParams.get('preset') as PeriodPreset | null) ?? 'month';
    const from = searchParams.get('from') ?? undefined;
    const to = searchParams.get('to') ?? undefined;
    const roomId = searchParams.get('roomId') ?? undefined;

    const period = resolvePeriod(preset, new Date(), from, to);
    const reservations = await listReservationsInWindow(user!, {
      from: period.from,
      to: period.to,
      roomId,
    });

    return NextResponse.json({ reservations });
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    verifyApiCsrf(req);
    const user = await getSessionUser();
    assertCan(user, 'create', 'reservations');

    const body = await req.json();
    const parsed = createReservationSchema.parse(body);
    const ip = await getRequestIp();

    const reservation = await createReservation({
      actor: user!,
      input: parsed,
      ip,
    });

    return NextResponse.json({ reservation }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
