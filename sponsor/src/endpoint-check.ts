// Is this really mainnet? The questions a mainnet sponsor asks endpoints it was given by
// settings (INDEXER_URL, INDEXER_WS_URL, NODE_WS_URL) before it builds its wallet.
//
// Why. The sponsor believes its indexer and node: the wallet syncs its DUST from them, the
// fee payments go out through them, and the anchoring job reads the contract from them. With
// Blockfrost the addresses were written in the code, so they could only be mainnet's. An
// address from a setting can be a test network's, a stale copy, or somebody else's machine.
// So the endpoints are asked for things only VeilCore's mainnet has (mainnet-pins.ts, a copy
// of deployments/mainnet.json), and the sponsor stops if any answer is wrong:
//   1. the indexer's latest block is past VeilCore's newest mainnet deployment, and recent;
//   2. the indexer has the transaction that deployed each contract, in the block on record;
//   3. each contract there carries every verifier key on record (by SHA-256);
//   4. the node has the same block as the indexer at a recent height (and the same first
//      block, where both give one), so the two are one chain.
//
// What it cannot do. An endpoint that copies mainnet faithfully and lies later passes: this
// is a check at start-up against the wrong network and the wrong address, not a second
// source. The fork check (fork.ts), the pre-send check (preflight.ts) and the fee caps stay
// as they are.
//
// Nothing here prints an address: they can carry a key. Messages name the setting.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from 'node:crypto';
import { WebSocket } from 'ws';
import { blockTimeMs } from './upstream-check.js';
import { fromSerialized } from './contract-state.js';
import type { ContractPins } from './mainnet-pins.js';

/** As much of a contract's state as the check reads (compact-runtime's ContractState fits). */
export type ContractLike = {
  operations(): (string | Uint8Array)[];
  operation(name: string): { verifierKey: Uint8Array } | undefined;
};

/** readContract over midnight-js's indexer provider: either ledger's state (contract-state.ts). */
export const contractReader =
  (publicData: {
    queryContractState(address: string): Promise<{ contractState: Parameters<typeof fromSerialized>[0] } | null>;
  }) =>
  async (address: string): Promise<ContractLike | null> => {
    const read = await publicData.queryContractState(address);
    return read ? fromSerialized(read.contractState) : null;
  };

/** One JSON-RPC call to the node; `close` when done. */
export type NodeRpc = { call(method: string, params: unknown[]): Promise<unknown>; close(): void };

export type EndpointCheckInput = {
  readonly indexer: string;
  readonly nodeWS: string;
  readonly pins: readonly ContractPins[];
  readonly minHeight: number;
  /** The contract at an address as the indexer serves it now; null when there is none. */
  readonly readContract: (address: string) => Promise<ContractLike | null>;
  /** The latest block may be this old (default 30 minutes; Midnight makes one about every 6 seconds). */
  readonly maxAgeMs?: number;
  /** How far behind the indexer's latest block the node is compared (default 20 blocks, about 2 minutes). */
  readonly compareBehind?: number;
  readonly timeoutMs?: number;
  readonly fetch?: typeof fetch;
  readonly openNode?: (url: string, timeoutMs: number) => Promise<NodeRpc>;
  readonly now?: () => number;
};

export type EndpointCheck = {
  readonly ok: boolean;
  readonly problems: string[];
  /** For the log: public chain facts only. */
  readonly facts: Record<string, unknown>;
};

const norm = (h: unknown): string | undefined =>
  typeof h === 'string' && /^(0x)?[0-9a-fA-F]+$/.test(h) ? h.toLowerCase().replace(/^0x/, '') : undefined;
const sha256Hex = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex');
const nameOf = (n: string | Uint8Array): string => (typeof n === 'string' ? n : Buffer.from(n).toString('utf8'));
/** A failure whose text is ours, so it can be shown. */
class Refusal extends Error {}
/** Why a request failed, without its address: an error name or code only. */
const why = (e: unknown): string => {
  const x = e as { cause?: { code?: unknown }; code?: unknown; name?: unknown; message?: unknown } | undefined;
  if (e instanceof Refusal) return e.message;
  const code = x?.cause?.code ?? x?.code ?? x?.name;
  return typeof code === 'string' && /^[A-Za-z0-9_ -]{1,60}$/.test(code) ? code : 'no answer';
};

/** A JSON-RPC connection to a Substrate node over a websocket (the `ws` package, as the wallet SDK dials). */
export const openNodeRpc = (url: string, timeoutMs: number): Promise<NodeRpc> =>
  new Promise((resolve, reject) => {
    const sock = new WebSocket(url, { handshakeTimeout: timeoutMs });
    const waiting = new Map<number, { done: (v: unknown) => void; fail: (e: Error) => void }>();
    let id = 0;
    const failAll = (e: Error) => {
      for (const w of waiting.values()) w.fail(e);
      waiting.clear();
    };
    sock.on('error', () => {
      reject(new Refusal('could not connect'));
      failAll(new Refusal('the connection failed'));
    });
    sock.on('close', () => failAll(new Refusal('the connection closed')));
    sock.on('message', (raw) => {
      let m: { id?: unknown; result?: unknown; error?: unknown };
      try {
        m = JSON.parse(String(raw)) as typeof m;
      } catch {
        return;
      }
      const w = typeof m.id === 'number' ? waiting.get(m.id) : undefined;
      if (!w) return;
      waiting.delete(m.id as number);
      if (m.error !== undefined && m.error !== null) w.fail(new Refusal('the node refused the question'));
      else w.done(m.result);
    });
    sock.on('open', () =>
      resolve({
        call: (method, params) =>
          new Promise((done, fail) => {
            const n = ++id;
            const timer = setTimeout(() => {
              waiting.delete(n);
              fail(new Refusal('no answer in time'));
            }, timeoutMs);
            waiting.set(n, {
              done: (v) => (clearTimeout(timer), done(v)),
              fail: (e) => (clearTimeout(timer), fail(e)),
            });
            sock.send(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }));
          }),
        close: () => sock.close(),
      }),
    );
  });

const LATEST = 'query { block { height hash timestamp } }';
const AT_HEIGHT = 'query VEILCORE_BLOCK($offset: BlockOffset) { block(offset: $offset) { height hash } }';
const DEPLOY_TX = `query VEILCORE_DEPLOY($offset: TransactionOffset!) {
  transactions(offset: $offset) { hash block { height hash } }
}`;

/**
 * Ask the endpoints the four questions above. Never throws: every failure is a problem in
 * the answer, in words that name the setting to look at.
 */
export const checkMainnetEndpoints = async (input: EndpointCheckInput): Promise<EndpointCheck> => {
  const problems: string[] = [];
  const facts: Record<string, unknown> = {};
  const timeoutMs = input.timeoutMs ?? 20_000;
  const maxAgeMs = input.maxAgeMs ?? 30 * 60_000;
  const behind = input.compareBehind ?? 20;
  const doFetch = input.fetch ?? fetch;
  const now = input.now ?? Date.now;

  const ask = async (query: string, variables?: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const res = await doFetch(input.indexer, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(variables ? { query, variables } : { query }),
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      throw new Refusal(`HTTP ${res.status}`);
    }
    const body = (await res.json()) as { data?: Record<string, unknown> | null; errors?: unknown[] };
    // An indexer's error text is free text and could repeat its own address: not shown.
    if (Array.isArray(body?.errors) && body.errors.length > 0) throw new Refusal('it refused the question');
    return body?.data ?? {};
  };
  const blockAt = async (height: number): Promise<string | undefined> => {
    const b = (await ask(AT_HEIGHT, { offset: { height } })).block as { height?: unknown; hash?: unknown } | null;
    return b && b.height === height ? norm(b.hash) : undefined;
  };

  // 1. The indexer's latest block: far enough along to be mainnet, and recent.
  let latest: number | undefined;
  try {
    const b = (await ask(LATEST)).block as { height?: unknown; timestamp?: unknown } | null;
    if (!b || typeof b.height !== 'number' || !Number.isInteger(b.height)) throw new Refusal('it gave no latest block');
    latest = b.height;
    facts.height = latest;
    if (latest < input.minHeight)
      problems.push(
        `The indexer at INDEXER_URL is at block ${latest}; mainnet passed block ${input.minHeight} long ago. It is another network, or far from caught up.`,
      );
    const time = blockTimeMs(b.timestamp);
    const ageMs = time === undefined ? undefined : now() - time;
    if (ageMs !== undefined) facts.latestBlockAgeSeconds = Math.round(ageMs / 1000);
    if (ageMs === undefined || ageMs > maxAgeMs)
      problems.push(
        `The indexer at INDEXER_URL has no recent block (its latest is ${ageMs === undefined ? 'undated' : `${Math.round(ageMs / 60_000)} minutes old`}): it is not following the chain.`,
      );
  } catch (e) {
    problems.push(`The indexer at INDEXER_URL could not be asked for its latest block (${why(e)}).`);
  }

  for (const pin of input.pins) {
    const short = `${pin.address.slice(0, 8)}…`;
    // 2. The transaction that deployed the contract, in the block on record.
    try {
      const list = (await ask(DEPLOY_TX, { offset: { identifier: pin.deployTx } })).transactions;
      const txs = (Array.isArray(list) ? list : []) as { block?: { height?: unknown } }[];
      if (!txs.some((t) => t?.block?.height === pin.deployBlock))
        problems.push(
          `The indexer at INDEXER_URL does not have the transaction that deployed VeilCore's contract ${short} in block ${pin.deployBlock}: this is not VeilCore's mainnet.`,
        );
    } catch (e) {
      problems.push(`The indexer at INDEXER_URL could not be asked for the deployment of ${short} (${why(e)}).`);
    }
    // 3. Every verifier key on record, by SHA-256.
    try {
      const state = await input.readContract(pin.address);
      if (!state) {
        problems.push(`The indexer at INDEXER_URL has no contract at ${pin.address}: this is not VeilCore's mainnet.`);
        continue;
      }
      const onChain = new Set(state.operations().map(nameOf));
      const wrong = Object.keys(pin.verifierKeys)
        .sort()
        .filter((name) => {
          try {
            const vk = onChain.has(name) ? state.operation(name)?.verifierKey : undefined;
            return !(vk instanceof Uint8Array) || vk.length === 0 || sha256Hex(vk) !== pin.verifierKeys[name];
          } catch {
            return true;
          }
        });
      if (wrong.length > 0)
        problems.push(
          `The contract ${short} at INDEXER_URL does not carry the verifier keys on record (deployments/mainnet.json) for: ${wrong.join(', ')}.`,
        );
      const extra = [...onChain].filter((n) => !(n in pin.verifierKeys)).sort();
      if (extra.length > 0) facts[`circuitsNotOnRecord_${pin.address.slice(0, 8)}`] = extra;
    } catch {
      problems.push(`The contract ${short} could not be read from the indexer at INDEXER_URL.`);
    }
  }

  // 4. The node and the indexer are one chain: the same block at a recent height.
  let node: NodeRpc | undefined;
  try {
    node = await (input.openNode ?? openNodeRpc)(input.nodeWS, timeoutMs);
    try {
      const chain = await node.call('system_chain', []);
      if (typeof chain === 'string') facts.nodeChain = chain.slice(0, 60);
    } catch {
      // a name for the log only
    }
    if (latest !== undefined) {
      const at = Math.max(1, latest - behind);
      const fromIndexer = await blockAt(at).catch(() => undefined);
      const fromNode = norm(await node.call('chain_getBlockHash', [at]));
      if (fromIndexer === undefined)
        problems.push(`The indexer at INDEXER_URL gave no block ${at} to compare with the node.`);
      else if (fromNode === undefined)
        problems.push(
          `The node at NODE_WS_URL has no block ${at}, which the indexer has: it is behind, or on another chain.`,
        );
      else if (fromNode !== fromIndexer)
        problems.push(
          `The node at NODE_WS_URL and the indexer at INDEXER_URL have different blocks at height ${at}: they are not the same chain.`,
        );
      // The first block too, where both give one. Logged, so it can be pinned later.
      const genesis = norm(await node.call('chain_getBlockHash', [0]));
      if (genesis !== undefined) {
        facts.genesis = genesis;
        const indexerGenesis = await blockAt(0).catch(() => undefined);
        if (indexerGenesis !== undefined && indexerGenesis !== genesis)
          problems.push('The node at NODE_WS_URL and the indexer at INDEXER_URL start from different first blocks: they are not the same chain.');
      }
    }
  } catch (e) {
    problems.push(`The node at NODE_WS_URL could not be asked (${why(e)}).`);
  } finally {
    try {
      node?.close();
    } catch {
      // closing is best effort
    }
  }

  return { ok: problems.length === 0, problems, facts };
};
