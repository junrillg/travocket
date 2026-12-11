import { describe, expect, it } from 'vitest';
import { buildIcs, DEFAULT_REMINDERS, fold, loadReminders, saveReminders, upcoming } from './reminders';
import type { Booking } from './types';

const fake = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

const booking = (over: Partial<Booking> = {}): Booking => ({
  id: 't1', title: 'Sample Tower', provider: 'Example Tours', startDate: '2026-12-18',
  codes: [], createdAt: 1, ...over,
});

const NOW = new Date(Date.UTC(2026, 11, 10, 3, 4, 5));
const unfold = (ics: string) => ics.replace(/\r\n /g, '');
const lines = (ics: string) => unfold(ics).split('\r\n');

describe('reminder settings', () => {
  it('defaults to 20:00 the day before and 2 h before', () => {
    expect(loadReminders(fake())).toEqual({ dayBefore: '20:00', beforeMin: 120 });
  });
  it('falls back on corrupt, invalid or unreadable storage', () => {
    for (const v of ['not json', '[]', '5', '{"dayBefore":"19:00","beforeMin":45}']) {
      const s = fake(); s.setItem('travocket-reminders', v);
      expect(loadReminders(s)).toEqual(DEFAULT_REMINDERS);
    }
    expect(loadReminders({ getItem: () => { throw new Error('denied'); } })).toEqual(DEFAULT_REMINDERS);
  });
  it('round-trips, including Off', () => {
    const s = fake();
    saveReminders({ dayBefore: null, beforeMin: 30 }, s);
    expect(loadReminders(s)).toEqual({ dayBefore: null, beforeMin: 30 });
  });
});

describe('upcoming', () => {
  it('drops past bookings, keeps ones still running', () => {
    const list = [booking({ id: 'a', startDate: '2026-12-01' }), booking({ id: 'b', startDate: '2026-12-08', endDate: '2026-12-12' }), booking({ id: 'c' })];
    expect(upcoming(list, '2026-12-10').map((t) => t.id)).toEqual(['b', 'c']);
  });
});

describe('buildIcs', () => {
  it('writes a timed event as floating local time with both alarms', () => {
    const l = lines(buildIcs([booking({ time: '14:00', ref: 'AB12', link: 'https://example.com/b' })], DEFAULT_REMINDERS, NOW));
    expect(l).toContain('PRODID:-//Travocket//EN');
    expect(l).toContain('UID:t1@travocket');
    expect(l).toContain('DTSTAMP:20261210T030405Z');
    expect(l).toContain('DTSTART:20261218T140000');
    expect(l).toContain('DTEND:20261218T150000');
    expect(l).toContain('DESCRIPTION:Example Tours\\nBooking no. AB12');
    expect(l).toContain('URL:https://example.com/b');
    expect(l.filter((x) => x === 'BEGIN:VALARM')).toHaveLength(2);
    expect(l.filter((x) => x.startsWith('TRIGGER:'))).toEqual(['TRIGGER:-PT18H', 'TRIGGER:-PT2H']);
  });
  it('writes a zoned booking in UTC with alarms from its own wall time', () => {
    const l = lines(buildIcs([booking({ time: '14:00', tz: 'Asia/Manila' })], DEFAULT_REMINDERS, NOW));
    expect(l).toContain('DTSTART:20261218T060000Z');
    expect(l).toContain('DTEND:20261218T070000Z');
    // 20:00 the evening before in Manila: 18 h before 14:00.
    expect(l.filter((x) => x.startsWith('TRIGGER:'))).toEqual(['TRIGGER:-PT18H', 'TRIGGER:-PT2H']);
  });
  it('rolls a late timed event into the next day', () => {
    expect(lines(buildIcs([booking({ time: '23:30' })], DEFAULT_REMINDERS, NOW))).toContain('DTEND:20261219T003000');
  });
  it('writes an untimed booking as all-day with only the day-before alarm', () => {
    const l = lines(buildIcs([booking({ endDate: '2026-12-20', link: 'javascript:alert(1)' })], DEFAULT_REMINDERS, NOW));
    expect(l).toContain('DTSTART;VALUE=DATE:20261218');
    expect(l).toContain('DTEND;VALUE=DATE:20261221');
    expect(l.filter((x) => x.startsWith('TRIGGER:'))).toEqual(['TRIGGER:-PT4H']);
    expect(l.some((x) => x.startsWith('URL:'))).toBe(false);
  });
  it('ends a one-day all-day event the next day, across a month end', () => {
    expect(lines(buildIcs([booking({ startDate: '2026-12-31' })], DEFAULT_REMINDERS, NOW))).toContain('DTEND;VALUE=DATE:20270101');
  });
  it('has no VALARM when both alarms are off', () => {
    const ics = buildIcs([booking({ time: '09:00' }), booking({ id: 't2' })], { dayBefore: null, beforeMin: null }, NOW);
    expect(ics).not.toContain('VALARM');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });
  it('escapes commas, semicolons, backslashes and newlines', () => {
    const l = lines(buildIcs([booking({ title: 'A, B; C\\D\nE' })], DEFAULT_REMINDERS, NOW));
    expect(l).toContain('SUMMARY:A\\, B\\; C\\\\D\\nE');
  });
  it('folds long lines at 75 octets without splitting characters', () => {
    const title = 'あ'.repeat(60);
    const ics = buildIcs([booking({ title })], DEFAULT_REMINDERS, NOW);
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(lines(ics)).toContain(`SUMMARY:${title}`);
    expect(fold('x'.repeat(80))).toBe(`${'x'.repeat(75)}\r\n ${'x'.repeat(5)}`);
  });
  it('ends every line with CRLF', () => {
    const ics = buildIcs([booking({ time: '14:00' })], DEFAULT_REMINDERS, NOW);
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });
});
