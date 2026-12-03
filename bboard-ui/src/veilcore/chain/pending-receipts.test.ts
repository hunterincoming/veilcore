// A call that couldn't be confirmed and turns out to have landed after the call itself ended
// (pending-calls.ts landedAs, pending-receipts.ts). It leaves the same receipt a normal success
// does only when Midnight says it succeeded on the expected contract:
//   SUCCESS on that contract   receipt kept, "went through";
//   included but failed        no receipt, never "went through": treated as can't land (hold and
//                              stamp released) with the call's "included but did not succeed" words;
//   result unreadable          no receipt, never "went through", held stamp stays held.
// Run on the anchor, one-number claim and lab-signature paths.
// SPDX-License-Identifier: Apache-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const kept = vi.hoisted(() => ({
  claims: [] as unknown[],
  twoClaims: [] as unknown[],
  lab: [] as unknown[],
  anchors: [] as unknown[],
  cleared: [] as string[],
}));
vi.mock('../records', async (actual) => ({
  ...(await actual<Record<string, unknown>>()),
  addClaim: (id: string, c: unknown) => void kept.claims.push([id, c]),
  addTwoClaim: (c: unknown) => void kept.twoClaims.push(c),
  setLabOnChain: (id: string, on: unknown) => void kept.lab.push([id, on]),
}));
vi.mock('../record-keys', async (actual) => ({
  ...(await actual<Record<string, unknown>>()),
  setAnchor: (id: string, a: unknown) => void kept.anchors.push([id, a]),
}));
vi.mock('./key-stamp', async (actual) => ({
  ...(await actual<Record<string, unknown>>()),
  clearStampRetry: (id: string) => void kept.cleared.push(id),
}));

import {
  notePending,
  pendingAbout,
  pendingCalls,
  resetPendingForTests,
  resumePendingCalls,
  type PendingReceipt,
} from './pending-calls';
import { storeUnconfirmedCalls } from '../outbox';
import { couldNotConfirm, type Landing } from './unconfirmed';
import { noteStampFailure, stampRetries } from './key-stamp';
import { chainProblem, stampProblem } from '../../components/flow/log-flow-state';

const T0 = Date.UTC(2026, 11, 1, 13, 0, 0);
const TX = 'cd'.repeat(32);
const HASH = 'ab'.repeat(32);
const ADDRESS = 'c1'.repeat(32);
const u = { identifier: TX, sentAt: T0, ttl: T0 + 3_600_000 };
const found = (tx: Partial<NonNullable<Landing['tx']>>): Landing => ({
  landed: true,
  tipTime: T0,
  tx: { hash: HASH, height: 77, time: T0 + 5_000, status: 'SUCCESS', contracts: [ADDRESS], ...tx },
});

const PATHS: [string, 'main' | 'claims', PendingReceipt, () => unknown[]][] = [
  [
    'anchor',
    'main',
    { kind: 'anchor', recordId: 'rec-a', identity: '12'.repeat(32), network: 'preprod' },
    () => kept.anchors,
  ],
  [
    'one-number claim',
    'claims',
    {
      kind: 'claim',
      recordId: 'rec-a',
      claim: { kind: 'range', record: 'ee'.repeat(32), schema: 'potency', slot: 1, op: 'at-most', bound: '300' },
    },
    () => kept.claims,
  ],
  ['lab signature', 'claims', { kind: 'lab-signature', recordId: 'rec-a' }, () => kept.lab],
];

const resume = async (receipt: PendingReceipt, contract: 'main' | 'claims', seen: Landing) => {
  notePending({ ...u, contract, address: ADDRESS, about: ['rec-a'], receipt });
  await resumePendingCalls(() => Promise.resolve(seen), { now: () => T0, sleep: () => Promise.resolve() }).done;
};

const WENT_THROUGH = /went through|no need to send it again/i;

beforeEach(() => {
  // The clock for the whole file: five minutes after the call was sent, whatever day the tests
  // run. Read from the real clock, these failed a week after T0, when kept calls are dropped.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(T0 + 5 * 60_000);
  storeUnconfirmedCalls({});
  resetPendingForTests();
  for (const v of Object.values(kept)) v.length = 0;
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  });
});
afterEach(() => {
  vi.useRealTimers();
  storeUnconfirmedCalls({});
  resetPendingForTests();
  vi.unstubAllGlobals();
});

describe.each(PATHS)('found late, on the %s path', (_name, contract, receipt, list) => {
  it('SUCCESS on the expected contract: the same receipt as a success, and "went through"', async () => {
    await resume(receipt, contract, found({}));
    expect(list()).toHaveLength(1);
    expect(pendingCalls()[TX]?.state).toBe('landed');
    expect(chainProblem(couldNotConfirm(u)).text).toMatch(WENT_THROUGH);
  });

  it('included but failed: no receipt, never "went through", the hold released, the call’s own words', async () => {
    for (const status of ['FAILURE', 'PARTIAL_SUCCESS']) {
      storeUnconfirmedCalls({});
      resetPendingForTests();
      if (contract === 'main') noteStampFailure('rec-a', couldNotConfirm(u), { now: T0 });
      await resume(receipt, contract, found({ status }));
      expect(list(), status).toHaveLength(0);
      expect(pendingCalls(), status).toEqual({});
      expect(pendingAbout(['rec-a']), status).toBeUndefined();
      const said = chainProblem(couldNotConfirm(u));
      expect(said.text, status).not.toMatch(WENT_THROUGH);
      expect(said.text, status).toMatch(/included the (call|claim) but it did not succeed|didn’t go through/);
      expect(said.retry, status).toBe(true);
      if (contract === 'main') {
        const e = stampRetries()['rec-a'];
        expect(e.stopped, status).toBeUndefined();
        expect(e.lastError, status).toMatch(
          /^The network included the call but it did not succeed \(Fail(Entirely|Fallible)\)\.$/,
        );
        expect(stampProblem(e.lastError).retry, status).toBe(true);
      }
    }
  });

  it('result unreadable (no status, another contract, no hash or block): no receipt, never "went through"', async () => {
    const unreadable: Landing[] = [
      found({ status: undefined }),
      found({ contracts: ['ff'.repeat(32)] }),
      found({ contracts: undefined }),
      found({ hash: 'nope' }),
      found({ height: undefined }),
      { landed: true, tipTime: T0 },
    ];
    for (const seen of unreadable) {
      storeUnconfirmedCalls({});
      resetPendingForTests();
      if (contract === 'main') noteStampFailure('rec-a', couldNotConfirm(u), { now: T0 });
      await resume(receipt, contract, seen);
      expect(list()).toHaveLength(0);
      expect(kept.cleared).toHaveLength(0);
      expect(pendingCalls()[TX]?.state).toBe('unread');
      expect(pendingAbout(['rec-a'])).toBeUndefined();
      const said = chainProblem(couldNotConfirm(u));
      expect(said.text).not.toMatch(WENT_THROUGH);
      expect(said.text).toMatch(/whether it succeeded couldn’t be read/);
      expect(said.retry).toBe(false);
      if (contract === 'main') {
        const e = stampRetries()['rec-a'];
        expect(e.stopped).toBe('sent');
        expect(e.lastError).toMatch(/whether it succeeded couldn’t be read/);
      }
    }
  });
});

describe('the receipts themselves', () => {
  const at = { contract: ADDRESS, txId: HASH, blockHeight: 77, blockTime: T0 + 5_000 };

  it('a one-number claim, a two-record claim, a lab signature and a key’s date stamp', async () => {
    const claim = { kind: 'range', record: 'ee'.repeat(32), schema: 'potency', slot: 1, op: 'at-most', bound: '300' };
    await resume({ kind: 'claim', recordId: 'rec-a', claim }, 'claims', found({}));
    expect(kept.claims).toEqual([['rec-a', { ...claim, ...at }]]);
    const two = {
      ids: ['rec-a', 'rec-b'],
      kind: 'distinct',
      record: 'ee'.repeat(32),
      other: 'ff'.repeat(32),
      schema: 'x',
    };
    storeUnconfirmedCalls({});
    resetPendingForTests();
    await resume({ kind: 'two-claim', claim: two }, 'claims', found({}));
    expect(kept.twoClaims).toEqual([{ ...two, ...at }]);
    storeUnconfirmedCalls({});
    resetPendingForTests();
    await resume({ kind: 'lab-signature', recordId: 'rec-a' }, 'claims', found({}));
    expect(kept.lab).toEqual([['rec-a', at]]);
    storeUnconfirmedCalls({});
    resetPendingForTests();
    await resume(
      { kind: 'anchor', recordId: 'rec-a', identity: '12'.repeat(32), network: 'preprod' },
      'main',
      found({}),
    );
    expect(kept.anchors).toEqual([
      [
        'rec-a',
        {
          identity: '12'.repeat(32),
          network: 'preprod',
          contractAddress: ADDRESS,
          txId: HASH,
          txHash: HASH,
          blockHeight: 77,
          anchoredAt: T0 + 5_000,
        },
      ],
    ]);
    expect(kept.cleared).toEqual(['rec-a']);
  });

  it('a proof answer that landed late: says to answer again, never "no need to send it again"', async () => {
    await resume({ kind: 'answer' }, 'main', found({}));
    const said = chainProblem(couldNotConfirm(u));
    expect(said.text).toMatch(/wasn’t passed on to whoever asked/);
    expect(said.text).not.toMatch(/no need to send it again/i);
    expect(said.retry).toBe(true);
  });
});
