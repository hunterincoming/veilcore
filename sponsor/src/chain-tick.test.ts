// The ten-minute chain read: adding the authority check leaves the fork check as it was.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { chainTick } from './chain-tick.js';
import { readFork, type ForkReading } from './fork.js';

type Read = { protocolVersion: number; stateEra: 'v8' | 'v9' | undefined };
const forksV9 = 2_000_000n;

/** The fork step as main.ts runs it, reduced to the reading. */
const run = async (read: () => Promise<Read>, authority: (c: Read) => Promise<void>) => {
  const seen: { fork?: ForkReading; readError?: unknown; authorityError?: unknown; authorityRan: boolean } = { authorityRan: false };
  await chainTick(read, {
    fork: (c) => {
      seen.fork = readFork(c.protocolVersion, forksV9, c.stateEra);
    },
    authority: async (c) => {
      seen.authorityRan = true;
      await authority(c);
    },
    onReadError: (e) => {
      seen.readError = e;
    },
    onAuthorityError: (e) => {
      seen.authorityError = e;
    },
  });
  return seen;
};

describe('the ten-minute chain read', () => {
  const v9: Read = { protocolVersion: 2_001_000, stateEra: 'v9' };
  const mixed: Read = { protocolVersion: 2_001_000, stateEra: 'v8' };

  it('the fork check gives the same reading as on its own, whatever the authority check does', async () => {
    for (const r of [v9, mixed]) {
      const alone = readFork(r.protocolVersion, forksV9, r.stateEra);
      const ok = await run(async () => r, async () => undefined);
      const failing = await run(async () => r, async () => {
        throw new Error('authority read failed');
      });
      expect(ok.fork).toEqual(alone);
      expect(failing.fork).toEqual(alone);
      expect(failing.readError).toBeUndefined(); // not reported as a fork-check failure
      expect(failing.authorityError).toBeInstanceOf(Error);
    }
  });

  it('the fork check runs first, on the same read the authority check gets', async () => {
    const order: string[] = [];
    let given: Read | undefined;
    await chainTick(async () => v9, {
      fork: () => order.push('fork'),
      authority: async (c) => {
        order.push('authority');
        given = c;
      },
      onReadError: () => undefined,
      onAuthorityError: () => undefined,
    });
    expect(order).toEqual(['fork', 'authority']);
    expect(given).toBe(v9);
  });

  it('a failed read is reported as before, and the authority check is skipped', async () => {
    const seen = await run(async () => {
      throw new Error('indexer down');
    }, async () => undefined);
    expect(seen.readError).toBeInstanceOf(Error);
    expect(seen.authorityRan).toBe(false);
    expect(seen.fork).toBeUndefined();
  });

  it('a fork step that throws is reported as before (the read-error log line)', async () => {
    const errors: unknown[] = [];
    await chainTick(async () => v9, {
      fork: () => {
        throw new Error('boom');
      },
      authority: async () => undefined,
      onReadError: (e) => errors.push(e),
      onAuthorityError: () => undefined,
    });
    expect(errors).toHaveLength(1);
  });
});
