// Fill from a file (fill-from-file.ts): which column is which, the row picked, the units and the
// refusals. Every file here is made up; the column names are Metrc's own grid headers, or none.
// SPDX-License-Identifier: Apache-2.0

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { toSheet, type Sheet } from './bulk-import';
import {
  FILL_LAYOUTS_KEY,
  FillFileError,
  compact,
  entriesOf,
  guessFill,
  headerUnit,
  isComplete,
  isWeightLeftNow,
  loadFillLayouts,
  mergeFill,
  needsStyle,
  needsUnit,
  FILL_MAX_ROWS,
  numberStyle,
  readCount,
  readFillFile,
  rememberFill,
  searchEntries,
  shown,
  startMapping,
  valueFor,
  type FillMapping,
} from './fill-from-file';
import { readQuantity } from './units';

const HARVESTED = [
  'Harvest Batch',
  'Strain',
  'Location',
  'Plants',
  'Wet Wgt.',
  'Waste',
  "Total Pkg'd",
  "Pkg's",
  'Weight',
  'Restored',
  'Lab Testing',
  'A.H.',
  'Date',
];
const IMMATURE = [
  'Plant Batch',
  'Strain',
  'Location',
  'Type',
  'Hold',
  'Plants',
  'Tracked',
  'Packaged',
  'Destroyed',
  'Source Package',
  'Source Plant',
  'Source Plant Batch',
  'Date',
];
const FLOWERING = [
  'Tag',
  'Strain',
  'Location',
  'Hold',
  'Plant Batch',
  'Plant Batch Type',
  'Plant Batch Date',
  'Phase Date',
  'Harvested',
];

const sheetOf = (rows: string[][], kind: Sheet['kind'] = 'csv', moreRows = false): Sheet =>
  toSheet(
    rows.map((cells, i) => ({ line: i + 1, cells })),
    kind,
    ',',
    [],
    { moreRows },
  );

const harvestSheet = () =>
  sheetOf([
    HARVESTED,
    [
      'TEST-HB-001',
      'Test Strain A',
      'Dry Room 1',
      '95',
      '27,951.7 g',
      '1,200 g',
      '0 g',
      '0',
      '26,751.7 g',
      '0 g',
      'NotSubmitted',
      '',
      '11/14/2026',
    ],
    [
      'TEST-HB-002',
      'Test Strain B',
      'Dry Room 2',
      '40',
      '12.5 lb',
      '0 lb',
      '0 lb',
      '0',
      '12.5 lb',
      '0 lb',
      'NotSubmitted',
      '',
      '11/15/2026',
    ],
  ]);

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
});
afterEach(() => {
  delete (globalThis as { localStorage?: unknown }).localStorage;
});

describe('column names', () => {
  it('compares names by their letters only, any unit in brackets left out', () => {
    expect(compact('Wet Wgt.')).toBe('wetwgt');
    expect(compact("Total Pkg'd")).toBe('totalpkgd');
    expect(compact('TotalWetWeight')).toBe('totalwetweight');
    expect(compact('Wet weight (lb)')).toBe('wetweight');
    expect(compact('  ロット番号 ')).toBe('ロット番号');
  });

  it('recognises a Metrc harvest export: lot, plants and wet weight; never "Weight" as the dry weight', () => {
    const m = guessFill(HARVESTED, 'harvest-lot');
    expect(m.batch).toBe(0);
    expect(m.fields).toEqual({ plantsHarvested: 3, wet: 4 });
    expect(m.fields.dry).toBeUndefined();
    expect(isWeightLeftNow('Weight')).toBe(true);
    expect(isWeightLeftNow('Dry weight')).toBe(false);
  });

  it('recognises a Metrc plant batch export: the batch and its plants, not "Source Plant Batch"', () => {
    const m = guessFill(IMMATURE, 'grow-batch');
    expect(m.batch).toBe(0);
    expect(m.fields).toEqual({ plants: 5 });
  });

  it('recognises a list with one plant per row by its batch column, and nothing to count by itself', () => {
    const m = guessFill(FLOWERING, 'grow-batch');
    expect(m.batch).toBe(4);
    expect(m.fields).toEqual({});
  });

  it('recognises Metrc’s API names and other languages, and a unit column', () => {
    expect(guessFill(['Name', 'PlantCount', 'TotalWetWeight', 'UnitOfWeightName'], 'harvest-lot')).toEqual({
      batch: 0,
      fields: { plantsHarvested: 1, wet: 2 },
      unitColumn: 3,
    });
    expect(guessFill(['Lote', 'Plantas', 'Peso húmedo', 'Peso seco'], 'harvest-lot').fields).toEqual({
      plantsHarvested: 1,
      wet: 2,
      dry: 3,
    });
    expect(guessFill(['Charge', 'Pflanzen', 'Trockengewicht'], 'harvest-lot').fields).toEqual({
      plantsHarvested: 1,
      dry: 2,
    });
    expect(guessFill(['ロット', '株数', '乾燥重量'], 'harvest-lot').fields).toEqual({ plantsHarvested: 1, dry: 2 });
  });

  it('knows nothing about a spreadsheet with its own names: every box is asked', () => {
    const m = guessFill(['Grow room code', 'Heads cut', 'Fresh kilos'], 'harvest-lot');
    expect(m).toEqual({ fields: {} });
  });

  it('reads a unit from a column’s name in brackets', () => {
    expect(headerUnit('Wet weight (lb)')).toBe('lb');
    expect(headerUnit('Peso [kg]')).toBe('kg');
    expect(headerUnit('Area (sq ft)')).toBeUndefined();
    expect(headerUnit('Wet weight')).toBeUndefined();
  });
});

describe('the row picked', () => {
  it('lists each batch once, in file order, leaving out rows with no name (a total at the bottom)', () => {
    const s = sheetOf([
      FLOWERING,
      ['TAG-1', 'A', 'R1', '', 'TEST-PB-01', 'Clone', '', '', '0'],
      ['TAG-2', 'A', 'R1', '', 'TEST-PB-02', 'Clone', '', '', '0'],
      ['TAG-3', 'A', 'R1', '', 'test-pb-01 ', 'Clone', '', '', '0'],
      ['', '', '', '', '', '', '', '', '3'],
    ]);
    const e = entriesOf(s, 4);
    expect(e.map((x) => [x.name, x.rows.length, x.line])).toEqual([
      ['TEST-PB-01', 2, 2],
      ['TEST-PB-02', 1, 3],
    ]);
    expect(searchEntries(e, 'pb-02').map((x) => x.name)).toEqual(['TEST-PB-02']);
    expect(searchEntries(e, '  ').length).toBe(2);
    // No batch column: each row is its own.
    expect(entriesOf(s, 'none').map((x) => x.line)).toEqual([2, 3, 4, 5]);
  });

  it('shows a cell only as plain text: no control or direction characters, cut short', () => {
    expect(shown('=HYPERLINK("http://x.invalid","click")')).toBe('=HYPERLINK("http://x.invalid","click")');
    expect(shown('A\u202eB\u0000C\nD')).toBe('A B C D');
    expect(shown('x'.repeat(200))).toHaveLength(80);
  });
});

describe('the numbers filled', () => {
  const metrcMapping = (): FillMapping => ({
    ...guessFill(HARVESTED, 'harvest-lot'),
    fields: { plantsHarvested: 3, wet: 4, dry: 'none' },
  });

  it('fills a Metrc row: plants, and the wet weight with its unit, sealed in whole grams', () => {
    const s = harvestSheet();
    const [first, second] = entriesOf(s, 0);
    expect(valueFor(s, metrcMapping(), first, 'plantsHarvested', 'en')).toMatchObject({
      ok: true,
      text: '95',
      sealed: 95n,
    });
    const wet = valueFor(s, metrcMapping(), first, 'wet', 'en');
    expect(wet).toMatchObject({ ok: true, text: '27951.7 g', unit: 'g', sealed: 27952n, cell: '27,951.7 g', rows: 1 });
    // What goes in the box reads back to the same grams.
    if (wet?.ok) expect(readQuantity(wet.text, 'weight', 'lb', 'en')).toEqual({ ok: true, sealed: 27952n, unit: 'g' });
    // In pounds: the box gets the number and its picker is set to lb.
    expect(valueFor(s, metrcMapping(), second, 'wet', 'en')).toMatchObject({
      ok: true,
      text: '12.5',
      unit: 'lb',
      sealed: 5670n,
    });
    // "None of these": nothing filled.
    expect(valueFor(s, metrcMapping(), first, 'dry', 'en')).toBeUndefined();
  });

  it('reads the file’s numbers the file’s way, and writes them the page’s way', () => {
    const s = harvestSheet();
    const [first, second] = entriesOf(s, 0);
    // German page, a US file: 27,951.7 g is still 27,952 g, never 28 g.
    expect(valueFor(s, metrcMapping(), first, 'wet', 'de')).toMatchObject({
      ok: true,
      text: '27951,7 g',
      sealed: 27952n,
    });
    expect(valueFor(s, metrcMapping(), second, 'wet', 'de')).toMatchObject({ ok: true, text: '12,5', unit: 'lb' });
    expect(numberStyle(['27,951.7 g', '1,200 g'], false)).toBe('en');
    expect(numberStyle(['27.951,7 g'], false)).toBe('de');
    expect(numberStyle(['1.234.567'], false)).toBe('de');
    expect(numberStyle(['12,5 kg'], false)).toBe('de');
    // Three digits after one mark tells nothing; both ways is no evidence.
    expect(numberStyle(['1,234 kg'], false)).toBeUndefined();
    expect(numberStyle(['1,5', '2.5'], false)).toBeUndefined();
    // An .xlsx number cell is always a decimal point.
    expect(numberStyle(['1234.567'], true)).toBeUndefined();
  });

  it('refuses a number that reads two ways, with both readings, as when typed', () => {
    const s = sheetOf([
      ['Lot', 'Wet weight'],
      ['L-1', '1,234 kg'],
    ]);
    const m: FillMapping = { batch: 0, fields: { wet: 1 } };
    expect(valueFor(s, m, entriesOf(s, 0)[0], 'wet', 'en')).toMatchObject({
      ok: false,
      problem: 'ambiguous',
      a: '1234',
      b: '1.234',
      cell: '1,234 kg',
    });
  });

  it('never gives a bare weight a unit by guessing: the column, a unit column or the grower’s answer says it', () => {
    const bare = sheetOf([
      ['Lot', 'Fresh'],
      ['L-1', '2500'],
    ]);
    const e = entriesOf(bare, 0)[0];
    const m: FillMapping = { batch: 0, fields: { wet: 1, plantsHarvested: 'none', dry: 'none' } };
    expect(needsUnit(bare, m, 'harvest-lot')).toBe(true);
    expect(isComplete(bare, m, 'harvest-lot')).toBe(false);
    expect(valueFor(bare, m, e, 'wet', 'en')).toMatchObject({ ok: false, problem: 'noUnit', cell: '2500' });
    expect(valueFor(bare, { ...m, unit: 'kg' }, e, 'wet', 'en')).toMatchObject({
      ok: true,
      text: '2500',
      unit: 'kg',
      sealed: 2_500_000n,
    });
    expect(valueFor(bare, { ...m, unit: 'none' }, e, 'wet', 'en')).toMatchObject({ ok: false, problem: 'noUnit' });
    expect(isComplete(bare, { ...m, unit: 'none' }, 'harvest-lot')).toBe(true);
    // The column's name says it.
    const named = sheetOf([
      ['Lot', 'Wet weight (lb)'],
      ['L-1', '200'],
    ]);
    expect(needsUnit(named, { batch: 0, fields: { wet: 1 } }, 'harvest-lot')).toBe(false);
    expect(valueFor(named, { batch: 0, fields: { wet: 1 } }, entriesOf(named, 0)[0], 'wet', 'en')).toMatchObject({
      ok: true,
      unit: 'lb',
      sealed: 90718n,
    });
    // A unit column says it, row by row.
    const uom = sheetOf([
      ['Name', 'TotalWetWeight', 'UnitOfWeightName'],
      ['L-1', '2.5', 'Kilograms'],
    ]);
    const um = guessFill(uom.headers, 'harvest-lot');
    expect(needsUnit(uom, um, 'harvest-lot')).toBe(false);
    expect(valueFor(uom, um, entriesOf(uom, 0)[0], 'wet', 'en')).toMatchObject({ ok: true, unit: 'kg', sealed: 2500n });
  });

  it('refuses a weight in a unit that isn’t a weight, and one too small to seal', () => {
    const s = sheetOf([
      ['Lot', 'Wet weight', 'Dry weight'],
      ['L-1', '12 m²', '0.4 g'],
    ]);
    const m: FillMapping = { batch: 0, fields: { wet: 1, dry: 2 } };
    const e = entriesOf(s, 0)[0];
    expect(valueFor(s, m, e, 'wet', 'en')).toMatchObject({ ok: false, problem: 'unit', u: 'm²' });
    expect(valueFor(s, m, e, 'dry', 'en')).toMatchObject({ ok: false, problem: 'tooSmall' });
  });

  it('refuses a count that isn’t whole, and reads one with thousands marks', () => {
    expect(readCount('95')).toBe(95n);
    expect(readCount('1,234')).toBe(1234n);
    expect(readCount('1.234')).toBe(1234n);
    expect(readCount('1 234')).toBe(1234n);
    expect(readCount('95.0')).toBe(95n);
    expect(readCount('12.5')).toBe('notWhole');
    expect(readCount('1,2.34')).toBe('format');
    expect(readCount('=1+1')).toBe('format');
    const s = sheetOf([
      ['Lot', 'Plants'],
      ['L-1', '12.5'],
      ['L-2', ''],
    ]);
    const m: FillMapping = { batch: 0, fields: { plantsHarvested: 1 } };
    const [a, b] = entriesOf(s, 0);
    expect(valueFor(s, m, a, 'plantsHarvested', 'en')).toMatchObject({ ok: false, problem: 'notWhole', cell: '12.5' });
    expect(valueFor(s, m, b, 'plantsHarvested', 'en')).toMatchObject({ ok: false, problem: 'empty' });
  });

  it('counts the rows of a list with one plant per row, and adds weights up exactly, rounded once', () => {
    const s = sheetOf([
      [...FLOWERING, 'Wet weight'],
      ['T1', 'A', 'R', '', 'TEST-PB-01', '', '', '', '0', '0.3 g'],
      ['T2', 'A', 'R', '', 'TEST-PB-01', '', '', '', '0', '0.3 g'],
      ['T3', 'A', 'R', '', 'TEST-PB-02', '', '', '', '0', '0.3 g'],
      ['T4', 'A', 'R', '', 'TEST-PB-01', '', '', '', '0', '1 oz'],
    ]);
    const e = entriesOf(s, 4)[0];
    expect(valueFor(s, { batch: 4, fields: { plantsInFlower: 'count' } }, e, 'plantsInFlower', 'en')).toMatchObject({
      ok: true,
      text: '3',
      sealed: 3n,
      counted: true,
      rows: 3,
    });
    // Same unit: added up as written (0.6 g is 1 g), not each row rounded (0 g + 0 g).
    const same = entriesOf(s, 4)[0];
    const g = valueFor(
      sheetOf([
        ['B', 'W'],
        ['X', '0.3 g'],
        ['X', '0.3 g'],
      ]),
      { batch: 0, fields: { wet: 1 } },
      entriesOf(
        sheetOf([
          ['B', 'W'],
          ['X', '0.3 g'],
          ['X', '0.3 g'],
        ]),
        0,
      )[0],
      'wet',
      'en',
    );
    expect(g).toMatchObject({ ok: true, sealed: 1n, text: '0.6 g', rows: 2 });
    // Mixed units: added up in grams exactly, then rounded once (0.6 g + 28.349523125 g = 29 g).
    expect(valueFor(s, { batch: 4, fields: { wet: 9 } }, same, 'wet', 'en')).toMatchObject({
      ok: true,
      unit: 'g',
      sealed: 29n,
      text: '29',
      rows: 3,
    });
  });

  it('never counts or adds up rows of a file read only in part', () => {
    const s = sheetOf(
      [
        ['Batch', 'Plants'],
        ['B-1', '5'],
        ['B-1', '6'],
        ['B-2', '7'],
      ],
      'csv',
      true,
    );
    const [b1, b2] = entriesOf(s, 0);
    expect(valueFor(s, { batch: 0, fields: { plants: 'count' } }, b2, 'plants', 'en')).toMatchObject({
      ok: false,
      problem: 'cut',
    });
    expect(valueFor(s, { batch: 0, fields: { plants: 1 } }, b1, 'plants', 'en')).toMatchObject({
      ok: false,
      problem: 'cut',
    });
    // One row still fills.
    expect(valueFor(s, { batch: 0, fields: { plants: 1 } }, b2, 'plants', 'en')).toMatchObject({
      ok: true,
      sealed: 7n,
    });
  });

  it('reads an .xlsx number cell as Excel saves it, whatever the page’s language', () => {
    const s = sheetOf(
      [
        ['Lot', 'Wet weight (kg)'],
        ['L-1', '1.234'],
      ],
      'xlsx',
    );
    const v = valueFor(s, { batch: 0, fields: { wet: 1 } }, entriesOf(s, 0)[0], 'wet', 'es');
    expect(v).toMatchObject({ ok: true, unit: 'kg', sealed: 1234n, text: '1,234' });
    if (v?.ok) expect(readQuantity(v.text, 'weight', 'kg', 'es')).toEqual({ ok: true, sealed: 1234n, unit: 'kg' });
  });
});

describe('reading the file', () => {
  const file = (name: string, bytes: Uint8Array) => ({
    name,
    size: bytes.length,
    arrayBuffer: () => Promise.resolve(bytes.slice().buffer),
  });

  it('reads a CSV export with a UTF-8 mark, and one in Windows-1252', async () => {
    const csv = `\uFEFF${HARVESTED.join(',')}\nTEST-HB-001,Test Strain A,Dry Room 1,95,"27,951.7 g",0 g,0 g,0,"27,951.7 g",0 g,NotSubmitted,,11/14/2026\n`;
    const s = await readFillFile(file('harvested.csv', strToU8(csv)));
    expect(s.headers[0]).toBe('Harvest Batch');
    expect(s.rows[0].cells[4]).toBe('27,951.7 g');
    const latin = new Uint8Array([...strToU8('Lot,Peso seco\nL-1,'), 0xe9, ...strToU8('\n')]);
    const l = await readFillFile(file('lots.csv', latin));
    expect(l.rows[0].cells[1]).toBe('é');
  });

  it('refuses an empty file, one with only column names, a picture and a fake .xlsx', async () => {
    const reason = async (name: string, bytes: Uint8Array) => {
      try {
        await readFillFile(file(name, bytes));
        return 'read';
      } catch (e) {
        return e instanceof FillFileError ? e.reason : (e as Error).message;
      }
    };
    expect(await reason('empty.csv', new Uint8Array())).toBe('empty');
    expect(await reason('heads.csv', strToU8('Lot,Plants\n'))).toBe('empty');
    expect(await reason('photo.csv', new Uint8Array([0xff, 0xd8, 0xff, 0x00, 0x10]))).toBe('notSheet');
    expect(await reason('fake.xlsx', strToU8('Lot,Plants\nL-1,5\n'))).toBe('notSheet');
    expect(await reason('old.xls', strToU8('Lot,Plants\nL-1,5\n'))).toMatch(/isn’t read here/);
    const big = { name: 'big.csv', size: 6 * 1024 * 1024, arrayBuffer: () => Promise.reject(new Error('not read')) };
    await expect(readFillFile(big)).rejects.toMatchObject({ reason: 'tooLarge' });
  });

  it('reads an .xlsx formula as its saved value, as text', async () => {
    const xml = (s: string) => strToU8(`<?xml version="1.0" encoding="UTF-8"?>${s}`);
    const zip = zipSync({
      'xl/workbook.xml': xml(
        '<workbook xmlns:r="r"><sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>',
      ),
      'xl/_rels/workbook.xml.rels': xml(
        '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
      ),
      'xl/worksheets/sheet1.xml': xml(
        '<worksheet><sheetData>' +
          '<row r="1"><c r="A1" t="inlineStr"><is><t>Lot</t></is></c><c r="B1" t="inlineStr"><is><t>Wet weight (g)</t></is></c></row>' +
          '<row r="2"><c r="A2" t="inlineStr"><is><t>L-1</t></is></c><c r="B2"><f>SUM(1000,234.5)</f><v>1234.5</v></c></row>' +
          '</sheetData></worksheet>',
      ),
    });
    const s = await readFillFile(file('lots.xlsx', zip));
    expect(s.kind).toBe('xlsx');
    expect(s.rows[0].cells).toEqual(['L-1', '1234.5']);
    const v = valueFor(s, { batch: 0, fields: { wet: 1 } }, entriesOf(s, 0)[0], 'wet', 'en');
    expect(v).toMatchObject({ ok: true, sealed: 1235n, text: '1234.5 g' });
  });
});

describe('remembered columns', () => {
  it('keeps the answers by column name, nothing from the rows, and finds them again in another order', () => {
    const s = harvestSheet();
    const m: FillMapping = {
      ...guessFill(s.headers, 'harvest-lot'),
      fields: { plantsHarvested: 3, wet: 4, dry: 'none' },
    };
    expect(rememberFill(s, m, 'harvest-lot', 1000)).toBe(true);
    const kept = store.get(FILL_LAYOUTS_KEY) ?? '';
    expect(kept).not.toContain('TEST-HB-001');
    expect(kept).not.toContain('27,951.7');
    expect(loadFillLayouts()).toHaveLength(1);
    // The same columns in another order: each answer finds its column by name.
    const moved = sheetOf([
      [...HARVESTED].reverse(),
      [...['TEST-HB-009', 'S', 'L', '9', '1 kg', '0 g', '0 g', '0', '1 kg', '0 g', 'x', '', '11/16/2026']].reverse(),
    ]);
    const again = startMapping(moved, 'harvest-lot');
    expect(again.remembered).toBe(true);
    expect(again.mapping.batch).toBe(12);
    expect(again.mapping.fields).toEqual({ plantsHarvested: 9, wet: 8, dry: 'none' });
    expect(isComplete(again.sheet, again.mapping, 'harvest-lot')).toBe(true);
    // Not for the other form.
    expect(startMapping(moved, 'grow-batch').remembered).toBe(false);
  });

  it('keeps nothing when the column names look like a row of data, or the answers are not all given', () => {
    const data = sheetOf([
      ['L-0001', '95', '27951'],
      ['L-0002', '40', '5670'],
    ]);
    expect(
      rememberFill(data, { batch: 0, fields: { plantsHarvested: 1, wet: 2, dry: 'none' }, unit: 'g' }, 'harvest-lot'),
    ).toBe(false);
    expect(rememberFill(harvestSheet(), { batch: 0, fields: { wet: 4 } }, 'harvest-lot')).toBe(false);
    expect(store.size).toBe(0);
  });

  it('carries on when this browser won’t keep anything', () => {
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    const s = harvestSheet();
    expect(loadFillLayouts()).toEqual([]);
    expect(rememberFill(s, { batch: 0, fields: { plantsHarvested: 3, wet: 4, dry: 'none' } }, 'harvest-lot')).toBe(
      false,
    );
    expect(startMapping(s, 'harvest-lot').remembered).toBe(false);
  });
});

describe('how the file writes numbers, whatever the page’s language', () => {
  const PAGES = ['en', 'de', 'es', 'fr'] as const;
  // Whole-gram weights, as a Metrc export writes them: nothing in the file says which mark is which.
  const wholeGrams = () =>
    sheetOf([
      ['Harvest Batch', 'Plants', 'Wet Wgt.'],
      ['TEST-HB-1', '1,234', '27,952 g'],
      ['TEST-HB-2', '40', '1,200 g'],
    ]);
  const m: FillMapping = { batch: 0, fields: { plantsHarvested: 1, wet: 2, dry: 'none' } };

  it('asks, when a weight reads two ways and no cell shows the file’s way; until then nothing is guessed', () => {
    const s = wholeGrams();
    expect(needsStyle(s, m)).toBe(true);
    expect(isComplete(s, m, 'harvest-lot')).toBe(false);
    for (const lang of PAGES)
      expect(valueFor(s, m, entriesOf(s, 0)[0], 'wet', lang), lang).toMatchObject({ ok: false, problem: 'ambiguous' });
    expect(isComplete(s, { ...m, style: 'en' }, 'harvest-lot')).toBe(true);
  });

  it('seals the same grams on every page once the file’s way is known', () => {
    const s = wholeGrams();
    const [first] = entriesOf(s, 0);
    for (const lang of PAGES) {
      const en = valueFor(s, { ...m, style: 'en' }, first, 'wet', lang);
      expect(en, lang).toMatchObject({ ok: true, sealed: 27952n });
      // What goes in the box reads back the same on that page.
      if (en?.ok)
        expect(readQuantity(en.text, 'weight', en.unit ?? 'g', lang), lang).toMatchObject({ ok: true, sealed: 27952n });
      expect(valueFor(s, { ...m, style: 'de' }, first, 'wet', lang), lang).toMatchObject({ ok: true, sealed: 28n });
      // The plant count the file's way too: "1,234" is 1234 plants in a 1,234.5 file, not whole in a 1.234,5 one.
      expect(valueFor(s, { ...m, style: 'en' }, first, 'plantsHarvested', lang), lang).toMatchObject({
        ok: true,
        sealed: 1234n,
      });
      expect(valueFor(s, { ...m, style: 'de' }, first, 'plantsHarvested', lang), lang).toMatchObject({
        ok: false,
        problem: 'notWhole',
      });
    }
  });

  it('a pound column on any page: "1.234" is 1.234 lb or 1234 lb, as the grower says, never as the page reads it', () => {
    const s = sheetOf([
      ['Lot', 'Wet weight (lb)'],
      ['L-1', '1.234'],
    ]);
    const lm: FillMapping = { batch: 0, fields: { wet: 1, plantsHarvested: 'none', dry: 'none' } };
    expect(needsStyle(s, lm)).toBe(true);
    for (const lang of PAGES) {
      expect(valueFor(s, { ...lm, style: 'en' }, entriesOf(s, 0)[0], 'wet', lang), lang).toMatchObject({
        ok: true,
        sealed: 560n,
      });
      expect(valueFor(s, { ...lm, style: 'de' }, entriesOf(s, 0)[0], 'wet', lang), lang).toMatchObject({
        ok: true,
        sealed: 559_733n,
      });
    }
  });

  it('doesn’t ask when a cell shows the way, or when no weight reads two ways', () => {
    const shows = sheetOf([
      ['Lot', 'Wet weight'],
      ['L-1', '1,234 g'],
      ['L-2', '27,951.7 g'],
    ]);
    const wm: FillMapping = { batch: 0, fields: { wet: 1 } };
    expect(needsStyle(shows, wm)).toBe(false);
    for (const lang of PAGES)
      expect(valueFor(shows, wm, entriesOf(shows, 0)[0], 'wet', lang), lang).toMatchObject({ ok: true, sealed: 1234n });
    const plain = sheetOf([
      ['Lot', 'Wet weight'],
      ['L-1', '27952 g'],
    ]);
    expect(needsStyle(plain, wm)).toBe(false);
    // A plant count alone never asks: it can't have a fraction.
    const counts = sheetOf([
      ['Lot', 'Plants'],
      ['L-1', '1,234'],
    ]);
    expect(needsStyle(counts, { batch: 0, fields: { plantsHarvested: 1 } })).toBe(false);
  });

  it('remembers the answer with the columns', () => {
    const s = wholeGrams();
    expect(rememberFill(s, { ...m, style: 'en' }, 'harvest-lot')).toBe(true);
    const again = startMapping(wholeGrams(), 'harvest-lot');
    expect(again.mapping.style).toBe('en');
    expect(isComplete(again.sheet, again.mapping, 'harvest-lot')).toBe(true);
  });

  it('reads counts the file’s way', () => {
    expect(readCount('1,234', 'en')).toBe(1234n);
    expect(readCount('1.234', 'en')).toBe('notWhole');
    expect(readCount('1.234', 'de')).toBe(1234n);
    expect(readCount('1,234', 'de')).toBe('notWhole');
    expect(readCount('95,0', 'de')).toBe(95n);
    expect(readCount('1 234', 'de')).toBe(1234n);
    expect(readCount('12,5', 'de')).toBe('notWhole');
  });
});

describe('a second fill', () => {
  it('clears what the first fill set and this one doesn’t; keeps what was typed by hand', () => {
    const first = mergeFill<string>({}, {}, undefined, {
      typed: { 0: '30', 1: '101.75', 2: '22.4' },
      units: { 1: 'kg', 2: 'kg' },
    });
    expect(first.typed).toEqual({ 0: '30', 1: '101.75', 2: '22.4' });
    // The plants changed by hand after the fill.
    const typed = { ...first.typed, 0: '31' };
    const second = mergeFill<string>(typed, first.picked, first.last, { typed: { 1: '20' }, units: { 1: 'kg' } });
    expect(second.typed).toEqual({ 0: '31', 1: '20' });
    expect(second.picked).toEqual({ 1: 'kg' });
    expect(second.last).toEqual({ 1: '20' });
    // A box typed by hand before any fill is kept too.
    expect(mergeFill<string>({ 2: '5' }, {}, { 1: '20' }, { typed: { 0: '8' }, units: {} }).typed).toEqual({
      0: '8',
      2: '5',
    });
  });
});

describe('a long list', () => {
  it('reads an .xlsx with one row per plant past the lab import’s 500 rows', async () => {
    const n = 2000;
    let rows =
      '<row r="1"><c r="A1" t="inlineStr"><is><t>Tag</t></is></c><c r="B1" t="inlineStr"><is><t>Plant Batch</t></is></c></row>';
    for (let i = 2; i <= n + 1; i++)
      rows += `<row r="${i}"><c r="A${i}" t="inlineStr"><is><t>T${i}</t></is></c><c r="B${i}" t="inlineStr"><is><t>TEST-PB-01</t></is></c></row>`;
    const xml = (x: string) => strToU8(`<?xml version="1.0" encoding="UTF-8"?>${x}`);
    const zip = zipSync({
      'xl/workbook.xml': xml(
        '<workbook xmlns:r="r"><sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>',
      ),
      'xl/_rels/workbook.xml.rels': xml(
        '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
      ),
      'xl/worksheets/sheet1.xml': xml(`<worksheet><sheetData>${rows}</sheetData></worksheet>`),
    });
    const s = await readFillFile({
      name: 'flowering.xlsx',
      size: zip.length,
      arrayBuffer: () => Promise.resolve(zip.slice().buffer),
    });
    expect(s.moreRows).toBeFalsy();
    expect(s.rows).toHaveLength(n);
    expect(FILL_MAX_ROWS).toBeGreaterThanOrEqual(n);
    const e = entriesOf(s, 1)[0];
    expect(valueFor(s, { batch: 1, fields: { plantsInFlower: 'count' } }, e, 'plantsInFlower', 'en')).toMatchObject({
      ok: true,
      sealed: 2000n,
    });
  });
});
