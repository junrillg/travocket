export const DEFAULT_LABELS = ['Papa', 'Mama', 'Daughter 1', 'Daughter 2'];

const KEY = 'travocket-labels';
const MAX_LABELS = 12;
const MAX_LEN = 24;

function clean(list: unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of list) {
    if (typeof v !== 'string') continue;
    const s = v.trim().slice(0, MAX_LEN).trim();
    const k = s.toLowerCase();
    if (!s || seen.has(k)) continue;
    seen.add(k);
    out.push(s);
    if (out.length === MAX_LABELS) break;
  }
  return out;
}

/** Corrupt, non-array or unreadable storage falls back to the defaults. */
export function loadLabels(storage?: Pick<Storage, 'getItem'>): string[] {
  try {
    const raw = (storage ?? localStorage).getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    const list = Array.isArray(parsed) ? clean(parsed) : [];
    return list.length ? list : [...DEFAULT_LABELS];
  } catch {
    return [...DEFAULT_LABELS];
  }
}

/** Returns the cleaned list; a failed write (private mode, quota) is not fatal. */
export function saveLabels(list: string[], storage?: Pick<Storage, 'setItem'>): string[] {
  const cleaned = clean(list);
  try { (storage ?? localStorage).setItem(KEY, JSON.stringify(cleaned)); } catch { /* keep in-memory result */ }
  return cleaned;
}
