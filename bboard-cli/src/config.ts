// This file is part of midnightntwrk/example-bboard.
// Copyright (C) Midnight Foundation
// SPDX-License-Identifier: Apache-2.0
// Licensed under the Apache License, Version 2.0 (the "License");
// You may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import path from 'node:path';
import {
  defaultContainersConfiguration,
  EnvironmentConfiguration,
  getTestEnvironment,
  ProofServerClient,
  RemoteTestEnvironment,
  setContainersConfiguration,
  TestEnvironment,
} from '@midnight-ntwrk/testkit-js';
import { setNetworkId } from '../../api/src/network-id.js';
import { refused403 } from '../../scripts/v2/blockfrost.mjs';
import {
  BLOCKFROST_VARS as PROJECT_ID_VARS,
  midnightEndpoints,
  requireNoHeader,
  type MidnightEndpoints,
} from '../../scripts/v2/midnight-endpoints.mjs';
import { Logger } from 'pino';

export interface Config {
  readonly privateStateStoreName: string;
  readonly logDir: string;
  readonly zkConfigPath: string;
  getEnvironment(logger: Logger): TestEnvironment;
  readonly generateDust: boolean;
  /**
   * Mainnet: fees are paid from DUST the wallet already has (NIGHT sits on Cardano and
   * generates DUST cross-chain), so the CLI does not wait for NIGHT, never registers for
   * DUST (re-registering is what created duplicate registrations before), and refuses
   * a wallet whose DUST address is not the expected one.
   */
  readonly mainnet?: boolean;
}

export const currentDir = path.resolve(new URL(import.meta.url).pathname, '..');

export class StandaloneConfig implements Config {
  getEnvironment(logger: Logger): TestEnvironment {
    // Declared rather than left unset. The other two configs name their network and
    // this one did not, so `getNetworkId()` threw here — which was harmless until the
    // deploy guard started refusing on a network it cannot determine. A process that
    // cannot say where it is deploying is not one that should be deploying, so the
    // fix is to say, not to make absence permissive.
    setNetworkId('undeployed');
    return getTestEnvironment(logger);
  }
  privateStateStoreName = 'bboard-private-state';
  logDir = path.resolve(currentDir, '..', 'logs', 'standalone', `${new Date().toISOString()}.log`);
  zkConfigPath = path.resolve(currentDir, '..', '..', 'contract', 'src', 'managed', 'veilcore');
  generateDust = false;
}

export class PreviewRemoteConfig implements Config {
  getEnvironment(logger: Logger): TestEnvironment {
    setNetworkId('preview');
    return new PreviewTestEnvironment(logger);
  }
  privateStateStoreName = 'bboard-private-state';
  logDir = path.resolve(currentDir, '..', 'logs', 'preview-remote', `${new Date().toISOString()}.log`);
  zkConfigPath = path.resolve(currentDir, '..', '..', 'contract', 'src', 'managed', 'veilcore');
  generateDust = true;
}

export class PreprodRemoteConfig implements Config {
  getEnvironment(logger: Logger): TestEnvironment {
    setNetworkId('preprod');
    return new PreprodTestEnvironment(logger);
  }
  privateStateStoreName = 'bboard-private-state';
  logDir = path.resolve(currentDir, '..', 'logs', 'preprod-remote', `${new Date().toISOString()}.log`);
  zkConfigPath = path.resolve(currentDir, '..', '..', 'contract', 'src', 'managed', 'veilcore');
  generateDust = true;
}

/**
 * MAINNET. Real value, no faucet, permanent contracts.
 *
 * Its own private-state store, so nothing from preview or preprod — keys, licence
 * secrets, maintenance authorities — is ever mixed with mainnet state. Deploying is
 * still refused by api/src/deploy-guard.ts unless VEILCORE_DEPLOYMENT_RECORD_REVISION
 * declares the current revision as filed.
 */
export class MainnetConfig implements Config {
  getEnvironment(logger: Logger): TestEnvironment {
    setNetworkId('mainnet');
    useMainnetProofServer();
    return new MainnetEnvironment(logger);
  }
  privateStateStoreName = 'veilcore-mainnet-private-state';
  logDir = path.resolve(currentDir, '..', 'logs', 'mainnet', `${new Date().toISOString()}.log`);
  zkConfigPath = path.resolve(currentDir, '..', '..', 'contract', 'src', 'managed', 'veilcore');
  generateDust = false;
  mainnet = true;
}

/**
 * Mainnet moved to Midnight Ledger 9 on 6 November 2026, and a proof server serves one ledger:
 * the CLI starts proof-server-mainnet.yml (9.0.2) for mainnet, and proof-server.yml (the same
 * Ledger 9 image) for preprod and preview, which moved to Ledger 9 on 9 and 7 November. testkit-js reads the file name when it starts the container.
 */
export const MAINNET_PROOF_SERVER_FILE = 'proof-server-mainnet.yml';
export const useMainnetProofServer = (): void =>
  setContainersConfiguration({
    ...defaultContainersConfiguration,
    proofServer: { ...defaultContainersConfiguration.proofServer, fileName: MAINNET_PROOF_SERVER_FILE },
  });

/**
 * Contract v2's tools (deploy-v2, the committee on v2, smoke-v2) start proof server 9.0.2 from its
 * own file, the one place its digest is pinned (scripts/v2/proof-server.mjs). v1's tools are untouched.
 */
export const V2_PROOF_SERVER_FILE = 'proof-server-v2.yml';
export const useProofServerFile = (fileName: string): void =>
  setContainersConfiguration({
    ...defaultContainersConfiguration,
    proofServer: { ...defaultContainersConfiguration.proofServer, fileName },
  });

/**
 * The networks with no keyless public indexer or RPC: mainnet since 30 Sep 2026, preprod since
 * 9 Oct 2026. Reached through Blockfrost by default, or through any provider whose four
 * addresses are in the environment (scripts/v2/midnight-endpoints.mjs has the settings).
 */
export type BlockfrostNetwork = 'mainnet' | 'preprod';

/** Where each network's Blockfrost project id comes from. One project per network. */
export const BLOCKFROST_VARS: Record<BlockfrostNetwork, string> = PROJECT_ID_VARS;
/** Mainnet's, kept under its old name. */
export const BLOCKFROST_VAR = BLOCKFROST_VARS.mainnet;

/**
 * How this tool reaches `network`: the provider's four addresses when they are set, otherwise
 * Blockfrost with the network's project id. Stops, naming the settings, when neither is there,
 * and when a header key is set (the wallet SDK and midnight-js cannot send one). Never logged.
 */
export const chainEndpointsFor = (network: BlockfrostNetwork): MidnightEndpoints =>
  requireNoHeader(midnightEndpoints(network, process.env));

/**
 * What must never reach the log or the terminal for `network`: the Blockfrost project id, or
 * whatever key the provider's addresses carry. They travel in the endpoint URLs.
 */
export const endpointSecretsFor = (network: BlockfrostNetwork): string[] => [...chainEndpointsFor(network).secrets];

/**
 * A network reached through a provider. A key rides in the addresses (Blockfrost's project id
 * as a query parameter), since midnight-js cannot set headers; the launcher scrubs it from the
 * log and the terminal.
 *
 * The test kit's own health check rebuilds each URL without its query string, so it
 * would call the provider without the key and fail. This one keeps it.
 */
export class BlockfrostEnvironment extends RemoteTestEnvironment {
  private readonly endpoints: MidnightEndpoints;

  constructor(
    logger: Logger,
    private readonly network: BlockfrostNetwork,
  ) {
    super(logger);
    this.endpoints = chainEndpointsFor(network);
    // What the log says it connected to; never the address.
    const via = this.endpoints.provider === 'blockfrost' ? 'Blockfrost' : 'the provider in your settings';
    this.healthCheck = async (): Promise<void> => {
      const cfg = this.getEnvironmentConfiguration();
      const post = async (url: string, body: unknown): Promise<unknown> => {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(15_000),
        });
        if (!res.ok) throw new Error(res.status === 403 ? refused403(url) : `HTTP ${res.status}`);
        return res.json();
      };
      try {
        const block = (await post(cfg.indexer, { query: '{ block { height } }' })) as {
          data?: { block?: { height?: number } };
        };
        if (typeof block.data?.block?.height !== 'number') throw new Error('no block height in the answer');
        logger.info(`Connected to the ${network} indexer (${via}): block ${block.data.block.height}`);
      } catch (e) {
        throw new Error(`${network} indexer check failed: ${e instanceof Error ? e.message : String(e)}`);
      }
      try {
        await post(cfg.node, { jsonrpc: '2.0', id: 1, method: 'system_health', params: [] });
        logger.info(`Connected to the ${network} node RPC (${via})`);
      } catch (e) {
        throw new Error(`${network} node RPC check failed: ${e instanceof Error ? e.message : String(e)}`);
      }
      await new ProofServerClient(cfg.proofServer, logger).health();
    };
  }

  private getProofServerUrl(): string {
    const container = this.proofServerContainer as { getUrl(): string } | undefined;
    if (!container) {
      throw new Error('Proof server container is not available.');
    }
    return container.getUrl();
  }

  getEnvironmentConfiguration(): EnvironmentConfiguration {
    const { indexer, indexerWS, node, nodeWS } = this.endpoints;
    return {
      walletNetworkId: this.network,
      networkId: this.network,
      indexer,
      indexerWS,
      node,
      nodeWS,
      // No mainnet faucet; preprod's is Nethermind's (it was never one of the hosts that shut).
      faucet: this.network === 'preprod' ? 'https://midnight-tmnight-preprod.nethermind.dev/' : '',
      proofServer: this.getProofServerUrl(),
    };
  }
}

/** Mainnet through its provider: Blockfrost unless the four address settings are given. */
export class MainnetEnvironment extends BlockfrostEnvironment {
  constructor(logger: Logger) {
    super(logger, 'mainnet');
  }
}

export class PreviewTestEnvironment extends RemoteTestEnvironment {
  constructor(logger: Logger) {
    super(logger);
  }

  private getProofServerUrl(): string {
    const container = this.proofServerContainer as { getUrl(): string } | undefined;
    if (!container) {
      throw new Error('Proof server container is not available.');
    }
    return container.getUrl();
  }

  getEnvironmentConfiguration(): EnvironmentConfiguration {
    return {
      walletNetworkId: 'preview',
      networkId: 'preview',
      indexer: 'https://indexer.preview.midnight.network/api/v4/graphql',
      indexerWS: 'wss://indexer.preview.midnight.network/api/v4/graphql/ws',
      node: 'https://rpc.preview.midnight.network',
      nodeWS: 'wss://rpc.preview.midnight.network',
      faucet: 'https://midnight-tmnight-preview.nethermind.dev/',
      proofServer: this.getProofServerUrl(),
    };
  }
}

/** Preprod through its provider (Blockfrost by default): Midnight's own preprod indexer and RPC shut on 9 Oct 2026, 22:00 UTC. */
export class PreprodTestEnvironment extends BlockfrostEnvironment {
  constructor(logger: Logger) {
    super(logger, 'preprod');
  }
}
