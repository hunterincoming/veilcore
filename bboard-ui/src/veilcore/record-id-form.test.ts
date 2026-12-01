// Which typed or linked IDs are looked up at all (record-id-form.ts).
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { isExampleId, looksLikeRecordId } from './record-id-form';
import { newRecordId } from './records';

describe('a record ID’s form', () => {
  it('every form the registry holds is looked up', () => {
    for (const id of [
      newRecordId(),
      newRecordId().toLowerCase(),
      'VEIL-3F9A2C', // an older 24-bit id
      'VEIL-3F9A2C-C0K1Z', // an older correction: the original, -C and four clock characters
      'VEIL-R0A1B2C3D', // a received record's stub
      `VEIL-${'A'.repeat(123)}`, // the registry's longest
    ])
      expect(looksLikeRecordId(id), id).toBe(true);
  });

  it('anything else is “no record” without asking', () => {
    for (const v of [
      '',
      'abc',
      'VEIL-',
      'VEIL',
      'CALL-1-800-SCAM',
      'VEIL- x',
      'VEIL-x/y',
      ' VEIL-3F9A2C',
      `VEIL-${'A'.repeat(124)}`,
    ])
      expect(looksLikeRecordId(v), v).toBe(false);
  });

  it('the example’s own name is the example', () => {
    for (const v of ['VEIL-EXAMPLE', 'veil-example', 'example']) expect(isExampleId(v), v).toBe(true);
    expect(isExampleId('VEIL-EXAMPLE2')).toBe(false);
  });
});
