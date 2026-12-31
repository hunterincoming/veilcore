// Is this really mainnet? The questions a mainnet sponsor asks endpoints it was given by
// settings (INDEXER_URL, INDEXER_WS_URL, NODE_WS_URL) before it builds its wallet.
//
// Why. The sponsor believes its indexer and node: the wallet syncs its DUST over the indexer's
// websocket, the fee payments go out through the node, and the anchoring job reads the
// contract over the indexer's HTTP address. With Blockfrost the addresses were written in the
// code, so they could only be mainnet's. An address from a setting can be a test network's, a
// stale copy, or somebody else's machine. So each of the three is asked for things only
// VeilCore's mainnet has (mainnet-pins.ts, a copy of deployments/mainnet.json), and the
// sponsor stops if any answer is wrong:
//   1. INDEXER_URL: its latest block is past VeilCore's newest mainnet deployment, and recent;
//      it has the transaction that deployed each contract, in the block on record; each
//      contract carries every verifier key on record (by SHA-256).
//   2. INDEXER_WS_URL (the socket the wallet syncs from), over graphql-transport-ws: the same
//      block as INDEXER_URL at a recent height and at each deployment block, and the first
//      action of each contract is its deployment, in that block.
//   3. NODE_WS_URL: the same block as INDEXER_URL at a recent height, and the same first block.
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
import { retryAfterSeconds } from './upstream-budget.js';
import { fromSerialized } from './contract-state.js';
import { ConfigError, type Config } from './config.js';
import type { ContractPins, KeyChangeover } from './mainnet-pins.js';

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

/** One GraphQL operation over the indexer's websocket: its first result; `close` when done. */
export type IndexerSocket = {
  first(query: string, variables: Record<string, unknown>): Promise<Record<string, unknown> | null>;
  close(): void;
};

export type EndpointCheckInput = {
  readonly indexer: string;
  readonly indexerWS: string;
  readonly nodeWS: string;
  readonly pins: readonly ContractPins[];
  /** Keys about to change on chain, accepted in their window (mainnet-pins.ts). */
  readonly changeovers?: readonly KeyChangeover[];
  /** Every pinned mainnet contract, for checking the changeovers (default: `pins`). */
  readonly knownPins?: readonly ContractPins[];
  readonly minHeight: number;
  /** The contract at an address as the indexer serves it now; null when there is none. */
  readonly readContract: (address: string) => Promise<ContractLike | null>;
  /** The latest block may be this old (default 30 minutes; Midnight makes one about every 6 seconds). */
  readonly maxAgeMs?: number;
  /** How far behind the indexer's latest block the others are compared (default 20 blocks, about 2 minutes). */
  readonly compareBehind?: number;
  readonly timeoutMs?: number;
  /** How long to wait when a provider's limit for the minute is used up (default 61 seconds), three times at most in all. */
  readonly limitWaitMs?: number;
  readonly fetch?: typeof fetch;
  readonly openNode?: (url: string, timeoutMs: number) => Promise<NodeRpc>;
  readonly openIndexerSocket?: (url: string, timeoutMs: number) => Promise<IndexerSocket>;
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
const short = (address: string): string => `${address.slice(0, 8)}…`;

/** A failure whose text is ours, so it can be shown. */
class Refusal extends Error {}

/** The provider's limit for the minute is used up: worth asking again, and no reason to stop the sponsor. */
class LimitReached extends Refusal {
  constructor(readonly waitSeconds?: number) {
    super('its limit for the minute is used up');
  }
}
/** Closed for a limit, or "try again later". */
const LIMIT_CLOSES = new Set([1008, 1013, 4429]);
/** midnight-js's client reports an HTTP 429 as an error with this status, somewhere in its chain. */
const isHttp429 = (e: unknown): boolean => {
  for (let x = e as { statusCode?: unknown; cause?: unknown } | undefined, n = 0; x && n < 6; x = x.cause as typeof x, n++) if (x.statusCode === 429) return true;
  return false;
};

/** Why a request failed, without its address: an error name or code only. */
const why = (e: unknown): string => {
  const x = e as { cause?: { code?: unknown }; code?: unknown; name?: unknown } | undefined;
  if (e instanceof Refusal) return e.message;
  const code = x?.cause?.code ?? x?.code ?? x?.name;
  return typeof code === 'string' && /^[A-Za-z0-9_ -]{1,60}$/.test(code) ? code : 'no answer';
};

/** `p`, or a Refusal after `ms`: nothing may hang start-up. */
const within = <T>(p: Promise<T>, ms: number): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    p,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Refusal('no answer in time')), ms);
    }),
  ]).finally(() => clearTimeout(timer));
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

/**
 * The indexer's websocket, as the wallet SDK opens it: graphql-transport-ws, offering the plain
 * protocol only (what Blockfrost needs, and what every Midnight indexer serves; the compressed
 * one is an extra). One operation at a time; `first` returns its first result and ends it.
 */
export const openIndexerSocket = (url: string, timeoutMs: number): Promise<IndexerSocket> =>
  new Promise((resolve, reject) => {
    const sock = new WebSocket(url, ['graphql-transport-ws'], { handshakeTimeout: timeoutMs });
    let ready = false;
    let id = 0;
    const waiting = new Map<string, { done: (v: Record<string, unknown> | null) => void; fail: (e: Error) => void }>();
    const failAll = (e: Error) => {
      for (const w of waiting.values()) w.fail(e);
      waiting.clear();
    };
    const ackTimer = setTimeout(() => {
      if (!ready) {
        reject(new Refusal('no answer in time'));
        sock.terminate();
      }
    }, timeoutMs);
    sock.on('unexpected-response', (_req, res) => {
      clearTimeout(ackTimer);
      res.resume();
      reject(res.statusCode === 429 ? new LimitReached() : new Refusal('could not connect'));
      sock.terminate();
    });
    sock.on('error', () => {
      clearTimeout(ackTimer);
      if (!ready) reject(new Refusal('could not connect'));
      failAll(new Refusal('the connection failed'));
    });
    sock.on('close', (code) => {
      clearTimeout(ackTimer);
      const why = LIMIT_CLOSES.has(code) ? new LimitReached() : new Refusal('the connection closed');
      if (!ready) reject(why);
      failAll(why);
    });
    sock.on('open', () => sock.send(JSON.stringify({ type: 'connection_init', payload: {} })));
    sock.on('message', (raw) => {
      let m: { type?: unknown; id?: unknown; payload?: { data?: Record<string, unknown> | null; errors?: unknown } };
      try {
        m = JSON.parse(String(raw)) as typeof m;
      } catch {
        return;
      }
      if (m.type === 'ping') {
        sock.send(JSON.stringify({ type: 'pong' }));
        return;
      }
      if (m.type === 'connection_ack' && !ready) {
        ready = true;
        clearTimeout(ackTimer);
        resolve({
          first: (query, variables) =>
            new Promise((done, fail) => {
              const n = String(++id);
              const timer = setTimeout(() => {
                waiting.delete(n);
                sock.send(JSON.stringify({ type: 'complete', id: n }));
                fail(new Refusal('no answer in time'));
              }, timeoutMs);
              waiting.set(n, {
                done: (v) => (clearTimeout(timer), done(v)),
                fail: (e) => (clearTimeout(timer), fail(e)),
              });
              sock.send(JSON.stringify({ type: 'subscribe', id: n, payload: { query, variables } }));
            }),
          // At once: a subscription still open goes on pushing, and every event it pushes counts.
          close: () => sock.terminate(),
        });
        return;
      }
      const w = typeof m.id === 'string' ? waiting.get(m.id) : undefined;
      if (!w) return;
      waiting.delete(m.id as string);
      // An indexer's error text is free text and could repeat its own address: not shown.
      if (m.type === 'error' || (m.type === 'next' && Array.isArray(m.payload?.errors) && m.payload.errors.length > 0))
        w.fail(/rate[\s_-]*limit|too many requests/i.test(JSON.stringify(m.payload)) ? new LimitReached() : new Refusal('it refused the question'));
      else if (m.type === 'next') {
        sock.send(JSON.stringify({ type: 'complete', id: m.id }));
        w.done(m.payload?.data ?? {});
      } else if (m.type === 'complete') w.done(null);
    });
  });

const LATEST = 'query { block { height hash timestamp } }';
const AT_HEIGHT = 'query VEILCORE_BLOCK($offset: BlockOffset) { block(offset: $offset) { height hash } }';
const DEPLOY_TX = `query VEILCORE_DEPLOY($offset: TransactionOffset!) {
  transactions(offset: $offset) { hash block { height hash } }
}`;
/** The contract's actions from a block on, the subscription midnight-js and the site use. */
const FIRST_ACTION = `subscription VEILCORE_FIRST_ACTION($address: HexEncoded!, $offset: BlockOffset) {
  contractActions(address: $address, offset: $offset) {
    transaction { block { height hash } ... on RegularTransaction { identifiers } }
  }
}`;

/** The longest a changeover may run, and the furthest ahead it may end (mainnet-pins.ts). */
export const CHANGEOVER_MAX_DAYS = 14;
const DAY_MS = 86_400_000;
const dayStart = (d: string): number => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? Date.parse(`${d}T00:00:00.000Z`) : NaN);

/**
 * Everything wrong with the changeover entries, one line each, or nothing. An entry is
 * refused when its dates are not real days, its window runs backwards or longer than 14 days,
 * it ends more than 14 days from now, it names a contract that is not pinned, its hash is not
 * 64 hex or is already the pin, or it is `null` for a circuit that is not pinned now. An entry
 * whose window is over is not a problem: it is simply no longer accepted.
 */
export const changeoverProblems = (
  changeovers: readonly KeyChangeover[],
  pins: readonly ContractPins[],
  now: number,
): string[] => {
  const problems: string[] = [];
  changeovers.forEach((c, n) => {
    const label = `MAINNET_KEY_CHANGEOVERS entry ${n + 1} (contract ${short(String(c.contract))}, circuit ${String(c.circuit)})`;
    const pin = pins.find((p) => p.address === c.contract);
    const from = dayStart(c.from);
    const until = dayStart(c.until);
    if (pin === undefined) problems.push(`${label}: the contract is not one of VeilCore's pinned mainnet contracts.`);
    if (!/^[A-Za-z0-9_]+$/.test(String(c.circuit))) problems.push(`${label}: the circuit name is not a circuit name.`);
    if (c.sha256 === null) {
      if (pin !== undefined && !(c.circuit in pin.verifierKeys))
        problems.push(`${label}: null (a key being removed) is only for a circuit that is pinned now, and this one is not.`);
    } else if (!/^[0-9a-f]{64}$/.test(String(c.sha256))) problems.push(`${label}: the hash is not 64 lowercase hex characters.`);
    else if (pin !== undefined && pin.verifierKeys[c.circuit] === c.sha256) problems.push(`${label}: the hash is already the pinned one.`);
    if (!Number.isFinite(from) || !Number.isFinite(until)) {
      problems.push(`${label}: from and until must be real days, YYYY-MM-DD.`);
      return;
    }
    const days = (until - from) / DAY_MS;
    if (days < 0) problems.push(`${label}: until (${c.until}) is before from (${c.from}).`);
    else if (days > CHANGEOVER_MAX_DAYS)
      problems.push(`${label}: its window is ${days} days (${c.from} to ${c.until}); the most is ${CHANGEOVER_MAX_DAYS}.`);
    if (until - now > CHANGEOVER_MAX_DAYS * DAY_MS)
      problems.push(`${label}: it ends ${c.until}, more than ${CHANGEOVER_MAX_DAYS} days from now; add it at most ${CHANGEOVER_MAX_DAYS} days before it ends.`);
  });
  return problems;
};

/** A changeover entry the code refuses to honour (changeoverProblems). */
export class ChangeoverError extends ConfigError {}

/**
 * The hashes accepted for each circuit of `pin` at `now`: the pinned one, and any changeover
 * whose window is open. Throws ChangeoverError, naming every problem, when any entry is not
 * allowed (changeoverProblems): a bad entry is never quietly skipped.
 */
export const acceptedKeys = (
  pin: ContractPins,
  changeovers: readonly KeyChangeover[],
  now: number,
  pins: readonly ContractPins[] = [pin],
): Map<string, Set<string | null>> => {
  const problems = changeoverProblems(changeovers, pins, now);
  if (problems.length > 0) throw new ChangeoverError(problems);
  const out = new Map<string, Set<string | null>>();
  for (const [name, sha] of Object.entries(pin.verifierKeys)) out.set(name, new Set([sha]));
  for (const c of changeovers) {
    if (c.contract !== pin.address) continue;
    if (now < dayStart(c.from) || now > dayStart(c.until) + DAY_MS - 1) continue;
    const set = out.get(c.circuit) ?? new Set<string | null>();
    set.add(c.sha256);
    out.set(c.circuit, set);
  }
  return out;
};

/**
 * Ask the endpoints the questions above. Never throws: every failure is a problem in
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
  const knownPins = input.knownPins ?? input.pins;
  // A changeover entry the code does not allow stops start-up, named; it is never skipped.
  const changeoverIssues = changeoverProblems(input.changeovers ?? [], knownPins, now());
  problems.push(...changeoverIssues);
  const changeovers = changeoverIssues.length === 0 ? (input.changeovers ?? []) : [];

  // A provider with a small allowance may have it used up, by the wallet a moment before a restart
  // or by this check's own subscriptions. That is waited out, not taken for a wrong answer.
  let waitsLeft = 3;
  const patiently = async <T>(question: () => Promise<T>): Promise<T> => {
    for (;;) {
      try {
        return await question();
      } catch (e) {
        if (!(e instanceof LimitReached || isHttp429(e)) || waitsLeft-- <= 0) throw e;
        const asked = e instanceof LimitReached ? e.waitSeconds : undefined;
        await new Promise((r) => setTimeout(r, asked === undefined ? (input.limitWaitMs ?? 61_000) : asked * 1000));
      }
    }
  };

  const ask = (query: string, variables?: Record<string, unknown>): Promise<Record<string, unknown>> => patiently(() => askOnce(query, variables));
  const askOnce = async (query: string, variables?: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const res = await doFetch(input.indexer, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(variables ? { query, variables } : { query }),
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      if (res.status === 429) throw new LimitReached(retryAfterSeconds(res.headers.get('retry-after'), 60));
      throw new Refusal(`HTTP ${res.status}`);
    }
    const body = (await res.json()) as { data?: Record<string, unknown> | null; errors?: unknown[] };
    // An indexer's error text is free text and could repeat its own address: not shown.
    if (Array.isArray(body?.errors) && body.errors.length > 0) throw new Refusal('it refused the question');
    return body?.data ?? {};
  };
  const hashIn = (data: Record<string, unknown> | null, height: number): string | undefined => {
    const b = data?.block as { height?: unknown; hash?: unknown } | null | undefined;
    return b && b.height === height ? norm(b.hash) : undefined;
  };
  const blockAt = async (height: number): Promise<string | undefined> => hashIn(await ask(AT_HEIGHT, { offset: { height } }), height);

  // 1. INDEXER_URL's latest block: far enough along to be mainnet, and recent.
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
  const at = latest === undefined ? undefined : Math.max(1, latest - behind);

  // Each contract: its deployment in the block on record, and every verifier key on record.
  const deployHash = new Map<string, string>();
  for (const pin of input.pins) {
    try {
      const list = (await ask(DEPLOY_TX, { offset: { identifier: pin.deployTx } })).transactions;
      const txs = (Array.isArray(list) ? list : []) as { block?: { height?: unknown; hash?: unknown } }[];
      const found = txs.find((t) => t?.block?.height === pin.deployBlock);
      const h = norm(found?.block?.hash);
      if (found === undefined)
        problems.push(
          `The indexer at INDEXER_URL does not have the transaction that deployed VeilCore's contract ${short(pin.address)} in block ${pin.deployBlock}: this is not VeilCore's mainnet.`,
        );
      else if (h !== undefined) deployHash.set(pin.address, h);
    } catch (e) {
      problems.push(`The indexer at INDEXER_URL could not be asked for the deployment of ${short(pin.address)} (${why(e)}).`);
    }
    try {
      const state = await patiently(() => within(input.readContract(pin.address), timeoutMs));
      if (!state) {
        problems.push(`The indexer at INDEXER_URL has no contract at ${short(pin.address)}: this is not VeilCore's mainnet.`);
        continue;
      }
      const accepted = acceptedKeys(pin, changeovers, now(), knownPins);
      const onChain = new Set(state.operations().map(nameOf));
      const wrong = [...accepted.keys()].sort().filter((name) => {
        const ok = accepted.get(name) ?? new Set();
        let have: string | null = null;
        try {
          const vk = onChain.has(name) ? state.operation(name)?.verifierKey : undefined;
          have = vk instanceof Uint8Array && vk.length > 0 ? sha256Hex(vk) : null;
        } catch {
          have = null;
        }
        if (have !== null && have !== pin.verifierKeys[name] && ok.has(have))
          facts[`changeoverKeyInUse_${pin.address.slice(0, 8)}_${name}`] = true;
        return !ok.has(have);
      });
      if (wrong.length > 0)
        problems.push(
          `The contract ${short(pin.address)} at INDEXER_URL does not carry the verifier keys on record (deployments/mainnet.json) for: ${wrong.join(', ')}.`,
        );
      const extra = [...onChain].filter((n) => !accepted.has(n)).sort();
      if (extra.length > 0) facts[`circuitsNotOnRecord_${pin.address.slice(0, 8)}`] = extra;
    } catch (e) {
      problems.push(`The contract ${short(pin.address)} could not be read from the indexer at INDEXER_URL (${why(e)}).`);
    }
  }

  // The recent block from INDEXER_URL, for the other two to match.
  let recent: string | undefined;
  if (at !== undefined) {
    recent = await blockAt(at).catch(() => undefined);
    if (recent === undefined) problems.push(`The indexer at INDEXER_URL gave no block ${at} to compare with the others.`);
  }

  // 2. INDEXER_WS_URL: the socket the wallet syncs from is the same chain.
  // One socket for each question, closed at its first answer: a subscription to a contract's
  // actions would otherwise go on through all of them.
  const first = (query: string, variables: Record<string, unknown>) =>
    patiently(async () => {
      const socket = await (input.openIndexerSocket ?? openIndexerSocket)(input.indexerWS, timeoutMs);
      try {
        return await within(socket.first(query, variables), timeoutMs);
      } finally {
        try {
          socket.close();
        } catch {
          // closing is best effort
        }
      }
    });
  try {
    if (at !== undefined && recent !== undefined) {
      const fromWs = hashIn(await first(AT_HEIGHT, { offset: { height: at } }), at);
      if (fromWs === undefined)
        problems.push(`The indexer at INDEXER_WS_URL has no block ${at}, which INDEXER_URL has: it is behind, or another chain.`);
      else if (fromWs !== recent)
        problems.push(`INDEXER_WS_URL and INDEXER_URL have different blocks at height ${at}: they are not the same chain.`);
    }
    for (const pin of input.pins) {
      const want = deployHash.get(pin.address);
      const data = await first(FIRST_ACTION, { address: pin.address, offset: { height: pin.deployBlock } });
      const tx = (data?.contractActions as { transaction?: { block?: { height?: unknown; hash?: unknown }; identifiers?: unknown } } | undefined)
        ?.transaction;
      const ids = Array.isArray(tx?.identifiers) ? tx.identifiers.map(norm) : [];
      const sameBlock = tx?.block?.height === pin.deployBlock && (want === undefined || norm(tx?.block?.hash) === want);
      if (!sameBlock || !ids.includes(norm(pin.deployTx)))
        problems.push(
          `The indexer at INDEXER_WS_URL does not show VeilCore's contract ${short(pin.address)} deployed in block ${pin.deployBlock} as INDEXER_URL does: this is not VeilCore's mainnet.`,
        );
    }
  } catch (e) {
    problems.push(`The indexer at INDEXER_WS_URL could not be asked (${why(e)}).`);
  }

  // 3. NODE_WS_URL: the same block as the indexer at a recent height, and the same first block.
  let node: NodeRpc | undefined;
  try {
    node = await (input.openNode ?? openNodeRpc)(input.nodeWS, timeoutMs);
    try {
      const chain = await node.call('system_chain', []);
      if (typeof chain === 'string') facts.nodeChain = chain.slice(0, 60);
    } catch {
      // a name for the log only
    }
    if (at !== undefined && recent !== undefined) {
      const fromNode = norm(await node.call('chain_getBlockHash', [at]));
      if (fromNode === undefined)
        problems.push(`The node at NODE_WS_URL has no block ${at}, which the indexer has: it is behind, or on another chain.`);
      else if (fromNode !== recent)
        problems.push(
          `The node at NODE_WS_URL and the indexer at INDEXER_URL have different blocks at height ${at}: they are not the same chain.`,
        );
    }
    if (latest !== undefined) {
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

/**
 * The start-up step main.ts runs before it builds the wallet: nothing at all unless the mainnet
 * endpoints came from settings (`cfg.mainnetEndpointsFromSettings`), so with Blockfrost no
 * request is made. Otherwise the check runs, its facts are logged, and any problem stops the
 * sponsor (ConfigError). Returns whether it ran.
 */
export const startupEndpointCheck = async (
  cfg: Pick<Config, 'mainnetEndpointsFromSettings' | 'indexer' | 'indexerWS' | 'nodeWS'>,
  run: (endpoints: { indexer: string; indexerWS: string; nodeWS: string }) => Promise<EndpointCheck>,
  log: (level: 'info' | 'error', msg: string, extra: Record<string, unknown>) => void,
): Promise<boolean> => {
  if (!cfg.mainnetEndpointsFromSettings) return false;
  const checked = await run({ indexer: cfg.indexer, indexerWS: cfg.indexerWS, nodeWS: cfg.nodeWS });
  log(checked.ok ? 'info' : 'error', 'endpoint check', { ok: checked.ok, ...checked.facts });
  if (!checked.ok) throw new ConfigError(checked.problems);
  return true;
};

/** What /sponsor/status adds about endpoints: `"endpoints": "settings"` after the check passed; nothing on Blockfrost. */
export const endpointsStatus = (cfg: Pick<Config, 'mainnetEndpointsFromSettings'>): { endpoints?: 'settings' } =>
  cfg.mainnetEndpointsFromSettings ? { endpoints: 'settings' } : {};
