import { describe, expect, it } from 'vitest';
import { formatBookingTime, instantOf, offsetAt, zoneLabel } from './tz';

const b = (startDate: string, time: string, tz?: string) => ({ startDate, time, tz });

describe('instantOf', () => {
  it('reads a wall time in the given zone', () => {
    expect(instantOf('2026-12-18', '14:00', 'Asia/Tokyo')).toBe(Date.UTC(2026, 11, 18, 5, 0));
    expect(instantOf('2026-12-18', '14:00', 'Asia/Manila')).toBe(Date.UTC(2026, 11, 18, 6, 0));
  });
  it('handles DST in Europe/London', () => {
    expect(instantOf('2026-07-01', '09:00', 'Europe/London')).toBe(Date.UTC(2026, 6, 1, 8, 0));
    expect(instantOf('2026-01-15', '09:00', 'Europe/London')).toBe(Date.UTC(2026, 0, 15, 9, 0));
    expect(offsetAt('Europe/London', Date.UTC(2026, 6, 1))).toBe(60);
    expect(offsetAt('Europe/London', Date.UTC(2026, 0, 15))).toBe(0);
  });
});

describe('formatBookingTime', () => {
  it('shows a Tokyo 14:00 booking from Manila with both times, 13:00 second', () => {
    expect(formatBookingTime(b('2026-12-18', '14:00', 'Asia/Tokyo'), 'Asia/Manila', 'en-US'))
      .toBe('14:00 (2PM) GMT+9 · 13:00 (1PM) GMT+8');
  });
  it('shows one time in the same zone or the same offset', () => {
    expect(formatBookingTime(b('2026-12-18', '14:00', 'Asia/Tokyo'), 'Asia/Tokyo', 'en-US')).toBe('14:00 (2PM)');
    expect(formatBookingTime(b('2026-12-18', '14:00', 'Asia/Tokyo'), 'Asia/Seoul', 'en-US')).toBe('14:00 (2PM)');
  });
  it('shows one time without a tz', () => {
    expect(formatBookingTime(b('2026-12-18', '14:00'), 'Asia/Manila', 'en-US')).toBe('14:00 (2PM)');
  });
  it('prefixes the weekday when the phone-zone time is on another day', () => {
    // Fri 2026-12-18 00:30 in Tokyo is Thu 23:30 in Manila.
    expect(formatBookingTime(b('2026-12-18', '00:30', 'Asia/Tokyo'), 'Asia/Manila', 'en-US'))
      .toBe('00:30 (12:30AM) GMT+9 · Thu 23:30 (11:30PM) GMT+8');
  });
  it('is right in summer and winter for Europe/London', () => {
    expect(formatBookingTime(b('2026-07-01', '09:00', 'Europe/London'), 'Asia/Tokyo', 'en-GB'))
      .toBe('09:00 (9AM) BST · 17:00 (5PM) GMT+9');
    expect(formatBookingTime(b('2026-01-15', '09:00', 'Europe/London'), 'Asia/Tokyo', 'en-GB'))
      .toBe('09:00 (9AM) GMT · 18:00 (6PM) GMT+9');
  });
});

describe('zoneLabel', () => {
  it('uses the city and short zone name', () => {
    expect(zoneLabel('America/Los_Angeles', Date.UTC(2026, 0, 15), 'en-US')).toBe('Los Angeles (PST)');
  });
});
