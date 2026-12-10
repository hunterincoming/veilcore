// A lot ID already used on another of the holder's records (lot-id.ts): Res. 69/2026 Anexo V art. 5.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { lotIdKey, lotIdUsedBy } from './lot-id';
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
