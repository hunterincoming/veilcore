// Removing VeilCore from this device, and Start over's clean break (security review B2, S9).
//
// A phone can be lost or seized, or handed on to the next person. What this browser keeps
// opens records: the holder key, the vault key, record keys, documents kept on this device
// only, drafts and saves waiting to be sent. "Remove VeilCore from this device" deletes all of
// it: every entry in this site's local and session storage, every IndexedDB database, Cache
// Storage, and the offline worker. "Start over" deletes the same storage except the language
// chosen and the offline copy of the site (public code), so the new set reuses nothing of the
// old one: not the holder key, not the vault key the registry sees as `kid` on every sealed row,
// not the fee sponsor's ticket, not a lab's signing key.
//
// What stays: the locked rows at VeilCore's registry (nothing is sent: they come back only with
// a backup or the saved copy), the saved copy itself, and any backup file the person saved.
//
// Both run twice: once here, then again on the next page load before anything else starts
// (main.tsx finishWipe). A timer of the old page that wrote between the wipe and the reload
// is cleared by the second run. The mark that asks for it is in sessionStorage, which only this
// site's own page can set: a link to /removed deletes nothing.
//
// Kept small and with no imports: main.tsx loads it on every page.
// SPDX-License-Identifier: Apache-2.0

export type WipeMode = 'start-over' | 'remove';

/** sessionStorage: a wipe asked for on this tab, to run again after the reload. */
export const WIPE_MARK = 'veilcore:wipe';
/** sessionStorage: a wipe just finished on this tab, and whether every part was cleared. */
export const WIPE_DONE = 'veilcore:wipe-done';

/** The one thing Start over keeps: the language this person reads. */
export const KEPT_ON_START_OVER: readonly string[] = ['veilcore.lang'];

/**
 * The IndexedDB databases the app opens (offline/dating-mirror.ts, account-key-store.ts,
 * ask-job/store.ts JOB_DB; device-wipe.test.ts checks the names). Deleted by name as well as
 * from indexedDB.databases(), which older Safari and Firefox don't have.
 */
export const VEILCORE_DATABASES: readonly string[] = ['veilcore-offline', 'veilcore.account.v1', 'veilcore.ask.job.v1'];

/** What a wipe touches. Each part is optional: a browser without it has nothing there. */
export type WipeEnv = {
  readonly local?: Storage;
  readonly session?: Storage;
  readonly idb?: IDBFactory;
  readonly caches?: CacheStorage;
  readonly workers?: ServiceWorkerContainer;
};

export type WipeArea = 'localStorage' | 'sessionStorage' | 'indexedDB' | 'caches' | 'serviceWorker';

export type WipeResult = {
  /** Every part was cleared. */
  readonly complete: boolean;
  /** The parts that couldn't be, if any. */
  readonly left: readonly WipeArea[];
};

const get = <T>(f: () => T): T | undefined => {
  try {
    return f() ?? undefined;
  } catch {
    return undefined;
  }
};

/** This browser's own storage, caches and workers, each where it exists and isn't blocked. */
export const browserEnv = (): WipeEnv => ({
  local: get(() => localStorage),
  session: get(() => sessionStorage),
  idb: get(() => indexedDB),
  caches: get(() => caches),
  workers: get(() => navigator.serviceWorker),
});

/** Remove every entry but `keep`. True when only those are left. */
export const clearStorage = (s: Storage | undefined, keep: readonly string[] = []): boolean => {
  if (!s) return true;
  try {
    const names: string[] = [];
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i);
      if (k !== null) names.push(k);
    }
    for (const k of names) if (!keep.includes(k)) s.removeItem(k);
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i);
      if (k !== null && !keep.includes(k)) return false;
    }
    return true;
  } catch {
    return false;
  }
};

/** How long one database may take to go before the wipe says it couldn't. */
const DB_WAIT_MS = 4000;

const deleteDb = (idb: IDBFactory, name: string): Promise<boolean> =>
  new Promise((resolve) => {
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };
    // Blocked by a tab still holding it open: the browser deletes it once that tab lets go,
    // and the run after the reload asks again. Said as not done until then.
    const timer = setTimeout(() => done(false), DB_WAIT_MS);
    try {
      const req = idb.deleteDatabase(name);
      req.onsuccess = () => done(true);
      req.onerror = () => done(false);
    } catch {
      done(false);
    }
  });

/**
 * Delete VeilCore's databases: the named ones, and every one the browser lists. Start over keeps
 * a database whose name isn't VeilCore's (none today); Remove deletes every one this site has.
 */
export const deleteDatabases = async (idb: IDBFactory | undefined, mode: WipeMode): Promise<boolean> => {
  if (!idb) return true;
  const names = new Set(VEILCORE_DATABASES);
  try {
    if (typeof idb.databases === 'function')
      for (const d of await idb.databases())
        if (d.name && (mode === 'remove' || d.name.startsWith('veilcore'))) names.add(d.name);
  } catch {
    /* listed by name only */
  }
  const results = await Promise.all([...names].map((n) => deleteDb(idb, n)));
  return results.every(Boolean);
};

/** Delete every Cache Storage entry this site has: its offline copy and the proving files. */
export const deleteCaches = async (c: CacheStorage | undefined): Promise<boolean> => {
  if (!c) return true;
  try {
    for (const k of await c.keys()) await c.delete(k);
    return (await c.keys()).length === 0;
  } catch {
    return false;
  }
};

/** Unregister the offline worker, and any other this site has. */
export const unregisterWorkers = async (w: ServiceWorkerContainer | undefined): Promise<boolean> => {
  if (!w || typeof w.getRegistrations !== 'function') return true;
  try {
    const regs = await w.getRegistrations();
    const out = await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
    return out.every(Boolean);
  } catch {
    return false;
  }
};

/**
 * Delete what VeilCore keeps in this browser (above). Never throws; says which parts it
 * couldn't clear. Sends nothing anywhere.
 */
export const wipeDevice = async (mode: WipeMode, env: WipeEnv = browserEnv()): Promise<WipeResult> => {
  const left: WipeArea[] = [];
  if (mode === 'remove') {
    // The worker first, so it writes nothing more into the caches being deleted.
    if (!(await unregisterWorkers(env.workers))) left.push('serviceWorker');
    if (!(await deleteCaches(env.caches))) left.push('caches');
  }
  if (!(await deleteDatabases(env.idb, mode))) left.push('indexedDB');
  if (!clearStorage(env.local, mode === 'start-over' ? KEPT_ON_START_OVER : [])) left.push('localStorage');
  if (!clearStorage(env.session)) left.push('sessionStorage');
  return { complete: left.length === 0, left };
};

const isMode = (v: unknown): v is WipeMode => v === 'start-over' || v === 'remove';

/**
 * Wipe, then ask for the second run on the next load. The caller reloads the page right after:
 * to /removed for Remove, to /records for Start over.
 */
export const wipeAndMark = async (mode: WipeMode, env: WipeEnv = browserEnv()): Promise<WipeResult> => {
  const result = await wipeDevice(mode, env);
  try {
    env.session?.setItem(WIPE_MARK, mode);
  } catch {
    /* no second run: the first one stands */
  }
  return result;
};

/**
 * On page load (main.tsx), before anything reads storage: the second run of a wipe this tab
 * asked for. Leaves only WIPE_DONE, which the done screen or Home reads once.
 */
export const finishWipe = async (env: WipeEnv = browserEnv()): Promise<void> => {
  const mode = get(() => env.session?.getItem(WIPE_MARK));
  if (!isMode(mode)) return;
  const result = await wipeDevice(mode, env);
  try {
    env.session?.setItem(WIPE_DONE, JSON.stringify({ mode, complete: result.complete }));
  } catch {
    /* the page says nothing about it */
  }
};

let taken: { mode: WipeMode; complete: boolean } | null | undefined;

/** The wipe that just finished on this tab, once: read and forgotten (kept for this page's life). */
export const takeWipeDone = (env: WipeEnv = browserEnv()): { mode: WipeMode; complete: boolean } | null => {
  if (taken !== undefined) return taken;
  taken = null;
  try {
    const raw = env.session?.getItem(WIPE_DONE);
    env.session?.removeItem(WIPE_DONE);
    const v: unknown = raw ? JSON.parse(raw) : null;
    if (v && typeof v === 'object' && isMode((v as { mode?: unknown }).mode))
      taken = { mode: (v as { mode: WipeMode }).mode, complete: (v as { complete?: unknown }).complete === true };
  } catch {
    /* nothing to say */
  }
  return taken;
};

/** For tests: forget what takeWipeDone read. */
export const resetWipeDoneForTests = (): void => {
  taken = undefined;
};
