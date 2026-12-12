// A linked record as it stands now (corrections.ts): a link names the record as it was when the
// link was sealed, and a correction is a new record with its own ID that the old one points to
// (`supersededBy`). Whatever reads a chain of records (the lot sheet, the pack for the authority)
// follows each link to its latest correction held here, so a corrected batch is read in its
// corrected form, never the version it replaced.
// SPDX-License-Identifier: Apache-2.0

import type { StrainRecord } from './records';

/** The most corrections followed from one record: well past any real chain, and a stop on a bad one. */
export const MAX_CORRECTION_STEPS = 20;

/**
 * A look-up by ID that returns the latest correction held here of the record with that ID (the
 * record itself when it has none), or undefined when that ID is not held. A correction that is
 * not held, or a loop, stops at the last version held.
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
    return cur;
  };
};
