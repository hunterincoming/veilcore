// "Where it came from" goes with the material (summit, 5b.4 / A2): when a holder sends a record
// on, its origin lines travel inside the sealed offer, and the received record is sealed with
// them in its notes. Two hops used to be enough for the SMTA, the IRCC, the country and the
// community to be gone: the received record started with empty notes.
//
// What travels follows the genebanks' own rule for an accession that changes hands (FAO/
// Bioversity Multi-Crop Passport Descriptors v2.1, as Genesys, GRIN-Global and EURISCO use it):
// the material's passport goes unchanged (country, collecting site, biological status, pedigree,
// Multilateral System status, permanent ID), and the fields about who holds it are redone by the
// new holder. INSTCODE becomes the new holder's own, ACQDATE the day it entered their
// collection, and the institute that sent it becomes the DONORCODE. EU Regulation 511/2014
// Art. 4(3) asks the same of a user of genetic resources: keep the certificate or the
// information, and pass it on to the next user.
//
// So the sender's own "Received on" date and donor stay with the sender: they are about the
// sender's own receipt, and on the receiver's record they would say something false. The
// receiver's "Received on" is the day the registry recorded the claim (the received record's
// loggedAt), and the sender's holding institute, when the record names one, is the receiver's
// donor.
//
// It is a courtesy, never a provenance control (summit, cryptographer's seat): a sender can
// leave the lines out or write them wrong, and nobody checked them. The received record says
// they are "as the sender gave it".
//
// Only for a plant record: animals and strains have no "Where it came from" step yet (5b.21).
// Nothing about how a record is fingerprinted changes: the lines go in the notes, which are
// already sealed (origin-notes.ts).
// SPDX-License-Identifier: Apache-2.0

import {
  emptyOrigin,
  flattenAnswer,
  ORIGIN_LABELS,
  ORIGIN_MAX,
  originHasContent,
  parseOriginBlock,
  type Origin,
  type OriginField,
} from './origin-notes';
import { parseStageHeader } from '../components/stage/stage-notes';
import { isAnimal } from './animal-profile';
import { isStrain } from './strain-profile';
import { isDocument } from './document-profile';

/** A plant record: the only kind with a "Where it came from" step today (no animal, strain or document). */
export const hasOriginStep = (r: { readonly profile?: string }): boolean =>
  !isAnimal(r) && !isStrain(r) && !isDocument(r);

/** The material's own lines: they go with it unchanged. */
export const TRAVELLING_FIELDS: readonly OriginField[] = [
  'from',
  'collection',
  'country',
  'permit',
  'smta',
  'ircc',
  'doi',
  'sampStat',
  'collSrc',
  'collSite',
  'mlsStat',
  'ancest',
  'registration',
];

/** What a sealed offer may carry: the material's lines, and the institute that holds it (the receiver's donor). */
const OFFER_FIELDS: readonly OriginField[] = [...TRAVELLING_FIELDS, 'instCode'];

/** The origin block at the start of a record's notes, after a stage header if there is one. */
export const originOfNotes = (notes: unknown): Partial<Origin> => parseOriginBlock(parseStageHeader(notes).rest).origin;

/** Keep only `fields`, as strings, each one line at most ORIGIN_MAX long; undefined when nothing is left. */
const pick = (o: Partial<Record<string, unknown>>, fields: readonly OriginField[]): Partial<Origin> | undefined => {
  const out: Partial<Record<OriginField, string>> = {};
  for (const k of fields) {
    const v = o[k];
    if (typeof v !== 'string') continue;
    const s = flattenAnswer(v);
    if (s) out[k] = s.slice(0, ORIGIN_MAX);
  }
  return originHasContent(out) ? out : undefined;
};

/**
 * The origin lines a record's sealed offer carries: the material's own lines and its holding
 * institute, read from its notes. Undefined for a record with none, and for any record that
 * isn't a plant record.
 */
export const originToSend = (r: {
  readonly notes?: unknown;
  readonly profile?: string;
}): Partial<Origin> | undefined => (hasOriginStep(r) ? pick(originOfNotes(r.notes), OFFER_FIELDS) : undefined);

/** An offer's `origin`, as sent: only the fields an offer may carry, strings only, capped. */
export const originFromOffer = (v: unknown): Partial<Origin> | undefined =>
  v && typeof v === 'object' && !Array.isArray(v) ? pick(v, OFFER_FIELDS) : undefined;

/** A day on the holder's own calendar, YYYY-MM-DD. */
const localDay = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * The receiver's block, from what the offer carried: the material's lines as sent, "Received on"
 * the day of the claim, and the sender's holding institute as the donor. Undefined when the offer
 * carried none of the material's lines (an institute code alone says nothing about the material).
 */
export const receivedOrigin = (
  sent: Partial<Origin> | undefined,
  receivedAt: number | undefined,
): Origin | undefined => {
  const material = sent ? pick(sent, TRAVELLING_FIELDS) : undefined;
  if (!material) return undefined;
  return {
    ...emptyOrigin(),
    ...material,
    ...(receivedAt !== undefined && Number.isFinite(receivedAt) ? { received: localDay(receivedAt) } : {}),
    ...(sent?.instCode ? { donor: sent.instCode } : {}),
  };
};

/** The fields of `o` with a value, in the order they are sealed (ORIGIN_LABELS). */
export const originFieldsWithValue = (o: Partial<Origin> | undefined): OriginField[] =>
  o ? ORIGIN_LABELS.flatMap(([k]) => ((o[k] ?? '').trim() ? [k] : [])) : [];

/**
 * A received plant's origin block and the rest of its notes, or undefined when its notes start
 * with no block (a record received before origin travelled, or from a sender who left it out).
 */
export const sentOriginOf = (notes: unknown): { origin: Partial<Origin>; rest: string } | undefined => {
  const parsed = parseOriginBlock(notes);
  return originHasContent(parsed.origin) ? parsed : undefined;
};
