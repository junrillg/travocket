import { isPast, isValidToday } from './dates';
import type { Booking, Trip } from './types';

const monthYear = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });

/** "December 2026 Trip". A YYYY-MM-DD string is read as a local date, not UTC. */
export function defaultTripName(date: string | Date): string {
  const [y, m, day] = typeof date === 'string' ? date.split('-').map(Number) : [];
  const d = typeof date === 'string' ? new Date(y, m - 1, day) : date;
  return `${monthYear.format(d)} Trip`;
}

export const tripBookings = (bookings: Booking[], tripId: string): Booking[] =>
  bookings.filter((b) => b.tripId === tripId);

// Untimed sorts after any HH:MM ('~' > digits).
const timeKey = (b: Booking) => b.time ?? '~';

/**
 * Trip to open by default: one with a booking valid today (earliest time today first),
 * else the one with the soonest upcoming booking, else the newest trip.
 * `now` is unused: the spec ranks by time of day, not by whether it has passed.
 */
export function pickCurrentTrip(trips: Trip[], bookings: Booking[], today: string, _now: string): string | undefined {
  const rank = (key: (b: Booking) => string, keep: (b: Booking) => boolean): string | undefined => {
    const best = new Map<string, string>();
    for (const b of bookings) {
      if (!b.tripId || !keep(b)) continue;
      const k = key(b);
      if (!best.has(b.tripId) || k < best.get(b.tripId)!) best.set(b.tripId, k);
    }
    return trips
      .filter((t) => best.has(t.id))
      // Plain < / >, not localeCompare: locale order puts '~' before digits.
      .sort((a, b) => (best.get(a.id)! < best.get(b.id)! ? -1 : best.get(a.id)! > best.get(b.id)! ? 1 : 0) || b.createdAt - a.createdAt)[0]?.id;
  };
  return rank(timeKey, (b) => isValidToday(b, today))
    ?? rank((b) => `${b.startDate} ${timeKey(b)}`, (b) => !isPast(b, today))
    ?? [...trips].sort((a, b) => b.createdAt - a.createdAt)[0]?.id;
}

/** Two operands in 2..9 for the delete-all confirmation. */
export function mathQuestion(rand: () => number = Math.random): { a: number; b: number; answer: number } {
  const a = 2 + Math.floor(rand() * 8);
  const b = 2 + Math.floor(rand() * 8);
  return { a, b, answer: a + b };
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** Delete-trip dialog copy (spec "Delete trip"). */
export const deleteTripMessage = (name: string, bookings: number, vouchers: number): string =>
  `This deletes '${name}' and its ${count(bookings, 'booking')}, including ${count(vouchers, 'voucher')}. This can't be undone.`;
