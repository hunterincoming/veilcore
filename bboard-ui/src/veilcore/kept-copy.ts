// The one rule for two copies of the same record (a tab's own, the one waiting to be sent, what a
// full browser holds in memory, what VeilCore sent back): they are joined, never swapped.
//
//   1. What someone added is in the joined copy if it is in either. A copy without an addition is an
//      older copy, never a removal: nothing in the app takes a claim, a report or a lab's signature
//      off a record. Of two DNA reports, the one saved later.
//   2. What is shared is the choice in the copy built on VeilCore's newer one (`rev`): a sharing
//      choice only counts once VeilCore has it, so that is the latest. Built on the same one and
//      different: the one that shares less. An older copy never turns sharing back on.
//   3. Other notes that can be changed or cleared (a note on a delivery) go by who changed them:
//      `base` is the copy the page last had in step, and the side that differs from it wins. Both
//      changed: `mine`.
//   4. What the proof code covers never changes: the kept copy's.
//   5. The joined copy has all of both, so it is built on the newer of the two (`rev`).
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

/** What the holder shares: the choice, the lab signatures with it, and a question still to be answered. */
const SHARING = ['grant', 'sharedAttestations', 'grantToConfirm'];

/** The rev of VeilCore's copy this one was built on (api-store.ts baseOf); 0 when it never had one. */
export const revOfCopy = (r: Copy): number => (Number.isSafeInteger(r.rev) ? (r.rev as number) : 0);

/** Rule 3 for one value. */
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

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
/** What two lists both name; undefined when a side made no such choice. */
const both = (a: unknown, b: unknown): string[] | undefined =>
  Array.isArray(a) && Array.isArray(b) ? strings(a).filter((x) => strings(b).includes(x)) : undefined;
/** Rule 2. */
const sharingOf = (mine: Copy, theirs: Copy): Copy => {
  if (revOfCopy(mine) !== revOfCopy(theirs)) return revOfCopy(mine) > revOfCopy(theirs) ? mine : theirs;
  const grant = Array.isArray(mine.grant) && Array.isArray(theirs.grant) ? both(mine.grant, theirs.grant) : undefined;
  // A choice made on one side only: made of nothing on the other, so nothing is shared by joining.
  const some = Array.isArray(mine.grant) || Array.isArray(theirs.grant);
  const shared = both(mine.sharedAttestations, theirs.sharedAttestations);
  const ask = both(mine.grantToConfirm, theirs.grantToConfirm);
  return {
    ...(grant ? { grant } : some ? { grant: [] } : {}),
    ...(shared?.length ? { sharedAttestations: shared } : {}),
    ...(ask?.length ? { grantToConfirm: ask } : {}),
  };
};

/** Whether `copy` has every addition `other` has and shares the same: then it can go on top of it. */
export const hasAllOf = (copy: Copy, other: Copy): boolean => {
  const joined = joinCopies(copy, copy, other);
  return (
    [...REPORT, ...LAB, ...LISTS, ...MAPS].every((k) => same(joined[k], copy[k])) &&
    SHARING.every((k) => same(other[k], copy[k]))
  );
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
  take(out, sharingOf(mine, theirs), SHARING);
  const rev = Math.max(revOfCopy(mine), revOfCopy(theirs));
  if (mine.rev !== undefined || theirs.rev !== undefined) out.rev = rev;
  const grouped = new Set([...REPORT, ...LAB, ...SHARING, 'rev']);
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

/**
 * A change made here to a record someone else's save got to first: what it added, on top of theirs.
 * Where both changed the same thing that can only be one (the DNA report, the lab's signature, a
 * note), theirs stays and `clash` says so: a copy already saved is never replaced unseen.
 */
export const joinOnto = (base: Copy | undefined, mine: Copy, theirs: Copy): { joined: Copy; clash: boolean } => {
  const was = base ?? {};
  const put: Copy = { ...mine };
  const plain = Object.keys({ ...mine, ...theirs }).filter(
    (k) =>
      k !== 'rev' &&
      ![SEALED, MADE_ONCE, LISTS, MAPS, ADDED].some((s) => s.has(k)) &&
      ![REPORT, LAB, SHARING].some((g) => g.includes(k)),
  );
  let clash = false;
  for (const keys of [REPORT, LAB, ...plain.map((k) => [k])]) {
    const differs = (a: Copy, b: Copy) => keys.some((k) => !same(a[k], b[k]));
    const newCall = keys === LAB && same(mine.labSignature, theirs.labSignature);
    if (newCall || !differs(mine, was) || !differs(theirs, was) || !differs(mine, theirs)) continue;
    take(put, theirs, keys);
    clash = true;
  }
  return { joined: joinCopies(base, put, theirs), clash };
};
