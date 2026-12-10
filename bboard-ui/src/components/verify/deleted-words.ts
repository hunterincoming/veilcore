// What a deleted record's check page says about its date (VerifyPage DeletedRecord). A date is
// checked on Midnight only for the link's own proof code. When this page checked the block, it
// says before or after the deletion only from its own comparison (deletedAt is to the day since
// 4 Dec 2026, to the minute before, so a block inside that day or minute is said plainly);
// otherwise it repeats the registry's answer as the registry's.
// SPDX-License-Identifier: Apache-2.0

import type { AppKey } from '../../i18n/app/en';

export type DeletedDateInput = {
  /** The block time this page checked on Midnight for the link's own proof code (ms or ISO), if any. */
  readonly checkedBlockTime?: string | number;
  /** The registry reports an anchor for it. */
  readonly anchored: boolean;
  /** The registry's answer (outside its clock-skew window): 'before' or 'after' the deletion, or unknown. */
  readonly relative?: string;
  readonly deletedAt?: string;
  /** How precise deletedAt is: 'day' from a current registry; an older one gave the minute. */
  readonly deletedAtPrecision?: string;
};

/** How long after deletedAt the deletion may really have been. */
export const deletedWithin = (precision: string | undefined): number => (precision === 'day' ? 86_400_000 : 60_000);

export const deletedDateKey = (i: DeletedDateInput): AppKey => {
  const rel = i.relative === 'before' || i.relative === 'after' ? i.relative : undefined;
  if (i.checkedBlockTime !== undefined) {
    const block = typeof i.checkedBlockTime === 'number' ? i.checkedBlockTime : Date.parse(i.checkedBlockTime);
    const deleted = i.deletedAt ? Date.parse(i.deletedAt) : NaN;
    const order =
      Number.isNaN(block) || Number.isNaN(deleted)
        ? undefined
        : block < deleted
          ? 'before'
          : block >= deleted + deletedWithin(i.deletedAtPrecision)
            ? 'after'
            : undefined;
    return order === 'before'
      ? 'app.verify.deleted.datedChecked'
      : order === 'after'
        ? 'app.verify.deleted.datedCheckedAfter'
        : 'app.verify.deleted.datedCheckedPlain';
  }
  if (!i.anchored) return 'app.verify.deleted.notDated';
  return rel === 'before'
    ? 'app.verify.deleted.datedReported'
    : rel === 'after'
      ? 'app.verify.deleted.datedReportedAfter'
      : 'app.verify.deleted.datedReportedPlain';
};

/**
 * When a record was deleted, as the card reads it: the day from a current registry (`deletedOn`,
 * YYYY-MM-DD, fourth review), or the minute from an older one (`deletedAt`). A current registry
 * leaves deletedAt out, so a check page from before shows no date and never compares a block with
 * midnight as if it were the minute of the deletion.
 */
export const deletedWhen = (r: {
  readonly deletedAt?: string;
  readonly deletedAtPrecision?: string;
  readonly deletedOn?: string;
}): { deletedAt?: string; deletedAtPrecision?: string } =>
  r.deletedOn && /^\d{4}-\d{2}-\d{2}$/.test(r.deletedOn)
    ? { deletedAt: `${r.deletedOn}T00:00:00.000Z`, deletedAtPrecision: 'day' }
    : { deletedAt: r.deletedAt, deletedAtPrecision: r.deletedAtPrecision };
