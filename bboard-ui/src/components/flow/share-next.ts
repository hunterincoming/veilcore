// Whether "Show someone" is the next step on a record's page (RecordDetail.tsx, NextStep.tsx), in
// one place so the step and the list under it can't disagree.
//
// It goes by whether the holder has made a link yet, never by the key date stamp: sealing starts
// that stamp by itself, so on the usual path it has landed before this page is first seen, and a
// record that never gets one must still move on once its link is made (review of #431).
// SPDX-License-Identifier: Apache-2.0

import { linkMade } from '../../veilcore/disclosure';
import { integrityOf, unsavedReason, type StrainRecord } from '../../veilcore/records';
import { isLabReportRecord } from '../stage/lab-report-notes';

export type ShareFacts = {
  /** The holder's own plant, not one that arrived through a delivery, nor a dated lab report. */
  readonly own: boolean;
  /** The backup is the page's next step: it comes first. */
  readonly backupIsNext: boolean;
  /** VeilCore holds the record as it is now (a link to one it doesn't hold opens on nothing). */
  readonly sent: boolean;
  /** The record can be shared: it matches its proof code and no correction replaces it. */
  readonly shareable: boolean;
  /** A link was saved, now or before. */
  readonly shared: boolean;
};

export const shareLeads = (f: ShareFacts): boolean => f.own && !f.backupIsNext && f.sent && f.shareable && !f.shared;

/** The same, read from the record as this browser has it. */
export const shareIsNext = (record: StrainRecord, o: { backupIsNext: boolean; labOnly: boolean }): boolean =>
  shareLeads({
    // Read-only for a lab-only account: the breeder's next steps aren't theirs.
    own: !record.receivedFrom && !isLabReportRecord(record) && !o.labOnly,
    backupIsNext: o.backupIsNext,
    sent: unsavedReason(record.id) === undefined,
    shareable: !!record.recordFingerprint && integrityOf(record.id) !== 'mismatch' && !record.supersededBy,
    shared: linkMade(record),
  });
