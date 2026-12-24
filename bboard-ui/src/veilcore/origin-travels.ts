// "Where it came from" goes with the material (summit, 5b.4 / A2): when a holder sends a record
// on, the origin lines the sender chooses travel inside the sealed offer, and the received record
// is sealed with them in its notes. Two hops used to be enough for the SMTA and the IRCC to be
// gone: the received record started with empty notes.
//
// Two kinds of line, two choices, made by the sender on every send (review of #254, F1):
//
//   - Agreements and permits (country of origin, SMTA, IRCC, permit, permanent ID, Multilateral
//     System status, biological status, collecting source, variety registration, granted or
//     pending). The law expects
//     these to go with the material (SMTA 6.4 and 6.5; EU Regulation 511/2014 Art. 4(3): keep the
//     information, the place of access included, and pass it on to the next user). They can also
//     say who the sender is, and a sample goes without names unless the sender adds them
//     (sample-number.ts), so since 23 Dec 2026 they too go only when ticked, and the dialog says
//     they normally have to go. Left out, the sender sees each line that stays behind, and the
//     receiver is told that something did, never what (transfers.ts agreementsLeftOut). A country alone names no community, and an IRCC number carries it anyway
//     (ABSCH-IRCC-MX-...), so it travels with them (review of #254, round 2). Free text typed into
//     any of these goes with them too: the dialog says a community's name doesn't belong there.
//   - Community, place and pedigree (where it came from, the collection or community, the
//     collecting site, the pedigree, which may name a people or a place). Never sent unless the
//     sender ticks them, on that send: free, prior and informed consent is the community's to
//     give, and a community's name and village travelling by default is a map for the next
//     collector (summit, Indigenous seat). A record that received them doesn't pass them on by
//     default either: inheriting the lines doesn't inherit the consent.
//
// Only the sender's lines are sealed in the received record, as the sender gave them. Nothing is
// worked out for the receiver (no donor from an institute code, no received date in the block):
// the receiver's own receipt is on the record already (receivedFrom, receivedAt), and a line
// VeilCore made up would sit under "as the sender gave it" and be sealed for good (review F2).
// The sender's own "Received on" date, donor and holding institute stay with the sender: they are
// about the sender's own receipt.
//
// It is a courtesy, never a provenance control (summit, cryptographer's seat): a sender can
// leave the lines out or write them wrong, and nobody checked them.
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

/** Agreements and permits: the law expects them to go with the material. Sent when ticked, on that send. */
export const AGREEMENT_FIELDS: readonly OriginField[] = [
  'country',
  'permit',
  'smta',
  'ircc',
  'doi',
  'mlsStat',
  'sampStat',
  'collSrc',
  'registration',
  'registrationPending',
];

/**
 * The lines that are a permit or a material agreement: a record with one is asked about on every
 * send (SendToLab.tsx). The other agreement lines (country, status, DOI, registration) say what the
 * material is, not on what terms it is held, so they alone ask nothing and keep their tick,
 * with what stays behind named beside it.
 */
const TERMS_FIELDS: readonly OriginField[] = ['permit', 'smta', 'ircc', 'mlsStat'];

/** Whether a record holds a permit or a material agreement that could go with it. */
export const hasPermitOrAgreement = (r: { readonly notes?: unknown; readonly profile?: string }): boolean => {
  const { agreements } = originGroupsOf(r);
  return !!agreements && TERMS_FIELDS.some((k) => !!agreements[k]);
};

/** Lines that can name a people or a place: sent only when the sender ticks them, on that send. */
export const COMMUNITY_FIELDS: readonly OriginField[] = ['from', 'collection', 'collSite', 'ancest'];

/** Every line an offer may carry. Never the sender's own received date, donor or holding institute. */
export const TRAVELLING_FIELDS: readonly OriginField[] = [...AGREEMENT_FIELDS, ...COMMUNITY_FIELDS];

/** What the sender chose to send: agreements and permits, and community and place lines. */
export type OriginChoice = { readonly agreements: boolean; readonly community: boolean };

/** The default on every send: neither kind goes until the sender ticks it. */
export const DEFAULT_ORIGIN_CHOICE: OriginChoice = { agreements: false, community: false };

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

/** A record's origin lines in their two kinds, read from its notes; empty for anything but a plant. */
export const originGroupsOf = (r: {
  readonly notes?: unknown;
  readonly profile?: string;
}): { agreements?: Partial<Origin>; community?: Partial<Origin> } => {
  if (!hasOriginStep(r)) return {};
  const o = originOfNotes(r.notes);
  return { agreements: pick(o, AGREEMENT_FIELDS), community: pick(o, COMMUNITY_FIELDS) };
};

/**
 * The origin lines a record's sealed offer carries: each kind only when the sender ticked it. Undefined when nothing is left, and for
 * any record that isn't a plant record.
 */
export const originToSend = (
  r: { readonly notes?: unknown; readonly profile?: string },
  choice: OriginChoice = DEFAULT_ORIGIN_CHOICE,
): Partial<Origin> | undefined => {
  const { agreements, community } = originGroupsOf(r);
  const out = { ...(choice.agreements ? agreements : {}), ...(choice.community ? community : {}) };
  return originHasContent(out) ? out : undefined;
};

/** An offer's `origin`, as sent: only the lines an offer may carry, strings only, one line each, capped. */
export const originFromOffer = (v: unknown): Partial<Origin> | undefined =>
  v && typeof v === 'object' && !Array.isArray(v) ? pick(v, TRAVELLING_FIELDS) : undefined;

/**
 * The receiver's block: exactly the lines the sender sent, nothing worked out (review F2).
 * Undefined when the offer carried none.
 */
export const receivedOrigin = (sent: Partial<Origin> | undefined): Origin | undefined => {
  const lines = sent ? pick(sent, TRAVELLING_FIELDS) : undefined;
  return lines ? { ...emptyOrigin(), ...lines } : undefined;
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
