import { del, entries, get, keys, set } from 'idb-keyval';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NEW_DB, OLD_DB, OldInUseError, newStore, oldStore } from './idb';
import { __resetForTest, __setModeForTest, hasOldCopy, initStorage, listTrips, toStored, type StoredBooking } from './storage';
import type { Booking } from './types';
import { removeOldCopy, upgradeStorage, UpgradeError } from './upgrade';

const img = (s: string) => new Blob([s], { type: 'image/png' });
const make = (id: string, startDate: string, vouchers = 1): Booking => ({
  id, title: `Booking ${id}`, provider: 'Test', startDate, time: '09:30', note: 'n', createdAt: 1,
  codes: Array.from({ length: vouchers }, (_, i) => ({ id: `${id}-${i}`, label: `V${i}`, image: img(`${id}-bytes-${i}`) })),
});
const seed = async (...bs: Booking[]) => { for (const b of bs) await set(b.id, await toStored(b), oldStore()); };
const dbNames = async () => (await indexedDB.databases()).map((d) => d.name);
const bytes = (c: StoredBooking['codes'][number]) =>
  new TextDecoder().decode((c.image as { buf: ArrayBuffer }).buf);

beforeEach(async () => {
  await __resetForTest();
  await seed(make('a', '2026-12-20'), make('b', '2026-11-05', 2), make('c', '2027-01-01'));
  expect(await initStorage()).toBe('old');
});
afterEach(() => vi.restoreAllMocks());

describe('upgradeStorage', () => {
  it('copies, verifies and switches, leaving the old store intact', async () => {
    expect(await upgradeStorage()).toEqual({ count: 3 });
    expect(await initStorage()).toBe('new');
    const trips = await listTrips();
    expect(trips.map((t) => t.name)).toEqual(['November 2026 Trip']);
    const copied = await entries<string, StoredBooking>(newStore('bookings'));
    expect(copied).toHaveLength(3);
    for (const [, b] of copied) expect(b.tripId).toBe(trips[0].id);
    const b = (await get<StoredBooking>('b', newStore('bookings')))!;
    expect(b.codes.map(bytes)).toEqual(['b-bytes-0', 'b-bytes-1']);
    expect(await keys(oldStore())).toHaveLength(3);
  });

  it('joins a second call made while the first is running', async () => {
    const [x, y] = await Promise.all([upgradeStorage(), upgradeStorage()]);
    expect(x).toEqual({ count: 3 });
    expect(y).toBe(x);
    expect(await keys(newStore('bookings'))).toHaveLength(3);
  });

  it('copies a legacy Blob record as bytes', async () => {
    await set('legacy', make('legacy', '2026-12-01'), oldStore());
    expect(await upgradeStorage()).toEqual({ count: 4 });
    const got = (await get<StoredBooking>('legacy', newStore('bookings')))!;
    expect(got.codes[0].image).not.toBeInstanceOf(Blob);
    expect(bytes(got.codes[0])).toBe('legacy-bytes-0');
  });

  it('deletes the new database and stays on the old store when a write fails', async () => {
    const before = await entries(oldStore());
    const put = IDBObjectStore.prototype.put;
    let n = 0;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args) {
      if (++n === 3) throw new Error('disk full');
      return put.apply(this, args);
    });
    await expect(upgradeStorage()).rejects.toBeInstanceOf(UpgradeError);
    vi.restoreAllMocks();
    expect(await dbNames()).not.toContain(NEW_DB);
    expect(await entries(oldStore())).toEqual(before);
    expect(await initStorage()).toBe('old');
  });

  it('fails the check when a stored image byte changes before verify', async () => {
    const tamper = async () => {
      const b = (await get<StoredBooking>('b', newStore('bookings')))!;
      new Uint8Array((b.codes[1].image as { buf: ArrayBuffer }).buf)[0] ^= 1;
      await set('b', b, newStore('bookings'));
    };
    await expect(upgradeStorage({ beforeVerify: tamper })).rejects.toThrow('Check failed on "Booking b"');
    expect(await dbNames()).not.toContain(NEW_DB);
  });

  it('refuses, deleting nothing, when travocket-v2 is already upgraded but this module still says old', async () => {
    await upgradeStorage();
    __setModeForTest('old'); // e.g. initStorage failed, or a second tab still in old mode
    await expect(upgradeStorage()).rejects.toThrow(new UpgradeError('Storage is already upgraded. Reopen the app.'));
    expect(await keys(newStore('bookings'))).toHaveLength(3);
    expect(await get('upgraded', newStore('meta'))).toMatchObject({ count: 3 });
    expect(await keys(newStore('trips'))).toHaveLength(1);
  });

  it('stops when there is not enough room', async () => {
    const estimate = async () => ({ quota: 100, usage: 99 });
    await expect(upgradeStorage({ estimate })).rejects.toThrow('Not enough space: free about 1 MB and try again.');
    expect(await dbNames()).not.toContain(NEW_DB);
  });
});

describe('removeOldCopy', () => {
  it('copies a record added to the old store after upgrade, then deletes the old database', async () => {
    await upgradeStorage();
    const [trip] = await listTrips();
    await seed(make('late', '2026-12-24'));
    expect(await removeOldCopy(trip.id)).toEqual({ recovered: 1 });
    expect((await get<StoredBooking>('late', newStore('bookings')))!.tripId).toBe(trip.id);
    expect(await dbNames()).not.toContain(OLD_DB);
    expect(await hasOldCopy()).toBe(false);
  });

  it('leaves bookings edited or deleted in the new database as the owner left them', async () => {
    await upgradeStorage();
    const a = (await get<StoredBooking>('a', newStore('bookings')))!;
    await set('a', { ...a, title: 'Edited' }, newStore('bookings'));
    await del('c', newStore('bookings'));
    expect(await removeOldCopy(a.tripId)).toEqual({ recovered: 0 });
    const all = (await entries<string, StoredBooking>(newStore('bookings'))).map(([, b]) => b);
    expect(all.map((b) => b.id).sort()).toEqual(['a', 'b']);
    expect(all.find((b) => b.id === 'a')!.title).toBe('Edited');
  });

  it('recovers new and changed old records into the current trip, a changed one under a fresh id', async () => {
    await upgradeStorage();
    const [trip] = await listTrips();
    await seed(make('late', '2026-12-24'), { ...make('a', '2026-12-20'), title: 'Changed in old build' });
    expect(await removeOldCopy(trip.id)).toEqual({ recovered: 2 });
    const all = (await entries<string, StoredBooking>(newStore('bookings'))).map(([k, b]) => ({ k, ...b }));
    expect(all).toHaveLength(5);
    expect(all.find((b) => b.k === 'a')!.title).toBe('Booking a');
    const changed = all.find((b) => b.title === 'Changed in old build')!;
    expect(changed.k).not.toBe('a');
    expect(changed.id).toBe(changed.k);
    expect(all.find((b) => b.k === 'late')!.tripId).toBe(trip.id);
    expect(changed.tripId).toBe(trip.id);
    expect(await listTrips()).toHaveLength(1);
  });

  it('deletes nothing when another connection holds the old database, not even once it closes', async () => {
    await upgradeStorage();
    const [trip] = await listTrips();
    // An old build's idb-keyval connection ignores versionchange.
    const req = indexedDB.open(OLD_DB);
    const other = await new Promise<IDBDatabase>((r) => { req.onsuccess = () => r(req.result); });
    await expect(removeOldCopy(trip.id)).rejects.toBeInstanceOf(OldInUseError);
    expect(await hasOldCopy()).toBe(true);
    // The old build writes a voucher after the failed attempt, then closes.
    const tx = other.transaction('tickets', 'readwrite');
    tx.objectStore('tickets').put(await toStored(make('late', '2026-12-24')), 'late');
    await new Promise((r) => { tx.oncomplete = r; });
    other.close();
    await new Promise((r) => setTimeout(r, 20)); // give a queued delete every chance to fire
    expect(await keys(newStore('meta'))).toContain('upgraded'); // a second operation, after the tick
    expect(await dbNames()).toContain(OLD_DB);
    expect((await keys(oldStore())).sort()).toEqual(['a', 'b', 'c', 'late']);
  });

  it('refuses to run before the upgrade', async () => {
    await expect(removeOldCopy()).rejects.toThrow();
    expect(await keys(oldStore())).toHaveLength(3);
  });
});
