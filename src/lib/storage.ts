import { clear, createStore, del, get, set, values, type UseStore } from 'idb-keyval';
import { isPast } from './dates';
import type { Code, Booking } from './types';

// The store keeps its original name 'tickets' so existing data stays readable.
const open = () => createStore('travocket', 'tickets');
let store: UseStore = open();

/** Test hook: swap the live store (e.g. for one that fails). */
export const __setStoreForTest = (s: UseStore): void => { store = s; };

/**
 * iOS can drop a backgrounded page's IndexedDB connection; idb-keyval keeps one forever, so every
 * later call would fail until a cold start. On failure, open a fresh store and retry once.
 */
async function run<T>(op: (s: UseStore) => Promise<T>): Promise<T> {
  try {
    return await op(store);
  } catch {
    store = open();
    return op(store);
  }
}

// WebKit has known failures re-storing a Blob read back from IndexedDB, so images are stored as bytes.
type StoredCode = Omit<Code, 'image'> & { image: Blob | { buf: ArrayBuffer; type: string } };
type StoredBooking = Omit<Booking, 'codes'> & { codes: StoredCode[] };

const toStored = async (t: Booking): Promise<StoredBooking> => ({
  ...t,
  codes: await Promise.all(
    t.codes.map(async (c) => ({ ...c, image: { buf: await c.image.arrayBuffer(), type: c.image.type } })),
  ),
});

const fromStored = (t: StoredBooking): Booking => ({
  ...t,
  codes: t.codes.map((c) => ({
    ...c,
    image: c.image instanceof Blob ? c.image : new Blob([c.image.buf], { type: c.image.type }),
  })),
});

export const listBookings = async (): Promise<Booking[]> =>
  (await run((s) => values<StoredBooking>(s))).map(fromStored);
export const getBooking = async (id: string): Promise<Booking | undefined> => {
  const t = await run((s) => get<StoredBooking>(id, s));
  return t && fromStored(t);
};
export const saveBooking = async (t: Booking): Promise<void> => {
  const stored = await toStored(t);
  return run((s) => set(t.id, stored, s));
};
export const deleteBooking = (id: string): Promise<void> => run((s) => del(id, s));
export const deleteAll = (): Promise<void> => run((s) => clear(s));

/** Removes bookings whose last day is before `today`; returns how many. */
export async function deletePast(today: string): Promise<number> {
  const past = (await listBookings()).filter((t) => isPast(t, today));
  await Promise.all(past.map((t) => deleteBooking(t.id)));
  return past.length;
}

/** Ask iOS not to evict our data. False when unsupported or refused. */
export async function persistStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  return (await navigator.storage?.persist?.()) ?? false;
}
