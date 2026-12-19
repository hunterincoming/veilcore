// The terms of use veilcore.org shows at /terms (Terms.tsx, i18n/terms/).
//
//   - every key the page shows exists in all five languages, keeps its {placeholders}, and is
//     really translated; no language has a key the English lacks;
//   - each translation keeps the English's facts: numbers, laws, addresses and service names;
//   - who runs VeilCore is config/copy.ts OPERATOR, in English;
//   - the Spanish governs for users in Argentina, and says so in every language; the section
//     for Argentina keeps Ley 24.240 and points to the privacy policy's section;
//   - no draft leftovers (TODO, bracketed placeholders) and no ownership words.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { en } from '../../i18n/en';
import { LANGUAGES } from '../../i18n/catalogs';
import { termsEn } from '../../i18n/terms/en';
import { termsDe } from '../../i18n/terms/de';
import { termsEs } from '../../i18n/terms/es';
import { termsFr } from '../../i18n/terms/fr';
import { termsJa } from '../../i18n/terms/ja';
import { brokenPromises } from '../../i18n/promise-rule';
import { OPERATOR, TERMS_UPDATED } from '../../config/copy';
import { TERMS_SECTIONS, termsDate } from './Terms';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EN = termsEn as Record<string, string>;
const TRANSLATIONS: Record<string, Record<string, string>> = { de: termsDe, es: termsEs, fr: termsFr, ja: termsJa };
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const FACTS = /\b\d+\b|hunter@veilcore\.org|Midnight|Bitcoin|OpenTimestamps|NIGHT|VeilCore/g;

/** Every key Terms.tsx shows. */
const SHOWN = [
  'm.terms.updated',
  'm.terms.governs',
  'm.terms.operator',
  ...TERMS_SECTIONS.flatMap(([id, n]) => [
    `m.terms.${id}.t`,
    ...Array.from({ length: n }, (_, i) => `m.terms.${id}.${i + 1}`),
  ]),
  'm.terms.ar.t',
  'm.terms.ar.1',
  'm.terms.ar.2',
  'm.terms.ar.link',
  'm.terms.privacy.t',
  'm.terms.privacy.p',
  'm.terms.privacy.link',
];

describe('the terms of use in every language', () => {
  it('the page shows exactly the keys the English has', () => {
    expect([...SHOWN].sort()).toEqual(Object.keys(EN).sort());
  });

  it('every language pack carries them', () => {
    const site = en as Record<string, string>;
    for (const k of SHOWN) expect(site[k], `en ${k}`).toBe(EN[k]);
    for (const [lang, pack] of Object.entries(LANGUAGES)) {
      const strings = pack.strings as Record<string, string>;
      for (const k of SHOWN) expect(strings[k], `${lang} ${k}`).toBeTruthy();
    }
  });

  for (const [lang, dict] of Object.entries(TRANSLATIONS))
    describe(lang, () => {
      it('has every key, and none the English lacks, with the same placeholders', () => {
        expect(Object.keys(dict).sort()).toEqual(Object.keys(EN).sort());
        for (const [k, v] of Object.entries(dict)) {
          expect(v.trim(), `${lang} ${k}`).not.toBe('');
          expect(placeholders(v), `${lang} ${k}`).toEqual(placeholders(EN[k]));
        }
      });
      it('is translated', () => {
        for (const [k, v] of Object.entries(dict)) expect(v, `${lang} ${k} is still English`).not.toBe(EN[k]);
        if (lang === 'ja')
          for (const [k, v] of Object.entries(dict)) expect(/[぀-ヿ㐀-鿿]/.test(v), `ja ${k}`).toBe(true);
      });
      it('keeps the facts the English states', () => {
        for (const [k, v] of Object.entries(dict)) {
          const theirs = new Set([...v.matchAll(FACTS)].map((m) => m[0]));
          expect(
            [...EN[k].matchAll(FACTS)].map((m) => m[0]).filter((f) => !theirs.has(f)),
            `${lang} ${k}`,
          ).toEqual([]);
        }
      });
      it('keeps the promise rule', () => {
        for (const [k, v] of Object.entries(dict)) expect(brokenPromises(v), `${lang} ${k}`).toEqual([]);
      });
    });

  it('names who runs VeilCore exactly as config/copy.ts does', () => {
    expect(EN['m.terms.operator']).toBe(OPERATOR);
    for (const [lang, dict] of Object.entries({ en: EN, ...TRANSLATIONS }))
      expect(dict['m.terms.what.1'], lang).toContain('{operator}');
  });

  it('says the Spanish governs in Argentina, in every language, and the English elsewhere', () => {
    expect(EN['m.terms.governs']).toBe(
      'For users in Argentina, the Spanish version of these terms governs. For everyone else, the English version governs; the other languages are translations.',
    );
    expect(termsEs['m.terms.governs']).toMatch(/^Si usted está en la Argentina, rige la versión en español/);
    // The old "the English text governs" line is gone everywhere.
    for (const pack of Object.values(LANGUAGES))
      expect((pack.strings as Record<string, string>)['m.terms.inEnglish' as string]).toBeUndefined();
  });

  it('keeps Argentine consumer law and points to the privacy policy’s section for Argentina', () => {
    expect(EN['m.terms.ar.1']).toMatch(/Law 24\.240/);
    expect(termsEs['m.terms.ar.1']).toMatch(/Ley 24\.240 de Defensa del Consumidor/);
    expect(termsEs['m.terms.ar.2']).toMatch(/Ley 25\.326/);
    const page = fs.readFileSync(path.resolve(HERE, 'Terms.tsx'), 'utf8');
    expect(page).toContain('<RouterLink to="/privacy#argentina">');
    expect(fs.readFileSync(path.resolve(HERE, 'PrivacyPolicy.tsx'), 'utf8')).toContain("h2('argentina', 'm.pp.ar.t')");
  });

  it('has no draft leftovers', () => {
    for (const dict of [EN, ...Object.values(TRANSLATIONS)])
      for (const [k, v] of Object.entries(dict)) {
        expect(v, k).not.toMatch(/\bDRAFT\b|TODO|\[[^\]]*\]/);
        expect(v, k).not.toMatch(/domicil|S\.A\.|S\.R\.L\.|\bLLC\b/);
      }
  });

  it('writes the date in the reader’s language', () => {
    expect(TERMS_UPDATED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(termsDate('en')).toBe('19 December 2026');
    expect(termsDate('es')).toBe('19 de diciembre de 2026');
    // The liability and law clauses apply a week later, as the changes section says (reviewer finding 3).
    for (const dict of [EN, ...Object.values(TRANSLATIONS)]) expect(dict['m.terms.changes.2']).toMatch(/26/);
  });
});
