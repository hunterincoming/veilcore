// A record's date, as every page shows it: its inclusion proof (checked here) and the
// registry's anchor looked up on Midnight (veilcore/chain/anchor-lookup.ts). The plant
// page's status card, its "Date on Midnight" section and its History use useRecordDate,
// and the check page uses useAnchorCheck on its own proof, so they all read one answer.
//
// A holder's page asks again by itself while the date isn't settled (new-user run, 15 Dec 2026:
// a record page and the records list sat on an old answer until reloaded, and could disagree
// with each other): after a minute, then two, four, eight, then every fifteen, while the page is
// in view and the device is online. A settled date (checked on Midnight, or contradicted there)
// is never asked again; a check page stops for a proof code the registry doesn't know; and the
// records list shares a small allowance however many rows are waiting.
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useRef, useState } from 'react';
import { proofFor, type ProofState } from '../../veilcore/proofs';
import { lookUpAnchor } from '../../veilcore/chain/anchor-lookup';
import type { AnchorState } from './anchor-words';

/** Parts of one page asking at once share one request; a later visit asks again. */
const PROOF_TTL_MS = 15_000;
const proofs = new Map<string, { at: number; p: Promise<ProofState> }>();

/** The record's inclusion proof, checked against its fingerprint (proofs.ts). */
export const recordProof = (fingerprint?: string): Promise<ProofState> => {
  if (!fingerprint) return Promise.resolve({ status: 'none' });
  const hit = proofs.get(fingerprint);
  if (hit && Date.now() - hit.at < PROOF_TTL_MS) return hit.p;
  const p = proofFor(fingerprint);
  proofs.set(fingerprint, { at: Date.now(), p });
  return p;
};

/** The proof's anchor, looked up on Midnight: undefined when there is no transaction to look up. */
export const useAnchorCheck = (proof: ProofState | 'checking' | undefined): AnchorState | undefined => {
  const [anchor, setAnchor] = useState<AnchorState | undefined>(undefined);
  useEffect(() => {
    const reported = proof !== undefined && proof !== 'checking' && proof.status === 'anchor-reported';
    const lookup = reported ? lookUpAnchor(proof.proof) : undefined;
    if (!lookup) {
      setAnchor(undefined);
      return;
    }
    let live = true;
    // Asking again keeps the answer already shown until the new one comes, so a page that
    // refreshes by itself doesn't flash "Looking it up…" every minute.
    setAnchor((was) => (was === undefined ? 'checking' : was));
    void lookup.then((r) => live && setAnchor(r));
    return () => {
      live = false;
    };
  }, [proof]);
  return anchor;
};

/** The first wait before asking again; each later wait doubles, up to RECHECK_MAX_MS. */
export const DATE_REFRESH_MS = 60_000;
export const RECHECK_MAX_MS = 15 * 60_000;
/** The wait before the nth re-ask (0 first): 1, 2, 4, 8, then every 15 minutes. Never once a minute for ever. */
export const recheckDelay = (n: number): number => Math.min(DATE_REFRESH_MS * 2 ** Math.min(n, 10), RECHECK_MAX_MS);

/**
 * Whether a record's date is settled: its batch root was found on Midnight (checked), or what
 * Midnight said contradicts the registry (failed), or this build can't check it at all. Anything
 * else (no batch yet, a batch with no date stamp yet, a look-up still running or that couldn't be
 * made) can still change.
 */
export const dateSettled = (proof: ProofState | 'checking', anchor: AnchorState | undefined): boolean =>
  proof !== 'checking' &&
  proof.status === 'anchor-reported' &&
  anchor !== undefined &&
  anchor !== 'checking' &&
  (anchor.status === 'checked' || (anchor.status === 'failed' && !anchor.notFound) || anchor.status === 'not-checked');

/**
 * Whether a page asks again for this record's date. Never once it is settled. A public check
 * page stops when the registry has never heard of the proof code (a plain "not batched": a
 * stranger's unknown or mistyped code would otherwise be asked about for as long as the page
 * stays open); the holder's own pages keep asking, because their record is on its way to a batch.
 */
export const worthAskingAgain = (
  proof: ProofState | 'checking',
  anchor: AnchorState | undefined,
  checker: boolean,
): boolean => {
  if (proof === 'checking' || dateSettled(proof, anchor)) return false;
  return !(checker && proof.status === 'none' && !proof.unreachable);
};

/**
 * The records list's share of re-asks: at most this many a minute across every row, so a list of
 * a hundred waiting records (a bulk import) is a handful of requests a minute, not a hundred.
 * A row that isn't let through tries again shortly, at its same place in the back-off (being
 * refused never makes a row wait longer). When one row comes back with a date, a batch has
 * landed: for the next few minutes the allowance is LIST_BURST_PER_MINUTE and every waiting row
 * asks again soon, so the list catches up with a record's own page within minutes (review of
 * #407: six rows a round, all backing off together, took a hundred rows about four hours).
 * A record's own page isn't counted.
 */
export const LIST_RECHECKS_PER_MINUTE = 6;
export const LIST_BURST_PER_MINUTE = 30;
export const LIST_BURST_MS = 5 * 60_000;
/** A refused row tries again after this long. */
export const LIST_RETRY_MS = 20_000;
const listGrants: number[] = [];
let burstUntil = 0;
const landed = new Set<() => void>();
export const listRecheckAllowed = (now = Date.now()): boolean => {
  while (listGrants.length && now - listGrants[0] >= 60_000) listGrants.shift();
  if (listGrants.length >= (now < burstUntil ? LIST_BURST_PER_MINUTE : LIST_RECHECKS_PER_MINUTE)) return false;
  listGrants.push(now);
  return true;
};
/** A list row came back dated: open the allowance for a while and tell every waiting row. */
export const listBatchLanded = (now = Date.now()): void => {
  burstUntil = now + LIST_BURST_MS;
  landed.forEach((l) => l());
};
/** For tests: forget the list's grants. */
export const __resetListRechecks = (): void => {
  listGrants.length = 0;
  burstUntil = 0;
  landed.clear();
};

const inView = (): boolean => typeof document === 'undefined' || document.visibilityState !== 'hidden';
const online = (): boolean => typeof navigator === 'undefined' || navigator.onLine !== false;

type Timers = {
  set: (fn: () => void, ms: number) => unknown;
  clear: (t: unknown) => void;
  now: () => number;
  random: () => number;
};
const REAL_TIMERS: Timers = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (t) => clearTimeout(t as ReturnType<typeof setTimeout>),
  now: () => Date.now(),
  random: () => Math.random(),
};

/**
 * The re-asking for one record on one page, apart from React so its timing can be tested.
 *   - It waits recheckDelay(n) before the nth re-ask.
 *   - A wait that ends while the page can't ask (out of view, or offline) is remembered as due:
 *     `back()` asks at once when the page can again, however soon that is. It is never dropped
 *     (review of #407: a wait that ended while hidden left no timer, and a quick return was
 *     skipped, so the page sat on "waiting" until reloaded).
 *   - `back()` while a wait is still running asks early only when the last ask is at least the
 *     first wait old; either way a timer is always left running.
 *   - `back()` when the page still can't ask (it is called on hide as well as show) does nothing.
 *   - With `allowed` (the list's allowance): a refusal tries again after LIST_RETRY_MS, at the
 *     same place in the back-off. `soon()` starts the back-off over and asks within `within` ms.
 */
export const startRechecker = (o: {
  ask: () => void;
  able: () => boolean;
  allowed?: () => boolean;
  timers?: Timers;
}): { back: () => void; soon: (within: number) => void; stop: () => void; pending: () => boolean } => {
  const t = o.timers ?? REAL_TIMERS;
  let tries = 0;
  let timer: unknown;
  let due = false;
  let stopped = false;
  let last = t.now();
  const arm = (ms: number) => {
    if (stopped) return;
    if (timer !== undefined) t.clear(timer);
    timer = t.set(fire, ms);
  };
  const attempt = () => {
    due = false;
    if (o.allowed && !o.allowed()) return arm(LIST_RETRY_MS);
    last = t.now();
    tries += 1;
    o.ask();
    arm(recheckDelay(tries));
  };
  function fire() {
    timer = undefined;
    if (stopped) return;
    if (!o.able()) {
      due = true;
      return;
    }
    attempt();
  }
  arm(recheckDelay(0));
  return {
    back: () => {
      if (stopped || !o.able()) return;
      if (due || t.now() - last >= DATE_REFRESH_MS) attempt();
    },
    soon: (within) => {
      if (stopped) return;
      tries = 0;
      if (!due) arm(Math.floor(t.random() * within));
    },
    stop: () => {
      stopped = true;
      if (timer !== undefined) t.clear(timer);
      timer = undefined;
    },
    pending: () => timer !== undefined || due,
  };
};

const dated = (p: ProofState | 'checking'): boolean => p !== 'checking' && p.status === 'anchor-reported';

/**
 * A record's proof and its anchor's look-up; asked again until settled (the rules above).
 * `checker`: a public check page (DocumentCheck, ClaimCheck, TwoClaimCheck, VerifyPage).
 * `list`: a row of the records list, which shares the list's allowance.
 */
export const useRecordDate = (
  fingerprint?: string,
  opts: { checker?: boolean; list?: boolean } = {},
): { proof: ProofState | 'checking'; anchor: AnchorState | undefined } => {
  const { checker = false, list = false } = opts;
  const [proof, setProof] = useState<ProofState | 'checking'>('checking');
  const [round, setRound] = useState(0);
  const shown = useRef(proof);
  shown.current = proof;
  useEffect(() => {
    setProof('checking');
    setRound(0);
  }, [fingerprint]);
  useEffect(() => {
    let live = true;
    // A later round keeps what is shown until the new answer comes.
    void recordProof(fingerprint).then((p) => {
      if (!live) return;
      // A list row that comes back with a date on a later round: its batch has landed, so the
      // other waiting rows are let through too.
      if (list && round > 0 && dated(p) && !dated(shown.current)) listBatchLanded();
      setProof(p);
    });
    return () => {
      live = false;
    };
  }, [fingerprint, round, list]);
  const anchor = useAnchorCheck(proof);
  const again = !!fingerprint && worthAskingAgain(proof, anchor, checker);
  useEffect(() => {
    if (!again) return;
    const r = startRechecker({
      ask: () => setRound((n) => n + 1),
      able: () => inView() && online(),
      ...(list ? { allowed: () => listRecheckAllowed() } : {}),
    });
    // Called on hide as well as show, and on going offline's opposite: the rechecker ignores
    // the calls it can't act on.
    const onBack = () => r.back();
    // Another row's batch landed: ask soon, spread over a couple of minutes.
    const onLanded = () => r.soon(2 * 60_000);
    document.addEventListener('visibilitychange', onBack);
    window.addEventListener('online', onBack);
    if (list) landed.add(onLanded);
    return () => {
      r.stop();
      document.removeEventListener('visibilitychange', onBack);
      window.removeEventListener('online', onBack);
      landed.delete(onLanded);
    };
  }, [again, list]);
  return { proof, anchor };
};
