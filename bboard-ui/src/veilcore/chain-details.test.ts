// A batch's and a lot's details that are not counts (chain-details.ts): sealed as labelled lines
// at the start of the notes, read back on the record page, the check page and the pack.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import React from 'react';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CHAIN_DETAIL_LABELS,
  PLANTING_MATERIALS,
  PLANTING_MATERIAL_KEY,
  PRODUCT_FORMS,
  PRODUCT_FORM_KEY,
  chainDetailNotes,
  guardChainNotes,
  harvestDateOk,
  hasChainDetails,
  isCalendarDay,
  localDay,
  parseChainDetails,
  plantedDateOk,
  plantingMaterialValue,
  productFormValue,
  readPlantingMaterial,
  readProductForm,
} from './chain-details';
import { chainNotes } from './document-chain';
import { KIND_SCHEMA_ID } from './document-kind';
import { DOCUMENT_PROFILE } from './document-profile';
import { buildPack, selectPack } from './authority-pack';
import type { StrainRecord } from './records';
import { enT, makeTranslator } from '../i18n/translate';
import { appDe } from '../i18n/app/de';
import { appEs } from '../i18n/app/es';
import { appFr } from '../i18n/app/fr';
import { appJa } from '../i18n/app/ja';
import { PackDocument, detailLinesOf } from '../components/authority-pack/PackDocument';
import { plantingMaterialWords, productFormWords } from '../components/document/DocumentParts';

const LANGS = {
  en: enT,
  de: makeTranslator('de', appDe),
  es: makeTranslator('es', appEs),
  fr: makeTranslator('fr', appFr),
  ja: makeTranslator('ja', appJa),
};

describe('a harvest date', () => {
  it('is a real calendar day, written YYYY-MM-DD', () => {
    expect(isCalendarDay('2026-11-20')).toBe(true);
    expect(isCalendarDay('2024-02-29')).toBe(true);
    for (const bad of ['2026-02-30', '2025-02-29', '2026-13-01', '20-11-2026', '2026-11-2', 'yesterday', ''])
      expect(isCalendarDay(bad), bad).toBe(false);
  });

  it('can’t be later than the day the record is sealed', () => {
    expect(harvestDateOk('2026-12-03', '2026-12-03')).toBe(true);
    expect(harvestDateOk('2026-11-20', '2026-12-03')).toBe(true);
    expect(harvestDateOk('2026-12-04', '2026-12-03')).toBe(false);
    expect(harvestDateOk('2027-01-01', '2026-12-03')).toBe(false);
    expect(harvestDateOk('2026-02-30', '2026-12-03')).toBe(false);
  });

  it('today is this device’s own calendar day', () => {
    expect(localDay(new Date(2026, 11, 3, 23, 59))).toBe('2026-12-03');
    expect(localDay(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
  });
});

describe('a product form', () => {
  it('is sealed in fixed English: a listed form, "Other", or "Other: " and what was typed', () => {
    expect(productFormValue('Dried flower', 'ignored')).toBe('Dried flower');
    expect(productFormValue('Other', '  rosin\n press ')).toBe('Other: rosin press');
    expect(productFormValue('Other', '   ')).toBe('Other');
    expect(productFormValue('', 'anything')).toBe('');
    expect(productFormValue('Not a form', '')).toBe('');
  });

  it('is read back as listed, other, or text as written', () => {
    expect(readProductForm('Fresh frozen')).toEqual({ listed: 'Fresh frozen' });
    expect(readProductForm('Other: rosin')).toEqual({ other: 'rosin' });
    expect(readProductForm('Other')).toEqual({ other: '' });
    expect(readProductForm('Kief')).toEqual({ text: 'Kief' });
  });

  it('every listed form has words in all five languages, distinct from each other', () => {
    for (const [lang, tr] of Object.entries(LANGS)) {
      const words = PRODUCT_FORMS.map((f) => productFormWords(f, tr));
      expect(new Set(words).size, lang).toBe(PRODUCT_FORMS.length);
      for (const w of words) expect(w, lang).not.toMatch(/app\.doc/);
      expect(productFormWords('Other: rosin', tr), lang).toBe(`${tr.t('app.doc.chain.form.other')}: rosin`);
      expect(productFormWords('Kief', tr), lang).toBe('Kief');
    }
    expect(Object.keys(PRODUCT_FORM_KEY)).toEqual([...PRODUCT_FORMS]);
  });
});

// Res. ARICCAME 69/2026 Anexo I art. 78: "el origen de los Órganos de Propagación utilizados"; Anexo V
// arts. 4, 6 and 12: the propagation material and variety used, and the planting date.
describe('what a grow batch was planted from', () => {
  it('the three kinds of propagation material, sealed in fixed English, then "Other"', () => {
    expect([...PLANTING_MATERIALS]).toEqual(['Seeds', 'Cuttings', 'Seedlings']);
    expect(plantingMaterialValue('Cuttings', 'ignored')).toBe('Cuttings');
    expect(plantingMaterialValue('Other', ' tissue\nculture ')).toBe('Other: tissue culture');
    expect(plantingMaterialValue('Other', '')).toBe('Other');
    expect(plantingMaterialValue('', 'anything')).toBe('');
    expect(plantingMaterialValue('Dried flower', '')).toBe('');
    expect(readPlantingMaterial('Seedlings')).toEqual({ listed: 'Seedlings' });
    expect(readPlantingMaterial('Other: tissue culture')).toEqual({ other: 'tissue culture' });
    expect(readPlantingMaterial('Clones')).toEqual({ text: 'Clones' });
    expect(Object.keys(PLANTING_MATERIAL_KEY)).toEqual([...PLANTING_MATERIALS]);
  });

  it('each kind has words in all five languages, distinct; Spanish says semillas, esquejes, plantines', () => {
    for (const [lang, tr] of Object.entries(LANGS)) {
      const words = PLANTING_MATERIALS.map((m) => plantingMaterialWords(m, tr));
      expect(new Set(words).size, lang).toBe(PLANTING_MATERIALS.length);
      for (const w of words) expect(w, lang).not.toMatch(/app\.doc/);
      expect(plantingMaterialWords('Other: tissue culture', tr), lang).toBe(
        `${tr.t('app.doc.chain.prop.other')}: tissue culture`,
      );
    }
    expect(PLANTING_MATERIALS.map((m) => plantingMaterialWords(m, LANGS.es))).toEqual([
      'Semillas',
      'Esquejes',
      'Plantines',
    ]);
  });

  it('a planting date: a real day, not after the day the record is sealed', () => {
    expect(plantedDateOk('2026-12-10', '2026-12-10')).toBe(true);
    expect(plantedDateOk('2026-12-11', '2026-12-10')).toBe(false);
    expect(plantedDateOk('2026-02-30', '2026-12-10')).toBe(false);
  });

  it('sealed after the plan version, read back whole', () => {
    const d = {
      planVersion: 'v3',
      planted: '2026-08-01',
      material: 'Cuttings',
      materialFrom: 'Own mother plants,\nroom 1',
      materialLot: 'M-07',
    };
    const notes = chainDetailNotes('grow-batch', d, 'Site: Room 2');
    expect(notes).toBe(
      'Cultivation plan version: v3\nPlanting date: 2026-08-01\nPropagation material: Cuttings\n' +
        'Propagation material from: Own mother plants, room 1\nPropagation material lot: M-07\n\nSite: Room 2',
    );
    expect(parseChainDetails('grow-batch', notes)).toEqual({
      details: { ...d, materialFrom: 'Own mother plants, room 1' },
      rest: 'Site: Room 2',
    });
    expect(hasChainDetails(parseChainDetails('grow-batch', notes).details)).toBe(true);
    // Never on a harvest lot.
    expect(chainDetailNotes('harvest-lot', { material: 'Seeds', planted: '2026-08-01' }, '')).toBe('');
  });

  it('only some given: only those lines; a planting date that is not a real day is left out', () => {
    expect(chainDetailNotes('grow-batch', { materialLot: 'INASE-0042', planted: '2026-02-30' }, '')).toBe(
      'Propagation material lot: INASE-0042',
    );
    const forged = 'Planting date: last spring\n\nNotes.';
    expect(parseChainDetails('grow-batch', forged)).toEqual({ details: {}, rest: forged });
  });

  it('a batch sealed before keeps reading exactly as it did', () => {
    const before = 'Cultivation plan version: v3\n\nSite: Room 2';
    expect(parseChainDetails('grow-batch', before)).toEqual({ details: { planVersion: 'v3' }, rest: 'Site: Room 2' });
  });

  it('the holder’s own notes can’t pose as one of these lines', () => {
    const own = 'Propagation material from: someone I made up';
    expect(chainDetailNotes('grow-batch', {}, own)).toBe(`Notes:\n${own}`);
    expect(parseChainDetails('grow-batch', `Notes:\n${own}`).details).toEqual({});
  });
});

describe('the license number a batch or lot is grown under', () => {
  it('sealed last on either kind, read back; a lot sealed before reads as it did', () => {
    const lotNotes = chainDetailNotes(
      'harvest-lot',
      { harvested: '2026-11-20', productForm: 'Dried flower', license: ' LCH-000123\n' },
      'Site: Room 2',
    );
    expect(lotNotes).toBe(
      'Harvest date: 2026-11-20\nProduct form: Dried flower\nLicense number: LCH-000123\n\nSite: Room 2',
    );
    expect(parseChainDetails('harvest-lot', lotNotes)).toEqual({
      details: { harvested: '2026-11-20', productForm: 'Dried flower', license: 'LCH-000123' },
      rest: 'Site: Room 2',
    });
    const batchNotes = chainDetailNotes('grow-batch', { planVersion: 'v3', license: 'LCH-000123' }, '');
    expect(batchNotes).toBe('Cultivation plan version: v3\nLicense number: LCH-000123');
    expect(parseChainDetails('grow-batch', batchNotes).details).toEqual({ planVersion: 'v3', license: 'LCH-000123' });
    const before = 'Harvest date: 2026-11-20\n\nSite: Room 2';
    expect(parseChainDetails('harvest-lot', before)).toEqual({
      details: { harvested: '2026-11-20' },
      rest: 'Site: Room 2',
    });
  });

  it('the holder’s own notes can’t pose as it', () => {
    const own = 'License number: one I made up';
    expect(chainDetailNotes('harvest-lot', {}, own)).toBe(`Notes:\n${own}`);
    expect(parseChainDetails('harvest-lot', `Notes:\n${own}`).details).toEqual({});
  });

  it('in the pack, in each language', () => {
    for (const [lang, tr] of Object.entries(LANGS)) {
      const line = tr.t('app.pack.doc.license', { license: 'LCH-000123' });
      expect(line, lang).toContain('LCH-000123');
      expect(line, lang).not.toContain('{');
    }
    expect(LANGS.es.t('app.pack.doc.license', { license: 'LCH-000123' })).toBe('Número de licencia: LCH-000123');
  });
});

// Res. ARICCAME 69/2026, Anexo I, arts. 82 (split) and 83 (combined); Anexo V, arts. 8 (split, -A/-B)
// and 9 (combined, new ID).
describe('a lot combined from other lots, or split from one', () => {
  it('sealed last, read back; a long list of lots is kept whole', () => {
    const many = Array.from({ length: 20 }, (_, i) => `LCH-000123-2026-${String(i).padStart(4, '0')}`).join(', ');
    const notes = chainDetailNotes('harvest-lot', { license: 'LCH-000123', combinedFrom: many }, 'Site: Room 2');
    expect(notes).toBe(`License number: LCH-000123\nCombined from lots: ${many}\n\nSite: Room 2`);
    expect(parseChainDetails('harvest-lot', notes).details).toEqual({ license: 'LCH-000123', combinedFrom: many });
    const split = chainDetailNotes('harvest-lot', { splitFrom: 'LCH-000123-2026-0008' }, '');
    expect(split).toBe('Split from lot: LCH-000123-2026-0008');
    expect(parseChainDetails('harvest-lot', split).details).toEqual({ splitFrom: 'LCH-000123-2026-0008' });
    // Not a grow batch's: a batch is never combined or split here.
    expect(chainDetailNotes('grow-batch', { splitFrom: 'X' }, '')).toBe('');
  });

  it('in the pack, and the holder’s own notes can’t pose as it', () => {
    for (const [lang, tr] of Object.entries(LANGS)) {
      expect(tr.t('app.pack.doc.combinedFrom', { lots: 'A, B' }), lang).toContain('A, B');
      expect(tr.t('app.pack.doc.splitFrom', { lot: 'A' }), lang).not.toContain('{');
    }
    expect(chainDetailNotes('harvest-lot', {}, 'Split from lot: mine')).toBe('Notes:\nSplit from lot: mine');
  });
});

describe('sealed into the notes, and read back', () => {
  const rest = chainNotes({ site: 'Site', variety: 'Variety' }, 'Room 2', 'Lemon Haze', 'Cut by hand.');

  it('a harvest lot: the block, a blank line, then the site, variety and notes as before', () => {
    const notes = chainDetailNotes('harvest-lot', { harvested: '2026-11-20', productForm: 'Dried flower' }, rest);
    expect(notes).toBe(
      'Harvest date: 2026-11-20\nProduct form: Dried flower\n\nSite: Room 2\nVariety: Lemon Haze\nCut by hand.',
    );
    expect(parseChainDetails('harvest-lot', notes)).toEqual({
      details: { harvested: '2026-11-20', productForm: 'Dried flower' },
      rest,
    });
  });

  it('a grow batch: its plan version; a lot’s details are never sealed on a batch', () => {
    const notes = chainDetailNotes('grow-batch', { planVersion: ' v3\n(2026) ', harvested: '2026-11-20' }, '');
    expect(notes).toBe('Cultivation plan version: v3 (2026)');
    expect(parseChainDetails('grow-batch', notes)).toEqual({ details: { planVersion: 'v3 (2026)' }, rest: '' });
    // Read as a harvest lot, a batch's line is not a detail: the notes are the holder's own.
    expect(parseChainDetails('harvest-lot', notes)).toEqual({ details: {}, rest: notes });
  });

  it('nothing given: the notes exactly as before', () => {
    expect(chainDetailNotes('harvest-lot', { harvested: '', productForm: '' }, rest)).toBe(rest);
    expect(chainDetailNotes('grow-batch', { planVersion: '  ' }, '')).toBe('');
    expect(parseChainDetails('harvest-lot', rest)).toEqual({ details: {}, rest });
  });

  it('a harvest date that is not a real day is not sealed, and not read', () => {
    expect(chainDetailNotes('harvest-lot', { harvested: '2026-02-30' }, '')).toBe('');
    const forged = 'Harvest date: last Tuesday\n\nNotes.';
    expect(parseChainDetails('harvest-lot', forged)).toEqual({ details: {}, rest: forged });
  });

  it('the holder’s own notes can’t pose as a block', () => {
    const own = 'Harvest date: 1999-01-01\nmy own words';
    expect(guardChainNotes(own)).toBe(`Notes:\n${own}`);
    const sealed = chainDetailNotes('harvest-lot', {}, own);
    expect(parseChainDetails('harvest-lot', sealed).details).toEqual({});
    expect(guardChainNotes('Just notes')).toBe('Just notes');
  });

  it('a block not ended by a blank line, a label twice, or a record of no kind: the notes whole', () => {
    const run = 'Harvest date: 2026-11-20\nThen my words';
    expect(parseChainDetails('harvest-lot', run)).toEqual({ details: {}, rest: run });
    const twice = 'Harvest date: 2026-11-20\nHarvest date: 2026-11-21';
    expect(parseChainDetails('harvest-lot', twice).details).toEqual({});
    expect(parseChainDetails(undefined, 'Harvest date: 2026-11-20')).toEqual({
      details: {},
      rest: 'Harvest date: 2026-11-20',
    });
  });

  it('the labels are fixed English and each belongs to one kind', () => {
    expect(CHAIN_DETAIL_LABELS.map(([, l, k]) => `${k}:${l}`)).toEqual([
      'harvest-lot:Harvest date: ',
      'harvest-lot:Product form: ',
      'grow-batch:Cultivation plan version: ',
      'grow-batch:Planting date: ',
      'grow-batch:Propagation material: ',
      'grow-batch:Propagation material from: ',
      'grow-batch:Propagation material lot: ',
      'grow-batch:License number: ',
      'harvest-lot:License number: ',
      'harvest-lot:Combined from lots: ',
      'harvest-lot:Split from lot: ',
    ]);
  });
});

describe('the published forms are unchanged', () => {
  it('no slot was added to the grow batch or harvest lot form', () => {
    for (const f of ['grow-batch-v1.json', 'harvest-lot-v1.json']) {
      const s = JSON.parse(readFileSync(new URL(`../../public/schemas/${f}`, import.meta.url), 'utf8')) as {
        slots: unknown[];
      };
      expect(s.slots, f).toHaveLength(3);
    }
  });
});

describe('in the pack for the authority', () => {
  const rec = (id: string, kind: 'grow-batch' | 'harvest-lot', notes: string, about: string[]): StrainRecord =>
    ({
      id,
      strainName: `Doc ${id}`,
      bredBy: 'E2E association (test data)',
      dateCreated: '2026-09-10',
      notes,
      loggedAt: Date.parse('2026-09-10T12:00:00Z'),
      recordFingerprint: 'ab'.repeat(32),
      profile: DOCUMENT_PROFILE,
      refId: id,
      document: { type: 'other', issuer: '', files: [], about: about.map((a) => ({ name: a, recordId: a })) },
      fieldSchema: KIND_SCHEMA_ID[kind],
      fieldSetRoot: 'cd'.repeat(32),
      fieldSet: { schema: `veilcore/schema/${kind}/v1`, values: ['10', null, null], fieldSecret: '' },
    }) as unknown as StrainRecord;
  const batch = rec('B-1', 'grow-batch', chainDetailNotes('grow-batch', { planVersion: 'v3' }, 'Site: Room 2'), []);
  const lot = rec(
    'L-1',
    'harvest-lot',
    chainDetailNotes('harvest-lot', { harvested: '2026-09-08', productForm: 'Other: rosin' }, ''),
    ['B-1'],
  );

  it('each batch’s plan version and each lot’s harvest date and form, in the pack’s language', () => {
    for (const [lang, tr] of Object.entries(LANGS)) {
      expect(detailLinesOf(batch, tr), lang).toEqual([tr.t('app.pack.doc.plan', { plan: 'v3' })]);
      expect(detailLinesOf(lot, tr), lang).toEqual([
        // dd/mm/aaaa in a Spanish pack (Argentina), as written otherwise.
        tr.t('app.pack.doc.harvested', { date: lang === 'es' ? '08/09/2026' : '2026-09-08' }),
        tr.t('app.pack.doc.form', { form: `${tr.t('app.doc.chain.form.other')}: rosin` }),
      ]);
      const p = buildPack(
        selectPack([batch, lot], { from: '2026-05-19', to: '2026-11-18' }),
        {
          dates: new Map(),
          labs: new Map(),
          links: new Map(),
        },
        {},
        { madeAt: new Date('2026-11-18T15:00:00Z'), locked: 0 },
      );
      const html = renderToStaticMarkup(React.createElement(PackDocument, { pack: p, tr }));
      expect(html.match(/data-pack-detail=""/g), lang).toHaveLength(3);
      expect(html, lang).toContain(lang === 'es' ? '08/09/2026' : '2026-09-08');
    }
  });

  it('what a batch was planted from, in the pack’s language', () => {
    const planted = rec(
      'B-2',
      'grow-batch',
      chainDetailNotes(
        'grow-batch',
        { planted: '2026-08-01', material: 'Seeds', materialFrom: 'Semillería (RNCyFS 1234)', materialLot: 'L-77' },
        '',
      ),
      [],
    );
    for (const [lang, tr] of Object.entries(LANGS))
      expect(detailLinesOf(planted, tr), lang).toEqual([
        tr.t('app.pack.doc.planted', { date: lang === 'es' ? '01/08/2026' : '2026-08-01' }),
        tr.t('app.pack.doc.material', { material: plantingMaterialWords('Seeds', tr) }),
        tr.t('app.pack.doc.materialFrom', { from: 'Semillería (RNCyFS 1234)' }),
        tr.t('app.pack.doc.materialLot', { lot: 'L-77' }),
      ]);
    expect(detailLinesOf(planted, LANGS.es)[1]).toBe('Material de propagación: Semillas');
  });

  it('a lot’s license number, after its other details', () => {
    const licensed = rec(
      'L-3',
      'harvest-lot',
      chainDetailNotes('harvest-lot', { harvested: '2026-09-08', license: 'LCH-000123' }, ''),
      [],
    );
    for (const [lang, tr] of Object.entries(LANGS))
      expect(detailLinesOf(licensed, tr), lang).toEqual([
        tr.t('app.pack.doc.harvested', { date: lang === 'es' ? '08/09/2026' : '2026-09-08' }),
        tr.t('app.pack.doc.license', { license: 'LCH-000123' }),
      ]);
  });

  it('a record with none, or another document: no lines', () => {
    expect(detailLinesOf(rec('L-2', 'harvest-lot', 'Site: Room 2', []), enT)).toEqual([]);
    expect(detailLinesOf({ ...lot, fieldSchema: undefined }, enT)).toEqual([]);
  });
});
