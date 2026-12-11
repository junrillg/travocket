import { isPast } from './dates';
import { safeLink } from './booking';
import { instantOf } from './tz';
import type { Booking } from './types';

export const DAY_BEFORE = ['18:00', '20:00', '21:00'] as const;
export const BEFORE_MIN = [30, 60, 120, 180] as const;

export interface Reminders {
  dayBefore: (typeof DAY_BEFORE)[number] | null;
  beforeMin: (typeof BEFORE_MIN)[number] | null;
}

export const DEFAULT_REMINDERS: Reminders = { dayBefore: '20:00', beforeMin: 120 };

const KEY = 'travocket-reminders';

const pick = <T>(allowed: readonly T[], v: unknown, fallback: T | null): T | null =>
  v === null || allowed.includes(v as T) ? (v as T | null) : fallback;

/** Each field falls back to its default on its own when missing, corrupt or unknown. */
export function loadReminders(storage?: Pick<Storage, 'getItem'>): Reminders {
  try {
    const raw = (storage ?? localStorage).getItem(KEY);
    const p: unknown = raw ? JSON.parse(raw) : null;
    if (!p || typeof p !== 'object') return { ...DEFAULT_REMINDERS };
    const o = p as Record<string, unknown>;
    return {
      dayBefore: 'dayBefore' in o ? pick(DAY_BEFORE, o.dayBefore, DEFAULT_REMINDERS.dayBefore) : DEFAULT_REMINDERS.dayBefore,
      beforeMin: 'beforeMin' in o ? pick(BEFORE_MIN, o.beforeMin, DEFAULT_REMINDERS.beforeMin) : DEFAULT_REMINDERS.beforeMin,
    };
  } catch {
    return { ...DEFAULT_REMINDERS };
  }
}

/** A failed write (private mode, quota) is not fatal. */
export function saveReminders(r: Reminders, storage?: Pick<Storage, 'setItem'>): void {
  try { (storage ?? localStorage).setItem(KEY, JSON.stringify(r)); } catch { /* keep in-memory value */ }
}

export const upcoming = (bookings: Booking[], today: string): Booking[] => bookings.filter((t) => !isPast(t, today));

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
/** 120 -> PT2H, 90 -> PT1H30M, 30 -> PT30M. */
const duration = (min: number) => `PT${min >= 60 ? `${Math.floor(min / 60)}H` : ''}${min % 60 || min === 0 ? `${min % 60}M` : ''}`;

const dateOnly = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const localStamp = (d: Date) => `${dateOnly(d)}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const utcStamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
const localDate = (iso: string, min = 0) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 0, min);
};

/** RFC 5545 TEXT escaping. */
export const escapeText = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');

/** Folds at 75 octets (UTF-8), never splitting a character; continuation lines start with a space. */
export function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '';
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > 75) {
      out.push(cur);
      cur = ' ';
      size = 1;
    }
    cur += ch;
    size += n;
  }
  out.push(cur);
  return out.join('\r\n');
}

function event(t: Booking, r: Reminders, stamp: string): string[] {
  const lines = ['BEGIN:VEVENT', `UID:${t.id}@travocket`, `DTSTAMP:${stamp}`];
  const startMin = t.time ? minutes(t.time) : 0;
  if (t.time && t.tz) {
    // A zoned booking fires at its true instant on any phone; alarms stay relative to it.
    const start = instantOf(t.startDate, t.time, t.tz);
    lines.push(`DTSTART:${utcStamp(new Date(start))}`, `DTEND:${utcStamp(new Date(start + 3_600_000))}`);
  } else if (t.time) {
    lines.push(`DTSTART:${localStamp(localDate(t.startDate, startMin))}`, `DTEND:${localStamp(localDate(t.startDate, startMin + 60))}`);
  } else {
    const end = localDate(t.endDate ?? t.startDate);
    end.setDate(end.getDate() + 1); // DTEND is exclusive for DATE values
    lines.push(`DTSTART;VALUE=DATE:${dateOnly(localDate(t.startDate))}`, `DTEND;VALUE=DATE:${dateOnly(end)}`);
  }
  lines.push(`SUMMARY:${escapeText(t.title)}`);
  const desc = [t.provider, t.ref && `Booking no. ${t.ref}`].filter(Boolean).join('\n');
  if (desc) lines.push(`DESCRIPTION:${escapeText(desc)}`);
  const url = safeLink(t.link);
  if (url) lines.push(`URL:${url}`);
  const alarm = (min: number) =>
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(t.title)}`, `TRIGGER:-${duration(min)}`, 'END:VALARM');
  // Relative to the start: from the reminder time the evening before to the event start.
  if (r.dayBefore) alarm(startMin + 24 * 60 - minutes(r.dayBefore));
  if (r.beforeMin && t.time) alarm(r.beforeMin);
  lines.push('END:VEVENT');
  return lines;
}

/** One VCALENDAR with a VEVENT per booking. Times are floating local (no TZID), or UTC for a booking with a tz. */
export function buildIcs(bookings: Booking[], r: Reminders, now: Date = new Date()): string {
  const stamp = utcStamp(now);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Travocket//EN',
    'CALSCALE:GREGORIAN',
    ...bookings.flatMap((t) => event(t, r, stamp)),
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

/** Hands the file to the browser; iOS offers to add the events to Calendar. */
export function downloadIcs(ics: string): void {
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'travocket.ics';
  document.body.append(a);
  a.click();
  a.remove();
  // Revoking at once can cancel the download in Safari; give it time to read the blob.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
