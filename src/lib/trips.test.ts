import { describe, expect, it } from 'vitest';
import { defaultTripName, deleteTripMessage, mathQuestion, pickCurrentTrip, summarizeTrips, tripBookings } from './trips';
import type { Booking, Trip } from './types';

const bk = (tripId: string | undefined, startDate: string, o: Partial<Booking> = {}): Booking =>
  ({ id: `${tripId}-${startDate}-${o.time ?? ''}`, title: 't', provider: 'p', startDate, codes: [], createdAt: 1, tripId, ...o });
const A: Trip = { id: 'A', name: 'A', createdAt: 1 };
const B: Trip = { id: 'B', name: 'B', createdAt: 2 };
const C: Trip = { id: 'C', name: 'C', createdAt: 3 };
const pick = (bookings: Booking[], trips = [A, B, C]) => pickCurrentTrip(trips, bookings, '2026-12-11', '10:00');

describe('defaultTripName', () => {
  it('names by month and year', () => {
    expect(defaultTripName('2026-12-01')).toBe('December 2026 Trip');
    expect(defaultTripName(new Date(2027, 0, 15))).toBe('January 2027 Trip');
  });
});

describe('pickCurrentTrip', () => {
  it('valid today beats upcoming', () => {
    expect(pick([bk('A', '2026-12-11', { time: '09:00' }), bk('B', '2026-12-20')])).toBe('A');
  });
  it('two valid today: earlier time wins, untimed after timed', () => {
    expect(pick([bk('A', '2026-12-11', { time: '18:00' }), bk('B', '2026-12-11', { time: '08:00' })])).toBe('B');
    expect(pick([bk('B', '2026-12-11'), bk('A', '2026-12-11', { time: '23:00' })])).toBe('A');
  });
  it('untimed-only trips tie to the newest trip', () => {
    expect(pick([bk('A', '2026-12-11'), bk('B', '2026-12-11')])).toBe('B');
  });
  it('multi-day booking counts as valid today', () => {
    expect(pick([bk('A', '2026-12-09', { endDate: '2026-12-12' }), bk('B', '2026-12-15')])).toBe('A');
  });
  it('no booking today: soonest upcoming startDate wins', () => {
    expect(pick([bk('A', '2026-12-25'), bk('B', '2026-12-14'), bk('C', '2026-12-01')])).toBe('B');
  });
  it('upcoming tie: earlier time, then newest trip', () => {
    expect(pick([bk('A', '2026-12-14', { time: '10:00' }), bk('B', '2026-12-14', { time: '09:00' })])).toBe('B');
    expect(pick([bk('A', '2026-12-14'), bk('B', '2026-12-14')])).toBe('B');
  });
  it('all past or empty: newest trip', () => {
    expect(pick([bk('A', '2026-12-01')])).toBe('C');
    expect(pick([])).toBe('C');
  });
  it('ignores bookings with no or unknown tripId', () => {
    expect(pick([bk(undefined, '2026-12-11'), bk('Z', '2026-12-11'), bk('A', '2026-12-20')])).toBe('A');
  });
  it('no trips: undefined', () => {
    expect(pick([bk('A', '2026-12-11')], [])).toBeUndefined();
  });
});

describe('mathQuestion', () => {
  it('spans 2..9 per operand', () => {
    const q = mathQuestion(() => 0);
    expect([q.a, q.b, q.answer]).toEqual([2, 2, 4]);
    const r = mathQuestion(() => 0.999);
    expect([r.a, r.b, r.answer]).toEqual([9, 9, 18]);
  });
});

describe('tripBookings', () => {
  it('filters by tripId', () => {
    const x = bk('A', '2026-12-01'), y = bk('B', '2026-12-02');
    expect(tripBookings([x, y, bk(undefined, '2026-12-03')], 'A')).toEqual([x]);
  });
});

describe('deleteTripMessage', () => {
  it('states bookings and vouchers', () => {
    expect(deleteTripMessage('Japan', 7, 12)).toBe("This deletes 'Japan' and its 7 bookings, including 12 vouchers. This can't be undone.");
  });
  it('uses the singular for one', () => {
    expect(deleteTripMessage('Japan', 1, 1)).toBe("This deletes 'Japan' and its 1 booking, including 1 voucher. This can't be undone.");
  });
});

describe('summarizeTrips', () => {
  const trip = (id: string, createdAt = 0): Trip => ({ id, name: id, createdAt });
  const bk = (id: string, tripId: string, startDate: string, endDate?: string): Booking => ({
    id, title: id, provider: 'Test', startDate, endDate, codes: [], createdAt: 0, tripId,
  });
  it('labels and orders trips: now, upcoming, empty, past', () => {
    const rows = summarizeTrips(
      [trip('old'), trip('soon'), trip('blank', 5), trip('here'), trip('later')],
      [
        bk('a', 'old', '2026-11-01', '2026-11-03'),
        bk('b', 'here', '2026-12-08'),
        bk('c', 'here', '2026-12-09', '2026-12-12'),
        bk('d', 'soon', '2026-12-20'),
        bk('e', 'later', '2027-01-05'),
      ],
      '2026-12-10',
    );
    expect(rows.map((r) => [r.trip.id, r.state])).toEqual([
      ['here', 'now'], ['soon', 'upcoming'], ['later', 'upcoming'], ['blank', 'empty'], ['old', 'past'],
    ]);
    expect(rows[0]).toMatchObject({ count: 2, start: '2026-12-08', end: '2026-12-12' });
  });
});
