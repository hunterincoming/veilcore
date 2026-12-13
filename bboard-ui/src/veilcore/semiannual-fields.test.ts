// The six-monthly report's field map (semiannual-fields.ts): the fields a published rule names are
// each shown by a part of the pack; nothing about patients is more than one count, typed and never
// read from a record; and the fields waiting for the official list are marked so they can be found.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { SEMIANNUAL_FIELDS, NEVER_IN_VEILCORE, awaitingFieldList } from './semiannual-fields';

const packDocument = readFileSync(new URL('../components/authority-pack/PackDocument.tsx', import.meta.url), 'utf8');
const mapSource = readFileSync(new URL('./semiannual-fields.ts', import.meta.url), 'utf8');

describe('the six-monthly report’s fields', () => {
  it('names the four figures of Res. 1780/2025 inc. f and the chromatography per lot, in the rule’s words', () => {
    const known = SEMIANNUAL_FIELDS.filter((f) => f.status === 'known');
    expect(known.map((f) => f.id)).toEqual([
      'plantsTotal',
      'plantsInFlower',
      'linkedPatients',
      'registeredVariety',
      'chromatographyPerLot',
    ]);
    for (const f of known) {
      expect(f.official, f.id).toBeTruthy();
      expect(f.rule, f.id).toMatch(/inc\. f$/);
    }
  });

  it('every field the pack shows points at a part that exists in the printed pack', () => {
    for (const f of SEMIANNUAL_FIELDS.filter((x) => x.pack)) {
      const marker = f.pack === 'production-totals' ? 'data-pack-totals=""' : `data-pack-section="${f.pack}"`;
      expect(packDocument, f.id).toContain(marker);
    }
    // A field VeilCore never holds is never shown as if it did.
    for (const f of SEMIANNUAL_FIELDS.filter((x) => x.source === 'never')) expect(f.pack, f.id).toBeUndefined();
  });

  it('patients: a single count at most, typed by the officer, never read from a record', () => {
    const patients = SEMIANNUAL_FIELDS.filter((f) => f.aboutPatients);
    expect(patients.map((f) => f.id)).toEqual(['linkedPatients', 'dispensedTotal']);
    for (const f of patients) {
      expect(f.aboutPatients).toBe('count-only');
      expect(f.source, f.id).not.toBe('records');
    }
    expect(NEVER_IN_VEILCORE.map((n) => n.rule)).toEqual(['inc. c', 'inc. g', expect.stringContaining('Ley 25.326')]);
  });

  it('what waits for the official field list is marked FIELD-LIST-PENDING in the code', () => {
    expect(awaitingFieldList().length).toBeGreaterThan(0);
    expect(mapSource).toContain('FIELD-LIST-PENDING');
    for (const f of awaitingFieldList()) expect(f.official, f.id).toBeUndefined();
    expect(new Set(SEMIANNUAL_FIELDS.map((f) => f.id)).size).toBe(SEMIANNUAL_FIELDS.length);
  });
});
