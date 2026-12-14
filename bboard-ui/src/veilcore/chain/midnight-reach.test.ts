// Whether dating on Midnight is paused, from VeilCore's own services: only a definite answer says
// so, a request that got no answer says nothing, one reading is shared by every tab, and a call
// is refused meanwhile.
// SPDX-License-Identifier: Apache-2.0
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MIDNIGHT_PAUSED_TEXT,
  MidnightPausedError,
  RELAY_PAUSED_TEXT,
  pausedActionText,
  REACH_SHARED_KEY,
  __resetMidnightReachForTests,
  askRelay,
  checkMidnightReach,
  combineReach,
  feeServiceReach,
  isMidnightPaused,
  midnightReach,
  reachFromRelay,
  reachFromSponsor,
  relayAlertsUrl,
} from './midnight-reach';
import { DatingPausedError, assertNotPaused } from './paused';
import { errors as enErrors } from '../../i18n/app/en/errors';

afterEach(() => {
  __resetMidnightReachForTests();
  vi.unstubAllGlobals();
});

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

describe('a call while dating on Midnight is paused', () => {
  it('is refused before anything is built, in words every language has', () => {
    expect(() => assertNotPaused(false, 'unreachable')).toThrow(MidnightPausedError);
    expect(() => assertNotPaused(false, 'unknown')).not.toThrow();
    expect(() => assertNotPaused(false, 'ok')).not.toThrow();
    // The build's pause keeps its own words.
    expect(() => assertNotPaused(true, 'unreachable')).toThrow(DatingPausedError);
    expect(new MidnightPausedError().message).toBe(MIDNIGHT_PAUSED_TEXT);
    expect(enErrors['app.err.chain.midnightPaused']).toBe(MIDNIGHT_PAUSED_TEXT);
    expect(isMidnightPaused(`MidnightPausedError: ${MIDNIGHT_PAUSED_TEXT}`)).toBe(true);
    expect(isMidnightPaused('Failed to fetch')).toBe(false);
  });
});

describe('how often it is asked', () => {
  const sponsorAnswer = (body: unknown) => {
    const asked: string[] = [];
    const f = ((url: string) => {
      asked.push(url);
      return answer(200, body);
    }) as unknown as typeof fetch;
    return { asked, f };
  };
  const memStorage = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      m,
    };
  };

  it('one reading for every tab: another tab’s answer under a minute old is used, nothing asked', async () => {
    const store = memStorage();
    vi.stubGlobal('localStorage', store);
    // Another tab asked 20 s ago and was told dating is paused.
    store.setItem(
      REACH_SHARED_KEY,
      JSON.stringify({
        at: 80_000,
        sponsor: { reach: 'unreachable', definiteAt: 80_000 },
        relay: { reach: 'unknown' },
      }),
    );
    const { asked, f } = sponsorAnswer({ synced: true });
    const deps = { sponsor: 'https://s.example', now: () => 100_000, fetch: f };
    expect(await checkMidnightReach({ deps })).toBe('unreachable');
    expect(asked).toEqual([]);
    // A minute after that tab asked, this one asks, and shares what it was told.
    expect(await checkMidnightReach({ deps: { ...deps, now: () => 141_000 } })).toBe('ok');
    expect(asked).toHaveLength(1);
    expect(JSON.parse(store.m.get(REACH_SHARED_KEY) ?? '{}')).toMatchObject({
      at: 141_000,
      sponsor: { reach: 'ok', definiteAt: 141_000 },
    });
  });

  it('a shared answer that got no answer at all never lifts a pause', async () => {
    const store = memStorage();
    vi.stubGlobal('localStorage', store);
    const stalled = sponsorAnswer({ synced: false, syncStalled: true });
    expect(await checkMidnightReach({ deps: { sponsor: 'https://s.example', now: () => 0, fetch: stalled.f } })).toBe(
      'unreachable',
    );
    // A new tab heard nothing at all, and shared that.
    store.setItem(
      REACH_SHARED_KEY,
      JSON.stringify({ at: 5_000, sponsor: { reach: 'unknown' }, relay: { reach: 'unknown' } }),
    );
    const quiet = sponsorAnswer({});
    expect(await checkMidnightReach({ deps: { sponsor: 'https://s.example', now: () => 6_000, fetch: quiet.f } })).toBe(
      'unreachable',
    );
  });

  it('after a failed send: asked again, but never sooner than 15 s after the last', async () => {
    const { asked, f } = sponsorAnswer({ synced: true });
    let t = 0;
    const deps = { sponsor: 'https://s.example', now: () => t, fetch: f };
    await checkMidnightReach({ deps });
    t = 10_000;
    await checkMidnightReach({ fresh: true, deps });
    expect(asked).toHaveLength(1);
    t = 16_000;
    await checkMidnightReach({ fresh: true, deps });
    expect(asked).toHaveLength(2);
  });

  it('a hidden tab asks nothing', async () => {
    vi.stubGlobal('document', { visibilityState: 'hidden' });
    const { asked, f } = sponsorAnswer({ synced: true });
    expect(await checkMidnightReach({ deps: { sponsor: 'https://s.example', now: () => 0, fetch: f } })).toBe(
      'unknown',
    );
    expect(asked).toEqual([]);
  });

  it('storage that throws (a private window) only means this tab keeps its own', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    });
    const { f } = sponsorAnswer({ synced: true, syncStalled: true });
    expect(await checkMidnightReach({ deps: { sponsor: 'https://s.example', now: () => 0, fetch: f } })).toBe(
      'unreachable',
    );
  });
});

describe('a saved reading that can’t be trusted', () => {
  const memStorage = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
      m,
    };
  };
  const counting = (body: unknown) => {
    const asked: string[] = [];
    const f = ((url: string) => {
      asked.push(url);
      return answer(200, body);
    }) as unknown as typeof fetch;
    return { asked, f };
  };
  const saved = (at: number, sponsor: { reach: string; definiteAt?: number }) =>
    JSON.stringify({ at, sponsor, relay: { reach: 'unknown' } });
  const NOW = 1_000_000_000;
  const DAY = 86_400_000;

  it('a reading a day in the future (a clock that was ahead): dropped, asked again at once', async () => {
    const store = memStorage();
    vi.stubGlobal('localStorage', store);
    store.setItem(REACH_SHARED_KEY, saved(NOW + DAY, { reach: 'unreachable', definiteAt: NOW + DAY }));
    const { asked, f } = counting({ synced: true });
    expect(await checkMidnightReach({ deps: { sponsor: 'https://s.example', now: () => NOW, fetch: f } })).toBe('ok');
    expect(asked).toHaveLength(1);
    expect(JSON.parse(store.m.get(REACH_SHARED_KEY) ?? '{}')).toMatchObject({ at: NOW, sponsor: { reach: 'ok' } });
  });

  it('a reading a few seconds ahead (two clocks a little apart): taken, not asked again', async () => {
    const store = memStorage();
    vi.stubGlobal('localStorage', store);
    store.setItem(REACH_SHARED_KEY, saved(NOW + 3_000, { reach: 'unreachable', definiteAt: NOW + 3_000 }));
    const { asked, f } = counting({ synced: true });
    expect(await checkMidnightReach({ deps: { sponsor: 'https://s.example', now: () => NOW, fetch: f } })).toBe(
      'unreachable',
    );
    expect(asked).toEqual([]);
  });

  it('a claim slot in the future (another tab’s clock ahead): never blocks asking', async () => {
    const store = memStorage();
    vi.stubGlobal('localStorage', store);
    // Another tab claimed the slot "before asking", with nothing heard yet, an hour ahead.
    store.setItem(REACH_SHARED_KEY, saved(NOW + 3_600_000, { reach: 'unknown' }));
    const { asked, f } = counting({ synced: false, syncStalled: true });
    expect(await checkMidnightReach({ deps: { sponsor: 'https://s.example', now: () => NOW, fetch: f } })).toBe(
      'unreachable',
    );
    expect(asked).toHaveLength(1);
  });

  it('this tab’s own clock going back: its last reading is stale, asked again', async () => {
    const { asked, f } = counting({ synced: true });
    await checkMidnightReach({ deps: { sponsor: 'https://s.example', now: () => NOW, fetch: f } });
    await checkMidnightReach({ deps: { sponsor: 'https://s.example', now: () => NOW - DAY, fetch: f } });
    expect(asked).toHaveLength(2);
  });

  it('a week-old pause, then only answers that say nothing: unknown, so sends go ahead', async () => {
    const store = memStorage();
    vi.stubGlobal('localStorage', store);
    store.setItem(REACH_SHARED_KEY, saved(NOW - 7 * DAY, { reach: 'unreachable', definiteAt: NOW - 7 * DAY }));
    const quiet = (() => Promise.reject(new TypeError('Failed to fetch'))) as typeof fetch;
    expect(await checkMidnightReach({ deps: { sponsor: 'https://s.example', now: () => NOW, fetch: quiet } })).toBe(
      'unknown',
    );
    expect(() => assertNotPaused(false, midnightReach())).not.toThrow();
    // A pause heard 9 minutes ago is still kept through a blip.
    __resetMidnightReachForTests();
    vi.stubGlobal('localStorage', store);
    store.setItem(REACH_SHARED_KEY, saved(NOW - 9 * 60_000, { reach: 'unreachable', definiteAt: NOW - 9 * 60_000 }));
    expect(await checkMidnightReach({ deps: { sponsor: 'https://s.example', now: () => NOW, fetch: quiet } })).toBe(
      'unreachable',
    );
  });

  it('the relay alone saying its upstream is down pauses sends, but not the fee service’s word', async () => {
    const f = ((url: string) =>
      url.endsWith('/alerts')
        ? answer(503, { ok: false, problems: ['upstream-unreachable'] })
        : answer(200, { synced: true })) as unknown as typeof fetch;
    expect(
      await checkMidnightReach({
        deps: { sponsor: 'https://s.example', relayAlerts: 'https://r.example/alerts', now: () => NOW, fetch: f },
      }),
    ).toBe('unreachable');
    expect(feeServiceReach()).toBe('ok');
  });
});

describe('whose word paused it picks the words of a refusal', () => {
  it('the fee service: dating is paused; the relay alone: only sending is', () => {
    expect(pausedActionText(true)).toBe(MIDNIGHT_PAUSED_TEXT);
    expect(pausedActionText(false)).toBe(RELAY_PAUSED_TEXT);
    expect(new MidnightPausedError(false).message).toBe(RELAY_PAUSED_TEXT);
    expect(isMidnightPaused(`MidnightPausedError: ${RELAY_PAUSED_TEXT}`)).toBe(true);
    expect(() => assertNotPaused(false, 'unreachable', 'ok')).toThrow(RELAY_PAUSED_TEXT);
    expect(() => assertNotPaused(false, 'unreachable', 'unknown')).toThrow(RELAY_PAUSED_TEXT);
    expect(() => assertNotPaused(false, 'unreachable', 'unreachable')).toThrow(MIDNIGHT_PAUSED_TEXT);
    expect(enErrors['app.err.chain.relayPaused']).toBe(RELAY_PAUSED_TEXT);
  });

  it('from the two readings: relay down with the fee service ok or silent, or the fee service stalled', async () => {
    const relayDown = (url: string) => url.endsWith('/alerts');
    for (const [sponsorBody, fee] of [
      [{ synced: true }, 'ok'],
      [{ synced: false }, 'unknown'],
      [{ synced: false, syncStalled: true }, 'unreachable'],
    ] as const) {
      __resetMidnightReachForTests();
      const f = ((url: string) =>
        relayDown(url)
          ? answer(503, { ok: false, problems: ['upstream-stale'] })
          : answer(200, sponsorBody)) as unknown as typeof fetch;
      await checkMidnightReach({
        deps: { sponsor: 'https://s.example', relayAlerts: 'https://r.example/alerts', now: () => 1, fetch: f },
      });
      expect(midnightReach()).toBe('unreachable');
      expect(feeServiceReach(), JSON.stringify(sponsorBody)).toBe(fee);
      expect(() => assertNotPaused()).toThrow(fee === 'unreachable' ? MIDNIGHT_PAUSED_TEXT : RELAY_PAUSED_TEXT);
    }
  });
});
