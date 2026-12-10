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
