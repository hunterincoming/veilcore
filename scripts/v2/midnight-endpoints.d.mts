// Types for midnight-endpoints.mjs. SPDX-License-Identifier: Apache-2.0
export type ProviderNetwork = 'mainnet' | 'preprod';
export type MidnightEndpoints = {
  /** 'blockfrost' (the default, from a project id) or 'settings' (the four address settings). */
  readonly provider: 'blockfrost' | 'settings';
  readonly network: ProviderNetwork;
  readonly indexer: string;
  readonly indexerWS: string;
  readonly node: string;
  readonly nodeWS: string;
  /** A header key, for requests a tool makes itself; empty when there is none. */
  readonly headers: Readonly<Record<string, string>>;
  /** Everything that must stay out of the log and the terminal. */
  readonly secrets: readonly string[];
};
export type MidnightIndexer = Pick<MidnightEndpoints, 'provider' | 'network' | 'indexer' | 'headers' | 'secrets'> & {
  readonly host: string;
};
type Env = Record<string, string | undefined>;
export declare const PROVIDER_NETWORKS: readonly ProviderNetwork[];
export declare const BLOCKFROST_VARS: Record<ProviderNetwork, string>;
export declare const endpointVars: (network: ProviderNetwork) => {
  indexer: string;
  indexerWS: string;
  node: string;
  nodeWS: string;
  authQuery: string;
  authHeader: string;
};
export declare const secondIndexerVar: (network: ProviderNetwork) => string;
export declare const ownEndpointsFromEnv: (network: ProviderNetwork, env?: Env) => MidnightEndpoints | undefined;
export declare const ownIndexerFromEnv: (network: ProviderNetwork, env?: Env) => MidnightIndexer | undefined;
export declare const blockfrostEndpoints: (network: ProviderNetwork, projectId: string) => MidnightEndpoints;
export declare const noEndpointsMessage: (network: ProviderNetwork) => string;
export declare const midnightEndpoints: (network: ProviderNetwork, env?: Env, warn?: (line: string) => void) => MidnightEndpoints;
export declare const unusedAuthWarning: (network: ProviderNetwork, env?: Env, needs?: string) => string | undefined;
export declare const hostSecrets: (hostname: string) => string[];
export declare const shownHost: (host: string) => string;
export declare const carriesKey: (address: string) => boolean;
export declare const addressSecrets: (url: URL) => string[];
export declare const valueForms: (raw: string) => string[];
export declare const requireNoHeader: <E extends { headers?: Readonly<Record<string, string>>; network: ProviderNetwork }>(endpoints: E) => E;
export declare const WS_COMPRESSION_VAR: string;
