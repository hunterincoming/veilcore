// Calls from this browser whose sending couldn't be confirmed (unconfirmed.ts), kept until Midnight
// says what became of them: in this browser's storage beside the outbox (outbox.ts), so a reload
// goes on watching, and the same call isn't sent twice while it can still land.
//
//   checking   it may still land: the screens that sent it keep their button off and say not to
//              send it again before its time (useChainCall.ts, the claim panels, the import's
//              stamp queue), and the call itself refuses to go (actions.ts, claims-call.ts);
//   landed     it reached Midnight after all: its receipt is kept as for any call that went
//              through (the claim and its link, the key's date stamp: pending-receipts.ts), and
//              it is kept to say so until the person closes the notice;
//   unknown    Midnight couldn't be checked for a day (GIVE_UP_MS): the screens stop waiting,
//              and say it may or may not have gone out, with the transaction to look up;
//   gone       Midnight's latest block is past its lifetime and it isn't there: it can't land,
//              so it is dropped, a key stamp held for it may be tried again, and the screens say so.
//
// Whatever this browser's clock says, a call is only let go on Midnight's word (unconfirmed.ts
// watchLanding). The watch runs while a screen that shows these is open (usePendingCalls), every
// second for the first minute, then every 12 seconds; and when Midnight can't be asked, once a
// minute. Nothing here leaves the browser except the transaction's identifier, in the same
// public look-up every call already makes.
// SPDX-License-Identifier: Apache-2.0

import { isNumber, isObject, isString } from '../json';
import { storeUnconfirmedCalls, unconfirmedCallsStored } from '../outbox';
import { INDEXER_HTTP } from './config';
import {
  couldNotConfirm,
  didNotLand,
  LANDING_GRACE_MS,
  landingCheck,
  watchLanding,
  type Landing,
  type LandingCheck,
  type Unconfirmed,
  type WatchClock,
} from './unconfirmed';

/**
 * What to keep if it turns out to have landed while this page wasn't watching it in the call
 * itself (after a reload, or after the call's own watch couldn't reach Midnight): what the call
 * would have kept on success, less the transaction's hash and block (pending-receipts.ts).
 */
export type PendingReceipt =
  | { readonly kind: 'claim'; readonly recordId: string; readonly claim: Readonly<Record<string, unknown>> }
  | { readonly kind: 'two-claim'; readonly claim: Readonly<Record<string, unknown>> }
  | { readonly kind: 'lab-signature'; readonly recordId: string }
  | { readonly kind: 'anchor'; readonly recordId: string; readonly identity: string; readonly network: string };

export type PendingCall = Unconfirmed & {
  /** Which contract it called: VeilCore's main one, or the claims contract. */
  readonly contract: 'main' | 'claims';
  /** The contract's address (for the receipt). */
  readonly address?: string;
  /** What it was about (record or license ids), so a screen about them knows to wait. */
  readonly about: readonly string[];
  readonly receipt?: PendingReceipt;
  readonly state: 'checking' | 'landed' | 'unknown';
};

/** Kept at most this long, whatever happens: a lifetime is an hour, so a week is plenty. */
const KEEP_MS = 7 * 24 * 3600_000;
/** When Midnight can't be asked, ask again after this long. */
export const RECHECK_MS = 60_000;
/** Midnight couldn't be checked for this long after it was sent: stop waiting, and say so. */
export const GIVE_UP_MS = 24 * 3600_000;

const valid = (v: unknown): v is PendingCall =>
  isObject(v) &&
  isString(v.identifier) &&
  /^[0-9a-f]+$/.test(v.identifier) &&
  isNumber(v.sentAt) &&
  isNumber(v.ttl) &&
  (v.contract === 'main' || v.contract === 'claims') &&
  Array.isArray(v.about) &&
  v.about.every(isString) &&
  (v.address === undefined || isString(v.address)) &&
  (v.receipt === undefined || (isObject(v.receipt) && isString(v.receipt.kind))) &&
  (v.state === 'checking' || v.state === 'landed' || v.state === 'unknown');

const listeners = new Set<() => void>();
let snapshot: Readonly<Record<string, PendingCall>> = {};
/** Moves on whenever the screens should look again (usePendingCalls), even with nothing stored changed. */
let generation = 0;
export const pendingGeneration = (): number => generation;
const wake = (): void => {
  generation += 1;
  listeners.forEach((l) => l());
};

/** Every call kept here, by transaction identifier (old ones dropped as they are read). */
export const pendingCalls = (now = Date.now()): Record<string, PendingCall> => {
  const out: Record<string, PendingCall> = {};
  for (const [id, v] of Object.entries(unconfirmedCallsStored()))
    if (valid(v) && v.identifier === id && now - v.sentAt < KEEP_MS) out[id] = v;
  return out;
};

const write = (all: Record<string, PendingCall>): void => {
  storeUnconfirmedCalls(all);
  snapshot = all;
  wake();
};

export const onPendingCallsChange = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The same object until something changes (for useSyncExternalStore). */
export const pendingCallsSnapshot = (): Readonly<Record<string, PendingCall>> => {
  const all = pendingCalls();
  if (JSON.stringify(all) !== JSON.stringify(snapshot)) snapshot = all;
  return snapshot;
};

/** What Midnight said about a call this page watched: kept for this visit, to word the screens. */
type Outcome = 'landed' | 'cannot-land' | 'unknown';
const outcomes = new Map<string, { readonly outcome: Outcome; readonly call: PendingCall }>();
export const outcomeOf = (identifier: string) => outcomes.get(identifier);

export const notePending = (call: Omit<PendingCall, 'state'>): void =>
  write({ ...pendingCalls(), [call.identifier]: { ...call, state: 'checking' } });

/**
 * Midnight answered (or couldn't be asked for a day). Can't land: dropped, and a key stamp held
 * for it may go again. Landed, seen here only after the call itself had ended (`resumed`): its
 * receipt is kept as on any success, and it stays to say so. Unknown: kept, not holding anything.
 */
const settle = async (call: PendingCall, outcome: Outcome, resumed: boolean, seen?: Landing): Promise<void> => {
  outcomes.set(call.identifier, { outcome, call });
  if (resumed || outcome === 'cannot-land') {
    try {
      const r = await import('./pending-receipts');
      if (outcome === 'landed') await r.keepLandedReceipt(call, seen);
      if (outcome === 'cannot-land') await r.releaseAfterCannotLand(call);
    } catch {
      // The receipt or the stamp's retry couldn't be written: the notice still says what happened.
    }
  }
  const all = pendingCalls();
  if (resumed && outcome !== 'cannot-land')
    all[call.identifier] = { ...call, state: outcome === 'landed' ? 'landed' : 'unknown' };
  else delete all[call.identifier];
  write(all);
};

/** The person has seen that it landed, or that it couldn't be checked. */
export const dismissPending = (identifier: string): void => {
  const all = pendingCalls();
  if (!(identifier in all)) return;
  delete all[identifier];
  write(all);
};

/** A call about any of these records that may still land, if there is one. */
export const pendingAbout = (
  about: readonly string[],
  contract?: PendingCall['contract'],
  all: Readonly<Record<string, PendingCall>> = pendingCalls(),
): PendingCall | undefined =>
  Object.values(all).find(
    (p) => p.state === 'checking' && (!contract || p.contract === contract) && p.about.some((id) => about.includes(id)),
  );

/** The words a call is refused with while an earlier one about the same records may still land. */
export const stillPending = (p: Unconfirmed, time: string): string =>
  `Something sent from this browser may still reach Midnight (transaction ${p.identifier}). Don’t send it again before ${time}: until then it can still land, and sending it again could publish it twice.`;

/** Past its time, and Midnight still can't be asked. */
export const stillUnchecked = (identifier: string): string =>
  `We still can’t reach Midnight to check whether this went through (transaction ${identifier}). This page checks again every minute and turns the button back on as soon as Midnight answers, so you can leave and come back later. If Midnight still can’t be checked a day after it was sent, this page stops waiting and says so.`;

/** Midnight couldn't be checked for a day. */
export const gaveUp = (identifier: string): string =>
  `Midnight couldn’t be checked for a day, so this page has stopped waiting. This may or may not have gone out: look up transaction ${identifier} on a Midnight explorer before you send it again.`;

/** It reached Midnight after all. */
export const landedAfterAll = (identifier: string): string =>
  `It reached Midnight after all (transaction ${identifier}), so it went through. There’s no need to send it again.`;

/** Past the time it could land by (and a little grace), by this browser's clock: only the wording changes. */
export const pastItsTime = (p: Unconfirmed, now = Date.now()): boolean => now > p.ttl + LANDING_GRACE_MS;

/** Why a call about the same records is refused now, in words. */
export const holdWords = (p: PendingCall, time: string, now = Date.now()): string =>
  pastItsTime(p, now) ? stillUnchecked(p.identifier) : stillPending(p, time);

const indexerCheck = (): LandingCheck =>
  landingCheck(INDEXER_HTTP ?? '', (...a: Parameters<typeof fetch>) => fetch(...a));

/** Watched by this page now (the call's own watch, or the resumed one): never twice at once. */
const watching = new Set<string>();

/**
 * The call's own watch (actions.ts, claims-call.ts): kept here first, so a reload goes on with it.
 * Resolves when it lands (the call then finishes as any other; nothing is kept). Throws
 * didNotLand once Midnight says it can't land, or couldNotConfirm when Midnight can't be asked
 * (it stays kept, and is watched on: resumePendingCalls).
 */
export const watchUnconfirmed = async (
  u: Unconfirmed,
  meta: {
    readonly contract: PendingCall['contract'];
    readonly about?: readonly string[];
    readonly address?: string;
    readonly receipt?: PendingReceipt;
  },
  check: LandingCheck = indexerCheck(),
  clock: WatchClock = {},
): Promise<void> => {
  const call: PendingCall = {
    ...u,
    contract: meta.contract,
    about: [...(meta.about ?? [])],
    ...(meta.address ? { address: meta.address } : {}),
    ...(meta.receipt ? { receipt: meta.receipt } : {}),
    state: 'checking',
  };
  notePending(call);
  watching.add(u.identifier);
  let outcome: 'landed' | 'cannot-land';
  try {
    outcome = await watchLanding(u, check, clock);
  } catch (e) {
    // Kept, and no longer watched here: the screens showing it start the once-a-minute check now.
    watching.delete(u.identifier);
    wake();
    throw new Error(couldNotConfirm(u), { cause: e });
  }
  watching.delete(u.identifier);
  await settle(call, outcome, false);
  if (outcome === 'cannot-land') throw new Error(didNotLand(u));
};

/**
 * Go on watching every kept call this page isn't watching yet (after a reload, or after the call's
 * own watch couldn't reach Midnight). Started by the screens that show them (usePendingCalls).
 * Returns when each has been started; `done` (tests) resolves when they have all ended.
 */
export const resumePendingCalls = (
  check: LandingCheck = indexerCheck(),
  clock: WatchClock & { readonly recheckMs?: number } = {},
): { done: Promise<void> } => {
  const now = clock.now ?? Date.now;
  const sleep = clock.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const runs: Promise<void>[] = [];
  for (const call of Object.values(pendingCalls(now()))) {
    if (call.state !== 'checking' || watching.has(call.identifier)) continue;
    watching.add(call.identifier);
    runs.push(
      (async () => {
        try {
          while (pendingCalls(now())[call.identifier]?.state === 'checking') {
            if (now() - call.sentAt >= GIVE_UP_MS) {
              await settle(call, 'unknown', true);
              return;
            }
            let seen: Landing | undefined;
            try {
              const outcome = await watchLanding(call, check, {
                ...clock,
                untilMs: Math.max(call.ttl + LANDING_GRACE_MS, now() + 2 * 60_000),
                onLanded: (s) => (seen = s),
              });
              await settle(call, outcome, true, seen);
              return;
            } catch {
              // Still can't tell: the screens word it again (past its time, it says so), then once a minute.
              wake();
              await sleep(clock.recheckMs ?? RECHECK_MS);
            }
          }
        } finally {
          watching.delete(call.identifier);
        }
      })(),
    );
  }
  return { done: Promise.all(runs).then(() => undefined) };
};

/** Tests: forget what this page watched. */
export const resetPendingForTests = (): void => {
  outcomes.clear();
  watching.clear();
  snapshot = {};
  generation = 0;
};
