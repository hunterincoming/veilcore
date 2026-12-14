// A harvest lot's lot sheet (lot-sheet.ts, LotSheetPage.tsx): what it reads from the records this
// browser holds, item by item after Res. ARICCAME 69/2026 Anexo V art. 12, and what it prints.
// All data is test data.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { chainDetailNotes } from './chain-details';
import { chainNotes } from './document-chain';
import { KIND_SCHEMA_ID } from './document-kind';
import { DOCUMENT_PROFILE } from './document-profile';
import type { StrainRecord } from './records';
import type { DateFacts } from './authority-pack';
import { DISCARD_SCHEMA, DISCARD_SCHEMA_ID } from './discard';
import { latestVersionOf, replacedHere } from './latest-version';
import {
  discardCountMissing,
  MAX_LOT_DEPTH,
  lotNumbersOf,
  lotSheetOf,
  originalOf,
  plantsDiscardedOf,
  sheetItems,
  sheetRecords,
  siteAndVarietyOf,
} from './lot-sheet';
import { enT, makeTranslator } from '../i18n/translate';
import { appDe } from '../i18n/app/de';
import { appEs } from '../i18n/app/es';
import { appFr } from '../i18n/app/fr';
import { appJa } from '../i18n/app/ja';
import { LotSheetDocument, sheetLines } from '../components/authority-pack/LotSheetPage';

const LANGS = {
  en: enT,
  de: makeTranslator('de', appDe),
  es: makeTranslator('es', appEs),
  fr: makeTranslator('fr', appFr),
  ja: makeTranslator('ja', appJa),
};
const es = LANGS.es;

const base = (id: string, extra: Record<string, unknown>): StrainRecord => ({
  id,
  strainName: `Doc ${id}`,
  bredBy: 'Grower (test data)',
  dateCreated: '2026-09-10',
  notes: '',
  loggedAt: Date.parse('2026-09-10T12:00:00Z'),
  recordFingerprint: 'ab'.repeat(32),
  ...extra,
});

const doc = (id: string, type: string, about: string[], extra: Record<string, unknown> = {}) =>
  base(id, {
    profile: DOCUMENT_PROFILE,
    document: { type, issuer: '', files: [], about: about.map((a) => ({ name: `named ${a}`, recordId: a })) },
    ...extra,
  });

const chain = (id: string, kind: 'grow-batch' | 'harvest-lot', notes: string, about: string[], values: unknown[]) =>
  doc(id, 'other', about, {
    refId: id,
    notes,
    fieldSchema: KIND_SCHEMA_ID[kind],
    fieldSetRoot: 'cd'.repeat(32),
    fieldSet: { schema: `veilcore/schema/${kind}/v1`, values, fieldSecret: '' },
  });

const plant = base('P-1', { strainName: 'Línea 7 (test)' });
const batch = chain(
  'B-1',
  'grow-batch',
  chainDetailNotes(
    'grow-batch',
    {
      planted: '2026-06-01',
      material: 'Cuttings',
      materialFrom: 'Own mother plants',
      materialLot: 'M-07',
      license: 'LCH-000123',
    },
    chainNotes({ site: 'Sitio', variety: 'Variedad' }, 'Sala 2', 'Línea 7', ''),
  ),
  ['P-1'],
  ['120', '118'],
);
const lot = chain(
  'LCH-000123-2026-0008',
  'harvest-lot',
  chainDetailNotes(
    'harvest-lot',
    { harvested: '2026-09-08', productForm: 'Dried flower' },
    chainNotes({ site: 'Sitio', variety: 'Variedad' }, 'Campo Norte', '', 'Cortado a mano.'),
  ),
  ['B-1'],
  ['118', '51200', '12500'],
);
const report = doc('R-1', 'certificate-of-analysis', [lot.id]);
const remito = doc('T-1', 'transport', [lot.id]);
const unrelated = doc('X-1', 'contract', [lot.id]);
const held = [plant, batch, lot, report, remito, unrelated];

describe('the site and variety lines', () => {
  it('read in any of the five languages, only at the start', () => {
    expect(siteAndVarietyOf('Sitio: Sala 2\nVariedad: Línea 7\nnotes')).toEqual({ site: 'Sala 2', variety: 'Línea 7' });
    expect(siteAndVarietyOf('場所: 温室1\n品種: L7')).toEqual({ site: '温室1', variety: 'L7' });
    expect(siteAndVarietyOf('Sorte: L7')).toEqual({ variety: 'L7' });
    expect(siteAndVarietyOf('Some note\nSite: later')).toEqual({});
    expect(siteAndVarietyOf('Variety: L7\nSite: after')).toEqual({ variety: 'L7' });
  });
});

describe('a lot sheet, from the records held here', () => {
  it('is only for a harvest lot', () => {
    expect(lotSheetOf(batch, held)).toBeUndefined();
    expect(lotSheetOf(plant, held)).toBeUndefined();
  });

  it('reads the lot, its grow batch, the genetics, its lab reports and its transfer documents', () => {
    const s = lotSheetOf(lot, held)!;
    expect(s.lotId).toBe('LCH-000123-2026-0008');
    expect(s.facts).toMatchObject({ harvested: '2026-09-08', productForm: 'Dried flower', site: 'Campo Norte' });
    expect(s.numbers).toEqual({ plants: 118, wetGrams: 51200, dryGrams: 12500 });
    expect(s.batches.map((b) => b.record.id)).toEqual(['B-1']);
    expect(s.sources.map((r) => r.id)).toEqual(['P-1']);
    expect(s.reports.map((r) => r.id)).toEqual(['R-1']);
    expect(s.transfers.map((r) => r.id)).toEqual(['T-1']);
    // The lot has no license line: the batch's, said as the batch's.
    expect(s.license).toEqual({ value: 'LCH-000123', batch });
    expect(s.variety).toEqual({ value: 'Línea 7', from: 'batch' });
    expect(sheetRecords(s).map((r) => r.id)).toEqual(['LCH-000123-2026-0008', 'B-1', 'P-1', 'R-1', 'T-1']);
  });

  it('the lot’s own license and variety come first; a record not held is named, a corrected one left out', () => {
    const own = chain(
      'L-2',
      'harvest-lot',
      chainDetailNotes('harvest-lot', { license: 'LCH-999' }, 'Variety: Own line'),
      ['B-1', 'GONE'],
      [],
    );
    const old = doc('R-old', 'lab-report', ['L-2'], { supersededBy: 'R-new' });
    const s = lotSheetOf(own, [...held, own, old])!;
    expect(s.license).toEqual({ value: 'LCH-999' });
    expect(s.variety).toEqual({ value: 'Own line', from: 'lot' });
    expect(s.missing).toEqual([{ id: 'GONE', name: 'named GONE' }]);
    expect(s.reports).toEqual([]);
    expect(s.numbers).toEqual({});
  });

  it('with no variety line anywhere, the genetics record’s name, said as such', () => {
    const bare = chain('B-2', 'grow-batch', '', ['P-1'], []);
    const l = chain('L-3', 'harvest-lot', '', ['B-2'], []);
    expect(lotSheetOf(l, [plant, bare, l])!.variety).toEqual({ value: 'Línea 7 (test)', from: 'source' });
  });

  it('numbers only from a harvest lot’s own form, whole and safe', () => {
    expect(lotNumbersOf({ ...lot, fieldSet: { ...lot.fieldSet!, values: ['1e3', '-4', null] } })).toEqual({});
    expect(lotNumbersOf(batch)).toEqual({});
  });
});

describe('a lot split from another, or combined from several (Anexo V arts. 8, 9)', () => {
  it('names its lots of origin, follows them to their grow batch, and lists them with their links', () => {
    const part = chain(
      'LCH-000123-2026-0008-A',
      'harvest-lot',
      chainDetailNotes('harvest-lot', { splitFrom: 'LCH-000123-2026-0008' }, ''),
      [lot.id],
      ['40'],
    );
    const s = lotSheetOf(part, [...held, part])!;
    expect(s.originLots.map((r) => r.id)).toEqual([lot.id]);
    expect(s.batches.map((b) => b.record.id)).toEqual(['B-1']);
    expect(
      new Map(sheetLines(s, { company: '', taxId: '', legal: '', technical: '', contact: '' }, es)).get(7),
    ).toEqual(['LCH-000123-2026-0008-A', 'Fracción del lote LCH-000123-2026-0008']);
    const items = sheetItems(s, { dates: new Map(), links: new Map() }, 'es');
    expect(items.map((i) => [i.record.id, i.role])).toEqual([
      ['LCH-000123-2026-0008-A', 'harvest-lot'],
      [lot.id, 'origin-lot'],
      ['B-1', 'grow-batch'],
      ['P-1', 'source'],
    ]);
    const combined = chain(
      'L-NEW',
      'harvest-lot',
      chainDetailNotes('harvest-lot', { combinedFrom: `${lot.id}, ${part.id}` }, ''),
      [lot.id, part.id],
      [],
    );
    const c = lotSheetOf(combined, [...held, part, combined])!;
    expect(
      new Map(sheetLines(c, { company: '', taxId: '', legal: '', technical: '', contact: '' }, es)).get(7),
    ).toEqual(['L-NEW', `Integrado a partir de los lotes ${lot.id}, ${part.id}`]);
  });

  it('lot → combined → part: walks up through the earlier lots to every grow batch (Anexo V, art. 7)', () => {
    const batch2 = chain(
      'B-2',
      'grow-batch',
      chainDetailNotes('grow-batch', { planted: '2026-06-15' }, ''),
      ['P-1'],
      [],
    );
    const lot2 = chain('L-2', 'harvest-lot', '', ['B-2'], []);
    const combined = chain(
      'L-C',
      'harvest-lot',
      chainDetailNotes('harvest-lot', { combinedFrom: `${lot.id}, L-2` }, ''),
      [lot.id, 'L-2'],
      [],
    );
    const part = chain('L-C-A', 'harvest-lot', chainDetailNotes('harvest-lot', { splitFrom: 'L-C' }, ''), ['L-C'], []);
    const s = lotSheetOf(part, [...held, batch2, lot2, combined, part])!;
    expect(s.originLots.map((r) => r.id)).toEqual(['L-C']);
    expect(s.batches.map((b) => b.record.id)).toEqual(['B-1', 'B-2']);
    expect(
      new Map(sheetLines(s, { company: '', taxId: '', legal: '', technical: '', contact: '' }, es)).get(12),
    ).toEqual(['Lote de cultivo B-1: 01/06/2026', 'Lote de cultivo B-2: 15/06/2026']);
  });

  it('a lot received from another holder as a lot of origin: its own link, and its sender’s own record', () => {
    // Bought from another licensee: received here, its own ID and proof code; the sender's lot
    // is receivedFrom, its proof code receivedFromCommitment (what the registry keeps beside it).
    const bought = {
      ...chain('VEIL-R1', 'harvest-lot', '', [], ['30']),
      strainName: 'Lote de cosecha OTRO-0001',
      refId: '',
      receivedFrom: 'VEIL-SENDER1',
      receivedFromCommitment: 'cd'.repeat(32),
    } as StrainRecord;
    const combined = chain(
      'L-MIX',
      'harvest-lot',
      chainDetailNotes('harvest-lot', { combinedFrom: `${lot.id}, Lote de cosecha OTRO-0001` }, ''),
      [lot.id, bought.id],
      [],
    );
    const s = lotSheetOf(combined, [...held, bought, combined])!;
    expect(s.originLots.map((r) => r.id)).toEqual([lot.id, 'VEIL-R1']);
    expect(s.originals.map((o) => [o.received.id, o.original.id, o.original.recordFingerprint])).toEqual([
      ['VEIL-R1', 'VEIL-SENDER1', 'cd'.repeat(32)],
    ]);
    expect(
      new Map(sheetLines(s, { company: '', taxId: '', legal: '', technical: '', contact: '' }, es)).get(7),
    ).toEqual([
      'L-MIX',
      `Integrado a partir de los lotes ${lot.id}, Lote de cosecha OTRO-0001 (Anexo V, art. 9)`,
      'Lote de cosecha OTRO-0001 se recibió de otro titular. Su propio registro del lote: ID VeilCore VEIL-SENDER1.',
    ]);
    // Its check link and date are the sender's own: the proof block follows the received lot's.
    expect(sheetItems(s, { dates: new Map(), links: new Map() }, 'es').map((i) => [i.record.id, i.role])).toEqual([
      ['L-MIX', 'harvest-lot'],
      [lot.id, 'origin-lot'],
      ['VEIL-R1', 'origin-lot'],
      ['VEIL-SENDER1', 'sender-record'],
      ['B-1', 'grow-batch'],
      ['P-1', 'source'],
    ]);
    // Not received, or the sender's proof code not known: no sender's record.
    expect(originalOf(lot)).toBeUndefined();
    expect(originalOf({ ...bought, receivedFromCommitment: undefined })).toBeUndefined();
  });

  it('a loop of lots, or a chain past the limit, stops', () => {
    const a = chain('L-A', 'harvest-lot', '', ['L-B'], []);
    const b = chain('L-B', 'harvest-lot', '', ['L-A', 'B-1'], []);
    expect(lotSheetOf(a, [...held, a, b])!.batches.map((x) => x.record.id)).toEqual(['B-1']);
    // A chain longer than MAX_LOT_DEPTH: the batch at its far end is not reached.
    const long = Array.from({ length: MAX_LOT_DEPTH + 2 }, (_, i) =>
      chain(`L-${i}`, 'harvest-lot', '', [i === MAX_LOT_DEPTH + 1 ? 'B-1' : `L-${i + 1}`], []),
    );
    expect(lotSheetOf(long[0], [...held, ...long])!.batches).toEqual([]);
    expect(lotSheetOf(long[1], [...held, ...long])!.batches.map((x) => x.record.id)).toEqual(['B-1']);
  });
});

// Discarded plants or material sealed about a lot or batch (discard.ts): line 12.15 adds up the
// plants the lot's own discards state and names each one.
const discard = (id: string, about: string[], values: (string | null)[], extra: Record<string, unknown> = {}) =>
  doc(id, 'other', about, {
    fieldSchema: DISCARD_SCHEMA_ID,
    fieldSetRoot: 'ef'.repeat(32),
    fieldSet: { schema: DISCARD_SCHEMA, values, fieldSecret: '' },
    ...extra,
  });

describe('plants discarded (12.15): the lot’s own discards, and each grow batch’s as a subtotal', () => {
  const d1 = discard('D-1', [lot.id], ['3', '900']);
  const d2 = discard('D-2', [lot.id], [null, '200']);
  const d3 = discard('D-3', [lot.id], ['1200', null]);
  // While growing, against the batch: listed with its batch, never added into the lot's own total.
  const onBatch = discard('D-B', ['B-1'], ['40', null]);
  // About both the lot and its batch: counted once, as the lot's.
  const onBoth = discard('D-LB', [lot.id, 'B-1'], ['5', null]);
  const replaced = discard('D-old', [lot.id], ['99', null], { supersededBy: 'D-3' });
  const s = lotSheetOf(lot, [...held, d1, d2, d3, onBatch, onBoth, replaced])!;
  const who = { company: '', taxId: '', legal: '', technical: '', contact: '' };

  it('the lot’s subtotal, then each batch’s, each discard once; a corrected one counts as its correction', () => {
    expect(s.discards.map((r) => r.id)).toEqual(['D-1', 'D-2', 'D-3', 'D-LB']);
    expect(s.plantsDiscarded).toBe(1208);
    expect(s.batchDiscards.map((b) => [b.batch.id, b.discards.map((r) => r.id), b.plants])).toEqual([
      ['B-1', ['D-B'], 40],
    ]);
    expect(new Map(sheetLines(s, who, es)).get(15)).toEqual([
      'De los registros de descarte de este lote: 1.208',
      'Doc D-1 (ID VeilCore D-1)',
      'Doc D-2 (ID VeilCore D-2)',
      'Doc D-3 (ID VeilCore D-3)',
      'Doc D-LB (ID VeilCore D-LB)',
      'De los registros de descarte de su lote de cultivo B-1: 40',
      'Doc D-B (ID VeilCore D-B) (según Lote de cultivo B-1)',
      'Los descartes de un lote de cultivo se cuentan para todo ese lote de cultivo, que pudo dar origen también a otros lotes.',
    ]);
    expect(discardCountMissing(s)).toBe(false);
    // Each discard's own proof block is on the sheet too, named as a discard.
    expect(
      sheetItems(s, { dates: new Map(), links: new Map() }, 'es')
        .filter((i) => i.role === 'discard')
        .map((i) => i.record.id),
    ).toEqual(['D-1', 'D-2', 'D-3', 'D-LB', 'D-B']);
    expect(sheetRecords(s).map((r) => r.id)).toEqual([
      ...sheetRecords(lotSheetOf(lot, held)!).map((r) => r.id),
      'D-1',
      'D-2',
      'D-3',
      'D-LB',
      'D-B',
    ]);
  });

  it('only weights: each discard is named, and the number of plants is still a line to fill in by hand', () => {
    const only = lotSheetOf(lot, [...held, d2])!;
    expect(only.plantsDiscarded).toBeUndefined();
    expect(discardCountMissing(only)).toBe(true);
    expect(new Map(sheetLines(only, who, LANGS.en)).get(15)).toEqual(['Doc D-2 (VeilCore ID D-2)']);
    const html = renderToStaticMarkup(
      React.createElement(LotSheetDocument, {
        sheet: only,
        items: [],
        who,
        madeAt: new Date('2026-12-10T15:00:00Z'),
        tr: es,
      }),
    );
    const row = html.slice(html.indexOf('data-sheet-item="12.15"'), html.indexOf('data-sheet-item="12.16"'));
    expect(row).toContain('data-discard-count-by-hand=""');
    expect(html).toContain('Cantidad de plantas:');
    expect(discardCountMissing(lotSheetOf(lot, held)!)).toBe(false);
  });

  it('a number only from the discard form, whole and safe', () => {
    expect(plantsDiscardedOf(discard('D-x', [lot.id], ['1e3', null]))).toBeUndefined();
    expect(plantsDiscardedOf({ ...d1, fieldSchema: KIND_SCHEMA_ID['harvest-lot'] })).toBeUndefined();
    expect(plantsDiscardedOf(lot)).toBeUndefined();
  });
});

const REPLACED_PLANTED_B1 =
  'named B-1 (ID VeilCore B-1): lo reemplazó una corrección cuya última versión no se encuentra en este navegador, así que su fecha de siembra no se imprime.';

describe('corrected records: every link read at its latest correction', () => {
  // The lot names B-1; B-1 was corrected to B-1c, which has a different planting date.
  const oldBatch = { ...batch, supersededBy: 'B-1c' };
  const fixed = chain(
    'B-1c',
    'grow-batch',
    chainDetailNotes('grow-batch', { planted: '2026-06-05', license: 'LCH-000123' }, ''),
    ['P-1'],
    ['120', '118'],
  );
  const newBatch = {
    ...fixed,
    refId: 'B-1',
    supersedes: { recordId: 'B-1', reason: 'date', descentSeverity: 'cosmetic', termsSeverity: 'cosmetic' },
  } as StrainRecord;
  const onOldBatch = discard('D-OB', ['B-1'], ['7', null]);
  const who = { company: '', taxId: '', legal: '', technical: '', contact: '' };

  it('lot → old batch → correction: the correction’s planting date and proof block, never the replaced one', () => {
    const s = lotSheetOf(lot, [plant, oldBatch, newBatch, lot, report, remito, onOldBatch])!;
    expect(s.batches.map((b) => b.record.id)).toEqual(['B-1c']);
    expect(new Map(sheetLines(s, who, es)).get(12)).toEqual(['05/06/2026']);
    const ids = sheetRecords(s).map((r) => r.id);
    expect(ids).toContain('B-1c');
    expect(ids).not.toContain('B-1');
    expect(sheetItems(s, { dates: new Map(), links: new Map() }, 'es').find((i) => i.record.id === 'B-1c')?.role).toBe(
      'grow-batch',
    );
    // A discard sealed about the batch before it was corrected still counts for it.
    expect(s.batchDiscards.map((b) => [b.batch.id, b.plants])).toEqual([['B-1c', 7]]);
  });

  it('a corrected lot: its sheet still lists what was sealed about the original', () => {
    const oldLot = { ...lot, supersededBy: 'L-c' };
    const newLot = { ...lot, id: 'L-c' };
    const s = lotSheetOf(newLot, [
      plant,
      batch,
      oldLot,
      newLot,
      report,
      remito,
      discard('D-1', [lot.id], ['3', null]),
    ])!;
    expect(s.reports.map((r) => r.id)).toEqual(['R-1']);
    expect(s.transfers.map((r) => r.id)).toEqual(['T-1']);
    expect(s.plantsDiscarded).toBe(3);
  });

  it('a loop of corrections stops instead of running on, and reads as replaced, never current', () => {
    const a = { ...batch, id: 'A', supersededBy: 'B' };
    const b = { ...batch, id: 'B', supersededBy: 'A' };
    expect(latestVersionOf([a, b])('A')).toBeUndefined();
    expect(replacedHere([a, b])('A')).toBe(true);
    expect(latestVersionOf([a, b])('GONE')).toBeUndefined();
    expect(replacedHere([a, b])('GONE')).toBe(false);
  });

  it('a correction not in this browser: the replaced batch is left out and named as replaced, never read as current', () => {
    const s = lotSheetOf(lot, [plant, oldBatch, lot, report, remito, onOldBatch])!;
    expect(latestVersionOf([oldBatch])('B-1')).toBeUndefined();
    expect(s.batches).toEqual([]);
    expect(s.missing).toEqual([{ id: 'B-1', name: 'named B-1', replaced: true, kind: 'grow-batch' }]);
    expect(sheetRecords(s).map((r) => r.id)).not.toContain('B-1');
    // Its planting date and license are not on the sheet; 12.12 says why.
    const lines = new Map(sheetLines(s, who, es));
    expect(lines.get(12)).toEqual([REPLACED_PLANTED_B1]);
    expect(lines.get(6)).toEqual([]);
    const html = renderToStaticMarkup(
      React.createElement(LotSheetDocument, {
        sheet: s,
        items: [],
        who,
        madeAt: new Date('2026-12-10T15:00:00Z'),
        tr: es,
      }),
    );
    expect(html).toContain('data-lot-sheet-replaced=""');
    expect(html).toContain(
      'named B-1 (ID VeilCore B-1) fue reemplazado por una corrección, y su última versión no se encuentra en este navegador, así que esta ficha lo deja fuera.',
    );
    // A record that isn't held at all still reads as missing, not replaced.
    expect(lotSheetOf(lot, [plant, lot])!.missing).toEqual([{ id: 'B-1', name: 'named B-1' }]);
  });

  it('a replacement deleted before the next registry read: the record is left out and marked replaced', () => {
    // B-1 was corrected to B-1c, then B-1c was deleted here; B-1 still names it until the next read.
    const held = [plant, oldBatch, newBatch, lot];
    expect(lotSheetOf(lot, held)!.batches.map((b) => b.record.id)).toEqual(['B-1c']);
    const afterDelete = held.filter((r) => r.id !== 'B-1c');
    expect(replacedHere(afterDelete)('B-1')).toBe(true);
    const s = lotSheetOf(lot, afterDelete)!;
    expect(s.batches).toEqual([]);
    expect(sheetRecords(s).map((r) => r.id)).not.toContain('B-1');
    expect(s.missing).toEqual([{ id: 'B-1', name: 'named B-1', replaced: true, kind: 'grow-batch' }]);
  });

  it('through a lot of origin: a part split from lot L, whose batch was replaced, names it as replaced', () => {
    const part = chain('L-A', 'harvest-lot', chainDetailNotes('harvest-lot', { splitFrom: lot.id }, ''), [lot.id], []);
    const s = lotSheetOf(part, [plant, oldBatch, lot, part])!;
    expect(s.originLots.map((r) => r.id)).toEqual([lot.id]);
    expect(s.batches).toEqual([]);
    expect(s.missing).toEqual([{ id: 'B-1', name: 'named B-1', replaced: true, kind: 'grow-batch' }]);
    expect(new Map(sheetLines(s, who, es)).get(12)).toEqual([REPLACED_PLANTED_B1]);
    expect(sheetRecords(s).map((r) => r.id)).not.toContain('B-1');
  });

  it('two levels up: a part of a combined lot, one of whose lots has a replaced batch, names it as replaced', () => {
    const combined = chain(
      'L-C',
      'harvest-lot',
      chainDetailNotes('harvest-lot', { combinedFrom: `${lot.id}, L-2` }, ''),
      [lot.id, 'L-2'],
      [],
    );
    const batch2 = chain('B-2', 'grow-batch', chainDetailNotes('grow-batch', { planted: '2026-06-15' }, ''), [], []);
    const lot2 = chain('L-2', 'harvest-lot', '', ['B-2'], []);
    const part = chain('L-C-A', 'harvest-lot', chainDetailNotes('harvest-lot', { splitFrom: 'L-C' }, ''), ['L-C'], []);
    const s = lotSheetOf(part, [plant, oldBatch, lot, batch2, lot2, combined, part])!;
    expect(s.originLots.map((r) => r.id)).toEqual(['L-C']);
    expect(s.batches.map((b) => b.record.id)).toEqual(['B-2']);
    expect(s.missing).toEqual([{ id: 'B-1', name: 'named B-1', replaced: true, kind: 'grow-batch' }]);
    expect(new Map(sheetLines(s, who, es)).get(12)).toEqual(['15/06/2026', REPLACED_PLANTED_B1]);
  });

  it('a replaced lot has no sheet of its own: only its latest version does', () => {
    const oldLot = { ...lot, supersededBy: 'L-c' };
    const newLot = { ...lot, id: 'L-c' };
    expect(lotSheetOf(oldLot, [plant, batch, oldLot, newLot])).toBeUndefined();
    expect(lotSheetOf(newLot, [plant, batch, oldLot, newLot])?.lot.id).toBe('L-c');
    // Its correction not held here: still no sheet of the replaced version.
    expect(lotSheetOf(oldLot, [plant, batch, oldLot])).toBeUndefined();
  });
});

describe('the sheet’s lines and page', () => {
  const s = lotSheetOf(lot, held)!;
  const who = { company: 'Cáñamo Test SRL', taxId: '', legal: '', technical: 'Ing. Test', contact: '' };

  it('item by item, in Spanish, after Anexo V art. 12', () => {
    const lines = new Map(sheetLines(s, who, es));
    expect([...lines.keys()]).toEqual(Array.from({ length: 21 }, (_, i) => i + 1));
    expect(lines.get(1)).toEqual(['Cáñamo Test SRL']);
    expect(lines.get(2)).toEqual([]);
    expect(lines.get(4)).toEqual(['Ing. Test']);
    expect(lines.get(6)).toEqual(['LCH-000123 (según Lote de cultivo B-1)']);
    expect(lines.get(7)).toEqual(['LCH-000123-2026-0008']);
    expect(lines.get(8)).toEqual(['Campo Norte']);
    expect(lines.get(10)).toEqual(['Línea 7 (según Lote de cultivo B-1)']);
    expect(lines.get(11)).toEqual([
      'Material de propagación: Esquejes',
      'Origen del material de propagación: Own mother plants',
      'Lote o estampilla del material de propagación: M-07',
    ]);
    expect(lines.get(12)).toEqual(['01/06/2026']);
    expect(lines.get(13)).toEqual(['08/09/2026']);
    expect(lines.get(14)).toEqual(['118']);
    expect(lines.get(16)).toEqual([
      'Peso fresco a la cosecha, plantas enteras cortadas: 51.200 g',
      'Peso seco, tal como se guarda: 12.500 g',
    ]);
    expect(lines.get(18)).toEqual(['Doc R-1 (ID VeilCore R-1)']);
    expect(lines.get(19)).toEqual(['Doc T-1 (ID VeilCore T-1)']);
    for (const n of [9, 15, 17, 20]) expect(lines.get(n), String(n)).toEqual([]);
    expect(lines.get(21)).toEqual(['Forma del producto: Flor seca']);
  });

  it('every key in each language, and no claim it replaces the authorities’ documents or reports to them', () => {
    for (const [lang, tr] of Object.entries(LANGS)) {
      for (const [n] of sheetLines(s, who, tr))
        expect(tr.t(`app.lotsheet.i.${n}` as never), lang).not.toMatch(/^app\./);
      const dates = new Map<string, DateFacts>([[lot.id, { state: 'pending' }]]);
      const items = sheetItems(s, { dates, links: new Map() }, lang);
      expect(items.map((i) => i.role)).toEqual(['harvest-lot', 'grow-batch', 'source', 'report', 'document']);
      const html = renderToStaticMarkup(
        React.createElement(LotSheetDocument, { sheet: s, items, who, madeAt: new Date('2026-12-10T15:00:00Z'), tr }),
      );
      expect(html, lang).not.toContain('app.');
      expect(html, lang).not.toMatch(/tiempo real|ownership|propiedad|dueño/i);
      expect(html, lang).toContain('Anexo V');
      expect(html, lang).toContain('LCH-000123-2026-0008');
    }
    const html = renderToStaticMarkup(
      React.createElement(LotSheetDocument, {
        sheet: s,
        items: sheetItems(s, { dates: new Map(), links: new Map() }, 'es'),
        who,
        madeAt: new Date('2026-12-10T15:00:00Z'),
        tr: es,
      }),
    );
    expect(html).toContain('No reemplaza los registros del lote, las guías de traslado');
    expect(html).toContain('nadie comprobó lo que dice');
    // A line with nothing recorded: blank on paper, said plainly on screen.
    expect(html).toContain('data-sheet-item="12.15" data-sheet-empty=""');
    // Nothing the pack says about an association: an association is named only where the sheet
    // says what applies to one (the rule line, and the top section's heading; docs/argentina-rules.md).
    expect(html).toContain(es.t('app.lotsheet.doc.rule'));
    expect(html).toContain('<h2>Licenciataria o asociación</h2>');
    expect(
      html.replace(es.t('app.lotsheet.doc.rule'), '').replace('<h2>Licenciataria o asociación</h2>', ''),
    ).not.toMatch(/asociación/);
  });
});

// Condition 5 of docs/contract-v2.md 7: a date on a contract VeilCore is still testing is never
// "checked", and its line under the record is the warning, on the lot sheet as in the pack: the
// sheet hands each record's look-up to the pack's code (gatherFacts, ProofBlock, dateLineItems).
describe('a date on a contract still in testing, on the lot sheet', () => {
  const tx = 'ab'.repeat(32);
  const dated = (version: string): DateFacts => ({
    state: 'anchored',
    midnight: {
      network: 'mainnet',
      txHash: tx,
      reportedAt: '2026-11-21T10:00:00Z',
      check: {
        status: 'checked',
        txHash: tx,
        blockHeight: 4242,
        blockTime: Date.parse('2026-11-21T10:02:00Z'),
        indexers: 2,
        contract: { version, address: 'cd'.repeat(32) },
      } as never,
    },
  });
  const s = lotSheetOf(lot, held)!;
  const who = { company: '', taxId: '', legal: '', technical: '', contact: '' };
  const draw = (version: string, tr = es) =>
    renderToStaticMarkup(
      React.createElement(LotSheetDocument, {
        sheet: s,
        items: sheetItems(s, { dates: new Map([[lot.id, dated(version)]]), links: new Map() }, tr.lang),
        who,
        madeAt: new Date('2026-12-10T15:00:00Z'),
        tr,
      }),
    );

  it('version 2 on mainnet: the warning line under the lot, in every language; version 1: none', () => {
    for (const [lang, tr] of Object.entries(LANGS)) {
      const html = draw('v2', tr);
      expect(html, lang).toMatch(/class="warn-line" data-v2-caution=""><strong>⚠ /);
      expect(html, lang).toContain(tr.t('app.verify.anchor.v2Caution').replace(/'/g, '&#x27;'));
    }
    expect(draw('v1')).not.toContain('data-v2-caution');
  });
});
