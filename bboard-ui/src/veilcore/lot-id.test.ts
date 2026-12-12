// A lot ID already used on another of the holder's records (lot-id.ts): Res. 69/2026 Anexo V art. 5.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { formedValue, isOwnLot, lotIdKey, lotIdOf, lotIdUsedBy, originLotsOf, splitIdFor } from './lot-id';
import { KIND_SCHEMA_ID } from './document-kind';

const lot = (id: string, refId: string, extra: Record<string, string> = {}) => ({
  id,
  refId,
  fieldSchema: KIND_SCHEMA_ID['harvest-lot'],
  ...extra,
});
const batch = (id: string, refId: string) => ({ id, refId, fieldSchema: KIND_SCHEMA_ID['grow-batch'] });

describe('a lot ID used twice', () => {
  it('compares IDs with spaces collapsed and case ignored', () => {
    expect(lotIdKey('  lch-000123-2026-0008 ')).toBe('LCH-000123-2026-0008');
    expect(lotIdKey('Lot  7')).toBe(lotIdKey('LOT 7'));
    expect(lotIdKey(undefined)).toBe('');
  });

  it('finds another harvest lot with the same ID', () => {
    const held = [lot('a', 'LCH-000123-2026-0008'), lot('b', 'LCH-000123-2026-0009')];
    expect(lotIdUsedBy('harvest-lot', 'lch-000123-2026-0008', held).map((r) => r.id)).toEqual(['a']);
    expect(lotIdUsedBy('harvest-lot', 'LCH-000123-2026-0010', held)).toEqual([]);
  });

  it('a part of a split lot (-A, -B) is a different ID', () => {
    expect(lotIdUsedBy('harvest-lot', 'LCH-000123-2026-0008-A', [lot('a', 'LCH-000123-2026-0008')])).toEqual([]);
  });

  it('only the same kind: a batch ID equal to a lot ID is not warned about', () => {
    const held = [batch('b', 'B-1'), lot('l', 'B-1')];
    expect(lotIdUsedBy('grow-batch', 'B-1', held).map((r) => r.id)).toEqual(['b']);
    expect(lotIdUsedBy('harvest-lot', 'B-1', held).map((r) => r.id)).toEqual(['l']);
  });

  it('other documents, plants, corrected records, received records and lab copies are left out; an empty ID matches nothing', () => {
    const held = [
      { id: 'plain', refId: 'L-1' },
      { id: 'other', refId: 'L-1', fieldSchema: 'a'.repeat(64) },
      lot('old', 'L-1', { supersededBy: 'new' }),
      lot('received', 'L-1', { receivedFrom: 'VEIL-SENDER' }),
      { ...lot('lab copy', 'L-1'), copy: true as const },
      lot('blank', ''),
    ];
    expect(lotIdUsedBy('harvest-lot', 'L-1', held)).toEqual([]);
    expect(lotIdUsedBy('harvest-lot', '  ', held)).toEqual([]);
  });
});

// Res. ARICCAME 69/2026, Anexo I, arts. 82 and 83; Anexo V, arts. 8 and 9.
describe('a lot combined from other lots, or split from one', () => {
  const held = [lot('a', 'L-8'), lot('b', 'L-9'), batch('g', 'B-1'), lot('c', ' ')];

  it('its lots of origin are the harvest lots it is about, in the order picked', () => {
    expect(originLotsOf(['b', 'g', 'a', 'gone'], held).map((r) => r.id)).toEqual(['b', 'a']);
    expect(lotIdOf({ id: 'c', refId: ' ', strainName: 'Harvest lot  C' })).toBe('Harvest lot C');
    expect(lotIdOf({ id: 'c' })).toBe('c');
  });

  it('only the holder’s own current lots: never a replaced lot, one received from someone else, or a copy', () => {
    const replaced = { ...lot('r', 'L-1'), supersededBy: 'a' };
    const received = { ...lot('x', 'L-2'), receivedFrom: 'VEIL-SENDER' };
    const copy = { ...lot('y', 'L-3'), copy: true as const };
    expect(originLotsOf(['r', 'x', 'y', 'a'], [...held, replaced, received, copy]).map((r) => r.id)).toEqual(['a']);
    expect([replaced, received, copy, held[0]].map(isOwnLot)).toEqual([false, false, false, true]);
  });

  it('a combined lot names two or more; a part of a split lot exactly one; neither needs none', () => {
    const [a, b] = held;
    expect(formedValue('combined', [b, a])).toEqual({ combinedFrom: 'L-9, L-8' });
    expect(formedValue('combined', [a])).toBeUndefined();
    expect(formedValue('split', [a])).toEqual({ splitFrom: 'L-8' });
    expect(formedValue('split', [a, b])).toBeUndefined();
    expect(formedValue('split', [])).toBeUndefined();
    expect(formedValue('', [])).toEqual({});
  });

  it('a part’s ID: the lot’s ID with the first suffix not on a lot here', () => {
    expect(splitIdFor('L-8', held)).toBe('L-8-A');
    expect(splitIdFor('L-8', [...held, lot('d', 'l-8-a')])).toBe('L-8-B');
    expect(splitIdFor('  ', held)).toBeUndefined();
  });
});
