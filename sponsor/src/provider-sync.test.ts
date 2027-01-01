// The sponsor's real wallet, syncing real dust events from a provider with a small allowance
// (test-provider.ts): cut off again and again, it continues from where it was, and a new process
// continues from the saved place.
//
// How long would a real sync take? MEASURE_SYNC=<requests a minute>:<events>[:<events a second>] runs the same
// thing at a provider's real pace (one-minute windows) and prints what it took:
// (and, on a paid plan, a third number: pushed events a second, which are not requests there)
//   MEASURE_SYNC=1200:20000:500 npx vitest run src/provider-sync.test.ts -t measure
// SPDX-License-Identifier: Apache-2.0

import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { FacadeWallet } from './wallet.js';
import { dustEvents, madeUpKey, startProvider, type Provider } from './test-provider.js';

const SEED = '07'.repeat(32);
const KEYS = { indexerKey: madeUpKey('graphql', 'testkey'), nodeKey: madeUpKey('rpc', 'testkey') };

let dir = '';
let provider: Provider | undefined;
let wallet: FacadeWallet | undefined;
afterEach(async () => {
  await wallet?.stop().catch(() => undefined);
  await provider?.close();
  wallet = undefined;
  provider = undefined;
  if (dir) rmSync(dir, { recursive: true, force: true });
});

const open = async (p: Provider): Promise<FacadeWallet> => {
  const w = await FacadeWallet.build(SEED, {
    network: 'undeployed',
    indexer: p.indexer,
    indexerWS: p.indexerWS,
    nodeWS: p.nodeWS,
    proofServer: 'http://127.0.0.1:9',
    stateDir: dir,
    chainEra: 'v9',
  });
  await w.start();
  return w;
};
const applied = (w: FacadeWallet): number => Number(w.syncProgress()?.dust.applied ?? 0);
const until = async (what: () => boolean, ms: number): Promise<void> => {
  const end = Date.now() + ms;
  while (!what()) {
    if (Date.now() > end) throw new Error('not in time');
    await new Promise((r) => setTimeout(r, 50));
  }
};
/** The dust wallet's state as it would be saved, without what depends on the clock. */
const dustState = async (w: FacadeWallet): Promise<unknown> => {
  const { state, offset, protocolVersion } = JSON.parse(await w.facade.dust.serializeState()) as Record<string, unknown>;
  return { state, offset, protocolVersion };
};

describe('a wallet sync on a small allowance', { timeout: 120_000 }, () => {
  it('is cut off with 1008, continues from where it was, and ends where an uninterrupted one does', async () => {
    dir = mkdtempSync(join(tmpdir(), 'veilcore-sync-'));
    const dust = dustEvents(150, 3); // ids 1, 4, 7, …: a dust stream has gaps
    const last = dust[dust.length - 1].id;
    provider = await startProvider({ ...KEYS, perMinute: 60, windowMs: 1_000, maxSockets: 10, dust });
    wallet = await open(provider);
    await until(() => applied(wallet!) === last, 90_000);
    expect(provider.stats.limitCloses.length).toBeGreaterThanOrEqual(2);
    // Every time it was cut off it asked again from an event it had already applied, later each time.
    const from = provider.stats.dustFrom;
    expect(from[0]).toBeNull();
    expect(from.length).toBeGreaterThanOrEqual(3);
    for (let i = 2; i < from.length; i++) expect(from[i]!).toBeGreaterThan(from[i - 1] ?? -1);
    // It did not read the whole thing again: only a few events twice, at each cut.
    expect(provider.stats.pushed).toBeLessThan(150 + 15 * from.length);
    const cut = await dustState(wallet);
    await wallet.stop();
    await provider.close();
    rmSync(dir, { recursive: true, force: true });

    dir = mkdtempSync(join(tmpdir(), 'veilcore-sync-'));
    provider = await startProvider({ ...KEYS, perMinute: 100_000, maxSockets: 10, dust });
    wallet = await open(provider);
    await until(() => applied(wallet!) === last, 60_000);
    expect(provider.stats.limitCloses).toEqual([]);
    expect(await dustState(wallet)).toEqual(cut);
  });

  it('stopped half way, a new process continues from the saved place', async () => {
    dir = mkdtempSync(join(tmpdir(), 'veilcore-sync-'));
    const dust = dustEvents(150, 3);
    provider = await startProvider({ ...KEYS, perMinute: 60, windowMs: 3_600_000, maxSockets: 10, dust });
    wallet = await open(provider);
    await until(() => provider!.stats.limitCloses.length === 1 && applied(wallet!) > 60, 60_000);
    await new Promise((r) => setTimeout(r, 1_000));
    const reached = applied(wallet);
    expect(reached).toBeLessThan(dust[149].id);
    await wallet.stop(); // saves, as on SIGTERM
    await provider.close();

    provider = await startProvider({ ...KEYS, perMinute: 100_000, maxSockets: 10, port: provider.port, dust });
    wallet = await open(provider);
    await until(() => applied(wallet!) === dust[149].id, 60_000);
    expect(provider.stats.dustFrom[0]).toBe(reached - 1);
    expect(provider.stats.pushed).toBeLessThan(150 - Math.floor(reached / 3) + 5);
  });

  it('on a paid plan it is slowed, not cut off', async () => {
    dir = mkdtempSync(join(tmpdir(), 'veilcore-sync-'));
    const dust = dustEvents(150, 3);
    provider = await startProvider({ ...KEYS, perMinute: 60, windowMs: 3_600_000, maxSockets: 10, eventsPerSecond: 60, dust });
    wallet = await open(provider);
    const began = Date.now();
    await until(() => applied(wallet!) === dust[149].id, 60_000);
    expect(Date.now() - began).toBeGreaterThan(1_500);
    expect(provider.stats.limitCloses).toEqual([]);
    expect(provider.stats.dustFrom).toHaveLength(1);
  });

  const measure = /^(\d+):(\d+)(?::(\d+))?$/.exec(process.env.MEASURE_SYNC ?? '');
  it.skipIf(!measure)('measure', { timeout: 7_200_000 }, async () => {
    const [perMinute, count, eventsPerSecond] = [Number(measure![1]), Number(measure![2]), measure![3] ? Number(measure![3]) : undefined];
    const out = process.env.MEASURE_SYNC_LOG;
    const say = (line: string) => (out ? appendFileSync(out, `${line}\n`) : process.stderr.write(`${line}\n`));
    dir = mkdtempSync(join(tmpdir(), 'veilcore-sync-'));
    const dust = dustEvents(count);
    say(`${count} events made; ${perMinute} requests a minute${eventsPerSecond ? `, ${eventsPerSecond} events a second apart from them` : ''}`);
    provider = await startProvider({ ...KEYS, perMinute, maxSockets: 10, dust, ...(eventsPerSecond ? { eventsPerSecond } : {}) });
    const began = Date.now();
    wallet = await open(provider);
    const timer = setInterval(
      () => say(`${Math.round((Date.now() - began) / 1000)} s: ${applied(wallet!)} applied, ${provider!.stats.limitCloses.length} cut off`),
      15_000,
    );
    try {
      await until(() => applied(wallet!) === count, 7_000_000);
    } finally {
      clearInterval(timer);
    }
    say(`pushed ${provider.stats.pushed}, counted as requests ${provider.stats.counted}`);
    say(`done: ${count} events in ${Math.round((Date.now() - began) / 1000)} s; cut off at ${provider.stats.limitCloses.map((t) => Math.round((t - began) / 1000)).join(', ')} s`);
  });
});
