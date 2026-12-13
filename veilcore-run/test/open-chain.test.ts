// openChain with the four address settings: what the wallet and the contract clients are given.
// The kit's network parts (the proving-key check, the wallet, the contract join) are stand-ins
// here; everything else is the kit's own code, endpointsFor included.
// SPDX-License-Identifier: Apache-2.0
import { afterEach, describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => ({
  seedWallet: [] as Record<string, unknown>[],
  connect: [] as Record<string, unknown>[],
  scrubbed: [] as (string | undefined)[],
  stopped: 0,
}));

vi.mock('@veilcore/contracts', async (original) => {
  const kit = await original<Record<string, unknown>>();
  return {
    ...kit,
    checkKeys: () => Promise.resolve(),
    scrubTerminal: (values: readonly (string | undefined)[]) => void calls.scrubbed.push(...values),
    seedWallet: (o: Record<string, unknown>) => {
      calls.seedWallet.push(o);
      return Promise.resolve({
        start: () => Promise.resolve(),
        synced: () => Promise.resolve({ dust: 1n }),
        stop: () => {
          calls.stopped++;
          return Promise.resolve();
        },
      });
    },
    connect: (o: Record<string, unknown>) => {
      calls.connect.push(o);
      return { connection: true };
    },
    VeilCore: { join: () => Promise.resolve({ joined: 'veilcore' }) },
    VeilCoreClaims: { join: () => Promise.resolve({ joined: 'claims' }) },
  };
});

const { openChain, settingsFrom } = await import('../src/chain.ts');

const KEY = 'Zx9-ownServerKey_4471';
const SEED = 'ab'.repeat(32);
const PASSWORD = 'Operator-Wallet-Pw-73xQ!';
const ENDPOINTS = {
  indexer: `https://midnight.example.org/${KEY}/api/v4/graphql`,
  indexerWS: `wss://midnight.example.org/${KEY}/api/v4/graphql/ws`,
  node: `https://rpc.midnight.example.org/${KEY}`,
  nodeWS: `wss://rpc.midnight.example.org/${KEY}`,
};
const fourSettings = (): NodeJS.ProcessEnv => ({
  VEILCORE_KEYS_DIR: '/nowhere',
  VEILCORE_WALLET_SEED: SEED,
  VEILCORE_WALLET_PASSWORD: PASSWORD,
  VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL: ENDPOINTS.indexer,
  VEILCORE_MIDNIGHT_MAINNET_INDEXER_WS_URL: ENDPOINTS.indexerWS,
  VEILCORE_MIDNIGHT_MAINNET_NODE_URL: ENDPOINTS.node,
  VEILCORE_MIDNIGHT_MAINNET_NODE_WS_URL: ENDPOINTS.nodeWS,
});
const fakeIo = () => {
  const printed: string[] = [];
  const asked: string[] = [];
  return {
    printed,
    asked,
    print: (s: string) => void printed.push(s),
    ask: () => Promise.reject(new Error('no question expected')),
    askHidden: (q: string) => {
      asked.push(q);
      return Promise.reject(new Error(`Unexpected question: ${q}`));
    },
  };
};

afterEach(() => {
  vi.unstubAllGlobals();
  calls.seedWallet.length = 0;
  calls.connect.length = 0;
  calls.scrubbed.length = 0;
  calls.stopped = 0;
});

describe('openChain on mainnet', () => {
  it('with the four addresses set: the wallet and the contracts get exactly those, and Blockfrost is never named', async () => {
    const fetched: string[] = [];
    vi.stubGlobal('fetch', (input: string | URL) => {
      fetched.push(String(input));
      return Promise.resolve({ ok: true });
    });
    const env = fourSettings();
    const io = fakeIo();
    const chain = await openChain(settingsFrom(env, 'mainnet'), io, env, { claims: true });
    expect(chain.vc).toEqual({ joined: 'veilcore' });
    expect(chain.claims).toEqual({ joined: 'claims' });
    // Only the proof server on this machine was asked anything by openChain itself.
    expect(fetched).toEqual(['http://127.0.0.1:6300/health']);
    // No Blockfrost id was asked for: nothing was asked at all (seed and password came from the environment).
    expect(io.asked).toEqual([]);
    const want = { ...ENDPOINTS, proofServer: 'http://127.0.0.1:6300' };
    expect(calls.seedWallet).toHaveLength(1);
    expect(calls.seedWallet[0]).toMatchObject({ network: 'mainnet', endpoints: want, seed: SEED });
    expect(calls.connect).toHaveLength(1);
    expect(calls.connect[0]).toMatchObject({ network: 'mainnet', endpoints: want });
    expect('blockfrostProjectId' in calls.connect[0]).toBe(false);
    expect(JSON.stringify([calls.seedWallet[0].endpoints, calls.connect[0].endpoints])).not.toContain('blockfrost');
    // The key in the addresses, the host names, the seed and the password go to the terminal scrubber.
    for (const secret of [KEY, 'midnight.example.org', 'rpc.midnight.example.org', SEED, PASSWORD])
      expect(calls.scrubbed, secret).toContain(secret);
    // Nothing this process starts inherits the addresses, the seed or the password.
    for (const [name, value] of Object.entries(env))
      if (name !== 'VEILCORE_KEYS_DIR') expect(value, name).toBeUndefined();
    // Nothing openChain printed names an address.
    expect(io.printed.join('\n')).not.toContain('example.org');
    expect(io.printed.join('\n')).not.toContain(KEY);
    await chain.stop();
    expect(calls.stopped).toBe(1);
  });

  it('with three of the four: stops before any wallet is built, naming the missing setting', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve({ ok: true }));
    const env = fourSettings();
    delete env.VEILCORE_MIDNIGHT_MAINNET_NODE_WS_URL;
    await expect(openChain(settingsFrom(env, 'mainnet'), fakeIo(), env, { claims: false })).rejects.toThrow(
      /but not VEILCORE_MIDNIGHT_MAINNET_NODE_WS_URL\. Set all four addresses of the provider, or none of them/,
    );
    expect(calls.seedWallet).toEqual([]);
  });

  it('with none of the four: the Blockfrost project id from the environment, as before', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve({ ok: true }));
    const env: NodeJS.ProcessEnv = {
      VEILCORE_KEYS_DIR: '/nowhere',
      VEILCORE_WALLET_SEED: SEED,
      VEILCORE_WALLET_PASSWORD: PASSWORD,
      VEILCORE_BLOCKFROST_PROJECT_ID: 'mainnetProjectId123',
    };
    const io = fakeIo();
    await openChain(settingsFrom(env, 'mainnet'), io, env, { claims: false });
    expect(io.asked).toEqual([]);
    expect(calls.seedWallet[0].endpoints).toMatchObject({
      indexer: 'https://midnight-mainnet.blockfrost.io/api/v0?project_id=mainnetProjectId123',
      nodeWS: 'wss://rpc.midnight-mainnet.blockfrost.io/?project_id=mainnetProjectId123',
    });
    expect(calls.connect[0]).toMatchObject({ blockfrostProjectId: 'mainnetProjectId123' });
    expect(calls.scrubbed).toContain('mainnetProjectId123');
  });
});
