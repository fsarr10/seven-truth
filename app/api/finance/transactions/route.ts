import { NextResponse } from 'next/server';
import {
  apiErrorResponse,
  getRequestIp,
  getSessionUser,
  verifyApiCsrf,
} from '@/lib/auth/session';
import { assertCan } from '@/lib/permissions';
import {
  getPeriodFinancialReport,
  MONEY_DIRECTIONS,
  PAYMENT_METHODS,
  recordTransaction,
  recordTransactionSchema,
  type MoneyDirection,
  type PaymentMethod,
} from '@/lib/finance';
import { resolvePeriod, type PeriodPreset } from '@/lib/format';

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    assertCan(user, 'read', 'finance');

    const { searchParams } = new URL(req.url);
    const preset = (searchParams.get('preset') as PeriodPreset | null) ?? 'month';
    const from = searchParams.get('from') ?? undefined;
    const to = searchParams.get('to') ?? undefined;
    const directionParam = searchParams.get('direction');
    const methodParam = searchParams.get('method');
    const category = searchParams.get('category') || undefined;
    const search = searchParams.get('search') || undefined;

    const direction = MONEY_DIRECTIONS.includes(directionParam as MoneyDirection)
      ? (directionParam as MoneyDirection)
      : undefined;
    const method = PAYMENT_METHODS.includes(methodParam as PaymentMethod)
      ? (methodParam as PaymentMethod)
      : undefined;

    const period = resolvePeriod(preset, new Date(), from, to);
    const report = await getPeriodFinancialReport(user!, period, {
      direction,
      method,
      category,
      search,
    });

    return NextResponse.json(report);
  } catch (err) {
    return apiErrorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    verifyApiCsrf(req);
    const user = await getSessionUser();
    assertCan(user, 'create', 'finance');

    const body = await req.json();
    const parsed = recordTransactionSchema.parse(body);
    const ip = await getRequestIp();

    const created = await recordTransaction({
      actor: user!,
      input: parsed,
      ip,
    });

    return NextResponse.json({ transaction: created }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
