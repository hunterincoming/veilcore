// Calls whose sending couldn't be confirmed, after the call itself has ended (pending-calls.ts,
// unconfirmed.ts watchLanding): Midnight's own word decides when one can't land (never this
// browser's clock), the watch slows down after a minute and always ends, a reload goes on
// watching and keeps the same claim from being sent twice, the import's stamp queue stops on
// one, and the time is written in the app's language.
// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CALL_TTL_SECONDS,
  LANDING_GRACE_MS,
  POLL_FAST_MS,
  POLL_SLOW_MS,
  WATCH_FAILURES,
  WatchFailed,
  clockTime,
  couldNotConfirm,
  landingCheck,
  pollIntervalMs,
  watchLanding,
  type Landing,
  type Unconfirmed,
} from './unconfirmed';
import {
  dismissPending,
  notePending,
  outcomeOf,
  pendingAbout,
  pendingCalls,
  resetPendingForTests,
  resumePendingCalls,
  stillPending,
  stillUnchecked as stillUncheckedEn,
  gaveUp as gaveUpEn,
} from './pending-calls';
import { storeUnconfirmedCalls } from '../outbox';
import { heldBy } from '../../components/chain/usePendingCalls';
import { chainProblem } from '../../components/flow/log-flow-state';
import { stampWait } from '../bulk-import';
import { proveDistinctOnChain } from './claims-call';
import { ADDRESS, claimsContractState, standIns } from './test-chain';
import { claimMaterial } from '../claims-input';
import { POTENCY, potency, sealedNumbers } from '../two-record-test-records';
import { errorWords } from '../../i18n/error-words';
import { makeTranslator } from '../../i18n/translate';
import { appDe } from '../../i18n/app/de';
import { appEs } from '../../i18n/app/es';
import { appFr } from '../../i18n/app/fr';
import { appJa } from '../../i18n/app/ja';

const T0 = Date.UTC(2026, 11, 1, 13, 0, 0);
const TX = 'cd'.repeat(32);
const u: Unconfirmed = { identifier: TX, sentAt: T0, ttl: T0 + CALL_TTL_SECONDS * 1000 };

const OTHERS_ALL = [
  makeTranslator('de', appDe),
  makeTranslator('es', appEs),
  makeTranslator('fr', appFr),
  makeTranslator('ja', appJa),
];

/** A clock whose waits pass at once, moving it on; and the waits it was asked for. */
const fakeClock = (start: number) => {
  let t = start;
  const waits: number[] = [];
  return {
    now: () => t,
    sleep: (ms: number) => {
      waits.push(ms);
      t += ms;
      return Promise.resolve();
    },
    waits,
    set: (v: number) => (t = v),
  };
};

/** This browser's storage, as a page sees it across a reload (the module's memory is reset). */
const storage = () => {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  });
  return m;
};

// The clock for the whole file: five minutes after the call was sent, whatever day the tests run.
// Read from the real clock, every test that keeps a call failed a week after T0, when kept calls
// are dropped. A test that needs another time sets it; none goes back to the real clock mid-test.
const NOW = T0 + 5 * 60_000;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  storeUnconfirmedCalls({});
  resetPendingForTests();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  storeUnconfirmedCalls({});
  resetPendingForTests();
});

describe('Midnight decides, not this browser’s clock', () => {
  it('a fast browser clock: past the lifetime by its own reckoning, Midnight’s blocks before it: never "can’t land"', async () => {
    const clock = fakeClock(u.ttl + 30 * 60_000); // half an hour fast
    const check = vi.fn((): Promise<Landing> => Promise.resolve({ landed: false, tipTime: T0 + 5 * 60_000 }));
    await expect(watchLanding(u, check, clock)).rejects.toBeInstanceOf(WatchFailed);
    expect(check).toHaveBeenCalledTimes(1);
  });

  it('"can’t land" once the latest block is past the lifetime and a second look still doesn’t find it', async () => {
    const clock = fakeClock(T0);
    let tip = T0;
    const check = vi.fn((): Promise<Landing> => {
      tip += 60_000;
      return Promise.resolve({ landed: false, tipTime: tip });
    });
    await expect(watchLanding(u, check, clock)).resolves.toBe('cannot-land');
    const ticks = check.mock.calls.length;
    expect(tip).toBeGreaterThan(u.ttl);
    // It lands between the two looks: landed, never "can't".
    let n = 0;
    const late = (): Promise<Landing> =>
      Promise.resolve(++n === 1 ? { landed: false, tipTime: u.ttl + 1 } : { landed: true, tipTime: u.ttl + 2 });
    await expect(watchLanding(u, late, fakeClock(T0))).resolves.toBe('landed');
    expect(ticks).toBeGreaterThan(2);
  });

  it('a block exactly at the lifetime is not past it', async () => {
    const check = (): Promise<Landing> => Promise.resolve({ landed: false, tipTime: u.ttl });
    await expect(watchLanding(u, check, fakeClock(T0))).rejects.toBeInstanceOf(WatchFailed);
  });

  it('a dropped look is tried again; only WATCH_FAILURES in a row end the watch', async () => {
    let n = 0;
    const flaky = (): Promise<Landing> => {
      n += 1;
      if (n % 2) return Promise.reject(new Error('Failed to fetch'));
      return Promise.resolve({ landed: n > 6, tipTime: T0 });
    };
    await expect(watchLanding(u, flaky, fakeClock(T0))).resolves.toBe('landed');
    const down = vi.fn((): Promise<Landing> => Promise.reject(new Error('Failed to fetch')));
    await expect(watchLanding(u, down, fakeClock(T0))).rejects.toThrow('Midnight couldn’t be checked.');
    expect(down).toHaveBeenCalledTimes(WATCH_FAILURES);
  });
});

describe('polling backs off, and the watch is bounded', () => {
  it('every second for the first minute, then every 12 seconds, and it ends at the lifetime plus grace', async () => {
    expect(pollIntervalMs(0)).toBe(POLL_FAST_MS);
    expect(pollIntervalMs(59_999)).toBe(POLL_FAST_MS);
    expect(pollIntervalMs(60_000)).toBe(POLL_SLOW_MS);
    expect(POLL_SLOW_MS).toBeGreaterThanOrEqual(10_000);
    expect(POLL_SLOW_MS).toBeLessThanOrEqual(15_000);
    const clock = fakeClock(T0);
    const check = vi.fn((): Promise<Landing> => Promise.resolve({ landed: false, tipTime: T0 }));
    await expect(watchLanding(u, check, clock)).rejects.toBeInstanceOf(WatchFailed);
    expect(clock.now()).toBeLessThan(u.ttl + LANDING_GRACE_MS + POLL_SLOW_MS);
    expect(clock.waits.slice(0, 60).every((w) => w === POLL_FAST_MS)).toBe(true);
    expect(clock.waits.slice(61).every((w) => w === POLL_SLOW_MS)).toBe(true);
    // A 62-minute watch: about 370 looks, not 3,700.
    expect(check.mock.calls.length).toBeLessThan(400);
  });

  it('asks the indexer for the transaction and its latest block, in one look', async () => {
    const fetchFn = vi.fn((url: string, init: RequestInit) =>
      Promise.resolve(
        new Response(JSON.stringify({ data: { transactions: [], block: { timestamp: 1_790_000_000 } } }), {
          status: 200,
          headers: { 'x-url': url, 'x-method': String(init.method) },
        }),
      ),
    );
    const seen = await landingCheck('https://relay.test/indexer', fetchFn as never)(TX);
    expect(seen).toEqual({ landed: false, tipTime: 1_790_000_000_000 });
    const body = JSON.parse(fetchFn.mock.calls[0][1].body as string) as { query: string; variables: unknown };
    expect(fetchFn.mock.calls[0][0]).toBe('https://relay.test/indexer');
    expect(fetchFn.mock.calls[0][1].method).toBe('POST');
    expect(body.variables).toEqual({ offset: { identifier: TX } });
    expect(body.query).toMatch(/transactions\(offset: \$offset\)/);
    expect(body.query).toMatch(/block \{ timestamp \}/);
    // What a late-found call is judged by: its result and the contract it acted on.
    expect(body.query).toMatch(/\.\.\. on RegularTransaction \{ transactionResult \{ status \} \}/);
    expect(body.query).toMatch(/contractActions \{ address \}/);
    const refused = () =>
      Promise.resolve(new Response(JSON.stringify({ errors: [{ message: 'no' }] }), { status: 200 }));
    await expect(landingCheck('https://relay.test/indexer', refused as never)(TX)).rejects.toThrow();
  });
});

describe('a reload goes on watching, and the same claim isn’t sent twice meanwhile', () => {
  const twoRecords = async () => {
    const a = await sealedNumbers(POTENCY, potency(210n, 11400n));
    const b = await sealedNumbers(POTENCY, potency(300n, 11400n));
    return Promise.all([claimMaterial(a as never), claimMaterial(b as never)]);
  };

  it('kept in the browser’s storage; after a reload the claim is refused with nothing sent, until Midnight says it can’t land', async () => {
    const kept = storage();
    // The browser's clock is ten minutes after the call was sent, whatever day the test runs:
    // read from the real clock, this failed from the moment the real time passed the call's lifetime.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(T0 + 10 * 60_000);
    notePending({ ...u, contract: 'claims', about: ['rec-a', 'rec-b'] });
    expect([...kept.keys()]).toEqual(['veilcore.outbox-unconfirmed.v1']);
    // The reload: this page's memory is gone; the browser's storage isn't.
    resetPendingForTests();
    expect(pendingAbout(['rec-b'], 'claims')?.identifier).toBe(TX);
    expect(pendingAbout(['rec-b'], 'main')).toBeUndefined();
    expect(pendingAbout(['rec-c'])).toBeUndefined();

    const r = standIns(await claimsContractState(), { claims: true, era: 'v9' });
    const posts: string[] = [];
    const inner = r.deps.fetch;
    const fetch = ((input: string, init?: RequestInit) => {
      if (String(input).includes('/sponsor')) posts.push(String(input));
      return inner(input, init);
    }) as typeof globalThis.fetch;
    const [ma, mb] = await twoRecords();
    const go = () =>
      proveDistinctOnChain(ma, mb, { deps: { ...r.deps, fetch }, contract: ADDRESS, about: ['rec-a', 'rec-b'] });
    await expect(go()).rejects.toThrow(stillPending(u, clockTime(u.ttl)));
    expect(posts).toHaveLength(0);

    // Resumed: Midnight's latest block is past its lifetime, and it isn't there.
    const clock = fakeClock(T0 + 10 * 60_000);
    await resumePendingCalls(() => Promise.resolve({ landed: false, tipTime: u.ttl + 60_000 }), clock).done;
    expect(pendingCalls()).toEqual({});
    expect(outcomeOf(TX)?.outcome).toBe('cannot-land');
    // The screen that said "couldn't confirm" now says it can be tried again.
    const said = chainProblem(couldNotConfirm(u));
    expect(said.retry).toBe(true);
    expect(said.text).toMatch(/^It hadn’t reached Midnight by .+, and it can’t any more/);
    await expect(go()).resolves.toMatchObject({ circuit: 'proveDistinct' });
  });

  it('resumed and it landed after all: kept as landed to say so, not held, until dismissed', async () => {
    storage();
    notePending({ ...u, contract: 'claims', address: 'c1'.repeat(32), about: ['rec-a'] });
    resetPendingForTests();
    const ok: Landing = {
      landed: true,
      tipTime: T0,
      tx: { hash: 'ab'.repeat(32), height: 9, status: 'SUCCESS', contracts: ['c1'.repeat(32)] },
    };
    await resumePendingCalls(() => Promise.resolve(ok), fakeClock(T0)).done;
    expect(pendingCalls()[TX]?.state).toBe('landed');
    expect(pendingAbout(['rec-a'])).toBeUndefined();
    expect(chainProblem(couldNotConfirm(u))).toEqual({
      text: `It reached Midnight after all (transaction ${TX}), so it went through. There’s no need to send it again.`,
      retry: false,
    });
    dismissPending(TX);
    expect(pendingCalls()).toEqual({});
  });

  it('Midnight can’t be asked: still held, and asked again a minute later', async () => {
    storage();
    notePending({ ...u, contract: 'claims', about: ['rec-a'] });
    const clock = fakeClock(u.ttl + 5 * 60_000);
    let n = 0;
    const check = (): Promise<Landing> => {
      n += 1;
      if (n <= WATCH_FAILURES) return Promise.reject(new Error('Failed to fetch'));
      return Promise.resolve({ landed: false, tipTime: u.ttl + 60_000 });
    };
    await resumePendingCalls(check, { ...clock, recheckMs: 60_000 }).done;
    expect(clock.waits).toContain(60_000);
    expect(pendingCalls()).toEqual({});
  });
});

describe('the button stays off while it may still land (useChainCall, useKeyStamp)', () => {
  it('held by the call its "couldn’t confirm" names, until Midnight answers', async () => {
    storage();
    notePending({ ...u, contract: 'main', about: [] });
    const error = couldNotConfirm(u);
    expect(heldBy(error, pendingCalls())?.identifier).toBe(TX);
    expect(heldBy(`Error: ${error}`, pendingCalls())?.identifier).toBe(TX);
    expect(heldBy('Something else went wrong.', pendingCalls())).toBeUndefined();
    expect(heldBy(undefined, pendingCalls())).toBeUndefined();
    // Past the shown time by this browser's clock, but Midnight not asked yet: still held.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(u.ttl + 10 * 60_000);
    expect(heldBy(error, pendingCalls())).toBeDefined();
    await resumePendingCalls(
      () => Promise.resolve({ landed: false, tipTime: u.ttl + 1 }),
      fakeClock(u.ttl + 10 * 60_000),
    ).done;
    expect(heldBy(error, pendingCalls())).toBeUndefined();
  });
});

describe('the import’s key stamp queue', () => {
  it('stops on "couldn’t confirm", with no pause to retry after, holding its transaction', () => {
    const now = T0;
    const s = stampWait(new Error(couldNotConfirm(u)), now);
    expect(s).toEqual({ stopped: couldNotConfirm(u), holdTx: TX });
    expect(s.pauseUntil).toBeUndefined();
    const again = stampWait(new Error(stillPending(u, clockTime(u.ttl))), now);
    expect(again.holdTx).toBe(TX);
    expect(again.pauseUntil).toBeUndefined();
    // Anything else still waits and goes on by itself, as before.
    expect(stampWait(new Error('Something else'), now).pauseUntil).toBe(now + 5 * 60_000);
  });
});

describe('words', () => {
  const OTHERS = [
    makeTranslator('de', appDe),
    makeTranslator('es', appEs),
    makeTranslator('fr', appFr),
    makeTranslator('ja', appJa),
  ];

  it('the time is written in the app’s chosen language, not the browser’s', () => {
    const at = Date.UTC(2026, 11, 1, 14, 5, 0);
    const local = new Date(at);
    const hm = `${String(local.getHours()).padStart(2, '0')}:${String(local.getMinutes()).padStart(2, '0')}`;
    expect(clockTime(at, 'en')).toBe(local.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' }));
    expect(clockTime(at, 'en')).toMatch(/[AP]M$/);
    expect(clockTime(at, 'de')).toBe(hm);
    expect(clockTime(at, 'ja')).toBe(hm);
    // With no language given: the one the app shows (<html lang>), whatever the browser's.
    vi.stubGlobal('document', { documentElement: { lang: 'ja' } });
    expect(clockTime(at)).toBe(clockTime(at, 'ja'));
    vi.stubGlobal('document', { documentElement: { lang: 'fr' } });
    expect(couldNotConfirm(u)).toContain(`Don’t try again before ${clockTime(u.ttl, 'fr')}:`);
  });

  it('"still pending" and "landed after all" in every language, with the time and transaction kept', () => {
    const time = clockTime(u.ttl, 'en');
    for (const tr of OTHERS) {
      expect(errorWords(new Error(stillPending(u, time)), tr), tr.lang).toBe(
        tr.t('app.err.chain.stillPending', { tx: TX, time }),
      );
      expect(chainProblem(stillPending(u, time), tr), tr.lang).toEqual({
        text: tr.t('app.err.chain.stillPending', { tx: TX, time }),
        retry: false,
      });
      expect(tr.t('app.err.chain.landedAfterAll', { tx: TX }), tr.lang).toContain(TX);
      expect(tr.t('app.err.chain.landedAfterAll', { tx: TX }), tr.lang).not.toBe(
        makeTranslator('en', {}).t('app.err.chain.landedAfterAll', { tx: TX }),
      );
    }
  });
});

describe('review round 1 of #283', () => {
  const DAY = 24 * 3600_000;

  it('the call’s own watch fails: the screens are woken, the once-a-minute check runs, and the hold ends on Midnight’s answer', async () => {
    storage();
    const { watchUnconfirmed, onPendingCallsChange, pendingGeneration } = await import('./pending-calls');
    const before = pendingGeneration();
    // What usePendingCalls does on each change: start the check for what isn't watched.
    let resumed: Promise<void> | undefined;
    let midnightUp = false;
    const check = (): Promise<Landing> =>
      midnightUp
        ? Promise.resolve({ landed: false, tipTime: u.ttl + 60_000 })
        : Promise.reject(new Error('Failed to fetch'));
    const off = onPendingCallsChange(() => {
      if (pendingCalls()[TX]?.state === 'checking') resumed ??= resumePendingCalls(check, fakeClock(T0)).done;
    });
    try {
      await expect(watchUnconfirmed(u, { contract: 'main', about: ['rec-a'] }, check, fakeClock(T0))).rejects.toThrow(
        /^We couldn’t confirm whether this went through/,
      );
      expect(pendingGeneration()).toBeGreaterThan(before);
      expect(heldBy(couldNotConfirm(u), pendingCalls())).toBeDefined();
      midnightUp = true;
      expect(resumed).toBeDefined();
      await resumed;
      expect(heldBy(couldNotConfirm(u), pendingCalls())).toBeUndefined();
      expect(chainProblem(couldNotConfirm(u)).retry).toBe(true);
    } finally {
      off();
    }
  });

  it('past its time and Midnight still can’t be asked: plain words; after a day the block is dropped with a note', async () => {
    storage();
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(u.ttl + 10 * 60_000);
      notePending({ ...u, contract: 'main', about: ['rec-a'] });
      const said = chainProblem(couldNotConfirm(u));
      expect(said).toEqual({
        text: `We still can’t reach Midnight to check whether this went through (transaction ${TX}). This page checks again every minute and turns the button back on as soon as Midnight answers, so you can leave and come back later. If Midnight still can’t be checked a day after it was sent, this page stops waiting and says so.`,
        retry: false,
      });
      // A day after it was sent, still unchecked: no longer held, and said plainly with its transaction.
      vi.setSystemTime(u.sentAt + DAY + 1);
      const clock = fakeClock(u.sentAt + DAY + 1);
      await resumePendingCalls(() => Promise.reject(new Error('Failed to fetch')), clock).done;
      expect(pendingCalls()[TX]?.state).toBe('unknown');
      expect(pendingAbout(['rec-a'])).toBeUndefined();
      expect(heldBy(couldNotConfirm(u), pendingCalls())).toBeUndefined();
      expect(chainProblem(couldNotConfirm(u))).toEqual({
        text: `Midnight couldn’t be checked for a day, so this page has stopped waiting. This may or may not have gone out: look up transaction ${TX} on a Midnight explorer before you send it again.`,
        retry: true,
      });
      dismissPending(TX);
      expect(pendingCalls()).toEqual({});
    } finally {
      vi.useRealTimers();
    }
  });

  it('re-checking stops at a day: a check that never answers is not asked forever', async () => {
    storage();
    notePending({ ...u, contract: 'claims', about: ['rec-a'] });
    const clock = fakeClock(T0);
    const check = vi.fn((): Promise<Landing> => Promise.reject(new Error('Failed to fetch')));
    await resumePendingCalls(check, clock).done;
    expect(clock.now() - T0).toBeGreaterThanOrEqual(DAY);
    expect(clock.now() - T0).toBeLessThan(DAY + 10 * 60_000);
    expect(pendingCalls()[TX]?.state).toBe('unknown');
  });

  it('"still pending" holds a key stamp without using up its tries, and Midnight’s "can’t land" lets it go again', async () => {
    storage();
    const ks = await import('./key-stamp');
    const refusal = stillPending(u, clockTime(u.ttl));
    expect(ks.stampVerdict(refusal, 1)).toEqual({ kind: 'sent' });
    expect(ks.stampVerdict(`Error: ${refusal}`, 1)).toEqual({ kind: 'sent' });
    ks.noteStampFailure('rec-s', 'Something else went wrong.', { now: T0 });
    expect(ks.stampRetries()['rec-s'].tries).toBe(1);
    ks.noteStampFailure('rec-s', refusal, { now: T0 });
    expect(ks.stampRetries()['rec-s']).toMatchObject({ tries: 1, stopped: 'sent' });
    // Its own stamp: "couldn't confirm" stops it as may-have-gone-out; Midnight then says it can't land.
    ks.noteStampFailure('rec-t', couldNotConfirm(u), { now: T0 });
    expect(ks.stampRetries()['rec-t'].stopped).toBe('sent');
    notePending({ ...u, contract: 'main', about: ['rec-t', 'rec-s'] });
    await resumePendingCalls(() => Promise.resolve({ landed: false, tipTime: u.ttl + 1 }), fakeClock(T0)).done;
    for (const id of ['rec-t', 'rec-s']) {
      const e = ks.stampRetries()[id];
      expect(e.stopped, id).toBeUndefined();
      expect(e.nextAt, id).toBeDefined();
      expect(e.lastError, id).toMatch(/^It hadn’t reached Midnight by .+, and it can’t any more/);
    }
    // The log screen's words for it now offer the retry its button gives.
    const { stampProblem } = await import('../../components/flow/log-flow-state');
    expect(stampProblem(ks.stampRetries()['rec-t'].lastError).retry).toBe(true);
    expect(ks.stampRetries()['rec-s'].tries).toBe(1);
  });

  it('the new words in every language', () => {
    for (const tr of OTHERS_ALL) {
      for (const [key, en] of [
        ['app.err.chain.stillUnchecked', stillUncheckedEn],
        ['app.err.chain.gaveUp', gaveUpEn],
      ] as const) {
        const said = errorWords(new Error(en(TX)), tr);
        expect(said, `${tr.lang} ${key}`).toBe(tr.t(key, { tx: TX }));
        expect(said, `${tr.lang} ${key}`).toContain(TX);
        expect(said, `${tr.lang} ${key}`).not.toBe(en(TX));
      }
    }
  });
});

describe('review round 2 of #283', () => {
  const DAY = 24 * 3600_000;

  it('after the day’s give-up, a stopped date stamp gets a working Try now, and no past "don’t try before"', async () => {
    storage();
    const ks = await import('./key-stamp');
    ks.noteStampFailure('rec-g', couldNotConfirm(u), { now: T0 });
    notePending({ ...u, contract: 'main', about: ['rec-g'] });
    await resumePendingCalls(() => Promise.reject(new Error('Failed to fetch')), fakeClock(u.sentAt + DAY + 1)).done;
    const e = ks.stampRetries()['rec-g'];
    expect(e.stopped).toBeUndefined();
    expect(e.nextAt).toBeDefined();
    expect(e.lastError).toMatch(/^Midnight couldn’t be checked for a day/);
    // After a reload (this page's memory gone) and the note closed, the words are still that.
    resetPendingForTests();
    dismissPending(TX);
    const { stampProblem } = await import('../../components/flow/log-flow-state');
    const said = stampProblem(e.lastError);
    expect(said.retry).toBe(true);
    expect(said.text).not.toMatch(/Don’t try again before/);
  });

  it('holds only the same kind of action on the same record or claim', () => {
    storage();
    notePending({ ...u, contract: 'main', about: ['pair:rec-a'] });
    expect(pendingAbout(['prove:rec-a'], 'main')).toBeUndefined();
    expect(pendingAbout(['family:rec-a'], 'main')).toBeUndefined();
    expect(pendingAbout(['pair:rec-a'], 'main')).toBeDefined();
    storeUnconfirmedCalls({});
    notePending({ ...u, contract: 'main', about: ['lender-claim:c1'] });
    expect(pendingAbout(['lender-claim:c2'], 'main')).toBeUndefined();
    expect(pendingAbout(['lender-anchor'], 'main')).toBeUndefined();
    expect(pendingAbout(['lender-claim:c1'], 'main')).toBeDefined();
  });

  it('in the source: each screen names its kind of action, and lender rows hold per claim', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const src = (f: string) => fs.readFileSync(path.join(import.meta.dirname, '../../components', f), 'utf8');
    expect(src('flow/ProvePage.tsx')).toContain('about: [`prove:${recordId}`]');
    expect(src('chain/ProveOwnershipPanel.tsx')).toContain('about: [`prove:${recordId}`]');
    expect(src('chain/FamilyOnChain.tsx')).toContain('about: [`family:${record.id}`]');
    expect(src('chain/PairDnaOnChainPanel.tsx')).toContain('about: [`pair:${recordId}`]');
    const lender = src('licensing/LenderPage.tsx');
    expect(lender).not.toMatch(/'lender'\]/);
    expect(lender.match(/about: rowAbout\(c\.claim\)/g)).toHaveLength(3);
    for (const f of ['flow/ProvePage.tsx', 'chain/ProveOwnershipPanel.tsx', 'licensing/LicenseProof.tsx'])
      expect(src(f), f).toContain("receipt: { kind: 'answer' }");
  });

  it('re-checks keep the slow interval (never a second-by-second burst), and a tab’s looks are capped per day', async () => {
    storage();
    const { looksToday, MAX_LOOKS_PER_DAY } = await import('./pending-calls');
    notePending({ ...u, contract: 'main', about: ['rec-a'] });
    const clock = fakeClock(T0 + 5 * 60_000);
    await resumePendingCalls(() => Promise.resolve({ landed: false, tipTime: T0 }), clock).done;
    expect(clock.waits.length).toBeGreaterThan(10);
    expect(clock.waits.every((w) => w >= POLL_SLOW_MS)).toBe(true);
    expect(clock.waits.some((w) => w === POLL_FAST_MS)).toBe(false);
    expect(looksToday()).toBeLessThanOrEqual(MAX_LOOKS_PER_DAY);
    // A day's worth with the tip stalled: about 300 in the hour it can land, then one a minute.
    expect(looksToday()).toBeLessThan(2000);
    expect(pendingCalls()[TX]?.state).toBe('unknown');
  });

  it('past the cap, a look fails without asking Midnight', async () => {
    storage();
    const { MAX_LOOKS_PER_DAY, setLooksForTests, watchUnconfirmed } = await import('./pending-calls');
    let asked = 0;
    const check = (): Promise<Landing> => {
      asked += 1;
      return Promise.resolve({ landed: true, tipTime: T0 });
    };
    setLooksForTests(MAX_LOOKS_PER_DAY, T0);
    await expect(watchUnconfirmed(u, { contract: 'main', about: ['rec-b'] }, check, fakeClock(T0))).rejects.toThrow(
      /^We couldn’t confirm/,
    );
    expect(asked).toBe(0);
    // The next day, it asks again.
    await expect(
      watchUnconfirmed(u, { contract: 'main', about: ['rec-b'] }, check, fakeClock(T0 + DAY)),
    ).resolves.toBeUndefined();
    expect(asked).toBe(1);
  });
});

// Review of #289, N1: a failed write of the list (storage full) must not make this page forget a
// call that may still land, even while an older list is still stored.
describe('storage full when a call is added', () => {
  it('the page still holds the new call, and the older ones', () => {
    const kept = storage();
    const older = { ...u, identifier: 'ef'.repeat(33) };
    notePending({ ...older, contract: 'claims', about: ['rec-old'] });
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError');
      },
      removeItem: (k: string) => void kept.delete(k),
    });
    notePending({ ...u, contract: 'claims', about: ['rec-new'] });
    expect(pendingAbout(['rec-new'], 'claims')?.identifier).toBe(TX);
    expect(pendingAbout(['rec-old'], 'claims')?.identifier).toBe(older.identifier);
    // Only the older list is saved; the new call lives in this page until a write succeeds.
    expect(Object.keys(JSON.parse(kept.get('veilcore.outbox-unconfirmed.v1')!) as object)).toEqual([older.identifier]);
    // Room again: the next write saves both.
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
      removeItem: (k: string) => void kept.delete(k),
    });
    dismissPending('nothing-like-this');
    notePending({ ...u, identifier: 'aa'.repeat(33), contract: 'claims', about: ['rec-3'] });
    expect(Object.keys(JSON.parse(kept.get('veilcore.outbox-unconfirmed.v1')!) as object).sort()).toEqual(
      ['aa'.repeat(33), older.identifier, TX].sort(),
    );
  });
});

// Review of #289, B3: this page's unsaved changes never hide or erase a call another tab saved.
// Every write applies only this page's changes over the list as stored at that moment.
describe('two tabs, storage full for one write', () => {
  const KEY = 'veilcore.outbox-unconfirmed.v1';
  const shared = () => {
    const kept = new Map<string, string>();
    const state = { full: false };
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (state.full) throw new DOMException('full', 'QuotaExceededError');
        kept.set(k, v);
      },
      removeItem: (k: string) => void kept.delete(k),
    });
    return { kept, state, ids: () => Object.keys(JSON.parse(kept.get(KEY) ?? '{}') as object).sort() };
  };
  const AA = 'aa'.repeat(33);
  const BB = 'bb'.repeat(33);
  const CC = 'cc'.repeat(33);
  const call = (identifier: string, about: string) => ({
    ...u,
    identifier,
    contract: 'claims' as const,
    about: [about],
  });
  /** Another tab: the same storage, its own memory. */
  const otherTab = async () => {
    vi.resetModules();
    return import('./pending-calls');
  };

  it('A’s write fails, B saves bb, A saves cc: storage has aa, bb and cc, and bb is held everywhere', async () => {
    const s = shared();
    s.state.full = true;
    notePending(call(AA, 'REC-A')); // tab A: refused, kept as an unsaved change
    s.state.full = false;
    const b = await otherTab();
    b.notePending(call(BB, 'REC-B')); // tab B: saved
    expect(s.ids()).toEqual([BB]);
    // Tab A sees B's call, and still holds its own.
    expect(pendingAbout(['REC-B'], 'claims')?.identifier).toBe(BB);
    expect(pendingAbout(['REC-A'], 'claims')?.identifier).toBe(AA);
    notePending(call(CC, 'REC-C')); // tab A, with room
    expect(s.ids()).toEqual([AA, BB, CC]);
    expect(b.pendingAbout(['REC-B'], 'claims')?.identifier).toBe(BB);
    expect(pendingAbout(['REC-B'], 'claims')?.identifier).toBe(BB);
    // A reload has all three from storage alone.
    const reloaded = await otherTab();
    for (const [id, about] of [
      [AA, 'REC-A'],
      [BB, 'REC-B'],
      [CC, 'REC-C'],
    ])
      expect(reloaded.pendingAbout([about], 'claims')?.identifier).toBe(id);
  });

  it('A lets a call go while full, B saves another: A’s next write removes only A’s, keeps B’s', async () => {
    const s = shared();
    const A2 = 'a2'.repeat(33);
    notePending(call(AA, 'REC-A'));
    notePending(call(A2, 'REC-A2'));
    s.state.full = true;
    dismissPending(AA); // tab A: refused; A no longer holds it, storage still does
    expect(pendingAbout(['REC-A'], 'claims')).toBeUndefined();
    expect(s.ids()).toEqual([A2, AA].sort());
    s.state.full = false;
    const b = await otherTab();
    b.notePending(call(BB, 'REC-B'));
    notePending(call(CC, 'REC-C')); // tab A, with room
    expect(s.ids()).toEqual([A2, BB, CC].sort());
    expect(b.pendingAbout(['REC-B'], 'claims')?.identifier).toBe(BB);
  });

  it('every write path goes through the merge: no tab writes the list from its own copy', () => {
    // notePending, settle and dismissPending all write via write() -> storeUnconfirmedCalls, which
    // reads storage at the moment of writing (outbox.ts). Checked in the source, so a new path can't
    // bypass it unnoticed.
    const src = readFileSync(new URL('./pending-calls.ts', import.meta.url), 'utf8');
    expect(src.match(/storeUnconfirmedCalls\(/g)).toHaveLength(1);
    expect(src).not.toMatch(/localStorage/);
    const outbox = readFileSync(new URL('../outbox.ts', import.meta.url), 'utf8');
    expect(outbox.match(/localStorage\.setItem\(UNCONFIRMED/g)).toHaveLength(1);
  });
});
