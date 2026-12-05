// A deleted record's check page: a checked date only for the link's own code (VerifyPage passes
// none otherwise), and before/after the deletion only when the times or the registry say so.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { deletedDateKey, deletedWhen } from './deleted-words';

const deletedAt = '2026-11-17T15:30:00.000Z';

describe('a deleted record’s date', () => {
  it('a checked block before the deletion minute is before; a minute or more after is after', () => {
    expect(deletedDateKey({ checkedBlockTime: '2026-11-17T15:29:59Z', anchored: true, deletedAt })).toBe(
      'app.verify.deleted.datedChecked',
    );
    expect(deletedDateKey({ checkedBlockTime: '2026-11-17T15:31:00Z', anchored: true, deletedAt })).toBe(
      'app.verify.deleted.datedCheckedAfter',
    );
  });

  it('a checked block in the deletion’s own minute says neither, whatever the registry answers', () => {
    const inMinute = { checkedBlockTime: '2026-11-17T15:30:20Z', anchored: true, deletedAt };
    expect(deletedDateKey(inMinute)).toBe('app.verify.deleted.datedCheckedPlain');
    expect(deletedDateKey({ ...inMinute, relative: 'after' })).toBe('app.verify.deleted.datedCheckedPlain');
    expect(deletedDateKey({ ...inMinute, relative: 'before' })).toBe('app.verify.deleted.datedCheckedPlain');
  });

  it('to the day (a current registry): only a block before that day is before, and only one the next day or later is after', () => {
    const day = { anchored: true, deletedAt: '2026-11-17T00:00:00.000Z', deletedAtPrecision: 'day' };
    expect(deletedDateKey({ ...day, checkedBlockTime: '2026-11-16T23:59:59Z' })).toBe(
      'app.verify.deleted.datedChecked',
    );
    expect(deletedDateKey({ ...day, checkedBlockTime: '2026-11-17T15:31:00Z', relative: 'before' })).toBe(
      'app.verify.deleted.datedCheckedPlain',
    );
    expect(deletedDateKey({ ...day, checkedBlockTime: '2026-11-18T00:00:00Z' })).toBe(
      'app.verify.deleted.datedCheckedAfter',
    );
  });

  it('reads the day a current registry gives (deletedOn), and the minute an older one gave', () => {
    expect(deletedWhen({ deletedOn: '2026-11-17' })).toEqual({
      deletedAt: '2026-11-17T00:00:00.000Z',
      deletedAtPrecision: 'day',
    });
    expect(deletedWhen({ deletedAt: '2026-11-17T15:30:00.000Z' })).toEqual({
      deletedAt: '2026-11-17T15:30:00.000Z',
      deletedAtPrecision: undefined,
    });
    expect(deletedWhen({ deletedOn: 'yesterday' })).toEqual({ deletedAt: undefined, deletedAtPrecision: undefined });
    // A block earlier that same day: neither before nor after.
    const day = deletedWhen({ deletedOn: '2026-11-17' });
    expect(deletedDateKey({ ...day, anchored: true, checkedBlockTime: '2026-11-17T09:00:00Z' })).toBe(
      'app.verify.deleted.datedCheckedPlain',
    );
  });

  it('a check page from before, given no deletedAt (a current registry), never says before or after itself', () => {
    expect(deletedDateKey({ anchored: true, checkedBlockTime: '2026-11-17T09:00:00Z' })).toBe(
      'app.verify.deleted.datedCheckedPlain',
    );
  });

  it('without a check, the registry’s report, never more', () => {
    expect(deletedDateKey({ anchored: false, deletedAt })).toBe('app.verify.deleted.notDated');
    expect(deletedDateKey({ anchored: true, deletedAt, relative: 'before' })).toBe('app.verify.deleted.datedReported');
    expect(deletedDateKey({ anchored: true, deletedAt, relative: 'after' })).toBe(
      'app.verify.deleted.datedReportedAfter',
    );
    expect(deletedDateKey({ anchored: true, deletedAt })).toBe('app.verify.deleted.datedReportedPlain');
  });
});
