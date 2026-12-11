import { createStore, get, set } from 'idb-keyval';
import { beforeEach, describe, expect, it } from 'vitest';
import { __setStoreForTest, deleteAll, deletePast, getBooking, listBookings, saveBooking } from './storage';
import type { Booking } from './types';

const make = (id: string, startDate: string, endDate?: string): Booking => ({
  id, title: `Booking ${id}`, provider: 'Test', startDate, endDate, time: '09:30',
  link: 'https://example.com', note: 'n', createdAt: 1,
  codes: [{ id: `${id}-c`, label: 'Adult', image: new Blob(['0123456789'], { type: 'image/png' }) }],
});

beforeEach(deleteAll);

describe('storage', () => {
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
    const raw = await get<any>('a', createStore('travocket', 'tickets'));
    expect(raw.codes[0].image.buf).toBeInstanceOf(ArrayBuffer);
    expect(raw.codes[0].image).not.toBeInstanceOf(Blob);

    await set('legacy', make('legacy', '2026-12-10'), createStore('travocket', 'tickets'));
    const got = await getBooking('legacy');
    expect(got!.codes[0].image).toBeInstanceOf(Blob);
    expect(got!.codes[0].image.size).toBe(10);
  });

  it('round-trips code link and booking ref', async () => {
    const t = make('a', '2026-12-10');
    t.ref = 'KL-123';
    t.codes[0].link = 'https://example.com/v/1';
    await saveBooking(t);
    const got = await getBooking('a');
    expect(got!.ref).toBe('KL-123');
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
