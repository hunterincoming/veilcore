// A claim this device is proving, noted in this browser's storage while it runs, so that a page
// that was reloaded or killed in the middle (a phone out of memory, a locked screen) can say so
// when it comes back, instead of the claim just vanishing.
//
//   proving      the proof is being made. Nothing has been sealed or sent: the transaction goes
//                to the sponsor only after the proof is finished (midnight-js proves, then hands
//                the proven transaction to the wallet step, providers.ts sealAndSend). If the
//                page dies now, it is "interrupted": nothing was sent, and the page says so.
//   sending      set just before the sealed transaction goes to the sponsor, with its identifier
//                and lifetime. If the page dies now, it may or may not have gone out: it is
//                handed to the unconfirmed-call watch (pending-calls.ts), which holds the button
//                and asks Midnight until it lands or can't any more. Never called "not sent".
// A "proving" note whose page is gone is an interrupted proof: said until the person closes the
// notice, which removes the note. Nothing is written to mark it: only the page running a claim
// ever writes its "proving" note. Another page writes a claim's note in one case only: it puts
// back a dead page's "sending" note exactly as it found it (the hand-off below).
//
// "Nothing was sent" must never be said of a claim that went out, so the switch to "sending" is
// the one write that has to be right. It is written whatever the storage holds for this claim,
// then read back: if what is there is not this claim's "sending" note (the write failed because
// storage is full, or anything else), the note is removed, so that nothing at all is said later.
// Silence is honest; "nothing was sent" would not be. Each claim has its own storage key, and no
// other page ever writes "proving" to it (see above), so nothing can put an older "proving" note
// back over it.
// (If storage refused even the removal, the "proving" note would stay; removing needs no space,
// and no browser is known to refuse it, so this is left as the one case not covered.)
//
// The same goes for the next page's hand-off of a dead "sending" note to the unconfirmed-call
// watch (checkInterruptedProofs): the note is the only lasting record that the claim went out,
// so it is let go only once the watch's own entry is really in storage. Removing the note first
// frees the room the entry needs; if the entry still isn't saved, the note is put back as it was
// ("sending", never "nothing was sent"), and the next page tries again. (If storage refused
// even that, writing back into the room the removal just freed, the claim would be held on this
// page only and the next page would say nothing: never "nothing was sent", and no browser is
// known to refuse such a write.)
//
// Whether a note's page is really gone: the page asks for a Web Lock named for the note before
// the note is written, and holds it while the call runs; the browser lets go of it when the page
// is closed, reloaded or killed. A note whose lock nobody holds or waits for is from a page that
// is gone; otherwise it is a claim running in another tab, and is left alone. Where Web Locks
// are missing (Safari before 15.4) nothing can be told for sure, so no note is kept and nothing
// is said. A note this page itself is running is never touched.
//
// What is kept while proving: which claim (the circuit's name), which records, the contract's
// address and when it started. What to keep if the claim lands (which can include the number of
// an "exactly" claim) is added only at the switch to "sending", when it is going out anyway. A
// note is removed when the call ends, and dropped after a day whatever it says. It never leaves
// the browser.
// SPDX-License-Identifier: Apache-2.0

import { isNumber, isObject, isString } from '../json';
import { notePending, type PendingCall, type PendingReceipt } from './pending-calls';
import { unconfirmedCallSaved } from '../outbox';
import type { Unconfirmed } from './unconfirmed';

/** One storage key per claim: this, then the note's id. */
const PREFIX = 'veilcore.proof-underway.v1.';
const LOCK_PREFIX = 'veilcore-proof-';
/** A note older than this is dropped whatever it says: no claim takes a day. */
const KEEP_MS = 24 * 3600_000;

export type Underway = {
  readonly id: string;
  readonly startedAt: number;
  readonly contract: PendingCall['contract'];
  readonly circuit: string;
  readonly about: readonly string[];
  readonly address?: string;
  /** Only once phase is 'sending' (it can hold the number an "exactly" claim publishes). */
  readonly receipt?: PendingReceipt;
  readonly phase: 'proving' | 'sending';
  /** Set when phase is 'sending'. */
  readonly sending?: Unconfirmed;
};

const valid = (v: unknown): v is Underway =>
  isObject(v) &&
  isString(v.id) &&
  isNumber(v.startedAt) &&
  (v.contract === 'main' || v.contract === 'claims') &&
  isString(v.circuit) &&
  Array.isArray(v.about) &&
  v.about.every(isString) &&
  (v.phase === 'proving' || v.phase === 'sending') &&
  (v.phase !== 'sending' ||
    (isObject(v.sending) && isString(v.sending.identifier) && isNumber(v.sending.sentAt) && isNumber(v.sending.ttl)));

const listeners = new Set<() => void>();
/** Claims found interrupted since this page opened (checkInterruptedProofs), until dismissed. */
let stopped: readonly Underway[] = [];
const changed = (): void => listeners.forEach((l) => l());

/** The note kept for this id, if there is one and it reads as a note. */
const read = (id: string): Underway | undefined => {
  try {
    const s = localStorage.getItem(PREFIX + id);
    const v: unknown = s === null ? undefined : JSON.parse(s);
    return valid(v) && v.id === id ? v : undefined;
  } catch {
    return undefined;
  }
};

/** Whether it was written. A full or refused storage is not an error here: nothing is said then. */
const put = (n: Underway): boolean => {
  try {
    localStorage.setItem(PREFIX + n.id, JSON.stringify(n));
    changed();
    return true;
  } catch {
    return false;
  }
};

const drop = (id: string): void => {
  try {
    localStorage.removeItem(PREFIX + id);
  } catch {
    // Storage refused even a removal: nothing more can be done from here.
  }
  changed();
};

/** Every id with a key here, readable as a note or not. */
const storedIds = (): string[] => {
  const ids: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k?.startsWith(PREFIX)) ids.push(k.slice(PREFIX.length));
    }
  } catch {
    return [];
  }
  return ids;
};

const notes = (now = Date.now()): Underway[] =>
  storedIds()
    .map(read)
    .filter((n): n is Underway => n !== undefined && now - n.startedAt < KEEP_MS);

const randomId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(16).padStart(2, '0')).join('');

type Locks = {
  request: (name: string, fn: () => Promise<void>) => Promise<unknown>;
  query: () => Promise<{ held?: readonly { name?: string }[]; pending?: readonly { name?: string }[] }>;
};
const browserLocks = (): Locks | undefined => {
  const l = typeof navigator === 'undefined' ? undefined : (navigator as { locks?: Locks }).locks;
  return l && typeof l.request === 'function' && typeof l.query === 'function' ? l : undefined;
};

/** The notes this page is running now: never judged gone. */
const runningHere = new Set<string>();

export type ProofNote = {
  /** The sealed transaction is about to go to the sponsor: from here on, it may have gone out. */
  readonly sending: (u: Unconfirmed) => void;
  /** The call has ended, whichever way. */
  readonly end: () => void;
};

/** Note a claim about to be proved here. `locks` is the browser's unless a test passes one (null: none). */
export const noteProofStarted = (
  meta: {
    readonly contract: PendingCall['contract'];
    readonly circuit: string;
    readonly about?: readonly string[];
    readonly address?: string;
    readonly receipt?: PendingReceipt;
  },
  locks: Locks | null = browserLocks() ?? null,
  now = Date.now(),
): ProofNote => {
  const id = randomId();
  runningHere.add(id);
  let letGo: (() => void) | undefined;
  let ended = false;
  // The lock first, the note after: no other page ever sees this note without its lock asked for.
  let locked = false;
  try {
    if (locks) {
      void locks
        .request(
          LOCK_PREFIX + id,
          () =>
            new Promise<void>((r) => {
              letGo = r;
              if (ended) r();
            }),
        )
        .catch(() => {
          // The lock was refused: no later page could tell this one is gone. No note, nothing said.
          if (locked) drop(id);
          locked = false;
        });
      locked = true;
    }
  } catch {
    locked = false;
  }
  // Without a lock no later page could tell this one is gone, so nothing would ever be said: no note.
  const base = {
    id,
    startedAt: now,
    contract: meta.contract,
    circuit: meta.circuit,
    about: [...(meta.about ?? [])],
    ...(meta.address ? { address: meta.address } : {}),
  };
  if (locked) put({ ...base, phase: 'proving' });
  return {
    sending: (u) => {
      if (!locked || ended) return;
      // Whatever is there now (this claim's note, nothing, another page's mark): written anyway.
      put({
        ...base,
        ...(meta.receipt ? { receipt: meta.receipt } : {}),
        phase: 'sending',
        sending: { identifier: u.identifier, sentAt: u.sentAt, ttl: u.ttl },
      });
      // Read back: anything but this claim's "sending" note could later read as "nothing was
      // sent", so it is removed and nothing is said.
      const back = read(id);
      if (back?.phase !== 'sending' || back.sending?.identifier !== u.identifier) drop(id);
    },
    end: () => {
      if (ended) return;
      ended = true;
      if (locked) drop(id);
      runningHere.delete(id);
      letGo?.();
    },
  };
};

/**
 * Look for notes from pages that are gone (on opening the app): one that died while proving is
 * an interrupted proof (said by InterruptedProofNotice); one that died while sending is handed
 * to the unconfirmed-call watch (pending-calls.ts) and dropped here once the watch has it saved,
 * or written back as it was if not (handOn). Never writes a "proving" note.
 */
export const checkInterruptedProofs = async (
  locks: Locks | null = browserLocks() ?? null,
  now = Date.now(),
): Promise<void> => {
  if (!locks) return;
  // Notes past a day, and keys that don't read as notes, go.
  for (const id of storedIds()) {
    const n = read(id);
    if (!n || now - n.startedAt >= KEEP_MS) drop(id);
  }
  const candidates = notes(now).filter((n) => !runningHere.has(n.id));
  if (candidates.length === 0) {
    if (stopped.length) {
      stopped = [];
      changed();
    }
    return;
  }
  let alive: ReadonlySet<string>;
  try {
    const q = await locks.query();
    // A lock asked for and not yet granted is a page that is there too.
    alive = new Set([...(q.held ?? []), ...(q.pending ?? [])].map((l) => l.name ?? ''));
  } catch {
    return;
  }
  const found: Underway[] = [];
  for (const n of candidates) {
    if (alive.has(LOCK_PREFIX + n.id) || runningHere.has(n.id)) continue;
    // As it is now, not as it was before the locks were asked about.
    const cur = read(n.id);
    if (!cur) continue;
    if (cur.phase === 'sending' && cur.sending) handOn(cur, cur.sending);
    else found.push(cur);
  }
  stopped = found;
  changed();
};

/**
 * A dead page's "sending" note to the unconfirmed-call watch (pending-calls.ts). The note goes
 * only once the watch's entry is saved in this browser's storage, not just held in this page's
 * memory: otherwise it is put back, so the next page tries again.
 */
const handOn = (note: Underway, sending: Unconfirmed): void => {
  if (unconfirmedCallSaved(sending.identifier)) {
    drop(note.id);
    return;
  }
  // The note first: it frees about the room the watch's entry needs.
  drop(note.id);
  notePending({
    ...sending,
    contract: note.contract,
    about: note.about,
    ...(note.address ? { address: note.address } : {}),
    ...(note.receipt ? { receipt: note.receipt } : {}),
  });
  if (!unconfirmedCallSaved(sending.identifier)) put(note);
};

/** Claims whose page died while proving: nothing was sent for any of them. */
export const interruptedProofs = (): readonly Underway[] => stopped;

/** The person has read the notice. */
export const dismissInterruptedProofs = (): void => {
  const gone = stopped;
  stopped = [];
  for (const n of gone) drop(n.id);
  changed();
};

export const onProofNotesChange = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Tests: forget everything. */
export const resetProofNotesForTests = (): void => {
  runningHere.clear();
  stopped = [];
  for (const id of storedIds()) drop(id);
};

/** Tests: every note kept now. */
export const proofNotesForTests = (): readonly Underway[] => notes();
