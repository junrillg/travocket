import { entries, get, keys, set } from 'idb-keyval';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NEW_DB, newStore, oldStore } from './idb';
import { __resetForTest, __setModeForTest, initStorage, listTrips, toStored, type StoredBooking } from './storage';
import type { Booking } from './types';
import { upgradeStorage, UpgradeError } from './upgrade';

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
