import { NextResponse } from 'next/server';
import { apiErrorResponse, getSessionUser } from '@/lib/auth/session';
import { assertCan } from '@/lib/permissions';
import { getPatronPeriodBundle } from '@/lib/patron-report';
import { renderPatronPeriodPdf } from '@/lib/exports/pdf';
import { resolvePeriod, type PeriodPreset } from '@/lib/format';

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    assertCan(user, 'export', 'exports');

    const { searchParams } = new URL(req.url);
    const preset = (searchParams.get('preset') as PeriodPreset | null) ?? 'month';
    const from = searchParams.get('from') ?? undefined;
    const to = searchParams.get('to') ?? undefined;

    const period = resolvePeriod(preset, new Date(), from, to);
    const bundle = await getPatronPeriodBundle(user!, period);
    const pdfBuffer = await renderPatronPeriodPdf(bundle);
    const filename = `seven-truth-rapport-${period.fromIsoDate}-${period.toIsoDateInclusive}.pdf`;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return apiErrorResponse(err);
  }
}
