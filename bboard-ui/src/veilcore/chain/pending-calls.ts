// Calls from this browser whose sending couldn't be confirmed (unconfirmed.ts), kept until Midnight
// says what became of them: in this browser's storage beside the outbox (outbox.ts), so a reload
// goes on watching, and the same call isn't sent twice while it can still land.
//
//   checking   it may still land: the screens that sent it keep their button off and say not to
//              send it again before its time (useChainCall.ts, the claim panels, the import's
//              stamp queue), and the call itself refuses to go (actions.ts, claims-call.ts);
//   landed     it reached Midnight after all: kept to say so, until the person has seen it;
//   gone       Midnight's latest block is past its lifetime and it isn't there: it can't land,
//              so it is dropped, and the screens say it can be tried again.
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
  type LandingCheck,
  type Unconfirmed,
  type WatchClock,
} from './unconfirmed';

export type PendingCall = Unconfirmed & {
  /** Which contract it called: VeilCore's main one, or the claims contract. */
  readonly contract: 'main' | 'claims';
  /** The records it was about (their ids), so a screen about them knows to wait. */
  readonly about: readonly string[];
  readonly state: 'checking' | 'landed';
};

/** Kept at most this long, whatever happens: a lifetime is an hour, so a week is plenty. */
const KEEP_MS = 7 * 24 * 3600_000;
/** When Midnight can't be asked, ask again after this long. */
export const RECHECK_MS = 60_000;

const valid = (v: unknown): v is PendingCall =>
  isObject(v) &&
  isString(v.identifier) &&
  /^[0-9a-f]+$/.test(v.identifier) &&
  isNumber(v.sentAt) &&
  isNumber(v.ttl) &&
  (v.contract === 'main' || v.contract === 'claims') &&
  Array.isArray(v.about) &&
  v.about.every(isString) &&
  (v.state === 'checking' || v.state === 'landed');

const listeners = new Set<() => void>();
let snapshot: Readonly<Record<string, PendingCall>> = {};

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
  listeners.forEach((l) => l());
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
const outcomes = new Map<string, { readonly outcome: 'landed' | 'cannot-land'; readonly call: PendingCall }>();
export const outcomeOf = (identifier: string) => outcomes.get(identifier);

export const notePending = (call: Omit<PendingCall, 'state'>): void =>
  write({ ...pendingCalls(), [call.identifier]: { ...call, state: 'checking' } });

/** Midnight answered: drop it, or (landed, for a screen to say so) keep it as landed. */
const settle = (call: PendingCall, outcome: 'landed' | 'cannot-land', keepLanded: boolean): void => {
  outcomes.set(call.identifier, { outcome, call });
  const all = pendingCalls();
  if (outcome === 'landed' && keepLanded) all[call.identifier] = { ...call, state: 'landed' };
  else delete all[call.identifier];
  write(all);
};

/** The person has seen that it landed. */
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

/** It reached Midnight after all. */
export const landedAfterAll = (identifier: string): string =>
  `It reached Midnight after all (transaction ${identifier}), so it went through. There’s no need to send it again.`;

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
  meta: { readonly contract: PendingCall['contract']; readonly about?: readonly string[] },
  check: LandingCheck = indexerCheck(),
  clock: WatchClock = {},
): Promise<void> => {
  const call: PendingCall = { ...u, contract: meta.contract, about: [...(meta.about ?? [])], state: 'checking' };
  notePending(call);
  watching.add(u.identifier);
  let outcome: 'landed' | 'cannot-land';
  try {
    outcome = await watchLanding(u, check, clock);
  } catch (e) {
    throw new Error(couldNotConfirm(u), { cause: e });
  } finally {
    watching.delete(u.identifier);
  }
  settle(call, outcome, false);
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
            try {
              const outcome = await watchLanding(call, check, {
                ...clock,
                untilMs: Math.max(call.ttl + LANDING_GRACE_MS, now() + 2 * 60_000),
              });
              settle(call, outcome, true);
              return;
            } catch {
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
};
