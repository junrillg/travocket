import type { UseStore } from 'idb-keyval';

export const OLD_DB = 'travocket';
export const NEW_DB = 'travocket-v2';

// One cached connection per database, like idb-keyval keeps, but ours can be closed and reopened.
const conns = new Map<string, Promise<IDBDatabase>>();

const request = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

function connect(name: string, open: () => IDBOpenDBRequest): Promise<IDBDatabase> {
  let p = conns.get(name);
  if (!p) {
    const req = open();
    const forget = () => { if (conns.get(name) === p) conns.delete(name); };
    p = request(req).then(
      (db) => {
        // Another delete or upgrade wants this database: let it through and reopen on next use.
        db.onversionchange = () => { db.close(); forget(); };
        db.onclose = forget; // the browser closed it (e.g. iOS): reopen on next use
        return db;
      },
      (e) => { forget(); throw e; }, // never cache a failed open
    );
    conns.set(name, p);
  }
  return p;
}

/** Drops the cached connection and closes it once it has opened. */
async function drop(name: string): Promise<void> {
  const p = conns.get(name);
  conns.delete(name);
  await p?.then((db) => db.close(), () => {});
}

// Same shape idb-keyval's createStore returns, so get/set/values/del/clear/keys work against it.
export const storeOn = (db: () => Promise<IDBDatabase>, name: string): UseStore =>
  (mode, cb) => db().then((d) => cb(d.transaction(name, mode).objectStore(name)));

/** The old idb-keyval database; opened the way idb-keyval's createStore opens it. */
const openOld = () =>
  connect(OLD_DB, () => {
    const req = indexedDB.open(OLD_DB);
    req.onupgradeneeded = () => req.result.createObjectStore('tickets');
    return req;
  });
export const oldStore = (): UseStore => storeOn(openOld, 'tickets');
export const closeOld = (): void => void drop(OLD_DB);

export const openNew = (): Promise<IDBDatabase> =>
  connect(NEW_DB, () => {
    const req = indexedDB.open(NEW_DB, 1);
    req.onupgradeneeded = () => {
      for (const s of ['bookings', 'trips', 'meta']) req.result.createObjectStore(s);
    };
    return req;
  });
export const newStore = (name: 'bookings' | 'trips' | 'meta'): UseStore => storeOn(openNew, name);
export const closeNew = (): void => void drop(NEW_DB);

/** Closes our own connection first, else the delete would be blocked by it. */
export async function deleteDatabase(name: string): Promise<void> {
  await drop(name);
  const req = indexedDB.deleteDatabase(name);
  await new Promise<void>((resolve, reject) => {
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error(`Deleting ${name} is blocked by another open connection`));
  });
}

export class OldInUseError extends Error {
  constructor() { super('Close other Travocket windows and try again.'); }
}

/**
 * Runs `fn` while holding the old database exclusively, then deletes it. A delete request cannot be
 * cancelled, so a blocked one would fire later and take vouchers an old-build tab wrote meanwhile.
 * A versioned open can be made harmless instead: if it is blocked we give up, and when it finally
 * gets through its upgrade is aborted so nothing changes. If `fn` throws, nothing is deleted.
 */
export async function withExclusiveOld<T>(fn: (db: IDBDatabase) => Promise<T>): Promise<T> {
  await drop(OLD_DB);
  const plain = await request(indexedDB.open(OLD_DB));
  const version = plain.version;
  plain.close();
  let gaveUp = false;
  const req = indexedDB.open(OLD_DB, version + 1);
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    req.onupgradeneeded = () => {
      if (gaveUp) return req.transaction!.abort();
      if (!req.result.objectStoreNames.contains('tickets')) req.result.createObjectStore('tickets');
    };
    req.onblocked = () => { gaveUp = true; reject(new OldInUseError()); };
    req.onsuccess = () => (gaveUp ? req.result.close() : resolve(req.result));
    req.onerror = (e) => { e.preventDefault(); reject(req.error); };
  });
  let result: T;
  try {
    result = await fn(db);
  } finally {
    db.close();
  }
  // Nothing of ours is open now; an old-build tab could only open it in this gap.
  const del = indexedDB.deleteDatabase(OLD_DB);
  await new Promise<void>((resolve, reject) => {
    del.onsuccess = () => resolve();
    del.onerror = () => reject(del.error);
  });
  return result;
}
