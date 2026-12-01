// A call that couldn't be confirmed and turns out to have landed after the call itself ended
// (pending-calls.ts, pending-receipts.ts): it leaves the same receipt a normal success does, from
// the transaction's own hash and block, so the claim can be shared and the key's date stamp is
// known (a later stamp doesn't fail as "already anchored").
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
  pendingCalls,
  resetPendingForTests,
  resumePendingCalls,
  type PendingReceipt,
} from './pending-calls';
import { storeUnconfirmedCalls } from '../outbox';
import type { Landing } from './unconfirmed';

const T0 = Date.UTC(2026, 11, 1, 13, 0, 0);
const TX = 'cd'.repeat(32);
const HASH = 'ab'.repeat(32);
const ADDRESS = 'c1'.repeat(32);
const landed: Landing = { landed: true, tipTime: T0, tx: { hash: HASH, height: 77, time: T0 + 5_000 } };

const resume = async (receipt: PendingReceipt, contract: 'main' | 'claims') => {
  notePending({
    identifier: TX,
    sentAt: T0,
    ttl: T0 + 3_600_000,
    contract,
    address: ADDRESS,
    about: ['rec-a'],
    receipt,
  });
  await resumePendingCalls(() => Promise.resolve(landed), { now: () => T0, sleep: () => Promise.resolve() }).done;
};

beforeEach(() => {
  storeUnconfirmedCalls({});
  resetPendingForTests();
  for (const v of Object.values(kept)) v.length = 0;
});
afterEach(() => {
  storeUnconfirmedCalls({});
  resetPendingForTests();
});

describe('landed after all: the same receipt as a success', () => {
  const at = { contract: ADDRESS, txId: HASH, blockHeight: 77, blockTime: T0 + 5_000 };

  it('a one-number claim is kept on its record, with its link’s transaction', async () => {
    const claim = { kind: 'range', record: 'ee'.repeat(32), schema: 'potency', slot: 1, op: 'at-most', bound: '300' };
    await resume({ kind: 'claim', recordId: 'rec-a', claim }, 'claims');
    expect(kept.claims).toEqual([['rec-a', { ...claim, ...at }]]);
    expect(pendingCalls()[TX]?.state).toBe('landed');
  });

  it('a two-record claim, and a lab signature’s publication', async () => {
    const claim = {
      ids: ['rec-a', 'rec-b'],
      kind: 'distinct',
      record: 'ee'.repeat(32),
      other: 'ff'.repeat(32),
      schema: 'x',
    };
    await resume({ kind: 'two-claim', claim }, 'claims');
    expect(kept.twoClaims).toEqual([{ ...claim, ...at }]);
    storeUnconfirmedCalls({});
    resetPendingForTests();
    await resume({ kind: 'lab-signature', recordId: 'rec-a' }, 'claims');
    expect(kept.lab).toEqual([['rec-a', at]]);
  });

  it('a key’s date stamp is recorded, and its retry cleared', async () => {
    await resume({ kind: 'anchor', recordId: 'rec-a', identity: '12'.repeat(32), network: 'preprod' }, 'main');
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

  it('a hash the indexer gave that isn’t one: nothing is kept, and it still says it landed', async () => {
    notePending({
      identifier: TX,
      sentAt: T0,
      ttl: T0 + 3_600_000,
      contract: 'claims',
      address: ADDRESS,
      about: ['rec-a'],
      receipt: { kind: 'lab-signature', recordId: 'rec-a' },
    });
    await resumePendingCalls(() => Promise.resolve({ landed: true, tx: { hash: 'nope', height: 1 } }), {
      now: () => T0,
      sleep: () => Promise.resolve(),
    }).done;
    expect(kept.lab).toEqual([]);
    expect(pendingCalls()[TX]?.state).toBe('landed');
  });
});
