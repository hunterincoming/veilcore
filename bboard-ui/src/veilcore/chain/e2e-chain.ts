// Only in the end-to-end build (package.json e2e:build sets VITE_E2E_FIXTURES=1): a stand-in for
// the two Midnight steps a license page takes once a license is live, so a browser test can open
// the REAL license page (LicenseDetail, RealLicensePanel) and revoke from it. A test sets
// `window.__veilcoreE2EChain` before the site's scripts run (e2e/royalty-revoke.spec.ts):
//   status  what licenseStatusNow reads for a license (license-invites.ts);
//   stamp   what anchorOnChain answers, so a sealed record's key date stamp lands
//           (e2e/first-five-minutes.spec.ts);
//   revoke  what revokeLicenseOnChain answers, in place of a proof and a transaction;
//   prove   what a range or value claim's call answers (prove-number.ts), in place of a proof
//           and a transaction, so the "Prove a fact" panel can be used (e2e/marker-claims.spec.ts);
//   claim   what checkClaim answers for a claim link (claim-check.ts), or 'checking' to stay
//           unanswered, so the check page can be opened in each state (e2e/claim-words.spec.ts);
//   proveTwo  what a claim about two records answers (prove-two.ts), in place of a proof and a
//           transaction, so "Compare two of your records" can be used (e2e/two-record-claims.spec.ts);
//   twoClaim  what checkTwoClaim answers for such a link (claim-check.ts), or 'checking';
//   claimAt what the claims contract recorded for one transaction (a claim about two records, a
//           range or value claim, or a lab signature's proveAttested), in plain JSON, with its block
//           when the test gives one: with it and no `twoClaim` (or `claim`), the check page runs its
//           own comparison, lab signatures included (e2e/lab-signed-two-record.spec.ts,
//           e2e/proof-request.spec.ts);
//   watch   what the app-open check reads for a record it date stamped (record-watch.ts), in place
//           of the contract's state, so its warning can be shown (e2e/record-watch.spec.ts).
// In every other build the condition below is a constant false, so this returns undefined and
// nothing on a page, in a URL or in storage can reach it (royalty-pay.test.ts checks the gate).
// SPDX-License-Identifier: Apache-2.0

import type { ClaimVerdict } from '../claim-link';
import type { ChainView } from '../record-watch';
import type { TwoVerdict } from '../two-record-claims';
import type { Claim } from '../../../../contract/src/verify-claims';

export type E2EChain = {
  readonly status?: (commitment: string, issuerRecord: string) => 'PENDING' | 'ACTIVE' | 'none';
  readonly revoke?: (commitment: string, issuerRecord: string) => { txId: string; blockTime?: number };
  readonly stamp?: () => { txId: string; blockHeight: number; blockTime?: number };
  readonly claim?: (link: unknown) => ClaimVerdict | 'checking';
  readonly watch?: (identity: string, expectedRecovery?: string) => ChainView | null;
  readonly proveTwo?: (call: { circuit: 'proveDistinct' | 'proveUnchanged'; mayChange?: number[] }) => {
    contract: string;
    txId: string;
    blockHeight: number;
    blockTime?: number;
  };
  readonly twoClaim?: (link: unknown) => TwoVerdict | 'checking';
  readonly claimAt?: (txId: string) => StandInClaim;
  readonly prove?: (call: { circuit: 'proveRange' | 'proveValue'; slot: number; op?: string; bound?: string }) => {
    contract: string;
    txId: string;
    blockHeight: number;
    blockTime?: number;
  };
};

/** One call's recorded claim as a test writes it: hex for bytes, decimal strings for a key's coordinates. */
export type StandInClaim = {
  readonly kind: Claim['kind'];
  readonly record: string;
  readonly other?: string;
  readonly schema: string;
  readonly mayChange?: boolean[];
  readonly attester?: { readonly x: string; readonly y: string };
  /** A range or value claim: its slot, the value published (hex), or the bound and direction. */
  readonly slot?: number;
  readonly value?: string;
  readonly bound?: string;
  readonly op?: 'at least' | 'at most';
  /** The block the call landed in, when the test sets one (3700001 otherwise). */
  readonly blockHeight?: number;
  readonly blockTime?: number;
};

const bytes = (h: string): Uint8Array => Uint8Array.from(h.match(/../g) ?? [], (b) => parseInt(b, 16));

/** A stand-in's claim as the check reads one from Midnight (verify-claims.ts Claim). */
export const claimFromStandIn = (c: StandInClaim): Claim => ({
  kind: c.kind,
  record: bytes(c.record),
  schema: bytes(c.schema),
  ...(c.other ? { other: bytes(c.other) } : {}),
  ...(c.mayChange ? { mayChange: [...c.mayChange] } : {}),
  ...(c.attester ? { attester: { x: BigInt(c.attester.x), y: BigInt(c.attester.y) } } : {}),
  ...(c.slot !== undefined ? { slot: c.slot } : {}),
  ...(c.value !== undefined ? { value: bytes(c.value) } : {}),
  ...(c.bound !== undefined ? { bound: BigInt(c.bound) } : {}),
  ...(c.op !== undefined ? { op: c.op } : {}),
});

/** The block a stand-in claim landed in: the test's, or one block for all. */
export const standInBlock = (c: StandInClaim): { blockHeight: number; blockTime?: number } => ({
  blockHeight: c.blockHeight ?? 3700001,
  ...(c.blockTime !== undefined ? { blockTime: c.blockTime } : {}),
});

export const e2eChain = (): E2EChain | undefined =>
  import.meta.env.VITE_E2E_FIXTURES === '1'
    ? (globalThis as { __veilcoreE2EChain?: E2EChain }).__veilcoreE2EChain
    : undefined;
