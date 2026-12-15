// The maintenance-key alarm (authority-watch.ts), over a mocked indexer: normal, counter
// changed, key changed, and key changed then put back.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import {
  AuthorityWatch,
  authorityFindings,
  indexerAuthorityReader,
  pinsIdOf,
  type AuthorityState,
  type SavedAuthorityAlert,
} from './authority-watch.js';
import { alertReport, SYNC_GRACE_MS } from './alerts.js';
import { MAINNET_AUTHORITY_WATCH, MAINNET_CLAIMS_PINS, MAINNET_VEILCORE_PINS, type AuthorityPin } from './mainnet-pins.js';

const vk = (s: string) => new Uint8Array(Buffer.from(`verifier key ${s}`));
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

const MAIN = 'a'.repeat(64);
const CLAIMS = 'c'.repeat(64);
const WATCHED: AuthorityPin[] = [
  {
    pins: { address: MAIN, deployTx: '00', deployBlock: 1, verifierKeys: { anchor: sha(vk('anchor')), anchorBatch: sha(vk('anchorBatch')) } },
    counter: 16,
  },
  { pins: { address: CLAIMS, deployTx: '00', deployBlock: 1, verifierKeys: { proveValue: sha(vk('proveValue')) } }, counter: null },
];

/** A contract state as the indexer serves it, decoded (the parts the watch reads). */
const state = (keys: Record<string, Uint8Array>, counter: bigint): AuthorityState => ({
  operations: () => Object.keys(keys),
  operation: (n: string) => (n in keys ? { verifierKey: keys[n] } : undefined),
  maintenanceAuthority: { counter },
});

/** A mocked indexer: queryContractState answers with what `chain` holds now, as midnight-js hands it over. */
const indexer = (chain: Map<string, AuthorityState>) => {
  const asked: string[] = [];
  return {
    asked,
    queryContractState: async (address: string) => {
      asked.push(address);
      const s = chain.get(address);
      // midnight-js's SerializedContractState: fromSerialized calls deserialize with its decoders.
      return s ? { contractState: { deserialize: () => s } as never } : null;
    },
  };
};

const normalChain = () =>
  new Map<string, AuthorityState>([
    [MAIN, state({ anchor: vk('anchor'), anchorBatch: vk('anchorBatch') }, 16n)],
    [CLAIMS, state({ proveValue: vk('proveValue') }, 0n)],
  ]);

const memoryStore = (initial?: SavedAuthorityAlert) => {
  let saved = initial;
  return {
    get saved() {
      return saved;
    },
    load: () => saved,
    save: (a: SavedAuthorityAlert) => {
      saved = a;
    },
    clear: () => {
      saved = undefined;
    },
  };
};

const lines: { level: string; msg: string; extra?: Record<string, unknown> }[] = [];
const log = (level: 'info' | 'warn' | 'error', msg: string, extra?: Record<string, unknown>) => {
  lines.push({ level, msg, extra });
};

/** One ten-minute check, as main.ts runs it: the main contract from the fork check's read. */
const tick = async (watch: AuthorityWatch, chain: Map<string, AuthorityState>) => {
  const ix = indexer(chain);
  const mainRead = await ix.queryContractState(MAIN);
  await watch.check(indexerAuthorityReader(ix, MAIN, mainRead));
  return ix.asked;
};

const alertsWith = (authorityChanged: boolean) =>
  alertReport({
    authorityChanged,
    forkMismatch: false,
    anchoringFailing: false,
    syncStalled: false,
    synced: true,
    startedAt: 0,
    now: 60_000,
    syncGraceMs: SYNC_GRACE_MS,
    dustSpecks: 500n,
    dustLowSpecks: 50n,
  }).problems;

describe('the maintenance-key alarm', () => {
  it('normal: everything as on record raises nothing, and each contract is read once', async () => {
    const store = memoryStore();
    const watch = new AuthorityWatch(WATCHED, store, log, () => 1);
    const asked = await tick(watch, normalChain());
    expect(watch.raised()).toBe(false);
    expect(store.saved).toBeUndefined();
    expect(asked).toEqual([MAIN, CLAIMS]);
    expect(alertsWith(watch.raised())).toEqual([]);
  });

  it('counter changed: raised as authority-changed, in the same shape as the other alerts', async () => {
    const store = memoryStore();
    const watch = new AuthorityWatch(WATCHED, store, log, () => 1);
    const chain = normalChain();
    chain.set(MAIN, state({ anchor: vk('anchor'), anchorBatch: vk('anchorBatch') }, 17n));
    await tick(watch, chain);
    expect(watch.raised()).toBe(true);
    expect(store.saved?.findings).toEqual([{ contract: 'aaaaaaaa…', what: 'counter', onRecord: 16, onChain: '17' }]);
    expect(alertsWith(watch.raised())).toEqual(['authority-changed']);
    // first in the list, before every other code
    expect(alertReport({ authorityChanged: true, forkMismatch: true, anchoringFailing: true, syncStalled: false, synced: true, startedAt: 0, now: 0, syncGraceMs: 1, dustSpecks: 0n, dustLowSpecks: 1n }).problems).toEqual([
      'authority-changed',
      'fork-mismatch',
      'anchoring-failing',
      'fuel-low',
    ]);
  });

  it('a counter lower than on record is a difference too', async () => {
    const watch = new AuthorityWatch(WATCHED, memoryStore(), log, () => 1);
    const chain = normalChain();
    chain.set(MAIN, state({ anchor: vk('anchor'), anchorBatch: vk('anchorBatch') }, 15n));
    await tick(watch, chain);
    expect(watch.raised()).toBe(true);
  });

  it('key changed: raised, naming the circuit (a retired contract is checked by keys)', async () => {
    const store = memoryStore();
    const watch = new AuthorityWatch(WATCHED, store, log, () => 1);
    const chain = normalChain();
    chain.set(CLAIMS, state({ proveValue: vk('someone else') }, 0n));
    await tick(watch, chain);
    expect(watch.raised()).toBe(true);
    expect(store.saved?.findings).toEqual([{ contract: 'cccccccc…', what: 'key-changed', circuit: 'proveValue' }]);
  });

  it('a circuit removed or added is a difference', () => {
    expect(authorityFindings(WATCHED[0], state({ anchor: vk('anchor') }, 16n))).toEqual([
      { contract: 'aaaaaaaa…', what: 'key-missing', circuit: 'anchorBatch' },
    ]);
    expect(authorityFindings(WATCHED[0], state({ anchor: vk('anchor'), anchorBatch: vk('anchorBatch'), drain: vk('x') }, 16n))).toEqual([
      { contract: 'aaaaaaaa…', what: 'circuit-added', circuit: 'drain' },
    ]);
  });

  it('key changed and restored: the alert stays (counter raised twice), and after a restart too', async () => {
    const store = memoryStore();
    const watch = new AuthorityWatch(WATCHED, store, log, () => 1);
    const chain = normalChain();
    // the swap: one maintenance update
    chain.set(MAIN, state({ anchor: vk('evil'), anchorBatch: vk('anchorBatch') }, 17n));
    await tick(watch, chain);
    expect(watch.raised()).toBe(true);
    // the swap back: a second update. Every key matches again.
    chain.set(MAIN, state({ anchor: vk('anchor'), anchorBatch: vk('anchorBatch') }, 18n));
    await tick(watch, chain);
    expect(watch.raised()).toBe(true);
    expect(store.saved?.findings.map((f) => f.what)).toEqual(['counter', 'key-changed', 'counter']);
    // Even if the counter could match again (it can't go down; this is the latch on its own),
    // the alert is not cleared by a matching read.
    await tick(watch, normalChain());
    expect(watch.raised()).toBe(true);
    // A restart with the same pins keeps it.
    const restarted = new AuthorityWatch(WATCHED, store, log, () => 2);
    expect(restarted.raised()).toBe(true);
    expect(alertsWith(restarted.raised())).toEqual(['authority-changed']);
  });

  it('cleared only by a build whose pins are the chain’s values (the operator accepting the update)', async () => {
    const store = memoryStore();
    const watch = new AuthorityWatch(WATCHED, store, log, () => 1);
    const chain = normalChain();
    chain.set(MAIN, state({ anchor: vk('anchor'), anchorBatch: vk('anchorBatch') }, 18n));
    await tick(watch, chain);
    expect(store.saved?.pinsId).toBe(pinsIdOf(WATCHED));
    const accepted: AuthorityPin[] = [{ ...WATCHED[0], counter: 18 }, WATCHED[1]];
    const next = new AuthorityWatch(accepted, store, log, () => 2);
    expect(next.raised()).toBe(false);
    expect(store.saved).toBeUndefined();
    await tick(next, chain);
    expect(next.raised()).toBe(false);
    // and a build with new pins that still differ from the chain raises it again
    const wrong = new AuthorityWatch([{ ...WATCHED[0], counter: 17 }, WATCHED[1]], store, log, () => 3);
    await tick(wrong, chain);
    expect(wrong.raised()).toBe(true);
  });

  it('a saved alert that cannot be read keeps the alarm up', () => {
    const watch = new AuthorityWatch(
      WATCHED,
      { load: () => { throw new Error('corrupt'); }, save: () => undefined, clear: () => undefined },
      log,
      () => 1,
    );
    expect(watch.raised()).toBe(true);
  });

  it('a failed or empty read raises nothing (the fork check logs the failure), and the rest is still checked', async () => {
    const watch = new AuthorityWatch(WATCHED, memoryStore(), log, () => 1);
    await watch.check(async (address) => {
      if (address === MAIN) throw new Error('indexer down');
      return null;
    });
    expect(watch.raised()).toBe(false);
    const chain = normalChain();
    chain.set(CLAIMS, state({ proveValue: vk('other') }, 0n));
    await watch.check(async (address) => {
      if (address === MAIN) throw new Error('indexer down');
      return chain.get(address) ?? null;
    });
    expect(watch.raised()).toBe(true);
  });

  it('logs no secrets: only short addresses, circuit names, counters', async () => {
    lines.length = 0;
    const watch = new AuthorityWatch(WATCHED, memoryStore(), log, () => 1);
    const chain = normalChain();
    chain.set(MAIN, state({ anchor: vk('evil'), anchorBatch: vk('anchorBatch') }, 17n));
    await tick(watch, chain);
    await tick(watch, chain);
    const errors = lines.filter((l) => l.level === 'error');
    expect(errors).toHaveLength(1); // a standing alert is logged once, not every ten minutes
    const text = JSON.stringify(lines);
    expect(text).not.toContain(MAIN);
    expect(text).not.toMatch(/[0-9a-f]{64}/);
  });

  it('off the mainnet pins, nothing is watched and nothing is read', async () => {
    const watch = new AuthorityWatch([], memoryStore(), log, () => 1);
    await watch.check(async () => {
      throw new Error('must not read');
    });
    expect(watch.raised()).toBe(false);
  });

  it('mainnet watches v1’s two contracts, with the counter on record for the main one', () => {
    expect(MAINNET_AUTHORITY_WATCH.map((w) => w.pins)).toEqual([MAINNET_VEILCORE_PINS, MAINNET_CLAIMS_PINS]);
    expect(MAINNET_AUTHORITY_WATCH[0].counter).toBe(16);
  });
});
