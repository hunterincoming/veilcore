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
//   interrupted  died while proving: kept to say so until the person closes the notice.
//
// Whether a note's page is really gone: the page holds a Web Lock named for the note while the
// call runs, and the browser lets go of it when the page is closed, reloaded or killed. A note
// whose lock nobody holds is from a page that is gone; one still held is a claim running in
// another tab, and is left alone. Where Web Locks are missing (Safari before 15.4), nothing can
// be told for sure, so nothing is said: the note is left to expire. A note this page itself is
// running is never touched.
//
// What is kept is what the claim screens already show (which records, which claim, when). It
// never leaves the browser.
// SPDX-License-Identifier: Apache-2.0

import { isNumber, isObject, isString } from '../json';
import { notePending, pendingCalls, type PendingCall, type PendingReceipt } from './pending-calls';
import type { Unconfirmed } from './unconfirmed';

const KEY = 'veilcore.proof-underway.v1';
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
  readonly receipt?: PendingReceipt;
  readonly phase: 'proving' | 'sending' | 'interrupted';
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
  (v.phase === 'proving' || v.phase === 'interrupted' || v.phase === 'sending') &&
  (v.phase !== 'sending' ||
    (isObject(v.sending) && isString(v.sending.identifier) && isNumber(v.sending.sentAt) && isNumber(v.sending.ttl)));

let memory: Record<string, Underway> | undefined;

const readAll = (now = Date.now()): Record<string, Underway> => {
  let raw: unknown;
  try {
    const s = localStorage.getItem(KEY);
    raw = s === null ? (memory ?? {}) : JSON.parse(s);
  } catch {
    raw = memory ?? {};
  }
  const out: Record<string, Underway> = {};
  if (isObject(raw))
    for (const [id, v] of Object.entries(raw)) if (valid(v) && v.id === id && now - v.startedAt < KEEP_MS) out[id] = v;
  return out;
};

const listeners = new Set<() => void>();
let snapshot: readonly Underway[] = [];

const writeAll = (all: Record<string, Underway>): void => {
  try {
    if (Object.keys(all).length) localStorage.setItem(KEY, JSON.stringify(all));
    else localStorage.removeItem(KEY);
    memory = undefined;
  } catch {
    memory = { ...all };
  }
  listeners.forEach((l) => l());
};

const randomId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(16).padStart(2, '0')).join('');

type Locks = {
  request: (name: string, fn: () => Promise<void>) => Promise<unknown>;
  query: () => Promise<{ held?: readonly { name?: string }[] }>;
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

/** Note a claim about to be proved here. `locks` is the browser's unless a test passes one. */
export const noteProofStarted = (
  meta: {
    readonly contract: PendingCall['contract'];
    readonly circuit: string;
    readonly about?: readonly string[];
    readonly address?: string;
    readonly receipt?: PendingReceipt;
  },
  locks: Locks | undefined = browserLocks(),
  now = Date.now(),
): ProofNote => {
  const id = randomId();
  runningHere.add(id);
  const note: Underway = {
    id,
    startedAt: now,
    contract: meta.contract,
    circuit: meta.circuit,
    about: [...(meta.about ?? [])],
    ...(meta.address ? { address: meta.address } : {}),
    ...(meta.receipt ? { receipt: meta.receipt } : {}),
    phase: 'proving',
  };
  writeAll({ ...readAll(now), [id]: note });
  let letGo: (() => void) | undefined;
  let ended = false;
  try {
    void locks
      ?.request(
        LOCK_PREFIX + id,
        () =>
          new Promise<void>((r) => {
            letGo = r;
            if (ended) r();
          }),
      )
      .catch(() => undefined);
  } catch {
    // No lock: no other page can tell this one is gone, so nothing will be said about it.
  }
  return {
    sending: (u) => {
      const all = readAll();
      const mine = all[id];
      if (!mine) return;
      all[id] = { ...mine, phase: 'sending', sending: { identifier: u.identifier, sentAt: u.sentAt, ttl: u.ttl } };
      writeAll(all);
    },
    end: () => {
      if (ended) return;
      ended = true;
      const all = readAll();
      if (id in all) {
        delete all[id];
        writeAll(all);
      }
      runningHere.delete(id);
      letGo?.();
    },
  };
};

/**
 * Look for notes from pages that are gone (on opening the app): one that died while proving is
 * kept as "interrupted" (said by InterruptedProofNotice); one that died while sending is handed
 * to the unconfirmed-call watch (pending-calls.ts) and dropped here.
 */
export const checkInterruptedProofs = async (
  locks: Locks | undefined = browserLocks(),
  now = Date.now(),
): Promise<void> => {
  if (!locks) return;
  const candidates = Object.values(readAll(now)).filter((n) => n.phase !== 'interrupted' && !runningHere.has(n.id));
  if (candidates.length === 0) return;
  let held: ReadonlySet<string>;
  try {
    held = new Set(((await locks.query()).held ?? []).map((l) => l.name ?? ''));
  } catch {
    return;
  }
  const already = pendingCalls();
  const fresh = readAll(now);
  let changed = false;
  for (const n of candidates) {
    const cur = fresh[n.id];
    if (!cur || cur.phase === 'interrupted' || runningHere.has(n.id)) continue;
    if (held.has(LOCK_PREFIX + n.id)) continue;
    changed = true;
    if (cur.phase === 'sending' && cur.sending) {
      if (!(cur.sending.identifier in already))
        notePending({
          ...cur.sending,
          contract: cur.contract,
          about: cur.about,
          ...(cur.address ? { address: cur.address } : {}),
          ...(cur.receipt ? { receipt: cur.receipt } : {}),
        });
      delete fresh[n.id];
    } else fresh[n.id] = { ...cur, phase: 'interrupted' };
  }
  if (changed) writeAll(fresh);
};

/** Claims whose page died while proving: nothing was sent for any of them. */
export const interruptedProofs = (): readonly Underway[] => {
  const now = Object.values(readAll()).filter((n) => n.phase === 'interrupted');
  if (JSON.stringify(now) !== JSON.stringify(snapshot)) snapshot = now;
  return snapshot;
};

/** The person has read the notice. */
export const dismissInterruptedProofs = (): void => {
  const all = readAll();
  let changed = false;
  for (const n of Object.values(all))
    if (n.phase === 'interrupted') {
      delete all[n.id];
      changed = true;
    }
  if (changed) writeAll(all);
};

export const onProofNotesChange = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Tests: forget everything. */
export const resetProofNotesForTests = (): void => {
  memory = undefined;
  runningHere.clear();
  snapshot = [];
  try {
    localStorage.removeItem(KEY);
  } catch {
    // none in Node
  }
};

/** Tests: every note kept now. */
export const proofNotesForTests = (): readonly Underway[] => Object.values(readAll());
