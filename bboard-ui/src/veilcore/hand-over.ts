// Change keys / hand over (docs/change-keys.md; security review B1, 3 Dec 2026).
//
// A holder key and a vault key used to be for life. Whoever once had them (a coordinator who left
// an association, someone who kept a copy of the backup file, the recovery sheet or a synced
// passkey) could read and delete the records for good, and nothing could stop it. This makes new
// ones and moves everything to them:
//
//   1. a new holder key and a new vault key are made here and kept, with the old ones, as a
//      change under way (`veilcore.handover.v1`), before anything is sent: a tab that closes, or
//      a phone that loses signal, picks up where it stopped with the same new keys;
//   2. a backup file of the new keys, locked with a password, is saved and opened again to check
//      it (the same rule as every key: nothing is sealed under a key that isn't in a checked
//      backup, sealed records round 3 L1);
//   3. every sealed record and licence is opened with the old vault key and sealed again with the
//      new one, the very same bytes, and staged at the registry under the old holder key
//      (PUT /api/holder/move). Nothing the registry holds changes while they are staged;
//   4. one request moves everything to the new holder key at once (POST /api/holder/move):
//      before it, everything is under the old key; after it, under the new one. The registry
//      refuses the old key from then on. Asked again after it went through, it says so;
//   5. the copy saved with VeilCore, which holds the old keys and opens with the old recovery
//      sheet and passkeys, is deleted, and this browser switches to the new keys.
//
// What it can't undo: anything someone copied while they had the old keys. They keep what they
// read then; from now on the old keys open nothing VeilCore holds. A record's on-chain secrets
// (record-keys.ts) are not changed here: the fee service doesn't pay for the calls that move
// them, so the old ones can still prove an anchored record on chain (docs/change-keys.md).
// SPDX-License-Identifier: Apache-2.0

import { forgetHolderKey, holderKeyIfAny, setHolderKey } from './holder';
import { isVaultKey, newVaultKeyValue, resealWith, setVaultKey, vaultKeyIfAny, type RowKind } from './vault';
// The backup module is large (it reads every kind of record): loaded only when a file is made.
import type { CheckResult, KeysOverride } from './backup';
import { isObject, isString } from './json';
import { moveHolderStores, outboxRecords } from './outbox';
import { clearOnHold } from './key-changed';

const BASE = import.meta.env.VITE_API_BASE ?? '';
const KEY = 'veilcore.handover.v1';
const HEX64 = /^[0-9a-f]{64}$/;
/** What one staging request carries at most: the registry takes 500 rows and 40 MB. */
const STAGE_ROWS = 200;
const STAGE_BYTES = 8 * 1024 * 1024;
const PAGE = 100;
const MAX_PAGES = 500;

/** A change of keys under way, kept in this browser until it is done. */
export type Pending = {
  /** The holder key everything is moving from. */
  readonly from: string;
  /** The new holder key. */
  readonly to: string;
  /** The new vault key. */
  readonly vault: string;
  readonly startedAt: number;
  /** When a backup file of the new keys was opened again and checked. */
  readonly backedUpAt?: number;
  /** When the person confirmed step 2: only then may the move be sent by itself (finishIfMoved). */
  readonly confirmedAt?: number;
  /**
   * Started while VeilCore already refused the old key (fourth review): 'elsewhere' when someone
   * else had changed the locks first, 'onHold' when VeilCore holds them after a reversal. The new
   * key is made anyway, so its code can be given to VeilCore and named in the reversal, and
   * Carry on can finish once it is reversed.
   */
  readonly blocked?: 'elsewhere' | 'onHold';
  /**
   * VeilCore is first putting back records it couldn't return at once after a reversal (veilcore-api
   * `423 kept-copies`, tenth review): the move waits until then. Said on the page whenever it
   * opens; nothing else changes, and Carry on tries again.
   */
  readonly keptCopies?: true;
};

export type Step =
  | { readonly kind: 'reading' }
  | { readonly kind: 'sealing'; readonly done: number; readonly of: number }
  | { readonly kind: 'sending'; readonly done: number; readonly of: number }
  | { readonly kind: 'moving' }
  | { readonly kind: 'finishing' };

/** Why a change of keys stopped, in words the page translates (handover.ts). */
export class HandOverProblem extends Error {
  constructor(
    readonly words:
      | 'offline'
      | 'locked'
      | 'refused'
      | 'elsewhere'
      | 'noKeys'
      | 'storage'
      | 'notBackedUp'
      | 'busy'
      | 'waiting'
      | 'tooSoon'
      | 'onHold'
      | 'keptCopies'
      | 'unsupported',
    readonly count?: number,
    /** For tooSoon and onHold: when it can go ahead (the registry's word, ISO). */
    readonly until?: string,
  ) {
    super(`hand over: ${words}`);
  }
}

// ---- the change under way ---------------------------------------------------------------

export const pendingHandOver = (): Pending | undefined => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!isObject(v) || !isString(v.from) || !isString(v.to) || !isString(v.vault)) return undefined;
    if (!HEX64.test(v.from) || !HEX64.test(v.to) || !isVaultKey(v.vault)) return undefined;
    return {
      from: v.from,
      to: v.to,
      vault: v.vault,
      startedAt: typeof v.startedAt === 'number' ? v.startedAt : 0,
      ...(typeof v.backedUpAt === 'number' ? { backedUpAt: v.backedUpAt } : {}),
      ...(typeof v.confirmedAt === 'number' ? { confirmedAt: v.confirmedAt } : {}),
      ...(v.blocked === 'elsewhere' || v.blocked === 'onHold' ? { blocked: v.blocked } : {}),
      ...(v.keptCopies === true ? { keptCopies: true as const } : {}),
    };
  } catch {
    return undefined;
  }
};

const keep = (p: Pending | undefined): void => {
  if (p === undefined) {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* nothing kept */
    }
    return;
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    if (localStorage.getItem(KEY) !== JSON.stringify(p)) throw new Error('not kept');
  } catch {
    throw new HandOverProblem('storage');
  }
};

const newHolderKey = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');

/**
 * The change under way for this browser's keys, or a new one. Nothing is sent: the new keys are
 * made and kept here first, so a tab that closes picks up the same ones.
 */
export const beginHandOver = (now = Date.now(), blocked?: Pending['blocked']): Pending => {
  const from = holderKeyIfAny()?.toLowerCase();
  if (!from || !vaultKeyIfAny()) throw new HandOverProblem('noKeys');
  // Records waiting here can't be sent under a key VeilCore refuses: they move with the new key
  // when the change finishes, and are sent from there.
  if (!blocked) refuseWhileWaiting();
  const had = pendingHandOver();
  if (had && had.from === from) {
    if (blocked && had.blocked !== blocked) {
      const marked = { ...had, blocked };
      keep(marked);
      return marked;
    }
    return had;
  }
  const p: Pending = {
    from,
    to: newHolderKey(),
    vault: newVaultKeyValue(),
    startedAt: now,
    ...(blocked ? { blocked } : {}),
  };
  keep(p);
  return p;
};

/**
 * Step 1 of the page: check the server, then make (or pick up) the new keys. When VeilCore
 * already refuses the old key, because someone else changed the locks first (410) or because
 * VeilCore holds them after a reversal (423), the new keys are still made and kept, and the page
 * saves their backup file and shows both codes (fourth review). Without that, a holder whose
 * keys were taken before they ever started had no new key to give VeilCore, so VeilCore could
 * name none in a reversal, and could never finish. Returns the change and, if so, why VeilCore
 * refuses the old key now.
 */
export const startHandOver = async (): Promise<{ pending: Pending; blocked?: HandOverProblem }> => {
  try {
    await checkServerCanMove();
    return { pending: beginHandOver() };
  } catch (e) {
    if (!(e instanceof HandOverProblem) || (e.words !== 'elsewhere' && e.words !== 'onHold')) throw e;
    return { pending: beginHandOver(Date.now(), e.words), blocked: e };
  }
};

/**
 * Records made or changed here that VeilCore doesn't have yet (outbox.ts) would be left behind
 * under the old locks, which stop working: the change waits until they are sent.
 */
const refuseWhileWaiting = (): void => {
  const n = Object.keys(outboxRecords()).length;
  if (n > 0) throw new HandOverProblem('waiting', n);
};

/** The person confirmed step 2: from now on the move may also be finished by itself (finishIfMoved). */
export const confirmHandOver = (now = Date.now()): void => {
  const p = pendingHandOver();
  if (p && p.confirmedAt === undefined) keep({ ...p, confirmedAt: now });
};

/**
 * A key's stored form at the registry (veilcore-api holder-key.js): what the operator sees, never
 * usable as a key. The page shows it for the old and the new key when the locks were changed by
 * someone else, so VeilCore can find the change (veilcore-api docs/reverse-a-key-change.md).
 */
export const storedFormOf = async (holder: string): Promise<string> => {
  const d = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`veilcore:holder-key:v1:${holder.toLowerCase()}`),
  );
  return `h1:${Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('')}`;
};

/** Give up a change that hasn't moved anything yet. Nothing at the registry has changed. */
export const cancelHandOver = (): void => keep(undefined);

/**
 * Whether the page may offer Stop (sixth review): only before step 2 was confirmed and while
 * VeilCore hasn't refused the old key. Then nothing was sent to VeilCore, and no codes were shown.
 * After that, the new keys stay until the change is done: the codes may have gone to VeilCore,
 * which names the new key in a reversal, and dropping it would strand that.
 */
export const canStop = (p: Pending | undefined): boolean => !!p && !p.blocked && p.confirmedAt === undefined;

/**
 * Whether the change a page shows is still the one this browser keeps: the same new key. Another
 * tab may have stopped it and started another since the page read it (eighth review): Stop and
 * Carry on then do nothing, and the page reloads to show the change kept now.
 */
export const isShownChange = (shown: Pending | undefined): boolean => !!shown && pendingHandOver()?.to === shown.to;

/**
 * Stop, as the page's button does it: decided on what this browser keeps now, not on what the page
 * read when it opened (seventh review: a second tab still showing Stop could delete keys another
 * tab had confirmed, and whose code may have gone to VeilCore). True when the change was removed.
 */
export const stopHandOver = (shown?: Pending): boolean => {
  if (shown && !isShownChange(shown)) return false;
  if (!canStop(pendingHandOver())) return false;
  keep(undefined);
  return true;
};

const keysOf = (p: Pending): KeysOverride => ({ holderKey: p.to, vaultKey: p.vault });

/** The backup file of the new keys, locked with this password (always: it opens everything). */
export const newKeysBackupText = async (p: Pending, password: string): Promise<string> =>
  (await import('./backup')).backupFileText(password, Date.now(), undefined, keysOf(p));

/** Open the saved file again and check it holds the new keys and everything else. Marks nothing yet. */
export const checkNewKeysBackup = async (p: Pending, file: File, password?: string): Promise<CheckResult> => {
  const r = await (await import('./backup')).checkBackup(file, password, { mark: false, keys: keysOf(p) });
  if (r.ok) keep({ ...p, backedUpAt: Date.now() });
  return r;
};

// ---- the registry ---------------------------------------------------------------------------

type Answer = { status: number; body: unknown };
const call = async (method: string, path: string, holder: string, body?: unknown): Promise<Answer> => {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      cache: 'no-store',
      headers: { 'x-holder-key': holder, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new HandOverProblem('offline');
  }
  let parsed: unknown = null;
  try {
    parsed = await res.json();
  } catch {
    /* no body */
  }
  // Refusals that wait for a time (veilcore-api holder-move.js): said with when.
  const until = isObject(parsed) && isString(parsed.until) ? parsed.until : undefined;
  // The move waits while VeilCore puts back copies kept for the old key (tenth review).
  if (res.status === 423 && isObject(parsed) && parsed.code === 'kept-copies')
    throw new HandOverProblem('keptCopies', typeof parsed.kept === 'number' ? parsed.kept : undefined);
  if (res.status === 423) throw new HandOverProblem('onHold', undefined, until);
  if (res.status === 429 && isObject(parsed) && parsed.code === 'move-too-soon')
    throw new HandOverProblem('tooSoon', undefined, until);
  return { status: res.status, body: parsed };
};

/**
 * Before anything is made or saved: whether VeilCore's server can change keys at all. An empty
 * staging request, which a server that can answers "400: to must be the new holder key" without
 * looking further, and an older one answers 404. Without this, a new site against an older server
 * saved a new backup file whose keys hold nothing, then said "try again" (third review, 4 Dec 2026).
 * Also stops early, with the reason, for a key already handed over (410) or held (423).
 */
export const checkServerCanMove = async (): Promise<void> => {
  const from = holderKeyIfAny()?.toLowerCase();
  if (!from || !vaultKeyIfAny()) throw new HandOverProblem('noKeys');
  const a = await call('PUT', '/api/holder/move', from, {});
  if (a.status === 400) return;
  if (a.status === 410) throw new HandOverProblem('elsewhere');
  if (a.status === 404 || a.status === 405 || a.status === 501) throw new HandOverProblem('unsupported');
  throw new HandOverProblem('refused');
};

/** Every row of one collection under the old key, a page at a time. */
const allRows = async (kind: RowKind, holder: string): Promise<Record<string, unknown>[]> => {
  const out: Record<string, unknown>[] = [];
  let cursor = '';
  for (let i = 0; i < MAX_PAGES; i++) {
    const a = await call(
      'GET',
      `/api/${kind}?limit=${String(PAGE)}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
      holder,
    );
    if (a.status === 410) throw new HandOverProblem('elsewhere');
    if (a.status !== 200 || !isObject(a.body) || !Array.isArray(a.body[kind])) throw new HandOverProblem('refused');
    for (const r of a.body[kind] as unknown[]) if (isObject(r) && isString(r.id)) out.push(r);
    if (!isString(a.body.nextCursor) || !a.body.nextCursor) return out;
    cursor = a.body.nextCursor;
  }
  throw new HandOverProblem('refused');
};

type Staged = { readonly id: string; readonly sealed: unknown };

/** Every sealed row, sealed again with the new vault key. Stops if any won't open here. */
const resealAll = async (
  p: Pending,
  oldVault: string,
  onStep: (s: Step) => void,
): Promise<Record<RowKind, Staged[]>> => {
  onStep({ kind: 'reading' });
  const rows: Record<RowKind, Record<string, unknown>[]> = {
    records: await allRows('records', p.from),
    licenses: await allRows('licenses', p.from),
  };
  const sealed = (['records', 'licenses'] as const).flatMap((kind) =>
    rows[kind].filter((r) => isObject(r.sealed)).map((r) => ({ kind, id: r.id as string, box: r.sealed })),
  );
  const out: Record<RowKind, Staged[]> = { records: [], licenses: [] };
  let locked = 0;
  for (const [i, r] of sealed.entries()) {
    onStep({ kind: 'sealing', done: i, of: sealed.length });
    const box = await resealWith(r.kind, r.id, r.box, oldVault, p.vault);
    if (!box) locked++;
    else out[r.kind].push({ id: r.id, sealed: box });
  }
  // A row this browser can't open would be left behind under the old key, unreadable for good.
  if (locked > 0) throw new HandOverProblem('locked', locked);
  return out;
};

/** Send the staged rows in pieces; returns what the registry says still waits. */
const stageAll = async (p: Pending, staged: Record<RowKind, Staged[]>, onStep: (s: Step) => void): Promise<number> => {
  const total = staged.records.length + staged.licenses.length;
  let done = 0;
  let waiting = total;
  for (const kind of ['records', 'licenses'] as const) {
    let piece: Staged[] = [];
    let bytes = 0;
    const send = async () => {
      if (!piece.length) return;
      onStep({ kind: 'sending', done, of: total });
      const a = await call('PUT', '/api/holder/move', p.from, { to: p.to, kind, rows: piece });
      if (a.status === 410) throw new HandOverProblem('elsewhere');
      if (a.status !== 200 || !isObject(a.body)) throw new HandOverProblem('refused');
      const rejected = Array.isArray(a.body.rejected) ? a.body.rejected.length : 0;
      if (rejected > 0) throw new HandOverProblem('refused', rejected);
      if (typeof a.body.waiting === 'number') waiting = a.body.waiting;
      done += piece.length;
      piece = [];
      bytes = 0;
    };
    for (const row of staged[kind]) {
      const size = JSON.stringify(row).length;
      if (piece.length >= STAGE_ROWS || (piece.length > 0 && bytes + size > STAGE_BYTES)) await send();
      piece.push(row);
      bytes += size;
    }
    await send();
  }
  return total === 0 ? 0 : waiting;
};

/** The move itself. 'done' (now or before), 'waiting' (rows to stage again), or a problem. */
const commit = async (p: Pending): Promise<'done' | 'waiting'> => {
  const a = await call('POST', '/api/holder/move', p.from, { to: p.to });
  // Only answers the registry gives after its kept-copies check say no copies remain (twelfth
  // review: a 503 cleared the note).
  if (pastKeptCheck(a)) clearKeptCopies();
  if (a.status === 200 && isObject(a.body) && a.body.moved === true) return 'done';
  if (a.status === 409 && isObject(a.body) && a.body.code === 'not-staged') return 'waiting';
  if (a.status === 409 && isObject(a.body) && a.body.code === 'moved-elsewhere') throw new HandOverProblem('elsewhere');
  throw new HandOverProblem('refused');
};

// ---- after the move: this browser takes the new keys ----------------------------------------

export type Finished = {
  /** The copy saved with VeilCore was deleted (true), there was none (undefined), or it couldn't be (false). */
  readonly copyDeleted?: boolean;
};

/**
 * What this browser keeps per holder key, by the key (outbox.ts, records.ts UNSURE_KEY): documents
 * kept on this device only and their backup marks, records waiting to be sent with the names and
 * delivery keys beside them, and corrections still being checked. Moved to the new key, or they
 * would vanish from view with the old one. hand-over.test.ts checks the list against the code.
 */
export const PER_HOLDER_STORES = [
  'veilcore.device-only.v1',
  'veilcore.device-only-backup.v1',
  'veilcore.outbox.v1',
  'veilcore.outbox-names.v1',
  'veilcore.outbox-offer-keys.v1',
  'veilcore.outbox-sample-numbers.v1',
  'veilcore.unsure.v1',
] as const;

const moveHeldHere = (from: string, to: string): void => moveHolderStores(from, to);

/**
 * This browser drops the old keys and takes the new ones. The copy saved with VeilCore goes
 * first: it holds the old keys, and if this browser saved to it again it would put the new keys
 * where the old recovery sheet and passkeys open them.
 */
const switchHere = async (p: Pending): Promise<Finished> => {
  let copyDeleted: boolean | undefined;
  const account = await import('./account-copy');
  if (account.accountState().kind !== 'off') {
    try {
      await account.deleteAccountCopy();
      copyDeleted = true;
    } catch {
      copyDeleted = false;
    }
    // Whatever happened at the registry, this browser stops saving to that copy.
    await account.forgetAccountOnThisDevice().catch(() => undefined);
  }
  moveHeldHere(p.from, p.to);
  forgetHolderKey();
  setHolderKey(p.to);
  // In a checked file already (step 2): it counts as backed up, as a key restored from one does.
  setVaultKey(p.vault, Date.now(), true);
  const { clearSealedState } = await import('./api-store');
  clearSealedState();
  // The new keys aren't held: Home's "on hold" notice goes (sixth review).
  clearOnHold();
  keep(undefined);
  return copyDeleted === undefined ? {} : { copyDeleted };
};

/**
 * Run (or pick up) the change: seal everything again, stage it, move it, and switch this browser
 * to the new keys. Safe to run again after any interruption: staging is repeated, and a move that
 * already went through is only confirmed.
 */
export const runHandOver = async (onStep: (s: Step) => void = () => undefined): Promise<Finished> => {
  try {
    return await runInner(onStep);
  } catch (e) {
    // Refused because someone else changed the locks (410, moved elsewhere) or VeilCore holds
    // them (423): kept on the change, wherever it happened, so the page shows the codes on every
    // visit and the records waiting here no longer stop it (fifth review: a change started
    // before the leaver moved, with a record waiting, was stuck on "waiting" for good, with no
    // codes).
    if (e instanceof HandOverProblem && (e.words === 'elsewhere' || e.words === 'onHold')) markBlocked(e.words);
    if (e instanceof HandOverProblem && e.words === 'keptCopies') markKeptCopies();
    throw e;
  }
};

/** The move waits while VeilCore puts records back first (Pending.keptCopies). */
const markKeptCopies = (): void => {
  const p = pendingHandOver();
  if (p && !p.keptCopies) keep({ ...p, keptCopies: true });
};
/**
 * Whether the registry answered the move after its kept-copies check (veilcore-api holder-move.js
 * commit): moved, or rows not staged. Nothing else says no copies remain: not a network error, a
 * 5xx, a 400, a 410 or a 409 moved-elsewhere.
 */
const pastKeptCheck = (a: Answer): boolean =>
  (a.status === 200 && isObject(a.body) && a.body.moved === true) ||
  (a.status === 409 && isObject(a.body) && a.body.code === 'not-staged');
/** VeilCore answered the move after its kept-copies check: no copies remain for the old key. */
const clearKeptCopies = (): void => {
  const p = pendingHandOver();
  if (p?.keptCopies) {
    const rest: Record<string, unknown> = { ...p };
    delete rest.keptCopies;
    keep(rest as Pending);
  }
};

/** The change under way was refused by VeilCore, and why (Pending.blocked). */
const markBlocked = (why: NonNullable<Pending['blocked']>): void => {
  const p = pendingHandOver();
  if (p && p.blocked !== why) keep({ ...p, blocked: why });
};

const runInner = async (onStep: (s: Step) => void): Promise<Finished> => {
  const p = pendingHandOver();
  if (!p) throw new HandOverProblem('noKeys');
  if (p.backedUpAt === undefined) throw new HandOverProblem('notBackedUp');
  const here = holderKeyIfAny()?.toLowerCase();
  // Switched already (the tab closed right after): nothing left to do here.
  if (here === p.to) {
    keep(undefined);
    return {};
  }
  if (here !== p.from) throw new HandOverProblem('noKeys');
  const oldVault = vaultKeyIfAny();
  // Asked again after the move went through, but before this browser switched: only confirm it.
  if (!oldVault) throw new HandOverProblem('noKeys');
  // First, where things stand (before the check for records waiting here, which would otherwise
  // hide a refusal that the old key can never get past). A move that goes through here takes
  // the records waiting here along: they move to the new key with everything else.
  const first = await call('POST', '/api/holder/move', p.from, { to: p.to });
  if (first.status === 200 && isObject(first.body) && first.body.moved === true) {
    onStep({ kind: 'finishing' });
    return switchHere(p);
  }
  if (first.status === 409 && isObject(first.body) && first.body.code === 'moved-elsewhere')
    throw new HandOverProblem('elsewhere');
  // Records waiting here can be sent first, unless VeilCore refuses the old key (then they move
  // with the new key at the end and are sent from there).
  if (!pendingHandOver()?.blocked) refuseWhileWaiting();
  // A row someone changed meanwhile is sealed and staged again: a few tries, then a plain stop.
  for (let attempt = 0; attempt < 3; attempt++) {
    const staged = await resealAll(p, oldVault, onStep);
    await stageAll(p, staged, onStep);
    onStep({ kind: 'moving' });
    if ((await commit(p)) === 'done') {
      onStep({ kind: 'finishing' });
      return switchHere(p);
    }
  }
  throw new HandOverProblem('busy');
};

/**
 * On opening the app: a change whose rows were all staged, or whose move went through, but whose
 * tab closed before this browser switched, is finished here, so the browser doesn't keep asking
 * with a key that is refused. One request, only when a change is under way and its new keys are
 * in a checked backup; nothing else is sent. True when this browser switched (reload the page).
 */
export const finishIfMoved = async (): Promise<boolean> => {
  const p = pendingHandOver();
  // Only a change the person confirmed: a saved backup alone never sends the move.
  if (!p || p.backedUpAt === undefined || p.confirmedAt === undefined) return false;
  if (holderKeyIfAny()?.toLowerCase() !== p.from) return false;
  try {
    const a = await call('POST', '/api/holder/move', p.from, { to: p.to });
    if (pastKeptCheck(a)) clearKeptCopies();
    if (a.status === 200 && isObject(a.body) && a.body.moved === true) {
      await switchHere(p);
      return true;
    }
  } catch (e) {
    // Waiting while VeilCore puts records back first: said when the page opens. Offline or any
    // other refusal: the hand-over page picks it up.
    if (e instanceof HandOverProblem && e.words === 'keptCopies') markKeptCopies();
  }
  return false;
};
