// Light on mobile data (mobile-data review, 3 Dec 2026): the app used to read the holder's whole
// record set every 30 s while open, about 70 to 140 MB an hour for 300 records on prepaid data.
// Now it reads only while on screen and online, waits longer while nothing changes, and sends
// the last answer's tag so an unchanged set comes back as a bodiless 304. These tests hold that,
// and that a change made elsewhere (a lab, a recipient) still shows within a few minutes.
// SPDX-License-Identifier: Apache-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRegistry, type FakeRegistry } from './fixtures/fake-registry';
import { browser, installStorage, type Browser } from './fixtures/browsers';
import { stubWebLocks } from './fixtures/web-locks';
import { nextSyncDelay, SYNC_BASE_MS, SYNC_MAX_MS } from './sync-schedule';

let reg: FakeRegistry;
let win: EventTarget;
let doc: EventTarget & { visibilityState: string };
let nav: { onLine: boolean };
beforeEach(() => {
  vi.unstubAllGlobals();
  installStorage();
  reg = fakeRegistry();
  vi.stubGlobal('fetch', reg.fetch);
  stubWebLocks();
  win = Object.assign(new EventTarget(), { location: new URL('https://veilcore.test/records') });
  doc = Object.assign(new EventTarget(), { visibilityState: 'visible', createElement: () => ({ click() {} }) });
  nav = { onLine: true };
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('navigator', {
    get onLine() {
      return nav.onLine;
    },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ready = (b: Browser): void => {
  b.m.holder.holderKey();
  if (!b.m.vault.vaultKeyIfAny()) b.m.vault.mintVault();
  b.m.vault.markVaultBackedUp();
};
const plant = (b: Browser, name: string) =>
  b.run(async () => {
    const f = {
      nonce: b.m.commitment.newNonce(),
      strainName: name,
      bredBy: 'x',
      dateCreated: '2026-10-01',
      notes: '',
      loggedAt: Date.now(),
    };
    return (await b.m.records.createRecordSaved({ ...f, recordFingerprint: await b.m.commitment.fingerprintRecord(f) }))
      .record;
  });
const realTimeout = globalThis.setTimeout;
/** Let the real async work (crypto, the fake registry) finish: fake timers don't wait for it. */
const drain = () => new Promise<void>((r) => realTimeout(r, 40));
/** Move the clock on in steps, letting each read finish before the next timer is due. */
const pass = async (b: Browser, ms: number, step = 5_000) => {
  for (let t = 0; t < ms; t += step) {
    await b.run(() => vi.advanceTimersByTimeAsync(Math.min(step, ms - t)));
    await drain();
  }
};
const start = async (b: Browser) => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  await b.run(() => b.m.records.startRecordSync());
  await drain();
  await pass(b, 0);
};
const gets = () => reg.sent.filter((r) => r.method === 'GET' && new URL(r.url).pathname === '/api/records');

describe('the tag the registry gives a whole-set answer', () => {
  it('is worked out exactly as Express does (vectors from the etag package, express 5.2.1)', async () => {
    const { weakEtagOf } = await import('./api-store');
    expect(await weakEtagOf('[]')).toBe('W/"2-l9Fw4VUO7kr8CvBlt4zaMCqXZ0w"');
    // Non-ASCII: the length is in bytes, not characters.
    expect(await weakEtagOf('[{"id":"a","sealed":{"kid":"k","box":"ñ✓"}}]')).toBe('W/"2f-IK2cjJLigQKxLSIGZklBBRAvIJA"');
  });
});

describe('reading the set again', () => {
  it('sends the last tag; an unchanged set comes back with no body and the same records', async () => {
    const A = await browser('a');
    await A.run(() => ready(A));
    const rec = await plant(A, 'Pampa Gold');
    await A.run(() => A.m.records.hydrate());
    const n = gets().length;
    await A.run(() => A.m.records.hydrate());
    const last = gets().at(-1)!;
    expect(gets().length).toBe(n + 1);
    const sentHeaders = JSON.parse(last.headers) as Record<string, string>;
    expect(sentHeaders['If-None-Match']).toMatch(/^W\/"[0-9a-f]+-/);
    // Without it a browser may add `Cache-Control: no-cache`, and Express never answers 304 then.
    expect(sentHeaders['Cache-Control']).toBe('max-age=0');
    await A.run(() => {
      expect(A.m.api.lastLoadUnchanged('veilcore.records.v1')).toBe(true);
      expect(A.m.records.getRecord(rec.id)?.strainName).toBe('Pampa Gold');
    });
  });

  it('a change made elsewhere comes back in full, and is shown', async () => {
    const A = await browser('a');
    await A.run(() => ready(A));
    await plant(A, 'First');
    await A.run(() => A.m.records.hydrate());
    // The same holder's second tab adds a record: the registry's set changes.
    const B = await browser('b', {}, 'a');
    const second = await plant(B, 'Second');
    await A.run(() => A.m.records.hydrate());
    await A.run(() => {
      expect(A.m.api.lastLoadUnchanged('veilcore.records.v1')).toBe(false);
      expect(A.m.records.getRecord(second.id)?.strainName).toBe('Second');
    });
  });
});

describe('how often', () => {
  it('waits longer while nothing changes, up to three minutes; back to 30 s on a change', () => {
    let d = SYNC_BASE_MS;
    const seen: number[] = [];
    for (let i = 0; i < 6; i++) seen.push((d = nextSyncDelay(d, true)));
    expect(seen).toEqual([60_000, 120_000, 180_000, 180_000, 180_000, 180_000]);
    expect(SYNC_MAX_MS).toBe(180_000);
    expect(nextSyncDelay(SYNC_MAX_MS, false)).toBe(SYNC_BASE_MS);
  });

  it('an hour open with nothing changing: about 20 reads, each answered with no body, not 120 full sets', async () => {
    const A = await browser('a');
    await A.run(() => ready(A));
    await plant(A, 'One');
    await start(A);
    const before = gets().length;
    await pass(A, 60 * 60_000);
    const reads = gets().length - before;
    expect(reads).toBeGreaterThan(15);
    expect(reads).toBeLessThanOrEqual(25);
    // Every read after the first came back as 304: the registry sent no rows.
    await A.run(() => expect(A.m.api.lastLoadUnchanged('veilcore.records.v1')).toBe(true));
  });

  it('nothing while the tab is hidden or there is no signal; at once when it comes back', async () => {
    const A = await browser('a');
    await A.run(() => ready(A));
    await plant(A, 'One');
    await start(A);
    const at = gets().length;
    doc.visibilityState = 'hidden';
    await A.run(() => doc.dispatchEvent(new Event('visibilitychange')));
    await pass(A, 30 * 60_000, 60_000);
    expect(gets().length).toBe(at);
    doc.visibilityState = 'visible';
    await A.run(() => doc.dispatchEvent(new Event('visibilitychange')));
    await drain();
    expect(gets().length).toBe(at + 1);
    // No signal: nothing is tried, and nothing waits on a timer.
    nav.onLine = false;
    await A.run(() => win.dispatchEvent(new Event('offline')));
    await pass(A, 30 * 60_000, 60_000);
    expect(gets().length).toBe(at + 1);
    nav.onLine = true;
    await A.run(() => win.dispatchEvent(new Event('online')));
    await drain();
    expect(gets().length).toBe(at + 2);
  });

  it('a record a lab or a recipient adds shows within three minutes, however long nothing changed', async () => {
    const A = await browser('a');
    await A.run(() => ready(A));
    await plant(A, 'One');
    await start(A);
    await pass(A, 20 * 60_000); // long since the last change: at the longest wait
    const reads = gets().length;
    // Something lands in the holder's set from elsewhere (here, a row the registry adds).
    const hk = await A.run(() => A.m.holder.holderKeyIfAny()!);
    reg.putLegacy(hk, {
      id: 'VEIL-ELSEWHERE',
      strainName: 'From elsewhere',
      bredBy: 'x',
      dateCreated: '2026-10-01',
      notes: '',
      loggedAt: 1,
      licenseIds: [],
    });
    await pass(A, SYNC_MAX_MS + 5_000);
    await A.run(() => expect(A.m.api.rowStateOf('veilcore.records.v1', 'VEIL-ELSEWHERE')).toBeDefined());
    expect(gets().length).toBeGreaterThan(reads);
  });

  it('a visit to a check page past one wait doesn’t stop sync: reads carry on back on /records', async () => {
    const loc = { pathname: '/records' };
    vi.stubGlobal('location', loc);
    const A = await browser('a');
    await A.run(() => ready(A));
    await plant(A, 'One');
    await start(A);
    // To a check page, which never sends the holder key: no reads there.
    loc.pathname = '/verify/VEIL-0123';
    const before = gets().length;
    await pass(A, 60_000);
    expect(gets().length).toBe(before);
    // Back on an app page (App.tsx calls startRecordSync on every app page).
    loc.pathname = '/records';
    await A.run(() => A.m.records.startRecordSync());
    await pass(A, 10 * 60_000);
    expect(gets().length).toBeGreaterThanOrEqual(before + 4);
  });
});
