// Types for pins.mjs, so the operator tool (bboard-cli/src/launcher/committee.ts) can import it.
// SPDX-License-Identifier: Apache-2.0
export type PinnedContract = {
  readonly address: string;
  readonly name: string;
  readonly version: number;
  readonly label: string;
};
export declare const MAINNET_DEPLOYMENTS: string;
export declare const mainnetPinnedContracts: (from?: {
  deployments?: unknown;
  guard?: { ok: true; veilcore: string } | { ok: false; problem: string };
}) => { ok: true; contracts: PinnedContract[] } | { ok: false; problem: string };
export declare const SECOND_PIN: Readonly<Record<string, string>>;
export declare const MAINNET_ADDRESSES: readonly string[];
export declare const isMainnetAddress: (
  address: string,
  from?: { deployments?: unknown; guard?: { ok: true; veilcore: string; claims?: string } | { ok: false; problem: string } },
) => boolean;
