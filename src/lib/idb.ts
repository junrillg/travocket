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
const storeOn = (db: () => Promise<IDBDatabase>, name: string): UseStore =>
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

/**
 * Closes our own connection first, then deletes.
 * `blocked` is not an error: WebKit fires a transient one right after our own close, and the delete
 * then succeeds. Every travocket-v2 connection is ours and closes on versionchange, so we just keep
 * waiting. No timeout: giving up would leave a queued delete that could later remove an upgraded database.
 */
export async function deleteDatabase(name: string): Promise<void> {
  await drop(name);
  const req = indexedDB.deleteDatabase(name);
  await new Promise<void>((resolve, reject) => {
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}
