// The wallet's saved place: one file for each indexer, kept through an outage, and the old
// provider's never touched by the new one, so going back is real. With the real wallet and real
// Ledger 9 events (test-provider.ts).
// SPDX-License-Identifier: Apache-2.0

import { copyFileSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { indexerName, isBuiltInIndexer } from './config.js';
import { dustEvents, madeUpKey, startProvider, type LedgerEvent, type Provider, type ProviderConfig } from './test-provider.js';
import { askIndexer, FacadeWallet, indexerId, type Blames } from './wallet.js';

const SEED = '07'.repeat(32);
let dust: LedgerEvent[];
beforeAll(() => {
  dust = dustEvents(150, 3);
}, 60_000);
const open: { close(): Promise<void> }[] = [];
let wallet: FacadeWallet | undefined;
let dir = '';
afterEach(async () => {
  await wallet?.stop().catch(() => undefined);
  wallet = undefined;
  for (const p of open.splice(0)) await p.close();
  rmSync(dir, { recursive: true, force: true });
});
const provider = async (over: Partial<ProviderConfig> = {}): Promise<Provider> => {
  const p = await startProvider({ indexerKey: madeUpKey('graphql', 'progress'), nodeKey: madeUpKey('rpc', 'progress'), perMinute: 1_000_000, maxSockets: 50, dust, ...over });
  open.push(p);
  return p;
};
const start = async (p: Provider, over: { builtIn?: boolean; carryProgress?: boolean } = {}): Promise<FacadeWallet> => {
  // 127.0.0.1 is one of the indexers that keep the first file name, as Blockfrost's is.
  const local = (u: string) => (over.builtIn ? `${u.replace(/\/\/[^/:]+/, '//127.0.0.1')}?project_id=${madeUpKey('graphql', 'progress')}` : u);
  wallet = await FacadeWallet.build(SEED, {
    network: 'undeployed',
    indexer: local(p.indexer),
    indexerWS: local(p.indexerWS),
    nodeWS: p.nodeWS,
    proofServer: 'http://127.0.0.1:9',
    stateDir: dir,
    chainEra: 'v9',
    ...(over.carryProgress ? { carryProgress: true } : {}),
  });
  await wallet.start();
  return wallet;
};
const applied = (): number => Number(wallet?.syncProgress()?.dust.applied ?? 0);
const until = async (what: () => boolean, ms = 30_000): Promise<void> => {
  const end = Date.now() + ms;
  while (!what()) {
    if (Date.now() > end) throw new Error(`not in time (${applied()})`);
    await new Promise((r) => setTimeout(r, 50));
  }
};
const syncTo = async (p: Provider, id: number, over = {}): Promise<void> => {
  await start(p, over);
  await until(() => applied() === id);
  await wallet!.stop();
  wallet = undefined;
};
const FIRST = /^wallet-undeployed-[0-9a-f]{16}\.bin$/;
const OWN = /^wallet-undeployed-[0-9a-f]{16}-[0-9a-f]{12}\.bin$/;
const files = (r: RegExp) => readdirSync(dir).filter((f) => r.test(f));

describe('which indexer a saved place belongs to', () => {
  it('is its host without the key: a new key is the same one, another provider is not', () => {
    const at = (key: string, rest: string) => `wss://${key}.${rest}/x`;
    const d = 'midnight-mainnet.midnight-graphql-m1.dmtr.host';
    expect(indexerName(at(madeUpKey('graphql', 'one'), d))).toBe(d);
    expect(indexerId(at(madeUpKey('graphql', 'one'), d))).toBe(indexerId(at(madeUpKey('graphql', 'two'), d)));
    expect(indexerId('https://alpha.example.org/x')).not.toBe(indexerId('https://beta.example.org/x'));
    expect(['https://midnight-mainnet.blockfrost.io/api/v0?project_id=x', 'https://indexer.preview.midnight.network/x', 'http://127.0.0.1:8088/x'].every(isBuiltInIndexer)).toBe(true);
    expect(isBuiltInIndexer(at('k', d)) || isBuiltInIndexer('https://blockfrost.io.example.org/')).toBe(false);
  });
});

describe('one file for each indexer', { timeout: 120_000 }, () => {
  it('a move and back: the new provider starts from the start, the old one carries on where it was', async () => {
    dir = mkdtempSync(join(tmpdir(), 'veilcore-progress-'));
    await syncTo(await provider({ dust: dust.slice(0, 100) }), dust[99].id, { builtIn: true });
    const [first] = files(FIRST);
    const before = readFileSync(join(dir, first));
    // Another provider that numbers differently: nothing of the old place is used, or touched.
    const other = await provider({ dust: dust.map((e) => ({ ...e, id: e.id + 1 })) });
    await syncTo(other, dust[149].id + 1);
    expect(other.stats.dustFrom[0]).toBeNull();
    expect(files(OWN)).toHaveLength(1);
    expect(readFileSync(join(dir, first)).equals(before)).toBe(true);
    // Back again, by the settings or by a rollback to a build that only knows the first name.
    const old = await provider();
    await syncTo(old, dust[149].id, { builtIn: true });
    expect(old.stats.dustFrom[0]).toBe(dust[99].id - 1);
  });

  it('SPONSOR_CARRY_PROGRESS: the new provider starts from a copy of the old place', async () => {
    dir = mkdtempSync(join(tmpdir(), 'veilcore-progress-'));
    await syncTo(await provider({ dust: dust.slice(0, 100) }), dust[99].id, { builtIn: true });
    const p = await provider();
    await syncTo(p, dust[149].id, { carryProgress: true });
    expect(p.stats.dustFrom[0]).toBe(dust[99].id - 1);
    expect(files(FIRST)).toHaveLength(1);
  });

  it('progress with no note of its indexer (saved before there was one) is used, and never dropped for that', async () => {
    dir = mkdtempSync(join(tmpdir(), 'veilcore-progress-'));
    const fixed = join(import.meta.dirname, 'progress-before.fixture.bin');
    // As the build of 31 December 2026 (main at 800ad1bd) wrote it, on a provider of its own.
    copyFileSync(fixed, join(dir, 'wallet-undeployed-c3278000a03721c8.bin'));
    for (const builtIn of [true, false]) {
      const p = await provider();
      await syncTo(p, dust[149].id, { builtIn });
      if (builtIn) expect(p.stats.dustFrom[0]).toBe(297);
      else expect(p.stats.dustFrom[0]).toBeNull(); // noted by now, as the other one's
    }
    rmSync(dir, { recursive: true, force: true });
    dir = mkdtempSync(join(tmpdir(), 'veilcore-progress-'));
    copyFileSync(fixed, join(dir, 'wallet-undeployed-c3278000a03721c8.bin'));
    const own = await provider();
    await syncTo(own, dust[149].id);
    expect(own.stats.dustFrom[0]).toBe(297);
  });

  it('set aside at the start (made before the Ledger 9 fork): the new sync is saved in that same run', async () => {
    dir = mkdtempSync(join(tmpdir(), 'veilcore-progress-'));
    const p = await provider();
    const on = async (chainEra: 'v8' | 'v9') => {
      wallet = await FacadeWallet.build(SEED, { network: 'undeployed', indexer: p.indexer, indexerWS: p.indexerWS, nodeWS: p.nodeWS, proofServer: 'http://127.0.0.1:9', stateDir: dir, chainEra });
      await wallet.start();
    };
    await on('v8');
    await wallet!.saveProgress();
    await wallet!.stop();
    await on('v9');
    expect(files(OWN)).toHaveLength(0);
    expect(readdirSync(dir).filter((f) => f.includes('.stalled-'))).toHaveLength(1);
    await until(() => applied() === dust[149].id);
    await wallet!.saveProgress();
    expect(files(OWN)).toHaveLength(1);
  });

  it('moved aside by hand while the sponsor runs: its last save does not bring it back, and the next start is from the start', async () => {
    dir = mkdtempSync(join(tmpdir(), 'veilcore-progress-'));
    const p = await provider();
    const w = await start(p);
    await until(() => applied() === dust[149].id);
    await w.saveProgress();
    const [name] = files(OWN);
    renameSync(join(dir, name), join(dir, `${name}.stalled-by-hand`));
    await w.saveProgress();
    await w.stop();
    wallet = undefined;
    expect(files(OWN)).toHaveLength(0);
    const before = p.stats.dustFrom.length;
    await syncTo(p, dust[149].id, { carryProgress: true });
    expect(p.stats.dustFrom[before]).toBeNull();
    expect(files(OWN)).toHaveLength(1);
  });
});

/** As if this many minutes had passed, checked once a minute. */
const minutesLater = async (w: FacadeWallet, minutes: number): Promise<number | undefined> => {
  const real = Date.now;
  let code: number | undefined;
  const inside = (w as unknown as { stall: { now: () => number } }).stall;
  let plus = 0;
  inside.now = () => real() + plus;
  try {
    for (let m = 1; m <= minutes && code === undefined; m++) {
      plus = m * 60_000;
      Date.now = () => real() + plus;
      w.checkStall((c) => (code = c));
      await new Promise((r) => setTimeout(r, m >= 30 && (m - 30) % 5 === 0 ? 700 : 1));
    }
  } finally {
    Date.now = real;
  }
  return code;
};

describe('is the saved place to blame? (asked of the indexer when a sync stands still)', { timeout: 60_000 }, () => {
  const ask = (p: Provider, list: 'dustLedgerEvents' | 'unshieldedTransactions', applied: number) => askIndexer(p.indexer, p.indexerWS, 'mn_addr_undeployed1test', 500)(list, BigInt(applied));
  const last = () => dust[149].id;
  const behind = { blockAgeMs: 3_600_000 };

  it('events beyond it: yes, also when the provider’s limit is reached right after', async () => {
    expect(await ask(await provider(), 'dustLedgerEvents', dust[99].id)).toBe(true);
    // connection_init, subscribe, the event at the place and the one after it: four, and the limit is there.
    const p = await provider({ perMinute: 3 });
    expect(await ask(p, 'dustLedgerEvents', dust[99].id)).toBe(true);
  });

  it('a limit reached before it can tell: no answer, and what was found before still counts', async () => {
    expect(await ask(await provider({ perMinute: 1 }), 'dustLedgerEvents', dust[99].id)).toBeUndefined();
    expect(await ask(await provider({ perMinute: 1 }), 'unshieldedTransactions', 50)).toBeUndefined();
  });

  it('a place past the end of the list: yes, if the indexer follows the chain; no, if it has only fallen behind', async () => {
    expect(await ask(await provider(), 'dustLedgerEvents', last() + 500)).toBe(true);
    expect(await ask(await provider(behind), 'dustLedgerEvents', last() + 500)).toBe(false);
  });

  it('a place at the end: no', async () => {
    expect(await ask(await provider(), 'dustLedgerEvents', last())).toBe(false);
  });

  it('the unshielded part is asked about too', async () => {
    expect(await ask(await provider({ highestTransactionId: 50 }), 'unshieldedTransactions', 80)).toBe(true);
    expect(await ask(await provider({ highestTransactionId: 50, ...behind }), 'unshieldedTransactions', 80)).toBe(false);
    expect(await ask(await provider({ highestTransactionId: 50 }), 'unshieldedTransactions', 50)).toBe(false);
  });

  it('unshielded: the indexer says its highest number first, and the transactions after it are waited for', async () => {
    // The order and the numbers mainnet's indexer answered with on 1 January 2027.
    const live = { highestTransactionId: 3922726, transactionIds: [3921971, 3922386, 3922726] };
    expect(await ask(await provider(live), 'unshieldedTransactions', 3921971)).toBe(true);
    expect(await ask(await provider(live), 'unshieldedTransactions', 3922726)).toBe(false);
    // It knows of a later one and does not send it: the provider, not the saved place.
    expect(await ask(await provider({ highestTransactionId: 3922726 }), 'unshieldedTransactions', 3921971)).toBe(false);
  });
});

describe('a sync that stands still', { timeout: 120_000 }, () => {
  const half = async () => {
    dir = mkdtempSync(join(tmpdir(), 'veilcore-progress-'));
    await syncTo(await provider({ dust: dust.slice(0, 100) }), dust[99].id);
  };

  it('behind, resumed, and the provider cut off for hours: good progress is kept, and it is reported', async () => {
    await half();
    // The port is the same provider's: its file is found again (the host is, the port is not).
    const [name] = files(OWN);
    const p = await provider({ perMinute: 25, windowMs: 3_600_000 });
    copyFileSync(join(dir, name), join(dir, name.replace(/-[0-9a-f]{12}\.bin$/, `-${indexerId(p.indexer)}.bin`)));
    const w = await start(p);
    await until(() => p.stats.limitCloses.length > 0);
    await new Promise((r) => setTimeout(r, 1_000));
    expect(applied()).toBeGreaterThanOrEqual(dust[99].id);
    expect(applied()).toBeLessThan(dust[149].id);
    expect(await minutesLater(w, 120)).toBeUndefined();
    expect(readdirSync(dir).some((f) => f.includes('.stalled-'))).toBe(false);
  });

  it('events keep coming and none can be applied: the progress is set aside, once, and never the old provider’s', async () => {
    dir = mkdtempSync(join(tmpdir(), 'veilcore-progress-'));
    await syncTo(await provider({ dust: dust.slice(0, 100) }), dust[99].id, { builtIn: true });
    // Carried to a provider that numbers one higher: every event is one it can't use.
    const p = await provider({ dust: dust.map((e) => ({ ...e, id: e.id + 1 })) });
    const w = await start(p, { carryProgress: true });
    await new Promise((r) => setTimeout(r, 1_500));
    await w.saveProgress();
    expect(applied()).toBe(dust[99].id);
    expect(await minutesLater(w, 60)).toBe(1);
    expect(readdirSync(dir).filter((f) => f.includes('.stalled-'))).toHaveLength(1);
    expect(files(FIRST)).toHaveLength(1);
    expect(files(OWN)).toHaveLength(0);
    wallet = undefined;
    await w.facade.stop();
    // The restart syncs from the start, and does not carry the same progress over again.
    const again = await provider({ dust: dust.map((e) => ({ ...e, id: e.id + 1 })) });
    for (const f of readdirSync(dir).filter((x) => x.includes('.stalled-'))) copyFileSync(join(dir, f), join(dir, f.replace(/-[0-9a-f]{12}\.bin/, `-${indexerId(again.indexer)}.bin`)));
    await syncTo(again, dust[149].id + 1, { carryProgress: true });
    expect(again.stats.dustFrom[0]).toBeNull();
  });

  it('a place past the end of the provider’s list: the progress is set aside too', async () => {
    dir = mkdtempSync(join(tmpdir(), 'veilcore-progress-'));
    await syncTo(await provider(), dust[149].id, { builtIn: true });
    const p = await provider({ dust: dust.slice(0, 100) });
    const w = await start(p, { carryProgress: true });
    // The indexer stays silent there; the real question waits 20 seconds for it.
    (w as unknown as { blames: Blames }).blames = askIndexer(p.indexer, p.indexerWS, 'mn_addr_undeployed1test', 300);
    await new Promise((r) => setTimeout(r, 1_500));
    await w.saveProgress();
    expect(await minutesLater(w, 60)).toBe(1);
    expect(readdirSync(dir).filter((f) => f.includes('.stalled-'))).toHaveLength(1);
    expect(files(FIRST)).toHaveLength(1);
    wallet = undefined;
    await w.facade.stop();
  });
});
