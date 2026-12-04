// How often the app reads the holder's records again while it is open (records.ts
// startRecordSync). Kept apart so the schedule can be tested on its own.
// SPDX-License-Identifier: Apache-2.0

/** The shortest wait between reads: after a change, a save here, or coming back to the tab. */
export const SYNC_BASE_MS = 30_000;
/** The longest wait while the set stays the same: an answer from someone else shows within this. */
export const SYNC_MAX_MS = 3 * 60_000;
/** Focus and coming back on screen fire together: one read for both. */
export const SYNC_MIN_GAP_MS = 5_000;

/** The wait before the next read: doubled while nothing changed, up to SYNC_MAX_MS; else the shortest. */
export const nextSyncDelay = (previous: number, unchanged: boolean): number =>
  unchanged ? Math.min(Math.max(previous, SYNC_BASE_MS) * 2, SYNC_MAX_MS) : SYNC_BASE_MS;
