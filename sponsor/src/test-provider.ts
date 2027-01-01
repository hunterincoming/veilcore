// A stand-in for a hosted Midnight provider with a small allowance, for the tests only (left out
// of the build: tsconfig.build.json). It keeps the rules Demeter publishes for its Midnight
// indexer and node (https://demeter.run/docs/midnight, a copy of 31 December 2026, 22:06 UTC, read
// 1 January 2027; an earlier copy said other things about paid plans and message sizes):
//   - the key is the first label of the host name, one key for the indexer and another for the
//     node; no key or a wrong one is 401;
//   - a number of requests a minute. Every message a client sends counts. On the Free plan, and on
//     the node's address on every plan, so does every event the server pushes on a subscription;
//   - on a paid plan's indexer, pushed events have a speed of their own instead
//     (`eventsPerSecond`): faster ones are slowed down and the socket stays open. They also have a
//     number a day (`eventsPerDay`), and the one that passes it closes the socket with 1008;
//   - over the number of requests: an HTTP request is 429 with Retry-After; a message on an open socket gets
//     an error for that message only; a pushed event that passes the number is still delivered,
//     and then the socket is closed with 1008;
//   - a number of open sockets: one more is refused at the handshake with 429;
//   - `connect`, `disconnect` and `shieldedTransactions` are switched off;
//   - the node takes no batches (-32600) and no message over 512 KiB (1009; 413 over HTTP).
// The page does not say how the minute is counted: here it is a fixed window, `windowMs` long.
//
// The dust events it serves are real Ledger 9 events (dustEvents below), so the real wallet reads
// them, and refuses a gap or a repeat in them.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from 'node:crypto';
import dns from 'node:dns';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import * as L from '@midnightntwrk/ledger-v9';
import { WebSocketServer, type WebSocket } from 'ws';

export type LedgerEvent = { readonly id: number; readonly raw: string; readonly protocolVersion: number };
export type ProviderTx = { readonly id: number; readonly hash: string };

/**
 * `<anything>.localhost` is this machine, as browsers have it; not every system's resolver agrees.
 * Everything that dials here (fetch, the global WebSocket, `ws`) looks names up through dns.lookup.
 */
const realLookup = dns.lookup;
const localLookup = ((name: string, options: unknown, callback?: unknown) =>
  (realLookup as unknown as (n: string, o: unknown, c?: unknown) => void)(
    /\.localhost$/i.test(name) ? '127.0.0.1' : name,
    options,
    callback,
  )) as unknown as typeof dns.lookup;

/** The network the test chain is made for. */
export const TEST_NET = 'undeployed';

/**
 * At least `count` real dust events, in chain order, ids going up in steps of `step` (on a real
 * indexer dust and shielded events share one sequence, so a dust stream has gaps in its ids).
 */
export const dustEvents = (count: number, step = 1, firstId = 1): LedgerEvent[] => {
  const strict = new L.WellFormedStrictness();
  strict.enforceBalancing = false;
  strict.verifyNativeProofs = false;
  strict.verifyContractProofs = false;
  strict.enforceLimits = false;
  strict.verifySignatures = false;
  const signingKey: L.SigningKey = { tag: 'schnorr', value: '01'.repeat(32) };
  const vk = L.signatureVerifyingKey(signingKey);
  const owner = L.addressFromKey(vk);
  const signature = () => new L.SignatureEnabled(L.signData(signingKey, new Uint8Array(4)));
  let state = L.LedgerState.blank(TEST_NET);
  let at = 1_700_000_000_000;
  let nonce = 0;
  const raws: string[] = [];
  const apply = (tx: { wellFormed: (s: L.LedgerState, w: L.WellFormedStrictness, t: Date) => L.VerifiedTransaction }): void => {
    const t = new Date(at);
    const seconds = BigInt(Math.floor(at / 1000));
    const [next, result] = state.apply(
      tx.wellFormed(state, strict, t),
      new L.TransactionContext(state, {
        secondsSinceEpoch: seconds,
        secondsSinceEpochErr: 0,
        parentBlockHash: '00'.repeat(32),
        lastBlockTime: seconds - 6n,
      }),
    );
    if (result.type !== 'success') throw new Error(`test chain: ${String(result.error)}`);
    state = next.postBlockUpdate(t);
    raws.push(...result.events.filter((e) => e.content.tag.startsWith('dust')).map((e) => Buffer.from(e.serialize()).toString('hex')));
    at += 6_000;
  };
  // The holder registers for DUST, so every NIGHT coin it gets starts making some.
  const register = L.Intent.new(new Date(at + 3_600_000));
  const dustKey = L.DustSecretKey.fromSeed(new Uint8Array(32).fill(7));
  register.dustActions = new L.DustActions('signature', 'pre-proof', new Date(at), [], [
    new L.DustRegistration('signature', vk, dustKey.publicKey, 0n, signature()),
  ]);
  apply(L.Transaction.fromParts(TEST_NET, undefined, undefined, register).eraseProofs());
  while (raws.length < count) {
    // One reward, then split in 100 coins: 102 dust events.
    const parts = Array.from({ length: 100 }, (_, k) => 1_000n + BigInt(k));
    const sum = parts.reduce((a, b) => a + b, 0n);
    state = state.testingDistributeNight(owner, sum, new Date(at));
    const erased = new L.SignatureErased();
    const claimNonce = createHash('sha256').update(`claim ${nonce++}`).digest('hex');
    apply(L.Transaction.fromRewards(new L.ClaimRewardsTransaction(erased.instance, TEST_NET, sum, vk, claimNonce, erased)).eraseProofs());
    const coin = [...state.utxo.filter(owner)].find((u) => u.value === sum);
    if (!coin) throw new Error('test chain: no coin to split');
    const split = L.Intent.new(new Date(at + 3_600_000));
    split.guaranteedUnshieldedOffer = L.UnshieldedOffer.new(
      [{ value: coin.value, owner: vk, type: coin.type, intentHash: coin.intentHash, outputNo: coin.outputNo }],
      parts.map((value) => ({ value, owner, type: coin.type })),
      [signature()],
    );
    apply(L.Transaction.fromParts(TEST_NET, undefined, undefined, split).eraseProofs());
  }
  return raws.slice(0, count).map((raw, i) => ({ id: firstId + i * step, raw, protocolVersion: 2_001_000 }));
};

/** A made-up key in the shape the provider's have, for the tests: nothing accepts it but the stand-in below. */
export const madeUpKey = (port: 'graphql' | 'rpc', name: string): string => `midnight${port}1qq${name}0`;

export type ProviderConfig = {
  readonly indexerKey: string;
  readonly nodeKey: string;
  readonly perMinute: number;
  readonly maxSockets: number;
  /** The port to listen on again (default: any free one). Host and port are who an indexer is. */
  readonly port?: number;
  /** A paid plan's indexer: pushed events at most this fast, and not counted as requests. Unset: Free. */
  readonly eventsPerSecond?: number;
  readonly eventsPerDay?: number;
  /** The highest transaction number the indexer has for any address. */
  readonly highestTransactionId?: number;
  /** The address's transactions: sent after the highest number, as the real indexer does. */
  readonly transactionIds?: readonly number[];
  /** How old its latest block is: an indexer that has fallen behind. */
  readonly blockAgeMs?: number;
  readonly windowMs?: number;
  readonly dust?: readonly LedgerEvent[];
  readonly zswap?: readonly LedgerEvent[];
  /** The transactions in the block at a height. */
  readonly blockTxs?: (height: number) => readonly ProviderTx[] | undefined;
  readonly height?: number;
  /** The state (hex) served for any contract address asked for; and the block's ledger parameters. */
  readonly contractState?: string;
};

export type Provider = {
  readonly port: number;
  /** http address of the indexer, with the key in the host name. */
  readonly indexer: string;
  readonly indexerWS: string;
  readonly nodeWS: string;
  readonly node: string;
  readonly stats: {
    /** Requests counted, by the provider's own rules. */
    counted: number;
    pushed: number;
    /** When each socket was closed with 1008 (ms). */
    readonly limitCloses: number[];
    /** The `id` each dust subscription asked from (null: from the start). */
    readonly dustFrom: (number | null)[];
    refusedSockets: number;
    readonly authorizations: string[];
  };
  close(): Promise<void>;
};

const LEDGER_PARAMETERS = Buffer.from(L.LedgerParameters.initialParameters().serialize()).toString('hex');
const DISABLED = /\b(connect|disconnect|shieldedTransactions)\s*\(/;
const NODE_MAX_BYTES = 512 * 1024;

export const startProvider = async (cfg: ProviderConfig): Promise<Provider> => {
  dns.lookup = localLookup;
  const windowMs = cfg.windowMs ?? 60_000;
  const stats: Provider['stats'] = { counted: 0, pushed: 0, limitCloses: [], dustFrom: [], refusedSockets: 0, authorizations: [] };
  const height = cfg.height ?? 1_000;
  // The indexer and the node are two ports of the provider, each with its own key and allowance.
  const allowance = () => {
    let windowAt = 0;
    let used = 0;
    return {
      sockets: 0,
      /** Counts one; true while within the number. */
      take(): boolean {
        const w = Math.floor(Date.now() / windowMs);
        if (w !== windowAt) {
          windowAt = w;
          used = 0;
        }
        used++;
        stats.counted++;
        return used <= cfg.perMinute;
      },
      retryAfter: () => Math.max(1, Math.ceil((windowMs - (Date.now() % windowMs)) / 1000)),
    };
  };
  const ports = { indexer: allowance(), node: allowance() };
  const portOf = (req: IncomingMessage): 'indexer' | 'node' | undefined => {
    // Or as a query value, the way Blockfrost takes it.
    const label = /[?&]project_id=([^&]+)/.exec(req.url ?? '')?.[1] ?? (req.headers.host ?? '').split('.')[0];
    const isNode = !(req.url ?? '/').startsWith('/api/');
    if (label === (isNode ? cfg.nodeKey : cfg.indexerKey).toLowerCase()) return isNode ? 'node' : 'indexer';
    return undefined;
  };

  const answer = (query: string, variables: Record<string, unknown>): Record<string, unknown> => {
    if (DISABLED.test(query)) return { errors: [{ message: 'operation disabled', extensions: { code: 'OPERATION_DISABLED' } }] };
    if (/\bblock\b/.test(query)) {
      const asked = (variables.offset as { height?: number } | null | undefined)?.height;
      const h = asked ?? height;
      const txs = cfg.blockTxs?.(h);
      return {
        data: {
          block:
            h > height
              ? null
              : {
                  height: h,
                  hash: createHash('sha256').update(`block ${h}`).digest('hex'),
                  timestamp: Date.now() - (cfg.blockAgeMs ?? 0),
                  protocolVersion: 2_001_000,
                  ledgerParameters: LEDGER_PARAMETERS,
                  ...(txs ? { transactions: txs } : {}),
                },
          ...(/\bcontract\s*\(/.test(query)
            ? { contract: cfg.contractState ? { __typename: 'Contract', address: variables.address, state: cfg.contractState } : null }
            : {}),
        },
      };
    }
    return { errors: [{ message: 'not served by the test provider' }] };
  };
  const rpc = (text: string): Record<string, unknown> => {
    const m = JSON.parse(text) as { id?: unknown; method?: string } | unknown[];
    if (Array.isArray(m)) return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Batch requests are not supported' } };
    return { jsonrpc: '2.0', id: m.id, result: m.method === 'system_chain' ? 'Test chain' : null };
  };

  const http = createServer((req: IncomingMessage, res: ServerResponse) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const send = (status: number, body: unknown, headers: Record<string, string> = {}) => {
        res.writeHead(status, { 'content-type': 'application/json', ...headers });
        res.end(JSON.stringify(body));
      };
      const port = portOf(req);
      if (!port) return send(401, { error: 'unauthorized' });
      const text = Buffer.concat(chunks).toString('utf8');
      if (port === 'node' && Buffer.byteLength(text) > NODE_MAX_BYTES) return send(413, { error: 'too large' });
      if (!ports[port].take()) return send(429, { error: 'rate limit' }, { 'retry-after': String(ports[port].retryAfter()) });
      if (port === 'node') return send(200, rpc(text));
      const body = JSON.parse(text) as { query: string; variables?: Record<string, unknown> };
      return send(200, answer(body.query, body.variables ?? {}));
    });
  });

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: NODE_MAX_BYTES,
    handleProtocols: (p) => (p.has('graphql-transport-ws') ? 'graphql-transport-ws' : false),
  });
  let tokens = 0;
  let filledAt = Date.now();
  /** Whether one more event may go out now, at a paid plan's events a second. */
  const speed = (): boolean => {
    const rate = cfg.eventsPerSecond ?? Infinity;
    const t = Date.now();
    tokens = Math.min(rate, tokens + ((t - filledAt) / 1000) * rate);
    filledAt = t;
    if (tokens < 1) return false;
    tokens--;
    return true;
  };
  const indexerSocket = (ws: WebSocket) => {
    const port = ports.indexer;
    const live = new Set<string>();
    const push = (id: string, list: readonly LedgerEvent[], field: string, from: number | null) => {
      let i = from === null ? 0 : list.findIndex((e) => e.id >= from);
      if (i < 0 || list.length === 0) return; // nothing from there on: the indexer keeps the subscription open, silent
      const maxId = list[list.length - 1].id;
      const step = () => {
        for (let n = 0; n < 50; n++) {
          if (!live.has(id) || ws.readyState !== ws.OPEN || i >= list.length) return;
          const e = list[i++];
          if (cfg.eventsPerSecond !== undefined && !speed()) {
            i--;
            return void setTimeout(step, 10);
          }
          stats.pushed++;
          const within = cfg.eventsPerSecond === undefined ? port.take() : stats.pushed <= (cfg.eventsPerDay ?? Infinity);
          ws.send(JSON.stringify({ type: 'next', id, payload: { data: { [field]: { type: 'DustLedgerEvent', __typename: 'DustLedgerEvent', ...e, maxId } } } }));
          if (!within) {
            stats.limitCloses.push(Date.now());
            live.clear();
            ws.close(1008, 'rate limit exceeded');
            return;
          }
        }
        setImmediate(step);
      };
      step();
    };
    ws.on('message', (raw) => {
      const m = JSON.parse(String(raw)) as { type: string; id: string; payload?: { query: string; variables?: Record<string, unknown> } };
      const within = port.take();
      if (m.type === 'connection_init') return ws.send(JSON.stringify({ type: 'connection_ack' }));
      if (m.type === 'ping') return ws.send(JSON.stringify({ type: 'pong' }));
      if (m.type === 'complete') return void live.delete(m.id);
      if (m.type !== 'subscribe') return;
      if (!within) return ws.send(JSON.stringify({ type: 'error', id: m.id, payload: [{ message: 'rate limit exceeded' }] }));
      const query = m.payload?.query ?? '';
      const variables = m.payload?.variables ?? {};
      const from = typeof variables.id === 'number' ? variables.id : null;
      live.add(m.id);
      if (/\bdustLedgerEvents\b/.test(query)) {
        stats.dustFrom.push(from);
        return push(m.id, cfg.dust ?? [], 'dustLedgerEvents', from);
      }
      if (/\bzswapLedgerEvents\b/.test(query)) return push(m.id, cfg.zswap ?? [], 'zswapLedgerEvents', from);
      if (/\bunshieldedTransactions\b/.test(query)) {
        const next = (x: object) => ws.send(JSON.stringify({ type: 'next', id: m.id, payload: { data: { unshieldedTransactions: x } } }));
        next({ type: 'UnshieldedTransactionsProgress', highestTransactionId: cfg.highestTransactionId ?? 0, protocolVersion: 2_001_000 });
        for (const id of cfg.transactionIds ?? []) if (id >= Number(variables.transactionId ?? 0)) next({ type: 'UnshieldedTransaction', transaction: { id } });
        return;
      }
      ws.send(JSON.stringify({ type: 'next', id: m.id, payload: answer(query, variables) }));
      ws.send(JSON.stringify({ type: 'complete', id: m.id }));
    });
  };
  const nodeSocket = (ws: WebSocket) => {
    ws.on('message', (raw) => {
      const within = ports.node.take();
      const text = String(raw);
      if (!within) {
        const id = (JSON.parse(text) as { id?: unknown }).id ?? null;
        return ws.send(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32005, message: 'rate limit exceeded' } }));
      }
      ws.send(JSON.stringify(rpc(text)));
    });
    ws.on('error', () => undefined); // over 512 KiB: ws closes it with 1009
  };
  http.on('upgrade', (req, socket, head) => {
    const refuse = (line: string) => socket.end(`HTTP/1.1 ${line}\r\nConnection: close\r\nRetry-After: 7\r\nContent-Length: 0\r\n\r\n`);
    const name = portOf(req);
    stats.authorizations.push(String(req.headers.host));
    if (!name) return refuse('401 Unauthorized');
    if (ports[name].sockets >= cfg.maxSockets) {
      stats.refusedSockets++;
      return refuse('429 Too Many Requests');
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      ports[name].sockets++;
      ws.on('close', () => ports[name].sockets--);
      if (name === 'node') nodeSocket(ws);
      else indexerSocket(ws);
    });
  });
  await new Promise<void>((resolve) => http.listen(cfg.port ?? 0, '127.0.0.1', resolve));
  const { port } = http.address() as AddressInfo;
  const host = (key: string) => `${key}.midnight-test.provider.localhost:${port}`;
  const indexer = `http://${host(cfg.indexerKey)}/api/v4/graphql`;
  const node = `http://${host(cfg.nodeKey)}/`;
  // Only ever this machine (localLookup), so without TLS: the same addresses over a websocket.
  const socket = (address: string) => address.replace(/^http/, 'ws');
  return {
    port,
    indexer,
    indexerWS: `${socket(indexer)}/ws`,
    nodeWS: socket(node),
    node,
    stats,
    close: () =>
      new Promise((resolve) => {
        for (const ws of wss.clients) ws.terminate();
        http.closeAllConnections();
        http.close(() => resolve());
      }),
  };
};
