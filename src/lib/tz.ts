import { formatTime } from './dates';
import type { Booking } from './types';

/** Common travel zones for the form (design: builder call). */
export const TRAVEL_ZONES = [
  'Asia/Tokyo', 'Asia/Seoul', 'Asia/Manila', 'Asia/Singapore', 'Asia/Hong_Kong', 'Asia/Shanghai',
  'Asia/Taipei', 'Asia/Bangkok', 'Asia/Ho_Chi_Minh', 'Asia/Jakarta', 'Asia/Kuala_Lumpur', 'Asia/Kolkata',
  'Asia/Dubai', 'Australia/Sydney', 'Pacific/Auckland', 'Europe/London', 'Europe/Paris',
  'America/Los_Angeles', 'America/New_York', 'Pacific/Honolulu',
] as const;

export const deviceZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

const pad = (n: number) => String(n).padStart(2, '0');

/** Wall-clock parts of an instant in a zone. */
function partsIn(ms: number, tz: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(ms).map((x) => [x.type, Number(x.value)]),
  );
  return { y: p.year, mo: p.month, d: p.day, h: p.hour, mi: p.minute };
}

/** UTC offset of `tz` at instant `ms`, in minutes (Tokyo = 540). */
export function offsetAt(tz: string, ms: number): number {
  const { y, mo, d, h, mi } = partsIn(ms, tz);
  return (Date.UTC(y, mo - 1, d, h, mi) - Math.floor(ms / 60_000) * 60_000) / 60_000;
}

/** Epoch ms of a wall-clock date and time in `tz`; without tz, in the phone's zone. */
export function instantOf(date: string, time: string, tz?: string): number {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  if (!tz) return new Date(y, mo - 1, d, h, mi).getTime();
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const first = guess - offsetAt(tz, guess) * 60_000;
  // Re-check once: the offset can differ between the guess and the result near a DST change.
  return guess - offsetAt(tz, first) * 60_000;
}

/** e.g. "JST", or "GMT+9" where the locale has no abbreviation. */
// Fixed-offset travel zones whose common abbreviation English locales don't give (they say "GMT+9").
// ponytail: only zones without daylight saving; DST zones keep the locale's own name (BST, PDT...).
const ABBR: Record<string, string> = {
  'Asia/Tokyo': 'JST', 'Asia/Seoul': 'KST', 'Asia/Manila': 'PHT', 'Asia/Singapore': 'SGT',
  'Asia/Hong_Kong': 'HKT', 'Asia/Shanghai': 'CST', 'Asia/Taipei': 'CST', 'Asia/Bangkok': 'ICT',
  'Asia/Ho_Chi_Minh': 'ICT', 'Asia/Jakarta': 'WIB', 'Asia/Kuala_Lumpur': 'MYT', 'Asia/Kolkata': 'IST',
  'Asia/Dubai': 'GST', 'Pacific/Honolulu': 'HST',
};

export const zoneName = (tz: string, ms: number, locale?: string): string =>
  ABBR[tz] ?? new Intl.DateTimeFormat(locale, { timeZone: tz, timeZoneName: 'short' })
    .formatToParts(ms).find((p) => p.type === 'timeZoneName')?.value ?? tz;

/** Form label: "Tokyo (GMT+9)". */
export const zoneLabel = (tz: string, ms = Date.now(), locale?: string): string =>
  `${tz.split('/').pop()!.replace(/_/g, ' ')} (${zoneName(tz, ms, locale)})`;

/**
 * The list's time string. Same offset as the phone, or no tz: plain formatTime.
 * Otherwise "14:00 (2PM) JST · 13:00 (1PM) PHT", with a short weekday on the phone part if its day differs.
 */
export function formatBookingTime(t: Pick<Booking, 'startDate' | 'time' | 'tz'>, phone = deviceZone(), locale?: string): string {
  if (!t.time) return '';
  if (!t.tz) return formatTime(t.time);
  const ms = instantOf(t.startDate, t.time, t.tz);
  if (offsetAt(t.tz, ms) === offsetAt(phone, ms)) return formatTime(t.time);
  const p = partsIn(ms, phone);
  const day = `${p.y}-${pad(p.mo)}-${pad(p.d)}` === t.startDate
    ? '' : `${new Intl.DateTimeFormat(locale, { timeZone: phone, weekday: 'short' }).format(ms)} `;
  return `${formatTime(t.time)} ${zoneName(t.tz, ms, locale)} · ${day}${formatTime(`${pad(p.h)}:${pad(p.mi)}`)} ${zoneName(phone, ms, locale)}`;
}
