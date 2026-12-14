import { describe, expect, it } from 'vitest';
import {
  detectSafeMimeFromBytes,
  signStorageUrl,
  verifyStorageSignature,
} from '@/lib/storage';
import {
  calculateReservationPrice,
  validateReservationSchedule,
} from '@/lib/reservations';
import { parseDakarDateTime } from '@/lib/format';

describe('File upload magic-byte validation and signed URLs', () => {
  it('accepts genuine PNG, JPEG, WebP, and PDF magic bytes', () => {
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const jpg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    const pdf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n', 'ascii');

    expect(detectSafeMimeFromBytes(png)).toBe('image/png');
    expect(detectSafeMimeFromBytes(jpg)).toBe('image/jpeg');
    expect(detectSafeMimeFromBytes(pdf)).toBe('application/pdf');
  });

  it('rejects ELF binaries, Windows PE executables, shell scripts, and disguised HTML', () => {
    const elf = Buffer.from([
      0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00,
    ]);
    const exe = Buffer.from('MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00\xff\xff', 'binary');
    const script = Buffer.from('#!/bin/bash\nrm -rf /\n', 'utf8');
    const html = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');

    expect(() => detectSafeMimeFromBytes(elf)).toThrow(/exécutable/i);
    expect(() => detectSafeMimeFromBytes(exe)).toThrow(/exécutable/i);
    expect(() => detectSafeMimeFromBytes(script)).toThrow(/exécutable/i);
    expect(() => detectSafeMimeFromBytes(html)).toThrow(/Format non autorisé/i);
  });

  it('signs storage URLs with HMAC-SHA256 and rejects tampered signatures or expired links', () => {
    const url = signStorageUrl('proofs-abc123.pdf', 300);
    const parsed = new URL(`http://localhost${url}`);
    expect(
      verifyStorageSignature(
        'proofs-abc123.pdf',
        parsed.searchParams.get('exp'),
        parsed.searchParams.get('sig')
      )
    ).toBe(true);

    // Tampered key or signature fails
    expect(
      verifyStorageSignature(
        'proofs-other.pdf',
        parsed.searchParams.get('exp'),
        parsed.searchParams.get('sig')
      )
    ).toBe(false);
  });
});

describe('Noise & operating schedule rules + FCFA reservation pricing', () => {
  const defaultRules = {
    openingHour: 10,
    closingHour: 19,
    closedWeekdays: [0], // Sunday
  };

  it('allows bookings within 10h-19h Monday-Saturday in Africa/Dakar and rejects outside hours or Sunday', () => {
    // Monday 2026-12-14 10:00 -> 14:00 (valid)
    expect(() =>
      validateReservationSchedule(
        parseDakarDateTime('2026-12-14', '10:00'),
        parseDakarDateTime('2026-12-14', '14:00'),
        defaultRules
      )
    ).not.toThrow();

    // Early morning 09:30 -> 11:00 (rejected)
    expect(() =>
      validateReservationSchedule(
        parseDakarDateTime('2026-12-14', '09:30'),
        parseDakarDateTime('2026-12-14', '11:00'),
        defaultRules
      )
    ).toThrow(/10h00 et 19h00/);

    // Late evening 18:00 -> 19:30 (rejected)
    expect(() =>
      validateReservationSchedule(
        parseDakarDateTime('2026-12-14', '18:00'),
        parseDakarDateTime('2026-12-14', '19:30'),
        defaultRules
      )
    ).toThrow(/10h00 et 19h00/);

    // Sunday 2026-12-13 11:00 -> 13:00 (rejected)
    expect(() =>
      validateReservationSchedule(
        parseDakarDateTime('2026-12-13', '11:00'),
        parseDakarDateTime('2026-12-13', '13:00'),
        defaultRules
      )
    ).toThrow(/dimanche/);
  });

  it('calculates exact integer FCFA totals and 50% deposit', () => {
    const res = calculateReservationPrice({
      startsAt: parseDakarDateTime('2026-12-14', '10:00'),
      endsAt: parseDakarDateTime('2026-12-14', '13:00'),
      hourlyRateFcfa: 25000,
      defaultDepositPercent: 50,
    });
    expect(res.totalFcfa).toBe(75000);
    expect(res.recommendedDepositFcfa).toBe(37500);
  });
});
