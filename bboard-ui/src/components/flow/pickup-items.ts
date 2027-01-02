// "Pick up where you left off": what is open, worked out from what this browser and VeilCore
// already know, one line and one button each (PickUp.tsx draws it on Home).
//
// Someone who logs off for the day and comes back should see at once what is still moving and
// what, if anything, needs them: records on their way to a date (and how far along), key date
// stamps being tried again, lab deliveries and reports, and agreements waiting for the other
// party. Nothing open, nothing shown. A backup, when one is needed, isn't here: Home says it once,
// above this box (BackupNeeded.tsx; easy-mode review, 19 Nov).
// SPDX-License-Identifier: Apache-2.0

import type { StampRetryEntry } from '../../veilcore/chain/key-stamp';
import { proofUnreachable, type ProofState } from '../../veilcore/proofs';

/** Where a record's own date stands, as far as this browser can tell. */
export type DatingStage =
  /** Kept here, its proof code not on VeilCore yet (being sent again by itself). */
  | 'not-sent'
  /** VeilCore has its proof code: in the next batch. */
  | 'next-batch'
  /** In a batch, which is waiting for its date stamp. */
  | 'batched'
  /** Dated (the registry reports the batch's anchor). */
  | 'dated';

/** How far along a record is, of the four steps to its date. */
export const DATING_STEPS = 4;
export const datingStep = (s: DatingStage): number =>
  s === 'not-sent' ? 1 : s === 'next-batch' ? 2 : s === 'batched' ? 3 : 4;

/**
 * A record's next stage, from the one known before and its proof lookup just now. `sent`: VeilCore
 * has its proof code (or it isn't waiting to be sent). Dated stays dated. A lookup that couldn't
 * be checked keeps the stage known before, never "in the next batch" (review of #253).
 */
export const nextStage = (prev: DatingStage | undefined, proof: ProofState, sent: boolean): DatingStage | undefined =>
  prev === 'dated'
    ? 'dated'
    : proofUnreachable(proof)
      ? prev
      : proof.status === 'anchor-reported'
        ? 'dated'
        : proof.status === 'pending'
          ? 'batched'
          : sent
            ? 'next-batch'
            : 'not-sent';

export type PickUpItem =
  | { readonly kind: 'dating'; readonly recordId: string; readonly name: string; readonly stage: DatingStage }
  | {
      readonly kind: 'stamp';
      readonly recordId: string;
      readonly name: string;
      readonly state: 'retrying' | 'now' | 'sent' | 'cannot' | 'paused';
      readonly nextAt?: number;
    }
  | { readonly kind: 'deliveries-sent'; readonly count: number; readonly recordId?: string }
  | { readonly kind: 'deliveries-unsigned'; readonly count: number; readonly recordId?: string }
  | { readonly kind: 'lab-unsigned'; readonly count: number; readonly recordId?: string }
  | { readonly kind: 'results'; readonly count: number; readonly recordId?: string }
  | { readonly kind: 'agreements'; readonly count: number }
  | {
      readonly kind: 'own-sample';
      readonly recordId: string;
      readonly name: string;
      readonly key: string;
      readonly number: string;
      readonly lab?: string;
    };

export type PickUpFacts = {
  /** The holder's own records (not received ones), newest first. */
  readonly own: readonly { readonly id: string; readonly name: string; readonly loggedAt?: number }[];
  /** Each own record's date stage, once known (absent while loading or for older dated ones). */
  readonly dating: Readonly<Record<string, DatingStage | undefined>>;
  /** Records whose key date stamp is being tried again (key-stamp.ts), with their keys here and unstamped. */
  readonly stamps: Readonly<Record<string, StampRetryEntry>>;
  readonly stampingNow?: string;
  /** The holder's lab deliveries, newest first (null while loading or not asked). */
  readonly sent?:
    | readonly {
        readonly source_record?: string;
        readonly claimed_at?: number;
        readonly receipt_attestation_id?: string | null;
      }[]
    | null;
  /** Lab reports waiting to be opened, by plant. */
  readonly resultsWaiting: Readonly<Record<string, number>>;
  /** A lab's received samples without its signed receipt yet. */
  readonly labUnsigned: readonly string[];
  /** Agreements issued here and waiting for a countersignature. */
  readonly agreementsWaiting: number;
  /**
   * Samples sent to a lab's own form with a number from here, no report saved for them yet
   * (sample-number.ts openOwnFormSamples), newest first.
   */
  readonly ownSamples?: readonly {
    readonly recordId: string;
    /** The record's name, when the record may not be in `own` (one restored from a backup). */
    readonly name?: string;
    readonly key: string;
    readonly number: string;
    readonly madeAt: number;
    readonly lab?: string;
  }[];
  /** Now, for how long a sample has been out. */
  readonly now?: number;
};

/**
 * How long Home keeps reminding about a sample's report: a lab takes weeks, and one never sent would
 * stay for ever. The number stays on the record after that, so a late report still finds it.
 */
export const OWN_SAMPLE_REMINDER_MS = 120 * 24 * 60 * 60 * 1000;

/** At most this many records each for dates and stamps; the rest are counted. */
export const PICKUP_MAX_RECORDS = 5;

export const pickUpItems = (f: PickUpFacts): { items: PickUpItem[]; moreDating: number } => {
  const items: PickUpItem[] = [];
  const nameOf = (id: string) => f.own.find((r) => r.id === id)?.name ?? id;

  // Stamps first: the one place the person may have to look (one that may have gone out).
  for (const [id, e] of Object.entries(f.stamps)) {
    const state = f.stampingNow === id ? 'now' : (e.stopped ?? (e.nextAt === undefined ? 'paused' : 'retrying'));
    items.push({
      kind: 'stamp',
      recordId: id,
      name: nameOf(id),
      state,
      ...(e.nextAt !== undefined ? { nextAt: e.nextAt } : {}),
    });
  }

  // Records on their way to a date, newest first, with how far along each is.
  const undated = f.own.filter((r) => {
    const s = f.dating[r.id];
    return s !== undefined && s !== 'dated';
  });
  for (const r of undated.slice(0, PICKUP_MAX_RECORDS))
    items.push({ kind: 'dating', recordId: r.id, name: r.name, stage: f.dating[r.id] as DatingStage });

  const sent = f.sent ?? [];
  const unclaimed = sent.filter((t) => !t.claimed_at);
  if (unclaimed.length)
    items.push({ kind: 'deliveries-sent', count: unclaimed.length, recordId: unclaimed[0].source_record });
  const unsigned = sent.filter((t) => t.claimed_at && !t.receipt_attestation_id);
  if (unsigned.length)
    items.push({ kind: 'deliveries-unsigned', count: unsigned.length, recordId: unsigned[0].source_record });
  if (f.labUnsigned.length)
    items.push({ kind: 'lab-unsigned', count: f.labUnsigned.length, recordId: f.labUnsigned[0] });
  const results = Object.entries(f.resultsWaiting).filter(([, n]) => n > 0);
  if (results.length)
    items.push({ kind: 'results', count: results.reduce((a, [, n]) => a + n, 0), recordId: results[0][0] });
  if (f.agreementsWaiting > 0) items.push({ kind: 'agreements', count: f.agreementsWaiting });

  // Reports to save when the lab sends them, one row per sample: the holder knows plants, not numbers.
  const now = f.now ?? Date.now();
  const samples = (f.ownSamples ?? []).filter((x) => now - x.madeAt < OWN_SAMPLE_REMINDER_MS);
  for (const x of samples.slice(0, PICKUP_MAX_RECORDS))
    items.push({
      kind: 'own-sample',
      recordId: x.recordId,
      name: x.name ?? nameOf(x.recordId),
      key: x.key,
      number: x.number,
      ...(x.lab ? { lab: x.lab } : {}),
    });

  return { items, moreDating: Math.max(undated.length - PICKUP_MAX_RECORDS, 0) };
};
