// "Remove VeilCore from this device" and Start over (security review B2, S9): every storage area
// is cleared, Start over keeps only the language, a link to /removed deletes nothing, and a new
// set after Start over reuses no key of the old one.
// SPDX-License-Identifier: Apache-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

/** A Storage held in a Map, with key(i) and length as browsers have them. */
const memoryStorage = (m = new Map<string, string>()) => {
  const s = {
    map: m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
  return s as typeof s & Storage;
};

/** An IndexedDB that lists `names` and deletes them; `blocked` ones never finish. */
const fakeIdb = (names: string[], opts: { list?: boolean; blocked?: string[] } = {}) => {
  const alive = new Set(names);
  const asked: string[] = [];
  const idb = {
    ...(opts.list === false
      ? {}
      : { databases: () => Promise.resolve([...alive].map((name) => ({ name, version: 1 }))) }),
    deleteDatabase: (name: string) => {
      asked.push(name);
      const req: { onsuccess?: () => void; onerror?: () => void; onblocked?: () => void } = {};
      setTimeout(() => {
        if (opts.blocked?.includes(name)) req.onblocked?.();
        else {
          alive.delete(name);
          req.onsuccess?.();
        }
      }, 0);
      return req;
    },
  } as unknown as IDBFactory;
  return { idb, alive, asked };
};

const fakeCaches = (names: string[]) => {
  const alive = new Set(names);
  const caches = {
    keys: () => Promise.resolve([...alive]),
    delete: (k: string) => Promise.resolve(alive.delete(k)),
  } as unknown as CacheStorage;
  return { caches, alive };
};

const fakeWorkers = (n: number) => {
  let registered = n;
  const workers = {
    getRegistrations: () =>
      Promise.resolve(
        Array.from({ length: registered }, () => ({
          unregister: () => {
            registered--;
            return Promise.resolve(true);
          },
        })),
      ),
  } as unknown as ServiceWorkerContainer;
  return { workers, count: () => registered };
};

/** What a browser used by VeilCore holds, roughly: every kind of entry, in every area. */
const usedBrowser = () => {
  const local = memoryStorage();
  for (const k of [
    'veilcore.holder.v1',
    'veilcore.vault.v1',
    'veilcore.vault.made.v1',
    'veilcore.record-keys.v1',
    'veilcore.attester.v1',
    'veilcore.outbox.v1',
    'veilcore.device-only.v1',
    'veilcore.log-draft.v1',
    'veilcore.unsure.v1',
    'veilcore.sponsor-ticket.v1',
    'veilcore.account-copy.v1',
    'veilcore.account.device.v1',
    'veilcore.deal-outbox.v1.c1.r1',
    'veilcore.held-licenses.v1',
    'veilcore.role.v1',
    'veilcore.lang',
    'something-else',
  ])
    local.setItem(k, `value of ${k}`);
  const session = memoryStorage();
  session.setItem('veilcore.verifier-challenges.v1', 'x');
  session.setItem('veilcore:intake', 'x');
  session.setItem('veilcore:backup-return', '/record/x');
  const db = fakeIdb(['veilcore-offline', 'veilcore.account.v1', 'veilcore.ask.job.v1', 'webllm/model']);
  const cache = fakeCaches(['veilcore-shell-abc', 'veilcore-offline-meta', 'veilcore-zk-0000', 'webllm/wasm']);
  const sw = fakeWorkers(1);
  return {
    local,
    session,
    db,
    cache,
    sw,
    env: { local, session, idb: db.idb, caches: cache.caches, workers: sw.workers },
  };
};

beforeEach(async () => {
  vi.resetModules();
  (await import('./device-wipe')).resetWipeDoneForTests();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Remove VeilCore from this device', () => {
  it('clears local storage, session storage, every database, every cache and the offline worker', async () => {
    const { wipeDevice } = await import('./device-wipe');
    const b = usedBrowser();
    expect(await wipeDevice('remove', b.env)).toEqual({ complete: true, left: [] });
    expect(b.local.length).toBe(0);
    expect(b.session.length).toBe(0);
    expect([...b.db.alive]).toEqual([]);
    expect([...b.cache.alive]).toEqual([]);
    expect(b.sw.count()).toBe(0);
  });

  it('deletes VeilCore’s databases by name where the browser can’t list them', async () => {
    const { wipeDevice, VEILCORE_DATABASES } = await import('./device-wipe');
    const db = fakeIdb([...VEILCORE_DATABASES], { list: false });
    expect((await wipeDevice('remove', { idb: db.idb })).complete).toBe(true);
    expect(db.asked.sort()).toEqual([...VEILCORE_DATABASES].sort());
    expect([...db.alive]).toEqual([]);
  });

  it('names the databases the app really opens', async () => {
    const { VEILCORE_DATABASES } = await import('./device-wipe');
    const { JOB_DB } = await import('../ask-job/store');
    const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
    expect(src('../offline/dating-mirror.ts')).toContain(`const DB_NAME = '${VEILCORE_DATABASES[0]}'`);
    expect(src('./account-key-store.ts')).toContain(`const DB = '${VEILCORE_DATABASES[1]}'`);
    expect(JOB_DB).toBe(VEILCORE_DATABASES[2]);
    // No other database is opened anywhere in the app's code.
    const opened = new Set<string>();
    const walk = (dir: URL) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const u = new URL(e.name + (e.isDirectory() ? '/' : ''), dir);
        if (e.isDirectory()) walk(u);
        else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name))
          for (const m of readFileSync(u, 'utf8').matchAll(/indexedDB\.open\(\s*([A-Za-z_'.-]+)/g)) opened.add(m[1]);
      }
    };
    walk(new URL('../', import.meta.url));
    expect([...opened].sort()).toEqual(['DB_NAME', 'JOB_DB'].sort());
  });

  it('says so when a database is held open by another tab, and finishes the rest', async () => {
    vi.useFakeTimers();
    const { wipeDevice } = await import('./device-wipe');
    const b = usedBrowser();
    const db = fakeIdb(['veilcore-offline', 'veilcore.account.v1'], { blocked: ['veilcore-offline'] });
    const run = wipeDevice('remove', { ...b.env, idb: db.idb });
    await vi.advanceTimersByTimeAsync(5000);
    expect(await run).toEqual({ complete: false, left: ['indexedDB'] });
    expect(b.local.length).toBe(0);
    expect([...b.cache.alive]).toEqual([]);
  });

  it('a browser with no storage at all has nothing to remove, and nothing throws', async () => {
    const { wipeDevice } = await import('./device-wipe');
    expect(await wipeDevice('remove', {})).toEqual({ complete: true, left: [] });
    const blocked = {
      key: () => {
        throw new Error('blocked');
      },
      get length(): number {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(await wipeDevice('remove', { local: blocked })).toEqual({ complete: false, left: ['localStorage'] });
  });
});

describe('Start over', () => {
  it('deletes everything of the old set and keeps only the language and the offline copy', async () => {
    const { wipeDevice } = await import('./device-wipe');
    const b = usedBrowser();
    expect((await wipeDevice('start-over', b.env)).complete).toBe(true);
    expect([...b.local.map.keys()]).toEqual(['veilcore.lang']);
    expect(b.session.length).toBe(0);
    // VeilCore's databases go; one that isn't VeilCore's (the optional Ask model's) stays.
    expect([...b.db.alive]).toEqual(['webllm/model']);
    // The site's own code and public proving files: not this person's, so kept.
    expect(b.cache.alive.size).toBe(4);
    expect(b.sw.count()).toBe(1);
  });

  it('a new set after Start over reuses no key of the old one', async () => {
    const local = memoryStorage();
    vi.stubGlobal('localStorage', local);
    vi.stubGlobal('sessionStorage', memoryStorage());
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    const holder = await import('./holder');
    const vault = await import('./vault');
    const records = await import('./records');
    const oldHolder = holder.holderKey();
    const oldVault = vault.mintVault()!;
    vault.markVaultSealed(); // it sealed something the registry accepted: it used to be kept
    const oldKid = await vault.vaultKidOf(oldVault);
    local.setItem('veilcore.sponsor-ticket.v1', 'old-ticket');
    local.setItem('veilcore.record-keys.v1', JSON.stringify({ 'VEIL-1': { recordSecret: 'old-secret' } }));
    local.setItem('veilcore.unsure.v1', JSON.stringify({ [oldHolder]: { A: {} } }));

    records.startOver();
    expect(holder.holderKeyIfAny()).toBeNull();
    expect(vault.vaultKeyIfAny()).toBeNull();
    const { wipeDevice } = await import('./device-wipe');
    await wipeDevice('start-over', { local });
    // Nothing of the old set is left anywhere in storage.
    const everything = [...local.map.entries()].flat().join('\n');
    for (const old of [oldHolder, oldVault, oldKid, 'old-ticket', 'old-secret']) expect(everything).not.toContain(old);

    // The page reloads: modules start fresh, and the new set makes its own keys.
    vi.resetModules();
    const holder2 = await import('./holder');
    const vault2 = await import('./vault');
    const newHolder = holder2.holderKey();
    const newVault = vault2.mintVault()!;
    expect(newHolder).not.toBe(oldHolder);
    expect(newVault).not.toBe(oldVault);
    expect(await vault2.vaultKidOf(newVault)).not.toBe(oldKid);
  });
});

describe('the run after the reload', () => {
  it('runs again only when this tab asked for it, then says how it went once', async () => {
    const { wipeAndMark, finishWipe, takeWipeDone, resetWipeDoneForTests, WIPE_MARK } = await import('./device-wipe');
    const b = usedBrowser();
    await wipeAndMark('remove', b.env);
    expect(b.session.getItem(WIPE_MARK)).toBe('remove');
    // Something the old page wrote between the wipe and the reload.
    b.local.setItem('veilcore.rev.v1', 'late');
    await finishWipe(b.env);
    expect(b.local.length).toBe(0);
    expect(b.session.getItem(WIPE_MARK)).toBeNull();
    expect(takeWipeDone(b.env)).toEqual({ mode: 'remove', complete: true });
    expect(b.session.length).toBe(0);
    resetWipeDoneForTests();
    expect(takeWipeDone(b.env)).toBeNull();
  });

  it('a link to /removed, or any page load without the mark, deletes nothing', async () => {
    const { finishWipe, takeWipeDone } = await import('./device-wipe');
    const b = usedBrowser();
    await finishWipe(b.env);
    expect(b.local.length).toBe(17);
    expect(b.db.asked).toEqual([]);
    expect(b.cache.alive.size).toBe(4);
    expect(takeWipeDone(b.env)).toBeNull();
    // A mark someone else could set isn't one: only 'remove' or 'start-over' from this tab.
    b.session.setItem('veilcore:wipe', 'everything');
    await finishWipe(b.env);
    expect(b.local.length).toBe(17);
  });

  it('runs before anything else on every page load (main.tsx), from a module with no imports', () => {
    const main = readFileSync(new URL('../main.tsx', import.meta.url), 'utf8');
    const at = main.indexOf('await finishWipe();');
    expect(at).toBeGreaterThan(0);
    expect(at).toBeLessThan(main.indexOf('guardHolderRequests(window);'));
    expect(at).toBeLessThan(main.indexOf('startOffline();'));
    const self = readFileSync(new URL('./device-wipe.ts', import.meta.url), 'utf8');
    expect(self).not.toMatch(/^import /m);
  });
});

describe('no unlocked key file', () => {
  it('holder.ts has no key download, and nothing in the app writes a key file in the clear', async () => {
    const holder = await import('./holder');
    expect('downloadHolderKey' in holder).toBe(false);
    const home = readFileSync(new URL('../components/flow/AppHome.tsx', import.meta.url), 'utf8');
    expect(home).not.toMatch(/downloadHolderKey|veilcore-holder-key\.txt/);
  });
});
