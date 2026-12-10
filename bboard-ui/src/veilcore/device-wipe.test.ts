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

/** Web Locks for one lock name, shared and exclusive, granted in the order asked, as browsers do. */
const fakeLocks = () => {
  type Mode = 'shared' | 'exclusive';
  type Ask = {
    name: string;
    mode: Mode;
    fn: () => unknown;
    resolve: (v: unknown) => void;
    reject: (e: unknown) => void;
  };
  const held: { mode: Mode; name: string }[] = [];
  const queue: Ask[] = [];
  const pump = () => {
    while (queue.length) {
      const a = queue[0];
      if (a.mode === 'shared' ? held.some((h) => h.mode === 'exclusive') : held.length > 0) return;
      queue.shift();
      const h = { mode: a.mode, name: a.name };
      held.push(h);
      void Promise.resolve()
        .then(a.fn)
        .then(a.resolve, a.reject)
        .finally(() => {
          held.splice(held.indexOf(h), 1);
          pump();
        });
    }
  };
  const request = (name: string, opts: { mode: Mode; signal?: AbortSignal }, fn: () => unknown) =>
    new Promise((resolve, reject) => {
      const a: Ask = { name, mode: opts.mode, fn, resolve, reject };
      queue.push(a);
      opts.signal?.addEventListener('abort', () => {
        const i = queue.indexOf(a);
        if (i >= 0) {
          queue.splice(i, 1);
          reject(new DOMException('given up', 'AbortError'));
        }
      });
      pump();
    });
  const query = () =>
    Promise.resolve({
      held: held.map((h) => ({ ...h })),
      pending: queue.map((a) => ({ name: a.name, mode: a.mode })),
    });
  return { request, query, held };
};

/** A window just big enough for freezeTab and watchForWipe: timers, fetch, storage, a database. */
const fakeWindow = (locks?: ReturnType<typeof fakeLocks>) => {
  const timers = new Map<number, () => void>();
  let next = 1;
  class FakeStorage {
    map = new Map<string, string>();
    getItem(k: string) {
      return this.map.get(k) ?? null;
    }
    setItem(k: string, v: string) {
      this.map.set(k, v);
    }
    removeItem(k: string) {
      this.map.delete(k);
    }
    clear() {
      this.map.clear();
    }
    key(i: number) {
      return [...this.map.keys()][i] ?? null;
    }
    get length() {
      return this.map.size;
    }
  }
  const local = new FakeStorage();
  const session = new FakeStorage();
  const listeners = new Map<string, (e: unknown) => void>();
  const location = { replaced: [] as string[], reloads: 0 };
  const w = {
    setTimeout: (f: () => void) => {
      timers.set(next, f);
      return next++;
    },
    setInterval: (f: () => void) => {
      timers.set(next, f);
      return next++;
    },
    clearTimeout: (id: number) => void timers.delete(id),
    clearInterval: (id: number) => void timers.delete(id),
    fetch: () => Promise.resolve('sent'),
    navigator: { sendBeacon: () => true, ...(locks ? { locks } : {}) },
    Storage: FakeStorage,
    localStorage: local,
    sessionStorage: session,
    indexedDB: { open: () => ({}), deleteDatabase: (name: string) => ({ deleted: name }) },
    addEventListener: (t: string, f: (e: unknown) => void) => void listeners.set(t, f),
    removeEventListener: (t: string) => void listeners.delete(t),
    location: {
      replace: (u: string) => void location.replaced.push(u),
      reload: () => void location.reloads++,
    },
  };
  return { w: w as unknown as Window & typeof globalThis, timers, local, session, listeners, location };
};

/** What one tab keeps in its own session storage while it has the old set open. */
const tabSession = (f: ReturnType<typeof fakeWindow>) => {
  for (const [k, v] of [
    ['veilcore.record-watch.v1', '{"found":{"VEIL-OLD":{}}}'],
    ['veilcore:intake', '{"allowed":["VEIL-OLD"]}'],
    ['veilcore:backup-return', '/record/VEIL-OLD'],
    ['veilcore.verifier-challenges.v1', 'x'],
    ['veilcore.in-app-notice.closed', '1'],
    ['another-site-thing', 'kept'],
  ])
    f.session.map.set(k, v);
};
/** What is left in that tab's session storage at the moment it leaves. */
const atLeave = (f: ReturnType<typeof fakeWindow>) => {
  const seen: string[][] = [];
  const keys = () => seen.push([...f.session.map.keys()]);
  const l = f.w.location as unknown as { replace: (u: string) => void; reload: () => void };
  const [replace, reload] = [l.replace, l.reload];
  l.replace = (u) => (keys(), replace(u));
  l.reload = () => (keys(), reload());
  return seen;
};

describe('other tabs (review of PR 319)', () => {
  it('a frozen tab runs no timer, sends nothing, stores nothing and opens no database', async () => {
    const { freezeTab, isFrozen } = await import('./device-wipe');
    const f = fakeWindow();
    f.w.setInterval(() => undefined, 30_000); // the record sync
    f.w.setTimeout(() => undefined, 5_000); // a stamp retry
    expect(f.timers.size).toBe(2);
    freezeTab(f.w);
    expect(isFrozen()).toBe(true);
    expect(f.timers.size).toBe(0);
    f.w.setTimeout(() => undefined, 10);
    expect(f.timers.size).toBe(0);
    await expect(f.w.fetch('https://registry.invalid/api/records', { method: 'PUT' })).rejects.toThrow(/another tab/);
    expect(f.w.navigator.sendBeacon('x')).toBe(false);
    f.local.setItem('veilcore.holder.v1', 'old');
    expect(f.local.map.size).toBe(0);
    expect(() => f.w.indexedDB.open('veilcore.ask.job.v1')).toThrow();
    // Deleting still works: the wipe goes on.
    f.local.map.set('x', '1');
    f.local.removeItem('x');
    expect(f.local.map.size).toBe(0);
  });

  it('a tab that sees the holder key go stops at once and reloads', async () => {
    const { watchForWipe, isFrozen, STORAGE_WAIT_MS, HOLDER_ENTRY } = await import('./device-wipe');
    const f = fakeWindow();
    const stop = watchForWipe(f.w);
    const onStorage = f.listeners.get('storage')!;
    // Another key changing is nothing.
    onStorage({ key: 'veilcore.role.v1', oldValue: 'a', newValue: null, storageArea: f.local });
    expect(isFrozen()).toBe(false);
    onStorage({ key: HOLDER_ENTRY, oldValue: 'old', newValue: null, storageArea: f.local });
    expect(isFrozen()).toBe(true);
    expect(f.location.reloads).toBe(0);
    // Its own wait still runs, on the timer saved before the freeze; then the page reloads.
    expect(f.timers.size).toBe(1);
    for (const run of f.timers.values()) run();
    expect(f.location.reloads).toBe(1);
    expect(STORAGE_WAIT_MS).toBeLessThan(5_000);
    stop();
  });

  it('the wiping tab tells the others first, and they leave when it is done', async () => {
    const { watchForWipe, announceWipe, isFrozen } = await import('./device-wipe');
    const f = fakeWindow();
    const stop = watchForWipe(f.w);
    // Another tab of the same page: modules loaded afresh, its own tab id.
    vi.resetModules();
    const other = await import('./device-wipe');
    other.announceWipe('wipe', 'remove');
    await new Promise((r) => setTimeout(r, 50));
    expect(isFrozen()).toBe(true);
    expect(f.location.replaced).toEqual([]);
    other.announceWipe('wiped', 'remove');
    await new Promise((r) => setTimeout(r, 50));
    expect(f.location.replaced).toEqual(['/']);
    // Its own messages are not for it.
    announceWipe('wiped', 'start-over');
    await new Promise((r) => setTimeout(r, 50));
    expect(f.location.reloads).toBe(0);
    stop();
  });

  it('the wiping tab deletes nothing until every other tab has stopped (CI run 48536777219)', async () => {
    // The message and the emptied storage reach the other tab by separate ways, in no set order:
    // if the wipe went on at once, a timer there could see its holder key gone before it heard
    // of the wipe, write the old key back and send the old record under it.
    const locks = fakeLocks();
    const b = await import('./device-wipe');
    const fb = fakeWindow(locks);
    const stopB = b.watchForWipe(fb.w);
    vi.resetModules();
    const a = await import('./device-wipe');
    const fa = fakeWindow(locks);
    const stopA = a.watchForWipe(fa.w);
    await a.beginWipe('start-over', fa.w);
    // By the time the wiping tab may delete anything, the other one has stopped.
    expect(b.isFrozen()).toBe(true);
    await expect(fb.w.fetch('https://registry.invalid/api/records', { method: 'PUT' })).rejects.toThrow(/another tab/);
    fb.local.setItem('veilcore.holder.v1', 'old');
    expect(fb.local.map.size).toBe(0);
    // And the wiping tab itself sends nothing from its first step: held, never answered, so no
    // message about it reaches the person before the page moves on.
    const own = await Promise.race([
      fa.w.fetch('https://registry.invalid/api/records', { method: 'PUT' }).then(
        () => 'sent',
        () => 'refused',
      ),
      new Promise((r) => setTimeout(() => r('held'), 30)),
    ]);
    expect(own).toBe('held');
    expect(a.isFrozen()).toBe(false); // its own reset still to do, then it freezes
    stopA();
    stopB();
  });

  it('a tab opened while a wipe waits for or holds the lock stops before the app starts', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const locks = fakeLocks();
    // A tab that hangs: it holds its share and never hears of the wipe, so the wipe waits.
    void locks.request('veilcore-wipe-open', { mode: 'shared' }, () => new Promise(() => undefined));
    const a = await import('./device-wipe');
    const fa = fakeWindow(locks);
    const stopA = a.watchForWipe(fa.w);
    let begun = false;
    void a.beginWipe('start-over', fa.w).then(() => (begun = true));
    await vi.advanceTimersByTimeAsync(10);
    expect(begun).toBe(false);
    // Tab C opens now, while the wipe waits for the lock alone.
    vi.resetModules();
    const c = await import('./device-wipe');
    const fc = fakeWindow(locks);
    const stopC = c.watchForWipe(fc.w);
    await c.wipeChecked();
    expect(c.isFrozen()).toBe(true);
    // The wipe goes on after the hung tab's wait, and holds the lock while it deletes.
    await vi.advanceTimersByTimeAsync(a.OTHERS_WAIT_MS);
    expect(begun).toBe(true);
    vi.resetModules();
    const d = await import('./device-wipe');
    const stopD = d.watchForWipe(fakeWindow(locks).w);
    await d.wipeChecked();
    expect(d.isFrozen()).toBe(true);
    // Done: a tab opened after runs.
    await a.wipeAndMark('start-over', { local: memoryStorage(), session: memoryStorage() });
    vi.resetModules();
    const e = await import('./device-wipe');
    const stopE = e.watchForWipe(fakeWindow(locks).w);
    await e.wipeChecked();
    expect(e.isFrozen()).toBe(false);
    for (const stop of [stopA, stopC, stopD, stopE]) stop();
  });

  it('a tab whose timer runs after the wipe, before it hears of it, writes nothing back and sends nothing', async () => {
    // A phone wakes a background tab: its due timers may run before the message or the storage
    // event about the wipe. The stored key is checked at the moment of use, whatever the order.
    const old = 'ab'.repeat(32);
    const b = await import('./device-wipe');
    const fb = fakeWindow();
    const stop = b.watchForWipe(fb.w);
    vi.stubGlobal('localStorage', fb.local);
    const { holderKey, holderKeyIfAny } = await import('./holder');
    fb.local.setItem('veilcore.holder.v1', old);
    expect(holderKeyIfAny()).toBe(old); // the page has the old set in hand
    // Another tab wipes: the entry goes, and no event has reached this tab yet.
    fb.local.map.clear();
    expect(b.isFrozen()).toBe(false);
    // Its timer writes the old key back and sends the old record under it.
    fb.local.setItem('veilcore.holder.v1', old);
    fb.local.setItem('veilcore.records.v1', '[{"id":"VEIL-OLD"}]');
    expect(fb.local.map.size).toBe(0);
    await expect(
      fb.w.fetch('https://registry.invalid/api/records', { method: 'PUT', headers: { 'x-holder-key': old } }),
    ).rejects.toThrow();
    // Nor under a new key: none is handed out or made.
    expect(holderKeyIfAny()).toBeNull();
    expect(() => holderKey()).toThrow();
    expect(fb.local.map.size).toBe(0);
    // And the tab has stopped, to reload onto what is left.
    expect(b.isFrozen()).toBe(true);
    stop();
  });

  it('a tab that wakes mid change-the-locks can’t store the new keys after a wipe elsewhere', async () => {
    // hand-over.ts switchHere (and backup.ts switchFromChangedKey): forgetHolderKey, then
    // setHolderKey with the new key. Run after another tab's Remove, forgetting must not turn the
    // check off, or the old set would come back under the new key.
    const old = 'ab'.repeat(32);
    const b = await import('./device-wipe');
    const fb = fakeWindow();
    fb.local.setItem('veilcore.holder.v1', old);
    const stop = b.watchForWipe(fb.w);
    vi.stubGlobal('localStorage', fb.local);
    const { forgetHolderKey, setHolderKey } = await import('./holder');
    fb.local.map.clear(); // Remove in another tab; nothing has reached this one yet
    expect(() => forgetHolderKey()).not.toThrow();
    expect(() => setHolderKey('cd'.repeat(32))).toThrow();
    expect(fb.local.map.size).toBe(0);
    expect(b.isFrozen()).toBe(true);
    stop();
  });

  it('the wiping tab’s own Start over forgets its key without stopping, and the wipe goes on', async () => {
    const old = 'ab'.repeat(32);
    const a = await import('./device-wipe');
    const fa = fakeWindow(fakeLocks());
    fa.local.setItem('veilcore.holder.v1', old);
    const stop = a.watchForWipe(fa.w);
    vi.stubGlobal('localStorage', fa.local);
    const { forgetHolderKey } = await import('./holder');
    await a.beginWipe('start-over', fa.w);
    forgetHolderKey(); // startOver(), in WipeDialog
    expect(a.isFrozen()).toBe(false);
    expect(fa.local.map.has('veilcore.holder.v1')).toBe(false);
    a.freezeTab(fa.w);
    const done = await a.wipeAndMark('start-over', { local: memoryStorage(), session: memoryStorage() });
    expect(done.complete).toBe(true);
    a.endWipe();
    stop();
  });

  it('no request at all leaves a tab whose key went, with the key or without (a /call names the set in its body)', async () => {
    const b = await import('./device-wipe');
    const fb = fakeWindow();
    fb.local.setItem('veilcore.holder.v1', 'ab'.repeat(32));
    const stop = b.watchForWipe(fb.w);
    fb.local.map.clear();
    await expect(
      fb.w.fetch('https://registry.invalid/call', { method: 'POST', body: '{"path":"/account-copy"}' }),
    ).rejects.toThrow();
    expect(b.isFrozen()).toBe(true);
    stop();
  });

  it('a first visit with no key sends as ever', async () => {
    const b = await import('./device-wipe');
    const fb = fakeWindow();
    const stop = b.watchForWipe(fb.w);
    await expect(fb.w.fetch('https://registry.invalid/call', { method: 'POST' })).resolves.toBe('sent');
    fb.local.setItem('veilcore.lang', 'de');
    expect(fb.local.map.get('veilcore.lang')).toBe('de');
    expect(b.isFrozen()).toBe(false);
    stop();
  });

  it('a tab that wakes after a wipe and a new first record leaves the new key where it is', async () => {
    // Change the locks asleep in this tab; Start over in another, then a first record there makes
    // a new key. This tab's forgetHolderKey must not delete it: a new set has no backup yet.
    const old = 'ab'.repeat(32);
    const next = 'cd'.repeat(32);
    const b = await import('./device-wipe');
    const fb = fakeWindow();
    fb.local.setItem('veilcore.holder.v1', old);
    const stop = b.watchForWipe(fb.w);
    vi.stubGlobal('localStorage', fb.local);
    const { forgetHolderKey } = await import('./holder');
    fb.local.map.clear(); // the wipe
    fb.local.map.set('veilcore.holder.v1', next); // the next set's first record
    forgetHolderKey();
    expect(fb.local.map.get('veilcore.holder.v1')).toBe(next);
    expect(b.isFrozen()).toBe(true);
    stop();
  });

  it('a tab whose key went removes or clears nothing of VeilCore’s, and deletes no database', async () => {
    // forgetAccountOnThisDevice and the like, run late in the same change of locks.
    const b = await import('./device-wipe');
    const fb = fakeWindow();
    fb.local.setItem('veilcore.holder.v1', 'ab'.repeat(32));
    const stop = b.watchForWipe(fb.w);
    fb.local.map.clear();
    const now = new Map([
      ['veilcore.holder.v1', 'cd'.repeat(32)],
      ['veilcore.account.v1', 'the next set’s copy'],
      ['veilcore:passkey-copy', 'its passkey'],
    ]);
    for (const [k, v] of now) fb.local.map.set(k, v);
    fb.local.removeItem('veilcore.account.v1');
    fb.local.removeItem('veilcore:passkey-copy');
    fb.local.clear();
    expect(() => fb.w.indexedDB.deleteDatabase('veilcore.account.v1')).toThrow();
    expect(fb.local.map).toEqual(now);
    expect(b.isFrozen()).toBe(true);
    stop();
  });

  it('the wipe itself still removes everything: the wiping tab, and its reload’s second run', async () => {
    const old = 'ab'.repeat(32);
    const a = await import('./device-wipe');
    const fa = fakeWindow(fakeLocks());
    for (const [k, v] of [
      ['veilcore.holder.v1', old],
      ['veilcore.vault.v1', 'v'],
      ['veilcore.lang', 'de'],
    ])
      fa.local.setItem(k, v);
    const stop = a.watchForWipe(fa.w);
    vi.stubGlobal('localStorage', fa.local);
    const { forgetHolderKey } = await import('./holder');
    await a.beginWipe('start-over', fa.w);
    forgetHolderKey(); // startOver()
    a.freezeTab(fa.w);
    const session = memoryStorage();
    const done = await a.wipeAndMark('start-over', { local: fa.local as unknown as Storage, session });
    expect(done.complete).toBe(true);
    expect([...fa.local.map.keys()]).toEqual(['veilcore.lang']);
    expect(fa.w.indexedDB.deleteDatabase('veilcore-offline')).toEqual({ deleted: 'veilcore-offline' });
    a.endWipe();
    stop();
    // The reload: a key a late tab wrote back is there when the page opens; the second run clears it.
    vi.resetModules();
    const r = await import('./device-wipe');
    const fr = fakeWindow(fakeLocks());
    fr.local.setItem('veilcore.holder.v1', old);
    fr.local.setItem('veilcore.lang', 'de');
    const stopR = r.watchForWipe(fr.w);
    await r.finishWipe({ local: fr.local as unknown as Storage, session });
    expect([...fr.local.map.keys()]).toEqual(['veilcore.lang']);
    expect(r.isFrozen()).toBe(false);
    stopR();
  });

  it('a tab that stops for a wipe removes its own VeilCore session entries before it leaves', async () => {
    // The wipe clears only the wiping tab's session storage; this tab's own outlives its reload.
    const b = await import('./device-wipe');
    const fb = fakeWindow();
    fb.local.setItem('veilcore.holder.v1', 'ab'.repeat(32));
    tabSession(fb);
    const seen = atLeave(fb);
    const stop = b.watchForWipe(fb.w);
    vi.resetModules();
    const other = await import('./device-wipe');
    other.announceWipe('wipe', 'remove');
    await new Promise((r) => setTimeout(r, 50));
    expect(b.isFrozen()).toBe(true);
    fb.local.map.clear(); // the wipe, while this tab waits: its key went, and the guards are on
    other.announceWipe('wiped', 'remove');
    await new Promise((r) => setTimeout(r, 50));
    expect(fb.location.replaced).toEqual(['/']);
    // Gone before the page moved on; another site's entry in the same tab stays.
    expect(seen).toEqual([['another-site-thing']]);
    stop();
  });

  it('a tab that only sees its holder key go clears them too, before its reload', async () => {
    const b = await import('./device-wipe');
    const fb = fakeWindow();
    fb.local.setItem('veilcore.holder.v1', 'ab'.repeat(32));
    tabSession(fb);
    const seen = atLeave(fb);
    const stop = b.watchForWipe(fb.w);
    fb.local.map.clear();
    fb.listeners.get('storage')!({
      key: b.HOLDER_ENTRY,
      oldValue: 'ab'.repeat(32),
      newValue: null,
      storageArea: fb.local,
    });
    for (const run of fb.timers.values()) run();
    expect(seen).toEqual([['another-site-thing']]);
    stop();
  });

  it('a tab whose key was replaced elsewhere (a restore, a change of the locks, a new set) clears them too', async () => {
    // A wipe then a first record, and a restore, leave the same thing behind: another key than
    // the one in hand. The tab can't tell them apart, and its entries are the old set's either way.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const b = await import('./device-wipe');
    const fb = fakeWindow();
    fb.local.setItem('veilcore.holder.v1', 'ab'.repeat(32));
    tabSession(fb);
    const seen = atLeave(fb);
    const stop = b.watchForWipe(fb.w);
    fb.local.map.set('veilcore.holder.v1', 'cd'.repeat(32));
    await expect(fb.w.fetch('https://registry.invalid/api/records')).rejects.toThrow();
    expect(b.isFrozen()).toBe(true);
    for (const run of fb.timers.values()) run();
    expect(seen).toEqual([['another-site-thing']]);
    // The new set's key is left where it is.
    expect(fb.local.map.get('veilcore.holder.v1')).toBe('cd'.repeat(32));
    stop();
  });

  it('a tab opened mid-wipe clears what it was opened with, before it reloads', async () => {
    // A duplicated tab starts with a copy of the other tab's session storage.
    const locks = fakeLocks();
    const a = await import('./device-wipe');
    const fa = fakeWindow(locks);
    const stopA = a.watchForWipe(fa.w);
    await a.beginWipe('start-over', fa.w);
    vi.resetModules();
    const c = await import('./device-wipe');
    const fc = fakeWindow(locks);
    tabSession(fc);
    const seen = atLeave(fc);
    const stopC = c.watchForWipe(fc.w);
    await c.wipeChecked();
    a.endWipe();
    await new Promise((r) => setTimeout(r, 20));
    expect(seen).toEqual([['another-site-thing']]);
    stopA();
    stopC();
  });

  it('a tab that is still running keeps its session entries', async () => {
    const b = await import('./device-wipe');
    const fb = fakeWindow();
    fb.local.setItem('veilcore.holder.v1', 'ab'.repeat(32));
    tabSession(fb);
    const stop = b.watchForWipe(fb.w);
    fb.listeners.get('storage')!({ key: 'veilcore.role.v1', oldValue: 'a', newValue: null, storageArea: fb.local });
    expect(b.isFrozen()).toBe(false);
    expect(fb.session.map.size).toBe(6);
    stop();
  });

  it('a tab whose own holder key changes in this tab keeps going', async () => {
    const b = await import('./device-wipe');
    const fb = fakeWindow();
    const stop = b.watchForWipe(fb.w);
    vi.stubGlobal('localStorage', fb.local);
    const { holderKey, setHolderKey, forgetHolderKey, holderKeyIfAny } = await import('./holder');
    const first = holderKey();
    setHolderKey('cd'.repeat(32)); // a backup restored here
    expect(holderKeyIfAny()).toBe('cd'.repeat(32));
    forgetHolderKey(); // Start over here
    expect(holderKey()).not.toBe(first);
    expect(b.isFrozen()).toBe(false);
    stop();
  });

  it('a tab that never stops holds the wipe up for OTHERS_WAIT_MS, no longer', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const locks = fakeLocks();
    // A tab that holds its share and never hears of the wipe (hung).
    void locks.request('veilcore-wipe-open', { mode: 'shared' }, () => new Promise(() => undefined));
    const { beginWipe, OTHERS_WAIT_MS } = await import('./device-wipe');
    const fa = fakeWindow(locks);
    let done = false;
    void beginWipe('remove', fa.w).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(OTHERS_WAIT_MS - 100);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(done).toBe(true);
    expect(OTHERS_WAIT_MS).toBeLessThanOrEqual(5_000);
  });

  it('every page listens from the start (main.tsx), and the dialog announces, resets, then freezes', () => {
    const main = readFileSync(new URL('../main.tsx', import.meta.url), 'utf8');
    expect(main.indexOf('watchForWipe();')).toBeGreaterThan(0);
    expect(main.indexOf('watchForWipe();')).toBeLessThan(main.indexOf('await finishWipe();'));
    const dialog = readFileSync(new URL('../components/flow/WipeDialog.tsx', import.meta.url), 'utf8');
    const go = dialog.slice(dialog.indexOf('const go = async'));
    const order = [
      'await beginWipe(mode)',
      'startOver()',
      'freezeTab()',
      'await wipeAndMark(mode)',
      '} finally {',
      'endWipe();',
      'location.replace',
    ].map((s) => go.indexOf(s));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // The lock is let go in a finally around every step, so a failed step can't keep it.
    expect(go.indexOf('try {')).toBeLessThan(go.indexOf('await beginWipe(mode)'));
  });

  it('a page opened while another tab wipes draws nothing (main.tsx)', () => {
    const main = readFileSync(new URL('../main.tsx', import.meta.url), 'utf8');
    const at = main.indexOf('if (isFrozen()) await new Promise<never>(() => undefined);');
    expect(at).toBeGreaterThan(main.indexOf('await wipeChecked();'));
    expect(at).toBeLessThan(main.indexOf('ReactDOM.createRoot('));
  });

  it('the wiping tab’s requests stay held after it freezes, never refused in words', async () => {
    const a = await import('./device-wipe');
    const fa = fakeWindow(fakeLocks());
    const stop = a.watchForWipe(fa.w);
    await a.beginWipe('start-over', fa.w);
    a.freezeTab(fa.w);
    const own = await Promise.race([
      fa.w.fetch('https://registry.invalid/api/records').then(
        () => 'sent',
        () => 'refused',
      ),
      new Promise((r) => setTimeout(() => r('held'), 30)),
    ]);
    expect(own).toBe('held');
    a.endWipe();
    stop();
  });

  it('a timer that runs after the wipe can’t open a database: no fresh copy of the old key or records', async () => {
    // The offline worker's copy (dating-mirror.ts) and Ask's jobs are written to IndexedDB, not
    // through holder.ts. A database made afresh after the wipe would keep the old key, and the
    // wipe's second run is only on the wiping tab.
    const old = 'ab'.repeat(32);
    const b = await import('./device-wipe');
    const fb = fakeWindow();
    fb.local.setItem('veilcore.holder.v1', old); // the page opens with the set
    const stop = b.watchForWipe(fb.w);
    fb.local.map.clear(); // wiped in another tab; nothing has reached this one yet
    expect(() => fb.w.indexedDB.open('veilcore-offline')).toThrow();
    expect(b.isFrozen()).toBe(true);
    stop();
  });

  it('a database opens as ever while the stored key is the one in hand', async () => {
    const b = await import('./device-wipe');
    const fb = fakeWindow();
    fb.local.setItem('veilcore.holder.v1', 'ab'.repeat(32));
    const stop = b.watchForWipe(fb.w);
    expect(fb.w.indexedDB.open('veilcore-offline')).toEqual({});
    expect(b.isFrozen()).toBe(false);
    stop();
  });

  it('a tab opened mid-wipe waits on the lock, and reloads once, when the wipe lets go', async () => {
    const locks = fakeLocks();
    const a = await import('./device-wipe');
    const fa = fakeWindow(locks);
    const stopA = a.watchForWipe(fa.w);
    await a.beginWipe('start-over', fa.w);
    vi.resetModules();
    const c = await import('./device-wipe');
    const fc = fakeWindow(locks);
    const stopC = c.watchForWipe(fc.w);
    await c.wipeChecked();
    expect(c.isFrozen()).toBe(true);
    await new Promise((r) => setTimeout(r, 20));
    // No clock: nothing set to reload it every few seconds while the wipe runs.
    expect(fc.timers.size).toBe(0);
    expect(fc.location.reloads).toBe(0);
    a.endWipe();
    await new Promise((r) => setTimeout(r, 20));
    expect(fc.location.reloads).toBe(1);
    stopA();
    stopC();
  });

  it('a browser that never says whether a wipe is under way doesn’t hold the page up', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const locks = { ...fakeLocks(), query: () => new Promise<never>(() => undefined) };
    const c = await import('./device-wipe');
    const fc = fakeWindow(locks);
    const stop = c.watchForWipe(fc.w);
    let done = false;
    void c.wipeChecked().then(() => (done = true));
    await vi.advanceTimersByTimeAsync(c.CHECK_WAIT_MS + 10);
    expect(done).toBe(true);
    expect(c.isFrozen()).toBe(false);
    stop();
  });

  it('Ask’s job store lets go of its database when another tab deletes it', async () => {
    let db: { close: () => void; onversionchange: null | (() => void); closed: boolean } | undefined;
    let opens = 0;
    vi.stubGlobal('indexedDB', {
      open: () => {
        opens++;
        const req: { result?: unknown; onsuccess?: () => void; onupgradeneeded?: () => void } = {};
        db = {
          closed: false,
          onversionchange: null,
          close() {
            this.closed = true;
          },
        };
        const tx = {
          objectStore: () => ({
            getAll: () => {
              const r: { result: unknown[]; onsuccess?: () => void } = { result: [] };
              setTimeout(() => r.onsuccess?.(), 0);
              return r;
            },
          }),
        };
        Object.assign(db, { transaction: () => tx, objectStoreNames: { contains: () => true } });
        req.result = db;
        setTimeout(() => req.onsuccess?.(), 0);
        return req;
      },
    });
    const { idbBackend } = await import('../ask-job/store');
    const store = idbBackend();
    await store.all();
    expect(opens).toBe(1);
    const first = db!;
    first.onversionchange?.();
    expect(first.closed).toBe(true);
    // The next use opens it afresh.
    await store.all();
    expect(opens).toBe(2);
  });
});
