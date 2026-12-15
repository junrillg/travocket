import { instantOf } from './tz';
import type { Booking } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

/** Local YYYY-MM-DD. Never use toISOString(): it is UTC and flips the day in JST. */
export const todayISO = (now: Date = new Date()): string =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

export const lastDay = (t: Booking): string => t.endDate ?? t.startDate;

// YYYY-MM-DD compares correctly as plain strings.
export const isPast = (t: Booking, today: string): boolean => lastDay(t) < today;

export const isValidToday = (t: Booking, today: string): boolean =>
  !t.status && t.startDate <= today && today <= lastDay(t);

/** Done with: marked used, cancelled or rebooked, or its last day is over. Such bookings list under Past. */
export const isDone = (t: Booking, today: string): boolean => !!t.status || isPast(t, today);

/**
 * Unmarked and its time is up: the last day is over, or it is the last day and the start time has gone by.
 * The list asks "Used it?" on these. A booking with a tz compares its true start instant with `nowMs`.
 */
export function needsCheck(t: Booking, today: string, now: string, nowMs: number = Date.now()): boolean {
  if (t.status) return false;
  if (isPast(t, today)) return true;
  if (lastDay(t) !== today || !t.time) return false;
  return t.tz ? instantOf(today, t.time, t.tz) <= nowMs : t.time <= now;
}

// Timed bookings first in time order, untimed after; createdAt keeps ties stable.
const byTime = (a: Booking, b: Booking): number =>
  a.time && b.time ? a.time.localeCompare(b.time) || a.createdAt - b.createdAt
  : a.time ? -1 : b.time ? 1 : a.createdAt - b.createdAt;

export function groupBookings(bookings: Booking[], today: string) {
  const upcoming: { date: string; bookings: Booking[] }[] = [];
  const past: Booking[] = [];
  for (const t of [...bookings].sort((a, b) => a.startDate.localeCompare(b.startDate) || byTime(a, b))) {
    if (isDone(t, today)) { past.push(t); continue; }
    const last = upcoming[upcoming.length - 1];
    if (last?.date === t.startDate) last.bookings.push(t);
    else upcoming.push({ date: t.startDate, bookings: [t] });
  }
  past.sort((a, b) => lastDay(b).localeCompare(lastDay(a)));
  return { upcoming, past };
}

const shortDay = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const longDay = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

// Built from local parts: new Date('YYYY-MM-DD') parses as UTC and can show the wrong day.
const localDate = (iso: string): Date => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** "Today", "Tomorrow", or e.g. "Fri, Dec 18". */
export function formatDay(date: string, today: string): string {
  if (date === today) return 'Today';
  const next = localDate(today);
  next.setDate(next.getDate() + 1);
  if (date === todayISO(next)) return 'Tomorrow';
  return longDay.format(localDate(date));
}

/** "Tue, Dec 15", for the date beside a "Today" or "Tomorrow" heading. */
export const formatDate = (iso: string): string => longDay.format(localDate(iso));

const monthYear = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });
/** "November 2026": the heading for a month of past bookings. */
export const formatMonth = (iso: string): string => monthYear.format(localDate(iso));

/** "Dec 8". */
export const formatShortDay = (iso: string): string => shortDay.format(localDate(iso));

/** "Dec 8 – Dec 12". */
export const formatRange = (start: string, end: string): string =>
  `${shortDay.format(localDate(start))} – ${shortDay.format(localDate(end))}`;

/** '14:00' -> '14:00 (2PM)', '09:30' -> '09:30 (9:30AM)'. */
export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const h12 = h % 12 || 12;
  return `${hhmm} (${h12}${m ? `:${pad(m)}` : ''}${h < 12 ? 'AM' : 'PM'})`;
}

/** Local HH:MM, comparable as a string with Booking.time. */
export const nowHHMM = (d: Date = new Date()): string => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/**
 * Earliest timed booking valid today that has not started before now (untimed are ignored).
 * A booking with a tz compares its true start instant with `nowMs`; others compare wall time with `now`.
 */
export function nextBookingId(bookings: Booking[], today: string, now: string, nowMs: number = Date.now()): string | undefined {
  // A multi-day booking's time is read on today's date, as before.
  const at = (t: Booking) => instantOf(today, t.time!, t.tz);
  return bookings
    .filter((t) => t.time && isValidToday(t, today) && (t.tz ? at(t) >= Math.floor(nowMs / 60_000) * 60_000 : t.time >= now))
    .sort((a, b) => (a.tz || b.tz ? at(a) - at(b) || a.createdAt - b.createdAt : byTime(a, b)))[0]?.id;
}
