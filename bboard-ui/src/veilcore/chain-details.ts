// A grow batch's and a harvest lot's details that are not counts (docs/document-chain.md,
// "Details that are not counts"): the harvest date and the product form of a harvest lot, and
// the cultivation plan version of a grow batch. Asked for by a cultivator working toward
// EU GACP, which wants each lot's harvest date and form and the plan a batch was grown under.
//
// And what a grow batch was planted from (docs/document-chain.md, "What a batch was planted
// from"): the planting date, the kind of planting material (seeds, cuttings, seedlings), where
// it came from and its lot or label. Argentina's hemp rules ask a licensee to identify "el
// origen de los Órganos de Propagación utilizados" (ARICCAME Res. 69/2026 Anexo I art. 78; Anexo I art. 48:
// traceability runs from the propagation material used) and to keep, with each lot, the
// propagation material and variety used and the planting date (Anexo V arts. 4, 6 and 12).
// The batch's source record says which genetics; these lines say which seeds or cuttings.
//
// And the license number a batch or lot is grown under (docs/document-chain.md, "License
// number"): the same rules list the license number first among the data kept with each lot
// (Anexo V art. 6), and on the lot sheet (art. 12). One line on either kind, as the holder writes it.
//
// And a harvest lot combined from other lots, or split from one (docs/document-chain.md,
// "Combined and split lots"). Lots may be combined only if the lots of origin stay traceable and
// the new lot has its own ID (Res. ARICCAME 69/2026, Anexo I, art. 83; Anexo V, art. 9: the
// documents keep the reference to every lot of origin); splitting must not lose the lot of
// origin's identification (Anexo I, art. 82), and a part keeps a clear reference to the lot it
// came from, usually its ID with a suffix such as -A or -B (Anexo V, art. 8). The lots themselves are linked under "About"; this line repeats their lot IDs, filled
// in by the form from those links, so a check page shows them even where a link can't be followed.
//
// Why the notes, not new numbers. A batch's and a lot's numbers are sealed under a published
// form (public/schemas/grow-batch-v1.json, harvest-lot-v1.json) whose id is the hash of the
// file: a form is permanent once a record is sealed under it, and a new slot would be a new
// form, a new id and a new kind. A date is not a count, and a product form or a plan version is
// a label, not a number anyone would prove a limit on. The notes are already sealed, locked and
// committed, so these change nothing about how any record hashes, in this app, the registry or
// the SDKs. Like the origin block (origin-notes.ts), they go at the start of the notes as
// labelled lines, then a blank line, then the rest:
//
//   Harvest date: 2026-11-20
//   Product form: Dried flower
//
//   Site: Room 2
//   <anything else the holder wrote>
//
// The labels and the listed product forms are always this English, whatever language the screen
// is in, so every record reads the same and a page can read them back; the screens show them in
// the visitor's language. Each value is flattened to one line. The holder's own notes can't pose
// as a block: when there is no block and they would start with one of these labels, a "Notes:"
// line goes first (guardChainNotes), as origin-notes.ts does for a plant record.
//
// Every line is the holder's own statement: nobody checked it. The record's own date is the day
// it was sealed; a harvest date is what the holder says, and the form refuses one later than
// the day it is sealed.
// SPDX-License-Identifier: Apache-2.0

import type { DocumentKind } from './document-kind';
import { NOTES_GUARD, flattenAnswer } from './origin-notes';

/** The product forms a harvest lot's form offers, as sealed (always this English), then "Other". */
export const PRODUCT_FORMS = ['Dried flower', 'Trim', 'Fresh frozen', 'Extract', 'Seed'] as const;
export type ProductForm = (typeof PRODUCT_FORMS)[number];
/** The key each listed form's words are under on the screens (app.doc.chain.form.<key>). */
export const PRODUCT_FORM_KEY: Readonly<Record<ProductForm, string>> = {
  'Dried flower': 'driedFlower',
  Trim: 'trim',
  'Fresh frozen': 'freshFrozen',
  Extract: 'extract',
  Seed: 'seed',
};
/** "Other" as sealed: alone, or followed by ": " and what the holder typed. */
export const PRODUCT_FORM_OTHER = 'Other';

/**
 * What a grow batch was planted from, as sealed (always this English), then "Other": the three
 * kinds of "Órganos de Propagación" in Res. ARICCAME 69/2026 Anexo I art. 3.12 and 41/2026 Anexo I
 * art. 1 (semillas, plantines y esquejes).
 */
export const PLANTING_MATERIALS = ['Seeds', 'Cuttings', 'Seedlings'] as const;
export type PlantingMaterial = (typeof PLANTING_MATERIALS)[number];
/** The key each listed material's words are under on the screens (app.doc.chain.prop.<key>). */
export const PLANTING_MATERIAL_KEY: Readonly<Record<PlantingMaterial, string>> = {
  Seeds: 'seeds',
  Cuttings: 'cuttings',
  Seedlings: 'seedlings',
};

export type ChainDetails = {
  /** A harvest lot's harvest date, YYYY-MM-DD. */
  readonly harvested?: string;
  /** A harvest lot's product form, as sealed: a listed form, "Other", or "Other: <typed>". */
  readonly productForm?: string;
  /** A grow batch's cultivation plan version, as the holder wrote it. */
  readonly planVersion?: string;
  /** A grow batch's planting date, YYYY-MM-DD: when the seeds, cuttings or seedlings went in. */
  readonly planted?: string;
  /** What a grow batch was planted from, as sealed: a listed material, "Other", or "Other: <typed>". */
  readonly material?: string;
  /** Where the planting material came from: the holder's own mother plants, or a supplier and their number. */
  readonly materialFrom?: string;
  /** The planting material's lot number or label, as the supplier's packet, tag or delivery note shows it. */
  readonly materialLot?: string;
  /** The license or permit number a batch or lot is grown under, as the holder wrote it. */
  readonly license?: string;
  /** A harvest lot combined from other lots: their lot IDs, comma-separated, from the lots it is about. */
  readonly combinedFrom?: string;
  /** A harvest lot split from another: that lot's ID, from the lot it is about. */
  readonly splitFrom?: string;
};
export type ChainDetailField = keyof ChainDetails;

/** The label each value is sealed under, in this order, and the kind it belongs to. Never translated. */
export const CHAIN_DETAIL_LABELS: readonly (readonly [ChainDetailField, string, DocumentKind])[] = [
  ['harvested', 'Harvest date: ', 'harvest-lot'],
  ['productForm', 'Product form: ', 'harvest-lot'],
  ['planVersion', 'Cultivation plan version: ', 'grow-batch'],
  // Added 10 Dec 2026, after the plan version, so a batch sealed before reads exactly as it did.
  // An app from before then stops at the first of these, and shows the block as the holder's
  // own notes: nothing is misread, by any version.
  ['planted', 'Planting date: ', 'grow-batch'],
  ['material', 'Propagation material: ', 'grow-batch'],
  ['materialFrom', 'Propagation material from: ', 'grow-batch'],
  ['materialLot', 'Propagation material lot: ', 'grow-batch'],
  // Added 10 Dec 2026, last on each kind, for the same reason: Anexo V arts. 6 and 12.
  ['license', 'License number: ', 'grow-batch'],
  ['license', 'License number: ', 'harvest-lot'],
  // Added 10 Dec 2026, last, for the same reason: Anexo I, arts. 82 and 83; Anexo V, arts. 8 and 9.
  ['combinedFrom', 'Combined from lots: ', 'harvest-lot'],
  ['splitFrom', 'Split from lot: ', 'harvest-lot'],
];

/** The details that are dates: sealed and read only as a real calendar day. */
const DATE_FIELDS: readonly ChainDetailField[] = ['harvested', 'planted'];

/** The most characters kept per value. */
export const CHAIN_DETAIL_MAX = 200;
/** A combined lot's list of lot IDs: up to 20 lots (DOCUMENT_ABOUT_MAX), so longer than one value. */
export const COMBINED_FROM_MAX = 2000;
const maxOf = (k: ChainDetailField): number => (k === 'combinedFrom' ? COMBINED_FROM_MAX : CHAIN_DETAIL_MAX);

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** A real calendar day written YYYY-MM-DD (2026-02-30 is not one). */
export const isCalendarDay = (s: string): boolean => {
  if (!DAY.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

/** Today on this device's own calendar, YYYY-MM-DD: the day a record sealed now is sealed. */
export const localDay = (now: Date = new Date()): string =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

/** Whether a harvest date can be sealed on `today`: a real day, and not after the day it is sealed. */
export const harvestDateOk = (day: string, today: string = localDay()): boolean => isCalendarDay(day) && day <= today;
/** Whether a planting date can be sealed on `today`: the same rule as a harvest date. */
export const plantedDateOk = harvestDateOk;

/** A product form as sealed, from the choice and, for "Other", what was typed. '' for no choice. */
export const productFormValue = (choice: string, other: string): string => {
  if ((PRODUCT_FORMS as readonly string[]).includes(choice)) return choice;
  if (choice !== PRODUCT_FORM_OTHER) return '';
  const typed = flattenAnswer(other).slice(0, CHAIN_DETAIL_MAX - PRODUCT_FORM_OTHER.length - 2);
  return typed ? `${PRODUCT_FORM_OTHER}: ${typed}` : PRODUCT_FORM_OTHER;
};

/** What a batch was planted from, as sealed, from the choice and, for "Other", what was typed. '' for no choice. */
export const plantingMaterialValue = (choice: string, other: string): string => {
  if ((PLANTING_MATERIALS as readonly string[]).includes(choice)) return choice;
  if (choice !== PRODUCT_FORM_OTHER) return '';
  const typed = flattenAnswer(other).slice(0, CHAIN_DETAIL_MAX - PRODUCT_FORM_OTHER.length - 2);
  return typed ? `${PRODUCT_FORM_OTHER}: ${typed}` : PRODUCT_FORM_OTHER;
};

/** A sealed planting material read back: a listed one (to show in the visitor's language), "Other" with what was typed, or text as written. */
export const readPlantingMaterial = (
  v: string,
): { readonly listed: PlantingMaterial } | { readonly other: string } | { readonly text: string } => {
  const listed = PLANTING_MATERIALS.find((f) => f === v);
  if (listed) return { listed };
  if (v === PRODUCT_FORM_OTHER) return { other: '' };
  if (v.startsWith(`${PRODUCT_FORM_OTHER}: `)) return { other: v.slice(PRODUCT_FORM_OTHER.length + 2).trim() };
  return { text: v };
};

/** A sealed product form read back: a listed form (to show in the visitor's language), "Other" with what was typed, or text as written. */
export const readProductForm = (
  v: string,
): { readonly listed: ProductForm } | { readonly other: string } | { readonly text: string } => {
  const listed = PRODUCT_FORMS.find((f) => f === v);
  if (listed) return { listed };
  if (v === PRODUCT_FORM_OTHER) return { other: '' };
  if (v.startsWith(`${PRODUCT_FORM_OTHER}: `)) return { other: v.slice(PRODUCT_FORM_OTHER.length + 2).trim() };
  return { text: v };
};

/** The labelled lines for a kind, one per value given, in CHAIN_DETAIL_LABELS order. A value for the other kind is left out. */
export const chainDetailLines = (kind: DocumentKind, d: ChainDetails | undefined): string[] =>
  d
    ? CHAIN_DETAIL_LABELS.flatMap(([k, label, of]) => {
        if (of !== kind) return [];
        const v = flattenAnswer(d[k]).slice(0, maxOf(k));
        if (!v || (DATE_FIELDS.includes(k) && !isCalendarDay(v))) return [];
        return [`${label}${v}`];
      })
    : [];

/** The rest of the notes, trimmed, guarded so it can't pose as a block: see the top of this file. */
export const guardChainNotes = (rest: string): string => {
  const r = rest.trim();
  const first = r.split(/\r\n|\r|\n/, 1)[0] ?? '';
  return CHAIN_DETAIL_LABELS.some(([, l]) => first.startsWith(l)) ? `${NOTES_GUARD}\n${r}` : r;
};

/**
 * The notes a batch or lot is sealed with: the block first, a blank line, then the rest (the
 * site and variety lines and the holder's own notes, document-chain.ts chainNotes). With no
 * block, the rest guarded (guardChainNotes).
 */
export const chainDetailNotes = (kind: DocumentKind, d: ChainDetails | undefined, rest: string): string => {
  const lines = chainDetailLines(kind, d);
  if (!lines.length) return guardChainNotes(rest);
  const r = rest.trim();
  return r ? `${lines.join('\n')}\n\n${r}` : lines.join('\n');
};

/**
 * Read the block chainDetailNotes writes, at the start of a batch's or lot's notes. Only the
 * kind's own labels, each once, in any order, ended by a blank line or the end, and a harvest
 * date only as a real day; anything else and the notes are returned whole, as the holder's own.
 */
export const parseChainDetails = (
  kind: DocumentKind | undefined,
  notes: unknown,
): { readonly details: ChainDetails; readonly rest: string } => {
  if (typeof notes !== 'string' || !notes) return { details: {}, rest: '' };
  if (!kind) return { details: {}, rest: notes };
  const lines = notes.split(/\r\n|\r|\n/);
  const out: Partial<Record<ChainDetailField, string>> = {};
  let i = 0;
  for (; i < lines.length; i++) {
    const hit = CHAIN_DETAIL_LABELS.find(([, label, of]) => of === kind && lines[i].startsWith(label));
    if (!hit || out[hit[0]] !== undefined) break;
    const v = lines[i].slice(hit[1].length).trim();
    if (!v || (DATE_FIELDS.includes(hit[0]) && !isCalendarDay(v))) break;
    out[hit[0]] = v;
  }
  const ended = i === lines.length || lines[i] === '';
  if (i === 0 || !ended) return { details: {}, rest: notes };
  return {
    details: out,
    rest: lines
      .slice(i + 1)
      .join('\n')
      .trim(),
  };
};

/** Whether any detail was read. */
export const hasChainDetails = (d: ChainDetails): boolean => CHAIN_DETAIL_LABELS.some(([k]) => !!d[k]);
