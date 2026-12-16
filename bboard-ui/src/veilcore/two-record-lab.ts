// The holder's side of a lab-signed pair (two-record-claims.ts, docs/lab-signing.md "Two records a
// lab signed"): which of a claim's two records carry a laboratory signature that is on Midnight,
// and the link with both signatures in it. Nothing is sent and the lab does nothing more: the
// holder already published each signature (proveAttested) when adding the lab's result, and the
// link only names those calls, as a one-number claim's link does (ProveNumber.tsx).
// SPDX-License-Identifier: Apache-2.0

import type { TwoClaim, TwoLabRef } from './two-record-claims';

/** What this needs of a held record: its lab signature, its call on Midnight, and a v2 result's salt. */
export type LabHeld = {
  readonly labSignature?: { readonly record: string; readonly key: string; readonly about?: string };
  readonly labOnChain?: { readonly contract: string; readonly txId: string };
  readonly labResult?: { readonly statement: { readonly bindingSalt?: string } };
};

/**
 * One record's lab signature as the link names it, or undefined: only a signature on exactly the
 * commitment the two-record claim proved (`commitment`), published on the same claims contract,
 * that checked against that commitment here (`signatureOk`, lab-attest.ts labSignatureChecks).
 */
export const labRefFor = (
  r: LabHeld | undefined,
  commitment: string,
  contract: string,
  signatureOk: (r: LabHeld) => boolean,
): TwoLabRef | undefined => {
  const sig = r?.labSignature;
  const on = r?.labOnChain;
  if (!r || !sig || !on || sig.record !== commitment || on.contract !== contract || !signatureOk(r)) return undefined;
  const salt = r.labResult?.statement.bindingSalt;
  return {
    txId: on.txId,
    attester: sig.key,
    ...(sig.about ? { about: sig.about } : {}),
    ...(sig.about && salt ? { bindingSalt: salt } : {}),
  };
};

/**
 * The claim with both records' lab signatures, when both have one (first: the claim's `record`,
 * second: its `other`). One alone is left out: the check page says "a lab signed both" or nothing.
 */
export const withLabRefs = <C extends TwoClaim>(
  c: C,
  first: LabHeld | undefined,
  second: LabHeld | undefined,
  signatureOk: (r: LabHeld) => boolean,
): C => {
  const a = labRefFor(first, c.record, c.contract, signatureOk);
  const b = labRefFor(second, c.other, c.contract, signatureOk);
  return a && b ? { ...c, attestedFirst: a, attestedSecond: b } : c;
};
