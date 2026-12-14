// Reaching Midnight mainnet and preprod without Blockfrost: the four address settings
// (src/endpoints.ts), with the Blockfrost project id still working when they are not set.
// No network: the kit's own endpointsFor says what a wallet would be given.
// SPDX-License-Identifier: Apache-2.0
import { createHash } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { endpointsFor } from '@veilcore/contracts';
import { describe, expect, it } from 'vitest';
import { AuditLog } from '../src/audit.ts';
import { chainSource, endpointVars, hideAddressParts, ownEndpoints, ownIndexer, readSource } from '../src/endpoints.ts';
import { main } from '../src/cli.ts';
import { partnerDir } from '../src/files.ts';
import { PartnerVault } from '../src/vault.ts';
import { PW, tempRoot } from './helpers.ts';

const KEY = 'Zx9-ownServerKey_4471';
const four = (net: 'MAINNET' | 'PREPROD', host = 'midnight.example.org'): NodeJS.ProcessEnv => ({
  [`VEILCORE_MIDNIGHT_${net}_INDEXER_URL`]: `https://${host}/${KEY}/api/v4/graphql`,
  [`VEILCORE_MIDNIGHT_${net}_INDEXER_WS_URL`]: `wss://${host}/${KEY}/api/v4/graphql/ws`,
  [`VEILCORE_MIDNIGHT_${net}_NODE_URL`]: `https://rpc.${host}/${KEY}`,
  [`VEILCORE_MIDNIGHT_${net}_NODE_WS_URL`]: `wss://rpc.${host}/${KEY}`,
});

/** An io that records what was printed and asked, and answers hidden questions from a list. */
const fakeIo = (answers: string[] = []) => {
  const printed: string[] = [];
  const asked: string[] = [];
  return {
    printed,
    asked,
    print: (s: string) => void printed.push(s),
    askHidden: (q: string) => {
      asked.push(q);
      const a = answers.shift();
      return a === undefined ? Promise.reject(new Error(`Unexpected question: ${q}`)) : Promise.resolve(a);
    },
  };
};

describe('the four address settings', () => {
  it('are named like the other command-line tools’ (scripts/v2/midnight-endpoints.mjs)', async () => {
    const shared = (await import('../../scripts/v2/midnight-endpoints.mjs')) as {
      endpointVars: (n: string) => Record<string, string>;
    };
    for (const n of ['mainnet', 'preprod'] as const) expect(endpointVars(n)).toEqual(shared.endpointVars(n));
  });

  it('all four set: a wallet is given exactly those, and no Blockfrost id is asked for', async () => {
    const env: NodeJS.ProcessEnv = { ...four('MAINNET'), VEILCORE_BLOCKFROST_PROJECT_ID: 'mainnetProjectId123' };
    const io = fakeIo();
    const source = await chainSource('mainnet', env, io);
    expect(source.kind).toBe('settings');
    expect(io.asked).toEqual([]);
    if (source.kind !== 'settings') throw new Error('unreachable');
    const endpoints = endpointsFor('mainnet', { proofServer: 'http://127.0.0.1:6300', ...source.endpoints }, {});
    expect(endpoints).toEqual({
      indexer: `https://midnight.example.org/${KEY}/api/v4/graphql`,
      indexerWS: `wss://midnight.example.org/${KEY}/api/v4/graphql/ws`,
      node: `https://rpc.midnight.example.org/${KEY}`,
      nodeWS: `wss://rpc.midnight.example.org/${KEY}`,
      proofServer: 'http://127.0.0.1:6300',
    });
    expect(JSON.stringify(endpoints)).not.toContain('blockfrost');
    // The key in the addresses is handed back to be kept out of the terminal.
    expect(source.secrets).toContain(KEY);
    // Nothing this process starts inherits the addresses.
    for (const name of Object.values(endpointVars('mainnet'))) expect(env[name]).toBeUndefined();
    // Nothing printed names an address or the key.
    expect(io.printed.join('\n')).not.toContain(KEY);
    expect(io.printed.join('\n')).not.toContain('example.org');
  });

  it('none set: Blockfrost as before, from the environment or a hidden question', async () => {
    const env: NodeJS.ProcessEnv = { VEILCORE_BLOCKFROST_PREPROD_PROJECT_ID: ' preprodProjectId123\n' };
    const io = fakeIo();
    const fromEnv = await chainSource('preprod', env, io);
    expect(fromEnv).toEqual({
      kind: 'blockfrost',
      blockfrostProjectId: 'preprodProjectId123',
      secrets: ['preprodProjectId123'],
    });
    expect(io.asked).toEqual([]);
    expect(env.VEILCORE_BLOCKFROST_PREPROD_PROJECT_ID).toBeUndefined();
    expect(
      endpointsFor(
        'preprod',
        {},
        { blockfrostProjectId: fromEnv.kind === 'blockfrost' ? fromEnv.blockfrostProjectId : '' },
      ).indexer,
    ).toBe('https://midnight-preprod.blockfrost.io/api/v0?project_id=preprodProjectId123');

    const io2 = fakeIo(['mainnetProjectId123']);
    const typed = await chainSource('mainnet', {}, io2);
    expect(typed).toMatchObject({ kind: 'blockfrost', blockfrostProjectId: 'mainnetProjectId123' });
    expect(io2.asked).toEqual(['Blockfrost Mainnet project id (nothing shows): ']);
    // Before it asks, it says the other way in, by the settings' names.
    expect(io2.printed.join('\n')).toMatch(/VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL/);
    expect(io2.printed.join('\n')).toMatch(/no new accounts since 1 December 2026/);
  });

  it('one, two or three set is refused, naming the settings and never an address', () => {
    const all = four('MAINNET');
    const names = Object.keys(all);
    for (let n = 1; n < names.length; n++) {
      const env = Object.fromEntries(names.slice(0, n).map((k) => [k, all[k]]));
      let message = '';
      try {
        ownEndpoints('mainnet', env);
      } catch (e) {
        message = (e as Error).message;
      }
      expect(message).toMatch(/Set all four addresses of the provider, or none of them/);
      for (const missing of names.slice(n)) expect(message).toContain(missing);
      expect(message).not.toContain(KEY);
      expect(message).not.toContain('example.org');
    }
    // An empty setting counts as not set.
    expect(ownEndpoints('mainnet', { ...Object.fromEntries(names.map((k) => [k, '  '])) })).toBeUndefined();
  });

  it('plain http, plain ws and anything that is not an address are refused', () => {
    const bad: [string, string][] = [
      ['VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL', 'http://midnight.example.org/api/v4/graphql'],
      ['VEILCORE_MIDNIGHT_MAINNET_INDEXER_WS_URL', 'ws://midnight.example.org/api/v4/graphql/ws'],
      ['VEILCORE_MIDNIGHT_MAINNET_NODE_URL', 'wss://rpc.midnight.example.org'],
      ['VEILCORE_MIDNIGHT_MAINNET_NODE_WS_URL', 'not an address'],
    ];
    for (const [name, value] of bad) {
      expect(() => ownEndpoints('mainnet', { ...four('MAINNET'), [name]: value })).toThrow(
        new RegExp(`^${name} must start with (https|wss)://\\. Nothing was read\\.$`),
      );
    }
  });

  it('an address that names another network is refused', () => {
    expect(() => ownEndpoints('mainnet', four('MAINNET', 'preprod.example.org'))).toThrow(
      /names preprod in its host or path, but the network is mainnet/,
    );
    expect(() =>
      ownEndpoints('mainnet', {
        ...four('MAINNET'),
        VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL: 'https://midnight.example.org/testnet/graphql',
      }),
    ).toThrow(/names testnet in its host or path/);
    expect(() => ownEndpoints('preprod', four('PREPROD', 'mainnet.example.org'))).toThrow(
      /names mainnet in its host or path, but the network is preprod/,
    );
    // Preprod's settings are never read for mainnet, and the other way round.
    expect(ownEndpoints('mainnet', four('PREPROD'))).toBeUndefined();
    expect(ownEndpoints('preprod', four('PREPROD', 'preprod.example.org'))?.endpoints.node).toBe(
      `https://rpc.preprod.example.org/${KEY}`,
    );
  });

  it('a key as name=value goes into every address; a header key is refused', () => {
    const env = {
      VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL: 'https://midnight.example.org/api/v4/graphql',
      VEILCORE_MIDNIGHT_MAINNET_INDEXER_WS_URL: 'wss://midnight.example.org/api/v4/graphql/ws',
      VEILCORE_MIDNIGHT_MAINNET_NODE_URL: 'https://rpc.midnight.example.org',
      VEILCORE_MIDNIGHT_MAINNET_NODE_WS_URL: 'wss://rpc.midnight.example.org',
      VEILCORE_MIDNIGHT_MAINNET_AUTH_QUERY: 'api_key=Ab+cD/eF==gh12',
    };
    const own = ownEndpoints('mainnet', env);
    for (const url of Object.values(own?.endpoints ?? {}))
      expect(new URL(url).searchParams.get('api_key')).toBe('Ab+cD/eF==gh12');
    expect(own?.secrets).toContain('Ab+cD/eF==gh12');
    expect(own?.secrets).toContain('Ab%2BcD%2FeF%3D%3Dgh12');
    expect(() => ownEndpoints('mainnet', { ...env, VEILCORE_MIDNIGHT_MAINNET_AUTH_QUERY: 'no equals sign' })).toThrow(
      /^VEILCORE_MIDNIGHT_MAINNET_AUTH_QUERY must be name=value/,
    );
    let message = '';
    try {
      ownEndpoints('mainnet', { ...env, VEILCORE_MIDNIGHT_MAINNET_AUTH_HEADER: 'x-api-key: headerKey12345' });
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toMatch(/cannot send a header/);
    expect(message).not.toContain('headerKey12345');
  });

  it('a key set with no addresses is said to be unused, and Blockfrost is used', async () => {
    const io = fakeIo();
    const source = await chainSource(
      'mainnet',
      {
        VEILCORE_MIDNIGHT_MAINNET_AUTH_QUERY: 'api_key=unusedKey12345',
        VEILCORE_BLOCKFROST_PROJECT_ID: 'mainnetProjectId123',
      },
      io,
    );
    expect(source.kind).toBe('blockfrost');
    expect(io.printed.join('\n')).toMatch(/Warning: a key is set .* the key is not used: this run uses Blockfrost\./);
    expect(io.printed.join('\n')).not.toContain('unusedKey12345');
  });
});

describe('what veilcore-run prints never carries a part of an address that can be a key', () => {
  const env = {
    VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL:
      'https://us:pw@hostkey77.indexer.example.org/lowercasekey/api/v4/graphql?k=ab&long=QueryKey99887766#frag=zz9',
    VEILCORE_MIDNIGHT_MAINNET_INDEXER_WS_URL: 'wss://hostkey77.indexer.example.org/lowercasekey/api/v4/graphql/ws?k=ab',
    VEILCORE_MIDNIGHT_MAINNET_NODE_URL: 'https://rpc.example.org:8443/lowercasekey',
    VEILCORE_MIDNIGHT_MAINNET_NODE_WS_URL: 'wss://rpc.example.org:8443/lowercasekey',
  };

  it('host names, a fragment, query values and a password of any length, and an all-lowercase path key', () => {
    const own = ownEndpoints('mainnet', env);
    const secrets = own?.secrets ?? [];
    for (const part of [
      'hostkey77.indexer.example.org',
      'rpc.example.org',
      'rpc.example.org:8443',
      'lowercasekey',
      'ab',
      'QueryKey99887766',
      'zz9',
      'us',
      'pw',
    ])
      expect(secrets, part).toContain(part);
    const echoed =
      `The indexer at ${own?.endpoints.indexer} answered 403 (asked /lowercasekey/api/v4/graphql?k=ab&long=QueryKey99887766). ` +
      `Host hostkey77.indexer.example.org refused us:pw; fragment frag=zz9; node ${own?.endpoints.nodeWS}.`;
    const shown = hideAddressParts(echoed, secrets);
    for (const part of ['hostkey77', 'example.org', 'lowercasekey', 'QueryKey99887766', 'zz9', 'us:pw', 'k=ab', ':pw@'])
      expect(shown, part).not.toContain(part);
    expect(shown).toMatch(/answered 403/);
    // A short value is hidden only where it stands by itself: ordinary words keep their letters.
    expect(hideAddressParts('It was unable to use us for a business about pw.', secrets)).toBe(
      'It was unable to use [redacted] for a business about [redacted].',
    );
  });

  it('a stopped command prints none of them, even when the failure it reports carries the whole address', async () => {
    const { root, done } = await tempRoot();
    const lines: string[] = [];
    const io = {
      print: (s: string) => void lines.push(s),
      ask: () => Promise.reject(new Error('no question expected')),
      askHidden: () => Promise.resolve(PW),
    };
    const realFetch = globalThis.fetch;
    let asked = 0;
    globalThis.fetch = (input: RequestInfo | URL) => {
      asked++;
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      return Promise.reject(
        new Error(`connect ECONNREFUSED ${url} (host ${new URL(url).host}, key lowercasekey, k=ab)`),
      );
    };
    let code = 0;
    try {
      const vault = await PartnerVault.create({
        root,
        id: 'lab-b',
        displayName: 'lab-b (test)',
        network: 'preprod',
        password: PW,
        defaultRecovery: 'custody',
      });
      await vault.close();
      // list --chain reads the contract's state from the indexer in the settings.
      code = await main(['list', '--partner', 'lab-b', '--chain'], io, {
        env: {
          VEILCORE_RUN_DIR: root,
          VEILCORE_NETWORK: 'preprod',
          VEILCORE_MIDNIGHT_PREPROD_INDEXER_URL:
            'https://us:pw@hostkey77.indexer.example.org/lowercasekey/api/v4/graphql?k=ab&long=QueryKey99887766#frag=zz9',
        },
      });
    } finally {
      globalThis.fetch = realFetch;
      await done();
    }
    expect(asked).toBeGreaterThan(0);
    expect(code).not.toBe(0);
    const shown = lines.join('\n');
    expect(shown).toMatch(/STOPPED/);
    for (const part of ['hostkey77', 'example.org', 'lowercasekey', 'QueryKey99887766', 'zz9', 'us:pw', 'k=ab'])
      expect(shown, part).not.toContain(part);
  });
});

describe('commands that only read', () => {
  it('need the indexer address alone, and prefer it to a Blockfrost id', () => {
    const env = {
      VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL: `https://midnight.example.org/${KEY}/api/v4/graphql`,
      VEILCORE_BLOCKFROST_PROJECT_ID: 'mainnetProjectId123',
    };
    expect(ownIndexer('mainnet', env)?.indexer).toBe(`https://midnight.example.org/${KEY}/api/v4/graphql`);
    const r = readSource('mainnet', env);
    expect(r.options).toEqual({ indexer: `https://midnight.example.org/${KEY}/api/v4/graphql` });
    expect(r.secrets).toContain(KEY);
    // Reading changes nothing: a wallet started afterwards still finds the settings.
    expect(env.VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL).toBeDefined();
    expect(readSource('mainnet', { VEILCORE_BLOCKFROST_PROJECT_ID: 'mainnetProjectId123' }).options).toEqual({
      blockfrostProjectId: 'mainnetProjectId123',
    });
    expect(readSource('preprod', {})).toEqual({ options: {}, secrets: [] });
  });

  it('audit --verify asks the indexer in the settings, and prints neither its key nor a Blockfrost address', async () => {
    const { root, done } = await tempRoot();
    const seen: string[] = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (input: RequestInfo | URL) => {
      seen.push(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
      return Promise.reject(new Error(`no network in this test: ${KEY}`));
    };
    const lines: string[] = [];
    const io = {
      print: (s: string) => void lines.push(s),
      ask: () => Promise.reject(new Error('no question expected')),
      askHidden: () => Promise.reject(new Error('no question expected')),
    };
    try {
      // A log with one line and an anchor of it: the anchor's transaction is what gets looked up.
      const dir = partnerDir(root, 'lab-a');
      await mkdir(dir, { recursive: true });
      const log = new AuditLog(dir, 'lab-a', 'preprod', () => new Set());
      await log.write({ op: 'anchor', ok: true, label: 'A1' });
      const first = (await readFile(log.file, 'utf8')).split('\n')[0];
      await log.write({
        op: 'audit-anchor',
        ok: true,
        txId: 'ab'.repeat(32),
        anchoredSeq: 1,
        anchoredHead: createHash('sha256').update(first, 'utf8').digest('hex'),
      });
      const env = {
        VEILCORE_RUN_DIR: root,
        VEILCORE_NETWORK: 'preprod',
        VEILCORE_MIDNIGHT_PREPROD_INDEXER_URL: `https://indexer.example.org/${KEY}/api/v4/graphql`,
      };
      await main(['audit', '--partner', 'lab-a', '--verify'], io, { env });
    } finally {
      globalThis.fetch = realFetch;
      await done();
    }
    expect(seen.length).toBeGreaterThan(0);
    for (const url of seen) expect(url).toBe(`https://indexer.example.org/${KEY}/api/v4/graphql`);
    expect(lines.join('\n')).not.toContain(KEY);
    expect(lines.join('\n')).not.toContain('blockfrost.io');
  });
});
