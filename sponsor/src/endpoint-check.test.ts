// The start-up check of mainnet endpoints that came from settings (endpoint-check.ts):
// against a stand-in indexer (fetch) and a real websocket JSON-RPC server for the node.
import { afterEach, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { readFileSync } from 'node:fs';
import {
  acceptedKeys,
  ChangeoverError,
  changeoverProblems,
  checkMainnetEndpoints,
  endpointsStatus,
  openIndexerSocket,
  startupEndpointCheck,
  type ContractLike,
  type EndpointCheckInput,
} from './endpoint-check.js';
import { ConfigError } from './config.js';
import type { ContractPins, KeyChangeover } from './mainnet-pins.js';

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

type WsChain = {
  blockHash?: (h: number) => string | null;
  /** The first action of the contract from the deployment block: its block and identifiers. */
  deploy?: { height: number; hash: string; identifiers: string[] } | null;
  /** Refuse the handshake's subprotocol, or never acknowledge. */
  silent?: boolean;
  errors?: boolean;
};

/** An indexer websocket speaking graphql-transport-ws: the block query and the contract-actions subscription. */
const indexerWs = async (chain: WsChain = {}): Promise<{ url: string; protocols: string[] }> => {
  const seen = { protocols: [] as string[] };
  const wss = new WebSocketServer({
    port: 0,
    handleProtocols: (p) => {
      seen.protocols.push(...p);
      return p.has('graphql-transport-ws') ? 'graphql-transport-ws' : false;
    },
  });
  servers.push(wss);
  wss.on('connection', (sock) =>
    sock.on('message', (raw) => {
      const m = JSON.parse(String(raw)) as { type: string; id?: string; payload?: { query: string; variables: Record<string, unknown> } };
      if (m.type === 'connection_init') {
        if (!chain.silent) sock.send(JSON.stringify({ type: 'connection_ack' }));
        return;
      }
      if (m.type !== 'subscribe' || !m.payload) return;
      if (chain.errors) {
        sock.send(JSON.stringify({ id: m.id, type: 'error', payload: [{ message: `cannot reach ${INDEXER}` }] }));
        return;
      }
      let data: unknown;
      if (m.payload.query.includes('contractActions')) {
        const d = chain.deploy === undefined ? { height: pin.deployBlock, hash: hashAt(pin.deployBlock), identifiers: [pin.deployTx] } : chain.deploy;
        if (d === null) {
          sock.send(JSON.stringify({ id: m.id, type: 'complete' }));
          return;
        }
        data = { contractActions: { transaction: { block: { height: d.height, hash: d.hash }, identifiers: d.identifiers } } };
      } else {
        const height = (m.payload.variables.offset as { height: number }).height;
        const hash = (chain.blockHash ?? hashAt)(height);
        data = { block: hash === null ? null : { height, hash } };
      }
      sock.send(JSON.stringify({ id: m.id, type: 'next', payload: { data } }));
    }),
  );
  await new Promise((r) => wss.once('listening', r));
  return { url: `ws://127.0.0.1:${(wss.address() as { port: number }).port}/ws?key=${KEY}`, protocols: seen.protocols };
};

const run = async (over: Partial<EndpointCheckInput> = {}, chain: Chain = {}) =>
  checkMainnetEndpoints({
    indexer: INDEXER,
    indexerWS: over.indexerWS ?? (await indexerWs()).url,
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

  it('refuses when there is no contract at the address, naming it short', async () => {
    const r = await run({ readContract: () => Promise.resolve(null) });
    expect(r.problems).toEqual(['The indexer at INDEXER_URL has no contract at aaaaaaaa…: this is not VeilCore\'s mainnet.']);
  });

  it('a contract read that never answers is a refusal in time, not a hang', async () => {
    const t0 = Date.now();
    const r = await run({ readContract: () => new Promise(() => undefined), timeoutMs: 300 });
    expect(r.problems).toEqual(['The contract aaaaaaaa… could not be read from the indexer at INDEXER_URL (no answer in time).']);
    expect(Date.now() - t0).toBeLessThan(5_000);
  });

  describe('INDEXER_WS_URL, the socket the wallet syncs from', () => {
    it('is asked over graphql-transport-ws with the plain protocol, and passes on the same chain', async () => {
      const ws = await indexerWs();
      const r = await run({ indexerWS: ws.url });
      expect(r.problems).toEqual([]);
      expect([...new Set(ws.protocols)]).toEqual(['graphql-transport-ws']); // one socket for each question
    });

    it('refuses a websocket on another chain, even when INDEXER_URL and the node are mainnet', async () => {
      const other = await indexerWs({
        blockHash: (h) => createHash('sha256').update(`preprod ${h}`).digest('hex'),
        deploy: { height: pin.deployBlock, hash: createHash('sha256').update('preprod').digest('hex'), identifiers: [pin.deployTx] },
      });
      const r = await run({ indexerWS: other.url });
      expect(r.problems).toEqual([
        'INDEXER_WS_URL and INDEXER_URL have different blocks at height 3999980: they are not the same chain.',
        expect.stringMatching(/INDEXER_WS_URL does not show VeilCore's contract aaaaaaaa… deployed in block 2922687/),
      ]);
    });

    it('refuses a websocket without the deployment, or behind', async () => {
      expect((await run({ indexerWS: (await indexerWs({ deploy: null })).url })).problems).toEqual([
        expect.stringMatching(/INDEXER_WS_URL does not show VeilCore's contract/),
      ]);
      expect(
        (await run({ indexerWS: (await indexerWs({ deploy: { height: pin.deployBlock, hash: hashAt(pin.deployBlock), identifiers: ['00ff'] } })).url })).problems,
      ).toEqual([expect.stringMatching(/INDEXER_WS_URL does not show/)]);
      const behind = await indexerWs({ blockHash: (h) => (h > 3_000_000 ? null : hashAt(h)) });
      expect((await run({ indexerWS: behind.url })).problems).toEqual([expect.stringMatching(/INDEXER_WS_URL has no block 3999980/)]);
    });

    it('refuses a websocket that cannot be reached, never acknowledges, or answers an error, without its address', async () => {
      const closed = await indexerWs();
      await new Promise((r) => servers.pop()?.close(r));
      expect((await run({ indexerWS: closed.url })).problems).toEqual(['The indexer at INDEXER_WS_URL could not be asked (could not connect).']);
      const silent = await indexerWs({ silent: true });
      expect((await run({ indexerWS: silent.url, timeoutMs: 300 })).problems).toEqual([
        'The indexer at INDEXER_WS_URL could not be asked (no answer in time).',
      ]);
      const erring = await run({ indexerWS: (await indexerWs({ errors: true })).url });
      expect(erring.problems).toEqual(['The indexer at INDEXER_WS_URL could not be asked (it refused the question).']);
      expect(JSON.stringify(erring)).not.toContain(KEY);
      expect(JSON.stringify(erring)).not.toContain('127.0.0.1');
    });
  });

  it('waits out a provider’s limit (429 over HTTP, 1008 on the socket, 429 on a contract read) instead of refusing', async () => {
    let n = 0;
    const answers = indexer();
    const limited = (async (url: string, init?: RequestInit) =>
      ++n === 2 ? new Response('no', { status: 429, headers: { 'retry-after': '1' } }) : answers(url, init)) as typeof fetch;
    const real = await indexerWs();
    let closes = 0;
    const wss = new WebSocketServer({ port: 0, handleProtocols: () => 'graphql-transport-ws' });
    servers.push(wss);
    wss.on('connection', (s) => {
      closes++;
      s.close(1008, 'rate limit exceeded');
    });
    await new Promise((r) => wss.once('listening', r));
    const limitedWs = `ws://127.0.0.1:${(wss.address() as { port: number }).port}/ws`;
    let reads = 0;
    const r = await run({
      fetch: limited,
      limitWaitMs: 20,
      openIndexerSocket: (url, ms) => openIndexerSocket(closes === 0 ? limitedWs : url, ms),
      indexerWS: real.url,
      readContract: () => (++reads === 1 ? Promise.reject(Object.assign(new Error('x'), { cause: { statusCode: 429 } })) : Promise.resolve(good)),
    });
    expect(r.problems).toEqual([]);
    expect([closes, reads]).toEqual([1, 2]);
  });

  it('a limit that never lifts is a refusal, after three waits', async () => {
    let n = 0;
    const r = await run({ readContract: () => (n++, Promise.reject(Object.assign(new Error('x'), { statusCode: 429 }))), limitWaitMs: 5 });
    expect(r.ok).toBe(false);
    expect(n).toBe(4);
  });

  it('a key changing on chain: the new hash is accepted only inside its changeover window', async () => {
    const changed = () => Promise.resolve(contract({ anchor: vk('anchor'), anchorBatch: vk('anchorBatch v2') }));
    const entry = { contract: pin.address, circuit: 'anchorBatch', sha256: sha(vk('anchorBatch v2')), from: '2027-01-05', until: '2027-01-15' };
    // NOW is 15 Jan 2027, 08:00 UTC: inside the last day.
    const open = await run({ readContract: changed, changeovers: [entry] });
    expect(open.problems).toEqual([]);
    expect(open.facts.changeoverKeyInUse_aaaaaaaa_anchorBatch).toBe(true);
    // The old key still passes in the window.
    expect((await run({ changeovers: [entry] })).ok).toBe(true);
    // After it, before it, and without it, the new key is refused.
    for (const window of [
      { from: '2027-01-01', until: '2027-01-14' },
      { from: '2027-01-16', until: '2027-01-20' },
    ])
      expect((await run({ readContract: changed, changeovers: [{ ...entry, ...window }] })).problems).toEqual([
        expect.stringMatching(/for: anchorBatch\./),
      ]);
    expect((await run({ readContract: changed })).ok).toBe(false);
    // null allows a key being removed.
    const removed = () => Promise.resolve(contract({ anchor: vk('anchor') }));
    expect((await run({ readContract: removed, changeovers: [{ ...entry, sha256: null }] })).ok).toBe(true);
  });

  describe('changeover entries the code does not allow: the sponsor stops and says which', () => {
    const entry = { contract: pin.address, circuit: 'anchorBatch', sha256: sha(vk('anchorBatch v2')), from: '2027-01-05', until: '2027-01-15' };
    const label = 'MAINNET_KEY_CHANGEOVERS entry 1 (contract aaaaaaaa…, circuit anchorBatch)';
    const cases: [string, Partial<typeof entry> | { sha256: null; circuit: string }, string][] = [
      ['a window longer than 14 days', { from: '2026-12-31', until: '2027-01-15' }, `${label}: its window is 15 days (2026-12-31 to 2027-01-15); the most is 14.`],
      ['an end more than 14 days from now', { from: '2027-01-25', until: '2027-02-01' }, `${label}: it ends 2027-02-01, more than 14 days from now; add it at most 14 days before it ends.`],
      ['a window running backwards', { from: '2027-01-15', until: '2027-01-10' }, `${label}: until (2027-01-10) is before from (2027-01-15).`],
      ['a date that is not a day', { from: '2027-1-5' }, `${label}: from and until must be real days, YYYY-MM-DD.`],
      ['a contract that is not pinned', { contract: 'bb'.repeat(32) }, 'MAINNET_KEY_CHANGEOVERS entry 1 (contract bbbbbbbb…, circuit anchorBatch): the contract is not one of VeilCore\'s pinned mainnet contracts.'],
      ['the hash already pinned', { sha256: sha(vk('anchorBatch')) }, `${label}: the hash is already the pinned one.`],
      ['a hash that is not 64 hex', { sha256: 'ABC' }, `${label}: the hash is not 64 lowercase hex characters.`],
      ['null for a circuit that is not pinned', { sha256: null, circuit: 'newCircuit' }, 'MAINNET_KEY_CHANGEOVERS entry 1 (contract aaaaaaaa…, circuit newCircuit): null (a key being removed) is only for a circuit that is pinned now, and this one is not.'],
    ];
    it.each(cases)('%s', async (_name, change, said) => {
      const bad = { ...entry, ...change } as KeyChangeover;
      // In the code itself: acceptedKeys throws, naming the problem; it never skips the entry.
      expect(changeoverProblems([bad], [pin], NOW)).toEqual([said]);
      expect(() => acceptedKeys(pin, [bad], NOW)).toThrow(ChangeoverError);
      expect(() => acceptedKeys(pin, [bad], NOW)).toThrow(said);
      // At start-up: the check fails with the same line, even though the chain is right.
      const r = await run({ changeovers: [bad] });
      expect(r.ok).toBe(false);
      expect(r.problems).toEqual([said]);
    });

    it('a window of exactly 14 days ending 14 days from now is allowed; a finished one is no longer accepted, and not an error', () => {
      expect(changeoverProblems([{ ...entry, from: '2027-01-15', until: '2027-01-29' }], [pin], NOW)).toEqual([]);
      expect(changeoverProblems([{ ...entry, from: '2026-12-01', until: '2026-12-10' }], [pin], NOW)).toEqual([]);
      expect(acceptedKeys(pin, [{ ...entry, from: '2026-12-01', until: '2026-12-10' }], NOW).get('anchorBatch')).toEqual(new Set([sha(vk('anchorBatch'))]));
    });

    it('an entry for the other pinned contract is checked against that contract', () => {
      const claims: ContractPins = { ...pin, address: 'cc'.repeat(32), verifierKeys: { proveRange: sha(vk('proveRange')) } };
      const forClaims = { ...entry, contract: claims.address, circuit: 'proveRange', sha256: null };
      expect(changeoverProblems([forClaims], [pin, claims], NOW)).toEqual([]);
      expect(() => acceptedKeys(pin, [forClaims], NOW, [pin, claims])).not.toThrow();
      expect(() => acceptedKeys(pin, [forClaims], NOW)).toThrow(/not one of VeilCore's pinned mainnet contracts/);
    });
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
    expect(r.problems).toEqual(['The contract aaaaaaaa… could not be read from the indexer at INDEXER_URL (Error).']);
  });
});

describe('main.ts: the check runs only for endpoints from settings', () => {
  const cfg = { indexer: INDEXER, indexerWS: 'wss://i.example.org/ws', nodeWS: 'wss://n.example.org/' };
  const lines: unknown[][] = [];
  const log = (...a: unknown[]) => void lines.push(a);

  it('on Blockfrost nothing is asked, nothing is logged, and /sponsor/status is unchanged', async () => {
    let asked = 0;
    const ran = await startupEndpointCheck({ ...cfg, mainnetEndpointsFromSettings: false }, () => {
      asked++;
      return Promise.resolve({ ok: false, problems: ['x'], facts: {} });
    }, log);
    expect(ran).toBe(false);
    expect(asked).toBe(0);
    expect(lines).toEqual([]);
    expect(endpointsStatus({ mainnetEndpointsFromSettings: false })).toEqual({});
  });

  it('from settings: all three addresses are asked, the facts logged, and any problem stops start-up', async () => {
    let given: unknown;
    await expect(
      startupEndpointCheck({ ...cfg, mainnetEndpointsFromSettings: true }, (e) => {
        given = e;
        return Promise.resolve({ ok: false, problems: ['The node at NODE_WS_URL could not be asked (no answer in time).'], facts: { height: 5 } });
      }, log),
    ).rejects.toBeInstanceOf(ConfigError);
    expect(given).toEqual(cfg);
    expect(lines.at(-1)).toEqual(['error', 'endpoint check', { ok: false, height: 5 }]);
    expect(
      await startupEndpointCheck({ ...cfg, mainnetEndpointsFromSettings: true }, () => Promise.resolve({ ok: true, problems: [], facts: {} }), log),
    ).toBe(true);
    expect(endpointsStatus({ mainnetEndpointsFromSettings: true })).toEqual({ endpoints: 'settings' });
  });

  it('main.ts calls it before the wallet is built, and takes the status line from endpointsStatus', () => {
    const main = readFileSync(new URL('./main.ts', import.meta.url), 'utf8');
    const check = main.indexOf('await startupEndpointCheck(');
    expect(check).toBeGreaterThan(0);
    expect(check).toBeLessThan(main.indexOf('FacadeWallet.build('));
    expect(main).toContain('...endpointsStatus(cfg)');
    expect(main).not.toMatch(/if \(cfg\.mainnetEndpointsFromSettings\)/);
    // On Blockfrost the changeover list is unused, so a bad entry is logged as an error, not fatal;
    // with endpoints from settings it fails the check above and stops start-up.
    expect(main).toMatch(/if \(cfg\.network === "mainnet" && !cfg\.mainnetEndpointsFromSettings\) \{\s+const issues = changeoverProblems\(MAINNET_KEY_CHANGEOVERS/);
    expect(main.indexOf('changeoverProblems(MAINNET_KEY_CHANGEOVERS')).toBeLessThan(main.indexOf('FacadeWallet.build('));
  });
});
