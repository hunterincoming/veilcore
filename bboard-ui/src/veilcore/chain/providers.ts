// The midnight-js providers for one call from this browser.
//
//   proofs     made in the proving worker, on this device (prover.ts)
//   keys       the proving keys from VeilCore's proof file host, each checked against this
//              build's pinned SHA-256 (proof-files.ts); /zkir and /compiler from this site
//   chain      Midnight's public indexer (read only)
//   private    in memory for the length of the call, then dropped
//   wallet     none: fresh throwaway keys for this one call (VeilCore's circuits use
//              no coins and never ask for the caller's public key), and "balancing"
//              means sealing the transaction here and handing it to the sponsor, which
//              adds the fee in a separate part it cannot use to change this one.
//
// Both ledgers (midnight-js 5): VeilCore's contracts are ledger 8 contracts (compiled before
// Midnight's ledger 9 fork) and stay so. On a network still on ledger 8 (the test networks
// until they fork) midnight-js builds a ledger 8 transaction; on one past the fork (mainnet
// since 6 Nov 2026) it builds the same call as a ledger 9 transaction. Each provider below
// therefore serves both eras, and seals with the ledger the transaction was built for.
// SPDX-License-Identifier: Apache-2.0

import { loadLedger8Protocol } from '@midnight-ntwrk/midnight-js-protocol';
import { Transaction as Ledger9Transaction, ZswapSecretKeys } from '@midnight-ntwrk/midnight-js-protocol/v9';
import {
  createMidnightProviderFromHandlers,
  createProofProviderFromProvingProviders,
  createWalletProviderFromHandlers,
  type MidnightConfig,
} from '@midnight-ntwrk/midnight-js-types';
import { indexerPublicDataProvider } from '@midnight-ntwrk/midnight-js-indexer-public-data-provider';
import { FetchZkConfigProvider } from '@midnight-ntwrk/midnight-js-fetch-zk-config-provider';
import type { ProverKey, VerifierKey, ZKIR } from '@midnight-ntwrk/midnight-js-types';
import { proofFileErrorIn, proofFileFetch } from './proof-files';
import { inMemoryPrivateStateProvider } from '../../in-memory-private-state-provider';
import type { VeilcorePrivateState } from '../../../../contract/src/witnesses';
import { browserCallDeps } from './prover-choice';
import { sendToSponsor, SponsorUnconfirmed } from './sponsor-client';
import { CALL_TTL_SECONDS, ttlFallback, type Unconfirmed } from './unconfirmed';
import { INDEXER_HTTP, INDEXER_WS } from './config';
import { NETWORK } from '../../config/network';

export const PRIVATE_STATE_ID = 'veilcorePrivateState';

/** The lifetime of the call's transaction: one hour (unconfirmed.ts CALL_TTL_SECONDS). */
export { CALL_TTL_SECONDS };

export const callConfig = (): MidnightConfig => ({ networkId: NETWORK, ttlSeconds: CALL_TTL_SECONDS });

export type Hooks = {
  readonly progress: (msg: string) => void;
  /** The sealed bytes, just before they go to the sponsor (tests read them). */
  readonly onSealed?: (bytes: Uint8Array) => void;
  /** The sponsor accepted the transaction and sent it to the network. */
  readonly onSent?: (txId: string) => void;
  /**
   * The proof is finished and sealed, and is about to go to the sponsor: from here on it may
   * have gone out (proof-underway.ts). Called before anything of the transaction leaves.
   */
  readonly onSending?: (u: Unconfirmed) => void;
};

/** A transaction that can be sealed (bound): either ledger's, as the wallet handler decodes it. */
type Bindable = {
  bind(): { serialize(): Uint8Array; identifiers(): string[]; intents?: Map<number, { ttl: Date }> };
};

/**
 * The transaction's own lifetime (ms): the latest of its intents' TTLs, which Midnight checks
 * each block's time against. `fallback` when it can't be read.
 */
export const sealedTtl = (sealed: { intents?: Map<number, { ttl: Date }> }, fallback: number): number => {
  let latest: number | undefined;
  try {
    for (const intent of sealed.intents?.values() ?? []) {
      const t = intent.ttl instanceof Date ? intent.ttl.getTime() : NaN;
      if (Number.isFinite(t)) latest = Math.max(latest ?? t, t);
    }
  } catch {
    return fallback;
  }
  return latest ?? fallback;
};

/**
 * midnight-js's FetchZkConfigProvider, except that a proving file that was wrong or could not
 * be had (proof-files.ts) is reported in its own words: the library wraps it as "Failed to
 * fetch ZK artifact", which would read as the network being down.
 */
class PinnedZkConfigProvider extends FetchZkConfigProvider<string> {
  private static plain<T>(p: Promise<T>): Promise<T> {
    return p.catch((e: unknown) => {
      throw proofFileErrorIn(e) ?? e;
    });
  }
  override getProverKey(circuitId: string): Promise<ProverKey> {
    return PinnedZkConfigProvider.plain(super.getProverKey(circuitId));
  }
  override getVerifierKey(circuitId: string): Promise<VerifierKey> {
    return PinnedZkConfigProvider.plain(super.getVerifierKey(circuitId));
  }
  override getZKIR(circuitId: string): Promise<ZKIR> {
    return PinnedZkConfigProvider.plain(super.getZKIR(circuitId));
  }
}

export const makeProviders = <PS = VeilcorePrivateState>(cacheName: string, hooks: Hooks, deps = browserCallDeps()) => {
  // Throwaway keys for this call only.
  const ephemeral = ZswapSecretKeys.fromSeed(crypto.getRandomValues(new Uint8Array(32)));
  let submitted: string | undefined;
  // The sponsor's own refusal, kept as it is: midnight-js 5 wraps a provider's failure in
  // ProviderFailedError and redacts its message, and the visitor should see the sponsor's words.
  let sponsorError: unknown;
  // Handed to the sponsor with no answer that says what became of it (unconfirmed.ts).
  let unconfirmed: Unconfirmed | undefined;

  const sealAndSend = async (tx: Bindable) => {
    // Sealing (binding) is irreversible: nobody, the sponsor included, can change the
    // call after this. The sponsor can only add its fee part next to it, or refuse.
    const sealed = tx.bind();
    const bytes = sealed.serialize();
    hooks.onSealed?.(bytes);
    hooks.progress('Sending it to VeilCore, which pays the network fee…');
    const sentAt = Date.now();
    if (hooks.onSending) {
      const identifier = sealed.identifiers()[0];
      hooks.onSending({ identifier, sentAt, ttl: sealedTtl(sealed, ttlFallback(sentAt)) });
    }
    try {
      await sendToSponsor(bytes, deps.pow, deps.fetch);
    } catch (e) {
      if (e instanceof SponsorUnconfirmed) {
        // It left this browser and may be on its way: watch for it as if sent (unconfirmed.ts),
        // but never call it sent.
        submitted = sealed.identifiers()[0];
        unconfirmed = { identifier: submitted, sentAt, ttl: sealedTtl(sealed, ttlFallback(sentAt)) };
        return sealed;
      }
      sponsorError = e;
      throw e;
    }
    // Watch for this transaction by its own identifier, not by what the sponsor says.
    submitted = sealed.identifiers()[0];
    hooks.onSent?.(submitted);
    return sealed;
  };

  const walletProvider = createWalletProviderFromHandlers({
    getCoinPublicKey: () => ephemeral.coinPublicKey,
    getEncryptionPublicKey: () => ephemeral.encryptionPublicKey,
    v8: async (tx) => {
      const { Transaction } = await loadLedger8Protocol();
      return sealAndSend(tx.deserialize({ v8: Transaction }));
    },
    v9: (tx) => sealAndSend(tx.deserialize({ v9: Ledger9Transaction })),
  });

  const sent = (): Promise<string> =>
    submitted ? Promise.resolve(submitted) : Promise.reject(new Error('Nothing was sent to the sponsor.'));

  // The worker proves VeilCore's circuits (ZKIR v2, as compiled) for either ledger's
  // transaction: the circuit and its keys are the same; only the transaction around them differs.
  const proving = deps.proving(cacheName);

  return {
    privateStateProvider: inMemoryPrivateStateProvider<typeof PRIVATE_STATE_ID, PS>(),
    publicDataProvider:
      deps.publicData ?? indexerPublicDataProvider(INDEXER_HTTP ?? '', INDEXER_WS ?? '', globalThis.WebSocket as never),
    // VeilCore's artifacts come from compactc 0.31, which writes compiler/contract-info.json
    // (it names runtime 0.16, so midnight-js treats the contract as ledger 8) but no integrity
    // manifest. 'require-if-present': a manifest, if one is ever served, must cover every file.
    // The verifier keys are still compared with the chain's before anything is proved
    // (actions.ts), which is the check that matters.
    zkConfigProvider: new PinnedZkConfigProvider(deps.origin, {
      fetchFunc: deps.proofFilesHost
        ? proofFileFetch(deps.fetch, { host: deps.proofFilesHost, siteOrigin: deps.origin })
        : deps.fetch,
      verify: 'require-if-present',
    }),
    proofProvider: createProofProviderFromProvingProviders({ v8: proving, v9: proving }),
    walletProvider,
    midnightProvider: createMidnightProviderFromHandlers({ v8: sent, v9: sent }),
    config: callConfig(),
    /** Why the sponsor refused this call, if it did (see sponsorError above). */
    sponsorFailure: (): unknown => sponsorError,
    /** Handed to the sponsor, but whether it went on to Midnight is not known (unconfirmed.ts). */
    unconfirmed: (): Unconfirmed | undefined => unconfirmed,
  };
};
