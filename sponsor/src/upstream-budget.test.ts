// The relay on a provider with a small allowance: it stays inside it, one visitor can't use it
// all, and "try again later" reaches the browser as that. Without the settings, as before.
// SPDX-License-Identifier: Apache-2.0

import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket, WebSocketServer } from 'ws';
import { relayAllowance } from './config.js';
import { createIndexerRelay, loadReadRelayConfig, readRelayHandler, type RelayConfig } from './indexer-relay.js';
import { clientIp } from './server.js';
import { madeUpKey, startProvider, type LedgerEvent, type Provider } from './test-provider.js';
import { retryAfterSeconds, UpstreamBudget } from './upstream-budget.js';

const SITE = 'https://veilcore.org';

describe('UpstreamBudget', () => {
  it('stops short of the provider’s number, and one visitor at a quarter of it', () => {
    let t = 1_000_000_000_000;
    const b = new UpstreamBudget(300, () => t);
    expect(b.forVisitors).toBe(285);
    expect(b.perVisitor).toBe(71);
    let one = 0;
    while (b.take('one').ok) one++;
    expect(one).toBe(71);
    expect(b.take('one')).toMatchObject({ ok: false, who: 'visitor' });
    expect(b.take('two')).toEqual({ ok: true });
    for (const v of ['two', 'three', 'four', 'five', 'six']) while (b.take(v).ok);
    expect(b.take('seven')).toMatchObject({ ok: false, who: 'all' });
    // The wait it names is exact enough to work: still refused a second before, let in at it.
    const wait = b.take('seven') as { retryAfterSeconds: number };
    t += (wait.retryAfterSeconds - 1) * 1000;
    expect(b.take('seven').ok).toBe(false);
    t += 1000;
    expect(b.take('seven').ok).toBe(true);
  });

  it('never passes the number in any 60 seconds, wherever the provider’s minute starts', () => {
    let t = 1_000_000_000_000;
    const b = new UpstreamBudget(300, () => t);
    const sent: number[] = [];
    for (let s = 0; s < 600; s++) {
      for (let v = 0; v < 12; v++) for (let k = 0; k < 3; k++) if (b.take(`v${v}`).ok) sent.push(s);
      t += 1000;
    }
    for (let s = 0; s < 540; s++) expect(sent.filter((x) => x >= s && x < s + 60).length).toBeLessThanOrEqual(285);
    expect(sent.length).toBeGreaterThan(285 * 8);
  });

  it('reads Retry-After as seconds or a date, within reason', () => {
    const now = Date.parse('2026-12-31T00:00:00Z');
    expect(retryAfterSeconds('17', 60, now)).toBe(17);
    expect(retryAfterSeconds('Thu, 31 Dec 2026 00:00:40 GMT', 60, now)).toBe(40);
    expect(retryAfterSeconds('999999', 60, now)).toBe(300);
    expect(retryAfterSeconds('0', 60, now)).toBe(1);
    expect(retryAfterSeconds(null, 60, now)).toBe(60);
    expect(retryAfterSeconds('soon', 60, now)).toBe(60);
  });

  it('the two settings come together, or not at all', () => {
    const p: string[] = [];
    expect(relayAllowance({}, p)).toBeUndefined();
    expect(relayAllowance({ RELAY_UPSTREAM_PER_MINUTE: '300', RELAY_UPSTREAM_SOCKETS: '5' }, p)).toEqual({ perMinute: 300, countEvents: true, sockets: 5 });
    expect(p).toEqual([]);
    const plan = { RELAY_UPSTREAM_PER_MINUTE: '1200', RELAY_UPSTREAM_SOCKETS: '10' };
    expect(relayAllowance({ ...plan, RELAY_UPSTREAM_EVENTS: 'separate' }, p)).toMatchObject({ countEvents: false });
    expect(relayAllowance({ ...plan, RELAY_UPSTREAM_EVENTS: 'counted' }, p)).toMatchObject({ countEvents: true });
    expect(p).toEqual([]);
    relayAllowance({ ...plan, RELAY_UPSTREAM_EVENTS: 'maybe' }, p);
    relayAllowance({ RELAY_UPSTREAM_EVENTS: 'separate' }, p);
    expect(p.splice(0)).toHaveLength(2);
    relayAllowance({ RELAY_UPSTREAM_PER_MINUTE: '300' }, p);
    relayAllowance({ RELAY_UPSTREAM_PER_MINUTE: 'lots', RELAY_UPSTREAM_SOCKETS: '5' }, p);
    expect(p).toHaveLength(2);
    const relay = loadReadRelayConfig({ RELAY_NETWORK: 'mainnet', BLOCKFROST_PROJECT_ID: 'mainnetTestProjectId123' });
    expect(relay.ok && relay.config).not.toHaveProperty('retryLater');
    expect(relay.ok && relay.config).not.toHaveProperty('upstream');
  });
});

const servers: Server[] = [];
const providers: Provider[] = [];
const sockets: WebSocket[] = [];
afterEach(async () => {
  for (const s of sockets.splice(0)) s.terminate();
  for (const p of providers.splice(0)) await p.close();
  for (const s of servers.splice(0)) {
    s.closeAllConnections();
    await new Promise((r) => s.close(r));
  }
});
const listen = async (s: Server): Promise<number> => {
  servers.push(s);
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
  return (s.address() as AddressInfo).port;
};
const relayOn = async (cfg: Omit<RelayConfig, 'allowedOrigins'>): Promise<number> => {
  const relay = createIndexerRelay({ ...cfg, allowedOrigins: [SITE] });
  const ip = (req: Parameters<typeof clientIp>[0]) => clientIp(req, 1);
  const handle = readRelayHandler(relay, { network: 'mainnet', allowedOrigins: [SITE] }, ip);
  const server = createServer((req, res) => void handle(req, res));
  relay.attach(server, ip);
  return listen(server);
};
const ask = (port: number, visitor: string) =>
  fetch(`http://127.0.0.1:${port}/indexer`, {
    method: 'POST',
    headers: { origin: SITE, 'content-type': 'application/json', 'x-forwarded-for': visitor },
    body: '{"query":"{ block { height } }"}',
  });
type Ended = { code: number; reason: string; got: number };
/** A visitor's socket that subscribes to events; how it ended and what it received. */
const watch = (port: number, visitor: string): Promise<Ended> =>
  new Promise((resolve) => {
    const s = new WebSocket(`ws://127.0.0.1:${port}/indexer/ws`, 'graphql-transport-ws', { headers: { origin: SITE, 'x-forwarded-for': visitor } });
    sockets.push(s);
    let got = 0;
    s.on('open', () => s.send('{"type":"connection_init"}'));
    s.on('message', (d) => {
      const m = JSON.parse(String(d)) as { type: string };
      if (m.type === 'connection_ack')
        s.send(JSON.stringify({ type: 'subscribe', id: '1', payload: { query: 'subscription S($id: Int) { dustLedgerEvents(id: $id) { id } }', variables: {} } }));
      if (m.type === 'next') got++;
    });
    s.on('unexpected-response', (_q, r) => resolve({ code: r.statusCode ?? 0, reason: 'handshake', got }));
    s.on('error', () => undefined);
    s.on('close', (code, reason) => resolve({ code, reason: String(reason), got }));
  });
const events = (n: number): LedgerEvent[] => Array.from({ length: n }, (_, i) => ({ id: i + 1, raw: 'ab', protocolVersion: 2_001_000 }));
const providerWith = async (perMinute: number, maxSockets: number, dust: LedgerEvent[] = []): Promise<Provider> => {
  const p = await startProvider({ indexerKey: madeUpKey('graphql', 'relaykey'), nodeKey: madeUpKey('rpc', 'relaykey'), perMinute, maxSockets, windowMs: 3_600_000, dust });
  providers.push(p);
  return p;
};

describe('the relay on a small allowance', { timeout: 20_000 }, () => {
  it('one busy visitor is told to wait, the next one is served, and the provider never has to refuse', async () => {
    const p = await providerWith(100, 5);
    const port = await relayOn({ indexer: p.indexer, indexerWS: p.indexerWS, retryLater: true, upstream: { perMinute: 100, countEvents: true, sockets: 5 } });
    const busy: Response[] = [];
    for (let i = 0; i < 40; i++) busy.push(await ask(port, '203.0.113.9'));
    expect(busy.filter((r) => r.status === 200)).toHaveLength(23); // a quarter of 95
    const refused = busy[39];
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(refused.headers.get('access-control-expose-headers')).toBe('retry-after');
    expect(JSON.stringify(await refused.json())).toMatch(/Too many network reads from this address; wait \d+ seconds/);
    expect((await ask(port, '198.51.100.7')).status).toBe(200);
    // Everyone together: 503, "try again in", and still inside the provider's number.
    for (let v = 1; v < 6; v++) for (let i = 0; i < 25; i++) await ask(port, `192.0.${v}.1`);
    const last = await ask(port, '198.18.0.1');
    expect(last.status).toBe(503);
    expect(JSON.stringify(await last.json())).toMatch(/busy; try again in \d+ seconds/);
    expect(p.stats.counted).toBe(95);
  });

  it('pushed events count: a visitor watching a busy list is stopped at its share with 1013', async () => {
    const p = await providerWith(100, 5, events(1_000));
    const port = await relayOn({ indexer: p.indexer, indexerWS: p.indexerWS, retryLater: true, upstream: { perMinute: 100, countEvents: true, sockets: 5 } });
    const ended = await watch(port, '203.0.113.9');
    expect(ended).toMatchObject({ code: 1013, reason: 'Try again later.' });
    expect(ended.got).toBe(21); // 23, less connection_init and subscribe
    // Its next socket is refused until the minute has passed.
    expect(await watch(port, '203.0.113.9')).toMatchObject({ code: 429 });
  });

  it('on a plan with events of their own, a pushed event is not counted as a request', async () => {
    const p = await startProvider({ indexerKey: madeUpKey('graphql', 'paid'), nodeKey: madeUpKey('rpc', 'paid'), perMinute: 100, maxSockets: 5, windowMs: 3_600_000, eventsPerSecond: 2_000, dust: events(500) });
    providers.push(p);
    const port = await relayOn({ indexer: p.indexer, indexerWS: p.indexerWS, retryLater: true, quietMs: 400, upstream: { perMinute: 100, countEvents: false, sockets: 5 } });
    const ended = await watch(port, '203.0.113.9');
    expect(ended).toMatchObject({ code: 1013, got: 500 }); // all of them; closed only once it was quiet
    expect(p.stats.counted).toBeLessThan(5);
  });

  it('three visitors on all the sockets don’t keep a fourth out, and a quiet socket is given back', async () => {
    const p = await providerWith(10_000, 10);
    const port = await relayOn({ indexer: p.indexer, indexerWS: p.indexerWS, retryLater: true, quietMs: 1_500, upstream: { perMinute: 10_000, countEvents: true, sockets: 10 } });
    const ends: Promise<Ended>[] = [];
    const opened = (visitor: string) => {
      const e = watch(port, visitor);
      ends.push(e);
      return Promise.race([e.then((x) => x.code), new Promise<'open'>((r) => setTimeout(() => r('open'), 150))]);
    };
    for (const v of ['203.0.113.9', '198.51.100.7', '192.0.2.1']) for (let i = 0; i < 4; i++) await opened(v);
    expect(await opened('198.18.0.1')).toBe('open');
    expect(p.stats.refusedSockets).toBe(0);
    // Nothing more is asked on any of them: each is closed after the quiet time, not after ten minutes.
    const all = await Promise.all(ends);
    expect(all.filter((e) => e.code !== 429).every((e) => e.code === 1013)).toBe(true);
  });

  it('one visitor gets a third of the sockets, and there are never more than the provider allows', async () => {
    const p = await providerWith(1_000, 5);
    const port = await relayOn({ indexer: p.indexer, indexerWS: p.indexerWS, retryLater: true, upstream: { perMinute: 1_000, countEvents: true, sockets: 5 } });
    const opened = (visitor: string) =>
      Promise.race([watch(port, visitor).then((e) => e.code), new Promise<'open'>((r) => setTimeout(() => r('open'), 300))]);
    expect([await opened('203.0.113.9'), await opened('203.0.113.9'), await opened('203.0.113.9')]).toEqual(['open', 'open', 429]);
    expect([await opened('198.51.100.7'), await opened('198.51.100.7'), await opened('192.0.2.1')]).toEqual(['open', 'open', 'open']);
    // (Those closed the quietest of whoever had two.) With one each, and all just used, no more.
    expect(await opened('192.0.5.1')).toBe('open');
    expect(await opened('192.0.6.1')).toBe(429);
    expect(p.stats.refusedSockets).toBe(0);
  });

  it('the provider’s own "try again later" is passed on: 429 with its wait, then left alone for that long', async () => {
    const p = await providerWith(2, 5);
    const port = await relayOn({ indexer: p.indexer, indexerWS: p.indexerWS, retryLater: true });
    expect((await ask(port, '203.0.113.9')).status).toBe(200);
    expect((await ask(port, '203.0.113.9')).status).toBe(200);
    const r = await ask(port, '203.0.113.9');
    expect(r.status).toBe(503);
    expect(Number(r.headers.get('retry-after'))).toBeGreaterThan(0);
    const asked = p.stats.counted;
    expect((await ask(port, '198.51.100.7')).status).toBe(503);
    expect(p.stats.counted).toBe(asked);
  });

  it('a socket the provider closes with 1008, or refuses with 429, ends as 1013', async () => {
    const closes = await providerWith(30, 5, events(1_000));
    const a = await relayOn({ indexer: closes.indexer, indexerWS: closes.indexerWS, retryLater: true });
    expect(await watch(a, '203.0.113.9')).toMatchObject({ code: 1013, got: 29 });
    // The message that passes the number is answered with an error, on a socket kept open.
    expect(await watch(a, '203.0.113.9')).toMatchObject({ code: 1013, got: 0 });
    const full = await providerWith(1_000, 0);
    const b = await relayOn({ indexer: full.indexer, indexerWS: full.indexerWS, retryLater: true });
    expect(await watch(b, '203.0.113.9')).toMatchObject({ code: 1013, reason: 'Try again later.' });
  });
});

describe('the relay with none of the new settings', { timeout: 20_000 }, () => {
  it('answers a provider’s 429, 503, 1008 and refused socket exactly as before', async () => {
    let status = 429;
    const up = createServer((_req, res) => {
      res.writeHead(status, { 'retry-after': '17' });
      res.end('{"error":"limit"}');
    });
    const wss = new WebSocketServer({ noServer: true, handleProtocols: () => 'graphql-transport-ws' });
    let refuse = false;
    up.on('upgrade', (req, socket, head) => {
      if (refuse) return void socket.end('HTTP/1.1 429 Too Many Requests\r\nContent-Length: 0\r\n\r\n');
      wss.handleUpgrade(req, socket, head, (ws) => ws.close(1008, 'limit'));
    });
    const upPort = await listen(up);
    const port = await relayOn({ indexer: `http://127.0.0.1:${upPort}/x`, indexerWS: `ws://127.0.0.1:${upPort}/x` });
    for (status of [429, 503, 500]) {
      const r = await ask(port, '203.0.113.9');
      expect(r.status).toBe(502);
      expect(r.headers.get('retry-after')).toBeNull();
      expect(await r.json()).toEqual({ errors: [{ message: 'The network indexer could not answer that.' }] });
    }
    expect(await watch(port, '203.0.113.9')).toMatchObject({ code: 1008, reason: '' });
    refuse = true;
    expect(await watch(port, '203.0.113.9')).toMatchObject({ code: 1011, reason: 'The network indexer did not answer.' });
  });
});
