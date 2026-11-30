// Types for the parts of verify-core.js the site imports (the rest is verify.html's).
// SPDX-License-Identifier: Apache-2.0

export type StampRead =
  | {
      readonly status: 'bitcoin' | 'pending';
      readonly bitcoin: readonly { readonly height: number; readonly merkleRoot: string | null }[];
      readonly pending: readonly string[];
    }
  | { readonly status: 'other-root' | 'unreadable'; readonly reason: string };

export declare const VeilcoreVerify: {
  readStamp(bytes: Uint8Array, rootHex: string): Promise<StampRead>;
  /** Which date to rely on: a token more than TOKEN_EARLY_MS before the earliest ledger date is a conflict. */
  dateRule(
    ledger: readonly (string | number | null | undefined)[],
    tokens: readonly (string | number | null | undefined)[],
  ): { readonly ledger: string | null; readonly conflicts: readonly boolean[]; readonly conflict: boolean };
  readonly TOKEN_EARLY_MS: number;
  /** A time to the minute in UTC ("2026-11-28 17:05 UTC"), or null. */
  utc(t: string | number): string | null;
};
