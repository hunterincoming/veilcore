// Whether something typed or linked could be a record ID at all, before anything is asked of the
// registry (site audit, 30 Nov 2026: "abc" typed on /verify was sent to the registry).
//
// Every form the registry holds starts with VEIL-:
//   - today's: VEIL- and 32 hex characters (records.ts newRecordId; the registry's own received
//     records, lineage/transfer.mjs);
//   - older ones, which stay valid: 24-bit ids (VEIL- and 6 hex), a correction's id (the original,
//     -C and four clock characters), and a received record's stub (VEIL-R and the transfer's code).
// So this checks the prefix and the characters only, never the length of today's form; the
// registry's own limit on a record ID is 128 characters of letters, digits and . _ : -
// (veilcore-api lineage/strain-profile.mjs RECORD_ID). Anything else can't be a record, and
// is answered as "no record found" without a network call. No imports: the site's first
// download carries it (load-split.test.ts).
// SPDX-License-Identifier: Apache-2.0

const RECORD_ID_FORM = /^VEIL-[A-Za-z0-9][A-Za-z0-9._:-]{0,122}$/i;

/** Whether `v` has the form of a record ID (not whether such a record exists). */
export const looksLikeRecordId = (v: string): boolean => RECORD_ID_FORM.test(v);

/** The made-up record on /verify/example, as its page names it. */
export const isExampleId = (v: string): boolean => /^(VEIL-)?EXAMPLE$/i.test(v);
