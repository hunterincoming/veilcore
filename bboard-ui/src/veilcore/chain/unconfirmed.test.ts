// What a call says when the connection to the sponsor drops (unconfirmed.ts, sponsor-client.ts):
// "Nothing was sent" only when the transaction provably never left this browser; once it has,
// the page watches Midnight for it until it can no longer land, and never says to try again
// before then. Run on a main-contract call (anchorOnChain) and a claim (proveDistinctOnChain),
// against the stand-in network (test-chain.ts).
// SPDX-License-Identifier: Apache-2.0
import { afterEach, describe, expect, it, vi } from 'vitest';
import { anchorOnChain } from './actions';
import { proveDistinctOnChain } from './claims-call';
import { ADDRESS, claimsContractState, contractStateAfter, standIns } from './test-chain';
import { clockTime, couldNotConfirm, didNotLand, type LandingCheck, type WatchClock } from './unconfirmed';
import { pendingCalls, resetPendingForTests } from './pending-calls';
import { storeUnconfirmedCalls } from '../outbox';
import { CALL_TTL_SECONDS } from './providers';
import { claimMaterial } from '../claims-input';
import { POTENCY, potency, sealedNumbers } from '../two-record-test-records';
import { chainProblem, stampProblem } from '../../components/flow/log-flow-state';
import { progressWords } from '../../components/chain/progress-words';
import { stampVerdict } from './key-stamp';
import { errorWords } from '../../i18n/error-words';
import { makeTranslator } from '../../i18n/translate';
import { appDe } from '../../i18n/app/de';
import { appEs } from '../../i18n/app/es';
import { appFr } from '../../i18n/app/fr';
import { appJa } from '../../i18n/app/ja';

const RECORD = new Uint8Array(32).fill(0x5a);
const RECOVERY = new Uint8Array(32).fill(0xa5);
const NOTHING_SENT =
  'Could not reach the Midnight network or the sponsor. Nothing was sent. Try again in a few minutes.';

type Sponsor = 'drop' | 'offline' | 'challenge-down' | { status: number; body: string };
/**
 * What Midnight says while the page watches: it lands; it never does, and its latest block is past
 * the transaction's lifetime (`never`); it hasn't yet and its blocks are still before it (`not-yet`,
 * what a fast browser clock sees); the indexer can't be asked; it lands but didn't succeed.
 */
type Watch = 'lands' | 'never' | 'not-yet' | 'indexer-lost' | 'lands-failed' | 'hangs';

/** Midnight's clock: real time when the test began, whatever the browser's clock is moved to. */
let chainNow = Date.now();

/** Stand-ins whose sponsor and indexer behave as asked; `jumpMs` moves the browser's clock on as the POST goes out. */
const network = (r: ReturnType<typeof standIns>, sponsor: Sponsor, watch: Watch, jumpMs = 0) => {
  const posts: string[] = [];
  const checks: string[] = [];
  const inner = r.deps.fetch;
  const fetch = ((input: string, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/sponsor/challenge') && sponsor === 'challenge-down')
      return Promise.reject(new TypeError('Failed to fetch'));
    if (url.endsWith('/sponsor')) {
      posts.push(url);
      if (jumpMs) vi.setSystemTime(Date.now() + jumpMs);
      if (sponsor === 'drop') return Promise.reject(new TypeError('Failed to fetch'));
      if (typeof sponsor === 'object') return Promise.resolve(new Response(sponsor.body, { status: sponsor.status }));
    }
    return inner(input, init);
  }) as typeof globalThis.fetch;
  const publicData = (r.deps as never as { publicData: Record<string, unknown> }).publicData;
  const landing: LandingCheck = (id) => {
    checks.push(id);
    if (watch === 'indexer-lost') return Promise.reject(new Error('Indexer connection lost'));
    if (watch === 'hangs') return new Promise(() => undefined);
    if (watch === 'lands' || watch === 'lands-failed') return Promise.resolve({ landed: true, tipTime: chainNow });
    // `never`: Midnight's latest block is two hours on, past any lifetime set by this call.
    return Promise.resolve({ landed: false, tipTime: watch === 'never' ? chainNow + 2 * 3_600_000 : chainNow });
  };
  const watchForTxData =
    watch === 'lands-failed'
      ? (txId: string) =>
          Promise.resolve({ status: 'FailEntirely', txId, txHash: 'ab'.repeat(32), blockHeight: 42, blockTimestamp: 1 })
      : publicData.watchForTxData;
  // The watch's waits pass at once, moving the browser's clock on by as long.
  const landingClock: WatchClock = {
    sleep: (ms) => {
      if (vi.isFakeTimers()) vi.setSystemTime(Date.now() + ms);
      return Promise.resolve();
    },
  };
  return {
    deps: { ...r.deps, fetch, landing, landingClock, publicData: { ...publicData, watchForTxData } } as never,
    posts,
    checks,
  };
};

const anchor = (sponsor: Sponsor, watch: Watch, jumpMs = 0) => {
  const r = standIns(contractStateAfter());
  const n = network(r, sponsor, watch, jumpMs);
  const progress: string[] = [];
  const run = anchorOnChain(RECORD, RECOVERY, {
    deps: n.deps,
    progress: (m) => progress.push(m),
    landingTimeoutMs: 50,
  });
  return Promise.resolve({ run, posts: n.posts, progress, checks: n.checks });
};

const claim = async (sponsor: Sponsor, watch: Watch, jumpMs = 0) => {
  const r = standIns(await claimsContractState(), { claims: true, era: 'v9' });
  const n = network(r, sponsor, watch, jumpMs);
  const a = await sealedNumbers(POTENCY, potency(210n, 11400n));
  const b = await sealedNumbers(POTENCY, potency(300n, 11400n));
  const [ma, mb] = await Promise.all([claimMaterial(a as never), claimMaterial(b as never)]);
  const progress: string[] = [];
  const run = proveDistinctOnChain(ma, mb, {
    deps: n.deps,
    contract: ADDRESS,
    progress: (m) => progress.push(m),
    landingTimeoutMs: 50,
  });
  return { run, posts: n.posts, progress, checks: n.checks };
};

const OTHERS = [
  makeTranslator('de', appDe),
  makeTranslator('es', appEs),
  makeTranslator('fr', appFr),
  makeTranslator('ja', appJa),
];

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  storeUnconfirmedCalls({});
  resetPendingForTests();
  chainNow = Date.now();
});

describe.each([
  ['a main-contract call', anchor],
  ['a claim', claim],
])('the connection to the sponsor, for %s', (_name, start) => {
  it('never reached (the challenge failed): nothing was sent, and no transaction left', async () => {
    const c = await start('challenge-down', 'lands');
    await expect(c.run).rejects.toThrow(NOTHING_SENT);
    expect(c.posts).toHaveLength(0);
  });

  it('the browser is offline when it would send: nothing was sent, and no transaction left', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const c = await start('drop', 'lands');
    await expect(c.run).rejects.toThrow(NOTHING_SENT);
    expect(c.posts).toHaveLength(0);
  });

  it('dropped after sending, then it lands: the call finishes as normal', async () => {
    const c = await start('drop', 'lands');
    await expect(c.run).resolves.toMatchObject({ blockHeight: 42 });
    expect(c.posts).toHaveLength(1);
    expect(c.progress.some((m) => /^The connection dropped while sending, so this page is checking/.test(m))).toBe(
      true,
    );
  });

  it('dropped after sending, and it never lands: "nothing was published" only once Midnight says it can’t', async () => {
    const c = await start('drop', 'never');
    const e = await c.run.then(
      () => undefined,
      (x: Error) => x,
    );
    expect(e?.message).toMatch(/^It hadn’t reached Midnight by .+, and it can’t any more, so nothing was published\./);
    expect(e?.message).not.toMatch(/Nothing was sent/);
    expect(chainProblem(e!.message).retry).toBe(true);
    // Asked twice: once to see the latest block past its lifetime, once more to be sure it isn't there.
    expect(c.checks).toHaveLength(2);
    expect(pendingCalls()).toEqual({});
  });

  it('a fast browser clock alone never says it can’t land: Midnight’s blocks are still before its lifetime', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    chainNow = Date.now();
    // The browser's clock jumps past the transaction's lifetime while the POST is out; Midnight's doesn't.
    const c = await start('drop', 'not-yet', CALL_TTL_SECONDS * 1000 + 3 * 60_000);
    const e = await c.run.then(
      () => undefined,
      (x: Error) => x,
    );
    expect(e?.message).toMatch(/^We couldn’t confirm whether this went through/);
    expect(e?.message).not.toMatch(/can’t any more|nothing was published/);
    expect(chainProblem(e!.message).retry).toBe(false);
    // Still kept, so the screens wait and a reload goes on watching.
    expect(Object.values(pendingCalls())).toMatchObject([{ state: 'checking' }]);
  });

  it('dropped after sending, then it lands but didn’t succeed: the landed-but-failed words, not "couldn’t confirm"', async () => {
    const c = await start('drop', 'lands-failed');
    const e = await c.run.then(
      () => undefined,
      (x: Error) => x,
    );
    expect(e?.message).toMatch(/included the (call|claim) but it did not succeed/);
    expect(e?.message).toMatch(/WAS sent \([0-9a-f]+\)/);
    expect(e?.message).not.toMatch(/couldn’t confirm|Midnight couldn’t be checked/);
    expect(chainProblem(e!.message).retry).toBe(false);
    expect(pendingCalls()).toEqual({});
  });

  it('while it watches, the call is kept in this browser (so a reload goes on watching)', async () => {
    const c = await start('drop', 'hangs');
    void c.run.catch(() => undefined);
    await vi.waitFor(() => expect(Object.keys(pendingCalls())).toHaveLength(1));
    const [p] = Object.values(pendingCalls());
    expect(p).toMatchObject({ state: 'checking', identifier: c.checks[0] });
    expect(p.ttl).toBeGreaterThan(p.sentAt);
    expect(p.ttl).toBeLessThanOrEqual(p.sentAt + CALL_TTL_SECONDS * 1000);
  });

  it('dropped after sending, and Midnight can’t be checked: may have gone out, not before the time', async () => {
    const c = await start('drop', 'indexer-lost');
    const e = await c.run.then(
      () => undefined,
      (x: Error) => x,
    );
    expect(e?.message).toMatch(
      /^We couldn’t confirm whether this went through: .* It may already have gone out \(transaction [0-9a-f]+\)\. Don’t try again before .+: until then it can still land/,
    );
    expect(e?.message).not.toMatch(/Nothing was sent|nothing was published/i);
    // Every screen's way of showing it: never offered as a retry.
    expect(chainProblem(e!.message).retry).toBe(false);
    expect(stampProblem(e!.message).retry).toBe(false);
    expect(stampVerdict(e!.message, 1)).toEqual({ kind: 'sent' });
  });

  it('the answer isn’t the sponsor’s (a gateway error page): unconfirmed, never "nothing was sent"', async () => {
    const c = await start({ status: 502, body: '<html>Bad gateway</html>' }, 'indexer-lost');
    await expect(c.run).rejects.toThrow(/^We couldn’t confirm whether this went through/);
  });

  it('the sponsor itself can’t say (unknown, duplicate): unconfirmed', async () => {
    for (const code of ['unknown', 'duplicate', 'internal']) {
      const c = await start({ status: 502, body: JSON.stringify({ ok: false, code, reason: 'x' }) }, 'indexer-lost');
      await expect(c.run, code).rejects.toThrow(/^We couldn’t confirm whether this went through/);
    }
  });
});

describe('the words, in every language', () => {
  const sentAt = Date.UTC(2026, 11, 1, 13, 4, 30);
  const u = { identifier: 'ab'.repeat(16), sentAt, ttl: sentAt + CALL_TTL_SECONDS * 1000 - 20_000 };
  const time = clockTime(u.ttl);

  it('the time is the transaction’s own lifetime', () => {
    expect(couldNotConfirm(u)).toContain(`Don’t try again before ${time}:`);
    expect(didNotLand(u)).toContain(`by ${time},`);
  });

  it('each message and the progress line are said in each language, with the time and transaction kept', () => {
    const progress = `The connection dropped while sending, so this page is checking whether it reached Midnight. That can take until ${time}. Keep this tab open.`;
    for (const tr of OTHERS) {
      const p = progressWords(progress, tr)!;
      expect(p, tr.lang).toBe(tr.t('app.chain.progress.unconfirmed', { time }));
      expect(p, tr.lang).toContain(time);
      expect(errorWords(new Error(didNotLand(u)), tr), tr.lang).toBe(tr.t('app.err.chain.didNotLand', { time }));
      const d = errorWords(new Error(couldNotConfirm(u)), tr);
      expect(d, tr.lang).toBe(tr.t('app.err.chain.couldNotConfirm', { time, tx: u.identifier }));
      expect(d, tr.lang).toContain(u.identifier);
      expect(chainProblem(couldNotConfirm(u), tr).text, tr.lang).toBe(d);
    }
  });
});
