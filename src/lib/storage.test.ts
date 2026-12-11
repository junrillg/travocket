import { get, set, type UseStore } from 'idb-keyval';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NEW_DB, OLD_DB, newStore, oldStore, openNew } from './idb';
import {
  __resetForTest, __setStoreForTest, deleteAll, deleteBooking, deletePast, deleteTrip, getBooking, hasOldCopy,
  initStorage, listBookings, listTrips, saveBooking, saveTrip, storageMode,
} from './storage';
import type { Booking } from './types';

const make = (id: string, startDate: string, endDate?: string): Booking => ({
  id, title: `Booking ${id}`, provider: 'Test', startDate, endDate, time: '09:30',
  link: 'https://example.com', note: 'n', createdAt: 1, tripId: 't1',
  codes: [{ id: `${id}-c`, label: 'Adult', image: new Blob(['0123456789'], { type: 'image/png' }) }],
});

const dbNames = async () => (await indexedDB.databases()).map((d) => d.name);

beforeEach(__resetForTest);

describe.each(['old', 'new'] as const)('storage (%s mode)', (mode) => {
  let raw: () => UseStore;

  beforeEach(async () => {
    // Any old record keeps the app on the old store; with none, init lands on the new one.
    if (mode === 'old') await set('seed', {}, oldStore());
    expect(await initStorage()).toBe(mode);
    if (mode === 'old') await deleteBooking('seed');
    raw = mode === 'old' ? oldStore : () => newStore('bookings');
  });

  it('round-trips all fields, keeping the Blob', async () => {
    const t = make('a', '2026-12-10', '2026-12-12');
    await saveBooking(t);
    const got = await getBooking('a');
    expect(got).toMatchObject({ ...t, codes: [{ id: 'a-c', label: 'Adult' }] });
    expect(got!.codes[0].image).toBeInstanceOf(Blob);
    expect(got!.codes[0].image.size).toBe(10);
    expect(got!.codes[0].image.type).toBe('image/png');
  });

  it('stores image bytes, not a Blob, and still reads legacy Blob records', async () => {
    await saveBooking(make('a', '2026-12-10'));
    const stored = await get<any>('a', raw());
    expect(stored.codes[0].image.buf).toBeInstanceOf(ArrayBuffer);
    expect(stored.codes[0].image).not.toBeInstanceOf(Blob);

    await set('legacy', make('legacy', '2026-12-10'), raw());
    const got = await getBooking('legacy');
    expect(got!.codes[0].image).toBeInstanceOf(Blob);
    expect(got!.codes[0].image.size).toBe(10);
  });

  it('round-trips code link, booking ref and tripId', async () => {
    const t = make('a', '2026-12-10');
    t.ref = 'KL-123';
    t.tripId = 'trip-1';
    t.codes[0].link = 'https://example.com/v/1';
    await saveBooking(t);
    const got = await getBooking('a');
    expect(got!.ref).toBe('KL-123');
    expect(got!.tripId).toBe('trip-1');
    expect(got!.codes[0].link).toBe('https://example.com/v/1');
  });

  it('loads a record saved without link/ref', async () => {
    await saveBooking(make('a', '2026-12-10'));
    const got = await getBooking('a');
    expect(got!.ref).toBeUndefined();
    expect(got!.codes[0].link).toBeUndefined();
  });

  it('recovers from a lost connection by retrying on a fresh store', async () => {
    await saveBooking(make('a', '2026-12-10'));
    const broken = (() => Promise.reject(new Error('Connection to Indexed Database server lost'))) as never;
    __setStoreForTest(broken);
    expect((await getBooking('a'))?.id).toBe('a'); // retried on a fresh store

    __setStoreForTest(broken);
    await saveBooking(make('b', '2026-12-10')); // writes retry too
    expect(await listBookings()).toHaveLength(2);
  });

  it('overwrites on the same id', async () => {
    await saveBooking(make('a', '2026-12-10'));
    await saveBooking({ ...make('a', '2026-12-10'), title: 'Changed' });
    const all = await listBookings();
    expect(all).toHaveLength(1);
    expect(all[0].title).toBe('Changed');
  });

  it('deletePast removes only bookings ended before today and returns the count', async () => {
    await saveBooking(make('old', '2026-12-09'));
    await saveBooking(make('today', '2026-12-10'));
    expect(await deletePast('2026-12-10')).toBe(1);
    expect((await listBookings()).map((t) => t.id)).toEqual(['today']);
  });

  it('deleteAll empties the store', async () => {
    await saveBooking(make('a', '2026-12-10'));
    await deleteAll();
    expect(await listBookings()).toEqual([]);
  });
});

describe('initStorage', () => {
  it('fresh install: goes straight to new storage with an empty upgrade record', async () => {
    expect(await initStorage()).toBe('new');
    expect(storageMode()).toBe('new');
    expect(await get('upgraded', newStore('meta'))).toMatchObject({ count: 0 });
    expect(await hasOldCopy()).toBe(false);
    expect(await dbNames()).not.toContain(OLD_DB);
  });

  it('fresh install with a half-built new database: deletes the leftover before going live', async () => {
    await set('stale', make('stale', '2026-12-10'), newStore('bookings')); // leftover, no `upgraded` record
    expect(await initStorage()).toBe('new');
    expect(await listBookings()).toEqual([]);
  });

  it('fresh install where the old database cannot be deleted: still new, old copy still reported', async () => {
    // A connection that ignores versionchange, as an old build's idb-keyval one would, blocks the delete.
    const req = indexedDB.open(OLD_DB);
    req.onupgradeneeded = () => req.result.createObjectStore('tickets');
    const other = await new Promise<IDBDatabase>((r) => { req.onsuccess = () => r(req.result); });
    try {
      expect(await initStorage()).toBe('new');
      expect(storageMode()).toBe('new');
      expect(await hasOldCopy()).toBe(true);
      await saveBooking(make('a', '2026-12-10'));
      expect((await get('a', newStore('bookings')))?.id).toBe('a');
    } finally {
      other.close();
    }
  });

  it('old data present: stays on old storage and deletes a half-built new database', async () => {
    await set('a', make('a', '2026-12-10'), oldStore());
    await set('x', make('x', '2026-12-10'), newStore('bookings')); // leftover, no `upgraded` record
    expect(await dbNames()).toContain(NEW_DB);

    expect(await initStorage()).toBe('old');
    expect(await dbNames()).not.toContain(NEW_DB);
    expect((await getBooking('a'))?.id).toBe('a');
    expect(await hasOldCopy()).toBe(true);
    expect(await listTrips()).toEqual([]);
    await expect(saveTrip({ id: 't', name: 'T', createdAt: 1 })).rejects.toThrow('Upgrade storage first');
    await expect(deleteTrip('t')).rejects.toThrow('Upgrade storage first');
  });

  it('old data present and no new database: never opens or creates travocket-v2', async () => {
    await set('a', make('a', '2026-12-10'), oldStore());
    const open = vi.spyOn(indexedDB, 'open');
    expect(await initStorage()).toBe('old');
    expect(open.mock.calls.map(([n]) => n)).not.toContain(NEW_DB);
    expect(await dbNames()).not.toContain(NEW_DB);
    open.mockRestore();
  });

  it('upgraded: uses new storage and keeps the old copy flag', async () => {
    await set('a', make('a', '2026-12-10'), oldStore());
    await set('upgraded', { at: 1, count: 1 }, newStore('meta'));
    expect(await initStorage()).toBe('new');
    expect(await hasOldCopy()).toBe(true);
    expect(await listBookings()).toEqual([]); // reads the new store, not the old one
  });
});

describe('trips (new mode)', () => {
  beforeEach(async () => {
    expect(await initStorage()).toBe('new');
  });

  it('saves and lists trips', async () => {
    await saveTrip({ id: 't1', name: 'December 2026 Trip', createdAt: 1 });
    expect(await listTrips()).toEqual([{ id: 't1', name: 'December 2026 Trip', createdAt: 1 }]);
  });

  it('deleteTrip removes only that trip and its bookings, returning the count', async () => {
    await saveTrip({ id: 't1', name: 'One', createdAt: 1 });
    await saveTrip({ id: 't2', name: 'Two', createdAt: 2 });
    await saveBooking({ ...make('a', '2026-12-10'), tripId: 't1' });
    await saveBooking({ ...make('b', '2026-12-10'), tripId: 't1' });
    await saveBooking({ ...make('c', '2026-12-10'), tripId: 't2' });
    expect(await deleteTrip('t1')).toBe(2);
    expect((await listBookings()).map((b) => b.id)).toEqual(['c']);
    expect((await listTrips()).map((t) => t.id)).toEqual(['t2']);
  });

  it('deleteAll empties bookings and trips', async () => {
    await saveTrip({ id: 't1', name: 'One', createdAt: 1 });
    await saveBooking({ ...make('a', '2026-12-10'), tripId: 't1' });
    await deleteAll();
    expect(await listBookings()).toEqual([]);
    expect(await listTrips()).toEqual([]);
  });

  it('refuses to save a booking with no trip, so none is stored where no trip shows it', async () => {
    await expect(saveBooking({ ...make('a', '2026-12-10'), tripId: undefined })).rejects.toThrow('Pick a trip');
    expect(await listBookings()).toEqual([]);
  });

  it('retries once on a fresh connection when the cached one has died', async () => {
    await saveBooking(make('a', '2026-12-10'));
    (await openNew()).close(); // what iOS does to a backgrounded page
    expect((await getBooking('a'))?.id).toBe('a');
    (await openNew()).close();
    await saveTrip({ id: 't1', name: 'One', createdAt: 1 });
    expect(await listTrips()).toHaveLength(1);
  });
});
