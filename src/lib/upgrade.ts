import { entries, get, keys, set, setMany, type UseStore } from 'idb-keyval';
import { newId } from './booking';
import { closeNew, deleteDatabase, NEW_DB, openNew, storeOn, withExclusiveOld } from './idb';
import { initStorage, persistStorage, run, storageMode, type StoredBooking } from './storage';
import { defaultTripName } from './trips';
import type { Trip } from './types';

export class UpgradeError extends Error {}

type Image = { buf: ArrayBuffer; type: string };
type Rec = Omit<StoredBooking, 'codes'> & { codes: (StoredBooking['codes'][number] & { image: Image })[] };
type Entry = [IDBValidKey, Rec];

/** Every old record with its key, legacy Blob images read into bytes (before any transaction opens). */
async function snapshotOld(store?: UseStore): Promise<Entry[]> {
  const all = store ? await entries<IDBValidKey, StoredBooking>(store) : await run('old', (s) => entries<IDBValidKey, StoredBooking>(s));
  return Promise.all(all.map(async ([k, b]): Promise<Entry> => [k, {
    ...b,
    codes: await Promise.all(b.codes.map(async (c) => ({
      ...c,
      image: c.image instanceof Blob ? { buf: await c.image.arrayBuffer(), type: c.image.type } : c.image,
    }))),
  }]));
}

const sha = async (buf: BufferSource) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Sorted keys, so equal data gives equal JSON. JSON drops undefined props: a missing key equals undefined. */
const canon = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(canon)
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])]))
      : v;

/** SHA-256 of a booking's canonical form: every field and voucher field, each image as type + SHA-256 of its bytes. */
async function digest(r: Rec): Promise<string> {
  const codes = await Promise.all(r.codes.map(async ({ image, ...c }) => ({ ...c, image: { type: image.type, sha: await sha(image.buf) } })));
  return sha(new TextEncoder().encode(JSON.stringify(canon({ ...r, codes }))));
}

const isBytes = (b: StoredBooking): b is Rec =>
  Array.isArray(b.codes) && b.codes.every((c) => !(c.image instanceof Blob) && c.image?.buf instanceof ArrayBuffer);

/** Writes the records (and a new trip, if given) in one readwrite transaction and waits for it to commit. */
async function copy(recs: Entry[], trip?: Trip): Promise<void> {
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

/** Reads the copies back on a fresh connection; throws on the first one whose canonical digest differs. */
async function verify(recs: Entry[], tripId: string, total?: number): Promise<void> {
  closeNew();
  await openNew();
  const got = new Map(await run('bookings', (s) => entries<IDBValidKey, StoredBooking>(s)));
  for (const [k, r] of recs) {
    const g = got.get(k);
    if (!g || g.tripId !== tripId || !isBytes(g) || (await digest(g)) !== (await digest(r))) {
      throw new UpgradeError(`Check failed on "${r.title}". Nothing was changed.`);
    }
  }
  if ((total !== undefined && got.size !== total) || !(await run('trips', (s) => get(tripId, s)))) {
    throw new UpgradeError('Check failed. Nothing was changed.');
  }
}

const newTrip = (recs: Entry[]): Trip => ({
  id: newId(),
  name: defaultTripName(recs.map(([, r]) => r.startDate).sort()[0] ?? new Date()),
  createdAt: Date.now(),
});

const browserEstimate = async () =>
  typeof navigator === 'undefined' ? undefined : navigator.storage?.estimate?.();

/** Digest per old key, as the old record was at upgrade time: "Remove old copy" recovers only what changed since. */
const digests = async (old: Entry[]): Promise<Record<string, string>> =>
  Object.fromEntries(await Promise.all(old.map(async ([k, r]) => [String(k), await digest(r)])));

type UpgradeOpts = { estimate?: () => Promise<StorageEstimate | undefined>; beforeVerify?: () => Promise<void> };
let upgrading: Promise<{ count: number }> | undefined;

/**
 * Spec "Upgrade storage": copy every old booking into travocket-v2 under one new trip, verify byte for
 * byte on a fresh connection, then switch. The old database is only read. On any failure the new
 * database is deleted and the app stays on the old store. A second call while one runs joins it.
 */
export const upgradeStorage = (opts: UpgradeOpts = {}): Promise<{ count: number }> =>
  (upgrading ??= doUpgrade(opts).finally(() => { upgrading = undefined; }));

/** Read from the database itself: the in-memory mode says 'old' when init failed, or in a second tab. */
const isUpgraded = async (): Promise<boolean> => !!(await run('meta', (s) => get('upgraded', s)));

/** Throws, deleting nothing, if travocket-v2 is already the live storage. */
async function assertNotUpgraded(): Promise<void> {
  let upgraded: boolean;
  try {
    upgraded = await isUpgraded();
  } catch (e) {
    throw new UpgradeError('Upgrade failed. Nothing was changed.', { cause: e });
  }
  if (upgraded) throw new UpgradeError('Storage is already upgraded. Reopen the app.');
}

async function doUpgrade(opts: UpgradeOpts): Promise<{ count: number }> {
  if (storageMode() !== 'old') throw new UpgradeError('Storage is already upgraded.');
  await assertNotUpgraded(); // outside the try: its cleanup deletes travocket-v2
  try {
    const old = await snapshotOld();
    const needed = old.reduce((n, [, r]) => n + r.codes.reduce((m, c) => m + c.image.buf.byteLength, 0), 0) * 1.2;
    const est = await (opts.estimate ?? browserEstimate)();
    if (est?.quota !== undefined && est.usage !== undefined && est.quota - est.usage < needed) {
      const mb = Math.ceil((needed - (est.quota - est.usage)) / 1024 / 1024);
      throw new UpgradeError(`Not enough space: free about ${mb} MB and try again.`);
    }
    await persistStorage();
    await assertNotUpgraded(); // again, right before the delete: another tab may have upgraded meanwhile
    await deleteDatabase(NEW_DB); // never build on top of a leftover
    const trip = newTrip(old);
    const recs = old.map(([k, r]): Entry => [k, { ...r, tripId: trip.id }]);
    await copy(recs, trip);
    await opts.beforeVerify?.();
    await verify(recs, trip.id, recs.length);
    const oldDigests = await digests(old);
    // One transaction: 'upgraded' never exists without 'oldDigests'.
    await run('meta', (s) => setMany([['oldDigests', oldDigests], ['upgraded', { at: Date.now(), count: recs.length }]], s));
    await initStorage(); // finds 'upgraded': mode becomes 'new'
    return { count: recs.length };
  } catch (e) {
    try {
      if (!(await isUpgraded())) await deleteDatabase(NEW_DB); // never a live, upgraded one
    } catch {
      // the original failure is what the user needs to see; initStorage removes a leftover next start
    }
    throw e instanceof UpgradeError ? e : new UpgradeError('Upgrade failed. Nothing was changed.', { cause: e });
  }
}

let removing: Promise<{ recovered: number }> | undefined;

/**
 * Spec "Remove old copy": recover old records added or changed since the upgrade (by the digests taken
 * then), so edits and deletions made in the new database stay as the owner left them; then delete the
 * old database. Any failure throws before the old database is deleted (OldInUseError if another window holds it).
 */
export const removeOldCopy = (currentTripId?: string): Promise<{ recovered: number }> =>
  (removing ??= doRemove(currentTripId).finally(() => { removing = undefined; }));

async function doRemove(currentTripId?: string): Promise<{ recovered: number }> {
  if (storageMode() !== 'new') throw new Error('Upgrade storage first');
  // Snapshot and recovery run while holding the old database, so nothing can be written to it between
  // the snapshot and the delete; if anything fails, nothing is deleted.
  const recovered = await withExclusiveOld(async (db) => {
    const known = (await run('meta', (s) => get<Record<string, string>>('oldDigests', s))) ?? {};
    const have = new Set(await run('bookings', (s) => keys(s)));
    const old = await snapshotOld(storeOn(async () => db, 'tickets'));
    const lost: Entry[] = [];
    for (const [k, r] of old) {
      if (known[String(k)] === (await digest(r))) continue;
      if (!have.has(k)) lost.push([k, r]);
      else { const id = newId(); lost.push([id, { ...r, id }]); } // never overwrite a booking in the new database
    }
    if (lost.length) {
      const existing = currentTripId && (await run('trips', (s) => get<Trip>(currentTripId, s)));
      const trip = existing ? undefined : newTrip(lost);
      const tripId = existing ? currentTripId : trip!.id;
      const recs = lost.map(([k, r]): Entry => [k, { ...r, tripId }]);
      await copy(recs, trip);
      await verify(recs, tripId);
      // Recovered: a retry after a failed delete must not copy them again.
      const now = await digests(old);
      await run('meta', (s) => set('oldDigests', { ...known, ...now }, s));
    }
    return lost.length;
  });
  await run('meta', (s) => set('oldRemoved', true, s));
  return { recovered };
}
