// The one rule for two copies of the same record (a tab's own, the one waiting to be sent, what
// VeilCore sent back): they are joined, never swapped. `base` is the copy both were made from.
//
//   1. What someone added is in the joined copy if it is in either. A copy without an addition is an
//      older copy, never a removal: nothing in the app takes a claim, a report or a lab's signature
//      off a record.
//   2. What is shared is the choice in the copy built on VeilCore's newer one (`rev`): a sharing
//      choice only counts once VeilCore has it, so that is the latest. Built on the same one and
//      different: the one that shares less. An older copy never turns sharing back on.
//   3. What can only be one thing (the DNA report, the lab's signature, a note) goes by who changed
//      it since `base`. Changed in both: between this browser's own copies, the later one; against
//      VeilCore's copy (joinOnto), VeilCore's stays and `clash` says so, so a copy already saved is
//      never replaced unseen.
//   4. What the proof code covers never changes: the other copy's.
//   5. The joined copy has all of both, so it is built on the newer of the two (`rev`).
// SPDX-License-Identifier: Apache-2.0

import { isObject } from './json';

type Copy = Record<string, unknown>;

/** A value's JSON with keys in one order: VeilCore's copy comes back with them sorted, the page's isn't. */
const jsonOf = (v: unknown): string =>
  JSON.stringify(v, (_k, x: unknown) =>
    isObject(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : x,
  );

export const same = (a: unknown, b: unknown): boolean => a === b || jsonOf(a) === jsonOf(b);
/** The same but for the number of VeilCore's copy they were built on. */
export const sameContents = (a: Copy | undefined, b: Copy | undefined): boolean =>
  a === b || (!!a && !!b && same({ ...a, rev: 0 }, { ...b, rev: 0 }));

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

/**
 * Rule 3 for fields that go together: which copy they are taken from. `later`: between two that both
 * changed them, in this browser.
 */
const sideOf = (
  keys: readonly string[],
  base: Copy | undefined,
  mine: Copy,
  theirs: Copy,
  later: () => Copy,
  onto: boolean,
  added: boolean,
): { from: Copy; clash: boolean } => {
  const alike = (a: Copy, b: Copy) => keys.every((k) => same(a[k], b[k]));
  if (alike(mine, theirs)) return { from: theirs, clash: false };
  const has = (c: Copy) => c[keys[0]] !== undefined;
  // Rule 1.
  if (added && has(mine) !== has(theirs)) return { from: has(mine) ? mine : theirs, clash: false };
  if (base && alike(mine, base)) return { from: theirs, clash: false };
  if (base && alike(theirs, base)) return { from: mine, clash: false };
  if (!onto) return { from: later(), clash: false };
  // No copy to tell who changed it (this page was opened since): a later DNA report replaced the
  // earlier one, as it does here. Anything else can't say which came first, and VeilCore's stays.
  if (!base && keys === REPORT && later() === mine) return { from: mine, clash: false };
  // Only one of them has it, and nothing says it was taken off in the other: it was added.
  if (!base && !(has(mine) && has(theirs))) return { from: has(mine) ? mine : theirs, clash: false };
  return { from: theirs, clash: true };
};

const join = (base: Copy | undefined, mine: Copy, theirs: Copy, onto: boolean): { joined: Copy; clash: boolean } => {
  if (mine === theirs || mine.recordFingerprint !== theirs.recordFingerprint) return { joined: mine, clash: false };
  const out: Copy = { ...mine };
  let clash = false;
  const one = (keys: readonly string[], added: boolean, later: () => Copy): void => {
    const side = sideOf(keys, base, mine, theirs, later, onto, added);
    take(out, side.from, keys);
    clash ||= side.clash;
  };
  one(REPORT, true, () => (reportAt(mine) >= reportAt(theirs) ? mine : theirs));
  // The call that published a signature belongs to it: added to the same one, never a second choice.
  if (same(mine.labSignature, theirs.labSignature)) take(out, mine.labOnChain ? mine : theirs, LAB);
  else one(LAB, true, () => mine);
  take(out, sharingOf(mine, theirs), SHARING);
  if (mine.rev !== undefined || theirs.rev !== undefined) out.rev = Math.max(revOfCopy(mine), revOfCopy(theirs));
  const grouped = new Set([...REPORT, ...LAB, ...SHARING, 'rev']);
  for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    if (grouped.has(k)) continue;
    const m = mine[k];
    const t = theirs[k];
    if (SEALED.has(k) || MADE_ONCE.has(k)) out[k] = t ?? m;
    else if (LISTS.has(k) && Array.isArray(m) && Array.isArray(t)) out[k] = joinLists(m, t);
    else if (MAPS.has(k) && isObject(m) && isObject(t)) out[k] = { ...t, ...m };
    else if ((LISTS.has(k) || MAPS.has(k) || ADDED.has(k)) && (m === undefined || t === undefined)) out[k] = m ?? t;
    else one([k], false, () => mine);
    if (out[k] === undefined) delete out[k];
  }
  return { joined: out, clash };
};

/** This browser's own two copies as one. Two with different proof codes aren't the same record: `mine`. */
export const joinCopies = (base: Copy | undefined, mine: Copy, theirs: Copy): Copy =>
  join(base, mine, theirs, false).joined;

/** What changed here, on top of VeilCore's copy. `clash`: something changed here gave way to VeilCore's. */
export const joinOnto = (base: Copy | undefined, mine: Copy, theirs: Copy): { joined: Copy; clash: boolean } =>
  join(base, mine, theirs, true);
