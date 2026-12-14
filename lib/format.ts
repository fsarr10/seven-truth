export const APP_TIMEZONE = 'Africa/Dakar';

/**
 * Formats an integer amount in FCFA with narrow/regular non-breaking spaces replaced by standard spaces
 * for deterministic UI display and CSV/PDF rendering: e.g. 150000 -> "150 000 FCFA".
 */
export function formatFcfa(amount: number): string {
  if (!Number.isFinite(amount)) {
    throw new Error('Invalid FCFA amount: must be a finite integer');
  }
  const integer = Math.trunc(amount);
  const sign = integer < 0 ? '-' : '';
  const absStr = Math.abs(integer).toString();
  const grouped = absStr.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${sign}${grouped} FCFA`;
}

/**
 * Validates that a value is a non-negative or positive safe integer in FCFA (no decimals allowed).
 */
export function assertIntegerFcfa(amount: number, opts: { allowZero?: boolean } = {}): number {
  if (!Number.isInteger(amount) || !Number.isSafeInteger(amount)) {
    throw new Error('Les montants en FCFA doivent être des entiers sans décimales.');
  }
  const min = opts.allowZero ? 0 : 1;
  if (amount < min) {
    throw new Error(
      opts.allowZero
        ? 'Le montant en FCFA doit être supérieur ou égal à 0.'
        : 'Le montant en FCFA doit être strictement positif.'
    );
  }
  return amount;
}

const dakarDateFormatter = new Intl.DateTimeFormat('fr-FR', {
  timeZone: APP_TIMEZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const dakarDateLongFormatter = new Intl.DateTimeFormat('fr-FR', {
  timeZone: APP_TIMEZONE,
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const dakarDateTimeFormatter = new Intl.DateTimeFormat('fr-FR', {
  timeZone: APP_TIMEZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const dakarTimeFormatter = new Intl.DateTimeFormat('fr-FR', {
  timeZone: APP_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const dakarPartsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  weekday: 'short',
  hour12: false,
});

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export interface DakarDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
  weekday: number; // 0 (Sunday) - 6 (Saturday)
  isoDate: string; // YYYY-MM-DD
  monthFirstDay: string; // YYYY-MM-01
}

export function getDakarParts(input: Date | string): DakarDateParts {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid date provided to getDakarParts');
  }
  const parts = dakarPartsFormatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }
  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const hourRaw = Number(map.hour);
  const hour = hourRaw === 24 ? 0 : hourRaw;
  const minute = Number(map.minute);
  const second = Number(map.second);
  const weekday = WEEKDAY_MAP[map.weekday ?? 'Mon'] ?? date.getUTCDay();
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    weekday,
    isoDate: `${year}-${mm}-${dd}`,
    monthFirstDay: `${year}-${mm}-01`,
  };
}

/**
 * Africa/Dakar is permanently UTC+0 (no DST). Converts a Dakar local date + time (YYYY-MM-DD, HH:mm)
 * into an exact UTC Date instance.
 */
export function parseDakarDateTime(dateStr: string, timeStr = '00:00'): Date {
  const normalizedTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
  const parsed = new Date(`${dateStr}T${normalizedTime}Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Date ou heure invalide : ${dateStr} ${timeStr}`);
  }
  return parsed;
}

export function formatDakarDate(input: Date | string): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  return dakarDateFormatter.format(d);
}

export function formatDakarDateLong(input: Date | string): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  return dakarDateLongFormatter.format(d);
}

export function formatDakarDateTime(input: Date | string): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  return dakarDateTimeFormatter.format(d);
}

export function formatDakarTime(input: Date | string): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  return dakarTimeFormatter.format(d);
}

export function formatDakarInputDateTime(input: Date | string): string {
  const p = getDakarParts(input);
  const hh = String(p.hour).padStart(2, '0');
  const mi = String(p.minute).padStart(2, '0');
  return `${p.isoDate}T${hh}:${mi}`;
}

export type PeriodPreset = 'today' | '7d' | 'month' | 'quarter' | 'year' | 'custom';

export interface ResolvedPeriod {
  preset: PeriodPreset;
  label: string;
  from: Date;
  to: Date; // exclusive upper bound
  prevFrom: Date;
  prevTo: Date;
  fromIsoDate: string;
  toIsoDateInclusive: string;
}

export function resolvePeriod(
  preset: PeriodPreset = 'month',
  now: Date = new Date(),
  customFrom?: string,
  customTo?: string
): ResolvedPeriod {
  const p = getDakarParts(now);

  let from: Date;
  let to: Date;
  let prevFrom: Date;
  let prevTo: Date;
  let label: string;

  if (preset === 'today') {
    from = new Date(Date.UTC(p.year, p.month - 1, p.day, 0, 0, 0));
    to = new Date(Date.UTC(p.year, p.month - 1, p.day + 1, 0, 0, 0));
    prevFrom = new Date(Date.UTC(p.year, p.month - 1, p.day - 1, 0, 0, 0));
    prevTo = from;
    label = `Aujourd'hui (${formatDakarDate(from)})`;
  } else if (preset === '7d') {
    to = new Date(Date.UTC(p.year, p.month - 1, p.day + 1, 0, 0, 0));
    from = new Date(Date.UTC(p.year, p.month - 1, p.day - 6, 0, 0, 0));
    prevTo = from;
    prevFrom = new Date(Date.UTC(p.year, p.month - 1, p.day - 13, 0, 0, 0));
    label = '7 derniers jours';
  } else if (preset === 'quarter') {
    const qStartMonth = Math.floor((p.month - 1) / 3) * 3;
    from = new Date(Date.UTC(p.year, qStartMonth, 1, 0, 0, 0));
    to = new Date(Date.UTC(p.year, qStartMonth + 3, 1, 0, 0, 0));
    prevFrom = new Date(Date.UTC(p.year, qStartMonth - 3, 1, 0, 0, 0));
    prevTo = from;
    const quarterNumber = qStartMonth / 3 + 1;
    label = `T${quarterNumber} ${p.year}`;
  } else if (preset === 'year') {
    from = new Date(Date.UTC(p.year, 0, 1, 0, 0, 0));
    to = new Date(Date.UTC(p.year + 1, 0, 1, 0, 0, 0));
    prevFrom = new Date(Date.UTC(p.year - 1, 0, 1, 0, 0, 0));
    prevTo = from;
    label = `Année ${p.year}`;
  } else if (preset === 'custom' && customFrom && customTo) {
    from = parseDakarDateTime(customFrom, '00:00');
    const inclusiveEnd = parseDakarDateTime(customTo, '00:00');
    to = new Date(inclusiveEnd.getTime() + 24 * 60 * 60 * 1000);
    if (to <= from) {
      to = new Date(from.getTime() + 24 * 60 * 60 * 1000);
    }
    const spanMs = to.getTime() - from.getTime();
    prevTo = from;
    prevFrom = new Date(from.getTime() - spanMs);
    label = `Du ${formatDakarDate(from)} au ${formatDakarDate(new Date(to.getTime() - 1000))}`;
  } else {
    // Default: current month
    from = new Date(Date.UTC(p.year, p.month - 1, 1, 0, 0, 0));
    to = new Date(Date.UTC(p.year, p.month, 1, 0, 0, 0));
    prevFrom = new Date(Date.UTC(p.year, p.month - 2, 1, 0, 0, 0));
    prevTo = from;
    const monthLabel = new Intl.DateTimeFormat('fr-FR', {
      timeZone: APP_TIMEZONE,
      month: 'long',
      year: 'numeric',
    }).format(from);
    label = monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);
  }

  const fromIsoDate = getDakarParts(from).isoDate;
  const toIsoDateInclusive = getDakarParts(new Date(to.getTime() - 1000)).isoDate;

  return {
    preset: preset === 'custom' && (!customFrom || !customTo) ? 'month' : preset,
    label,
    from,
    to,
    prevFrom,
    prevTo,
    fromIsoDate,
    toIsoDateInclusive,
  };
}

export function computePercentChange(current: number, previous: number): number | null {
  if (previous === 0) {
    return current === 0 ? 0 : null;
  }
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}
