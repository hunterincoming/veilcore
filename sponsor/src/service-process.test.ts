// The sponsor and the relay as whole processes, started the way Railway starts them, against a
// stand-in provider that takes its key in the host name (test-provider.ts):
//   - with today's settings the sponsor answers and leaves behind exactly what it did before the
//     sync-only mode, the take-over guard and the relay's allowance existed;
//   - SPONSOR_SYNC_ONLY=1 syncs and does nothing else, and its folder is not a full sponsor's;
//   - no key reaches what is printed, by our code, by a library or by a crash.
// SPDX-License-Identifier: Apache-2.0

import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ContractState } from '@midnight-ntwrk/compact-runtime';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { dustEvents, madeUpKey, startProvider, type LedgerEvent, type Provider } from './test-provider.js';

const INDEXER_KEY = madeUpKey('graphql', 'secretkey');
const NODE_KEY = madeUpKey('rpc', 'secretkey');
const KEYS = /midnightgraphql1qq|midnightrpc1qq|qqsecretkey/i;
const CONTRACT = 'ab'.repeat(32);

type Run = { readonly child: ChildProcess; readonly port: number; output(): string; exit: Promise<number | null> };
const running: Run[] = [];
const dirs: string[] = [];
let provider: Provider;
let dust: LedgerEvent[];

const freePort = (): Promise<number> =>
  new Promise((resolve) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address() as AddressInfo;
      s.close(() => resolve(port));
    });
  });
const folder = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'veilcore-service-'));
  dirs.push(d);
  return d;
};
/** `x.localhost` is this machine in the child too (test-provider.ts does it for this process). */
const LOCAL_NAMES =
  'data:text/javascript,import dns from "node:dns";const l=dns.lookup;dns.lookup=(n,o,c)=>l(n.endsWith(".localhost")?"127.0.0.1":n,o,c)';
const start = async (script: string, env: Record<string, string>): Promise<Run> => {
  const port = await freePort();
  const child = spawn(
    process.execPath,
    ['--experimental-transform-types', '--no-warnings', '--import', '../api/test-ts-resolve.mjs', '--import', LOCAL_NAMES, ...script.split(' ')],
    { cwd: join(import.meta.dirname, '..'), env: { PATH: process.env.PATH ?? '', PORT: String(port), ...env }, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let out = '';
  child.stdout?.on('data', (c: Buffer) => (out += c.toString('utf8')));
  child.stderr?.on('data', (c: Buffer) => (out += c.toString('utf8')));
  const run: Run = { child, port, output: () => out, exit: new Promise((r) => child.on('close', (code) => r(code))) };
  running.push(run);
  return run;
};
const until = async (what: () => boolean | Promise<boolean>, ms = 45_000): Promise<void> => {
  const end = Date.now() + ms;
  while (!(await what())) {
    if (Date.now() > end) throw new Error(`not in time\n${running.map((r) => r.output()).join('\n')}`);
    await new Promise((r) => setTimeout(r, 100));
  }
};
const get = async (run: Run, path: string, init?: RequestInit): Promise<{ status: number; body: Record<string, unknown> }> => {
  const res = await fetch(`http://127.0.0.1:${run.port}${path}`, init);
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
};
const listening = (run: Run) => until(() => /"msg":"listening"/.test(run.output()));
const stop = async (run: Run): Promise<number | null> => {
  run.child.kill('SIGTERM');
  return run.exit;
};

const sponsorEnv = (stateDir: string, over: Record<string, string> = {}): Record<string, string> => ({
  SPONSOR_NETWORK: 'undeployed',
  SPONSOR_SEED: '07'.repeat(32),
  SPONSOR_FORBIDDEN_ADDRESSES: 'mn_addr_undeployed1someoneelse',
  VEILCORE_CONTRACT_ADDRESS: CONTRACT,
  PROOF_SERVER_URL: 'http://127.0.0.1:9',
  STATE_DIR: stateDir,
  INDEXER_URL: provider.indexer,
  INDEXER_WS_URL: provider.indexerWS,
  NODE_WS_URL: provider.nodeWS,
  TRUST_PROXY_HOPS: '0',
  ...over,
});

beforeAll(async () => {
  dust = dustEvents(100, 3);
  provider = await startProvider({
    indexerKey: INDEXER_KEY,
    nodeKey: NODE_KEY,
    perMinute: 1_000_000,
    maxSockets: 100,
    dust,
    contractState: Buffer.from(new ContractState().serialize()).toString('hex'),
  });
}, 60_000);
afterEach(async () => {
  for (const r of running.splice(0)) {
    r.child.kill('SIGKILL');
    await r.exit;
  }
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
afterAll(() => provider.close());

describe('the sponsor as a process', { timeout: 120_000 }, () => {
  it('with none of the new settings: the same answers, the same files, and it still offers to pay', async () => {
    const dir = folder();
    const run = await start('src/main.ts', sponsorEnv(dir));
    await listening(run);
    // The answer of the code before this change (main at 800ad1bd), recorded from the same run.
    expect((await get(run, '/sponsor/status')).body).toEqual({
      synced: false,
      queueDepth: 0,
      accepting: false,
      network: 'undeployed',
      contractAddress: CONTRACT,
      agreements: true,
      claims: false,
      claimsCircuits: [],
      syncStalled: false,
      fork: { protocolVersion: 2001000, ledger: 'v9', agree: false },
      sealer: { enabled: false },
      anchorer: { enabled: false },
    });
    expect((await get(run, '/sponsor/challenge')).body).toHaveProperty('challenge');
    expect(await stop(run)).toBe(0);
    expect(readdirSync(dir).filter((f) => !/^wallet-undeployed-[0-9a-f]{16}-[0-9a-f]{12}\.bin$/.test(f))).toEqual([]);
    expect(run.output()).not.toMatch(/SYNC_ONLY|TAKE_OVER|syncOnly/);
    expect(run.output()).not.toMatch(KEYS);
  });

  it('SPONSOR_SYNC_ONLY=1: syncs, says so, refuses everything else, and its folder is no full sponsor’s', async () => {
    const dir = folder();
    const only = await start('src/main.ts', sponsorEnv(dir, { SPONSOR_SYNC_ONLY: '1' }));
    await listening(only);
    const last = String(dust[dust.length - 1].id);
    type Status = { syncProgress?: { dust: { applied: string; of: string } } };
    await until(async () => ((await get(only, '/sponsor/status')).body as Status).syncProgress?.dust.applied === last);
    const { body } = await get(only, '/sponsor/status');
    expect(body).toMatchObject({ syncOnly: true, accepting: false, network: 'undeployed', anchorer: { enabled: false }, sealer: { enabled: false } });
    expect(body).not.toHaveProperty('agreements');
    expect((await get(only, '/sponsor/challenge')).status).toBe(503);
    expect(await get(only, '/sponsor', { method: 'POST', body: '{}' })).toMatchObject({ status: 503, body: { code: 'sync-only' } });
    expect((await get(only, '/indexer', { method: 'POST', body: '{}' })).status).toBe(404);
    expect(await get(only, '/sponsor/alerts')).toEqual({ status: 200, body: { ok: true, problems: [] } });
    expect(await stop(only)).toBe(0);
    // Nothing a payment or a batch leaves behind.
    expect(readdirSync(dir).filter((f) => !f.startsWith('wallet-'))).toEqual(['instance.json']);
    expect(only.output()).not.toMatch(KEYS);

    // The setting removed while the other sponsor may still be running: it does not start.
    const tooSoon = await start('src/main.ts', sponsorEnv(dir));
    expect(await tooSoon.exit).toBe(1);
    expect(tooSoon.output()).toMatch(/stop any other sponsor on this wallet first, then set SPONSOR_TAKE_OVER=[0-9a-f]{12} here/);
    expect(tooSoon.output()).not.toMatch(/sponsor wallet/);

    // Taken over with this folder's code: a full sponsor, from the saved place.
    const { code } = JSON.parse(readFileSync(join(dir, 'instance.json'), 'utf8')) as { code: string };
    const asked = provider.stats.dustFrom.length;
    const full = await start('src/main.ts', sponsorEnv(dir, { SPONSOR_TAKE_OVER: code }));
    await listening(full);
    expect((await get(full, '/sponsor/status')).body).toMatchObject({ agreements: true });
    await until(() => provider.stats.dustFrom.length > asked);
    expect(provider.stats.dustFrom[asked]).toBe(Number(last) - 1);
    await stop(full);
    // And from then on without the code.
    const again = await start('src/main.ts', sponsorEnv(dir));
    await listening(again);
    await stop(again);
  });

  it('a provider that goes away: the libraries print its address, and never the key', async () => {
    const own = await startProvider({
      indexerKey: INDEXER_KEY,
      nodeKey: NODE_KEY,
      perMinute: 1_000_000,
      maxSockets: 100,
      dust,
      contractState: Buffer.from(new ContractState().serialize()).toString('hex'),
    });
    const run = await start(
      'src/main.ts',
      sponsorEnv(folder(), { INDEXER_URL: own.indexer, INDEXER_WS_URL: own.indexerWS, NODE_WS_URL: own.nodeWS }),
    );
    await listening(run);
    await own.close();
    await until(() => /indexer websocket closed/.test(run.output()) && /\[redacted\]/.test(run.output()));
    await new Promise((r) => setTimeout(r, 3_000));
    await stop(run);
    expect(run.output()).not.toMatch(KEYS);
  });
});

describe('a crash', { timeout: 60_000 }, () => {
  it('is printed with its stack, without the key, and ends the process as Node would', async () => {
    const address = `wss://${INDEXER_KEY}.midnight-mainnet.midnight-graphql-m1.dmtr.host/api/v4/graphql/ws`;
    const code = (how: string) =>
      `import { scrubOutput, scrubCrashes } from "./src/log.ts"; import { endpointLogSecrets } from "./src/config.ts";` +
      `scrubOutput(endpointLogSecrets(process.env)); scrubCrashes();` +
      `const u = new URL(process.env.INDEXER_WS_URL); const e = Object.assign(new Error("getaddrinfo ENOTFOUND " + u.hostname), { url: u, address: u.href });${how}`;
    for (const how of ['setTimeout(() => { throw e; });', 'Promise.reject(e);', 'throw e;']) {
      const child = spawn(
        process.execPath,
        ['--experimental-transform-types', '--no-warnings', '--import', '../api/test-ts-resolve.mjs', '--input-type=module', '-e', code(how)],
        { cwd: join(import.meta.dirname, '..'), env: { PATH: process.env.PATH ?? '', INDEXER_WS_URL: address } },
      );
      let out = '';
      child.stdout.on('data', (c: Buffer) => (out += c.toString('utf8')));
      child.stderr.on('data', (c: Buffer) => (out += c.toString('utf8')));
      const exit = await new Promise((r) => child.on('close', r));
      expect(exit, how).toBe(1);
      expect(out, how).toMatch(/Error: getaddrinfo ENOTFOUND \[redacted\]/);
      expect(out, how).toMatch(/\n\s+at /);
      expect(out, how).not.toMatch(KEYS);
    }
  });
});

describe('the relay as a process', { timeout: 60_000 }, () => {
  it('prints no key from its addresses, refused or in use', async () => {
    const refused = await start('src/relay-main.ts', {
      RELAY_NETWORK: 'mainnet',
      INDEXER_URL: `${INDEXER_KEY}.midnight-mainnet.midnight-graphql-m1.dmtr.host/api/v4/graphql`,
      INDEXER_WS_URL: `wss://${INDEXER_KEY}.midnight-mainnet.midnight-graphql-m1.dmtr.host/api/v4/graphql/ws`,
    });
    expect(await refused.exit).toBe(1);
    expect(refused.output()).toMatch(/must be given together/);
    expect(refused.output()).not.toMatch(KEYS);

    const run = await start('src/relay-main.ts', {
      RELAY_NETWORK: 'mainnet',
      INDEXER_URL: `https://${INDEXER_KEY}.midnight-test.provider.localhost:9/api/v4/graphql`,
      INDEXER_WS_URL: `wss://${INDEXER_KEY}.midnight-test.provider.localhost:9/api/v4/graphql/ws`,
      TRUST_PROXY_HOPS: '0',
      RELAY_UPSTREAM_PER_MINUTE: '300',
      RELAY_UPSTREAM_SOCKETS: '5',
    });
    await until(() => /relay listening/.test(run.output()));
    const answer = await get(run, '/indexer', {
      method: 'POST',
      headers: { origin: 'https://veilcore.org', 'content-type': 'application/json' },
      body: '{"query":"{ block { height } }"}',
    });
    expect(answer.status).toBe(502);
    expect(await get(run, '/alerts')).toEqual({ status: 503, body: { ok: false, problems: ['upstream-unreachable'] } });
    expect(JSON.stringify(answer.body) + run.output()).not.toMatch(KEYS);
  });
});
