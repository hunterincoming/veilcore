// SPONSOR_SYNC_ONLY and one paying sponsor per wallet: the settings, the wallet that can't pay,
// and what a STATE_DIR remembers. The whole process: service-process.test.ts.
// SPDX-License-Identifier: Apache-2.0

import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ConfigError, endpointLogSecrets, loadConfig } from './config.js';
import { claimStateDir, INSTANCE_FILE } from './instance-role.js';
import { scrubber } from './log.js';
import { NotSentError } from './sponsor.js';
import { syncOnlyStatus } from './sync-only.js';
import { madeUpKey } from './test-provider.js';
import { SETTINGS } from './unchanged.settings.js';
import { FacadeWallet, SYNC_ONLY_REFUSAL } from './wallet.js';

const KEY = madeUpKey('graphql', 'testkey');
const NODE = madeUpKey('rpc', 'testkey');
const { BLOCKFROST_PROJECT_ID: _id, REGISTRY_OPERATOR_TOKEN: _token, REGISTRY_URL: _url, ...rest } = SETTINGS.mainnetSponsor;
/** A mainnet sponsor on a provider that takes the key as the first part of the host name. */
const second: Record<string, string> = {
  ...rest,
  INDEXER_URL: `https://${KEY}.midnight-mainnet.midnight-graphql-m1.dmtr.host/api/v4/graphql`,
  INDEXER_WS_URL: `wss://${KEY}.midnight-mainnet.midnight-graphql-m1.dmtr.host/api/v4/graphql/ws`,
  NODE_WS_URL: `wss://${NODE}.midnight-mainnet.midnight-rpc-m1.dmtr.host/`,
  MAINNET_ENDPOINT_HOSTS: '*.midnight-mainnet.midnight-graphql-m1.dmtr.host,*.midnight-mainnet.midnight-rpc-m1.dmtr.host',
};
const problems = (env: Record<string, string>): string[] => {
  try {
    loadConfig(env);
    return [];
  } catch (e) {
    if (e instanceof ConfigError) return [...e.problems];
    throw e;
  }
};
const dirs: string[] = [];
const folder = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'veilcore-role-'));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('the SPONSOR_SYNC_ONLY setting', () => {
  it('is off unless it is exactly 1', () => {
    for (const v of ['', ' ', '0']) expect(loadConfig({ ...second, SPONSOR_SYNC_ONLY: v })).not.toHaveProperty('syncOnly');
    expect(loadConfig({ ...second, SPONSOR_SYNC_ONLY: ' 1 ' })).toMatchObject({ syncOnly: true, anchorer: { enabled: false } });
    for (const v of ['true', 'yes', 'on', '2', '1.0', 'false'])
      expect(problems({ ...second, SPONSOR_SYNC_ONLY: v })).toEqual([expect.stringMatching(/SPONSOR_SYNC_ONLY must be 1/)]);
  });

  it('a mistyped name is refused, not taken for a full sponsor', () => {
    for (const k of ['SYNC_ONLY', 'SPONSOR_SYNCONLY', 'SPONSOR_ONLY_SYNC', 'sponsor_sync_only'])
      expect(problems({ ...second, [k]: '1' }), k).toEqual([expect.stringMatching(/The sync-only setting is SPONSOR_SYNC_ONLY=1/)]);
  });

  it('refuses the registry’s token beside it, and needs no proof server and no spending limits', () => {
    expect(problems({ ...second, SPONSOR_SYNC_ONLY: '1', REGISTRY_OPERATOR_TOKEN: 'x'.repeat(32) })).toEqual([
      expect.stringMatching(/Remove REGISTRY_OPERATOR_TOKEN/),
    ]);
    const { PROOF_SERVER_URL: _p, DAILY_BUDGET_DUST: _d, MAX_FEE_DUST: _m, LIMIT_PER_NETWORK_DAY: _l, ...few } = second;
    expect(problems({ ...few, SPONSOR_SYNC_ONLY: '1' })).toEqual([]);
    expect(problems(few)).toHaveLength(2);
  });
});

describe('a key in the host name', () => {
  it('"*." in MAINNET_ENDPOINT_HOSTS stands for one label, so the key is typed in the addresses only', () => {
    expect(problems(second)).toEqual([]);
    const hosts = (MAINNET_ENDPOINT_HOSTS: string) => problems({ ...second, MAINNET_ENDPOINT_HOSTS });
    const node = '*.midnight-mainnet.midnight-rpc-m1.dmtr.host';
    for (const tooWide of ['*', '*.host', '*.dmtr.host', '*.midnight-graphql-m1.dmtr.host', '*.other-mainnet.midnight-graphql-m1.dmtr.host'])
      expect(hosts(`${tooWide},${node}`), tooWide).toHaveLength(2);
    expect(problems({ ...second, NODE_WS_URL: `wss://a.${NODE}.midnight-mainnet.midnight-rpc-m1.dmtr.host/` })).toHaveLength(1);
    expect(problems({ ...second, NODE_WS_URL: 'wss://midnight-mainnet.midnight-rpc-m1.dmtr.host/' })).toHaveLength(1);
  });

  it('the preprod host is refused on mainnet', () => {
    const env = Object.fromEntries(Object.entries(second).map(([k, v]) => [k, v.replaceAll('midnight-mainnet', 'midnight-preprod')]));
    expect(problems(env).join()).toMatch(/cannot point at a test network/);
  });

  it('is hidden however it is written: in an address, in the hosts setting, with its scheme forgotten', () => {
    const forms = [
      { INDEXER_URL: second.INDEXER_URL },
      { NODE_WS_URL: second.NODE_WS_URL.toUpperCase().replace('WSS', 'wss') },
      { INDEXER_URL: second.INDEXER_URL.replace('https://', '') },
      { MAINNET_ENDPOINT_HOSTS: `${KEY}.midnight-mainnet.midnight-graphql-m1.dmtr.host, ${NODE}.midnight-mainnet.midnight-rpc-m1.dmtr.host` },
    ];
    for (const env of forms) {
      const hide = scrubber(endpointLogSecrets(env));
      const text = Object.values(env).join(' ');
      for (const t of [text, text.toLowerCase(), `getaddrinfo ENOTFOUND ${text.toLowerCase()}`, `connect to ${text} failed\n    at x (${text}:1:2)`])
        expect(hide(t), t).not.toMatch(/qqtestkey/i);
    }
    // Pasted with quotes, with the setting's name in front, or the key alone: refused, and hidden.
    for (const v of [`"${second.INDEXER_URL}"`, `INDEXER_URL=${second.INDEXER_URL}`, `export INDEXER_URL="${second.INDEXER_URL}"`, `INDEXER_URL=${KEY}`, `'${KEY}'`, KEY])
      expect(scrubber(endpointLogSecrets({ INDEXER_URL: v }))(`bad value ${v}; ${KEY}`), v).not.toMatch(/qqtestkey/);
    expect(scrubber(endpointLogSecrets(second))(`only the key: ${KEY} and ${NODE}`)).toBe('only the key: [redacted] and [redacted]');
  });
});

describe('a sync-only wallet', { timeout: 30_000 }, () => {
  it('refuses to pay, prove, sign and send at every level, the wallet SDK’s own included', async () => {
    const build = (syncOnly: boolean) =>
      FacadeWallet.build('07'.repeat(32), {
        network: 'undeployed',
        indexer: 'http://127.0.0.1:9/graphql',
        indexerWS: 'ws://127.0.0.1:9/graphql/ws',
        nodeWS: 'ws://127.0.0.1:9',
        proofServer: 'http://proof-server.test:6300',
        stateDir: folder(),
        chainEra: 'v9',
        syncOnly,
      });
    const w = await build(true);
    expect(w.syncOnly).toBe(true);
    const tx = { serialize: () => new Uint8Array() } as never;
    for (const call of [
      () => w.payAndSubmit(tx, new Date(), () => undefined),
      () => w.submit(tx),
      () => w.balanceUnbound(tx, new Date()),
    ]) {
      const e = await call().then(() => undefined, (x: unknown) => x);
      expect(e).toBeInstanceOf(NotSentError);
      expect((e as Error).message).toBe(SYNC_ONLY_REFUSAL);
    }
    // Underneath: where the SDK's transfers, fee payments and DUST registrations all end up.
    const { submissionService, provingService } = w.facade as unknown as {
      submissionService: { submitTransaction(tx: unknown): Promise<unknown> };
      provingService: { prove(tx: unknown): Promise<unknown> };
    };
    await expect(submissionService.submitTransaction(tx)).rejects.toThrow(SYNC_ONLY_REFUSAL);
    await expect(provingService.prove(tx)).rejects.toThrow(SYNC_ONLY_REFUSAL);
    await w.facade.stop();

    const full = await build(false);
    expect(full.syncOnly).toBe(false);
    expect((full.facade as unknown as { provingService: { prove: unknown } }).provingService.prove).not.toBe(provingService.prove);
    await full.facade.stop();
  });

  it('says so in the status, with how far it is, and nothing a site deploy would accept', () => {
    const part = { applied: '10', of: '2500000', done: false };
    const status = syncOnlyStatus(loadConfig({ ...second, SPONSOR_SYNC_ONLY: '1' }), {
      syncOnly: true,
      isSynced: () => true,
      syncStalled: () => false,
      syncProgress: () => ({ dust: part, shielded: part, unshielded: part }),
    });
    expect(status).toMatchObject({ syncOnly: true, synced: true, accepting: false, endpoints: 'settings', syncProgress: { dust: part } });
    expect(status).not.toHaveProperty('agreements');
    expect(status.anchorer).toEqual({ enabled: false }); // scripts/deploy-mainnet.mjs sponsorProblem refuses this
  });
});

describe('one paying sponsor per wallet: what a STATE_DIR remembers', () => {
  const full = loadConfig(second);
  const only = loadConfig({ ...second, SPONSOR_SYNC_ONLY: '1' });
  const role = (dir: string) => JSON.parse(readFileSync(join(dir, INSTANCE_FILE), 'utf8')) as { role: string; code: string };

  it('a folder a sync-only sponsor filled needs its own code before a full one starts on it', () => {
    const stateDir = folder();
    const { code } = claimStateDir({ ...only, stateDir });
    expect(code).toMatch(/^[0-9a-f]{12}$/);
    expect(claimStateDir({ ...only, stateDir })).toEqual({ code }); // a restart keeps it
    for (const takeOver of [undefined, '', 'yes', '000000000000'])
      expect(() => claimStateDir({ ...full, stateDir, ...(takeOver === undefined ? {} : { takeOver }) })).toThrow(/stop any other sponsor on this wallet first/);
    expect(claimStateDir({ ...full, stateDir, takeOver: code })).toEqual({});
    expect(role(stateDir).role).toBe('full');
    expect(claimStateDir({ ...full, stateDir })).toEqual({});
    // And it can't slip back to a sync-only one, which would stop paying without a word.
    expect(() => claimStateDir({ ...only, stateDir })).toThrow(/belongs to a full sponsor/);
  });

  it('a second service with the sync-only setting forgotten: an empty folder does not start paying', () => {
    const stateDir = folder();
    expect(() => claimStateDir({ ...full, stateDir })).toThrow(/this could be a second sponsor/);
    expect(() => claimStateDir({ ...full, stateDir })).toThrow(/has not been used by a paying sponsor/);
    // Copied to another service, the first one's code opens nothing.
    const other = folder();
    const { code } = role(stateDir);
    expect(() => claimStateDir({ ...full, stateDir: other, takeOver: code })).toThrow(ConfigError);
    // The setting added after all: it syncs.
    expect(claimStateDir({ ...only, stateDir })).toEqual({ code });
  });

  it('a copy of the running service on an empty volume (Railway’s Duplicate) does not start paying, on any provider', () => {
    const live = loadConfig(SETTINGS.mainnetSponsor);
    const stateDir = folder();
    expect(() => claimStateDir({ ...live, stateDir })).toThrow(/never use Railway's Duplicate/);
    expect(() => claimStateDir({ ...live, stateDir })).toThrow(ConfigError); // nor at the next restart
  });

  it('a sponsor whose volume is not attached is told so', () => {
    const live = loadConfig(SETTINGS.mainnetSponsor);
    const refusal = (env: Record<string, string>) => {
      try {
        claimStateDir({ ...live, stateDir: folder() }, undefined, env);
      } catch (e) {
        return (e as Error).message;
      }
      return 'started';
    };
    expect(refusal({ RAILWAY_SERVICE_ID: 'x' })).toMatch(/no volume at STATE_DIR \(none is attached\).*attach its volume again and change nothing else/);
    expect(refusal({ RAILWAY_SERVICE_ID: 'x', RAILWAY_VOLUME_MOUNT_PATH: '/elsewhere' })).toMatch(/its volume is mounted at \/elsewhere/);
    expect(refusal({ RAILWAY_SERVICE_ID: 'x', RAILWAY_VOLUME_MOUNT_PATH: tmpdir() })).not.toMatch(/no volume/);
    expect(refusal({})).not.toMatch(/no volume/);
  });

  it('a folder synced on one provider is not taken over by a sponsor still on another', () => {
    const stateDir = folder();
    const { code } = claimStateDir({ ...only, stateDir });
    const live = loadConfig(SETTINGS.mainnetSponsor);
    expect(() => claimStateDir({ ...live, stateDir, takeOver: code })).toThrow(/read another indexer/);
  });

  it('the running sponsor moved to its own endpoints is not stopped: its folder is in use', () => {
    for (const f of ['wallet-mainnet-0123456789abcdef.bin', 'budget.json', 'anchor-attempt.json']) {
      const stateDir = folder();
      writeFileSync(join(stateDir, f), 'x');
      expect(claimStateDir({ ...full, stateDir })).toEqual({});
      expect(readdirSync(stateDir)).toEqual([f]);
      // Turned sync-only by mistake, it says so instead of quietly no longer paying.
      expect(() => claimStateDir({ ...only, stateDir })).toThrow(/If this is the running sponsor, remove SPONSOR_SYNC_ONLY/);
    }
  });
});
