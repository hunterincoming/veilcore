// Units on the device, for a grow batch's area and the weights of a harvest lot or a discard
// (docs/document-chain.md). The sealed form never changes: area is sealed in m² with two
// decimals (12.50 m² is 1250), weights in whole grams. A grower in New Jersey thinks in square
// feet and pounds, so the number can be typed in those and is converted here, before sealing;
// the sealed value is shown under the box ("Sealed as 929.03 m²"), so nothing is hidden.
//
// Conversions are exact (1 ft² = 0.09290304 m², 1 lb = 453.59237 g, 1 oz = 28.349523125 g) and
// rounded once, to the nearest sealed step. A limit to prove ("at most 2,500 sq ft") is rounded
// so the claim is never stronger than the truth: "at most" rounds up, "at least" rounds down.
//
// A box also takes the number with its unit typed after it ("12.5 lb", "1234.5 g", "2 kg"), as a
// scale typing into the field or a copy from a tracking system gives it. A number that could be
// read two ways ("1,234 kg": 1234 or 1.234) is refused and both readings are said; nothing is guessed.
// The unit picked last is remembered in this browser only (never in the record).
// SPDX-License-Identifier: Apache-2.0

import { CHAIN_SCHEMAS, SCHEMAS, numbersOf, type NumberProblem, type TypedNumbers } from './field-set';

export type AreaUnit = 'sqft' | 'm2';
export type WeightUnit = 'g' | 'kg' | 'lb' | 'oz';
export type Unit = AreaUnit | WeightUnit;
export type UnitKind = 'area' | 'weight';
export type Units = { readonly area: AreaUnit; readonly weight: WeightUnit };

export const UNITS: { readonly area: readonly AreaUnit[]; readonly weight: readonly WeightUnit[] } = {
  area: ['sqft', 'm2'],
  weight: ['g', 'kg', 'lb', 'oz'],
};

/** The unit a slot is sealed in: area in hundredths of a m², weight in whole grams. */
export const SEALED_UNIT: Readonly<Record<UnitKind, Unit>> = { area: 'm2', weight: 'g' };
/** Decimals of the sealed unit as shown (12.50 m², 51200 g). */
export const SEALED_PLACES: Readonly<Record<UnitKind, number>> = { area: 2, weight: 0 };

/** One of each unit, in sealed steps, exactly: steps = typed × num / den. */
const FACTOR: Readonly<Record<Unit, readonly [bigint, bigint]>> = {
  m2: [100n, 1n],
  sqft: [9_290_304n, 1_000_000n], // 0.09290304 m² = 9.290304 hundredths
  g: [1n, 1n],
  kg: [1000n, 1n],
  lb: [45_359_237n, 100_000n], // 453.59237 g
  oz: [28_349_523_125n, 1_000_000_000n], // 28.349523125 g
};

const KIND_OF: Readonly<Record<Unit, UnitKind>> = {
  m2: 'area',
  sqft: 'area',
  g: 'weight',
  kg: 'weight',
  lb: 'weight',
  oz: 'weight',
};

/**
 * Which kind of unit a slot takes, for the forms a holder counts and weighs (CHAIN_SCHEMAS):
 * an area sealed in m² × 100, or a weight sealed in whole grams. Any other slot is typed as before.
 */
export const unitKindOf = (
  schemaId: string,
  slot: { readonly unit?: string; readonly scale?: number },
): UnitKind | undefined => {
  if (!CHAIN_SCHEMAS.includes(schemaId)) return undefined;
  const scale = slot.scale ?? 1;
  if (slot.unit === 'm²' && scale === 100) return 'area';
  if (slot.unit === 'g' && scale === 1) return 'weight';
  return undefined;
};

/** What may follow the number, as people and scales write it, in the five languages. Lower case, no dots. */
const SUFFIX: Readonly<Record<string, Unit>> = {
  g: 'g',
  gr: 'g',
  grs: 'g',
  gram: 'g',
  grams: 'g',
  gramm: 'g',
  gramo: 'g',
  gramos: 'g',
  gramme: 'g',
  grammes: 'g',
  グラム: 'g',
  kg: 'kg',
  kgs: 'kg',
  kilo: 'kg',
  kilos: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  kilogramm: 'kg',
  kilogramo: 'kg',
  kilogramos: 'kg',
  kilogramme: 'kg',
  kilogrammes: 'kg',
  キロ: 'kg',
  キログラム: 'kg',
  lb: 'lb',
  lbs: 'lb',
  pound: 'lb',
  pounds: 'lb',
  pfund: 'lb',
  libra: 'lb',
  libras: 'lb',
  livre: 'lb',
  livres: 'lb',
  ポンド: 'lb',
  oz: 'oz',
  ounce: 'oz',
  ounces: 'oz',
  unze: 'oz',
  unzen: 'oz',
  onza: 'oz',
  onzas: 'oz',
  オンス: 'oz',
  'm²': 'm2',
  m2: 'm2',
  'm^2': 'm2',
  'sq m': 'm2',
  sqm: 'm2',
  '㎡': 'm2',
  平方メートル: 'm2',
  'sq ft': 'sqft',
  sqft: 'sqft',
  'ft²': 'sqft',
  ft2: 'sqft',
  'ft^2': 'sqft',
  sf: 'sqft',
  'pi²': 'sqft',
  pi2: 'sqft',
  'pie²': 'sqft',
  'pies²': 'sqft',
  pies2: 'sqft',
  平方フィート: 'sqft',
};

/** Languages that write a decimal comma (12,5). */
const COMMA_DECIMAL = new Set(['de', 'es', 'fr']);
/** Of those, languages that also group thousands with a dot (51.200). */
const DOT_GROUPS = new Set(['de', 'es']);

/** A typed decimal, exactly: digits / 10^places. */
export type Decimal = { readonly digits: bigint; readonly places: number };

// Up to 30 digits are read, so a number too large for a box is said to be too large (readQuantity),
// not "not a number".
const decimal = (whole: string, frac = ''): Decimal | undefined =>
  whole.length > 30 || frac.length > 9 ? undefined : { digits: BigInt(whole + frac), places: frac.length };

/**
 * The number part, read the way the page's language writes numbers. One reading, two (a single
 * group of three after a mark that could be a thousands mark or a decimal point), or none.
 */
const readDecimal = (text: string, lang: string): { one: Decimal } | { two: [Decimal, Decimal] } | undefined => {
  const s = text.replace(/[\u00a0\u202f'’]/g, ' ').trim();
  if (!s) return undefined;
  const one = (d: Decimal | undefined) => (d ? { one: d } : undefined);
  // Spaces (or apostrophes) between groups of three are always thousands: "51 200", "1 234,5".
  if (/ /.test(s)) {
    const m = /^(\d{1,3}(?: \d{3})+)(?:[.,](\d+))?$/.exec(s);
    return m ? one(decimal(m[1].replace(/ /g, ''), m[2])) : undefined;
  }
  const dots = (s.match(/\./g) ?? []).length;
  const commas = (s.match(/,/g) ?? []).length;
  if (dots && commas) {
    // Both: the last mark is the decimal point, the other groups thousands ("1,234.5", "1.234,5").
    const point = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
    const group = point === '.' ? ',' : '.';
    const [whole, frac, extra] = s.split(point);
    if (extra !== undefined || !new RegExp(`^\\d{1,3}(\\${group}\\d{3})+$`).test(whole) || !/^\d+$/.test(frac))
      return undefined;
    return one(decimal(whole.split(group).join(''), frac));
  }
  if (dots + commas === 0) return /^\d+$/.test(s) ? one(decimal(s)) : undefined;
  const mark = dots ? '.' : ',';
  if (dots + commas > 1)
    return new RegExp(`^\\d{1,3}(\\${mark}\\d{3})+$`).test(s) ? one(decimal(s.split(mark).join(''))) : undefined;
  const [whole, frac] = s.split(mark);
  if (!/^\d+$/.test(whole) || !/^\d+$/.test(frac)) return undefined;
  // One mark before exactly three digits: a thousands mark where the language groups with it
  // (a comma in English and Japanese, a dot in German and Spanish), or a decimal point.
  const groups = mark === ',' ? !COMMA_DECIMAL.has(lang) : DOT_GROUPS.has(lang);
  if (groups && /^[1-9]\d{0,2}$/.test(whole) && frac.length === 3) {
    const a = decimal(whole + frac);
    const b = decimal(whole, frac);
    return a && b ? { two: [a, b] } : undefined;
  }
  return one(decimal(whole, frac));
};

export type Rounding = 'nearest' | 'up' | 'down';

/** A typed quantity in a unit, in sealed steps, rounded once as asked. */
export const toSealed = (d: Decimal, unit: Unit, rounding: Rounding = 'nearest'): bigint => {
  const [num, den] = FACTOR[unit];
  const n = d.digits * num;
  const m = 10n ** BigInt(d.places) * den;
  if (rounding === 'down') return n / m;
  if (rounding === 'up') return (n + m - 1n) / m;
  return (2n * n + m) / (2n * m);
};

const MAX_SEALED = (1n << 64n) - 1n;

export type QuantityProblem = 'format' | 'places' | 'ambiguous' | 'unit' | 'tooSmall' | 'tooBig';
export type ReadQuantity =
  | {
      readonly ok: true;
      /** The number as sealed: hundredths of a m², or whole grams. */
      readonly sealed: bigint;
      /** The unit it was typed in: the one typed after the number, else the one picked. */
      readonly unit: Unit;
    }
  | { readonly ok: false; readonly problem: 'format' }
  /**
   * More than zero, but less than the smallest step the form can seal (1 g, 0.01 m²): "0.4 g" or
   * "0.05 sq ft" would be sealed as 0, a different statement, so it is refused.
   */
  | { readonly ok: false; readonly problem: 'tooSmall' }
  /** More than 12 digits before the point, or more than a slot can hold. */
  | { readonly ok: false; readonly problem: 'tooBig' }
  /**
   * A bare number in the sealed unit with more decimals than it holds ("3,4" in a grams box): most
   * likely another unit, so refused, never rounded (Argentina walkthrough). Typed with its unit
   * ("1234.5 g", as a scale gives it), it is a measurement and is rounded, and the result shown.
   */
  | { readonly ok: false; readonly problem: 'places'; readonly places: number }
  /** Two readings: a (thousands) and b (a decimal), written so each can be typed unambiguously. */
  | { readonly ok: false; readonly problem: 'ambiguous'; readonly a: string; readonly b: string }
  /** What followed the number isn't a unit this box takes (`u`, as typed). */
  | { readonly ok: false; readonly problem: 'unit'; readonly u: string };

/**
 * What a person typed into an area or weight box, as the number sealed. A unit typed after the
 * number wins over the one picked beside the box. Conversions round to the nearest sealed step,
 * unless asked to round up or down (limitInSealed). A bare number in the sealed unit is never
 * rounded: more decimals than it holds is refused, as before.
 */
export const readQuantity = (
  typed: string,
  kind: UnitKind,
  picked: Unit,
  lang: string,
  rounding: Rounding = 'nearest',
): ReadQuantity => {
  const p = parseQuantity(typed, kind, picked, lang);
  if (!p.ok) return p;
  const { d, unit } = p;
  if (!p.said && unit === SEALED_UNIT[kind] && d.places > SEALED_PLACES[kind] && rounding === 'nearest')
    return { ok: false, problem: 'places', places: SEALED_PLACES[kind] };
  return sealedOf(d, unit, rounding);
};

/** A quantity, exactly, in a unit, as the number sealed: refused when too large, or too small to seal. */
export const sealedOf = (d: Decimal, unit: Unit, rounding: Rounding = 'nearest'): ReadQuantity => {
  if (d.digits.toString().length - d.places > 12) return { ok: false, problem: 'tooBig' };
  const sealed = toSealed(d, unit, rounding);
  if (sealed > MAX_SEALED) return { ok: false, problem: 'tooBig' };
  if (sealed === 0n && d.digits > 0n) return { ok: false, problem: 'tooSmall' };
  return { ok: true, sealed, unit };
};

export type ParsedQuantity =
  | {
      readonly ok: true;
      /** The number, exactly as written. */
      readonly d: Decimal;
      /** The unit written after it, else the one picked. */
      readonly unit: Unit;
      /** Whether a unit was written after the number. */
      readonly said: boolean;
    }
  | Extract<ReadQuantity, { ok: false; problem: 'format' | 'ambiguous' | 'unit' }>;

/**
 * The number and unit in what was written, exactly, before any rounding: readQuantity's first
 * half. A file read on the device (fill-from-file.ts) adds rows up from these, then rounds once.
 */
export const parseQuantity = (typed: string, kind: UnitKind, picked: Unit, lang: string): ParsedQuantity => {
  const m = NUMBER_AND_UNIT.exec(typed.trim());
  if (!m) return { ok: false, problem: 'format' };
  let unit = picked;
  if (m[2] !== undefined) {
    const said = m[2].trim();
    const u = suffixUnit(said);
    if (!u || KIND_OF[u] !== kind) return { ok: false, problem: 'unit', u: said };
    unit = u;
  }
  const read = readDecimal(m[1], lang);
  if (!read) return { ok: false, problem: 'format' };
  if ('two' in read) {
    const [a, b] = read.two;
    // Whole grams typed as grams can't have three decimals, so "51.200" g (Spanish) and "1,234" g
    // (English) are thousands. Anywhere a fraction could be meant, both readings are said.
    if (unit === 'g') return { ok: true, d: a, unit, said: m[2] !== undefined };
    const point = COMMA_DECIMAL.has(lang) ? ',' : '.';
    const frac = b.digits.toString().slice(-3);
    const whole = b.digits.toString().slice(0, -3);
    return { ok: false, problem: 'ambiguous', a: a.digits.toString(), b: `${whole}${point}${frac}` };
  }
  return { ok: true, d: read.one, unit, said: m[2] !== undefined };
};

/** A word for a unit, as written after a number or in a column name ("lbs", "Gramm", "kg"), or undefined. */
export const unitFromWord = (word: string): Unit | undefined => suffixUnit(word);

/** Which kind of quantity a unit measures. */
export const kindOfUnit = (u: Unit): UnitKind => KIND_OF[u];

/** A decimal written plainly in a language, with no thousands marks: "27951.7", "27951,7". */
export const decimalText = (d: Decimal, lang: string): string => {
  if (d.places === 0) return d.digits.toString();
  const s = d.digits.toString().padStart(d.places + 1, '0');
  return `${s.slice(0, -d.places)}${COMMA_DECIMAL.has(lang) ? ',' : '.'}${s.slice(-d.places)}`;
};

/** A number, then perhaps a unit after it. */
const NUMBER_AND_UNIT = /^([0-9][0-9.,'’ \u00a0\u202f]*?)\s*([^0-9.,'’\s\u00a0\u202f].*)?$/u;
const suffixUnit = (said: string): Unit | undefined =>
  SUFFIX[said.toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim()];

/** The number part of what was typed, without any unit after it ("2.5 kg" → "2.5"). */
export const numberPart = (typed: string): string => {
  const m = NUMBER_AND_UNIT.exec(typed.trim());
  return m ? m[1].trim() : typed;
};

/**
 * A box left with a unit typed after its number ("2.5 kg"): the number alone and that unit, so
 * the picker beside the box can be set to it and always say what will be sealed. Only when the
 * number alone, in that unit, seals exactly the same; otherwise (like "1234.5 g", which as a bare
 * number in grams would be refused) undefined for the text, and the unit still given.
 */
export const splitUnit = (
  typed: string,
  kind: UnitKind,
  lang: string,
): { readonly unit: Unit; readonly number?: string } | undefined => {
  const m = NUMBER_AND_UNIT.exec(typed.trim());
  if (!m || m[2] === undefined) return undefined;
  const unit = suffixUnit(m[2].trim());
  if (!unit || KIND_OF[unit] !== kind) return undefined;
  const whole = readQuantity(typed, kind, unit, lang);
  if (!whole.ok) return undefined;
  const bare = readQuantity(m[1], kind, unit, lang);
  return bare.ok && bare.sealed === whole.sealed ? { unit, number: m[1].trim() } : { unit };
};

/**
 * A limit typed in the person's unit, in sealed steps, rounded so the claim is never stronger
 * than the truth: "at most" rounds up, "at least" rounds down. "At most 2,500 sq ft" becomes at
 * most 232.26 m² (2,500.03 sq ft), never 232.25 m² (2,499.93 sq ft, which the area might exceed).
 * Proving a number (components/document/ProveNumber.tsx) takes its limit in the sealed unit
 * today; a flow that takes one in the person's unit reads it through here.
 */
export const limitInSealed = (
  typed: string,
  kind: UnitKind,
  picked: Unit,
  lang: string,
  direction: 'at-most' | 'at-least',
): ReadQuantity => readQuantity(typed, kind, picked, lang, direction === 'at-most' ? 'up' : 'down');

const LOCALE: Readonly<Record<string, string>> = { en: 'en-US', de: 'de-DE', es: 'es-AR', fr: 'fr-FR', ja: 'ja-JP' };

/** A sealed number with its sealed unit, the way the language writes numbers: "929.03 m²", "90,718 g". */
export const sealedWords = (sealed: bigint, kind: UnitKind, lang: string): string => {
  const places = SEALED_PLACES[kind];
  const scale = 10n ** BigInt(places);
  const nf = new Intl.NumberFormat(LOCALE[lang] ?? 'en-US', { useGrouping: true });
  const whole = nf.format(sealed / scale);
  const frac = places
    ? `${COMMA_DECIMAL.has(lang) ? ',' : '.'}${(sealed % scale).toString().padStart(places, '0')}`
    : '';
  return `${whole}${frac} ${kind === 'area' ? 'm²' : 'g'}`;
};

/** Whether this browser's person most likely thinks in square feet and pounds: English, set to the US. */
const usCustomary = (lang: string): boolean => {
  if (lang !== 'en') return false;
  try {
    return /^en-us\b/i.test(globalThis.navigator?.language ?? '');
  } catch {
    return false;
  }
};

/** The unit to start with: sq ft and lb in US English, metric everywhere else. */
export const defaultUnits = (lang: string): Units =>
  usCustomary(lang) ? { area: 'sqft', weight: 'lb' } : { area: 'm2', weight: 'g' };

const STORE = 'veilcore.units.v1';

/**
 * The units picked last in this browser, else the language's default. Kept in this browser only,
 * as a convenience: never in a record, never sent. Storage may be missing or refuse; then the default.
 */
export const startingUnits = (lang: string): Units => {
  const start = defaultUnits(lang);
  try {
    const v: unknown = JSON.parse(globalThis.localStorage?.getItem(STORE) ?? 'null');
    if (!v || typeof v !== 'object') return start;
    const o = v as Record<string, unknown>;
    return {
      area: UNITS.area.includes(o.area as AreaUnit) ? (o.area as AreaUnit) : start.area,
      weight: UNITS.weight.includes(o.weight as WeightUnit) ? (o.weight as WeightUnit) : start.weight,
    };
  } catch {
    return start;
  }
};

/** Remember the units picked, in this browser. Nothing happens if storage refuses. */
export const rememberUnits = (units: Units): void => {
  try {
    globalThis.localStorage?.setItem(STORE, JSON.stringify({ area: units.area, weight: units.weight }));
  } catch {
    // A private window or blocked storage: the choice just isn't remembered.
  }
};

/**
 * The unit each box was set to, by slot. A box nobody set starts at the default (startingUnits);
 * each box keeps its own, so setting one never changes another.
 */
export type PickedUnits = Readonly<Partial<Record<number, Unit>>>;

/** The unit a box is in: the one set for it, else the default for its kind. */
export const unitOfSlot = (picked: PickedUnits, defaults: Units, slot: number, kind: UnitKind): Unit => {
  const u = picked[slot];
  return u && KIND_OF[u] === kind ? u : defaults[kind];
};

/**
 * numbersOf (field-set.ts), with each area or weight slot read in its box's unit and converted to
 * the sealed unit. Every other slot is read exactly as before.
 */
export const numbersWithUnits = (
  schemaDocId: string,
  typed: TypedNumbers,
  lang: string,
  units: Units,
  picked: PickedUnits = {},
): { values: (bigint | null)[]; bad: number[]; why: Partial<Record<number, NumberProblem>>; any: boolean } => {
  const base = numbersOf(schemaDocId, typed, lang);
  const values = [...base.values];
  const bad = base.bad.slice();
  const why = { ...base.why };
  for (const s of SCHEMAS[schemaDocId]?.slots ?? []) {
    if (s.type !== 'uint') continue;
    const kind = unitKindOf(schemaDocId, s);
    if (!kind) continue;
    const at = bad.indexOf(s.slot);
    if (at >= 0) bad.splice(at, 1);
    delete why[s.slot];
    values[s.slot] = null;
    const text = (typed[s.slot] ?? '').trim();
    if (!text) continue;
    const q = readQuantity(text, kind, unitOfSlot(picked, units, s.slot, kind), lang);
    if (q.ok) values[s.slot] = q.sealed;
    else {
      bad.push(s.slot);
      why[s.slot] = q.problem === 'ambiguous' || q.problem === 'places' ? q.problem : 'format';
    }
  }
  bad.sort((x, y) => x - y);
  return { values, bad, why, any: values.some((v) => v !== null) };
};
