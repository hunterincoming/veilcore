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
import { clockTime, couldNotConfirm, didNotLand, watchForMs } from './unconfirmed';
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
type Watch = 'lands' | 'never' | 'indexer-lost';

/** Stand-ins whose sponsor and indexer behave as asked; `jumpMs` moves the clock on as the POST goes out. */
const network = (r: ReturnType<typeof standIns>, sponsor: Sponsor, watch: Watch, jumpMs = 0) => {
  const posts: string[] = [];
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
  const watchForTxData =
    watch === 'lands'
      ? publicData.watchForTxData
      : watch === 'never'
        ? () => new Promise(() => undefined)
        : () => Promise.reject(new Error('Indexer connection lost'));
  return { deps: { ...r.deps, fetch, publicData: { ...publicData, watchForTxData } } as never, posts };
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
  return Promise.resolve({ run, posts: n.posts, progress });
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
  return { run, posts: n.posts, progress };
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

  it('dropped after sending, and it never lands: only once it can’t is it "nothing was published"', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    // The clock passes the transaction's lifetime while the POST is out, so the watch ends at once.
    const c = await start('drop', 'never', CALL_TTL_SECONDS * 1000 + 3 * 60_000);
    const e = await c.run.then(
      () => undefined,
      (x: Error) => x,
    );
    expect(e?.message).toMatch(/^It hadn’t reached Midnight by .+, and it can’t any more, so nothing was published\./);
    expect(e?.message).not.toMatch(/Nothing was sent/);
    expect(chainProblem(e!.message).retry).toBe(true);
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
  const u = { identifier: 'ab'.repeat(16), sentAt: Date.UTC(2026, 11, 1, 13, 4, 30) };
  const time = clockTime(u.sentAt + CALL_TTL_SECONDS * 1000);

  it('the time is when it can no longer land, and the watch lasts until just after it', () => {
    expect(couldNotConfirm(u)).toContain(`Don’t try again before ${time}:`);
    expect(didNotLand(u)).toContain(`by ${time},`);
    expect(watchForMs(u, 5 * 60_000, u.sentAt)).toBe(CALL_TTL_SECONDS * 1000 + 2 * 60_000);
    expect(watchForMs(u, 5 * 60_000, u.sentAt + 2 * 3_600_000)).toBe(5 * 60_000);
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
