// The one rule for two copies of the same record (a tab's own, the one waiting to be sent, what a
// full browser holds in memory, what VeilCore sent back): they are joined, never swapped.
//
//   1. What someone added is in the joined copy if it is in either. A copy without an addition is an
//      older copy, never a removal: nothing in the app takes a claim, a report or a lab's signature
//      off a record. Of two DNA reports, the one saved later.
//   2. A choice or a note, which can be changed back or cleared (what is shared, a note on a
//      delivery), goes by who changed it: `base` is the copy the page last had in step, and the side
//      that differs from it wins. Both changed: `mine`.
//   3. What the proof code covers never changes: the kept copy's.
//
// Whoever joins two copies writes the result to both places (outbox.ts joinWaiting), so a page and
// the queue hold the same record from then on.
// SPDX-License-Identifier: Apache-2.0

import { isObject } from './json';

type Copy = Record<string, unknown>;

/** A value's JSON with keys in one order: VeilCore's copy comes back with them sorted, the page's isn't. */
const jsonOf = (v: unknown): string =>
  JSON.stringify(v, (_k, x: unknown) =>
    isObject(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : x,
  );

export const same = (a: unknown, b: unknown): boolean => a === b || jsonOf(a) === jsonOf(b);

/** Covered by the proof code (commitment.ts committedRecordFields), and the code itself. */
const SEALED = new Set([
  'recordFingerprint',
  'nonce',
  'keyBinding',
  'strainName',
  'bredBy',
  'dateCreated',
  'notes',
  'loggedAt',
  'parents',
  'breedingMethod',
  'profile',
  'taxon',
  'photoFingerprints',
  'refId',
  'animal',
  'strain',
  'document',
  'fieldSchema',
  'fieldSetRoot',
]);
/** Made once and used in links already sent: the kept copy's, if it has one. */
const MADE_ONCE = new Set(['nameSalt', 'dnaPairSalt']);
/** Lists that only grow. */
const LISTS = new Set(['claims', 'twoClaims']);
/** Maps that only grow, by delivery; and a lab result, which gains its binding id. */
const MAPS = new Set(['sentTo', 'offerKeys', 'sampleNumbers', 'labResult']);
/** Added once, never taken off by one tab alone (keys removed from this browser: outbox.ts scrub). */
const ADDED = new Set(['secrets', 'copy', 'fieldSet']);
/** A DNA report: its fields belong to one file. */
const REPORT = ['dnaFingerprint', 'dnaFileName', 'dnaPairedAt', 'dnaFileSha256', 'dnaResultId'];
/** A lab's signature, and the call that published that one. */
const LAB = ['labSignature', 'labOnChain'];

/** Rule 2 for one value. */
const byChange = (base: unknown, mine: unknown, theirs: unknown): unknown => (same(mine, base) ? theirs : mine);

const take = (out: Copy, from: Copy, keys: readonly string[]): void => {
  for (const k of keys) {
    if (from[k] === undefined) delete out[k];
    else out[k] = from[k];
  }
};

// An older build saved a transaction under its 66-character identifier; it is renamed to its hash
// once (tx-rename.ts). The same claim under both names is one claim.
const TX = /"txId":"([^"]*)"/g;
const withoutTx = (json: string): string => json.replace(TX, '"txId":""');
const txLengths = (json: string): string => [...json.matchAll(TX)].map((m) => m[1].length).join();
const joinLists = (mine: readonly unknown[], theirs: readonly unknown[]): unknown[] => {
  const out = mine.map((x) => ({ x, json: jsonOf(x) }));
  for (const x of theirs) {
    const json = jsonOf(x);
    const have = out.some(
      (o) => o.json === json || (txLengths(o.json) !== txLengths(json) && withoutTx(o.json) === withoutTx(json)),
    );
    if (!have) out.push({ x, json });
  }
  return out.map((o) => o.x);
};

const reportAt = (r: Copy): number => (typeof r.dnaPairedAt === 'number' ? r.dnaPairedAt : 0);

/** Which copy a group of fields is taken from, when it isn't the same in both. */
const reportFrom = (base: Copy, mine: Copy, theirs: Copy): Copy => {
  if (!mine.dnaFingerprint || !theirs.dnaFingerprint) return mine.dnaFingerprint ? mine : theirs;
  if (reportAt(mine) !== reportAt(theirs)) return reportAt(mine) > reportAt(theirs) ? mine : theirs;
  return REPORT.every((k) => same(mine[k], base[k])) ? theirs : mine;
};
const labFrom = (base: Copy, mine: Copy, theirs: Copy): Copy => {
  if (same(mine.labSignature, theirs.labSignature)) return mine.labOnChain ? mine : theirs;
  if (!mine.labSignature || !theirs.labSignature) return mine.labSignature ? mine : theirs;
  return same(mine.labSignature, base.labSignature) ? theirs : mine;
};

/**
 * `mine` and `theirs` as one record (the rule above). Two copies with different proof codes aren't
 * the same record: `mine`, untouched.
 */
export const joinCopies = (base: Copy | undefined, mine: Copy, theirs: Copy): Copy => {
  if (mine === theirs || mine.recordFingerprint !== theirs.recordFingerprint) return mine;
  const was = base ?? {};
  const out: Copy = { ...mine };
  take(out, reportFrom(was, mine, theirs), REPORT);
  take(out, labFrom(was, mine, theirs), LAB);
  const grouped = new Set([...REPORT, ...LAB]);
  for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    if (grouped.has(k)) continue;
    const m = mine[k];
    const t = theirs[k];
    let v: unknown;
    if (SEALED.has(k) || MADE_ONCE.has(k)) v = t ?? m;
    else if (LISTS.has(k) && Array.isArray(m) && Array.isArray(t)) v = joinLists(m, t);
    else if (MAPS.has(k) && isObject(m) && isObject(t)) v = { ...t, ...m };
    else if (LISTS.has(k) || MAPS.has(k) || ADDED.has(k))
      v = m === undefined || t === undefined ? (m ?? t) : byChange(was[k], m, t);
    else v = byChange(was[k], m, t);
    if (v === undefined) delete out[k];
    else out[k] = v;
  }
  return out;
};
