import { describe, expect, it } from 'vitest';
import { deleteDatabase } from './idb';

const open = (name: string) =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

describe('deleteDatabase', () => {
  it('waits through a blocked event until the other connection closes', async () => {
    const db = await open('idb-test-blocked');
    db.onversionchange = () => { setTimeout(() => db.close(), 20); }; // WebKit-style: blocked fires first
    await deleteDatabase('idb-test-blocked');
    expect((await indexedDB.databases()).map((d) => d.name)).not.toContain('idb-test-blocked');
  });
});
