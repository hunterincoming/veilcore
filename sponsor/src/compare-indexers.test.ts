// Would saved sync progress carry over? The comparison against two stand-in providers.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { compareSavedProgress, type CompareOptions } from './compare-indexers.js';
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
    expect(r.lines.filter((l) => l.startsWith('  same  DUST events'))).toHaveLength(5);
    expect(r.lines.filter((l) => l.startsWith('  same  shielded events'))).toHaveLength(5);
    expect(r.lines.filter((l) => l.startsWith('  same  transactions'))).toHaveLength(3);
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
    expect(r.lines.join('\n')).toMatch(/DIFFERENT {2}DUST events, near the end/);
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
