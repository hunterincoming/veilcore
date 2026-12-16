// A record's date, as every page shows it: its inclusion proof (checked here) and the
// registry's anchor looked up on Midnight (veilcore/chain/anchor-lookup.ts). The plant
// page's status card, its "Date on Midnight" section and its History use useRecordDate,
// and the check page uses useAnchorCheck on its own proof, so they all read one answer.
//
// A holder's page asks again by itself while the date isn't settled (new-user run, 15 Dec 2026:
// a record page and the records list sat on an old answer until reloaded, and could disagree
// with each other): once a minute while the page is in view, and at once when it comes back
// into view. A settled date (checked on Midnight, or contradicted there) is never asked again.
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

/** How often a holder's page asks again while a record's date isn't settled. */
export const DATE_REFRESH_MS = 60_000;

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

const inView = (): boolean => typeof document === 'undefined' || document.visibilityState !== 'hidden';

/** A record's proof and its anchor's look-up, for the holder's own pages; asked again until settled. */
export const useRecordDate = (
  fingerprint?: string,
): { proof: ProofState | 'checking'; anchor: AnchorState | undefined } => {
  const [proof, setProof] = useState<ProofState | 'checking'>('checking');
  const [round, setRound] = useState(0);
  useEffect(() => {
    setProof('checking');
    setRound(0);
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
  const settled = dateSettled(proof, anchor);
  useEffect(() => {
    if (!fingerprint || proof === 'checking' || settled) return;
    const again = () => setRound((n) => n + 1);
    const timer = setTimeout(() => {
      if (inView()) again();
    }, DATE_REFRESH_MS);
    const onShow = () => {
      if (inView()) again();
    };
    document.addEventListener('visibilitychange', onShow);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [fingerprint, proof, settled, round]);
  return { proof, anchor };
};
