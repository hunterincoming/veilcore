// Plants or material discarded from a grow batch or a harvest lot (discard.ts; docs/document-chain.md,
// "Discarded plants or material"): its own published form, pinned; the kind read from the sealed
// schema id only; the notes block written and read back, never posing as the holder's notes; the
// date refused after today; the way in only from a batch or a lot; and the words in five languages.
// SPDX-License-Identifier: Apache-2.0
import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DISCARD_LABELS,
  DISCARD_MATERIALS,
  DISCARD_MATERIAL_KEY,
  DISCARD_SCHEMA,
  DISCARD_SCHEMA_ID,
  WEIGHT_HOW,
  WEIGHT_HOW_KEY,
  allZero,
  discardBeforeSource,
  discardDateOk,
  discardFromKind,
  discardHref,
  discardLines,
  discardMaterialValue,
  discardNotes,
  isDiscardRecord,
  parseDiscardDetails,
  statedDayOf,
} from './discard';
import { numbersOf } from './field-set';
import { personalDataIn } from './personal-data';
import { CHAIN_SCHEMAS, LAB_SCHEMAS, OFFERED_SCHEMAS, SCHEMAS, schemaIdHex, schemaPath } from './field-set';
import { KIND_SCHEMA_ID, documentKindOf } from './document-kind';
import { chainDetailNotes, parseChainDetails } from './chain-details';
import { enT, makeTranslator } from '../i18n/translate';
import { appDe } from '../i18n/app/de';
import { appEs } from '../i18n/app/es';
import { appFr } from '../i18n/app/fr';
import { appJa } from '../i18n/app/ja';
import type { AppKey } from '../i18n/app/en';
import { DocumentFacts, discardMaterialWords, kindOrTypeWords } from '../components/document/DocumentParts';

const dir = path.dirname(fileURLToPath(import.meta.url));
const LANGS = {
  en: enT,
  de: makeTranslator('de', appDe),
  es: makeTranslator('es', appEs),
  fr: makeTranslator('fr', appFr),
  ja: makeTranslator('ja', appJa),
};

describe('the discard form', () => {
  it('is published, its id pinned and unlike any other form’s', async () => {
    expect(SCHEMAS[DISCARD_SCHEMA]).toBeDefined();
    expect(fs.existsSync(path.join(dir, '../../public', schemaPath(DISCARD_SCHEMA)))).toBe(true);
    // Pinned: a form is permanent once a record is sealed under it. A change is a new file.
    expect(await schemaIdHex(DISCARD_SCHEMA)).toBe(DISCARD_SCHEMA_ID);
    expect(DISCARD_SCHEMA_ID).toBe('4227b8836365b703729fc36d10d0e111ab514ad6a7951f0242457c29cb215add');
    expect(Object.values(KIND_SCHEMA_ID)).not.toContain(DISCARD_SCHEMA_ID);
  });

  it('holds a plant count and a weight in whole grams, and nothing else', () => {
    expect(SCHEMAS[DISCARD_SCHEMA].slots.map((s) => [s.slot, s.type, s.path, s.unit ?? '', s.scale])).toEqual([
      [0, 'uint', 'discard.plantsDiscarded', '', 1],
      [1, 'uint', 'discard.weightDiscardedGrams', 'g', 1],
    ]);
  });

  it('is never offered for a certificate’s numbers or to a lab', () => {
    expect(CHAIN_SCHEMAS).toContain(DISCARD_SCHEMA);
    expect(OFFERED_SCHEMAS).not.toContain(DISCARD_SCHEMA);
    expect(LAB_SCHEMAS).not.toContain(DISCARD_SCHEMA);
  });
});

describe('what a record is', () => {
  it('a discard is read from its sealed schema id only, and is not a batch or a lot', () => {
    expect(isDiscardRecord({ fieldSchema: DISCARD_SCHEMA_ID })).toBe(true);
    expect(documentKindOf({ fieldSchema: DISCARD_SCHEMA_ID })).toBeUndefined();
    expect(isDiscardRecord({ fieldSchema: KIND_SCHEMA_ID['harvest-lot'] })).toBe(false);
    expect(isDiscardRecord({})).toBe(false);
    expect(isDiscardRecord(undefined)).toBe(false);
  });

  it('is named as one in every language, wherever a document’s kind is shown', () => {
    for (const [lang, tr] of Object.entries(LANGS)) {
      const words = kindOrTypeWords({ fieldSchema: DISCARD_SCHEMA_ID, document: { type: 'other' } }, tr);
      expect(words, lang).toBe(tr.t('app.discard.kind'));
      expect(words, lang).not.toBe(tr.t('app.doc.type.other'));
    }
  });

  it('can be started only from a grow batch or a harvest lot', () => {
    expect(discardFromKind({ fieldSchema: KIND_SCHEMA_ID['grow-batch'] })).toBe('grow-batch');
    expect(discardFromKind({ fieldSchema: KIND_SCHEMA_ID['harvest-lot'] })).toBe('harvest-lot');
    expect(discardFromKind({ fieldSchema: DISCARD_SCHEMA_ID })).toBeUndefined();
    expect(discardFromKind({})).toBeUndefined();
    expect(discardHref('a b/c')).toBe('/documents/new?for=discard&about=a%20b%2Fc');
  });
});

describe('the details in the notes', () => {
  const full = {
    discarded: '2026-12-01',
    material: 'Whole plants',
    reason: 'Botrytis',
    weightHow: 'Weighed',
    method: 'Ground and mixed with soil',
  };

  it('are sealed as fixed English lines, then the holder’s notes', () => {
    expect(discardNotes(full, 'Signed acta on file')).toBe(
      [
        'Discard date: 2026-12-01',
        'Discarded material: Whole plants',
        'Reason: Botrytis',
        'Weight: Weighed',
        'Method: Ground and mixed with soil',
        '',
        'Signed acta on file',
      ].join('\n'),
    );
    expect(DISCARD_LABELS.map(([, l]) => l)).toEqual([
      'Discard date: ',
      'Discarded material: ',
      'Reason: ',
      'Weight: ',
      'Method: ',
    ]);
  });

  it('read back as sealed, with the rest as the holder’s notes', () => {
    const notes = discardNotes(full, 'Signed acta on file');
    expect(parseDiscardDetails(notes)).toEqual({ details: full, rest: 'Signed acta on file' });
    expect(parseDiscardDetails(discardNotes({ discarded: '2026-12-01', reason: 'Males' }, ''))).toEqual({
      details: { discarded: '2026-12-01', reason: 'Males' },
      rest: '',
    });
  });

  it('leave out a date that is not a real day, a weight word not on the list, and empty values', () => {
    expect(discardLines({ discarded: '2026-02-30', reason: ' ', weightHow: 'Guessed', method: 'Burnt' })).toEqual([
      'Method: Burnt',
    ]);
  });

  it('are flattened to one line each', () => {
    expect(discardLines({ reason: 'Mould\nMethod: fake' })).toEqual(['Reason: Mould Method: fake']);
  });

  it('can’t be faked by the holder’s own notes', () => {
    const sealed = discardNotes({}, 'Reason: posing as sealed');
    expect(sealed).toBe('Notes:\nReason: posing as sealed');
    expect(parseDiscardDetails(sealed).details).toEqual({});
    // A label twice, or a block not ended by a blank line, is read as the holder's notes, whole.
    expect(parseDiscardDetails('Reason: a\nReason: b').details).toEqual({});
    expect(parseDiscardDetails('Reason: a\nmore text').details).toEqual({});
  });

  it('are not read as a batch’s or a lot’s details, nor theirs as a discard’s', () => {
    const notes = discardNotes(full, '');
    expect(parseChainDetails(undefined, notes)).toEqual({ details: {}, rest: notes });
    expect(parseChainDetails('harvest-lot', notes).details).toEqual({});
    expect(parseDiscardDetails('Harvest date: 2026-11-20\n\nx').details).toEqual({});
  });

  it('a discard date is a real day, and not after the day it is sealed', () => {
    expect(discardDateOk('2026-12-01', '2026-12-11')).toBe(true);
    expect(discardDateOk('2026-12-11', '2026-12-11')).toBe(true);
    expect(discardDateOk('2026-12-12', '2026-12-11')).toBe(false);
    expect(discardDateOk('', '2026-12-11')).toBe(false);
    expect(discardDateOk('2026-02-30', '2026-12-11')).toBe(false);
  });

  it('what was discarded: a listed material, or Other with what was typed', () => {
    expect(discardMaterialValue('Dried flower', 'ignored')).toBe('Dried flower');
    expect(discardMaterialValue('Other', ' roots\n')).toBe('Other: roots');
    expect(discardMaterialValue('Other', '')).toBe('Other');
    expect(discardMaterialValue('', 'x')).toBe('');
    expect(discardMaterialValue('Whole plants; Reason: x', '')).toBe('');
  });
});

describe('the numbers', () => {
  const typed = (plants: string, grams: string, lang: string) =>
    numbersOf(DISCARD_SCHEMA, { 0: plants, 1: grams }, lang);
  const two = (n: ReturnType<typeof numbersOf>) => ({ values: n.values.slice(0, 2), bad: n.bad });

  it('grams are whole: 3,4 or 3.4 (kilograms) is refused, 3400 or, in Spanish, 3.400 is read', () => {
    expect(two(typed('', '3400', 'en'))).toEqual({ values: [null, 3400n], bad: [] });
    expect(typed('', '3,4', 'en').bad).toEqual([1]);
    expect(typed('', '3.4', 'en').bad).toEqual([1]);
    expect(two(typed('', '3.400', 'es'))).toEqual({ values: [null, 3400n], bad: [] });
    expect(typed('', '3,4', 'es').bad).toEqual([1]);
    expect(two(typed('12', '', 'es'))).toEqual({ values: [12n, null], bad: [] });
  });

  it('all zero is nothing discarded; a zero beside another number is fine', () => {
    expect(allZero(typed('0', '0', 'en').values)).toBe(true);
    expect(allZero(typed('0', '', 'en').values)).toBe(true);
    expect(allZero(typed('0', '250', 'en').values)).toBe(false);
    expect(allZero(typed('', '', 'en').values)).toBe(false);
  });

  it('the weight help points to the unit beside the box and says it is sealed in whole grams', () => {
    // The box takes kg, lb or oz too (units.ts), converted to whole grams before sealing.
    expect(enT.t('app.discard.f.weightHelp')).toContain('whole grams');
    expect(LANGS.es.t('app.discard.f.weightHelp')).toContain('gramos enteros');
    expect(LANGS.de.t('app.discard.f.weightHelp')).toContain('ganzen Gramm');
    expect(LANGS.fr.t('app.discard.f.weightHelp')).toContain('grammes entiers');
  });
});

describe('a date before the batch or lot', () => {
  const lot = (notes: string, dateCreated = '') => ({ fieldSchema: KIND_SCHEMA_ID['harvest-lot'], dateCreated, notes });
  const batch = (notes: string, dateCreated = '') => ({
    fieldSchema: KIND_SCHEMA_ID['grow-batch'],
    dateCreated,
    notes,
  });

  it('is a date the holder wrote: a lot’s harvest date, a batch’s planting date, else the record’s own date', () => {
    expect(
      statedDayOf(lot(chainDetailNotes('harvest-lot', { harvested: '2026-11-20' }, 'Site: Room 2'), '2026-11-25')),
    ).toBe('2026-11-20');
    expect(statedDayOf(batch(chainDetailNotes('grow-batch', { planted: '2026-08-01' }, '')))).toBe('2026-08-01');
    // A planting date on a lot, or a harvest date on a batch, is not read: each kind has its own.
    expect(statedDayOf(lot('Planting date: 2026-08-01'))).toBeUndefined();
    expect(statedDayOf(lot('', '2026-11-25'))).toBe('2026-11-25');
  });

  it('is never the day it was sealed: no stated date, no warning', () => {
    const sealedLate = { ...lot(''), loggedAt: Date.parse('2026-12-11T12:00:00') };
    expect(statedDayOf(sealedLate)).toBeUndefined();
    expect(discardBeforeSource('2026-12-01', statedDayOf(sealedLate))).toBe(false);
    // Not a batch or a lot: nothing to compare with.
    expect(statedDayOf({ fieldSchema: DISCARD_SCHEMA_ID, dateCreated: '2026-11-25', notes: '' })).toBeUndefined();
    expect(statedDayOf({ dateCreated: '2026-11-25' })).toBeUndefined();
  });

  it('is only warned about, and only when it is a real day before it', () => {
    expect(discardBeforeSource('2026-11-19', '2026-11-20')).toBe(true);
    expect(discardBeforeSource('2026-11-20', '2026-11-20')).toBe(false);
    expect(discardBeforeSource('2026-12-01', '2026-11-20')).toBe(false);
    expect(discardBeforeSource('', '2026-11-20')).toBe(false);
    expect(discardBeforeSource('2026-11-19', undefined)).toBe(false);
  });
});

describe('a person’s details in the new boxes', () => {
  it('are found in what is typed as the reason, the method or the material', () => {
    // The same check the form runs on every free-text box, these among them (DocumentNew.tsx).
    expect(personalDataIn(['Descartado por pedido del Sr. Pérez'])).toEqual(['title']);
    expect(personalDataIn(['Retirado por operario, DNI 30.123.456'])).toEqual(['id']);
    expect(personalDataIn(['Triturado; aviso a ops@example.com'])).toEqual(['email']);
    expect(personalDataIn(['Botrytis en la sala 2', 'Triturado y compostado', '3.400'])).toEqual([]);
  });
});

describe('in five languages', () => {
  it('every listed material and weight word has its words', () => {
    for (const [lang, tr] of Object.entries(LANGS)) {
      for (const m of DISCARD_MATERIALS) {
        const w = discardMaterialWords(m, tr);
        expect(w, `${lang} ${m}`).toBe(tr.t(`app.discard.material.${DISCARD_MATERIAL_KEY[m]}` as AppKey));
        expect(w, `${lang} ${m}`).not.toMatch(/^app\./);
      }
      for (const h of WEIGHT_HOW)
        expect(tr.t(`app.discard.weightHow.${WEIGHT_HOW_KEY[h]}` as AppKey)).not.toMatch(/^app\./);
      expect(discardMaterialWords('Other: roots', tr)).toBe(`${tr.t('app.discard.material.other')}: roots`);
    }
    expect(discardMaterialWords('Dried flower', LANGS.es)).toBe('Flor seca');
  });

  it('never says real time or that anything is filed with the regulator', () => {
    for (const [lang, tr] of Object.entries(LANGS)) {
      const not = tr.t('app.discard.guide.not');
      expect(not, lang).toMatch(/ARICCAME/);
      expect(not, lang).toMatch(/Anexo VI/);
      // Not always ARICCAME: routine small discards it has accepted (Anexo VI art. 16), and
      // propagation material under Res. 41/2026, whose actas stay on file.
      expect(not, lang).toMatch(/art\. 16|Art\. 16/);
      expect(not, lang).toMatch(/41\/2026/);
      expect(`${not} ${tr.t('app.discard.guide.text', { id: 'L-1' })}`.toLowerCase(), lang).not.toMatch(
        /tiempo real|real[- ]time|en temps réel|echtzeit|リアルタイム/,
      );
    }
    expect(enT.t('app.discard.guide.not')).toContain('doesn’t notify or report anything');
    expect(LANGS.es.t('app.discard.guide.not')).toContain('No avisa ni informa nada a nadie');
  });
});

/** The facts as the record's page shows them, in English. */
const facts = async (fields: React.ComponentProps<typeof DocumentFacts>['fields']): Promise<string> => {
  const { LanguageProvider } = await import('../i18n');
  vi.stubGlobal('window', {
    localStorage: { getItem: () => null, setItem: () => undefined },
    location: { search: '' },
  });
  try {
    return renderToStaticMarkup(
      React.createElement(LanguageProvider, null, React.createElement(DocumentFacts, { fields })),
    );
  } finally {
    vi.stubGlobal('window', undefined);
  }
};

describe('on the record’s page', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows each detail in its own line, and the kind as a discard', async () => {
    const html = await facts({
      title: 'Discarded from L-1',
      type: 'other',
      issuer: '',
      reference: '',
      issued: '',
      holder: 'Grower',
      notes: discardNotes(
        {
          discarded: '2026-12-01',
          material: 'Fresh flower',
          reason: 'Botrytis',
          weightHow: 'Estimated',
          method: 'Composted',
        },
        'Kept with the acta',
      ),
      files: [],
      about: [{ name: 'Harvest lot L-1', recordId: 'r1' }],
      fieldSchema: DISCARD_SCHEMA_ID,
    });
    expect(html).toContain('data-document-kind="discard"');
    expect(html).toContain('Discarded plants or material');
    for (const k of ['discarded', 'material', 'reason', 'weightHow', 'method'])
      expect(html).toContain(`data-discard-fact="${k}"`);
    expect(html).toContain('Fresh flower');
    expect(html).toContain('Estimated');
    expect(html).toContain('Kept with the acta');
    // The block is shown as facts, not again in the notes.
    expect(html).not.toContain('Discard date: ');
  });

  it('a document that is not a discard shows such lines as its own notes', async () => {
    const html = await facts({
      title: 'Other',
      type: 'other',
      issuer: '',
      reference: '',
      issued: '',
      holder: 'Grower',
      notes: 'Discard date: 2026-12-01',
      files: [],
      about: [],
    });
    expect(html).not.toContain('data-discard-fact');
    expect(html).toContain('Discard date: 2026-12-01');
  });
});
