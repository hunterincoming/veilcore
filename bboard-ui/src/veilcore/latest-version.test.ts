// A linked record as it stands now (latest-version.ts): followed to its latest correction held
// here, and never read as current when that correction isn't held. All data is test data.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import type { StrainRecord } from './records';
import { MAX_CORRECTION_STEPS, latestVersionOf, replacedHere } from './latest-version';

const rec = (id: string, supersededBy?: string): StrainRecord => ({
  id,
  strainName: `Record ${id}`,
  bredBy: 'Grower (test data)',
  dateCreated: '2026-09-10',
  notes: '',
  loggedAt: Date.parse('2026-09-10T12:00:00Z'),
  recordFingerprint: 'ab'.repeat(32),
  ...(supersededBy ? { supersededBy } : {}),
});

describe('the latest version of a linked record', () => {
  it('a record with no correction is itself; an ID not held is undefined', () => {
    const latest = latestVersionOf([rec('A')]);
    expect(latest('A')?.id).toBe('A');
    expect(latest('GONE')).toBeUndefined();
    expect(replacedHere([rec('A')])('GONE')).toBe(false);
    expect(replacedHere([rec('A')])('A')).toBe(false);
  });

  it('follows each correction held here to the newest', () => {
    const held = [rec('A', 'B'), rec('B', 'C'), rec('C')];
    expect(latestVersionOf(held)('A')?.id).toBe('C');
    expect(latestVersionOf(held)('B')?.id).toBe('C');
    expect(replacedHere(held)('A')).toBe(false);
  });

  it('the newest correction not held here: undefined, never the replaced version, and it reads as replaced', () => {
    const held = [rec('A', 'B'), rec('B', 'C')];
    expect(latestVersionOf(held)('A')).toBeUndefined();
    expect(latestVersionOf(held)('B')).toBeUndefined();
    expect(replacedHere(held)('A')).toBe(true);
  });

  it('a loop, or a chain past the limit, stops and reads as replaced', () => {
    expect(latestVersionOf([rec('A', 'B'), rec('B', 'A')])('A')).toBeUndefined();
    const long = Array.from({ length: MAX_CORRECTION_STEPS + 2 }, (_, i) =>
      rec(`R${i}`, i === MAX_CORRECTION_STEPS + 1 ? undefined : `R${i + 1}`),
    );
    expect(latestVersionOf(long)('R0')).toBeUndefined();
    expect(replacedHere(long)('R0')).toBe(true);
    expect(latestVersionOf(long)('R2')?.id).toBe(`R${MAX_CORRECTION_STEPS + 1}`);
  });
});
