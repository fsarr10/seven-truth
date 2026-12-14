import { describe, expect, it } from 'vitest';
import {
  assertIntegerFcfa,
  formatDakarDateTime,
  formatFcfa,
  getDakarParts,
  parseDakarDateTime,
  resolvePeriod,
} from '@/lib/format';

describe('FCFA integer formatting and Africa/Dakar timezone helpers', () => {
  it('formats integer FCFA amounts with space thousands separator and no decimals', () => {
    expect(formatFcfa(0)).toBe('0 FCFA');
    expect(formatFcfa(500)).toBe('500 FCFA');
    expect(formatFcfa(150000)).toBe('150 000 FCFA');
    expect(formatFcfa(1250000)).toBe('1 250 000 FCFA');
    expect(formatFcfa(-45000)).toBe('-45 000 FCFA');
  });

  it('rejects non-integer or out-of-range FCFA values', () => {
    expect(() => assertIntegerFcfa(150.5)).toThrow();
    expect(() => assertIntegerFcfa(0)).toThrow();
    expect(assertIntegerFcfa(0, { allowZero: true })).toBe(0);
    expect(assertIntegerFcfa(25000)).toBe(25000);
  });

  it('parses and formats timestamps strictly in Africa/Dakar (UTC+0)', () => {
    const dt = parseDakarDateTime('2026-12-14', '14:30');
    expect(dt.toISOString()).toBe('2026-12-14T14:30:00.000Z');
    const parts = getDakarParts(dt);
    expect(parts.year).toBe(2026);
    expect(parts.month).toBe(12);
    expect(parts.day).toBe(14);
    expect(parts.hour).toBe(14);
    expect(parts.minute).toBe(30);
    expect(parts.weekday).toBe(1); // Monday
    expect(formatDakarDateTime(dt)).toContain('14/12/2026');
    expect(formatDakarDateTime(dt)).toContain('14:30');
  });

  it('resolves period presets and exact comparison windows in Africa/Dakar', () => {
    const ref = new Date('2026-12-14T10:00:00Z');
    const month = resolvePeriod('month', ref);
    expect(month.from.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(month.to.toISOString()).toBe('2027-01-01T00:00:00.000Z');
    expect(month.prevFrom.toISOString()).toBe('2026-11-01T00:00:00.000Z');
    expect(month.prevTo.toISOString()).toBe('2026-12-01T00:00:00.000Z');

    const custom = resolvePeriod('custom', ref, '2026-12-01', '2026-12-10');
    expect(custom.from.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(custom.to.toISOString()).toBe('2026-12-11T00:00:00.000Z');
  });
});
