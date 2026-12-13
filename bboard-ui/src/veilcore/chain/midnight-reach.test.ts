// Whether Midnight can be reached, from VeilCore's own services: only a definite answer says
// "unreachable", a request that got no answer says nothing, and a call is refused meanwhile.
// SPDX-License-Identifier: Apache-2.0
import { afterEach, describe, expect, it } from 'vitest';
import {
  MIDNIGHT_PAUSED_TEXT,
  MidnightPausedError,
  __resetMidnightReachForTests,
  askRelay,
  checkMidnightReach,
  combineReach,
  midnightReach,
  reachFromRelay,
  reachFromSponsor,
  relayAlertsUrl,
} from './midnight-reach';
import { DatingPausedError, assertNotPaused } from './paused';
import { errors as enErrors } from '../../i18n/app/en/errors';

afterEach(() => __resetMidnightReachForTests());

const answer = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));

describe('the fee service’s status', () => {
  it('stalled on Midnight, or its host answering 502/503/504: unreachable', () => {
    expect(reachFromSponsor(200, { synced: false, syncStalled: true })).toBe('unreachable');
    expect(reachFromSponsor(200, { synced: true, syncStalled: true })).toBe('unreachable');
    for (const s of [502, 503, 504]) expect(reachFromSponsor(s, undefined)).toBe('unreachable');
  });
  it('in step: ok; catching up after a restart, or anything else: unknown, never unreachable', () => {
    expect(reachFromSponsor(200, { synced: true, syncStalled: false })).toBe('ok');
    expect(reachFromSponsor(200, { synced: false })).toBe('unknown');
    expect(reachFromSponsor(404, { synced: true })).toBe('unknown');
    expect(reachFromSponsor(200, 'not json')).toBe('unknown');
  });
});

describe('the read relay’s /alerts', () => {
  it('its upstream unreachable or stale: unreachable', () => {
    expect(reachFromRelay(503, { ok: false, problems: ['upstream-unreachable'] })).toBe('unreachable');
    expect(reachFromRelay(503, { ok: false, problems: ['upstream-stale'] })).toBe('unreachable');
    expect(reachFromRelay(502, undefined)).toBe('unreachable');
    expect(reachFromRelay(504, undefined)).toBe('unreachable');
  });
  it('ok: ok; a 503 for anything else, or a relay without /alerts: unknown', () => {
    expect(reachFromRelay(200, { ok: true, problems: [] })).toBe('ok');
    expect(reachFromRelay(503, { ok: false, problems: ['check-failed'] })).toBe('unknown');
    expect(reachFromRelay(404, { error: 'not found' })).toBe('unknown');
  });
  it('is asked only where the build reads through the relay, at the relay’s own origin', () => {
    expect(relayAlertsUrl(['https://relay.example/indexer'], true)).toBe('https://relay.example/alerts');
    expect(relayAlertsUrl(['https://relay.example/indexer'], false)).toBeUndefined();
    expect(relayAlertsUrl([], true)).toBeUndefined();
  });
  it('askRelay never throws, and says nothing without a relay', async () => {
    expect(await askRelay(() => Promise.reject(new TypeError('Failed to fetch')), 'https://r.example/alerts')).toBe(
      'unknown',
    );
    expect(await askRelay(() => answer(503, { problems: ['upstream-stale'] }), 'https://r.example/alerts')).toBe(
      'unreachable',
    );
    expect(await askRelay(() => answer(200, { ok: true }), undefined)).toBe('unknown');
  });
});

describe('the two together', () => {
  it('either one saying unreachable is enough', () => {
    expect(combineReach('ok', 'unreachable')).toBe('unreachable');
    expect(combineReach('unknown', 'ok')).toBe('ok');
    expect(combineReach('unknown', 'unknown')).toBe('unknown');
  });

  it('asks each once a minute, and a request that got no answer never says unreachable', async () => {
    let asked = 0;
    let t = 0;
    const deps = {
      sponsor: 'https://sponsor.example',
      relayAlerts: 'https://relay.example/alerts',
      now: () => t,
      fetch: ((url: string) => {
        asked++;
        return url.endsWith('/sponsor/status')
          ? answer(200, { synced: true, syncStalled: true })
          : answer(200, { ok: true, problems: [] });
      }) as unknown as typeof fetch,
    };
    expect(await checkMidnightReach({ deps })).toBe('unreachable');
    expect(midnightReach()).toBe('unreachable');
    expect(asked).toBe(2);
    t = 30_000;
    expect(await checkMidnightReach({ deps })).toBe('unreachable');
    expect(asked).toBe(2);
    // A minute on, nothing answers at all (this side's connection): what was known stays.
    t = 61_000;
    const silent = { ...deps, fetch: (() => Promise.reject(new TypeError('Failed to fetch'))) as typeof fetch };
    expect(await checkMidnightReach({ deps: silent })).toBe('unreachable');
    // Back: the fee service in step and the relay fine.
    t = 200_000;
    const back = {
      ...deps,
      fetch: ((url: string) =>
        url.endsWith('/sponsor/status') ? answer(200, { synced: true }) : answer(200, { ok: true })) as typeof fetch,
    };
    expect(await checkMidnightReach({ deps: back })).toBe('ok');
  });

  it('with no service to ask (a build that sends nothing): unknown, nothing asked', async () => {
    let asked = 0;
    const f = (() => {
      asked++;
      return answer(200, {});
    }) as unknown as typeof fetch;
    expect(await checkMidnightReach({ deps: { fetch: f } })).toBe('unknown');
    expect(asked).toBe(0);
  });
});

describe('a call while Midnight can’t be reached', () => {
  it('is refused before anything is built, in words every language has', () => {
    expect(() => assertNotPaused(false, 'unreachable')).toThrow(MidnightPausedError);
    expect(() => assertNotPaused(false, 'unknown')).not.toThrow();
    expect(() => assertNotPaused(false, 'ok')).not.toThrow();
    // The build's pause keeps its own words.
    expect(() => assertNotPaused(true, 'unreachable')).toThrow(DatingPausedError);
    expect(new MidnightPausedError().message).toBe(MIDNIGHT_PAUSED_TEXT);
    expect(enErrors['app.err.chain.midnightPaused']).toBe(MIDNIGHT_PAUSED_TEXT);
  });
});
