// SPDX-License-Identifier: Apache-2.0
/**
 * The one way this tool opens a contract's compiled keys and circuits for proving.
 *
 * Since Ledger 9, midnight-js 5 checks every key and circuit file against the compiler's
 * integrity list (compiler/contract-manifest.json), and by default refuses a build that has
 * none. The v1 contracts are compiled with compactc 0.31.1, which writes no such list, and
 * cannot be recompiled with a newer one: the keys would change and no longer match the
 * contracts on chain. So the check runs only when a list is there ('require-if-present'),
 * as the sponsor (sponsor/src/chain.ts) and the site (bboard-ui/src/veilcore/chain/providers.ts)
 * already do. If a list is there, every file must be on it and match it, or it is refused.
 *
 * What checks the v1 build instead: on mainnet, before anything is sent, every key, circuit
 * and the contract code are compared with docs/fingerprints.md as committed (keys-check.ts).
 * A list written next to the keys would add nothing to that: whoever can change the keys can
 * change the list beside them.
 *
 * midnight-js reports the missing list once per file it reads, three per proof. This says it
 * once, in this tool's log.
 */
import { NodeZkConfigProvider } from '@midnight-ntwrk/midnight-js-node-zk-config-provider';

export const NO_LIST_NOTE =
  'These compiled keys have no integrity list (the pinned compiler, 0.31.1, writes none), so ' +
  'midnight-js does not check them itself. On mainnet this tool checks them against ' +
  'docs/fingerprints.md before anything is sent.';

export const keyLoader = <K extends string>(
  directory: string,
  logger: { readonly info: (message: string) => void },
): NodeZkConfigProvider<K> => {
  let told = false;
  return new NodeZkConfigProvider<K>(directory, {
    verify: 'require-if-present',
    onWarn: () => {
      if (told) return;
      told = true;
      logger.info(NO_LIST_NOTE);
    },
  });
};
