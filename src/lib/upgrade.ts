import { entries, get, set } from 'idb-keyval';
import { newId } from './booking';
import { closeNew, deleteDatabase, NEW_DB, newStore, OLD_DB, oldStore, openNew } from './idb';
import { initStorage, persistStorage, storageMode, type StoredBooking } from './storage';
import { defaultTripName } from './trips';
import type { Trip } from './types';

export class UpgradeError extends Error {}

type Image = { buf: ArrayBuffer; type: string };
type Rec = Omit<StoredBooking, 'codes'> & { codes: (StoredBooking['codes'][number] & { image: Image })[] };

/** Every old record with its key, legacy Blob images read into bytes (before any transaction opens). */
async function snapshotOld(): Promise<[IDBValidKey, Rec][]> {
  const all = await entries<IDBValidKey, StoredBooking>(oldStore());
  return Promise.all(all.map(async ([k, b]): Promise<[IDBValidKey, Rec]> => [k, {
    ...b,
    codes: await Promise.all(b.codes.map(async (c) => ({
      ...c,
      image: c.image instanceof Blob ? { buf: await c.image.arrayBuffer(), type: c.image.type } : c.image,
    }))),
  }]));
}

/** Deep equality for structured-clone plain data; a missing key equals `undefined`. */
function same(a: unknown, b: unknown): boolean {
  if (a === b || (a !== a && b !== b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const x = a as Record<string, unknown>, y = b as Record<string, unknown>;
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].every((k) => same(x[k], y[k]));
}

const sha = async (buf: ArrayBuffer) => new Uint8Array(await crypto.subtle.digest('SHA-256', buf)).join();

/** Same booking: every field but codes/tripId deep-equal, vouchers matching in order, image type and SHA-256. */
async function matches(want: Rec, got: StoredBooking | undefined): Promise<boolean> {
  if (!got || !Array.isArray(got.codes) || got.codes.length !== want.codes.length) return false;
  const { codes: _a, tripId: _b, ...w } = want;
  const { codes: _c, tripId: _d, ...g } = got;
  if (!same(w, g)) return false;
  for (const [i, c] of want.codes.entries()) {
    const d = got.codes[i];
    if (d.id !== c.id || d.label !== c.label || d.link !== c.link) return false;
    if (d.image instanceof Blob || d.image?.type !== c.image.type) return false;
    if (!(d.image.buf instanceof ArrayBuffer) || (await sha(d.image.buf)) !== (await sha(c.image.buf))) return false;
  }
  return true;
}

/** Writes the records (and a new trip, if given) in one readwrite transaction and waits for it to commit. */
async function copy(recs: [IDBValidKey, Rec][], trip?: Trip): Promise<void> {
  const tx = (await openNew()).transaction(['bookings', 'trips'], 'readwrite');
  const done = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Copy aborted'));
  });
  try {
    for (const [k, r] of recs) tx.objectStore('bookings').put(r, k);
    if (trip) tx.objectStore('trips').put(trip, trip.id);
  } catch (e) {
    done.catch(() => {});
    tx.abort();
    throw e;
  }
  await done;
}

/** Reads the copies back on a fresh connection; throws on the first one that does not match. */
async function verify(recs: [IDBValidKey, Rec][], tripId: string, total?: number): Promise<void> {
  closeNew();
  await openNew();
  const got = new Map(await entries<IDBValidKey, StoredBooking>(newStore('bookings')));
  for (const [k, r] of recs) {
    const g = got.get(k);
    if (g?.tripId !== tripId || !(await matches(r, g))) {
      throw new UpgradeError(`Check failed on "${r.title}". Nothing was changed.`);
    }
  }
  if ((total !== undefined && got.size !== total) || !(await get(tripId, newStore('trips')))) {
    throw new UpgradeError('Check failed. Nothing was changed.');
  }
}

const earliest = (recs: [IDBValidKey, Rec][]) =>
  defaultTripName(recs.map(([, r]) => r.startDate).sort()[0] ?? new Date());

const newTrip = (recs: [IDBValidKey, Rec][]): Trip => ({ id: newId(), name: earliest(recs), createdAt: Date.now() });

const browserEstimate = async () =>
  typeof navigator === 'undefined' ? undefined : navigator.storage?.estimate?.();

/**
 * Spec "Upgrade storage": copy every old booking into travocket-v2 under one new trip, verify byte for
 * byte on a fresh connection, then switch. The old database is only read. On any failure the new
 * database is deleted and the app stays on the old store.
 */
export async function upgradeStorage(opts: {
  estimate?: () => Promise<StorageEstimate | undefined>;
  beforeVerify?: () => Promise<void>;
} = {}): Promise<{ count: number }> {
  if (storageMode() !== 'old') throw new UpgradeError('Storage is already upgraded.');
  try {
    const old = await snapshotOld();
    const needed = old.reduce((n, [, r]) => n + r.codes.reduce((m, c) => m + c.image.buf.byteLength, 0), 0) * 1.2;
    const est = await (opts.estimate ?? browserEstimate)();
    if (est?.quota !== undefined && est.usage !== undefined && est.quota - est.usage < needed) {
      const mb = Math.ceil((needed - (est.quota - est.usage)) / 1024 / 1024);
      throw new UpgradeError(`Not enough space: free about ${mb} MB and try again.`);
    }
    await persistStorage();
    await deleteDatabase(NEW_DB); // never build on top of a leftover
    const trip = newTrip(old);
    const recs = old.map(([k, r]): [IDBValidKey, Rec] => [k, { ...r, tripId: trip.id }]);
    await copy(recs, trip);
    await opts.beforeVerify?.();
    await verify(recs, trip.id, recs.length);
    await set('upgraded', { at: Date.now(), count: recs.length }, newStore('meta'));
    await initStorage(); // finds 'upgraded': mode becomes 'new'
    return { count: recs.length };
  } catch (e) {
    try {
      await deleteDatabase(NEW_DB);
    } catch {
      // the original failure is what the user needs to see; initStorage removes a leftover next start
    }
    throw e instanceof UpgradeError ? e : new UpgradeError('Upgrade failed. Nothing was changed.', { cause: e });
  }
}

/**
 * Spec "Remove old copy": recover any old record missing from, or different to, the new database, then
 * delete the old database. A differing record is copied as a new booking so an edit made since the
 * upgrade is never overwritten. Any failure throws before the old database is deleted.
 */
export async function removeOldCopy(currentTripId?: string): Promise<{ recovered: number }> {
  if (storageMode() !== 'new') throw new Error('Upgrade storage first');
  const current = new Map(await entries<IDBValidKey, StoredBooking>(newStore('bookings')));
  const lost: [IDBValidKey, Rec][] = [];
  for (const [k, r] of await snapshotOld()) {
    const g = current.get(k);
    if (!g) lost.push([k, r]);
    else if (!(await matches(r, g))) {
      const id = newId();
      lost.push([id, { ...r, id }]);
    }
  }
  if (lost.length) {
    const existing = currentTripId && (await get<Trip>(currentTripId, newStore('trips')));
    const trip = existing ? undefined : newTrip(lost);
    const tripId = existing ? currentTripId : trip!.id;
    const recs = lost.map(([k, r]): [IDBValidKey, Rec] => [k, { ...r, tripId }]);
    await copy(recs, trip);
    await verify(recs, tripId);
  }
  await deleteDatabase(OLD_DB);
  await set('oldRemoved', true, newStore('meta'));
  return { recovered: lost.length };
}
