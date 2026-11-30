// The Bitcoin block time a token is ranked against (checkedBlockTime) goes into a bundle only from
// a check that linked the stamped block to a checkpoint this release pins (bundle.ts
// withBitcoinHeaders; review 2 of PR #258, T2). Anything less, even a check whose headers would
// otherwise be bundled, leaves the bundle as it was.
// SPDX-License-Identifier: Apache-2.0

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { InclusionProof } from 'veilcore-records';
import type { Gathered } from './bundle';

const answer: { check: unknown } = vi.hoisted(() => ({ check: null }));
vi.mock('../bitcoin/stamp-check', () => ({
  checkStamp: () => Promise.resolve(answer.check),
  // Headers for any check: the guard under test, not this, must keep an unlinked one out.
  bundleHeaders: () => ({ format: 'veilcore/bitcoin-headers/v1', height: 1, headers: [], from: [], fetchedAt: '' }),
}));

afterEach(() => {
  answer.check = null;
});

const gathered = (): Gathered => ({
  source: 'public-routes',
  registryFirstSeen: null,
  proof: { root: 'ab'.repeat(32) } as unknown as InclusionProof,
  proofRefused: false,
  batch: {
    batchId: 'B-20261129-ABCD',
    root: 'ab'.repeat(32),
    anchor: null,
    earlierAnchors: null,
    opentimestamps: { available: true, status: 'bitcoin' },
    rfc3161: { available: false },
  },
  ots: new Uint8Array([1]),
  tst: null,
  attestations: [],
});

describe('the checked Bitcoin time comes only from headers linked to a pinned checkpoint', () => {
  it('linked: the headers and the block time go in', async () => {
    const { withBitcoinHeaders } = await import('./bundle');
    answer.check = { status: 'linked', height: 1, time: 1_791_762_944 };
    const g = await withBitcoinHeaders(gathered());
    expect(g.batch?.opentimestamps.checkedBlockTime).toBe('2026-10-11T23:55:44.000Z');
    expect(g.batch?.opentimestamps.headersFile).toBe('proof/bitcoin-headers.json');
  });

  it('only the explorers’ word: nothing goes in, and no time to rank a token against', async () => {
    const { withBitcoinHeaders } = await import('./bundle');
    answer.check = { status: 'explorers', height: 1, time: 1_791_762_944, explorers: ['a', 'b'] };
    const before = gathered();
    const g = await withBitcoinHeaders(before);
    expect(g).toBe(before);
    expect(g.batch?.opentimestamps.checkedBlockTime).toBeUndefined();
  });
});
