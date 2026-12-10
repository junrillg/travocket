import { createStore, get, set } from 'idb-keyval';
import { beforeEach, describe, expect, it } from 'vitest';
import { __setStoreForTest, deleteAll, deletePast, getTicket, listTickets, saveTicket } from './storage';
import type { Ticket } from './types';

const make = (id: string, startDate: string, endDate?: string): Ticket => ({
  id, title: `Ticket ${id}`, provider: 'Test', startDate, endDate, time: '09:30',
  link: 'https://example.com', note: 'n', createdAt: 1,
  codes: [{ id: `${id}-c`, label: 'Adult', image: new Blob(['0123456789'], { type: 'image/png' }) }],
});

beforeEach(deleteAll);

describe('storage', () => {
  it('round-trips all fields, keeping the Blob', async () => {
    const t = make('a', '2026-12-10', '2026-12-12');
    await saveTicket(t);
    const got = await getTicket('a');
    expect(got).toMatchObject({ ...t, codes: [{ id: 'a-c', label: 'Adult' }] });
    expect(got!.codes[0].image).toBeInstanceOf(Blob);
    expect(got!.codes[0].image.size).toBe(10);
    expect(got!.codes[0].image.type).toBe('image/png');
  });

  it('stores image bytes, not a Blob, and still reads legacy Blob records', async () => {
    await saveTicket(make('a', '2026-12-10'));
    const raw = await get<any>('a', createStore('travocket', 'tickets'));
    expect(raw.codes[0].image.buf).toBeInstanceOf(ArrayBuffer);
    expect(raw.codes[0].image).not.toBeInstanceOf(Blob);

    await set('legacy', make('legacy', '2026-12-10'), createStore('travocket', 'tickets'));
    const got = await getTicket('legacy');
    expect(got!.codes[0].image).toBeInstanceOf(Blob);
    expect(got!.codes[0].image.size).toBe(10);
  });

  it('round-trips code link and booking ref', async () => {
    const t = make('a', '2026-12-10');
    t.ref = 'KL-123';
    t.codes[0].link = 'https://example.com/v/1';
    await saveTicket(t);
    const got = await getTicket('a');
    expect(got!.ref).toBe('KL-123');
    expect(got!.codes[0].link).toBe('https://example.com/v/1');
  });

  it('loads a record saved without link/ref', async () => {
    await saveTicket(make('a', '2026-12-10'));
    const got = await getTicket('a');
    expect(got!.ref).toBeUndefined();
    expect(got!.codes[0].link).toBeUndefined();
  });

  it('recovers from a lost connection by retrying on a fresh store', async () => {
    await saveTicket(make('a', '2026-12-10'));
    const broken = (() => Promise.reject(new Error('Connection to Indexed Database server lost'))) as never;
    __setStoreForTest(broken);
    expect((await getTicket('a'))?.id).toBe('a'); // retried on a fresh store

    __setStoreForTest(broken);
    await saveTicket(make('b', '2026-12-10')); // writes retry too
    expect(await listTickets()).toHaveLength(2);
  });

  it('overwrites on the same id', async () => {
    await saveTicket(make('a', '2026-12-10'));
    await saveTicket({ ...make('a', '2026-12-10'), title: 'Changed' });
    const all = await listTickets();
    expect(all).toHaveLength(1);
    expect(all[0].title).toBe('Changed');
  });

  it('deletePast removes only tickets ended before today and returns the count', async () => {
    await saveTicket(make('old', '2026-12-09'));
    await saveTicket(make('today', '2026-12-10'));
    expect(await deletePast('2026-12-10')).toBe(1);
    expect((await listTickets()).map((t) => t.id)).toEqual(['today']);
  });

  it('deleteAll empties the store', async () => {
    await saveTicket(make('a', '2026-12-10'));
    await deleteAll();
    expect(await listTickets()).toEqual([]);
  });
});
