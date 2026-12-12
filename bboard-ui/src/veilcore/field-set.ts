// The numbers on a certificate, sealed so one can be proved later without showing the rest
// (SPEC 4.5 field sets; docs/claims-screen.md).
//
// A document record (document-profile.ts) can carry a field set: the numbers typed from the
// certificate, each in a slot of a published schema, each salted, all under one root. The
// record seals only the schema's id and the root (fieldSchema, fieldSetRoot). The numbers and
// the 32-byte field secret the salts come from stay in the holder's own copy of the record
// (`fieldSet`), which the registry keeps sealed like the rest of it and never reads.
//
// The schemas are public documents (public/schemas/, served at /schemas/ on the site): a claim
// names a schema id, and a checker recomputes it from the document, so "slot 0 is total THC in
// percent times 1000" can't be reread as anything else.
// SPDX-License-Identifier: Apache-2.0

import {
  FIELD_SLOTS,
  ABSENT_VALUE,
  fieldSchemaId,
  fieldSetRootOf,
  numberSlotValue,
  sealFieldSet,
  type FieldSchema,
  type FieldSet,
} from 'veilcore-records';
import { LAB_SIGNING_ENABLED } from '../config/network';
import potency from '../../public/schemas/potency-v1.json';
import seedQuality from '../../public/schemas/seed-quality-v1.json';
import varietySimilarity from '../../public/schemas/variety-similarity-v1.json';
import varietyIdentity from '../../public/schemas/variety-identity-v1.json';
import animalParentage from '../../public/schemas/animal-parentage-v1.json';
import pathogen from '../../public/schemas/pathogen-v1.json';
import geneticMatch from '../../public/schemas/genetic-match-v1.json';
import lineageCheck from '../../public/schemas/lineage-check-v1.json';
import dnaMark from '../../public/schemas/dna-mark-v1.json';
import viability from '../../public/schemas/viability-v1.json';
import labRetraction from '../../public/schemas/lab-retraction-v1.json';
import growBatch from '../../public/schemas/grow-batch-v1.json';
import harvestLot from '../../public/schemas/harvest-lot-v1.json';
import discard from '../../public/schemas/discard-v1.json';

/** The published schemas this site seals numbers under, by their document id. */
export const SCHEMAS: Readonly<Record<string, FieldSchema>> = {
  [potency.id]: potency as FieldSchema,
  [seedQuality.id]: seedQuality as FieldSchema,
  // Genetic results a laboratory signs (docs/lab-signing.md): only offered to a lab sending a
  // report, never for a holder to type, since a number nobody measured proves nothing here.
  [varietySimilarity.id]: varietySimilarity as FieldSchema,
  [varietyIdentity.id]: varietyIdentity as FieldSchema,
  [animalParentage.id]: animalParentage as FieldSchema,
  // The calls of a lab result v2 (lab-result.ts): each filled from the result's own form
  // (pathogen, comparison, parentage check, DNA mark, viability, withdrawal), never typed slot by slot.
  [pathogen.id]: pathogen as FieldSchema,
  [geneticMatch.id]: geneticMatch as FieldSchema,
  [lineageCheck.id]: lineageCheck as FieldSchema,
  [dnaMark.id]: dnaMark as FieldSchema,
  [viability.id]: viability as FieldSchema,
  [labRetraction.id]: labRetraction as FieldSchema,
  // The links of a production chain (docs/document-chain.md): a grow batch and a harvest lot,
  // counted and weighed by the holder. Offered from the guided start on "Seal a document", never
  // in the list of a certificate's numbers.
  [growBatch.id]: growBatch as FieldSchema,
  [harvestLot.id]: harvestLot as FieldSchema,
  // Plants or material discarded from a batch or lot (discard.ts): offered only from the batch's
  // or lot's own page, never in the list of a certificate's numbers.
  [discard.id]: discard as FieldSchema,
};
export type SchemaName = keyof typeof SCHEMAS;

/** The forms a lab result v2 fills from its own fields (lab-result.ts), one per kind of result. */
export const RESULT_CALL_SCHEMAS: readonly string[] = [
  pathogen.id,
  geneticMatch.id,
  lineageCheck.id,
  dnaMark.id,
  viability.id,
  labRetraction.id,
];

/** Forms only a laboratory fills, with its report (lab-numbers.ts, lab-result.ts). */
export const LAB_ONLY_SCHEMAS: readonly string[] = [
  varietySimilarity.id,
  varietyIdentity.id,
  animalParentage.id,
  ...RESULT_CALL_SCHEMAS,
];

/** The forms of a production chain (document-kind.ts, discard.ts): each has its own guided start. */
export const CHAIN_SCHEMAS: readonly string[] = [growBatch.id, harvestLot.id, discard.id];

/** The forms a holder is offered when sealing the numbers on a certificate. */
export const OFFERED_SCHEMAS: readonly string[] = Object.keys(SCHEMAS).filter(
  (id) => !LAB_ONLY_SCHEMAS.includes(id) && !CHAIN_SCHEMAS.includes(id),
);

/** The forms a laboratory is offered when it adds numbers to a report (none where LAB_SIGNING_ENABLED is off). */
export const LAB_SCHEMAS: readonly string[] = LAB_SIGNING_ENABLED
  ? Object.keys(SCHEMAS).filter((id) => !CHAIN_SCHEMAS.includes(id) && !RESULT_CALL_SCHEMAS.includes(id))
  : [];

export const schemaPath = (id: string): string => `/schemas/${id.split('/').slice(-2).join('-')}.json`;

/** The holder's private field set, as kept on their copy of the record. Never sealed. */
export type HeldFieldSet = {
  /** The schema document's id ("veilcore/schema/potency/v1"). */
  readonly schema: string;
  /** Each slot's number as stored (the measured value times the slot's scale), decimal; null when absent. */
  readonly values: readonly (string | null)[];
  /** 32 random bytes, hex: the salts come from it. Never sealed, never shared. */
  readonly fieldSecret: string;
};

const hex = (b: Uint8Array): string => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (h: string): Uint8Array => Uint8Array.from(h.match(/../g) ?? [], (b) => parseInt(b, 16));

/** The 32-byte id a claim names, hex, for a schema document. */
export const schemaIdHex = async (schemaDocId: string): Promise<string> => {
  const s = SCHEMAS[schemaDocId];
  if (!s) throw new Error(`No published schema ${schemaDocId}.`);
  return hex(await fieldSchemaId(s));
};

/**
 * What a person typed ("0.21", "98.5") as the stored number for a slot with this scale
 * (0.21 at scale 1000 is 210). Refused rather than rounded when it has more decimals than the
 * scale can hold, or isn't a plain non-negative decimal: a sealed number can't be fixed later.
 */
export const storedNumber = (typed: string, scale: number): bigint | undefined => {
  const t = typed.trim().replace(',', '.');
  const m = /^(\d{1,12})(?:\.(\d+))?$/.exec(t);
  if (!m) return undefined;
  const places = Math.round(Math.log10(scale));
  if (10 ** places !== scale) return undefined;
  const frac = m[2] ?? '';
  if (frac.length > places) return undefined;
  return BigInt(m[1]) * BigInt(scale) + BigInt((frac + '0'.repeat(places)).slice(0, places) || '0');
};

/**
 * Why a typed number can't be read: not a number at all, more decimals than the slot holds, or
 * (in a language that writes 51.200 for fifty-one thousand two hundred) a dot that could be either
 * a thousands mark or a decimal point.
 */
export type NumberProblem = 'format' | 'places' | 'ambiguous';
export type ReadNumber =
  | { readonly ok: true; readonly value: bigint }
  | { readonly ok: false; readonly problem: NumberProblem };

/** Languages that write a decimal comma and group thousands with dots (51.200,5). */
const DOT_THOUSANDS = new Set(['es']);

/**
 * What a person typed, read the way their language writes numbers, as the stored number for a
 * slot with this scale. Never silently misread (Argentina walkthrough, 3 Dec 2026: "51.200" g was
 * refused and "1.379" read as wrong). In Spanish:
 *   - "51.200", "1.379", "1.234.567": dots group thousands (51200, 1379, 1234567), but only in a
 *     whole-number slot or with more than one group; "12.345" in a slot with decimals could be
 *     either, so it is refused with the reason (`ambiguous`), never guessed;
 *   - "12,5", "1.234,5": a comma is the decimal point;
 *   - "12.5", "0.210": a dot not followed by exactly three digits can't be a thousands mark, so
 *     it is the decimal point the phone's keypad gave;
 *   - "51 200": spaces between groups of three are thousands too.
 * Other languages read as before (storedNumber: "0,3" is 0.3).
 */
export const readNumber = (typed: string, scale: number, lang?: string): ReadNumber => {
  const t = typed.trim();
  const places = Math.round(Math.log10(scale));
  const fits = (plain: string): ReadNumber => {
    const n = storedNumber(plain, scale);
    if (n !== undefined) return { ok: true, value: n };
    const m = /^(\d{1,12})\.(\d+)$/.exec(plain);
    return { ok: false, problem: m && m[2].length > places ? 'places' : 'format' };
  };
  if (!lang || !DOT_THOUSANDS.has(lang)) return fits(t.replace(',', '.'));
  const s = t.replace(/[\u00a0\u202f]/g, ' ');
  // Spaces between groups of three: "51 200", "1 234 567,5".
  if (/^\d{1,3}( \d{3})+(,\d+)?$/.test(s)) return fits(s.replace(/ /g, '').replace(',', '.'));
  if (/\s/.test(s)) return { ok: false, problem: 'format' };
  const dots = (s.match(/\./g) ?? []).length;
  const commas = (s.match(/,/g) ?? []).length;
  if (commas > 1) return { ok: false, problem: 'format' };
  if (commas === 1) {
    // "1.234,5": dots must be thousands groups before the comma.
    const [whole, frac] = s.split(',');
    if (dots && !/^\d{1,3}(\.\d{3})+$/.test(whole)) return { ok: false, problem: 'format' };
    return fits(`${whole.replace(/\./g, '')}.${frac}`);
  }
  if (dots === 0) return fits(s);
  if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) {
    // Grouped thousands. One group in a slot with decimals ("12.345") could be 12.345 too.
    if (dots === 1 && places > 0) return { ok: false, problem: 'ambiguous' };
    return fits(s.replace(/\./g, ''));
  }
  // One dot that can't be a thousands mark: the decimal point.
  if (dots === 1) return fits(s);
  return { ok: false, problem: 'format' };
};

/**
 * A stored number written the way the language writes numbers: in Spanish (es-AR) with a
 * decimal comma and dots between thousands ("51.200", "12,50"); otherwise as shownNumber.
 */
export const shownNumberIn = (stored: bigint | string, scale: number, lang?: string): string => {
  const plain = shownNumber(stored, scale);
  if (!lang || !DOT_THOUSANDS.has(lang)) return plain;
  const [whole, frac] = plain.split('.');
  const grouped = new Intl.NumberFormat('es-AR', { useGrouping: true }).format(BigInt(whole));
  return frac === undefined ? grouped : `${grouped},${frac}`;
};

/** A stored number back in the units a person reads (210 at scale 1000 is "0.210"). */
export const shownNumber = (stored: bigint | string, scale: number): string => {
  const n = BigInt(stored);
  const places = Math.round(Math.log10(scale));
  if (places === 0) return n.toString();
  const s = n.toString().padStart(places + 1, '0');
  return `${s.slice(0, -places)}.${s.slice(-places)}`;
};

/** The 16 slot values for these stored numbers (absent where null or beyond the schema). */
const slotValues = (values: readonly (string | null)[]): Uint8Array[] =>
  Array.from({ length: FIELD_SLOTS }, (_, i) => {
    const v = values[i];
    return v === null || v === undefined ? new Uint8Array(ABSENT_VALUE) : numberSlotValue(BigInt(v));
  });

/** The SDK's field set for what the holder keeps. */
export const fieldSetOf = async (held: HeldFieldSet): Promise<FieldSet> =>
  sealFieldSet(unhex(await schemaIdHex(held.schema)), slotValues(held.values), unhex(held.fieldSecret));

/**
 * Seal numbers under a schema: a fresh field secret, the set, and what the record seals
 * (fieldSchema, fieldSetRoot). Every value must be in a numeric slot the schema describes.
 */
export const makeFieldSet = async (
  schemaDocId: string,
  values: readonly (bigint | null)[],
): Promise<{ held: HeldFieldSet; fieldSchema: string; fieldSetRoot: string }> => {
  const schema = SCHEMAS[schemaDocId];
  if (!schema) throw new Error(`No published schema ${schemaDocId}.`);
  const described = new Set(schema.slots.filter((s) => s.type === 'uint').map((s) => s.slot));
  values.forEach((v, i) => {
    if (v !== null && !described.has(i)) throw new Error(`Slot ${i} is not a number in ${schemaDocId}.`);
  });
  if (!values.some((v) => v !== null)) throw new Error('Type at least one number.');
  const held: HeldFieldSet = {
    schema: schemaDocId,
    values: Array.from({ length: FIELD_SLOTS }, (_, i) => (values[i] ?? null)?.toString() ?? null),
    fieldSecret: hex(crypto.getRandomValues(new Uint8Array(32))),
  };
  const fs = await fieldSetOf(held);
  return { held, fieldSchema: hex(fs.schemaId), fieldSetRoot: hex(await fieldSetRootOf(fs)) };
};

/** What a person typed into each numeric slot, by slot number (empty: not on the certificate). */
export type TypedNumbers = Readonly<Record<number, string>>;

/** The stored numbers for what was typed, and the slots whose text isn't a number this slot can hold. */
export const numbersOf = (
  schemaDocId: string,
  typed: TypedNumbers,
  lang?: string,
): { values: (bigint | null)[]; bad: number[]; why: Partial<Record<number, NumberProblem>>; any: boolean } => {
  const schema = SCHEMAS[schemaDocId];
  const values: (bigint | null)[] = Array.from({ length: FIELD_SLOTS }, () => null);
  const bad: number[] = [];
  const why: Partial<Record<number, NumberProblem>> = {};
  for (const s of schema?.slots ?? []) {
    if (s.type !== 'uint') continue;
    const text = (typed[s.slot] ?? '').trim();
    if (!text) continue;
    const n = readNumber(text, s.scale ?? 1, lang);
    if (n.ok) values[s.slot] = n.value;
    else {
      bad.push(s.slot);
      why[s.slot] = n.problem;
    }
  }
  return { values, bad, why, any: values.some((v) => v !== null) };
};

/** The last part of a slot's path ("potency.totalThc" → "totalThc"): the key its label is under. */
export const slotKey = (path: string): string => path.split('.').pop() ?? path;
