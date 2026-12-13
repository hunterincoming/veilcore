// Where VeilCore-run reaches Midnight mainnet and preprod: any provider's indexer and node,
// or your own, as four addresses from settings. Blockfrost stays the default until those
// settings are given.
//
// Why. Mainnet (since 30 Sep 2026) and preprod (since 9 Oct 2026) have no public indexer or
// node that works without a key, and this tool always asked for a Blockfrost project id.
// Blockfrost is closing, and takes no new accounts since 1 Dec 2026.
//
// The settings are the ones VeilCore's other command-line tools read
// (scripts/v2/midnight-endpoints.mjs), so one set of exports serves both. NET is MAINNET or
// PREPROD; the network is in the name, so a preprod address left in a terminal can never be
// used on mainnet:
//   VEILCORE_MIDNIGHT_<NET>_INDEXER_URL      the indexer's GraphQL address        https://
//   VEILCORE_MIDNIGHT_<NET>_INDEXER_WS_URL   the indexer's websocket address      wss://
//   VEILCORE_MIDNIGHT_<NET>_NODE_URL         the node's RPC address               https://
//   VEILCORE_MIDNIGHT_<NET>_NODE_WS_URL      the node's RPC websocket address     wss://
//   VEILCORE_MIDNIGHT_<NET>_AUTH_QUERY       optional key, as name=value, added to each address
// All four addresses, or none. A command that only reads (audit --verify, list --chain,
// partner-check, partner-check-receipt) needs the indexer's address alone.
//
// An address can carry a key, so each is put in the environment with `read -s`, never typed
// after a command. No message from this file contains an address or a key: names only. What
// this tool prints itself has every part of the addresses that can be a key taken out
// (addressSecrets, hideAddressParts), the host name included. What the wallet library prints
// past this tool goes through the kit's scrubTerminal, which leaves values under 8 characters.
// A key sent as a header (VEILCORE_MIDNIGHT_<NET>_AUTH_HEADER) is refused: the wallet and
// midnight-js cannot send one.
// SPDX-License-Identifier: Apache-2.0

import { BLOCKFROST_ENV, type BlockfrostNetwork } from '@veilcore/contracts';

/** The four addresses of one provider. */
export type OwnEndpoints = {
  readonly indexer: string;
  readonly indexerWS: string;
  readonly node: string;
  readonly nodeWS: string;
};

type Part = keyof OwnEndpoints;
const PARTS: readonly Part[] = ['indexer', 'indexerWS', 'node', 'nodeWS'];
const SCHEME: Record<Part, string> = { indexer: 'https:', indexerWS: 'wss:', node: 'https:', nodeWS: 'wss:' };

/** The names of a network's endpoint settings. */
export const endpointVars = (network: BlockfrostNetwork): Record<Part | 'authQuery' | 'authHeader', string> => {
  const p = `VEILCORE_MIDNIGHT_${network.toUpperCase()}`;
  return {
    indexer: `${p}_INDEXER_URL`,
    indexerWS: `${p}_INDEXER_WS_URL`,
    node: `${p}_NODE_URL`,
    nodeWS: `${p}_NODE_WS_URL`,
    authQuery: `${p}_AUTH_QUERY`,
    authHeader: `${p}_AUTH_HEADER`,
  };
};

const set = (env: NodeJS.ProcessEnv, name: string): string => (env[name] ?? '').trim();

/** A host name or path that says which network it serves. */
const namesNetwork = (text: string, n: string): boolean => new RegExp(`(^|[^a-z])${n}([^a-z]|$)`, 'i').test(text);

const decoded = (v: string): string => {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
};

/**
 * What in an address must stay out of what is printed. Stricter than the rule the other
 * command-line tools use (scripts/v2/midnight-endpoints.mjs, addressSecrets), which leaves out
 * the host name, the fragment and an all-lowercase key in the path:
 *   - the host name, with and without its port (a provider can put the key there);
 *   - every query value and every fragment value, whatever its length;
 *   - a user name or password, whatever its length;
 *   - every path part of 8 or more characters, whatever it is made of.
 * Each as written, decoded and percent-encoded.
 */
const addressSecrets = (url: URL): string[] => {
  const values = (s: string): string[] =>
    s === '' ? [] : [s, ...s.split('&').map((kv) => kv.slice(kv.indexOf('=') + 1))];
  return [
    url.hostname,
    url.host,
    ...values(url.search.replace(/^\?/, '')),
    ...values(url.hash.replace(/^#/, '')),
    url.username,
    url.password,
    ...url.pathname.split('/').filter((p) => p.length >= 8),
  ]
    .filter((v) => v !== '')
    .flatMap((v) => [v, decoded(v), encodeURIComponent(decoded(v))]);
};

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * `text` with every one of `parts` (ownEndpoints' or readSource's `secrets`) replaced by
 * [redacted], for what this tool prints itself. A part of 8 or more characters is replaced
 * wherever it appears; a shorter one only where it stands by itself (not inside a longer word
 * or number), so that a two-letter query value does not eat ordinary words.
 */
export const hideAddressParts = (text: string, parts: Iterable<string>): string => {
  let out = text;
  for (const p of [...new Set(parts)].sort((x, y) => y.length - x.length)) {
    if (p === '') continue;
    out = out.replace(
      new RegExp(p.length >= 8 ? escapeRe(p) : `(?<![A-Za-z0-9])${escapeRe(p)}(?![A-Za-z0-9])`, 'g'),
      '[redacted]',
    );
  }
  return out;
};

/** The optional key in the address: [name, value]. A header key is refused. */
const authFrom = (network: BlockfrostNetwork, env: NodeJS.ProcessEnv): [string, string] | undefined => {
  const v = endpointVars(network);
  if (set(env, v.authHeader) !== '')
    throw new Error(
      `${v.authHeader} is set, but this tool reaches the chain through the wallet and midnight-js, which cannot ` +
        `send a header. Put the key in the addresses instead (${v.authQuery}, or as the provider writes it into ` +
        'the address). Nothing was read.',
    );
  const q = set(env, v.authQuery);
  if (q === '') return undefined;
  const m = /^([A-Za-z0-9_.-]{1,64})=(\S+)$/.exec(q);
  if (!m)
    throw new Error(`${v.authQuery} must be name=value with no spaces (for example api_key=…). Nothing was read.`);
  return [m[1], m[2]];
};

/** One address setting, checked, with the query key added. Throws naming the setting only. */
const addressFrom = (
  network: BlockfrostNetwork,
  env: NodeJS.ProcessEnv,
  part: Part,
  auth: [string, string] | undefined,
): URL => {
  const name = endpointVars(network)[part];
  let url: URL | undefined;
  try {
    url = new URL(set(env, name));
  } catch {
    url = undefined;
  }
  if (url === undefined || url.protocol !== SCHEME[part])
    throw new Error(`${name} must start with ${SCHEME[part]}//. Nothing was read.`);
  // The host or the path: many providers name the network in the path (…/preprod/graphql).
  const other = network === 'mainnet' ? ['preprod', 'preview', 'testnet'] : ['mainnet'];
  for (const n of other)
    if (namesNetwork(url.hostname, n) || namesNetwork(decoded(url.pathname), n))
      throw new Error(`${name} names ${n} in its host or path, but the network is ${network}. Nothing was read.`);
  if (auth !== undefined) url.searchParams.set(auth[0], auth[1]);
  return url;
};

const uniq = (list: readonly string[]): string[] => [...new Set(list.filter((s) => s !== ''))];

/**
 * The network's endpoints from the four address settings, or undefined when none of the four
 * is set. One, two or three of them is refused: never half one provider, half another.
 * `secrets` is everything in them to keep out of what is printed. The environment is not changed.
 */
export const ownEndpoints = (
  network: BlockfrostNetwork,
  env: NodeJS.ProcessEnv,
): { readonly endpoints: OwnEndpoints; readonly secrets: string[] } | undefined => {
  const v = endpointVars(network);
  const given = PARTS.filter((k) => set(env, v[k]) !== '');
  if (given.length === 0) return undefined;
  if (given.length < PARTS.length) {
    const missing = PARTS.filter((k) => !given.includes(k)).map((k) => v[k]);
    throw new Error(
      `${given.map((k) => v[k]).join(', ')} ${given.length === 1 ? 'is' : 'are'} set, but not ${missing.join(', ')}. ` +
        'Set all four addresses of the provider, or none of them. Nothing was read.',
    );
  }
  const auth = authFrom(network, env);
  const urls = PARTS.map((k) => addressFrom(network, env, k, auth));
  return {
    endpoints: { indexer: urls[0].href, indexerWS: urls[1].href, node: urls[2].href, nodeWS: urls[3].href },
    secrets: uniq([...(auth === undefined ? [] : [auth[1], decoded(auth[1])]), ...urls.flatMap(addressSecrets)]),
  };
};

/**
 * For a command that only reads: the indexer address setting with its key, or undefined when
 * it is not set. The other three addresses are not needed to read.
 */
export const ownIndexer = (
  network: BlockfrostNetwork,
  env: NodeJS.ProcessEnv,
): { readonly indexer: string; readonly secrets: string[] } | undefined => {
  if (set(env, endpointVars(network).indexer) === '') return undefined;
  const auth = authFrom(network, env);
  const url = addressFrom(network, env, 'indexer', auth);
  return {
    indexer: url.href,
    secrets: uniq([...(auth === undefined ? [] : [auth[1], decoded(auth[1])]), ...addressSecrets(url)]),
  };
};

/** Remove a network's endpoint settings from the environment: nothing this process starts inherits them. */
export const forgetEndpointSettings = (network: BlockfrostNetwork, env: NodeJS.ProcessEnv): void => {
  for (const name of Object.values(endpointVars(network))) delete env[name];
};

/** How a command that sends transactions reaches the chain. */
export type ChainSource =
  | { readonly kind: 'settings'; readonly endpoints: OwnEndpoints; readonly secrets: string[] }
  | { readonly kind: 'blockfrost'; readonly blockfrostProjectId: string; readonly secrets: string[] };

/**
 * How to reach `network` (mainnet or preprod) with a wallet: the four address settings when
 * they are set, otherwise Blockfrost, with the project id from the environment or asked for,
 * hidden. Whatever is used is removed from the environment.
 */
export const chainSource = async (
  network: BlockfrostNetwork,
  env: NodeJS.ProcessEnv,
  io: { print(s: string): void; askHidden(question: string): Promise<string> },
): Promise<ChainSource> => {
  const own = ownEndpoints(network, env);
  if (own !== undefined) {
    forgetEndpointSettings(network, env);
    return { kind: 'settings', ...own };
  }
  const v = endpointVars(network);
  if (set(env, v.authQuery) !== '' || set(env, v.authHeader) !== '')
    io.print(
      `Warning: a key is set (${v.authQuery} or ${v.authHeader}) but not the provider's four addresses, so the ` +
        'key is not used: this run uses Blockfrost.',
    );
  const name = BLOCKFROST_ENV[network];
  let id = set(env, name);
  delete env[name]; // nothing this process starts inherits it
  if (id === '') {
    io.print(
      `Reaching Midnight ${network} through Blockfrost: ${v.indexer}, ${v.indexerWS}, ${v.node} and ${v.nodeWS} ` +
        'are not set. Blockfrost takes no new accounts since 1 December 2026 and is closing; to use another ' +
        'indexer and node, or your own, stop here and set those four (docs/MANAGED.md).',
    );
    id = (
      await io.askHidden(`Blockfrost ${network === 'mainnet' ? 'Mainnet' : 'Preprod'} project id (nothing shows): `)
    ).trim();
  }
  return { kind: 'blockfrost', blockfrostProjectId: id, secrets: [id] };
};

/**
 * How a command that only reads reaches the chain: the indexer address setting, or the
 * network's Blockfrost project id if that is set, or nothing (the kit then says what is
 * missing). The environment is not changed.
 */
export const readSource = (
  network: BlockfrostNetwork,
  env: NodeJS.ProcessEnv,
): { readonly options: { indexer?: string; blockfrostProjectId?: string }; readonly secrets: string[] } => {
  const own = ownIndexer(network, env);
  if (own !== undefined) return { options: { indexer: own.indexer }, secrets: own.secrets };
  const id = set(env, BLOCKFROST_ENV[network]);
  return id === '' ? { options: {}, secrets: [] } : { options: { blockfrostProjectId: id }, secrets: [id] };
};
