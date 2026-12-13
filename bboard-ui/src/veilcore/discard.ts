// Plants or material thrown out of a grow batch or a harvest lot (docs/document-chain.md,
// "Discarded plants or material"). A document record about the batch or lot, like a transfer
// document, with the count and the weight sealed under their own published form
// (public/schemas/discard-v1.json) and the rest as labelled lines at the start of the notes.
//
// Why. Argentina's hemp rules list the plants discarded among the data a lot can be defined by and
// that the lot sheet holds (Res. ARICCAME 69/2026, Anexo V arts. 4 and 12). Anexo VI of the same
// resolution is the procedure for discarded plant material: the record made after it is destroyed
// (the "acta de inutilización", Anexo VI art. 11) names the lot it came from, the date, what it
// was, how much in grams or kilograms, why, and how it was destroyed; the amount may be weighed or
// reasonably estimated (art. 10). Separately, the rules for medicinal cannabis propagation
// material (seeds, seedlings and cuttings; Res. ARICCAME 41/2026, Anexo I art. 12.7) ask the
// licensee to log the volume, weight and lot of what is discarded. Seed-to-sale systems ask for
// the same things (a plant count, a weight and its unit, a reason, a method, a date).
//
// What it is not. Under Anexo VI the notice before destroying goes to ARICCAME through TAD (art.
// 5) and the acta goes to ARICCAME afterwards (art. 13); for routine small discards ARICCAME may
// accept a running internal log and two reports a year instead (art. 16). Under Res. 41/2026,
// Anexo I art. 12.7, the actas are kept on file at the establishment. VeilCore sends nothing to
// anyone and reports nothing. The acta is signed by the licensee's representative and its
// Responsable Técnico (Anexo VI art. 11): their names stay on that file, never in a sealed field.
// This record dates the holder's own copy, and every line is the holder's statement.
//
// Who it applies to. Anexos V and VI bind hemp licensees only, and Res. 41/2026 binds
// propagation-material licensees. An association under REPROCANN has no discard procedure of its
// own: only its cultivation plan and production record (Res. MS 800/2021 art. 4 ter inc. h, as
// incorporated by Res. MS 1780/2025). See docs/argentina-rules.md.
//
// Why a new form and not the lot's notes. Counts and weights go in a field set and nowhere else
// (SPEC 4.5; docs/document-chain.md), so a number can later be proved ("at most 500 g") without
// showing the rest. The batch and lot forms are frozen (a new slot would be a new form and a new
// kind), so a discard is its own record, about the batch or lot, under its own form. Its kind is
// read from the sealed schema id, never from a field anyone typed, like a batch's or a lot's
// (document-kind.ts). It is not one of DOCUMENT_KINDS: it has no guided start of its own on "Seal
// a document", only the way in from a batch's or a lot's page.
//
// The notes block, always this English whatever the screen's language (shown in the reader's):
//
//   Discard date: 2026-12-01
//   Discarded material: Whole plants
//   Reason: Mould
//   Weight: Weighed
//   Method: Ground and mixed with soil
//
//   <anything else the holder wrote>
// SPDX-License-Identifier: Apache-2.0

import { NOTES_GUARD, flattenAnswer } from './origin-notes';
import { isCalendarDay, localDay, parseChainDetails } from './chain-details';
import { documentKindOf, type DocumentKind } from './document-kind';

/** The published form a discard's count and weight are sealed under. */
export const DISCARD_SCHEMA = 'veilcore/schema/discard/v1';
/** Its schema id (SPEC 4.5), 64 lowercase hex: what a discard record seals as `fieldSchema`. A test holds it to the file. */
export const DISCARD_SCHEMA_ID = '4227b8836365b703729fc36d10d0e111ab514ad6a7951f0242457c29cb215add';

/** Whether a record is a discard: read from its sealed schema id only. */
export const isDiscardRecord = (r: { readonly fieldSchema?: string } | undefined): boolean =>
  r?.fieldSchema === DISCARD_SCHEMA_ID;

/** What the document form reads from `for=` to start a discard, only with a grow batch or a harvest lot as `about`. */
export const DISCARD_QUERY = 'discard';

/** Where "Record discarded plants or material" goes from a batch's or a lot's page. */
export const discardHref = (recordId: string): string =>
  `/documents/new?for=${DISCARD_QUERY}&about=${encodeURIComponent(recordId)}`;

/** What a discard can be about: a grow batch or a harvest lot (their kind), nothing else. */
export const discardFromKind = (r: { readonly fieldSchema?: string } | undefined): DocumentKind | undefined =>
  documentKindOf(r);

/** What was discarded, as sealed (always this English), then "Other": after Anexo VI art. 5 (inflorescence fresh or dry, or biomass). */
export const DISCARD_MATERIALS = ['Whole plants', 'Fresh flower', 'Dried flower', 'Leaves, stems and trim'] as const;
export type DiscardMaterial = (typeof DISCARD_MATERIALS)[number];
/** The key each listed material's words are under on the screens (app.discard.material.<key>). */
export const DISCARD_MATERIAL_KEY: Readonly<Record<DiscardMaterial, string>> = {
  'Whole plants': 'plants',
  'Fresh flower': 'fresh',
  'Dried flower': 'dried',
  'Leaves, stems and trim': 'biomass',
};
export const DISCARD_OTHER = 'Other';

/** How the weight was found, as sealed: Anexo VI art. 10 allows weighing or a reasoned estimate. */
export const WEIGHT_HOW = ['Weighed', 'Estimated'] as const;
export type WeightHow = (typeof WEIGHT_HOW)[number];
export const WEIGHT_HOW_KEY: Readonly<Record<WeightHow, string>> = { Weighed: 'weighed', Estimated: 'estimated' };

export type DiscardDetails = {
  /** The day it was discarded, YYYY-MM-DD, as the holder states it. */
  readonly discarded?: string;
  /** What was discarded: a listed material, "Other", or "Other: <typed>". */
  readonly material?: string;
  /** Why, in the holder's words. */
  readonly reason?: string;
  /** Whether the weight was weighed or estimated. */
  readonly weightHow?: string;
  /** How it was destroyed or disposed of, in the holder's words. */
  readonly method?: string;
};
export type DiscardField = keyof DiscardDetails;

/** The label each value is sealed under, in this order. Never translated. */
export const DISCARD_LABELS: readonly (readonly [DiscardField, string])[] = [
  ['discarded', 'Discard date: '],
  ['material', 'Discarded material: '],
  ['reason', 'Reason: '],
  ['weightHow', 'Weight: '],
  ['method', 'Method: '],
];

/** The most characters kept per value. */
export const DISCARD_DETAIL_MAX = 200;

/** Whether the numbers typed say nothing was discarded: every one given is zero. Refused, like no number at all. */
export const allZero = (values: readonly (bigint | null)[]): boolean =>
  values.some((v) => v !== null) && values.every((v) => v === null || v === 0n);

/**
 * A date the holder wrote on the batch or lot a discard came from, to warn about a discard dated
 * before it: a lot's harvest date or a batch's planting date (chain-details.ts), else the date
 * written on the record itself. Never the day it was sealed: a lot sealed after the fact would
 * warn on every discard. No stated date, no warning.
 */
export const statedDayOf = (r: {
  readonly fieldSchema?: string;
  readonly dateCreated?: string;
  readonly notes?: unknown;
}): string | undefined => {
  const kind = documentKindOf(r);
  if (!kind) return undefined;
  const { details } = parseChainDetails(kind, r.notes);
  const grown = kind === 'harvest-lot' ? details.harvested : details.planted;
  if (grown && isCalendarDay(grown)) return grown;
  return r.dateCreated && isCalendarDay(r.dateCreated) ? r.dateCreated : undefined;
};

/** Whether a discard date is before the day of the batch or lot it came from. */
export const discardBeforeSource = (discarded: string, sourceDay: string | undefined): boolean =>
  !!sourceDay && isCalendarDay(discarded) && discarded < sourceDay;

/** Whether a discard date can be sealed on `today`: a real day, and not after the day it is sealed. */
export const discardDateOk = (day: string, today: string = localDay()): boolean => isCalendarDay(day) && day <= today;

/** What was discarded, as sealed, from the choice and, for "Other", what was typed. '' for no choice. */
export const discardMaterialValue = (choice: string, other: string): string => {
  if ((DISCARD_MATERIALS as readonly string[]).includes(choice)) return choice;
  if (choice !== DISCARD_OTHER) return '';
  const typed = flattenAnswer(other).slice(0, DISCARD_DETAIL_MAX - DISCARD_OTHER.length - 2);
  return typed ? `${DISCARD_OTHER}: ${typed}` : DISCARD_OTHER;
};

/** A sealed material read back: a listed one (shown in the reader's language), "Other" with what was typed, or text as written. */
export const readDiscardMaterial = (
  v: string,
): { readonly listed: DiscardMaterial } | { readonly other: string } | { readonly text: string } => {
  const listed = DISCARD_MATERIALS.find((m) => m === v);
  if (listed) return { listed };
  if (v === DISCARD_OTHER) return { other: '' };
  if (v.startsWith(`${DISCARD_OTHER}: `)) return { other: v.slice(DISCARD_OTHER.length + 2).trim() };
  return { text: v };
};

/** The labelled lines, one per value given, in DISCARD_LABELS order. A date that is not a real day is left out. */
export const discardLines = (d: DiscardDetails | undefined): string[] =>
  d
    ? DISCARD_LABELS.flatMap(([k, label]) => {
        const v = flattenAnswer(d[k]).slice(0, DISCARD_DETAIL_MAX);
        if (!v || (k === 'discarded' && !isCalendarDay(v))) return [];
        if (k === 'weightHow' && !(WEIGHT_HOW as readonly string[]).includes(v)) return [];
        return [`${label}${v}`];
      })
    : [];

/** The holder's own notes, trimmed, guarded so they can't pose as the block. */
export const guardDiscardNotes = (rest: string): string => {
  const r = rest.trim();
  const first = r.split(/\r\n|\r|\n/, 1)[0] ?? '';
  return DISCARD_LABELS.some(([, l]) => first.startsWith(l)) ? `${NOTES_GUARD}\n${r}` : r;
};

/** The notes a discard is sealed with: the block, a blank line, then the holder's notes. */
export const discardNotes = (d: DiscardDetails | undefined, rest: string): string => {
  const lines = discardLines(d);
  if (!lines.length) return guardDiscardNotes(rest);
  const r = rest.trim();
  return r ? `${lines.join('\n')}\n\n${r}` : lines.join('\n');
};

/**
 * Read the block discardNotes writes. Only these labels, each once, ended by a blank line or the
 * end, a date only as a real day; anything else and the notes are returned whole, as the holder's.
 */
export const parseDiscardDetails = (notes: unknown): { readonly details: DiscardDetails; readonly rest: string } => {
  if (typeof notes !== 'string' || !notes) return { details: {}, rest: '' };
  const lines = notes.split(/\r\n|\r|\n/);
  const out: Partial<Record<DiscardField, string>> = {};
  let i = 0;
  for (; i < lines.length; i++) {
    const hit = DISCARD_LABELS.find(([, label]) => lines[i].startsWith(label));
    if (!hit || out[hit[0]] !== undefined) break;
    const v = lines[i].slice(hit[1].length).trim();
    if (!v || (hit[0] === 'discarded' && !isCalendarDay(v))) break;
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
