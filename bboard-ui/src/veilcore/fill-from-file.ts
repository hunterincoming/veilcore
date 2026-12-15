// "Fill from a file" on the grow batch and harvest lot forms (components/document/FillFromFile.tsx).
//
// A licensed grower already has the counts and weights, totalled, in their tracking system
// (Metrc, another seed-to-sale tool, or their own spreadsheet). Typing them again is where
// mistakes come in, so the grower picks that system's export (CSV or .xlsx) and this fills the
// number boxes from the row for their batch or lot. The file is read here, in the browser, with
// the lab import's reader (bulk-import.ts readSheet): it is never uploaded, stored or sealed by
// this step. Sealing the file itself is a separate choice the grower makes, off by default.
//
// Nothing depends on one tracking system. Columns are found by their names, in the five
// languages, and Metrc's own grid headers are among the names known (Plants > Harvested:
// "Harvest Batch", "Plants", "Wet Wgt."; Plants > Immature: "Plant Batch", "Plants"). Any other
// spreadsheet works by answering one question per box ("Which column is the wet weight?").
// The answers are remembered in this browser for files with the same column names
// (veilcore.fill-layouts.v1): the column names and which one fills which box, nothing from the
// rows and not the file's name.
//
// Rules this keeps:
//   - Metrc's "Weight" column is the weight left now (wet weight minus waste and what was
//     packaged). It is never taken as the dry weight by itself: the grower is asked.
//   - A weight carries its unit ("27,951.7 g"), or the column says it ("Wet weight (lb)"), or a
//     unit column does, or the grower says it once for the file. A bare number is never given a
//     unit by guessing.
//   - Numbers are read the way the file writes them (a comma and a point both seen, or a decimal
//     part that isn't three digits), not the way the page's language does. Where the file can't
//     tell, the page's language is used and a number that reads two ways is refused, with both
//     readings, exactly as when typed.
//   - Several rows for one batch (a list with one plant per row) are added up exactly and
//     rounded once; a count of rows is offered for the plant counts. A file cut short (more
//     rows than are read) is never counted or added up.
//   - Cells are only ever shown as text, cut short, with control and direction characters
//     taken out. Nothing in a cell is run, and formulas are read as their saved value.
// SPDX-License-Identifier: Apache-2.0

import { readSheet, withHeaderRow, MAX_FILE_BYTES, type Sheet, type SheetRow } from './bulk-import';
import { headerKeys, looksLikeData, signatureOf } from './import-layouts';
import {
  UNITS,
  decimalText,
  kindOfUnit,
  parseQuantity,
  readQuantity,
  sealedOf,
  unitFromWord,
  type Decimal,
  type QuantityProblem,
  type Unit,
  type WeightUnit,
} from './units';

export type FillKind = 'grow-batch' | 'harvest-lot';
export type FillField = 'plants' | 'plantsInFlower' | 'plantsHarvested' | 'wet' | 'dry';

/** The boxes each form fills, in the order the form shows them. */
export const FIELDS_OF: Readonly<Record<FillKind, readonly FillField[]>> = {
  'grow-batch': ['plants', 'plantsInFlower'],
  'harvest-lot': ['plantsHarvested', 'wet', 'dry'],
};

/** The slot of the form's schema each box is (public/schemas/grow-batch-v1.json, harvest-lot-v1.json). */
export const SLOT_OF: Readonly<Record<FillField, number>> = {
  plants: 0,
  plantsInFlower: 1,
  plantsHarvested: 0,
  wet: 1,
  dry: 2,
};

export const isWeight = (f: FillField): boolean => f === 'wet' || f === 'dry';

/** A column, by its place; "none" (None of these); or "count" (count the rows for this batch). */
export type ColumnPick = number | 'none' | 'count';

export type FillMapping = {
  /** The column that names the batch or lot; "none" when each row is its own; undefined when not answered. */
  readonly batch?: number | 'none';
  /** Each box's column; a box missing here isn't answered yet. */
  readonly fields: Readonly<Partial<Record<FillField, ColumnPick>>>;
  /** A column that gives each row's unit of weight ("UOM", "UnitOfWeightName"): only ever found by its name. */
  readonly unitColumn?: number;
  /** The unit of the file's weights, when neither the cells nor the columns say it: asked once. */
  readonly unit?: WeightUnit | 'none';
  /**
   * How the file writes numbers, when its cells don't show it and a weight reads two ways
   * ("1,234 g"): asked once. "en" is 1,234.5 (a point before the decimals), "de" is 1.234,5.
   */
  readonly style?: NumberStyle;
};

/** How a file writes numbers: "en" 1,234.5 (a decimal point), "de" 1.234,5 (a decimal comma). */
export type NumberStyle = 'en' | 'de';

// ── Column names ─────────────────────────────────────────────────────────────────────────────

/** A column name, compared: lower case, letters and digits only, any unit in brackets left out. */
export const compact = (h: string): string =>
  h
    .normalize('NFKC')
    .replace(/[([][^)\]]*[)\]]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');

/**
 * The names each box's column goes by, most telling first, in the five languages. Metrc's grid
 * headers (Wet Wgt., Plant Batch, Harvest Batch) and its API's (TotalWetWeight, PlantCount, Name)
 * are among them. "Weight" alone is not: in Metrc it is the weight left now, not a dry weight.
 */
const NAMES: Readonly<Record<FillField | 'batch-grow-batch' | 'batch-harvest-lot' | 'unit', readonly string[]>> = {
  'batch-harvest-lot': [
    'harvestbatch',
    'harvestbatchname',
    'harvestname',
    'lot',
    'lotid',
    'lotno',
    'lotnumber',
    'lotname',
    'harvestlot',
    'batch',
    'batchid',
    'batchno',
    'batchnumber',
    'batchname',
    'name',
    'lote',
    'nrodelote',
    'númerodelote',
    'numerodelote',
    'idlote',
    'charge',
    'chargennummer',
    'chargenr',
    'losnummer',
    'numérodelot',
    'numerodelot',
    'ロット',
    'ロット番号',
    'ロットid',
    'バッチ',
    'バッチ番号',
  ],
  'batch-grow-batch': [
    'plantbatch',
    'plantbatchname',
    'batch',
    'batchid',
    'batchno',
    'batchnumber',
    'batchname',
    'growbatch',
    'lot',
    'lotid',
    'name',
    'lote',
    'idlote',
    'charge',
    'chargennummer',
    'numérodelot',
    'numerodelot',
    'ロット',
    'ロット番号',
    'バッチ',
    'バッチ番号',
  ],
  plantsHarvested: [
    'plantsharvested',
    'harvestedplants',
    'plantcount',
    'plants',
    'numberofplants',
    'noofplants',
    'plantas',
    'plantascosechadas',
    'cantidaddeplantas',
    'pflanzen',
    'anzahlpflanzen',
    'plantes',
    'nombredeplantes',
    'plantesrécoltées',
    '株数',
    '収穫株数',
    '本数',
  ],
  plants: [
    'plants',
    'plantcount',
    'numberofplants',
    'noofplants',
    'plantsinbatch',
    'plantas',
    'cantidaddeplantas',
    'pflanzen',
    'anzahlpflanzen',
    'plantes',
    'nombredeplantes',
    '株数',
    '本数',
  ],
  plantsInFlower: [
    'plantsinflower',
    'floweringplants',
    'plantsflowering',
    'inflower',
    'flowering',
    'plantasenfloración',
    'plantasenfloracion',
    'enfloración',
    'blühendepflanzen',
    'inblüte',
    'plantesenfloraison',
    'enfloraison',
    '開花株数',
    '開花中',
  ],
  wet: [
    'wetweight',
    'wetwgt',
    'wetwt',
    'totalwetweight',
    'wetweightatharvest',
    'freshweight',
    'pesohúmedo',
    'pesohumedo',
    'pesofresco',
    'nassgewicht',
    'frischgewicht',
    'poidsfrais',
    'poidshumide',
    '湿重量',
    '生重量',
  ],
  dry: [
    'dryweight',
    'drywgt',
    'drywt',
    'totaldryweight',
    'pesoseco',
    'trockengewicht',
    'poidssec',
    '乾燥重量',
    '乾重量',
  ],
  unit: [
    'uom',
    'unitofweight',
    'unitofweightname',
    'weightunit',
    'unitofmeasure',
    'unitofmeasurename',
    'unit',
    'units',
    'unidad',
    'einheit',
    'unité',
    'unite',
    '単位',
  ],
};

/** The first column, in the order of the names, that goes by one of them; never one already taken. */
const findColumn = (
  keys: readonly string[],
  names: readonly string[],
  taken: ReadonlySet<number>,
): number | undefined => {
  for (const n of names) {
    const i = keys.findIndex((k, at) => k === n && !taken.has(at));
    if (i >= 0) return i;
  }
  return undefined;
};

/** A column called just "Weight" or "Current weight": in a Metrc harvest export, the weight left now. */
export const isWeightLeftNow = (header: string): boolean => ['weight', 'currentweight'].includes(compact(header));

/** The unit a column's name gives in brackets: "Wet weight (lb)", "Peso [kg]". */
export const headerUnit = (header: string): WeightUnit | undefined => {
  const m = /[([]\s*([^)\]]{1,24}?)\s*[)\]]/.exec(header.normalize('NFKC'));
  const u = m ? unitFromWord(m[1]) : undefined;
  return u && kindOfUnit(u) === 'weight' ? (u as WeightUnit) : undefined;
};

/** The columns recognised by their names. A box whose column isn't recognised is left unanswered. */
export const guessFill = (headers: readonly string[], kind: FillKind): FillMapping => {
  const keys = headers.map(compact);
  const taken = new Set<number>();
  const take = (names: readonly string[]) => {
    const i = findColumn(keys, names, taken);
    if (i !== undefined) taken.add(i);
    return i;
  };
  const batch = take(NAMES[`batch-${kind}`]);
  const fields: Partial<Record<FillField, ColumnPick>> = {};
  for (const f of FIELDS_OF[kind]) {
    const i = take(NAMES[f]);
    if (i !== undefined) fields[f] = i;
  }
  const unitColumn = kind === 'harvest-lot' ? take(NAMES.unit) : undefined;
  return { ...(batch !== undefined ? { batch } : {}), fields, ...(unitColumn !== undefined ? { unitColumn } : {}) };
};

// ── Cells ────────────────────────────────────────────────────────────────────────────────────

/** The longest a cell is shown. */
export const SHOWN_MAX = 80;

/**
 * A cell as it is shown: text only, one line, no control or direction-changing characters, cut
 * short. A cell that starts with "=", "+", "-" or "@" (a formula in another spreadsheet) is shown
 * as those characters, never run: it is only ever put on the page as text.
 */
export const shown = (cell: string): string => {
  const s = cell
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > SHOWN_MAX ? `${s.slice(0, SHOWN_MAX - 1)}…` : s;
};

const keyOf = (cell: string): string => cell.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();

// ── Rows ─────────────────────────────────────────────────────────────────────────────────────

/** One batch or lot to pick: its rows in the file (one, or one per plant), and what it is called. */
export type Entry = {
  /** Its name in the file, as shown; undefined when the file has no batch column (each row is its own). */
  readonly name?: string;
  /** The first row it is on, as the spreadsheet numbers it. */
  readonly line: number;
  readonly rows: readonly SheetRow[];
};

/**
 * The batches or lots in the file: rows with the same name in the batch column are one, in the
 * order they first come. A row with nothing in that column (a total at the bottom) is left out.
 */
export const entriesOf = (sheet: Pick<Sheet, 'rows'>, batch: number | 'none' | undefined): Entry[] => {
  if (batch === undefined || batch === 'none') return sheet.rows.map((r) => ({ line: r.line, rows: [r] }));
  const by = new Map<string, { name: string; line: number; rows: SheetRow[] }>();
  for (const r of sheet.rows) {
    const cell = r.cells[batch] ?? '';
    const k = keyOf(cell);
    if (!k) continue;
    const e = by.get(k);
    if (e) e.rows.push(r);
    else by.set(k, { name: shown(cell), line: r.line, rows: [r] });
  }
  return [...by.values()];
};

/** The entries whose name has what was typed in it, in any case. Everything when nothing is typed. */
export const searchEntries = (entries: readonly Entry[], query: string): Entry[] => {
  const q = keyOf(query);
  if (!q) return [...entries];
  return entries.filter((e) => keyOf(e.name ?? String(e.line)).includes(q));
};

// ── Numbers ──────────────────────────────────────────────────────────────────────────────────

/** An .xlsx number cell as Excel saves it: digits and a point, never thousands marks. */
const MACHINE_NUMBER = /^-?\d+(\.\d+)?$/;

/**
 * How the file writes numbers, from what its cells show: "en" (a decimal point), "de" (a decimal
 * comma), or undefined when nothing tells (then the page's language decides, and a number that
 * reads two ways is refused). Evidence: a comma and a point in one number (the last one is the
 * decimal mark), the same mark twice (it groups thousands), or one mark not followed by exactly
 * three digits (a decimal mark). Evidence both ways is no evidence.
 */
export const numberStyle = (cells: readonly string[], xlsx: boolean): NumberStyle | undefined => {
  let point = false;
  let comma = false;
  for (const raw of cells) {
    const c = raw.trim();
    if (!c) continue;
    if (xlsx && MACHINE_NUMBER.test(c)) continue;
    const n = /^[0-9][0-9.,]*/.exec(c)?.[0] ?? '';
    const dots = (n.match(/\./g) ?? []).length;
    const commas = (n.match(/,/g) ?? []).length;
    if (dots && commas) {
      if (n.lastIndexOf('.') > n.lastIndexOf(',')) point = true;
      else comma = true;
    } else if (dots > 1) comma = true;
    else if (commas > 1) point = true;
    else if (dots === 1 && !/\.\d{3}$/.test(n)) point = true;
    else if (commas === 1 && !/,\d{3}$/.test(n)) comma = true;
  }
  return point === comma ? undefined : point ? 'en' : 'de';
};

export type ValueProblem =
  | QuantityProblem
  /** The cell is empty for this batch. */
  | 'empty'
  /** A count that isn't a whole number. */
  | 'notWhole'
  /** A weight with no unit anywhere: in the cell, the column's name, a unit column or the grower's answer. */
  | 'noUnit'
  /** The file has more rows than are read, so its rows can't be counted or added up. */
  | 'cut';

export type FieldValue =
  | {
      readonly ok: true;
      /** What goes in the box: the number written the page's way, and its unit after it when needed. */
      readonly text: string;
      /** The unit the box's picker is set to (weights only). */
      readonly unit?: Unit;
      /** The number sealed: whole plants, or whole grams. */
      readonly sealed: bigint;
      /** As written in the file (one row), for the check: "27,951.7 g". */
      readonly cell?: string;
      /** How many rows were added up or counted (1 for one row). */
      readonly rows: number;
      readonly counted: boolean;
    }
  | {
      readonly ok: false;
      readonly problem: ValueProblem;
      /** For an ambiguous number: its two readings. */
      readonly a?: string;
      readonly b?: string;
      /** For a unit the box doesn't take: the unit as written. */
      readonly u?: string;
      readonly cell?: string;
    };

/**
 * A plant count: whole, perhaps with thousands marks, or a saved .xlsx "95.0". Read the way the
 * file writes numbers when that is known ("1.234" is 1234 in a 1.234,5 file and not whole in a
 * 1,234.5 one). When it isn't, a single group of three after one mark can only be thousands in a
 * count ("1,234" or "1.234" is 1234: a plant count has no fraction).
 */
export const readCount = (cell: string, style?: NumberStyle): bigint | 'notWhole' | 'format' => {
  const c = cell.trim().replace(/[\u00a0\u202f'’]/g, ' ');
  if (/^\d{1,15}$/.test(c)) return BigInt(c);
  if (/^\d{1,3}( \d{3}){1,4}$/.test(c)) return BigInt(c.replace(/\D/g, ''));
  if (!style) {
    if (/^\d{1,3}([,.]\d{3}){1,4}$/.test(c) && new Set(c.replace(/\d/g, '')).size === 1)
      return BigInt(c.replace(/\D/g, ''));
    if (/^\d{1,15}\.0+$/.test(c)) return BigInt(c.split('.')[0]);
    if (/^\d+[.,]\d+$/.test(c)) return 'notWhole';
    return 'format';
  }
  const [group, point] = style === 'en' ? [',', '.'] : ['.', ','];
  const m = new RegExp(`^(\\d{1,3}(?:\\${group}\\d{3}){1,4}|\\d{1,15})(?:\\${point}(\\d+))?$`).exec(c);
  if (!m) return 'format';
  if (m[2] !== undefined && /[1-9]/.test(m[2])) return 'notWhole';
  return BigInt(m[1].split(group).join(''));
};

/** The number part of a cell that reads two ways: one mark, then exactly three digits ("1,234 g", "1.234"). */
const TWO_WAYS = /^(\d{1,3})[.,](\d{3})(?![\d.,])/;

/** The cells of the columns that fill a number box. */
const numberCells = (sheet: Pick<Sheet, 'rows'>, mapping: FillMapping, weightsOnly = false): string[] =>
  (Object.entries(mapping.fields) as [FillField, ColumnPick][])
    .filter(([f, c]) => typeof c === 'number' && (!weightsOnly || isWeight(f)))
    .flatMap(([, c]) => sheet.rows.map((r) => (r.cells[c as number] ?? '').trim()));

const savedNumber = (sheet: Pick<Sheet, 'kind'>, cell: string): boolean =>
  sheet.kind === 'xlsx' && MACHINE_NUMBER.test(cell.trim());

/** How the file writes numbers, from its number columns, else as the grower said. */
export const styleOf = (sheet: Pick<Sheet, 'rows' | 'kind'>, mapping: FillMapping): NumberStyle | undefined =>
  numberStyle(numberCells(sheet, mapping), sheet.kind === 'xlsx') ?? mapping.style;

/**
 * Whether to ask how the file writes numbers: its cells don't show it, and a weight reads two ways
 * ("1,234 g" is 1234 g or 1.234 g). Never left to the page's language: the same file must seal the
 * same grams whatever language the page is in.
 */
export const needsStyle = (sheet: Pick<Sheet, 'rows' | 'kind'>, mapping: FillMapping): boolean =>
  numberStyle(numberCells(sheet, mapping), sheet.kind === 'xlsx') === undefined &&
  numberCells(sheet, mapping, true).some((c) => !savedNumber(sheet, c) && TWO_WAYS.test(c));

/** A weight in the file that reads two ways, as the page would say it: "1234" or "1.234" ("1,234" in de, es, fr). */
export const twoWayExample = (sheet: Pick<Sheet, 'rows' | 'kind'>, mapping: FillMapping): string | undefined =>
  numberCells(sheet, mapping, true).find((c) => !savedNumber(sheet, c) && TWO_WAYS.test(c));

const gcd = (a: bigint, b: bigint): bigint => {
  while (b) [a, b] = [b, a % b];
  return a < 0n ? -a : a;
};

/** Grams, exactly, as a fraction: num / den. */
const GRAMS: Readonly<Record<WeightUnit, readonly [bigint, bigint]>> = {
  g: [1n, 1n],
  kg: [1000n, 1n],
  lb: [45_359_237n, 100_000n],
  oz: [28_349_523_125n, 1_000_000_000n],
};

/** Decimals added up exactly. */
const addDecimals = (ds: readonly Decimal[]): Decimal => {
  const places = Math.max(0, ...ds.map((d) => d.places));
  const digits = ds.reduce((n, d) => n + d.digits * 10n ** BigInt(places - d.places), 0n);
  return { digits, places };
};

/** What fills the box for a weight: the number the page's way, and its unit after it if the bare number would read otherwise. */
const weightText = (d: Decimal, unit: WeightUnit, lang: string, sealed: bigint): string => {
  const bare = decimalText(d, lang);
  const b = readQuantity(bare, 'weight', unit, lang);
  if (b.ok && b.sealed === sealed) return bare;
  return `${bare} ${unit}`;
};

/** The unit a weight cell is in when it says none: the row's unit column, the column's name, or the grower's answer. */
const fallbackUnit = (
  sheet: Pick<Sheet, 'headers'>,
  mapping: FillMapping,
  column: number,
  row: SheetRow,
): WeightUnit | undefined => {
  if (mapping.unitColumn !== undefined) {
    const u = unitFromWord(row.cells[mapping.unitColumn] ?? '');
    if (u && kindOfUnit(u) === 'weight') return u as WeightUnit;
  }
  const h = headerUnit(sheet.headers[column] ?? '');
  if (h) return h;
  return mapping.unit && mapping.unit !== 'none' ? mapping.unit : undefined;
};

/** Whether a weight column has a cell that says no unit, with nothing else to say it: then the grower is asked. */
export const needsUnit = (sheet: Pick<Sheet, 'headers' | 'rows'>, mapping: FillMapping, kind: FillKind): boolean => {
  if (mapping.unitColumn !== undefined) return false;
  return FIELDS_OF[kind].some((f) => {
    const c = mapping.fields[f];
    if (!isWeight(f) || typeof c !== 'number' || headerUnit(sheet.headers[c] ?? '')) return false;
    return sheet.rows.some((r) => {
      const v = (r.cells[c] ?? '').trim();
      if (!v) return false;
      const p = parseQuantity(v, 'weight', 'g', 'en');
      return p.ok && !p.said;
    });
  });
};

/** Whether every box has an answer, and the unit too if it is needed. */
export const isComplete = (
  sheet: Pick<Sheet, 'headers' | 'rows' | 'kind'>,
  mapping: FillMapping,
  kind: FillKind,
): boolean =>
  mapping.batch !== undefined &&
  FIELDS_OF[kind].every((f) => mapping.fields[f] !== undefined) &&
  (!needsUnit(sheet, mapping, kind) || mapping.unit !== undefined) &&
  (!needsStyle(sheet, mapping) || mapping.style !== undefined);

/**
 * What one box is filled with, for the batch picked: its row's cell, the rows added up when the
 * batch has several (one plant per row), or the rows counted. Read the way the file writes
 * numbers; written the way the page's language does.
 */
export const valueFor = (
  sheet: Pick<Sheet, 'headers' | 'rows' | 'kind' | 'moreRows'>,
  mapping: FillMapping,
  entry: Entry,
  field: FillField,
  lang: string,
): FieldValue | undefined => {
  const pick = mapping.fields[field];
  if (pick === undefined || pick === 'none') return undefined;
  if (pick === 'count') {
    if (sheet.moreRows) return { ok: false, problem: 'cut' };
    const n = BigInt(entry.rows.length);
    return { ok: true, text: n.toString(), sealed: n, rows: entry.rows.length, counted: true };
  }
  const cells = entry.rows.map((r) => (r.cells[pick] ?? '').trim());
  const filled = cells.filter(Boolean);
  const one = filled.length === 1 ? shown(filled[0]) : undefined;
  if (filled.length === 0) return { ok: false, problem: 'empty' };
  if (filled.length > 1 && sheet.moreRows) return { ok: false, problem: 'cut' };
  const style = styleOf(sheet, mapping);
  if (!isWeight(field)) {
    let total = 0n;
    for (const c of filled) {
      const n = readCount(c, savedNumber(sheet, c) ? 'en' : style);
      if (n === 'notWhole' || n === 'format') return { ok: false, problem: n, cell: shown(c) };
      total += n;
    }
    return { ok: true, text: total.toString(), sealed: total, cell: one, rows: filled.length, counted: false };
  }
  // A weight: each row's number exactly, in its own unit, read the file's way.
  const parts: { d: Decimal; unit: WeightUnit }[] = [];
  for (const r of entry.rows) {
    const c = (r.cells[pick] ?? '').trim();
    if (!c) continue;
    const two = TWO_WAYS.exec(c);
    if (!style && two && !savedNumber(sheet, c)) {
      // Not known how the file writes numbers (isComplete asks first): refused, never guessed.
      const point = ['de', 'es', 'fr'].includes(lang) ? ',' : '.';
      return { ok: false, problem: 'ambiguous', a: two[1] + two[2], b: `${two[1]}${point}${two[2]}`, cell: shown(c) };
    }
    // With no mark that reads two ways, every language reads the number alike. With one, the file's
    // way says which it is: a thousands mark is taken out, so only a decimal mark is left to read.
    const readLang = savedNumber(sheet, c) ? 'en' : (style ?? lang);
    const groupMark = readLang === 'en' ? ',' : '.';
    const text =
      two && style && !savedNumber(sheet, c) && c[two[1].length] === groupMark
        ? two[1] + c.slice(two[1].length + 1)
        : c;
    const fallback = fallbackUnit(sheet, mapping, pick, r);
    const p = parseQuantity(text, 'weight', fallback ?? 'g', readLang);
    if (!p.ok) return { ...p, ok: false, cell: shown(c) };
    if (!p.said && !fallback) return { ok: false, problem: 'noUnit', cell: shown(c) };
    parts.push({ d: p.d, unit: p.unit as WeightUnit });
  }
  const units = new Set(parts.map((p) => p.unit));
  let d: Decimal;
  let unit: WeightUnit;
  if (units.size === 1) {
    unit = parts[0].unit;
    d = addDecimals(parts.map((p) => p.d));
  } else {
    // Rows in different units: added up exactly in grams, then rounded once.
    let num = 0n;
    let den = 1n;
    for (const p of parts) {
      const [a, b] = GRAMS[p.unit];
      const n = p.d.digits * a;
      const m = 10n ** BigInt(p.d.places) * b;
      num = num * m + n * den;
      den = den * m;
      const g = gcd(num, den) || 1n;
      num /= g;
      den /= g;
    }
    unit = 'g';
    d = { digits: (2n * num + den) / (2n * den), places: 0 };
    if (d.digits === 0n && num > 0n) return { ok: false, problem: 'tooSmall' };
  }
  const q = sealedOf(d, unit);
  if (!q.ok) return { ok: false, problem: q.problem, cell: one };
  return {
    ok: true,
    text: weightText(d, unit, lang, q.sealed),
    unit,
    sealed: q.sealed,
    cell: one,
    rows: parts.length,
    counted: false,
  };
};

// ── Reading the file ─────────────────────────────────────────────────────────────────────────

/**
 * The most rows looked through, CSV or .xlsx: a Flowering list has one row per plant. The lab
 * import's caps on file size (5 MB), unpacked size, tags and shared strings still hold.
 */
export const FILL_MAX_ROWS = 20_000;

export class FillFileError extends Error {
  constructor(
    readonly reason: 'empty' | 'notSheet' | 'tooLarge' | 'read',
    message?: string,
  ) {
    super(message ?? reason);
  }
}

/**
 * The picked file, read on this device. Refused, with a reason: larger than the reader takes,
 * not a table of text (a picture or a PDF picked by mistake: NUL bytes in a CSV), or no rows
 * under the column names. The reader's own plain sentences (a damaged .xlsx, .xls) come through
 * as they are, for errorWords to put in the page's language.
 */
export const readFillFile = async (file: Pick<File, 'name' | 'size' | 'arrayBuffer'>): Promise<Sheet> => {
  if (file.size > MAX_FILE_BYTES) throw new FillFileError('tooLarge');
  if (file.size === 0) throw new FillFileError('empty');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  const utf16 = (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff);
  if (!zip && !utf16 && bytes.subarray(0, 4096).includes(0)) throw new FillFileError('notSheet');
  if (!zip && /\.xlsx$/i.test(file.name)) throw new FillFileError('notSheet');
  const sheet = await readSheet(
    { name: file.name, size: file.size, arrayBuffer: () => Promise.resolve(bytes.buffer) },
    { xlsxRows: FILL_MAX_ROWS },
  );
  const rows = sheet.rows.length > FILL_MAX_ROWS ? sheet.rows.slice(0, FILL_MAX_ROWS) : sheet.rows;
  const cut = { ...sheet, rows, moreRows: sheet.moreRows || sheet.rows.length > FILL_MAX_ROWS || undefined };
  if (cut.headers.length === 0 || cut.rows.length === 0) throw new FillFileError('empty');
  return cut;
};

// ── Remembered columns ───────────────────────────────────────────────────────────────────────

export const FILL_LAYOUTS_KEY = 'veilcore.fill-layouts.v1';
/** The most kept; the one used longest ago goes first. */
export const MAX_FILL_LAYOUTS = 20;

/** A column by its name (headerKeys), or "none", or "count". */
type StoredPick = string;
export type FillLayout = {
  readonly version: 1;
  readonly kind: FillKind;
  /** The file's column names, as one value (import-layouts.ts signatureOf). */
  readonly id: string;
  readonly headerLine: number;
  /** The batch column by its name, or "none". */
  readonly batch: string;
  readonly fields: Readonly<Partial<Record<FillField, StoredPick>>>;
  readonly unit?: WeightUnit | 'none';
  readonly style?: NumberStyle;
  readonly usedAt: number;
};

const NONE = 'none';
const COUNT = 'count';

/** Whether a file's columns can be remembered: named, and no name reads like a row of data. */
export const canRememberFill = (headers: readonly string[]): boolean => {
  const named = headers.filter((h) => !/^Column [A-Z]{1,3}$/.test(h.trim()));
  return named.length > 0 && !named.some(looksLikeData);
};

const validLayout = (v: unknown): v is FillLayout => {
  if (!v || typeof v !== 'object') return false;
  const l = v as Partial<FillLayout>;
  return (
    l.version === 1 &&
    (l.kind === 'grow-batch' || l.kind === 'harvest-lot') &&
    typeof l.id === 'string' &&
    typeof l.headerLine === 'number' &&
    typeof l.batch === 'string' &&
    !!l.fields &&
    typeof l.fields === 'object' &&
    typeof l.usedAt === 'number'
  );
};

export const loadFillLayouts = (): FillLayout[] => {
  try {
    const v = JSON.parse(localStorage.getItem(FILL_LAYOUTS_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter(validLayout).sort((a, b) => b.usedAt - a.usedAt) : [];
  } catch {
    return [];
  }
};

/** The answers, kept by column name. Nothing from the rows, and not the file's name. False when this browser won't keep it. */
export const rememberFill = (
  sheet: Pick<Sheet, 'headers' | 'headerLine' | 'rows' | 'kind'>,
  mapping: FillMapping,
  kind: FillKind,
  now = Date.now(),
): boolean => {
  if (!canRememberFill(sheet.headers) || !isComplete(sheet, mapping, kind)) return false;
  const keys = headerKeys(sheet.headers);
  const name = (p: ColumnPick | undefined): StoredPick =>
    typeof p === 'number' ? keys[p] : p === COUNT ? COUNT : NONE;
  const fields: Partial<Record<FillField, StoredPick>> = {};
  for (const f of FIELDS_OF[kind]) fields[f] = name(mapping.fields[f]);
  const layout: FillLayout = {
    version: 1,
    kind,
    id: signatureOf(sheet.headers),
    headerLine: sheet.headerLine,
    batch: name(mapping.batch),
    fields,
    ...(mapping.unit ? { unit: mapping.unit } : {}),
    ...(mapping.style ? { style: mapping.style } : {}),
    usedAt: now,
  };
  try {
    const rest = loadFillLayouts().filter((l) => !(l.id === layout.id && l.kind === kind));
    localStorage.setItem(FILL_LAYOUTS_KEY, JSON.stringify([layout, ...rest].slice(0, MAX_FILL_LAYOUTS)));
    return true;
  } catch {
    return false;
  }
};

/** A kept layout on this file's columns: each answer finds its column again by name. */
const mappingFrom = (headers: readonly string[], l: FillLayout, kind: FillKind): FillMapping => {
  const keys = headerKeys(headers);
  const at = (s: unknown): ColumnPick | undefined => {
    if (s === NONE) return 'none';
    if (s === COUNT) return 'count';
    if (typeof s !== 'string') return undefined;
    const i = keys.indexOf(s);
    return i >= 0 ? i : undefined;
  };
  const fields: Partial<Record<FillField, ColumnPick>> = {};
  for (const f of FIELDS_OF[kind]) {
    const p = at(l.fields[f]);
    if (p !== undefined) fields[f] = p;
  }
  const b = at(l.batch);
  const guessed = guessFill(headers, kind);
  return {
    ...(b !== undefined && b !== 'count' ? { batch: b } : {}),
    fields,
    ...(guessed.unitColumn !== undefined ? { unitColumn: guessed.unitColumn } : {}),
    ...(l.unit === 'none' || (l.unit && (UNITS.weight as readonly string[]).includes(l.unit)) ? { unit: l.unit } : {}),
    ...(l.style === 'en' || l.style === 'de' ? { style: l.style } : {}),
  };
};

/**
 * The columns for this file: as kept for files with the same column names (on the row they were
 * on last time), else as recognised by their names. `remembered` says which.
 */
export const startMapping = (
  sheet: Sheet,
  kind: FillKind,
  layouts: readonly FillLayout[] = loadFillLayouts(),
): { sheet: Sheet; mapping: FillMapping; remembered: boolean } => {
  for (const l of layouts) {
    if (l.kind !== kind) continue;
    const candidates: Sheet[] = [sheet];
    if (l.headerLine !== sheet.headerLine && sheet.raw.some((r) => r.line === l.headerLine))
      candidates.unshift(withHeaderRow(sheet, l.headerLine));
    for (const s of candidates)
      if (s.headers.length > 0 && signatureOf(s.headers) === l.id)
        return { sheet: s, mapping: mappingFrom(s.headers, l, kind), remembered: true };
  }
  return { sheet, mapping: guessFill(sheet.headers, kind), remembered: false };
};

// ── Filling the boxes ────────────────────────────────────────────────────────────────────────

/** What the last fill put in each box, by slot: a box still holding it was not changed by hand. */
export type LastFill = Readonly<Record<number, string>>;

/**
 * The form's boxes after a fill. A box the last fill set, still as it set it, is cleared when this
 * fill has nothing for it, so another lot's number is never left behind. A box typed or changed
 * by hand is left as it is. The boxes this fill has a number for get it, and their unit.
 */
export const mergeFill = <U>(
  typed: Readonly<Record<number, string>>,
  picked: Readonly<Partial<Record<number, U>>>,
  last: LastFill | undefined,
  fill: { readonly typed: Readonly<Record<number, string>>; readonly units: Readonly<Record<number, U>> },
): { typed: Record<number, string>; picked: Partial<Record<number, U>>; last: LastFill } => {
  const t: Record<number, string> = { ...typed };
  const p: Partial<Record<number, U>> = { ...picked };
  for (const [k, text] of Object.entries(last ?? {})) {
    const slot = Number(k);
    if (fill.typed[slot] === undefined && t[slot] === text) {
      delete t[slot];
      delete p[slot];
    }
  }
  return { typed: { ...t, ...fill.typed }, picked: { ...p, ...fill.units }, last: { ...fill.typed } };
};
