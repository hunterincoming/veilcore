// A linked record as it stands now (corrections.ts): a link names the record as it was when the
// link was sealed, and a correction is a new record with its own ID that the old one points to
// (`supersededBy`). Whatever reads a chain of records (the lot sheet, the pack for the authority)
// follows each link to its latest correction held here, so a corrected batch is read in its
// corrected form, never the version it replaced. When the newest correction isn't in this
// browser, the version held is known to be replaced, so it is never read as current: the record
// counts as not held, and the sheet and the pack leave it out and say so, rather than print a
// version the holder has replaced as if it stood.
// SPDX-License-Identifier: Apache-2.0

import type { StrainRecord } from './records';

/** The most corrections followed from one record: well past any real chain, and a stop on a bad one. */
export const MAX_CORRECTION_STEPS = 20;

/**
 * A look-up by ID that returns the latest correction held here of the record with that ID (the
 * record itself when it has none), or undefined when that ID is not held, or when its newest
 * correction is not held (the last version held is itself replaced), or the corrections loop.
 * `replacedHere` tells those two cases apart from an ID that isn't held at all.
 */
export const latestVersionOf = (records: readonly StrainRecord[]): ((id: string) => StrainRecord | undefined) => {
  const byId = new Map(records.map((r) => [r.id, r]));
  return (id) => {
    let cur = byId.get(id);
    if (!cur) return undefined;
    const seen = new Set([cur.id]);
    for (let i = 0; i < MAX_CORRECTION_STEPS && cur.supersededBy; i++) {
      const next = byId.get(cur.supersededBy);
      if (!next || seen.has(next.id)) break;
      seen.add(next.id);
      cur = next;
    }
    return cur.supersededBy ? undefined : cur;
  };
};

/**
 * Whether a record with this ID is held here but none of its versions held is current: its newest
 * correction is not in this browser (or the corrections loop). latestVersionOf gives undefined for it.
 */
export const replacedHere = (records: readonly StrainRecord[]): ((id: string) => boolean) => {
  const latest = latestVersionOf(records);
  const ids = new Set(records.map((r) => r.id));
  return (id) => ids.has(id) && latest(id) === undefined;
};
