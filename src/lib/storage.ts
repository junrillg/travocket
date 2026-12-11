import { clear, del, delMany, get, keys, set, values, type UseStore } from 'idb-keyval';
import { isPast } from './dates';
import { closeNew, closeOld, deleteDatabase, NEW_DB, newStore, OLD_DB, oldStore, storeOn, withExclusiveOld } from './idb';
import type { Code, Booking, Trip } from './types';

export type Mode = 'old' | 'new';
type Target = 'old' | 'bookings' | 'trips' | 'meta';

// 'old' until initStorage says otherwise, so the old store is used exactly as before.
let mode: Mode = 'old';
let override: UseStore | undefined;

export const storageMode = (): Mode => mode;

/** Test hook: the next store access uses `s` (e.g. one that fails) instead of the live store. */
export const __setStoreForTest = (s: UseStore): void => { override = s; };

const storeFor = (t: Target): UseStore => (t === 'old' ? oldStore() : newStore(t));

/**
 * iOS can drop a backgrounded page's IndexedDB connection, and a cached connection would then fail
 * every later call until a cold start. On failure, drop the connection and retry once on a fresh one.
 */
export async function run<T>(t: Target, op: (s: UseStore) => Promise<T>): Promise<T> {
  const s = override ?? storeFor(t);
  override = undefined;
  try {
    return await op(s);
  } catch {
    if (t === 'old') closeOld(); else closeNew();
    return op(storeFor(t));
  }
}

const bookings = (): Target => (mode === 'new' ? 'bookings' : 'old');

/** False only when the browser can list databases and travocket-v2 is not among them. */
const mayHaveNew = async (): Promise<boolean> => {
  if (typeof indexedDB.databases !== 'function') return true;
  try {
    return (await indexedDB.databases()).some((d) => d.name === NEW_DB);
  } catch {
    return true;
  }
};

/**
 * Picks the live storage (spec "Storage"): the new database once its `upgraded` record exists; a fresh
 * install (no old records) goes straight to it; otherwise the old store, deleting any half-built copy.
 */
export async function initStorage(): Promise<Mode> {
  const hasNew = await mayHaveNew(); // old mode with no copy: do not create one just to find it empty
  if (hasNew && (await run('meta', (s) => get('upgraded', s)))) return (mode = 'new');
  if ((await run('old', (s) => keys(s))).length === 0) {
    await deleteDatabase(NEW_DB); // a half-built leftover must not become live
    await run('meta', (s) => set('upgraded', { at: Date.now(), count: 0 }, s));
    mode = 'new'; // live from here: saves this session must not land in the old store
    try {
      // Re-checked while holding the old database: an old-build tab may have saved since the count.
      await withExclusiveOld(async (db) => {
        if ((await keys(storeOn(async () => db, 'tickets'))).length) throw new Error('Old store is not empty');
      });
      await run('meta', (s) => set('oldRemoved', true, s));
    } catch {
      // e.g. an old-build tab holds the old database open; hasOldCopy() stays true and Settings can remove it.
    }
    return mode;
  }
  if (hasNew) {
    closeNew();
    await deleteDatabase(NEW_DB);
  }
  return (mode = 'old');
}

/** For tests: back to the pre-init state with both databases gone. */
export async function __resetForTest(): Promise<void> {
  mode = 'old';
  override = undefined;
  await deleteDatabase(NEW_DB);
  await deleteDatabase(OLD_DB);
}

/** For tests: sets the in-memory mode without touching any database (e.g. a second tab still on 'old'). */
export const __setModeForTest = (m: Mode): void => { mode = m; };

/** True while the old database may still exist, i.e. until "Remove old copy" has run. */
export const hasOldCopy = async (): Promise<boolean> =>
  mode === 'old' || !(await run('meta', (s) => get('oldRemoved', s)));

// WebKit has known failures re-storing a Blob read back from IndexedDB, so images are stored as bytes.
export type StoredCode = Omit<Code, 'image'> & { image: Blob | { buf: ArrayBuffer; type: string } };
export type StoredBooking = Omit<Booking, 'codes'> & { codes: StoredCode[] };

export const toStored = async (t: Booking): Promise<StoredBooking> => ({
  ...t,
  codes: await Promise.all(
    t.codes.map(async (c) => ({ ...c, image: { buf: await c.image.arrayBuffer(), type: c.image.type } })),
  ),
});

export const fromStored = (t: StoredBooking): Booking => ({
  ...t,
  codes: t.codes.map((c) => ({
    ...c,
    image: c.image instanceof Blob ? c.image : new Blob([c.image.buf], { type: c.image.type }),
  })),
});

export const listBookings = async (): Promise<Booking[]> =>
  (await run(bookings(), (s) => values<StoredBooking>(s))).map(fromStored);
export const getBooking = async (id: string): Promise<Booking | undefined> => {
  const t = await run(bookings(), (s) => get<StoredBooking>(id, s));
  return t && fromStored(t);
};
export const saveBooking = async (t: Booking): Promise<void> => {
  if (mode === 'new' && !t.tripId) throw new Error('Pick a trip'); // new storage shows bookings by trip only
  const stored = await toStored(t);
  return run(bookings(), (s) => set(t.id, stored, s));
};
export const deleteBooking = (id: string): Promise<void> => run(bookings(), (s) => del(id, s));
export async function deleteAll(): Promise<void> {
  await run(bookings(), (s) => clear(s));
  if (mode === 'new') await run('trips', (s) => clear(s));
}

const needNew = () => {
  if (mode !== 'new') throw new Error('Upgrade storage first');
};

export const listTrips = async (): Promise<Trip[]> => (mode === 'new' ? run('trips', (s) => values<Trip>(s)) : []);
export async function saveTrip(t: Trip): Promise<void> {
  needNew();
  await run('trips', (s) => set(t.id, t, s));
}
/** Deletes the trip and its bookings; returns how many bookings went. */
export async function deleteTrip(id: string): Promise<number> {
  needNew();
  const ids = (await run('bookings', (s) => values<StoredBooking>(s))).filter((b) => b.tripId === id).map((b) => b.id);
  await run('bookings', (s) => delMany(ids, s));
  await run('trips', (s) => del(id, s));
  return ids.length;
}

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
