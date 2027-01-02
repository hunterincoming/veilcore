// Whether "Show someone" is the next step on a record's page (RecordDetail.tsx, NextStep.tsx), in
// one place so the step and the list under it can't disagree.
//
// It goes by whether the holder has made a link yet, never by the key date stamp: sealing starts
// that stamp by itself, so on the usual path it has landed before this page is first seen, and a
// record that never gets one must still move on once its link is made (review of #431).
// SPDX-License-Identifier: Apache-2.0

import { linkMade } from '../../veilcore/disclosure';
import { integrityOf, unsavedReason, type StrainRecord } from '../../veilcore/records';
import type { BreederReceipt } from '../../veilcore/custody';
import type { SavedReport } from '../../veilcore/saved-report';
import { labReportFacts } from '../stage/lab-report-date';
import { datingRecordFor, isLabReportRecord } from '../stage/lab-report-notes';
import { openOwnFormSamples } from '../../veilcore/sample-number';

export type ShareFacts = {
  /** The holder's own plant, not one that arrived through a delivery, nor a dated lab report. */
  readonly own: boolean;
  /** The backup is the page's next step: it comes first. */
  readonly backupIsNext: boolean;
  /** VeilCore holds the record as it is now (a link to one it doesn't hold opens on nothing). */
  readonly sent: boolean;
  /** The record can be shared: it matches its proof code and no correction replaces it. */
  readonly shareable: boolean;
  /**
   * A lab report needs the holder first: the lab withdrew or replaced the saved one, or one came
   * back and waits to be opened. Nobody is told to send a record whose report was just withdrawn.
   */
  readonly labNeedsYou: boolean;
  /** A link was saved, now or before. */
  readonly shared: boolean;
};

export const shareLeads = (f: ShareFacts): boolean =>
  f.own && !f.backupIsNext && f.sent && f.shareable && !f.labNeedsYou && !f.shared;

/** What the record's page already knows. */
export type PageFacts = {
  readonly backupIsNext: boolean;
  readonly labOnly: boolean;
  /** Where the saved lab report stands; null while that isn't known. */
  readonly saved: SavedReport | null;
  /** Lab reports that came back and weren't opened here. */
  readonly waiting: number;
};

/** A lab report waits to be opened, or the saved one no longer stands (or that isn't known yet). */
export const labNeedsYou = (
  record: Pick<StrainRecord, 'dnaFingerprint'>,
  o: Pick<PageFacts, 'saved' | 'waiting'>,
): boolean =>
  o.waiting > 0 ||
  o.saved?.kind === 'withdrawn' ||
  o.saved?.kind === 'replaced' ||
  (!!record.dnaFingerprint && o.saved === null);

/** The same, read from the record as this browser has it. */
export const shareIsNext = (record: StrainRecord, o: PageFacts): boolean =>
  shareLeads({
    // Read-only for a lab-only account: the breeder's next steps aren't theirs.
    own: !record.receivedFrom && !isLabReportRecord(record) && !o.labOnly,
    backupIsNext: o.backupIsNext,
    sent: unsavedReason(record.id) === undefined,
    shareable: !!record.recordFingerprint && integrityOf(record.id) !== 'mismatch' && !record.supersededBy,
    labNeedsYou: labNeedsYou(record, o),
    shared: linkMade(record),
  });

type StepFacts = PageFacts & { readonly shareIsNext: boolean };

/** The step is about the holder's own DNA report or sample: nothing that comes first is waiting. */
const reportStep = (record: StrainRecord, o: StepFacts): boolean =>
  !record.receivedFrom &&
  !isLabReportRecord(record) &&
  !o.labOnly &&
  !o.backupIsNext &&
  !o.shareIsNext &&
  !labNeedsYou(record, o);

/**
 * Whether the step is getting or saving a DNA report (NextStep.tsx), which has a button of its own
 * that saves one: the list under it doesn't say it again.
 */
export const dnaIsNext = (record: StrainRecord, o: StepFacts): boolean =>
  !record.dnaFingerprint && reportStep(record, o);

/**
 * Whether the step is dating the saved DNA report, with the whole form for it: the list's own form
 * (stage/DateLabReport.tsx) waits, and comes back whenever this step isn't the one shown.
 */
export const dateIsNext = (record: StrainRecord, o: StepFacts, all: readonly StrainRecord[]): boolean => {
  if (!record.dnaFingerprint || !reportStep(record, o)) return false;
  const facts = labReportFacts(record, o.saved);
  return !!facts && !datingRecordFor(record.id, facts.sha, all);
};

/**
 * Whether the step is waiting for the report on a sample sent to a lab's own form under a number from
 * here (sample-number.ts), with the button that saves it. Before a report is saved, it takes the place
 * of getting one (dnaIsNext stays true: the step saves a report). After one, it comes once the saved
 * one is dated, before sending or licensing.
 */
export const ownWaitingIsNext = (record: StrainRecord, o: StepFacts, all: readonly StrainRecord[]): boolean =>
  reportStep(record, o) &&
  openOwnFormSamples(record).length > 0 &&
  (!record.dnaFingerprint || !dateIsNext(record, o, all));

/** A report is saved and there is nothing to date: what is left is a lab's receipt for a sample. */
const sampleStep = (record: StrainRecord, o: StepFacts, all: readonly StrainRecord[]): boolean =>
  !!record.dnaFingerprint && reportStep(record, o) && !dateIsNext(record, o, all) && !ownWaitingIsNext(record, o, all);

/**
 * Whether the step is sending a sample to a lab: a report is saved, there is nothing to date, and no
 * lab has signed for a sample. Its button opens the same form as the list's "Send it" row.
 */
export const sampleIsNext = (
  record: StrainRecord,
  o: StepFacts & { readonly receipt: Pick<BreederReceipt, 'kind'> | null },
  all: readonly StrainRecord[],
): boolean => sampleStep(record, o, all) && o.receipt?.kind !== 'signed';

/**
 * Whether the step is that the record is ready to use: the report is dated and a lab signed for a
 * sample. Its button is the list's "License it", so that row waits.
 */
export const readyIsNext: typeof sampleIsNext = (record, o, all) =>
  sampleStep(record, o, all) && o.receipt?.kind === 'signed';
