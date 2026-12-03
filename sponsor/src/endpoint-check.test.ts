// The start-up check of mainnet endpoints that came from settings (endpoint-check.ts):
// against a stand-in indexer (fetch) and a real websocket JSON-RPC server for the node.
import { afterEach, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { checkMainnetEndpoints, type ContractLike, type EndpointCheckInput } from './endpoint-check.js';
import type { ContractPins } from './mainnet-pins.js';

const KEY = 'S3cretS3cretS3cretS3cret';
const INDEXER = `https://indexer.example.org/api/v4/graphql?key=${KEY}`;
const NOW = 1_800_000_000_000;
const LATEST = 4_000_000;
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const vk = (name: string) => new TextEncoder().encode(`verifier key of ${name}`);
const hashAt = (h: number) => createHash('sha256').update(`block ${h}`).digest('hex');

const pin: ContractPins = {
  address: 'aa'.repeat(32),
  deployTx: `00${'bb'.repeat(32)}`,
  deployBlock: 2_922_687,
  verifierKeys: { anchor: sha(vk('anchor')), anchorBatch: sha(vk('anchorBatch')) },
};

const contract = (keys: Record<string, Uint8Array>): ContractLike => ({
  operations: () => Object.keys(keys),
  operation: (name) => (name in keys ? { verifierKey: keys[name] } : undefined),
});
const good = contract({ anchor: vk('anchor'), anchorBatch: vk('anchorBatch') });

type Chain = {
  latest?: number;
  ageMs?: number;
  deployBlock?: number | null;
  blockHash?: (h: number) => string | null;
  status?: number;
  errors?: boolean;
};

/** An indexer that answers the three questions from `chain`. */
const indexer = (chain: Chain = {}): typeof fetch =>
  (async (url: unknown, init?: { body?: unknown }) => {
    expect(url).toBe(INDEXER);
    if (chain.status) return new Response('no', { status: chain.status });
    if (chain.errors) return Response.json({ errors: [{ message: `cannot reach ${INDEXER}` }] });
    const q = JSON.parse(String(init?.body)) as { query: string; variables?: { offset?: { height?: number; identifier?: string } } };
    const latest = chain.latest ?? LATEST;
    if (q.query.includes('transactions(')) {
      const at = chain.deployBlock === undefined ? pin.deployBlock : chain.deployBlock;
      expect(q.variables?.offset?.identifier).toBe(pin.deployTx);
      return Response.json({ data: { transactions: at === null ? [] : [{ hash: 'cc'.repeat(32), block: { height: at, hash: hashAt(at) } }] } });
    }
    const height = q.variables?.offset?.height;
    if (height === undefined)
      return Response.json({ data: { block: { height: latest, hash: hashAt(latest), timestamp: NOW - (chain.ageMs ?? 6_000) } } });
    const hash = (chain.blockHash ?? hashAt)(height);
    return Response.json({ data: { block: hash === null ? null : { height, hash } } });
  }) as typeof fetch;

const servers: WebSocketServer[] = [];
afterEach(() => {
  for (const s of servers.splice(0)) s.close();
});

/** A Substrate-style node: chain_getBlockHash and system_chain over JSON-RPC on a websocket. */
const node = async (blockHash: (h: number) => string | null = (h) => `0x${hashAt(h).toUpperCase()}`): Promise<string> => {
  const wss = new WebSocketServer({ port: 0 });
  servers.push(wss);
  wss.on('connection', (sock) =>
    sock.on('message', (raw) => {
      const m = JSON.parse(String(raw)) as { id: number; method: string; params: unknown[] };
      const result = m.method === 'system_chain' ? 'Midnight' : m.method === 'chain_getBlockHash' ? blockHash(Number(m.params[0])) : undefined;
      sock.send(JSON.stringify(result === undefined ? { jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Method not found' } } : { jsonrpc: '2.0', id: m.id, result }));
    }),
  );
  await new Promise((r) => wss.once('listening', r));
  return `ws://127.0.0.1:${(wss.address() as { port: number }).port}/${KEY}`;
};

const run = async (over: Partial<EndpointCheckInput> = {}, chain: Chain = {}) =>
  checkMainnetEndpoints({
    indexer: INDEXER,
    nodeWS: over.nodeWS ?? (await node()),
    pins: [pin],
    minHeight: 3_614_933,
    readContract: () => Promise.resolve(good),
    fetch: indexer(chain),
    now: () => NOW,
    timeoutMs: 2_000,
    ...over,
  });

describe('mainnet endpoints from settings: the check before the wallet is built', () => {
  it('passes real mainnet: far enough along, recent, the deployment and keys on record, node and indexer one chain', async () => {
    const r = await run();
    expect(r.problems).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.facts).toMatchObject({ height: LATEST, latestBlockAgeSeconds: 6, nodeChain: 'Midnight', genesis: hashAt(0) });
  });

  it('refuses a short chain (a test network, or far from caught up)', async () => {
    const r = await run({}, { latest: 900_000 });
    expect(r.ok).toBe(false);
    expect(r.problems.join('\n')).toMatch(/is at block 900000; mainnet passed block 3614933/);
  });

  it('refuses an indexer that stopped following the chain', async () => {
    const r = await run({}, { ageMs: 45 * 60_000 });
    expect(r.problems).toEqual([expect.stringMatching(/no recent block \(its latest is 45 minutes old\)/)]);
  });

  it('refuses a chain without the deployment transaction, or with it in another block', async () => {
    expect((await run({}, { deployBlock: null })).problems).toEqual([
      expect.stringMatching(/does not have the transaction that deployed VeilCore's contract aaaaaaaa… in block 2922687/),
    ]);
    expect((await run({}, { deployBlock: 17 })).ok).toBe(false);
  });

  it('refuses when there is no contract at the address', async () => {
    const r = await run({ readContract: () => Promise.resolve(null) });
    expect(r.problems).toEqual([expect.stringMatching(/has no contract at a{64}/)]);
  });

  it('refuses a contract with a different or missing verifier key, and names the circuits', async () => {
    const swapped = await run({ readContract: () => Promise.resolve(contract({ anchor: vk('anchor'), anchorBatch: vk('something else') })) });
    expect(swapped.problems).toEqual([expect.stringMatching(/does not carry the verifier keys on record .* for: anchorBatch\./)]);
    const missing = await run({ readContract: () => Promise.resolve(contract({ anchorBatch: vk('anchorBatch') })) });
    expect(missing.problems).toEqual([expect.stringMatching(/for: anchor\./)]);
  });

  it('a circuit added on chain since the record is noted, not refused', async () => {
    const r = await run({ readContract: () => Promise.resolve(contract({ anchor: vk('anchor'), anchorBatch: vk('anchorBatch'), newer: vk('newer') })) });
    expect(r.ok).toBe(true);
    expect(r.facts.circuitsNotOnRecord_aaaaaaaa).toEqual(['newer']);
  });

  it('refuses a node on another chain than the indexer', async () => {
    const other = await node((h) => `0x${createHash('sha256').update(`another chain ${h}`).digest('hex')}`);
    const r = await run({ nodeWS: other });
    expect(r.problems).toEqual([
      expect.stringMatching(/different blocks at height 3999980: they are not the same chain/),
      expect.stringMatching(/different first blocks/),
    ]);
  });

  it('refuses a node that is behind the indexer', async () => {
    const behind = await node((h) => (h > 1_000 ? null : `0x${hashAt(h)}`));
    expect((await run({ nodeWS: behind })).problems).toEqual([expect.stringMatching(/NODE_WS_URL has no block 3999980/)]);
  });

  it('refuses when the node cannot be reached or does not answer', async () => {
    const closed = await node();
    await new Promise((r) => servers.splice(0)[0].close(r));
    expect((await run({ nodeWS: closed })).problems).toEqual([expect.stringMatching(/The node at NODE_WS_URL could not be asked \(could not connect\)/)]);
    const silent = new WebSocketServer({ port: 0 });
    servers.push(silent);
    await new Promise((r) => silent.once('listening', r));
    const r = await run({ nodeWS: `ws://127.0.0.1:${(silent.address() as { port: number }).port}/`, timeoutMs: 200 });
    expect(r.problems).toEqual([expect.stringMatching(/NODE_WS_URL could not be asked \(no answer in time\)/)]);
  });

  it('refuses when the indexer answers an error, and never repeats an address or a key', async () => {
    for (const chain of [{ status: 403 }, { errors: true }]) {
      const r = await run({}, chain);
      expect(r.ok).toBe(false);
      expect(r.problems.length).toBeGreaterThan(0);
      const said = JSON.stringify(r);
      expect(said).not.toContain(KEY);
      expect(said).not.toContain('example.org');
      expect(said).not.toContain('127.0.0.1');
    }
    const thrown = await run({ fetch: (() => Promise.reject(new TypeError(`fetch failed for ${INDEXER}`))) as typeof fetch });
    expect(JSON.stringify(thrown)).not.toContain(KEY);
    expect(thrown.problems[0]).toMatch(/could not be asked for its latest block \(TypeError\)/);
  });

  it('a contract that cannot be read is a refusal, not a crash', async () => {
    const r = await run({ readContract: () => Promise.reject(new Error(`bad bytes from ${INDEXER}`)) });
    expect(r.problems).toEqual(['The contract aaaaaaaa… could not be read from the indexer at INDEXER_URL.']);
  });
});
