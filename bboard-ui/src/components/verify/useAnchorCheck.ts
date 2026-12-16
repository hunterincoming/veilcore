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

import { useEffect, useState } from 'react';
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
 * A row that isn't let through waits for its next turn. A record's own page isn't counted.
 */
export const LIST_RECHECKS_PER_MINUTE = 6;
const listGrants: number[] = [];
export const listRecheckAllowed = (now = Date.now()): boolean => {
  while (listGrants.length && now - listGrants[0] >= 60_000) listGrants.shift();
  if (listGrants.length >= LIST_RECHECKS_PER_MINUTE) return false;
  listGrants.push(now);
  return true;
};
/** For tests: forget the list's grants. */
export const __resetListRechecks = (): void => {
  listGrants.length = 0;
};

const inView = (): boolean => typeof document === 'undefined' || document.visibilityState !== 'hidden';
const online = (): boolean => typeof navigator === 'undefined' || navigator.onLine !== false;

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
  // `round` re-asks; `tries` counts the waits so far, whether or not one was let through.
  const [round, setRound] = useState(0);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    setProof('checking');
    setRound(0);
    setTries(0);
  }, [fingerprint]);
  useEffect(() => {
    let live = true;
    // A later round keeps what is shown until the new answer comes.
    void recordProof(fingerprint).then((p) => live && setProof(p));
    return () => {
      live = false;
    };
  }, [fingerprint, round]);
  const anchor = useAnchorCheck(proof);
  const again = !!fingerprint && worthAskingAgain(proof, anchor, checker);
  useEffect(() => {
    if (!again) return;
    // Not while the page is out of view or the device has no connection: it asks when either
    // comes back (once, at this same pace).
    const ask = () => {
      if (!inView() || !online()) return;
      setTries((n) => n + 1);
      if (!list || listRecheckAllowed()) setRound((n) => n + 1);
    };
    const timer = setTimeout(ask, recheckDelay(tries));
    let last = Date.now();
    const onBack = () => {
      // Coming back into view (or online) asks at once, but not more often than the first wait.
      if (Date.now() - last < DATE_REFRESH_MS) return;
      last = Date.now();
      ask();
    };
    document.addEventListener('visibilitychange', onBack);
    window.addEventListener('online', onBack);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onBack);
      window.removeEventListener('online', onBack);
    };
  }, [again, tries, list]);
  return { proof, anchor };
};
