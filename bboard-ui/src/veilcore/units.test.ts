// Units on the device (units.ts): the same quantity typed in different units seals the same
// number, conversions round once and honestly, a limit is never rounded into a stronger claim,
// a unit typed after the number is read, and anything that could be read two ways is refused.
// SPDX-License-Identifier: Apache-2.0

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  defaultUnits,
  limitInSealed,
  numbersWithUnits,
  readQuantity,
  rememberUnits,
  sealedWords,
  startingUnits,
  unitKindOf,
  unitOfSlot,
  splitUnit,
  numberPart,
  type ReadQuantity,
} from './units';
import { KIND_SCHEMA } from './document-kind';
import { DISCARD_SCHEMA } from './discard';
import { SCHEMAS, numbersOf } from './field-set';

const sealed = (q: ReadQuantity): bigint | undefined => (q.ok ? q.sealed : undefined);
const area = (typed: string, picked: 'sqft' | 'm2' = 'm2', lang = 'en') =>
  sealed(readQuantity(typed, 'area', picked, lang));
const weight = (typed: string, picked: 'g' | 'kg' | 'lb' | 'oz' = 'g', lang = 'en') =>
  sealed(readQuantity(typed, 'weight', picked, lang));

describe('which slots take a unit', () => {
  it('the area and the weights of a grow batch, a harvest lot and a discard; nothing else', () => {
    const kinds = (id: string) => SCHEMAS[id].slots.map((s) => unitKindOf(id, s) ?? null);
    expect(kinds(KIND_SCHEMA['grow-batch'])).toEqual([null, null, 'area']);
    expect(kinds(KIND_SCHEMA['harvest-lot'])).toEqual([null, 'weight', 'weight']);
    expect(kinds(DISCARD_SCHEMA)).toEqual([null, 'weight']);
    // A certificate's numbers are typed as printed, in their own units.
    const potency = Object.keys(SCHEMAS).find((id) => id.includes('/potency/'))!;
    expect(SCHEMAS[potency].slots.every((s) => unitKindOf(potency, s) === undefined)).toBe(true);
  });
});

describe('converting', () => {
  it('area: square feet to m², rounded to 0.01 m²', () => {
    expect(area('10000', 'sqft')).toBe(92903n); // 929.0304 m²
    expect(area('2500', 'sqft')).toBe(23226n); // 232.2576 m²
    expect(area('1', 'sqft')).toBe(9n); // 0.0929 m²
    expect(area('12.50', 'm2')).toBe(1250n);
    // The rounding error is under 0.11 sq ft (half of 0.01 m²).
    for (const ft of [1, 7, 99, 1234, 2500, 9999, 10000, 150000]) {
      const m2 = Number(area(String(ft), 'sqft')) / 100;
      expect(Math.abs(m2 / 0.09290304 - ft)).toBeLessThan(0.054);
    }
  });

  it('weight: kg, lb and oz to whole grams', () => {
    expect(weight('2', 'kg')).toBe(2000n);
    expect(weight('1', 'lb')).toBe(454n); // 453.59237
    expect(weight('200', 'lb')).toBe(90718n); // 90718.474
    expect(weight('12.5', 'lb')).toBe(5670n); // 5669.904625
    expect(weight('1', 'oz')).toBe(28n); // 28.349523125
    expect(weight('16', 'oz')).toBe(454n);
    expect(weight('51200', 'g')).toBe(51200n);
  });

  it('the same quantity in different units seals the same number', () => {
    expect(weight('1', 'kg')).toBe(weight('1000', 'g'));
    expect(weight('1', 'lb')).toBe(weight('16', 'oz'));
    expect(weight('2.204622622', 'lb')).toBe(weight('1', 'kg'));
    expect(area('100', 'sqft')).toBe(area('9.290304 m²', 'm2'));
    expect(area('929.0304 m²', 'sqft')).toBe(area('10000 sq ft', 'm2'));
  });

  it('rounds to the nearest, a half up, once', () => {
    expect(weight('1234.5 g')).toBe(1235n);
    expect(weight('1234.49 g')).toBe(1234n);
    expect(area('12.345 m²')).toBe(1235n);
    expect(area('12.344 m²')).toBe(1234n);
    expect(weight('0.5', 'kg')).toBe(500n);
  });

  it('a bare number in the sealed unit with more decimals than it holds is refused, never rounded', () => {
    // "3,4" in a grams box is most likely kilograms: refused, as before (Argentina walkthrough).
    expect(readQuantity('3,4', 'weight', 'g', 'es')).toEqual({ ok: false, problem: 'places', places: 0 });
    expect(readQuantity('1234.5', 'weight', 'g', 'en')).toEqual({ ok: false, problem: 'places', places: 0 });
    expect(readQuantity('12.345', 'area', 'm2', 'en')).toEqual({ ok: false, problem: 'places', places: 2 });
    // With its unit typed after it, as a scale gives it, it is a measurement: rounded and shown.
    expect(weight('1234.5 g', 'g')).toBe(1235n);
    expect(weight('3,4 g', 'g', 'es')).toBe(3n);
  });

  it('a limit is never rounded into a stronger claim', () => {
    // "at most 2,500 sq ft" is published as at most 232.26 m², which is 2,500.03 sq ft.
    const most = limitInSealed('2500', 'area', 'sqft', 'en', 'at-most');
    const least = limitInSealed('2500', 'area', 'sqft', 'en', 'at-least');
    expect(sealed(most)).toBe(23226n);
    expect(sealed(least)).toBe(23225n);
    // Rounding up for "at most" and down for "at least", even where nearest goes the other way.
    expect(sealed(limitInSealed('10000', 'area', 'sqft', 'en', 'at-most'))).toBe(92904n); // 929.0304
    expect(sealed(limitInSealed('10000', 'area', 'sqft', 'en', 'at-least'))).toBe(92903n);
    expect(sealed(limitInSealed('200 lb', 'weight', 'g', 'en', 'at-most'))).toBe(90719n); // 90718.474
    expect(sealed(limitInSealed('200 lb', 'weight', 'g', 'en', 'at-least'))).toBe(90718n);
    // Exact conversions are not moved.
    expect(sealed(limitInSealed('2 kg', 'weight', 'g', 'en', 'at-most'))).toBe(2000n);
    expect(sealed(limitInSealed('2 kg', 'weight', 'g', 'en', 'at-least'))).toBe(2000n);
    // Never stronger, over many values: the sealed "at most" is never below the true quantity,
    // the sealed "at least" never above it.
    for (let lb = 1; lb < 3000; lb += 37) {
      const truth = lb * 453.59237;
      expect(Number(sealed(limitInSealed(String(lb), 'weight', 'lb', 'en', 'at-most')))).toBeGreaterThanOrEqual(truth);
      expect(Number(sealed(limitInSealed(String(lb), 'weight', 'lb', 'en', 'at-least')))).toBeLessThanOrEqual(truth);
    }
    for (let ft = 1; ft < 200000; ft += 997) {
      const truth = ft * 9.290304;
      expect(Number(sealed(limitInSealed(String(ft), 'area', 'sqft', 'en', 'at-most')))).toBeGreaterThanOrEqual(truth);
      expect(Number(sealed(limitInSealed(String(ft), 'area', 'sqft', 'en', 'at-least')))).toBeLessThanOrEqual(truth);
    }
  });
});

describe('a unit typed after the number', () => {
  it('is read, and wins over the one picked', () => {
    expect(weight('1234.5 g', 'lb')).toBe(1235n);
    expect(weight('1234.5 g', 'g')).toBe(1235n);
    expect(weight('12.5 lb', 'g')).toBe(5670n);
    expect(weight('12.5lb', 'g')).toBe(5670n);
    expect(weight('12.5 LBS', 'g')).toBe(5670n);
    expect(weight('2 kg', 'g')).toBe(2000n);
    expect(weight('2 Kg', 'oz')).toBe(2000n);
    expect(weight('10 oz', 'g')).toBe(283n);
    expect(weight('2 キロ', 'g', 'ja')).toBe(2000n);
    expect(area('2500 sq ft')).toBe(23226n);
    expect(area('2500 sq. ft.')).toBe(23226n);
    expect(area('2500 ft²')).toBe(23226n);
    expect(area('232.26 m²', 'sqft')).toBe(23226n);
    expect(area('232,26 m2', 'sqft', 'es')).toBe(23226n);
    expect(readQuantity('12.5 lb', 'weight', 'g', 'en')).toMatchObject({ ok: true, unit: 'lb' });
  });

  it('a unit of the other kind, or one it doesn’t know, is refused and named', () => {
    expect(readQuantity('12 lb', 'area', 'sqft', 'en')).toEqual({ ok: false, problem: 'unit', u: 'lb' });
    expect(readQuantity('12 m²', 'weight', 'g', 'en')).toEqual({ ok: false, problem: 'unit', u: 'm²' });
    expect(readQuantity('12 stone', 'weight', 'g', 'en')).toEqual({ ok: false, problem: 'unit', u: 'stone' });
  });
});

describe('numbers written the way the language writes them', () => {
  it('thousands marks that can only be thousands', () => {
    expect(weight('1,234.5 g')).toBe(1235n);
    expect(weight('1,234,567')).toBe(1234567n);
    expect(weight('1.234,5', 'kg', 'de')).toBe(1234500n);
    expect(weight('1.234.567', 'g', 'es')).toBe(1234567n);
    expect(weight('51 200', 'g', 'fr')).toBe(51200n);
    expect(weight('51\u202f200,5 g', 'g', 'fr')).toBe(51201n);
    expect(weight('1’234.5', 'lb', 'de')).toBe(559960n);
  });

  it('a decimal point or comma that can only be one', () => {
    expect(weight('12.5', 'lb')).toBe(5670n);
    expect(weight('12,5', 'lb', 'de')).toBe(5670n);
    expect(weight('0,5', 'kg', 'en')).toBe(500n); // a decimal comma on an English page, as before
    expect(weight('1,234', 'kg', 'fr')).toBe(1234n); // French: a comma is the decimal point
    expect(weight('1.234', 'kg', 'en')).toBe(1234n); // English: a dot is the decimal point
  });

  it('grams typed as grams: one group of three is thousands, as before', () => {
    expect(weight('51.200', 'g', 'es')).toBe(51200n);
    expect(weight('1,234', 'g', 'en')).toBe(1234n);
    expect(weight('3.400 g', 'kg', 'es')).toBe(3400n);
  });

  it('anything that could be read two ways is refused, with both readings', () => {
    expect(readQuantity('1,234', 'weight', 'kg', 'en')).toEqual({
      ok: false,
      problem: 'ambiguous',
      a: '1234',
      b: '1.234',
    });
    expect(readQuantity('51.200', 'weight', 'kg', 'es')).toEqual({
      ok: false,
      problem: 'ambiguous',
      a: '51200',
      b: '51,200',
    });
    expect(readQuantity('2,500 sq ft', 'area', 'm2', 'en')).toMatchObject({ ok: false, problem: 'ambiguous' });
    expect(readQuantity('12.345', 'area', 'm2', 'de')).toMatchObject({ ok: false, problem: 'ambiguous' });
    // Each reading, typed as offered, is read one way only.
    expect(weight('1234', 'kg')).toBe(1234000n);
    expect(weight('1.234', 'kg')).toBe(1234n);
    expect(weight('51,200', 'kg', 'es')).toBe(51200n);
  });

  it('not a number at all', () => {
    for (const bad of ['', 'abc', '-5', '12.', '1,2,3', '1.2.3', '12..5', '1,23.4', '1 23', 'lb'])
      expect(readQuantity(bad, 'weight', 'g', 'en'), bad).toMatchObject({ ok: false });
    // Too large is said as too large, not as "not a number".
    expect(readQuantity('1234567890123', 'weight', 'g', 'en')).toEqual({ ok: false, problem: 'tooBig' });
    expect(readQuantity('999999999999 lb', 'weight', 'g', 'en')).toMatchObject({ ok: true });
    expect(readQuantity('99999999999999999999 oz', 'weight', 'g', 'en')).toEqual({ ok: false, problem: 'tooBig' });
  });
});

describe('what the person is shown', () => {
  it('the sealed value, in the language’s way of writing numbers', () => {
    expect(sealedWords(92903n, 'area', 'en')).toBe('929.03 m²');
    expect(sealedWords(92903n, 'area', 'de')).toBe('929,03 m²');
    expect(sealedWords(1250n, 'area', 'en')).toBe('12.50 m²');
    expect(sealedWords(90718n, 'weight', 'en')).toBe('90,718 g');
    expect(sealedWords(90718n, 'weight', 'es')).toBe('90.718 g');
    expect(sealedWords(5n, 'area', 'ja')).toBe('0.05 m²');
  });
});

describe('the unit to start with', () => {
  afterEach(() => vi.unstubAllGlobals());
  const store = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };

  it('square feet and pounds in US English, metric everywhere else', () => {
    vi.stubGlobal('navigator', { language: 'en-US' });
    expect(defaultUnits('en')).toEqual({ area: 'sqft', weight: 'lb' });
    for (const lang of ['de', 'es', 'fr', 'ja']) expect(defaultUnits(lang)).toEqual({ area: 'm2', weight: 'g' });
    vi.stubGlobal('navigator', { language: 'en-GB' });
    expect(defaultUnits('en')).toEqual({ area: 'm2', weight: 'g' });
  });

  it('the units picked last in this browser, and the default when storage is missing or refuses', () => {
    vi.stubGlobal('navigator', { language: 'en-US' });
    vi.stubGlobal('localStorage', store());
    expect(startingUnits('en')).toEqual({ area: 'sqft', weight: 'lb' });
    rememberUnits({ area: 'm2', weight: 'kg' });
    expect(startingUnits('en')).toEqual({ area: 'm2', weight: 'kg' });
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(startingUnits('en')).toEqual({ area: 'sqft', weight: 'lb' });
    expect(() => rememberUnits({ area: 'm2', weight: 'g' })).not.toThrow();
    vi.stubGlobal('localStorage', { getItem: () => '{"area":"acre","weight":"oz"}', setItem: () => undefined });
    expect(startingUnits('en')).toEqual({ area: 'sqft', weight: 'oz' });
  });
});

describe('the numbers sealed', () => {
  it('a harvest lot typed in pounds seals the same grams as one typed in grams', () => {
    const lot = KIND_SCHEMA['harvest-lot'];
    const inLb = numbersWithUnits(lot, { 0: '95', 1: '200', 2: '12.5 lb' }, 'en', { area: 'sqft', weight: 'lb' });
    const inG = numbersWithUnits(lot, { 0: '95', 1: '90718', 2: '5670' }, 'en', { area: 'm2', weight: 'g' });
    expect(inLb.values.slice(0, 3)).toEqual([95n, 90718n, 5670n]);
    expect(inLb.values).toEqual(inG.values);
    expect(inLb.bad).toEqual([]);
  });

  it('counts are read as before; a bad weight is named', () => {
    const lot = KIND_SCHEMA['harvest-lot'];
    const r = numbersWithUnits(lot, { 0: '12.5', 1: '1,234', 2: '' }, 'en', { area: 'm2', weight: 'kg' });
    expect(r.bad).toEqual([0, 1]);
    expect(r.why[0]).toBe(numbersOf(lot, { 0: '12.5' }, 'en').why[0]);
    expect(r.why[1]).toBe('ambiguous');
    expect(r.values[2]).toBeNull();
  });

  it('a grow batch in square feet', () => {
    const batch = KIND_SCHEMA['grow-batch'];
    const r = numbersWithUnits(batch, { 0: '120', 2: '10000' }, 'en', { area: 'sqft', weight: 'lb' });
    expect(r.values.slice(0, 3)).toEqual([120n, null, 92903n]);
    expect(r.any).toBe(true);
  });
});

describe('nothing above zero is sealed as zero', () => {
  it('an amount under the smallest sealed step is refused, not sealed as 0', () => {
    expect(readQuantity('0.4 g', 'weight', 'g', 'en')).toEqual({ ok: false, problem: 'tooSmall' });
    expect(readQuantity('0.01 oz', 'weight', 'g', 'en')).toEqual({ ok: false, problem: 'tooSmall' });
    expect(readQuantity('0.0001', 'weight', 'kg', 'en')).toEqual({ ok: false, problem: 'tooSmall' });
    expect(readQuantity('0.05 sq ft', 'area', 'm2', 'en')).toEqual({ ok: false, problem: 'tooSmall' });
    expect(readQuantity('0.004', 'area', 'm2', 'en')).toMatchObject({ ok: false }); // bare: too many decimals
    // At least one step, or zero itself, is sealed.
    expect(weight('0.5 g')).toBe(1n);
    expect(weight('0.02', 'oz')).toBe(1n);
    expect(area('0.06 sq ft')).toBe(1n);
    expect(weight('0')).toBe(0n);
    expect(weight('0', 'lb')).toBe(0n);
    // A limit too: "at least 0.4 g" would be published as at least 0 g.
    expect(limitInSealed('0.4 g', 'weight', 'g', 'en', 'at-least')).toEqual({ ok: false, problem: 'tooSmall' });
  });
});

describe('each box keeps its own unit', () => {
  it('setting one box never changes another', () => {
    const lot = KIND_SCHEMA['harvest-lot'];
    const defaults = { area: 'sqft', weight: 'lb' } as const;
    // Wet still in pounds (the default); dry set to grams.
    const r = numbersWithUnits(lot, { 1: '200', 2: '200' }, 'en', defaults, { 2: 'g' });
    expect(r.values.slice(1, 3)).toEqual([90718n, 200n]);
    expect(unitOfSlot({ 2: 'g' }, defaults, 1, 'weight')).toBe('lb');
    expect(unitOfSlot({ 2: 'g' }, defaults, 2, 'weight')).toBe('g');
    // A unit of the wrong kind for a box is ignored.
    expect(unitOfSlot({ 2: 'm2' }, defaults, 2, 'weight')).toBe('lb');
  });

  it('a box left with a unit after its number moves the unit to the picker', () => {
    expect(splitUnit('2.5 kg', 'weight', 'en')).toEqual({ unit: 'kg', number: '2.5' });
    expect(splitUnit('12.5lb', 'weight', 'en')).toEqual({ unit: 'lb', number: '12.5' });
    expect(splitUnit('2500 sq ft', 'area', 'en')).toEqual({ unit: 'sqft', number: '2500' });
    // Bare, "1234.5" in grams would be refused: the unit moves to the picker, the text stays.
    expect(splitUnit('1234.5 g', 'weight', 'en')).toEqual({ unit: 'g' });
    // Nothing to move: no unit, a unit of the other kind, or not a number.
    expect(splitUnit('2.5', 'weight', 'en')).toBeUndefined();
    expect(splitUnit('2.5 m²', 'weight', 'en')).toBeUndefined();
    expect(splitUnit('1,234 kg', 'weight', 'en')).toBeUndefined();
    expect(numberPart('2.5 kg')).toBe('2.5');
    expect(numberPart('2.5')).toBe('2.5');
  });
});

describe('the share link’s warning names everything the link carries', () => {
  it('every field of a document record the link carries is named, in English', async () => {
    const { documentFieldsOf } = await import('./document-profile');
    const { appEn } = await import('../i18n/app/en');
    const warn = (appEn as Record<string, string>)['app.doc.share.warn'];
    // Each field the link carries, and the words that name it. Plumbing (the profile, the nonce,
    // the key binding, the time on this device's clock) is not something a reader would look for.
    const NAMED: Record<string, string[]> = {
      title: ['title'],
      type: ['type'],
      issuer: ['issuer'],
      reference: ['reference'],
      issued: ['date'],
      holder: ['who holds it'],
      files: ['file names', 'sizes', 'codes'],
      about: ['linked records'],
      notes: ['notes'],
      fieldSchema: ['the form its numbers use'],
      fieldSetRoot: ['never the numbers'],
    };
    const PLUMBING = ['loggedAt', 'nonce', 'profile', 'keyBinding'];
    const fields = Object.keys(
      documentFieldsOf({
        profile: 'p',
        strainName: 't',
        bredBy: 'h',
        dateCreated: '2026-01-01',
        notes: 'n',
        loggedAt: 1,
        nonce: 'x',
        keyBinding: 'k',
        refId: 'r',
        document: { type: 'other', issuer: 'i', files: [], about: [] },
        fieldSchema: 'a'.repeat(64),
        fieldSetRoot: 'b'.repeat(64),
      }),
    );
    for (const f of fields) {
      if (PLUMBING.includes(f)) continue;
      expect(NAMED[f], `no words for "${f}"`).toBeDefined();
      for (const w of NAMED[f]) expect(warn.toLowerCase(), f).toContain(w);
    }
  });
});
