// A batch or lot ID already used on another of the holder's own records (docs/document-chain.md,
// "A lot ID used twice"). Argentina's hemp rules want each lot's ID unique, permanent and never
// reused for another lot of the same licensee (ARICCAME Res. 69/2026, Anexo V art. 5). VeilCore
// can't know every ID a licensee has given, only the records in this browser: the form warns when
// the ID typed is already on another record of the same kind here. A warning, never a refusal: the
// holder may have a reason, and nothing is sent anywhere to check it.
//
// The same art. 5 recommends an ID made of the license, the date the lot was formed and the
// licensee's own running number, giving "LCH-000123-2026-0008" as its example, "or any other
// equivalent structure that identifies the lot unambiguously". The form shows that as a hint,
// never as a rule. A part of a split lot keeps the lot's ID with a suffix (-A, -B: Anexo V art. 8), so it
// is a different ID and is not warned about.
// Res. MS 1780/2025 sets no lot ID format for an association: for one, the hint is a practical choice.
// SPDX-License-Identifier: Apache-2.0

import { documentKindOf, type DocumentKind } from './document-kind';

/** An ID as compared: spaces collapsed and trimmed, case ignored. "lch-1 " and "LCH-1" are the same. */
export const lotIdKey = (id: string | undefined): string =>
  (id ?? '').replace(/\s+/g, ' ').trim().toLocaleUpperCase('en');

type Held = {
  readonly id: string;
  readonly refId?: string;
  readonly fieldSchema?: string;
  readonly supersededBy?: string;
  readonly receivedFrom?: string;
  readonly recordFingerprint?: string;
  readonly copy?: true;
};

/**
 * The holder's own records of `kind` that already carry this ID, in the order held. Empty for an
 * empty ID. Left out: a record that has been corrected (its correction carries it on), and a
 * record received from someone else or kept as a copy of a lab's: its ID is the sender's, not one
 * this holder gave (art. 5 is about the same licensee's lots).
 */
export const lotIdUsedBy = <R extends Held>(kind: DocumentKind, id: string, records: readonly R[]): R[] => {
  const key = lotIdKey(id);
  if (!key) return [];
  return records.filter(
    (r) => !r.supersededBy && !r.receivedFrom && !r.copy && documentKindOf(r) === kind && lotIdKey(r.refId) === key,
  );
};

// ---- combined and split lots (docs/document-chain.md, "Combined and split lots") ------------

/** How a harvest lot was formed, as the form asks: from a harvest (''), combined from lots, or split from one. */
export type LotFormed = '' | 'combined' | 'split';

/** A lot's ID as a person reads it: its reference, else its name, else its record ID. One line. */
export const lotIdOf = (r: { readonly id: string; readonly refId?: string; readonly strainName?: string }): string =>
  (r.refId ?? '').replace(/\s+/g, ' ').trim() || (r.strainName ?? '').replace(/\s+/g, ' ').trim() || r.id;

/**
 * A lot the holder can name as a lot of origin: a current one (not replaced by a correction) that
 * is not a copy. A lot received from another holder counts (for hemp licensees, Res. ARICCAME
 * 69/2026, Anexo V, art. 7 expects other licensees to take part in a lot's history): a licensee who combines lots bought from another
 * can seal that. A received record has its own ID and proof code, sealed by the holder who
 * received it and dated when it was received; the registry keeps the sender's own record beside
 * it (receivedFrom, its ID, and receivedFromCommitment, its proof code). The link is sealed to the
 * received record, the one held here, so the step from the sender to this holder stays in the
 * chain, and the lot sheet shows the sender's own record with its own check link
 * (lot-sheet.ts originalOf). A receipt not yet finished has no proof code of its own, so it is
 * not offered until it is.
 */
export const canBeOriginLot = (r: Held): boolean =>
  !r.supersededBy && !r.copy && (!r.receivedFrom || !!r.recordFingerprint);

/**
 * The harvest lots among the records a lot is about, in the order picked: its lots of origin.
 * Only current lots that are not copies (canBeOriginLot): a replaced lot or a copy is never
 * sealed as a lot this holder combined or split.
 */
export const originLotsOf = <R extends Held & { readonly strainName?: string }>(
  aboutIds: readonly string[],
  records: readonly R[],
): R[] =>
  aboutIds.flatMap((id) => {
    const r = records.find((x) => x.id === id);
    return r && documentKindOf(r) === 'harvest-lot' && canBeOriginLot(r) ? [r] : [];
  });

/**
 * What the lot's "Combined from lots" or "Split from lot" line says, from its lots of origin, or
 * undefined when the lots picked don't fit: a combined lot needs at least two (Anexo I, art. 83:
 * several lots), a part of a split lot exactly one.
 */
export const formedValue = (
  formed: LotFormed,
  origins: readonly { readonly id: string; readonly refId?: string; readonly strainName?: string }[],
): { readonly combinedFrom?: string; readonly splitFrom?: string } | undefined => {
  if (formed === 'combined') return origins.length >= 2 ? { combinedFrom: origins.map(lotIdOf).join(', ') } : undefined;
  if (formed === 'split') return origins.length === 1 ? { splitFrom: lotIdOf(origins[0]) } : undefined;
  return {};
};

/**
 * The ID a part of a split lot could take (Anexo V art. 8: the lot's ID with a suffix, as in its
 * -A, -B): the first of -A to -Z not already on one of this holder's harvest lots here. A
 * suggestion only; the holder types what they use.
 */
export const splitIdFor = <R extends Held>(parentId: string, records: readonly R[]): string | undefined => {
  const base = parentId.replace(/\s+/g, ' ').trim();
  if (!base) return undefined;
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const id = `${base}-${letter}`;
    if (!lotIdUsedBy('harvest-lot', id, records).length) return id;
  }
  return undefined;
};
