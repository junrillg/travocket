import { clear, createStore, del, get, set, values, type UseStore } from 'idb-keyval';
import { isPast } from './dates';
import type { Code, Ticket } from './types';

const open = () => createStore('travocket', 'tickets');
let store: UseStore = open();

/** Test hook: swap the live store (e.g. for one that fails). */
export const __setStoreForTest = (s: UseStore): void => { store = s; };

/**
 * iOS can drop a backgrounded page's IndexedDB connection; idb-keyval keeps one forever, so every
 * later call would fail until a cold start. On failure, open a fresh store and retry once.
 */
async function run<T>(op: (s: UseStore) => Promise<T>): Promise<T> {
  try {
    return await op(store);
  } catch {
    store = open();
    return op(store);
  }
}

// WebKit has known failures re-storing a Blob read back from IndexedDB, so images are stored as bytes.
type StoredCode = Omit<Code, 'image'> & { image: Blob | { buf: ArrayBuffer; type: string } };
type StoredTicket = Omit<Ticket, 'codes'> & { codes: StoredCode[] };

const toStored = async (t: Ticket): Promise<StoredTicket> => ({
  ...t,
  codes: await Promise.all(
    t.codes.map(async (c) => ({ ...c, image: { buf: await c.image.arrayBuffer(), type: c.image.type } })),
  ),
});

const fromStored = (t: StoredTicket): Ticket => ({
  ...t,
  codes: t.codes.map((c) => ({
    ...c,
    image: c.image instanceof Blob ? c.image : new Blob([c.image.buf], { type: c.image.type }),
  })),
});

export const listTickets = async (): Promise<Ticket[]> =>
  (await run((s) => values<StoredTicket>(s))).map(fromStored);
export const getTicket = async (id: string): Promise<Ticket | undefined> => {
  const t = await run((s) => get<StoredTicket>(id, s));
  return t && fromStored(t);
};
export const saveTicket = async (t: Ticket): Promise<void> => {
  const stored = await toStored(t);
  return run((s) => set(t.id, stored, s));
};
export const deleteTicket = (id: string): Promise<void> => run((s) => del(id, s));
export const deleteAll = (): Promise<void> => run((s) => clear(s));

/** Removes tickets whose last day is before `today`; returns how many. */
export async function deletePast(today: string): Promise<number> {
  const past = (await listTickets()).filter((t) => isPast(t, today));
  await Promise.all(past.map((t) => deleteTicket(t.id)));
  return past.length;
}

/** Ask iOS not to evict our data. False when unsupported or refused. */
export async function persistStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  return (await navigator.storage?.persist?.()) ?? false;
}
