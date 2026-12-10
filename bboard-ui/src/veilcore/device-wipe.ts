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
// Other VeilCore tabs (security review of PR 319): each keeps the old set in memory, with timers
// that save it (the record sync, the Ask job runner, the date-stamp retries). Left running, one
// could write the old set back, or send old record ids under the new holder key. So the wiping
// tab says so first on a BroadcastChannel, and every other tab stops at once (freezeTab: its
// timers cleared, nothing more sent, stored or opened) and reloads when the wipe is done. A
// browser without BroadcastChannel still tells them, by the holder key's entry going (the
// `storage` event). The wiping tab stops its own timers the same way, after its own reset.
// Session storage is each tab's own and outlives a reload, so a stopped tab removes its own
// VeilCore entries (record-watch findings, an intake request, the backup return page) just before
// it reloads (clearOwnSession).
//
// The wiping tab deletes nothing until the others have stopped. The message and the emptied
// storage reach another tab by separate ways, in no set order: a tab could see its holder key
// gone before it heard of the wipe, and a timer of its own could run in between, writing the old
// key back and sending the old record under it (CI run 48536777219). So every tab holds a shared
// Web Lock while it runs and lets go only once it has stopped (freezeTab); the wiping tab asks
// for that lock alone and goes on once it has it, or after OTHERS_WAIT_MS for a tab that hangs.
// It keeps that lock until the wipe is done, and a tab opened meanwhile sees it (Web Locks
// query) and stops before the app starts (wipeChecked). From its first step the wiping tab sends
// nothing itself: its requests are held, never answered, so no message about them reaches anyone.
//
// A tab that hangs, or sleeps in the background (a phone), may wake after the wipe and run its
// due timers before it hears of it. So the holder key is checked at the moment of use (holder.ts,
// and the guards below): before this page reads it, stores anything of VeilCore's, opens a
// database or sends any request, it looks again at the stored key. Missing, or not the key this
// page has in hand, means the set was wiped or replaced elsewhere: the tab stops and reloads, and
// what it was doing is not done, whatever order the browser tells it things in.
//
// Kept small and with no imports: main.tsx loads it on every page.
// SPDX-License-Identifier: Apache-2.0

export type WipeMode = 'start-over' | 'remove';

const isMode = (v: unknown): v is WipeMode => v === 'start-over' || v === 'remove';

// ---- this tab stops (freezeTab) ---------------------------------------------------------------

type Saved = { readonly setTimeout: typeof setTimeout; readonly clearTimeout: typeof clearTimeout };
let saved: Saved | undefined;
let frozen = false;
/** While true, a frozen tab may still store (the wipe's own marks). */
let allow = false;
/** This is the wiping tab: its requests are held, never answered (stopSending). */
let holdOwn = false;

/** A timer that still runs once this tab is frozen (the wipe's own waits, and the reload). */
const later = (f: () => void, ms: number): ReturnType<typeof setTimeout> => (saved?.setTimeout ?? setTimeout)(f, ms);

/** Store, even in a frozen tab: the wipe's own marks. */
const storeAnyway = (s: Storage | undefined, k: string, v: string): void => {
  allow = true;
  try {
    s?.setItem(k, v);
  } finally {
    allow = false;
  }
};

/** Whether this tab has stopped for a wipe. */
export const isFrozen = (): boolean => frozen;

const STOPPED = 'VeilCore was reset in another tab: this page sends and keeps nothing more.';

/**
 * Stop everything this page would still do with the old set: every timer and interval is
 * cleared and no new one starts, no request goes out, nothing more is stored in local or
 * session storage, and no database is opened. The page is then reloaded (watchForWipe) or
 * moved on (WipeDialog). Deleting still works. Never throws.
 */
export const freezeTab = (w: Window & typeof globalThis = window): void => {
  if (frozen) return;
  frozen = true;
  try {
    saved = { setTimeout: w.setTimeout.bind(w), clearTimeout: w.clearTimeout.bind(w) };
    // Timer ids count up from 1 in every browser: clear every one made so far.
    const top = Number(w.setTimeout(() => undefined, 0));
    for (let i = 1; i <= top; i++) {
      w.clearTimeout(i);
      w.clearInterval(i);
    }
    w.setTimeout = (() => 0) as unknown as typeof setTimeout;
    w.setInterval = (() => 0) as unknown as typeof setInterval;
  } catch {
    /* timers stay: what they try below is refused */
  }
  stopSending(w);
  try {
    const proto = w.Storage.prototype;
    const set = Object.getOwnPropertyDescriptor(proto, 'setItem')?.value as
      | ((this: Storage, k: string, v: string) => void)
      | undefined;
    proto.setItem = function (this: Storage, k: string, v: string) {
      if (allow) set?.call(this, k, v);
    };
  } catch {
    /* no storage */
  }
  try {
    if (w.indexedDB)
      Object.defineProperty(w.indexedDB, 'open', {
        value: () => {
          throw new DOMException(STOPPED, 'InvalidStateError');
        },
        configurable: true,
      });
  } catch {
    /* no databases */
  }
  // Stopped: a tab wiping may go on now (othersStopped).
  letGoOfOpenLock();
};

/**
 * No request leaves this page from now on, and no beacon. A stopped tab's requests are refused
 * (it reloads); the wiping tab's own are held, never answered, so nothing on it says anything
 * about them before it moves on (WipeDialog). Never throws.
 */
const stopSending = (w: Window & typeof globalThis, own = false): void => {
  // Once the wiping tab holds its requests, its freeze later keeps holding them.
  if (own) holdOwn = true;
  try {
    w.fetch = holdOwn ? () => new Promise<Response>(() => undefined) : () => Promise.reject(new TypeError(STOPPED));
  } catch {
    /* nothing to refuse */
  }
  try {
    if (w.navigator && 'sendBeacon' in w.navigator)
      Object.defineProperty(w.navigator, 'sendBeacon', { value: () => false, configurable: true });
  } catch {
    /* no beacon */
  }
};

// ---- the wiping tab waits for the others (othersStopped) --------------------------------------

/** The Web Lock every running VeilCore tab holds, shared, until it has stopped for a wipe. */
export const OPEN_LOCK = 'veilcore-wipe-open';
/** How long the wiping tab waits for every other tab to stop before it goes on anyway. */
export const OTHERS_WAIT_MS = 3_000;
/** A browser without Web Locks: how long the wiping tab gives the others to hear of the wipe. */
export const NO_LOCKS_WAIT_MS = 300;

type LockMode = 'shared' | 'exclusive';
type LockInfo = { readonly name?: string; readonly mode?: LockMode };
type Locks = {
  request: (name: string, options: { mode: LockMode; signal?: AbortSignal }, fn: () => unknown) => Promise<unknown>;
  query?: () => Promise<{ readonly held?: readonly LockInfo[]; readonly pending?: readonly LockInfo[] }>;
};

const locksOf = (w: Window & typeof globalThis): Locks | undefined => {
  try {
    const l = (w.navigator as unknown as { locks?: Locks } | undefined)?.locks;
    return l && typeof l.request === 'function' ? l : undefined;
  } catch {
    return undefined;
  }
};

/** Lets go of this tab's share of OPEN_LOCK; set while it holds one. */
let letGo: (() => void) | undefined;
let tookOpenLock = false;

/** This tab is running: take a share of OPEN_LOCK, kept until it stops. Never throws. */
const holdOpenLock = (w: Window & typeof globalThis): void => {
  if (tookOpenLock || frozen) return;
  const locks = locksOf(w);
  if (!locks) return;
  tookOpenLock = true;
  const held = new Promise<void>((resolve) => (letGo = resolve));
  try {
    locks.request(OPEN_LOCK, { mode: 'shared' }, () => held).catch(() => undefined);
  } catch {
    /* no lock: the wiping tab waits for nobody here */
  }
};

const letGoOfOpenLock = (): void => {
  letGo?.();
  letGo = undefined;
};

/** Lets go of OPEN_LOCK held alone by the wiping tab; set while it holds it. */
let endWipeLock: (() => void) | undefined;
/** Withdraws the wiping tab's request for OPEN_LOCK while it still waits (a tab that hangs). */
let withdrawWipeLock: (() => void) | undefined;
let wipeOver = false;

/** The wipe is done: tabs opened from now on may run. */
const releaseWipeLock = (): void => {
  wipeOver = true;
  endWipeLock?.();
  endWipeLock = undefined;
  withdrawWipeLock?.();
  withdrawWipeLock = undefined;
};

/**
 * Resolves once every other VeilCore tab has stopped (each let go of its share of OPEN_LOCK), or
 * after OTHERS_WAIT_MS for one that hangs: it was told, and the holder key going stops it too.
 * Never throws.
 */
const othersStopped = async (w: Window & typeof globalThis): Promise<void> => {
  const locks = locksOf(w);
  if (!locks) {
    await new Promise<void>((resolve) => later(resolve, NO_LOCKS_WAIT_MS));
    return;
  }
  // This tab's own share first, or it would wait for itself.
  letGoOfOpenLock();
  const ac = typeof AbortController === 'function' ? new AbortController() : undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let gotIt: () => void = () => undefined;
  const got = new Promise<void>((resolve) => (gotIt = resolve));
  withdrawWipeLock = () => ac?.abort();
  try {
    await Promise.race([
      got,
      // Held, or still asked for, until the wipe is done (wipeAndMark): either way a tab opened
      // meanwhile sees it (wipeChecked). Withdrawn then if never given: that refusal is nothing
      // to report.
      locks
        .request(OPEN_LOCK, { mode: 'exclusive', ...(ac ? { signal: ac.signal } : {}) }, () => {
          if (wipeOver) return undefined;
          gotIt();
          return new Promise<void>((resolve) => (endWipeLock = resolve));
        })
        .catch(() => undefined),
      new Promise<void>((resolve) => {
        timer = later(resolve, OTHERS_WAIT_MS);
      }),
    ]);
  } catch {
    /* refused or given up: the wipe goes on */
  } finally {
    if (timer !== undefined) (saved?.clearTimeout ?? clearTimeout)(timer);
  }
};

// ---- other tabs (announceWipe, watchForWipe) --------------------------------------------------

/** The channel every VeilCore tab listens on for a wipe. */
export const WIPE_CHANNEL = 'veilcore-wipe';
/** The holder key's entry (holder.ts): when it goes, the set this tab shows is gone. */
export const HOLDER_ENTRY = 'veilcore.holder.v1';
/** How long a tab told of a wipe waits for "done" before it reloads anyway. */
export const WIPE_WAIT_MS = 15_000;
/** How long a tab that only saw the holder key go waits for the wipe to finish before it reloads. */
export const STORAGE_WAIT_MS = 2_000;

/** This tab, so it never answers its own messages. */
const TAB = Math.random().toString(36).slice(2) + Date.now().toString(36);

type WipeMessage = { readonly type: 'wipe' | 'wiped'; readonly mode: WipeMode; readonly from: string };

/** Tell every other VeilCore tab: a wipe is starting ('wipe'), or done ('wiped'). Never throws. */
export const announceWipe = (type: WipeMessage['type'], mode: WipeMode): void => {
  try {
    const c = new BroadcastChannel(WIPE_CHANNEL);
    c.postMessage({ type, mode, from: TAB } satisfies WipeMessage);
    c.close();
  } catch {
    /* no BroadcastChannel: the other tabs see the holder key go instead */
  }
};

/**
 * What this tab alone keeps in sessionStorage for VeilCore (privacy-and-data-terms.md: record-watch
 * findings, an intake request, the page to go back to after a backup, notices closed): every entry
 * whose name starts with this. The wipe clears only the wiping tab's own session storage, and a
 * tab's session storage outlives its reload, so a stopped tab clears its own before it reloads.
 */
export const OWN_PREFIX = 'veilcore';

/**
 * Remove this tab's VeilCore entries from sessionStorage, and nothing else of the site's. Runs in a
 * stopped tab whose key went, so the guards above let it through (`allow`). Never throws.
 */
export const clearOwnSession = (w: Window & typeof globalThis): void => {
  let s: Storage | undefined;
  try {
    s = w.sessionStorage;
  } catch {
    return; // no session storage: nothing kept
  }
  if (!s) return;
  allow = true;
  try {
    const names: string[] = [];
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i);
      if (k !== null && k.startsWith(OWN_PREFIX)) names.push(k);
    }
    for (const k of names)
      try {
        s.removeItem(k);
      } catch {
        /* the next one still goes */
      }
  } catch {
    /* can't be listed: kept until the tab closes, as before */
  } finally {
    allow = false;
  }
};

const leave = (w: Window & typeof globalThis, mode: WipeMode): void => {
  // Whatever stopped this tab (a wipe, or its key replaced by a restore or a change of the locks
  // in another tab), the set this tab's session entries were about is no longer the one here. A
  // tab can't tell a wipe followed by a new first record from a restore (the stored key is a new
  // one either way), so it clears on every stop, not only on the wipe's message.
  clearOwnSession(w);
  try {
    // After Remove there is nothing of VeilCore to show: the home page. After Start over, this
    // page again, read afresh from the new, empty set.
    if (mode === 'remove') w.location.replace('/');
    else w.location.reload();
  } catch {
    /* nothing more to do */
  }
};

// ---- the holder key, checked at the moment of use (holderStillOurs) ---------------------------

/** The holder key this page has in hand: the last one holder.ts read or stored here. */
let inHand: string | null = null;
/** The window watchForWipe guards; none in unit tests of other modules (then nothing is checked). */
let guarded: (Window & typeof globalThis) | undefined;
/** Stop and reload this tab (watchForWipe). */
let stopHere: ((mode: WipeMode, after: number) => void) | undefined;

/** holder.ts: the key this page now has in hand (null once it forgets it). */
export const noteHolder = (k: string | null): void => {
  inHand = k;
};

/** The key this page has in hand is no longer the one stored: wiped or replaced in another tab. */
const holderGone = (w: Window & typeof globalThis): boolean => {
  if (inHand === null) return false;
  try {
    return w.localStorage.getItem(HOLDER_ENTRY) !== inHand;
  } catch {
    return false; // storage can't be read: holder.ts keeps a session-only key, nothing to compare
  }
};

/** The set was wiped or replaced elsewhere: this tab stops now and reloads onto what is left. */
const holderLost = (): void => {
  if (stopHere) stopHere('start-over', STORAGE_WAIT_MS);
  else if (guarded) freezeTab(guarded);
};

/**
 * Before this page uses the holder key (holder.ts): whether it may. Not when this tab has stopped
 * for a wipe, nor when the stored key is gone or another than the one this page has in hand: then
 * the tab stops and reloads. Always true where watchForWipe isn't running (unit tests).
 */
export const holderStillOurs = (): boolean => {
  if (!guarded) return true;
  if (frozen) return false;
  if (!holderGone(guarded)) return true;
  holderLost();
  return false;
};

/** What holder.ts says when it won't hand out a key: the tab has stopped and reloads. */
export const WIPE_STOPPED = STOPPED;

/**
 * The same check where the old set could leave this page by another way than holder.ts: nothing
 * of VeilCore's is stored in localStorage, no database is opened and no request is sent, once the
 * stored key is gone or replaced under this page. Never throws.
 */
const guardHolderUse = (w: Window & typeof globalThis): void => {
  guarded = w;
  // A page that opens with a set has it in hand from the start, read through holder.ts or not
  // (the Ask job runner, the offline copy): a wipe elsewhere stops it as soon as it uses either.
  if (inHand === null)
    try {
      inHand = w.localStorage.getItem(HOLDER_ENTRY);
    } catch {
      /* storage can't be read: nothing to compare */
    }
  // Nor is a database opened: one could be made afresh with the old key or records in it (the
  // offline worker's copy, offline/dating-mirror.ts; Ask's jobs), which nothing would delete.
  try {
    const idb = w.indexedDB as IDBFactory | undefined;
    if (idb) {
      const open = idb.open.bind(idb);
      Object.defineProperty(idb, 'open', {
        value: (name: string, version?: number) => {
          if (holderGone(w)) {
            holderLost();
            throw new DOMException(STOPPED, 'InvalidStateError');
          }
          return open(name, version);
        },
        configurable: true,
        writable: true,
      });
      // Nor deleted: by then it may be the next set's.
      const drop = typeof idb.deleteDatabase === 'function' ? idb.deleteDatabase.bind(idb) : undefined;
      if (drop)
        Object.defineProperty(idb, 'deleteDatabase', {
          value: (name: string) => {
            if (holderGone(w)) {
              holderLost();
              throw new DOMException(STOPPED, 'InvalidStateError');
            }
            return drop(name);
          },
          configurable: true,
          writable: true,
        });
    }
  } catch {
    /* no databases */
  }
  // Nothing of VeilCore's is stored, removed or cleared in localStorage: what is there by then may
  // be the next set's (its key, its account copy's entries). The wipe itself still clears: the
  // wiping tab has let go of its key first (startOver), and its reload's second run has none.
  try {
    const proto = w.Storage.prototype;
    const isLocal = (s: Storage): boolean => {
      try {
        return s === w.localStorage;
      } catch {
        return false;
      }
    };
    /** Refused (and the tab stops) when it would touch this page's VeilCore entries after the key went. */
    const refuse = (s: Storage, k: string | null): boolean => {
      // `allow`: the stop's own cleanup (clearOwnSession) and the wipe's own marks go through.
      if (allow || !isLocal(s) || (k !== null && !String(k).startsWith(OWN_PREFIX)) || !holderGone(w)) return false;
      holderLost();
      return true;
    };
    const own = <T>(name: string) => Object.getOwnPropertyDescriptor(proto, name)?.value as T | undefined;
    const set = own<(this: Storage, k: string, v: string) => void>('setItem');
    const remove = own<(this: Storage, k: string) => void>('removeItem');
    const clear = own<(this: Storage) => void>('clear');
    if (set)
      proto.setItem = function (this: Storage, k: string, v: string) {
        if (!refuse(this, k)) set.call(this, k, v);
      };
    if (remove)
      proto.removeItem = function (this: Storage, k: string) {
        if (!refuse(this, k)) remove.call(this, k);
      };
    if (clear)
      proto.clear = function (this: Storage) {
        if (!refuse(this, null)) clear.call(this);
      };
  } catch {
    /* no storage */
  }
  try {
    const send = w.fetch.bind(w);
    w.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      // Every request, not only those carrying the key: one through /call names the old set in
      // its body (the account copy, deals, the vault). A page with no key in hand is never held.
      if (holderGone(w)) {
        holderLost();
        return Promise.reject(new TypeError(STOPPED));
      }
      return send(input, init);
    };
  } catch {
    /* nothing to guard */
  }
};

// ---- watchForWipe ------------------------------------------------------------------------------

let checked: Promise<void> = Promise.resolve();
/** How long a page waits for the browser to say whether a wipe is under way before it goes on. */
export const CHECK_WAIT_MS = 500;

/**
 * main.tsx, before the app starts: resolves once this tab has looked for a wipe already under way
 * in another tab (its lock held or asked for alone), and stopped if there is one.
 */
export const wipeChecked = (): Promise<void> => checked;

/**
 * On every page (main.tsx): stop and reload this tab when another tab wipes, or when the holder
 * key goes or changes under it. Returns a function that stops listening (tests).
 */
export const watchForWipe = (w: Window & typeof globalThis = window): (() => void) => {
  // Held while this tab runs: a tab wiping waits until it has stopped (othersStopped).
  holdOpenLock(w);
  guardHolderUse(w);
  let ch: BroadcastChannel | undefined;
  let left = false;
  const go = (mode: WipeMode, after: number) => {
    freezeTab(w);
    if (left) return;
    if (after === 0) {
      left = true;
      leave(w, mode);
    } else
      later(() => {
        if (left) return;
        left = true;
        leave(w, mode);
      }, after);
  };
  try {
    ch = new BroadcastChannel(WIPE_CHANNEL);
    ch.onmessage = (e: MessageEvent<unknown>) => {
      const d = e.data as Partial<WipeMessage> | null;
      if (!d || typeof d !== 'object' || d.from === TAB || !isMode(d.mode)) return;
      if (d.type === 'wipe') go(d.mode, WIPE_WAIT_MS);
      else if (d.type === 'wiped') go(d.mode, 0);
    };
  } catch {
    ch = undefined;
  }
  const onStorage = (e: StorageEvent) => {
    try {
      if (e.storageArea && e.storageArea !== w.localStorage) return;
    } catch {
      return;
    }
    const cleared = e.key === null;
    const holderGone = e.key === HOLDER_ENTRY && e.oldValue !== null && e.newValue === null;
    if (cleared || holderGone) go('start-over', STORAGE_WAIT_MS);
  };
  w.addEventListener('storage', onStorage);
  stopHere = go;
  // A wipe already under way in another tab (opened while it waits or deletes): stop now, before
  // the app reads the old set, and reload once it is done.
  // It waits on the lock, not on a clock: it reloads the moment the wipe lets go (or its tab
  // closes), once. CHECK_WAIT_MS at most for an answer, so a browser that never gives one can't
  // leave the page blank.
  checked = (async () => {
    const locks = locksOf(w);
    try {
      const q = await Promise.race([
        locks?.query?.(),
        new Promise<undefined>((resolve) => later(() => resolve(undefined), CHECK_WAIT_MS)),
      ]);
      const wiping = [...(q?.held ?? []), ...(q?.pending ?? [])].some(
        (l) => l.name === OPEN_LOCK && l.mode === 'exclusive',
      );
      if (!wiping || !locks) return;
      freezeTab(w);
      void locks
        .request(OPEN_LOCK, { mode: 'shared' }, () => undefined)
        .then(
          () => {
            if (left) return;
            left = true;
            leave(w, 'start-over');
          },
          () => go('start-over', STORAGE_WAIT_MS),
        );
    } catch {
      /* can't tell: the message, the storage event and the holder check still stop it */
    }
  })();
  return () => {
    w.removeEventListener('storage', onStorage);
    ch?.close();
  };
};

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
      (saved?.clearTimeout ?? clearTimeout)(timer);
      resolve(ok);
    };
    // Blocked by a tab still holding it open: the browser deletes it once that tab lets go,
    // and the run after the reload asks again. Said as not done until then.
    const timer = later(() => done(false), DB_WAIT_MS);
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

/**
 * The first step of a wipe, before this page resets its memory: every other VeilCore tab is told
 * to stop (watchForWipe), this page sends nothing more, and it resolves once the others have
 * stopped (othersStopped), so none writes the old set back or sends it under any key once
 * deleting begins. Never throws.
 */
export const beginWipe = async (mode: WipeMode, w: Window & typeof globalThis = window): Promise<void> => {
  announceWipe('wipe', mode);
  stopSending(w, true);
  await othersStopped(w);
};

/**
 * The wipe is over, done or not (WipeDialog, in a finally): tabs opened meanwhile, waiting on the
 * lock, go on. Never throws.
 */
export const endWipe = (): void => releaseWipeLock();

/**
 * Wipe, ask for the second run on the next load, and tell the other tabs it is done. The caller
 * has announced the wipe and frozen this tab first (beginWipe), and moves the page on right
 * after: to /removed for Remove, to /records for Start over.
 */
export const wipeAndMark = async (mode: WipeMode, env: WipeEnv = browserEnv()): Promise<WipeResult> => {
  const result = await wipeDevice(mode, env);
  try {
    storeAnyway(env.session, WIPE_MARK, mode);
  } catch {
    /* no second run: the first one stands */
  }
  // The other tabs, stopped since the wipe began, reload now: onto what is left. Tabs opened
  // meanwhile, waiting on the lock, may run too.
  announceWipe('wiped', mode);
  releaseWipeLock();
  return result;
};

/**
 * On page load (main.tsx), before anything reads storage: the second run of a wipe this tab
 * asked for. Leaves only WIPE_DONE, which the done screen or Home reads once.
 */
export const finishWipe = async (env: WipeEnv = browserEnv()): Promise<void> => {
  const mode = get(() => env.session?.getItem(WIPE_MARK));
  if (!isMode(mode)) return;
  // Whatever the old set left goes now: this page has none of it in hand.
  inHand = null;
  const result = await wipeDevice(mode, env);
  try {
    storeAnyway(env.session, WIPE_DONE, JSON.stringify({ mode, complete: result.complete }));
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
