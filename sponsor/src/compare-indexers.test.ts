// Would saved sync progress carry over? The comparison against two stand-in providers.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { comparisonProblem, compareSavedProgress, type CompareOptions } from './compare-indexers.js';
import { madeUpKey, startProvider, type LedgerEvent, type Provider, type ProviderConfig, type ProviderTx } from './test-provider.js';

const list = (n: number, over: (i: number) => Partial<LedgerEvent> = () => ({})): LedgerEvent[] =>
  Array.from({ length: n }, (_, i) => ({
    id: 1 + i * 2,
    raw: createHash('sha256').update(`event ${i}`).digest('hex'),
    protocolVersion: 2_001_000,
    ...over(i),
  }));
const txs =
  (shift = 0) =>
  (h: number): ProviderTx[] =>
    h % 5 === 0 ? [{ id: h * 2 + shift, hash: createHash('sha256').update(`tx ${h}`).digest('hex') }] : [];

const OLD_KEY = madeUpKey('graphql', 'oldkey');
const NEW_KEY = madeUpKey('graphql', 'newkey');
const open: Provider[] = [];
afterEach(async () => {
  for (const p of open.splice(0)) await p.close();
});
const provider = async (indexerKey: string, over: Partial<ProviderConfig>): Promise<Provider> => {
  const p = await startProvider({
    indexerKey,
    nodeKey: madeUpKey('rpc', 'testkey'),
    perMinute: 1_000_000,
    maxSockets: 5,
    dust: list(2_000),
    zswap: list(500, (i) => ({ id: 2 + i * 2 })),
    blockTxs: txs(),
    ...over,
  });
  open.push(p);
  return p;
};
const compare = async (a: Partial<ProviderConfig>, b: Partial<ProviderConfig>, options: CompareOptions = {}) =>
  compareSavedProgress(await provider(OLD_KEY, a), await provider(NEW_KEY, b), { timeoutMs: 1_500, waitMs: 250, ...options });

describe('compareSavedProgress', { timeout: 30_000 }, () => {
  it('the same numbers and contents everywhere: pass', async () => {
    const r = await compare({}, {});
    expect(r.verdict).toBe('pass');
    expect(r.lines.filter((l) => l.startsWith('  same  DUST events'))).toHaveLength(9); // four places, and the newest five times
    expect(r.lines.filter((l) => l.startsWith('  same  shielded events'))).toHaveLength(9);
    expect(r.lines.filter((l) => l.startsWith('  same  transactions'))).toHaveLength(7);
  });

  it('one event more early on, so every later number is off by one: fail, naming the place', async () => {
    const r = await compare({}, { dust: list(2_000, (i) => (i > 700 ? { id: 1 + i * 2 + 1 } : {})) });
    expect(r.verdict).toBe('fail');
    expect(r.lines.join('\n')).toMatch(/same {2}DUST events, a quarter/);
    expect(r.lines.join('\n')).toMatch(/DIFFERENT {2}DUST events, half way: the old indexer has number \d+/);
  });

  it('the same numbers with other contents: fail', async () => {
    const r = await compare({}, { dust: list(2_000, (i) => (i > 1_900 ? { raw: 'ab'.repeat(32) } : {})) });
    expect(r.verdict).toBe('fail');
    expect(r.lines.join('\n')).toMatch(/DIFFERENT {2}DUST events, the newest/);
  });

  it('only the newest few numbered differently, where the saved place is: fail', async () => {
    for (const from of [1_930, 1_998, 1_999]) {
      const r = await compare({}, { dust: list(2_000, (i) => (i >= from ? { id: 1 + i * 2 + 1 } : {})) });
      expect(r.verdict, String(from)).toBe('fail');
      expect(r.lines.join('\n')).toMatch(/DIFFERENT {2}DUST events, the newest/);
    }
  });

  it('transactions numbered differently from half way on, with empty blocks at the end: looked for further back', async () => {
    const until940 = (shift: number) => (h: number) => (h >= 940 ? [] : txs(h > 600 ? shift : 0)(h));
    expect((await compare({ blockTxs: until940(0) }, { blockTxs: until940(1) })).verdict).toBe('fail');
    expect((await compare({ blockTxs: until940(0) }, { blockTxs: until940(0) })).verdict).toBe('pass');
    // None to compare near the end is not a pass.
    const r = await compare({ blockTxs: until940(0) }, { blockTxs: until940(1) }, { blocksBack: 20 });
    expect(r.verdict).toBe('not-checked');
    expect(r.lines.join('\n')).toMatch(/none in the 20 blocks up to 1000, so the newest could not be compared/);
  });

  it('several indexers behind the new address, one of them numbering differently: found by reading again', async () => {
    const a = await provider(OLD_KEY, {});
    const b = await provider(NEW_KEY, {});
    const other = await provider(NEW_KEY, { dust: list(2_000, (i) => (i > 1_950 ? { id: 2 + i * 2 } : {})) });
    // Every third connection goes to the other one.
    const { createServer, connect } = await import('node:net');
    let n = 0;
    const balancer = createServer((c) => {
      const to = connect(++n % 3 === 0 ? other.port : b.port, '127.0.0.1');
      c.pipe(to).pipe(c);
      for (const s of [c, to]) s.on('error', () => undefined);
    });
    await new Promise<void>((r) => balancer.listen(0, '127.0.0.1', r));
    const { port } = balancer.address() as { port: number };
    const at = (u: string) => u.replace(`:${b.port}`, `:${port}`);
    const r = await compareSavedProgress(a, { indexer: at(b.indexer), indexerWS: at(b.indexerWS) }, { timeoutMs: 1_500, waitMs: 250 });
    balancer.close();
    expect(r.verdict).toBe('fail');
  });

  it('the same provider twice, whatever the keys, or Blockfrost as the new one, is not compared', () => {
    const at = (host: string) => ({ indexer: `https://${host}/graphql`, indexerWS: `wss://${host}/graphql/ws` });
    const blockfrost = at('midnight-mainnet.blockfrost.io');
    const other = (key: string) => at(`${key}.midnight-mainnet.midnight-graphql-m1.dmtr.host`);
    expect(comparisonProblem(blockfrost, other(NEW_KEY))).toBeUndefined();
    expect(comparisonProblem(other(OLD_KEY), other(NEW_KEY))).toMatch(/same provider/);
    expect(comparisonProblem(blockfrost, blockfrost)).toMatch(/Blockfrost itself/);
    expect(comparisonProblem(other(OLD_KEY), blockfrost)).toMatch(/Blockfrost itself/);
  });

  it('the same events, but transactions numbered differently: fail', async () => {
    const r = await compare({}, { blockTxs: txs(1) });
    expect(r.verdict).toBe('fail');
    expect(r.lines.join('\n')).toMatch(/DIFFERENT {2}transactions/);
  });

  it('a new indexer that has not caught up is not a pass and not a fail', async () => {
    const r = await compare({ dust: list(5_000) }, { dust: list(1_000) });
    expect(r.verdict).toBe('not-checked');
    expect(r.lines.join('\n')).toMatch(/has not caught up/);
  });

  it('a few events behind is fine', async () => {
    expect((await compare({}, { dust: list(1_900) })).verdict).toBe('pass');
  });

  it('an indexer that does not answer: not checked, never a pass', async () => {
    const a = await provider(OLD_KEY, {});
    const b = await provider(NEW_KEY, {});
    await b.close();
    const r = await compareSavedProgress(a, b, { timeoutMs: 1_000 });
    expect(r.verdict).toBe('not-checked');
    expect(r.lines.join('\n')).toMatch(/the new indexer: its websocket could not be reached/);
  });

  it('no DUST events at all: not checked', async () => {
    expect((await compare({ dust: [] }, { dust: [] }, { timeoutMs: 300 })).verdict).toBe('not-checked');
  });

  it('waits out a small allowance (429, 1008, an error for one message) and still gets there', async () => {
    const waits: string[] = [];
    const r = await compare({}, { perMinute: 40, windowMs: 250 }, { say: (l) => waits.push(l) });
    expect(r.verdict).toBe('pass');
    expect(waits.some((l) => /limit for this minute is used up/.test(l))).toBe(true);
  });

  it('gives up, not checked, when the limit never lets it through', async () => {
    const r = await compare({}, { perMinute: 1, windowMs: 3_600_000 }, { waitMs: 5, maxWaits: 3 });
    expect(r.verdict).toBe('not-checked');
    expect(r.lines.join('\n')).toMatch(/its limit was reached too often/);
  });

  it('never puts a key or an address in what it says, whatever happens', async () => {
    const said: string[] = [];
    const say = (l: string) => said.push(l);
    const a = await provider(OLD_KEY, {});
    const wrongKey = { indexer: a.indexer.replace(OLD_KEY, NEW_KEY), indexerWS: a.indexerWS.replace(OLD_KEY, NEW_KEY) };
    await compareSavedProgress(a, wrongKey, { timeoutMs: 1_000, say });
    await compareSavedProgress(a, { indexer: 'not an address', indexerWS: 'wss://nowhere.invalid/x' }, { timeoutMs: 1_000, say });
    await compare({}, { dust: list(2_000, () => ({ raw: 'ab' })) }, { say });
    expect(said.length).toBeGreaterThan(5);
    expect(said.join('\n')).not.toMatch(/qqoldkey|qqnewkey|localhost|https?:|wss?:|nowhere/);
  });
});
