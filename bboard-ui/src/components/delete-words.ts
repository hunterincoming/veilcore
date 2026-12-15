// The words deleting a record uses, shared by its page's delete panel (RecordDetail) and by
// letting go of a record VeilCore holds the proof code of (RecordSaveNotices).
// SPDX-License-Identifier: Apache-2.0

import type { DeleteFailure } from '../veilcore/records';
import type { DateForDelete } from '../veilcore/proofs';
import type { AppKey } from '../i18n/app/en';
import type { Translator } from '../i18n/app';

/**
 * Why a delete didn't happen, in the page's language (records.ts DeleteFailure), said after "It
 * wasn't deleted." 'unanswered' isn't here: nobody knows it wasn't (deleteFailedText).
 */
export const DELETE_WHY: Record<Exclude<DeleteFailure, 'unanswered'>, AppKey> = {
  busy: 'app.plant.delete.why.busy',
  offline: 'app.plant.delete.why.offline',
  refused: 'app.plant.delete.why.refused',
  'not-removed': 'app.plant.delete.why.notRemoved',
  'device-only': 'app.plant.delete.why.deviceOnly',
  missing: 'app.plant.delete.why.missing',
  linked: 'app.plant.delete.blockedCorrection',
};

/**
 * What a delete that didn't go through says. No answer in time is said as unknown, with what to
 * do, never as "It wasn't deleted": the registry may have deleted it and its reply been lost.
 */
export const deleteFailedText = (t: Translator['t'], why: DeleteFailure): string =>
  why === 'unanswered'
    ? t('app.plant.delete.unanswered')
    : t('app.plant.delete.failed', { reason: t(DELETE_WHY[why]) });

/**
 * What happens to its date (proofs.ts dateForDelete): said before asking. A copy of a result a lab
 * keeps (records.ts StrainRecord.copy) has no date of this holder's: deleting it takes the copy only.
 */
export const deleteDateKey = (d: DateForDelete | 'checking', copy = false): AppKey =>
  copy
    ? 'app.doc.copy.delete'
    : d === 'checking'
      ? 'app.plant.delete.datedChecking'
      : d === 'dated'
        ? 'app.plant.delete.datedYes'
        : d === 'pending'
          ? 'app.plant.delete.datedPending'
          : d === 'none'
            ? 'app.plant.delete.datedNo'
            : 'app.plant.delete.datedUnknown';

/**
 * Every line deleteDateKey can give a record that isn't a lab's copy. The delete panel stacks them
 * in one place and shows the one that is true now, so the place is as tall as the longest in this
 * language and at this width: the Delete button below it doesn't move when "Checking…" becomes
 * the answer (a tap meant for it would land somewhere else).
 */
export const DELETE_DATE_KEYS: readonly AppKey[] = [
  'app.plant.delete.datedChecking',
  'app.plant.delete.datedYes',
  'app.plant.delete.datedPending',
  'app.plant.delete.datedNo',
  'app.plant.delete.datedUnknown',
];
