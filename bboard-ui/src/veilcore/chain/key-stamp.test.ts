// The key date stamp, tried again by itself (key-stamp.ts, stamp-background.ts), and the
// proving worker's Trusted Types policy (prover.ts): the cause of every "The date stamp didn't
// go through" on the test site until 17 Oct 2026.
// SPDX-License-Identifier: Apache-2.0

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BACKGROUND_RETRY_MS,
  QUICK_RETRY_MS,
  clearStampRetry,
  LEAVE_GIVE_UP_MS,
  PAGE_LEAVING_TEXT,
  PageLeavingError,
  RELOAD_HANDOFF_KEY,
  RELOAD_HANDOFF_MS,
  takeStampReloadHandoff,
  noteStampFailure,
  onLeavingChange,
  pageLeaving,
  reloadToRetryStamp,
  retryStampNow,
  stampKey,
  stampRetries,
  stampVerdict,
} from './key-stamp';
import { dueStamps, holdStamp } from './stamp-background';
import { PROVER_POLICY, proverScriptUrl } from './prover';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});

describe('what happens after a failed key date stamp', () => {
  it('one that may have gone out is never sent again by itself', () => {
    expect(stampVerdict('Lost contact with the network. The transaction WAS sent (abc); check it…', 1).kind).toBe(
      'sent',
    );
    expect(
      stampVerdict('The transaction may or may not have been sent. Check the network before trying again.', 1).kind,
    ).toBe('sent');
  });

  it('one this site can never make is not tried again by itself', () => {
    for (const e of [
      'The contract on the network is not the one this site was built for. Nothing was sent.',
      'This site’s proving files are not the ones the contract on the network uses. Nothing was sent.',
      'This plant’s key isn’t in this browser. Get it back from your backup file: a new key wouldn’t match the sealed record.',
    ])
      expect(stampVerdict(e, 1).kind, e).toBe('cannot');
  });

  it('anything else is tried again, sooner then later, and never before the fee service said', () => {
    const net = 'Could not reach the Midnight network or the sponsor. Nothing was sent. Try again in a few minutes.';
    expect(stampVerdict(net, 1)).toEqual({ kind: 'retry', afterMs: QUICK_RETRY_MS[0] });
    expect(stampVerdict(net, 3)).toEqual({ kind: 'retry', afterMs: QUICK_RETRY_MS[2] });
    // The prover refused by the browser (the 17 Oct cause): a fixed site makes it work again.
    expect(stampVerdict("The prover could not start in this browser: Failed to construct 'Worker'", 1).kind).toBe(
      'retry',
    );
    // The fee service's own waits.
    expect(stampVerdict('busy (try again in about 2 min)', 1)).toEqual({ kind: 'retry', afterMs: 120_000 });
    expect(
      stampVerdict('x', 1, 600).kind === 'retry' && (stampVerdict('x', 1, 600) as { afterMs: number }).afterMs,
    ).toBe(600_000);
    expect(
      (stampVerdict('Your network has used this hour’s free transactions. Try later.', 1) as { afterMs: number })
        .afterMs,
    ).toBe(3_600_000);
    expect(
      (stampVerdict('This browser has used today’s free anchor calls. Try tomorrow.', 1) as { afterMs: number })
        .afterMs,
    ).toBe(6 * 3_600_000);
  });

  it('remembers each failure: quick tries on the screen, then the background’s longer schedule, then waits for the person', () => {
    const t0 = 1_000_000;
    const e = 'Failed to fetch';
    let entry = noteStampFailure('VEIL-A', e, { now: t0 });
    expect(entry).toMatchObject({ tries: 1, nextAt: t0 + QUICK_RETRY_MS[0], lastError: e });
    for (let i = 2; i <= QUICK_RETRY_MS.length; i++) entry = noteStampFailure('VEIL-A', e, { now: t0 });
    expect(entry.nextAt).toBe(t0 + QUICK_RETRY_MS[QUICK_RETRY_MS.length - 1]);
    entry = noteStampFailure('VEIL-A', e, { now: t0 });
    expect(entry.nextAt).toBe(t0 + BACKGROUND_RETRY_MS[0]);
    // A background try goes on the background schedule straight away.
    expect(noteStampFailure('VEIL-B', e, { now: t0, background: true }).nextAt).toBe(t0 + BACKGROUND_RETRY_MS[0]);
    for (let i = 0; i < 20; i++) entry = noteStampFailure('VEIL-A', e, { now: t0 });
    expect(entry.nextAt).toBeUndefined();
    // "Try now" makes it due at once and lifts a stop; a stamp that lands clears it.
    retryStampNow('VEIL-A', t0 + 5);
    expect(stampRetries()['VEIL-A'].nextAt).toBe(t0 + 5);
    clearStampRetry('VEIL-A');
    expect(stampRetries()['VEIL-A']).toBeUndefined();
    expect(noteStampFailure('VEIL-C', 'The transaction WAS sent (x)', { now: t0 })).toMatchObject({ stopped: 'sent' });
  });

  it('the background tries only due, unstopped stamps of records whose keys are here, and never one a screen holds', () => {
    const now = 5_000_000;
    const all = {
      due: { tries: 4, nextAt: now - 1, lastError: 'x', lastAt: 0 },
      later: { tries: 4, nextAt: now + 60_000, lastError: 'x', lastAt: 0 },
      sent: { tries: 1, lastError: 'x', lastAt: 0, stopped: 'sent' as const },
      stamped: { tries: 1, nextAt: now - 1, lastError: 'x', lastAt: 0 },
      held: { tries: 1, nextAt: now - 2, lastError: 'x', lastAt: 0 },
    };
    const keys = (id: string) => (id === 'stamped' ? 'stamped' : 'waiting');
    const release = holdStamp('held');
    expect(dueStamps(all, now, keys)).toEqual(['due']);
    release();
    expect(dueStamps(all, now, keys)).toEqual(['held', 'due']);
  });
});

describe('the proving worker under the site’s Trusted Types rule', () => {
  it('goes through the one policy the CSP names, which lets through only the bundled worker on this site', () => {
    const made: { name: string; rules: { createScriptURL: (u: string) => string } }[] = [];
    const tt = {
      createPolicy: (name: string, rules: { createScriptURL: (u: string) => string }) => {
        made.push({ name, rules });
        return { createScriptURL: (u: string) => ({ trusted: rules.createScriptURL(u) }) };
      },
    };
    const base = 'https://test.veilcore.org/new';
    const url = proverScriptUrl(base, tt) as { trusted: string };
    expect(made).toHaveLength(1);
    expect(made[0].name).toBe(PROVER_POLICY);
    expect(url.trusted.startsWith('https://test.veilcore.org/')).toBe(true);
    expect(url.trusted).toMatch(/prover\.worker/);
    // Anything else is refused by the policy.
    expect(() => made[0].rules.createScriptURL('https://evil.example/prover.worker.js')).toThrow(
      /Not the proving worker/,
    );
    expect(() => made[0].rules.createScriptURL('https://test.veilcore.org/assets/other.js')).toThrow();
    // Made once: a second call reuses it (a second createPolicy with one name throws in a browser).
    proverScriptUrl(base, tt);
    expect(made).toHaveLength(1);
  });

  it('is a plain address where the browser has no Trusted Types', () => {
    expect(proverScriptUrl('https://test.veilcore.org/', undefined)).toMatch(
      /^https:\/\/test\.veilcore\.org\/.*prover\.worker/,
    );
  });
});

describe('“Reload and try again” after a stamp stopped on a contract or proving files that don’t match', () => {
  const MISMATCH = 'This site’s proving files are not the ones the contract on the network uses. Nothing was sent.';
  const keys = () => 'waiting' as const;
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    // Whatever a test left, this page is no longer being left once the wait is over.
    vi.advanceTimersByTime(LEAVE_GIVE_UP_MS);
    vi.useRealTimers();
  });

  it('lifts the stop, makes it due now, and loads the record’s page afresh, where it is tried again', () => {
    const t0 = 1_800_000_000_000;
    expect(noteStampFailure('VEIL-R', MISMATCH, { now: t0 })).toMatchObject({ stopped: 'cannot', tries: 1 });
    // Stopped: nothing would ever try it again, after a plain reload or not (review of #390).
    expect(dueStamps(stampRetries(), t0 + 3_600_000, keys)).toEqual([]);
    const loaded: string[] = [];
    reloadToRetryStamp('VEIL-R', (url) => loaded.push(url), t0 + 60_000);
    expect(loaded).toEqual(['/record/VEIL-R']);
    const e = stampRetries()['VEIL-R'];
    expect(e.stopped).toBeUndefined();
    expect(e).toMatchObject({ tries: 1, nextAt: t0 + 60_000, lastError: MISMATCH });
    // Due at once on the new page: the background (or the record page's own stamp) tries it.
    expect(dueStamps(stampRetries(), t0 + 60_000, keys)).toEqual(['VEIL-R']);
  });

  it('the page being left tries nothing more and stops nothing again (review of #390: a race)', async () => {
    const t0 = 1_800_000_000_000;
    noteStampFailure('VEIL-L', MISMATCH, { now: t0 });
    expect(pageLeaving()).toBe(false);
    reloadToRetryStamp('VEIL-L', () => undefined, t0 + 1);
    expect(pageLeaving()).toBe(true);
    const due = { tries: 1, nextAt: t0 + 1, lastError: MISMATCH, lastAt: t0 };
    expect(stampRetries()['VEIL-L']).toEqual(due);
    // This page's screen or background, told it's due, would try once more with the old files and
    // record the same mismatch: that write is refused, so the record's page still finds it due.
    noteStampFailure('VEIL-L', MISMATCH, { now: t0 + 2 });
    expect(stampRetries()['VEIL-L']).toEqual(due);
    // Nor is anything written for a record with no entry yet.
    noteStampFailure('VEIL-NONE', MISMATCH, { now: t0 + 2 });
    expect(stampRetries()['VEIL-NONE']).toBeUndefined();
    // And no stamp starts here: stampKey refuses, with its own error, never as if it worked.
    await expect(stampKey('VEIL-L')).rejects.toBeInstanceOf(PageLeavingError);
    expect(stampRetries()['VEIL-L']).toEqual(due);
    // That refusal is no failure even after the page stops being left.
    vi.advanceTimersByTime(LEAVE_GIVE_UP_MS);
    noteStampFailure('VEIL-NONE', PAGE_LEAVING_TEXT, { now: t0 + 3 });
    expect(stampRetries()['VEIL-NONE']).toBeUndefined();
  });

  it('a page still here 10 s later (Stay on a “Leave this page?” prompt) stamps again, and is told so', () => {
    const told: boolean[] = [];
    const off = onLeavingChange(() => told.push(pageLeaving()));
    reloadToRetryStamp('VEIL-S', () => undefined);
    expect(pageLeaving()).toBe(true);
    vi.advanceTimersByTime(LEAVE_GIVE_UP_MS - 1);
    expect(pageLeaving()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(pageLeaving()).toBe(false);
    // Told both ways: the screen's stamp and the background run what is due once it clears.
    expect(told).toEqual([true, false]);
    off();
  });

  it('a page brought back from the browser’s cache (Back) stamps again at once', () => {
    const win = new EventTarget();
    vi.stubGlobal('window', win);
    reloadToRetryStamp('VEIL-B', () => undefined);
    expect(pageLeaving()).toBe(true);
    const back = new Event('pageshow') as Event & { persisted: boolean };
    Object.defineProperty(back, 'persisted', { value: false });
    win.dispatchEvent(back);
    expect(pageLeaving()).toBe(true); // a fresh show is not a return from the cache
    const cached = new Event('pageshow');
    Object.defineProperty(cached, 'persisted', { value: true });
    win.dispatchEvent(cached);
    expect(pageLeaving()).toBe(false);
    vi.unstubAllGlobals();
  });
});

describe('the handoff from “Reload and try again” to the page it loads (a slow load: review of #390)', () => {
  const MISMATCH = 'This site’s proving files are not the ones the contract on the network uses. Nothing was sent.';
  const session = new Map<string, string>();
  const t0 = 1_800_000_000_000;
  beforeEach(() => {
    session.clear();
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => session.get(k) ?? null,
      setItem: (k: string, v: string) => void session.set(k, v),
      removeItem: (k: string) => void session.delete(k),
    });
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.advanceTimersByTime(LEAVE_GIVE_UP_MS);
    vi.useRealTimers();
  });
  const handOff = (recordId: string, at: number) => session.set(RELOAD_HANDOFF_KEY, JSON.stringify({ recordId, at }));

  it('the button leaves it for the next page; that page lifts a stop the page before wrote, once', () => {
    noteStampFailure('VEIL-H', MISMATCH, { now: t0 });
    reloadToRetryStamp('VEIL-H', () => undefined, t0);
    expect(JSON.parse(session.get(RELOAD_HANDOFF_KEY) ?? '{}')).toEqual({ recordId: 'VEIL-H', at: t0 });
    // The old page's timer ran out before the slow load landed, and it stopped the stamp again.
    vi.advanceTimersByTime(LEAVE_GIVE_UP_MS);
    noteStampFailure('VEIL-H', MISMATCH, { now: t0 + 11_000 });
    expect(stampRetries()['VEIL-H']).toMatchObject({ stopped: 'cannot', tries: 2 });
    // The new page starts, 14 s on: the stop is lifted and it is due now, for this page to try.
    expect(takeStampReloadHandoff(t0 + 14_000)).toBe('VEIL-H');
    expect(stampRetries()['VEIL-H']).toEqual({
      tries: 2,
      nextAt: t0 + 14_000,
      lastError: MISMATCH,
      lastAt: t0 + 11_000,
    });
    expect(dueStamps(stampRetries(), t0 + 14_000, () => 'waiting')).toEqual(['VEIL-H']);
    // Consumed: read once and gone.
    expect(session.has(RELOAD_HANDOFF_KEY)).toBe(false);
    noteStampFailure('VEIL-H', MISMATCH, { now: t0 + 15_000 });
    expect(takeStampReloadHandoff(t0 + 16_000)).toBeUndefined();
    expect(stampRetries()['VEIL-H'].stopped).toBe('cannot');
  });

  it('does nothing for a missing, stale or garbled handoff, or a stamp not stopped on a mismatch, and still removes it', () => {
    noteStampFailure('VEIL-M', MISMATCH, { now: t0 });
    expect(takeStampReloadHandoff(t0)).toBeUndefined();
    handOff('VEIL-M', t0);
    expect(takeStampReloadHandoff(t0 + RELOAD_HANDOFF_MS + 1)).toBeUndefined();
    expect(session.has(RELOAD_HANDOFF_KEY)).toBe(false);
    expect(stampRetries()['VEIL-M'].stopped).toBe('cannot');
    session.set(RELOAD_HANDOFF_KEY, '{not json');
    expect(takeStampReloadHandoff(t0)).toBeUndefined();
    expect(session.has(RELOAD_HANDOFF_KEY)).toBe(false);
    // Stopped for another reason (a missing key): a reload can't fix it, so it stays stopped.
    noteStampFailure(
      'VEIL-K',
      'This plant’s key isn’t in this browser. Get it back from your backup file: a new key wouldn’t match the sealed record.',
      { now: t0 },
    );
    handOff('VEIL-K', t0);
    expect(takeStampReloadHandoff(t0 + 1)).toBeUndefined();
    expect(stampRetries()['VEIL-K'].stopped).toBe('cannot');
    // Not stopped at all (already due, or waiting its turn): left as it is.
    noteStampFailure(
      'VEIL-W',
      'Could not reach the Midnight network or the sponsor. Nothing was sent. Try again in a few minutes.',
      { now: t0 },
    );
    const before = stampRetries()['VEIL-W'];
    handOff('VEIL-W', t0);
    expect(takeStampReloadHandoff(t0 + 1)).toBeUndefined();
    expect(stampRetries()['VEIL-W']).toEqual(before);
    // No entry at all.
    handOff('VEIL-NOTHING', t0);
    expect(takeStampReloadHandoff(t0 + 1)).toBeUndefined();
    expect(stampRetries()['VEIL-NOTHING']).toBeUndefined();
  });

  it('without session storage, the button still works and nothing is handed off', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => undefined,
    });
    noteStampFailure('VEIL-X', MISMATCH, { now: t0 });
    const loaded: string[] = [];
    reloadToRetryStamp('VEIL-X', (u) => loaded.push(u), t0);
    expect(loaded).toEqual(['/record/VEIL-X']);
    expect(takeStampReloadHandoff(t0 + 1)).toBeUndefined();
  });
});
