import { describe, expect, it } from 'vitest';
import { formatDay, formatRange, formatTime, groupBookings, isDone, isPast, isValidToday, lastDay, needsCheck, nextBookingId, nowHHMM, todayISO } from './dates';
import type { Booking } from './types';

const t = (id: string, startDate: string, o: Partial<Booking> = {}): Booking => ({
  id, title: id, provider: 'Test', startDate, codes: [], createdAt: 0, ...o,
});

describe('todayISO', () => {
  it('uses local date, not UTC', () => {
    expect(todayISO(new Date(2026, 11, 10, 0, 30))).toBe('2026-12-10');
  });
});

describe('lastDay', () => {
  it('falls back to startDate', () => {
    expect(lastDay(t('a', '2026-12-09'))).toBe('2026-12-09');
    expect(lastDay(t('a', '2026-12-08', { endDate: '2026-12-10' }))).toBe('2026-12-10');
  });
});

describe('isPast / isValidToday', () => {
  it('single day before today is past', () => {
    expect(isPast(t('a', '2026-12-09'), '2026-12-10')).toBe(true);
  });
  it('range ending today is not past and is valid today', () => {
    const r = t('a', '2026-12-08', { endDate: '2026-12-10' });
    expect(isPast(r, '2026-12-10')).toBe(false);
    expect(isValidToday(r, '2026-12-10')).toBe(true);
  });
  it('future start is not valid today', () => {
    expect(isValidToday(t('a', '2026-12-11'), '2026-12-10')).toBe(false);
  });
});

describe('groupBookings', () => {
  const today = '2026-12-10';
  const g = groupBookings([
    t('later-untimed', '2026-12-12'),
    t('today-untimed', '2026-12-10'),
    t('today-late', '2026-12-10', { time: '18:00' }),
    t('today-early', '2026-12-10', { time: '09:30' }),
    t('ranged', '2026-12-09', { endDate: '2026-12-11' }),
    t('old1', '2026-12-01'),
    t('old2', '2026-12-05', { endDate: '2026-12-08' }),
  ], today);

  it('groups upcoming by startDate ascending, ranged-from-yesterday included', () => {
    expect(g.upcoming.map((d) => d.date)).toEqual(['2026-12-09', '2026-12-10', '2026-12-12']);
    expect(g.upcoming[0].bookings.map((x) => x.id)).toEqual(['ranged']);
  });
  it('orders timed before untimed within a day', () => {
    expect(g.upcoming[1].bookings.map((x) => x.id)).toEqual(['today-early', 'today-late', 'today-untimed']);
  });
  it('sorts past by lastDay, newest first', () => {
    expect(g.past.map((x) => x.id)).toEqual(['old2', 'old1']);
  });
});

describe('formatDay', () => {
  it('labels today and tomorrow', () => {
    expect(formatDay('2026-12-10', '2026-12-10')).toBe('Today');
    expect(formatDay('2026-12-11', '2026-12-10')).toBe('Tomorrow');
    expect(formatDay('2026-01-01', '2025-12-31')).toBe('Tomorrow');
  });
  it('formats other days from local parts', () => {
    const s = formatDay('2026-12-15', '2026-12-10');
    expect(s).toMatch(/Dec/);
    expect(s).toMatch(/15/);
  });
  it('does not shift the day (no UTC parsing)', () => {
    expect(formatDay('2026-12-01', '2026-12-10')).toMatch(/\b1\b/);
  });
});

describe('formatRange', () => {
  it('joins short dates with an en dash', () => {
    const s = formatRange('2026-12-08', '2026-12-12');
    expect(s).toMatch(/Dec.*8.*–.*Dec.*12/);
  });
});

describe('nowHHMM', () => {
  it('is local, zero-padded', () => {
    expect(nowHHMM(new Date(2026, 11, 10, 9, 5))).toBe('09:05');
  });
});

describe('nextBookingId', () => {
  const day = '2026-12-10';
  const a = t('a', day, { time: '10:00' });
  const b = t('b', day, { time: '14:30' });
  it('picks the earliest booking at or after now', () => {
    expect(nextBookingId([a, b], day, '12:00')).toBe('b');
    expect(nextBookingId([b, a], day, '09:00')).toBe('a');
  });
  it('is undefined once all have passed', () => {
    expect(nextBookingId([a, b], day, '15:00')).toBeUndefined();
  });
  it('includes a multi-day booking that started yesterday', () => {
    const m = t('m', '2026-12-09', { endDate: '2026-12-11', time: '13:00' });
    expect(nextBookingId([a, m], day, '12:00')).toBe('m');
  });
  it('ignores untimed and not-valid-today bookings', () => {
    expect(nextBookingId([t('n', day)], day, '00:00')).toBeUndefined();
    expect(nextBookingId([t('f', '2026-12-11', { time: '18:00' })], day, '00:00')).toBeUndefined();
  });
  it('equal time counts; createdAt breaks ties', () => {
    expect(nextBookingId([b], day, '14:30')).toBe('b');
    const x = t('x', day, { time: '14:30', createdAt: 2 });
    const y = t('y', day, { time: '14:30', createdAt: 1 });
    expect(nextBookingId([x, y], day, '12:00')).toBe('y');
  });
  it('compares a zoned booking by its true start instant', () => {
    // London 10:00 = 19:00 in Tokyo (vitest TZ); local 18:00 comes first despite its later wall time.
    const l = t('l', day, { time: '10:00', tz: 'Europe/London' });
    const a6 = t('a6', day, { time: '18:00' });
    expect(nextBookingId([l, a6], day, '12:00', Date.UTC(2026, 11, 10, 3))).toBe('a6');
    expect(nextBookingId([l], day, '12:00', Date.UTC(2026, 11, 10, 9, 59))).toBe('l');
    expect(nextBookingId([l], day, '12:00', Date.UTC(2026, 11, 10, 10, 1))).toBeUndefined();
  });
});

describe('formatTime', () => {
  it('adds the 12-hour time after the 24-hour time', () => {
    expect(formatTime('14:00')).toBe('14:00 (2PM)');
    expect(formatTime('09:30')).toBe('09:30 (9:30AM)');
    expect(formatTime('00:05')).toBe('00:05 (12:05AM)');
    expect(formatTime('12:00')).toBe('12:00 (12PM)');
  });
});

describe('booking status', () => {
  const day = '2026-12-10';
  it('a marked booking is done, not valid today, and never next', () => {
    const used = t('u', day, { time: '18:00', status: 'used' });
    expect(isDone(used, day)).toBe(true);
    expect(isValidToday(used, day)).toBe(false);
    expect(nextBookingId([used], day, '09:00')).toBeUndefined();
  });
  it('groupBookings puts a marked future booking under past', () => {
    const g = groupBookings([t('c', '2026-12-20', { status: 'cancelled' }), t('f', '2026-12-20')], day);
    expect(g.upcoming.flatMap((x) => x.bookings.map((b) => b.id))).toEqual(['f']);
    expect(g.past.map((b) => b.id)).toEqual(['c']);
  });
});

describe('needsCheck', () => {
  const day = '2026-12-10';
  it('asks once the last day is over, unless marked', () => {
    expect(needsCheck(t('p', '2026-12-09'), day, '00:00')).toBe(true);
    expect(needsCheck(t('p', '2026-12-09', { status: 'used' }), day, '00:00')).toBe(false);
  });
  it('asks on the last day once the start time has passed', () => {
    const b = t('b', day, { time: '14:00' });
    expect(needsCheck(b, day, '13:59')).toBe(false);
    expect(needsCheck(b, day, '14:00')).toBe(true);
  });
  it('does not ask for an untimed booking today or a pass with days left', () => {
    expect(needsCheck(t('n', day), day, '23:59')).toBe(false);
    expect(needsCheck(t('m', day, { endDate: '2026-12-11', time: '09:00' }), day, '12:00')).toBe(false);
  });
  it('compares a time-zoned booking by its real instant', () => {
    const tokyo = t('z', day, { time: '10:00', tz: 'Asia/Tokyo' }); // 01:00 UTC
    expect(needsCheck(tokyo, day, '00:00', Date.UTC(2026, 11, 10, 0, 59))).toBe(false);
    expect(needsCheck(tokyo, day, '00:00', Date.UTC(2026, 11, 10, 1, 0))).toBe(true);
  });
});
