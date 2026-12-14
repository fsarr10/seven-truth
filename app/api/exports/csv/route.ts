import { NextResponse } from 'next/server';
import { apiErrorResponse, getSessionUser } from '@/lib/auth/session';
import { assertCan } from '@/lib/permissions';
import {
  getPeriodFinancialReport,
  MONEY_DIRECTIONS,
  PAYMENT_METHODS,
  type MoneyDirection,
  type PaymentMethod,
} from '@/lib/finance';
import { buildTransactionsCsv } from '@/lib/exports/csv';
import { resolvePeriod, type PeriodPreset } from '@/lib/format';

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    assertCan(user, 'export', 'exports');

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

    const csv = buildTransactionsCsv(report);
    const filename = `seven-truth-transactions-${period.fromIsoDate}-${period.toIsoDateInclusive}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
