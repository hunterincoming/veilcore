// Named sign-offs (SDK SPEC 11.13, a draft, in veilcore-sdk; stage 0 of the design):
// reading and checking them. Nothing in the app makes or shows a sign-off yet.
//
// An organisation's people sign what they made, reviewed, approved, sent back, read, corrected
// or removed. Each sign-off is a W3C credential signed with eddsa-jcs-2022 (vc.ts) by a key that
// lives only on that person's device, and is sealed and dated like any record. This module is
// the verifier: it checks each object's form and proofs, then reads a whole history the way an
// auditor would and says, for every sign-off, whether it counts and why or why not.
//
// The rules that matter most, each from an independent review of the design:
//   - every rule counts PEOPLE (a fixed person id), never keys, so nobody approves their own
//     work from a second phone, and one admin with two keys is one admin;
//   - the DATED time (the RFC 3161 token's, else the batch's) leads and decides; the device's
//     clock is shown beside it, with the gap, and never orders anything;
//   - ties go against the sign-off (same second as a suspension: after it);
//   - a suspension can be set in the past, and every sign-off it catches says so.
// And from a second review (4 Dec 2026), each with a vector: an organisation's id is fixed by its
// first charter; a restart needs the recovery or outward key; enrolments, key changes and
// checkpoints name the charter in force when they are dated, signed by its admins; anyone who
// signed made or corrected for a record can't approve it, whatever that sign-off's timing; only a
// pinned timestamp authority's time leads; the earliest sealing counts; a reinstatement lifts
// the one suspension it names; a compromised admin key can be suspended from a past date.
//
// It is tested against the SDK's vectors (fixtures/signoffs-v1.json), which were made from the
// specification's text with node:crypto alone, not with this code.
// SPDX-License-Identifier: Apache-2.0

import { ed25519 } from '@noble/curves/ed25519.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { base58 } from '@scure/base';
import { didKeyOf, jcs, publicOfDidKey } from './vc';

const utf8 = (s: string): Uint8Array => new TextEncoder().encode(s);
const hex = (b: Uint8Array): string => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h: string): Uint8Array => Uint8Array.from(h.match(/../g) ?? [], (b) => parseInt(b, 16));

export type Kind = 'charter' | 'enrolment' | 'keyChange' | 'signoff' | 'checkpoint';

const KINDS: Record<string, { kind: Kind; format: string }> = {
  VeilCoreCharter: { kind: 'charter', format: 'veilcore/charter/v1' },
  VeilCoreStaffEnrolment: { kind: 'enrolment', format: 'veilcore/staff-enrolment/v1' },
  VeilCoreKeyChange: { kind: 'keyChange', format: 'veilcore/key-change/v1' },
  VeilCoreSignoff: { kind: 'signoff', format: 'veilcore/signoff/v1' },
  VeilCoreCheckpoint: { kind: 'checkpoint', format: 'veilcore/checkpoint/v1' },
};
export const VC_CONTEXT = 'https://www.w3.org/ns/credentials/v2';

/** The meanings a sign-off can carry (SPEC 11.13.6), and the role each needs. */
export const MEANINGS = {
  made: 'made',
  reviewed: 'reviewed',
  approved: 'approved',
  rejected: 'rejected',
  acknowledged: 'acknowledged',
  corrected: 'made',
  voided: 'approved',
  withdrawn: undefined,
  'history-reviewed': 'history-reviewed',
  'access-reviewed': 'access-reviewed',
} as const satisfies Record<string, string | undefined>;
export type Meaning = keyof typeof MEANINGS;
export const ROLES = [
  'made',
  'reviewed',
  'approved',
  'rejected',
  'acknowledged',
  'history-reviewed',
  'access-reviewed',
] as const;
/** SPEC 11.13.6: a key's counter goes no higher. */
export const MAX_SEQ = 2 ** 32;
const NEEDS_REASON = new Set<string>(['rejected', 'corrected', 'voided', 'withdrawn']);

// ---- form ------------------------------------------------------------------------------------

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const hexOf =
  (n: number) =>
  (v: unknown): v is string =>
    typeof v === 'string' && v.length === n && /^[0-9a-f]*$/.test(v);
const isId = hexOf(64);
const isPerson = hexOf(32);
const isInt = (v: unknown, min: number, max = Number.MAX_SAFE_INTEGER): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
/** An Ed25519 did:key in its one canonical spelling. */
const isDid = (v: unknown): v is string => {
  if (typeof v !== 'string') return false;
  const pub = publicOfDidKey(v);
  return pub !== undefined && didKeyOf(pub) === v;
};
const CONTROL_OR_FORMAT = /[\p{Cc}\p{Cf}]/u;
/** One-line text (SPEC 11.13.2): not empty, no control or format character, no white space at the ends. */
const isLine = (v: unknown, max = 200): v is string =>
  typeof v === 'string' && v.length > 0 && [...v].length <= max && !CONTROL_OR_FORMAT.test(v) && v.trim() === v;
const TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(Z|([+-])(\d{2}):(\d{2}))$/;
/** Seconds since 1970 for an RFC 3339 time with seconds and no fraction, or undefined. */
export const timeSeconds = (v: unknown): number | undefined => {
  if (typeof v !== 'string') return undefined;
  const m = TIME.exec(v);
  if (!m) return undefined;
  const [y, mo, d, h, mi, s] = m.slice(1, 7).map(Number);
  if (mo < 1 || mo > 12 || d < 1 || h > 23 || mi > 59 || s > 59) return undefined;
  if (d > new Date(Date.UTC(y, mo, 0)).getUTCDate()) return undefined;
  let offset = 0;
  if (m[7] === '-00:00') return undefined; // RFC 3339: offset unknown
  if (Number(m[1]) < 1970) return undefined; // SPEC 11.13.2: not before 1970 (and Date.UTC reads 0-99 as 1900s)
  if (m[7] !== 'Z') {
    const oh = Number(m[9]);
    const om = Number(m[10]);
    if (oh > 23 || om > 59) return undefined;
    offset = (m[8] === '-' ? -1 : 1) * (oh * 60 + om) * 60;
  }
  const seconds = Date.UTC(y, mo - 1, d, h, mi, s) / 1000 - offset;
  return seconds < 0 ? undefined : seconds;
};
const isTime = (v: unknown): v is string => timeSeconds(v) !== undefined;
const isZone = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z][A-Za-z0-9_+\-/]{0,63}$/.test(v);
const sortedUnique = (xs: readonly string[]): boolean => xs.every((x, i) => i === 0 || xs[i - 1] < x);
/** SPEC 11.13.2: no object is nested more than 16 levels deep. */
export const MAX_DEPTH = 16;
/**
 * Every string (keys too) in NFC, and nothing nested deeper than MAX_DEPTH. Walked with a stack,
 * not recursion, so a value nested thousands deep is refused, never a crash.
 */
const allNfc = (root: unknown): boolean => {
  const stack: [unknown, number][] = [[root, 1]];
  while (stack.length) {
    const [v, depth] = stack.pop()!;
    if (typeof v === 'string') {
      if (v.normalize('NFC') !== v) return false;
      continue;
    }
    if (typeof v !== 'object' || v === null) continue;
    if (depth > MAX_DEPTH) return false;
    if (Array.isArray(v)) for (const x of v) stack.push([x, depth + 1]);
    else
      for (const [k, x] of Object.entries(v)) {
        if (k.normalize('NFC') !== k) return false;
        stack.push([x, depth + 1]);
      }
  }
  return true;
};
const exactly = (o: Obj, required: readonly string[], optional: readonly string[] = []): boolean =>
  required.every((k) => k in o) && Object.keys(o).every((k) => required.includes(k) || optional.includes(k));
const sameJson = (a: unknown, b: unknown): boolean => jcs(a) === jcs(b);

const charterForm = (cs: Obj, org: string): string | undefined => {
  const req = [
    'format',
    'org',
    'version',
    'admins',
    'threshold',
    'soleOperator',
    'unlock',
    'idleMinutes',
    'gapLimitSeconds',
    'approvalLimitDays',
    'reviewBeforeApproval',
  ];
  if (!exactly(cs, req, ['previous', 'restartOf', 'recovery', 'outwardKey'])) return 'members';
  if (cs.org !== org) return 'org is not the issuer’s';
  if (!isInt(cs.version, 1)) return 'version';
  const hasPrev = 'previous' in cs;
  const hasRestart = 'restartOf' in cs;
  if (hasPrev && hasRestart) return 'previous and restartOf together';
  if (cs.version === 1 ? hasPrev || hasRestart : !hasPrev && !hasRestart) return 'version and previous disagree';
  if (hasPrev && !isId(cs.previous)) return 'previous';
  if (hasRestart && !isId(cs.restartOf)) return 'restartOf';
  const admins = cs.admins;
  if (!Array.isArray(admins) || admins.length < 1 || admins.length > 20) return 'admins';
  if (!admins.every((a) => isObj(a) && exactly(a, ['personId', 'key']) && isPerson(a.personId) && isDid(a.key)))
    return 'an admin';
  const keys = admins.map((a) => (a as Obj).key as string);
  if (!sortedUnique(keys)) return 'admins not sorted by key';
  const persons = new Set(admins.map((a) => (a as Obj).personId as string));
  if (!isInt(cs.threshold, 1, persons.size)) return 'threshold';
  if ('recovery' in cs && (!isDid(cs.recovery) || keys.includes(cs.recovery))) return 'recovery';
  if ('outwardKey' in cs && (!isDid(cs.outwardKey) || keys.includes(cs.outwardKey) || cs.outwardKey === cs.recovery))
    return 'outwardKey';
  if (!isBool(cs.soleOperator) || (cs.soleOperator && persons.size !== 1)) return 'soleOperator';
  if (cs.unlock !== 'standard' && cs.unlock !== 'strict') return 'unlock';
  if (!isInt(cs.idleMinutes, 1, 480)) return 'idleMinutes';
  if (!isInt(cs.gapLimitSeconds, 60, 604800)) return 'gapLimitSeconds';
  if (!isInt(cs.approvalLimitDays, 1, 365)) return 'approvalLimitDays';
  if (!isBool(cs.reviewBeforeApproval)) return 'reviewBeforeApproval';
  return undefined;
};

const enrolmentForm = (cs: Obj): string | undefined => {
  if (!exactly(cs, ['format', 'charter', 'personId', 'staffKey', 'roles', 'validFrom', 'nameCommit', 'identityCheck']))
    return 'members';
  if (!isId(cs.charter) || !isPerson(cs.personId) || !isDid(cs.staffKey) || !isId(cs.nameCommit)) return 'an id or key';
  const roles = cs.roles;
  if (!Array.isArray(roles) || roles.length < 1 || roles.length > ROLES.length) return 'roles';
  if (
    !roles.every((r) => typeof r === 'string' && (ROLES as readonly string[]).includes(r)) ||
    !sortedUnique(roles as string[])
  )
    return 'roles';
  if (!isTime(cs.validFrom)) return 'validFrom';
  if (!isLine(cs.identityCheck)) return 'identityCheck';
  return undefined;
};

const keyChangeForm = (cs: Obj): string | undefined => {
  const req = ['format', 'charter', 'personId', 'staffKey', 'change', 'reason', 'signedAt', 'timeZone'];
  if (cs.change !== 'suspend' && cs.change !== 'reinstate') return 'change';
  if (
    cs.change === 'reinstate' ? !exactly(cs, [...req, 'lifts']) : !exactly(cs, req, ['validUntil', 'compromisedFrom'])
  )
    return 'members';
  if (cs.change === 'reinstate' && !isId(cs.lifts)) return 'lifts';
  if (!isId(cs.charter) || !isPerson(cs.personId) || !isDid(cs.staffKey)) return 'an id or key';
  if ('validUntil' in cs && !isTime(cs.validUntil)) return 'validUntil';
  if ('compromisedFrom' in cs && !isTime(cs.compromisedFrom)) return 'compromisedFrom';
  if (!isLine(cs.reason, 500)) return 'reason';
  if (!isTime(cs.signedAt) || !isZone(cs.timeZone)) return 'time';
  return undefined;
};

const signoffForm = (cs: Obj): string | undefined => {
  const req = ['format', 'charter', 'personId', 'subject', 'meaning', 'signedAt', 'timeZone', 'seq'];
  if (!exactly(cs, req, ['reason', 'head', 'prev'])) return 'members';
  if (!isId(cs.charter) || !isPerson(cs.personId) || !isId(cs.subject)) return 'an id';
  if (typeof cs.meaning !== 'string' || !Object.hasOwn(MEANINGS, cs.meaning)) return 'meaning';
  if ('reason' in cs ? !isLine(cs.reason, 500) : NEEDS_REASON.has(cs.meaning)) return 'reason';
  if (cs.meaning === 'history-reviewed') {
    const head = cs.head;
    if (!Array.isArray(head) || head.length < 1 || head.length > 64 || !head.every(isId) || !sortedUnique(head))
      return 'head';
  } else if ('head' in cs) return 'head';
  if (!isTime(cs.signedAt) || !isZone(cs.timeZone)) return 'time';
  if (!isInt(cs.seq, 1, MAX_SEQ)) return 'seq';
  if (cs.seq === 1 ? 'prev' in cs : !isId(cs.prev)) return 'prev';
  return undefined;
};

const checkpointForm = (cs: Obj): string | undefined => {
  if (!exactly(cs, ['format', 'charter', 'keys', 'previous', 'signedAt', 'timeZone'])) return 'members';
  if (!isId(cs.charter)) return 'charter';
  const keys = cs.keys;
  if (!Array.isArray(keys) || keys.length > 1000) return 'keys';
  if (
    !keys.every(
      (k) => isObj(k) && exactly(k, ['key', 'seq', 'last']) && isDid(k.key) && isInt(k.seq, 1, MAX_SEQ) && isId(k.last),
    )
  )
    return 'keys';
  if (!sortedUnique(keys.map((k) => (k as Obj).key as string))) return 'keys not sorted';
  const previous = cs.previous;
  if (!Array.isArray(previous) || previous.length > 64 || !previous.every(isId) || !sortedUnique(previous))
    return 'previous';
  if (!isTime(cs.signedAt) || !isZone(cs.timeZone)) return 'time';
  return undefined;
};

const PROOF_MEMBERS = ['type', 'cryptosuite', 'verificationMethod', 'proofPurpose', '@context', 'proofValue'];

export type FormCheck = { readonly ok: true; readonly kind: Kind } | { readonly ok: false; readonly why: string };

/** SPEC 11.13.2: is this one of the five objects, in exactly its form? Proofs are not verified here. */
export const checkSignoffObject = (o: unknown): FormCheck => {
  const no = (why: string): FormCheck => ({ ok: false, why });
  if (!isObj(o) || !exactly(o, ['@context', 'type', 'issuer', 'credentialSubject', 'proof'])) return no('members');
  if (Array.isArray(o.proof) && o.proof.length > 64) return no('more than 64 proofs');
  if (!allNfc(o)) return no('text not in NFC, or nested too deep');
  if (!sameJson(o['@context'], [VC_CONTEXT])) return no('@context');
  const type = o.type;
  if (
    !Array.isArray(type) ||
    type.length !== 2 ||
    type[0] !== 'VerifiableCredential' ||
    typeof type[1] !== 'string' ||
    !Object.hasOwn(KINDS, type[1])
  )
    return no('type');
  const { kind, format } = KINDS[type[1]];
  const issuer = /^urn:veilcore:org:([0-9a-f]{32})$/.exec(typeof o.issuer === 'string' ? o.issuer : '');
  if (!issuer) return no('issuer');
  const cs = o.credentialSubject;
  if (!isObj(cs) || cs.format !== format) return no('format');
  const proof = o.proof;
  if (!Array.isArray(proof) || proof.length < 1 || (kind === 'signoff' && proof.length !== 1)) return no('proof');
  for (const p of proof) {
    if (!isObj(p) || !exactly(p, PROOF_MEMBERS)) return no('a proof’s members');
    if (p.type !== 'DataIntegrityProof' || p.cryptosuite !== 'eddsa-jcs-2022' || p.proofPurpose !== 'assertionMethod')
      return no('a proof');
    if (!sameJson(p['@context'], o['@context'])) return no('a proof’s @context');
    const vm = typeof p.verificationMethod === 'string' ? p.verificationMethod.split('#') : [];
    if (vm.length !== 2 || !isDid(vm[0]) || vm[1] !== vm[0].slice('did:key:'.length))
      return no('a verification method');
    if (typeof p.proofValue !== 'string' || !/^z[1-9A-HJ-NP-Za-km-z]+$/.test(p.proofValue)) return no('a proof value');
  }
  if (!sortedUnique(proof.map((p) => (p as Obj).verificationMethod as string)))
    return no('proofs not sorted, or one twice');
  const why =
    kind === 'charter'
      ? charterForm(cs, issuer[1])
      : kind === 'enrolment'
        ? enrolmentForm(cs)
        : kind === 'keyChange'
          ? keyChangeForm(cs)
          : kind === 'signoff'
            ? signoffForm(cs)
            : checkpointForm(cs);
  return why === undefined ? { ok: true, kind } : no(why);
};

/** SPEC 11.13.2: an object's id, SHA-256 of its RFC 8785 bytes, proofs included. */
export const signoffObjectId = (o: unknown): string => hex(sha256(utf8(jcs(o))));

/**
 * The keys whose proofs all verify (eddsa-jcs-2022, a proof set, each proof over the document
 * without any proof; RFC 8032 strict), as did:keys; undefined if any proof fails.
 */
export const proofSigners = (o: Obj): string[] | undefined => {
  try {
    const { proof, ...doc } = o;
    const docHash = sha256(utf8(jcs(doc)));
    const signers: string[] = [];
    for (const p of proof as Obj[]) {
      const { proofValue, ...options } = p;
      const sig = base58.decode((proofValue as string).slice(1));
      if (sig.length !== 64) return undefined;
      const did = (p.verificationMethod as string).split('#')[0];
      const pub = publicOfDidKey(did);
      if (!pub) return undefined;
      const data = new Uint8Array([...sha256(utf8(jcs(options))), ...docHash]);
      if (!ed25519.verify(sig, data, fromHex(pub), { zip215: false })) return undefined;
      signers.push(did);
    }
    return signers;
  } catch {
    return undefined;
  }
};

// ---- name commitments --------------------------------------------------------------------------

/**
 * SPEC 11.13.1: nameCommit = SHA-256("veilcore:staff-name:v1" || 0x00 || salt || JCS([fullName, staffId])).
 * Undefined (refused) for a salt that is not 32 bytes, or text that is not one line in NFC.
 */
export const nameCommit = (saltHex: string, fullName: string, staffId: string): string | undefined => {
  if (!isId(saltHex)) return undefined;
  for (const t of [fullName, staffId]) if (!isLine(t) || t.normalize('NFC') !== t) return undefined;
  return hex(
    sha256(
      new Uint8Array([...utf8('veilcore:staff-name:v1'), 0, ...fromHex(saltHex), ...utf8(jcs([fullName, staffId]))]),
    ),
  );
};

/** Does this disclosure ([salt, fullName, staffId]) open this enrolment's nameCommit? */
export const disclosureOpens = (disclosure: unknown, commit: string): disclosure is [string, string, string] => {
  if (!Array.isArray(disclosure) || disclosure.length !== 3 || !disclosure.every((x) => typeof x === 'string'))
    return false;
  try {
    return nameCommit(disclosure[0], disclosure[1], disclosure[2]) === commit;
  } catch {
    return false;
  }
};

// ---- reading a history (SPEC 11.13.3 to 11.13.9) ----------------------------------------------

/**
 * One sealing's dates: the RFC 3161 token's time (and whether the verifier pins its timestamp
 * authority, having checked the token's chain), and the batch's time.
 */
export type Dated = { readonly rfc3161?: string; readonly pinned?: boolean; readonly batch?: string };
export type HistoryInput = {
  /** The organisation read (11.13.9). Objects of any other are set aside, never mixed in. */
  readonly org: string;
  readonly objects: readonly unknown[];
  /** Each object's datings by id: one, or several when the same object was sealed more than once. */
  readonly dates: Readonly<Record<string, Dated | readonly Dated[]>>;
  /** By proof code: a record's own dated time, and when a correction superseded it. */
  readonly records?: Readonly<Record<string, { readonly dated?: string; readonly superseded?: string }>>;
  /** Checkpoint heads an auditor kept from an earlier audit. */
  readonly keptHeads?: readonly string[];
};
export type Validity = { readonly id: string; readonly valid: boolean; readonly findings: readonly string[] };
export type SignoffReport = { readonly id: string; readonly counts: boolean; readonly findings: readonly string[] };
export type KeyReport = {
  readonly key: string;
  /** Missing counter numbers, as [from, to] ranges. */
  readonly missing: [number, number][];
  readonly forks: number[];
  readonly breaks: number[];
};
export type HistoryReport = {
  readonly charters: Validity[];
  readonly enrolments: Validity[];
  readonly keyChanges: Validity[];
  readonly signoffs: SignoffReport[];
  readonly keys: KeyReport[];
  readonly checkpoints: {
    readonly list: Validity[];
    readonly heads: string[];
    readonly holes: string[];
    readonly mismatches: { checkpoint: string; key: string }[];
  };
  readonly continues: { head: string; continues: boolean; why?: string }[];
  /** Objects not read, and why: refused for their form, or another organisation's. */
  readonly setAside: { id: string; why: 'form' | 'other-organisation' }[];
};

/** The findings on a sign-off that mean it does not count (SPEC 11.13.9). */
export const REFUSING = new Set([
  'bad-signature',
  'undated',
  'unknown-charter',
  'not-enrolled',
  'before-enrolment',
  'before-valid-from',
  'role-not-held',
  'after-suspension',
  'marked-suspect',
  'device-after-dated',
  'bad-withdrawal',
  'withdrawn',
  'self-approval',
]);

type Item = {
  id: string;
  kind: Kind;
  org: string;
  cs: Obj;
  signers: string[] | undefined;
  /** The dated time (SPEC 11.13.7): the earliest of a pinned token's time, else the batch's. */
  t: number | undefined;
  batchOnly: boolean;
  tokenSetAside: boolean;
};

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const str = (v: unknown) => v as string;

/** SPEC 11.13.7: the dated time of one object, from all its sealings. */
export const datedTime = (
  d: Dated | readonly Dated[] | undefined,
): { t?: number; batchOnly: boolean; tokenSetAside: boolean } => {
  const all: readonly Dated[] = d === undefined ? [] : Array.isArray(d) ? d : [d as Dated];
  let best: { t: number; batch: boolean } | undefined;
  let tokenSetAside = false;
  for (const e of all) {
    const token = timeSeconds(e.rfc3161);
    if (token !== undefined && e.pinned !== true) tokenSetAside = true;
    const t = token !== undefined && e.pinned === true ? token : timeSeconds(e.batch);
    const batch = !(token !== undefined && e.pinned === true);
    if (t !== undefined && (best === undefined || t < best.t)) best = { t, batch };
  }
  return { t: best?.t, batchOnly: best?.batch ?? false, tokenSetAside };
};

/** SPEC 11.13.2: the org a version-1 charter fixes, from its credentialSubject without org. */
export const genesisOrg = (cs: Obj): string => {
  const { org: _org, ...rest } = cs;
  void _org;
  return hex(sha256(new Uint8Array([...utf8('veilcore:org:v1'), 0, ...utf8(jcs(rest))]))).slice(0, 32);
};

export type ReadOptions = {
  /**
   * How proofs are checked: by default proofSigners (Ed25519, strict). A caller that has already
   * checked them (or a test of how the rules scale) can pass its own.
   */
  readonly verify?: (o: Obj) => string[] | undefined;
};

/** Push to a list in a map, making the list if needed. */
const into = <K, V>(m: Map<K, V[]>, k: K, v: V) => {
  const list = m.get(k);
  if (list) list.push(v);
  else m.set(k, [v]);
};

export const readHistory = (input: HistoryInput, options: ReadOptions = {}): HistoryReport => {
  const verify = options.verify ?? proofSigners;
  const items: Item[] = [];
  const setAside: { id: string; why: 'form' | 'other-organisation' }[] = [];
  const seenIds = new Set<string>();
  for (const o of input.objects) {
    let form: FormCheck;
    try {
      form = checkSignoffObject(o);
    } catch {
      form = { ok: false, why: 'unreadable' };
    }
    let id: string;
    try {
      id = signoffObjectId(o);
    } catch {
      id = '';
    }
    // The same object given twice is one object (11.13.9).
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    if (!form.ok) {
      setAside.push({ id, why: 'form' });
      continue;
    }
    const obj = o as Obj;
    const org = str(obj.issuer).slice('urn:veilcore:org:'.length);
    if (org !== input.org) {
      setAside.push({ id, why: 'other-organisation' });
      continue;
    }
    const dated = datedTime(input.dates[id]);
    items.push({
      id,
      kind: form.kind,
      org,
      cs: obj.credentialSubject as Obj,
      signers: verify(obj),
      t: dated.t,
      batchOnly: dated.batchOnly,
      tokenSetAside: dated.tokenSetAside,
    });
  }
  const of = (k: Kind) => items.filter((i) => i.kind === k);
  const adminKeyMaps = new Map<string, Map<string, string>>();
  const adminKeys = (c: Item) => {
    let m = adminKeyMaps.get(c.id);
    if (!m) {
      m = new Map((c.cs.admins as Obj[]).map((a) => [str(a.key), str(a.personId)]));
      adminKeyMaps.set(c.id, m);
    }
    return m;
  };
  const adminPersons = (c: Item) => new Set(adminKeys(c).values());
  const byTime = (a: Item, b: Item) =>
    (a.t ?? -Infinity) - (b.t ?? -Infinity) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

  // ---- suspensions, filled in as the timeline and then the staff key changes are read ----
  // `from` is E: for a suspension by fewer than the threshold, its own dated time; `marks` is the
  // earlier start such a suspension gives, which marks and takes nothing back (11.13.5).
  type Suspension = { id: string; key: string; dated: number; from: number; marks?: number };
  const suspensionsOf = new Map<string, Suspension[]>();
  const suspensionById = new Map<string, Suspension>();
  const liftedBy = new Map<string, number[]>(); // suspension id -> dated times of the valid reinstatements lifting it
  /** SPEC 11.13.5: is this key suspended at t? Ties go against the signer. */
  const suspendedAt = (key: string, t: number): string[] => {
    const out = new Set<string>();
    for (const s of suspensionsOf.get(key) ?? []) {
      if (s.from > t) continue;
      if ((liftedBy.get(s.id) ?? []).some((d) => d > s.dated && d < t)) continue;
      out.add(t >= s.dated ? 'after-suspension' : 'marked-suspect');
    }
    return [...out];
  };
  /** In the window a suspension by fewer than the threshold marks (from its backdated start to its date)? */
  const markedBelow = (key: string, t: number) =>
    (suspensionsOf.get(key) ?? []).some((s) => s.marks !== undefined && s.marks <= t && t < s.dated);
  const isSuspended = (key: string, t: number) => suspendedAt(key, t).length > 0;

  // ---- charters (11.13.3) and admin key changes, in time order; within a second, key changes first ----
  const charters = new Map(of('charter').map((c) => [c.id, c]));
  const accepted: Item[] = [];
  const charterWhy = new Map<string, string | null>();
  const charterDropped = new Set<string>();
  /** The charter in force at t among those accepted so far; strictly before t when `strict`. */
  const inForceAmong = (t: number, strict: boolean): Item | undefined => {
    let best: Item | undefined;
    for (const c of accepted) {
      if (c.t === undefined || (strict ? c.t >= t : c.t > t)) continue;
      if (
        !best ||
        (c.cs.version as number) > (best.cs.version as number) ||
        (c.cs.version === best.cs.version && (c.t < best.t! || (c.t === best.t && c.id < best.id)))
      )
        best = c;
    }
    return best;
  };
  /** Staff keys given to other people by valid enrolments dated before t: as admin keys they don't count (11.13.4). */
  const staffOwners = new Map<string, { person: string; t: number }>();
  const otherPersonsStaffKey = (key: string, adminPerson: string, t: number) => {
    const o = staffOwners.get(key);
    return o !== undefined && o.person !== adminPerson && o.t < t;
  };
  const evalCharter = (c: Item): string | null => {
    if (!c.signers) return 'bad-signature';
    const signers = c.signers;
    const own = adminKeys(c);
    const counted = (keys: Map<string, string>) =>
      new Set(
        signers
          .filter(
            (s) =>
              keys.has(s) &&
              !(c.t !== undefined && (isSuspended(s, c.t) || otherPersonsStaffKey(s, keys.get(s)!, c.t))),
          )
          .map((s) => keys.get(s)!),
      ).size;
    if (signers.some((s) => own.has(s) && c.t !== undefined && isSuspended(s, c.t))) charterDropped.add(c.id);
    if (c.cs.version === 1 && !('previous' in c.cs) && !('restartOf' in c.cs)) {
      if (genesisOrg(c.cs) !== c.org) return 'org-not-genesis';
      if (signers.some((s) => !own.has(s))) return 'unknown-signer';
      return counted(own) < (c.cs.threshold as number) ? 'too-few-admins' : null;
    }
    if (c.t === undefined) return 'undated';
    const restart = 'restartOf' in c.cs;
    const named = charters.get(str(restart ? c.cs.restartOf : c.cs.previous));
    if (!named || (charterWhy.has(named.id) && charterWhy.get(named.id) !== null)) return 'unknown-previous';
    if (inForceAmong(c.t, true)?.id !== named.id) return 'charter-not-in-force';
    if (c.cs.version !== (named.cs.version as number) + 1) return 'wrong-version';
    const allowed = new Set(own.keys());
    if (restart) {
      for (const k of [named.cs.recovery, named.cs.outwardKey]) if (typeof k === 'string') allowed.add(k);
    } else {
      for (const k of adminKeys(named).keys()) allowed.add(k);
      if (typeof named.cs.recovery === 'string') allowed.add(named.cs.recovery);
    }
    if (signers.some((s) => !allowed.has(s))) return 'unknown-signer';
    if (counted(own) < (c.cs.threshold as number)) return 'too-few-admins';
    if (!restart) {
      const recovered = typeof named.cs.recovery === 'string' && signers.includes(named.cs.recovery) ? 1 : 0;
      if (counted(adminKeys(named)) + recovered < (named.cs.threshold as number)) return 'too-few-admins';
    } else if (![named.cs.recovery, named.cs.outwardKey].some((k) => typeof k === 'string' && signers.includes(k))) {
      return 'restart-unsigned';
    }
    return null;
  };
  const changeWhy = new Map<string, string | null>();
  const reinstates: { k: Item; c: Item }[] = [];
  const changeFindings = new Map<string, string[]>();
  /** A key change names the charter in force strictly before its second (11.13.3). */
  const keyChangeCharter = (k: Item): { charter?: Item; why?: string } => {
    if (!k.signers) return { why: 'bad-signature' };
    if (k.t === undefined) return { why: 'undated' };
    const named = charters.get(str(k.cs.charter));
    if (!named || (charterWhy.has(named.id) && charterWhy.get(named.id) !== null)) return { why: 'unknown-charter' };
    if (inForceAmong(k.t, true)?.id !== named.id) return { why: 'charter-not-in-force' };
    return { charter: named };
  };
  const recordSuspend = (k: Item, confirmed: boolean) => {
    let start = k.t!;
    for (const x of [k.cs.validUntil, k.cs.compromisedFrom]) {
      const v = timeSeconds(x);
      if (v !== undefined && v < start) start = v;
    }
    const s: Suspension = confirmed
      ? { id: k.id, key: str(k.cs.staffKey), dated: k.t!, from: start }
      : { id: k.id, key: str(k.cs.staffKey), dated: k.t!, from: k.t!, ...(start < k.t! ? { marks: start } : {}) };
    into(suspensionsOf, s.key, s);
    suspensionById.set(s.id, s);
    return [...(confirmed ? [] : ['below-threshold']), ...(start < k.t! ? ['retroactive'] : [])];
  };
  const countingAdmins = (c: Item, signers: readonly string[], person: string, t: number): number => {
    const keys = adminKeys(c);
    const persons = adminPersons(c);
    const soleAdmin = persons.size === 1 && persons.has(person);
    return new Set(
      signers
        .filter((s) => keys.has(s) && !isSuspended(s, t) && !otherPersonsStaffKey(s, keys.get(s)!, t))
        .map((s) => keys.get(s)!)
        .filter((p) => soleAdmin || p !== person),
    ).size;
  };
  /** A reinstatement: admins only, k of them not counting suspended keys, lifting an earlier suspension of that key. */
  const evalReinstate = (k: Item, c: Item): string | null => {
    const keys = adminKeys(c);
    const lifted = suspensionById.get(str(k.cs.lifts));
    return k.signers!.some((s) => !keys.has(s))
      ? 'unknown-signer'
      : countingAdmins(c, k.signers!, str(k.cs.personId), k.t!) < (c.cs.threshold as number)
        ? 'too-few-admins'
        : !lifted || lifted.key !== k.cs.staffKey || lifted.dated >= k.t!
          ? 'unknown-suspension'
          : null;
  };
  const enrolmentsByKey = new Map<string, Item[]>();
  // For telling who made a record: enrolments the key itself signed, whose proofs verify (11.13.9).
  for (const e of of('enrolment'))
    if (e.signers?.includes(str(e.cs.staffKey))) into(enrolmentsByKey, str(e.cs.staffKey), e);
  /** The charter an enrolment or checkpoint made at t must name: the one in force then. */
  const charterFor = (x: Item, inF: (t: number) => Item | undefined): { charter?: Item; why?: string } => {
    if (!x.signers) return { why: 'bad-signature' };
    if (x.t === undefined) return { why: 'undated' };
    const named = charters.get(str(x.cs.charter));
    if (!named || charterWhy.get(named.id) !== null) return { why: 'unknown-charter' };
    if (inF(x.t)?.id !== named.id) return { why: 'charter-not-in-force' };
    return { charter: named };
  };

  const enrolWhyWith = (e: Item, inF: (t: number) => Item | undefined): { why: string | null; dropped: boolean } => {
    const { charter: c, why } = charterFor(e, inF);
    if (!c) return { why: why!, dropped: false };
    const keys = adminKeys(c);
    const signers = e.signers!;
    const staffKey = str(e.cs.staffKey);
    const person = str(e.cs.personId);
    if (staffKey === c.cs.recovery) return { why: 'recovery-key', dropped: false };
    if (signers.some((s) => s !== staffKey && !keys.has(s))) return { why: 'unknown-signer', dropped: false };
    if (!signers.includes(staffKey)) return { why: 'staff-key-did-not-sign', dropped: false };
    const dropped = signers.some((s) => keys.has(s) && isSuspended(s, e.t!));
    if (countingAdmins(c, signers, person, e.t!) < (c.cs.threshold as number))
      return { why: 'too-few-admins', dropped };
    if (keys.has(staffKey) && keys.get(staffKey) !== person) return { why: 'key-other-person', dropped };
    return { why: null, dropped };
  };
  // Key changes, charters and enrolments are read together in time order (11.13.9); within a
  // second, key changes, then charters, then enrolments, then by id. Undated first charters are
  // valid but never in force. An enrolment's standing here uses the suspensions known so far;
  // the final pass below adds suspensions dated later with an earlier E.
  const provisional = new Map<string, Item[]>(); // valid so far, by staff key
  const provisionalOwner = new Map<string, string>();
  const provisionalOf = (key: string, person: string, t: number) =>
    (provisional.get(key) ?? []).filter((e) => e.cs.personId === person && e.t! <= t);
  const kindRank = (x: Item) =>
    x.kind === 'keyChange' ? (x.cs.change === 'suspend' ? 0 : 1) : x.kind === 'charter' ? 2 : 3;
  const timeline = [...of('charter'), ...of('keyChange'), ...of('enrolment')].sort(
    (a, b) =>
      (a.t ?? -Infinity) - (b.t ?? -Infinity) || kindRank(a) - kindRank(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  for (const x of timeline) {
    if (x.kind === 'enrolment') {
      let { why } = enrolWhyWith(x, (t) => inForceAmong(t, false));
      const key = str(x.cs.staffKey);
      if (why === null) {
        const first = provisionalOwner.get(key);
        if (first === undefined) provisionalOwner.set(key, str(x.cs.personId));
        else if (first !== x.cs.personId) why = 'key-other-person';
      }
      if (why === null) {
        into(provisional, key, x);
        if (!staffOwners.has(key)) staffOwners.set(key, { person: str(x.cs.personId), t: x.t! });
      }
      continue;
    }
    if (x.kind === 'charter') {
      const why = evalCharter(x);
      charterWhy.set(x.id, why);
      if (why === null) accepted.push(x);
      continue;
    }
    const { charter: c, why } = keyChangeCharter(x);
    if (!c || why) {
      changeWhy.set(x.id, why ?? 'unknown-charter');
      changeFindings.set(x.id, []);
      continue;
    }
    const person = str(x.cs.personId);
    const target = str(x.cs.staffKey);
    const isAdminKey = adminKeys(c).get(target) === person;
    if (!isAdminKey && provisionalOf(target, person, x.t!).length === 0) {
      changeWhy.set(x.id, 'not-enrolled');
      changeFindings.set(x.id, []);
      continue;
    }
    if (x.cs.change === 'suspend') {
      // Admins, the recovery key, or the person themself from any key of theirs (11.13.5).
      const keys = adminKeys(c);
      const own = (s: string) => keys.get(s) === person || provisionalOf(s, person, x.t!).length > 0;
      const bad = x.signers!.some((s) => !keys.has(s) && s !== c.cs.recovery && !own(s));
      if (bad) {
        changeWhy.set(x.id, 'not-allowed');
        changeFindings.set(x.id, []);
        continue;
      }
      const adminPeople = new Set(
        x.signers!.filter((s) => keys.has(s) && !isSuspended(s, x.t!)).map((s) => keys.get(s)!),
      ).size;
      const confirmed =
        adminPeople >= (c.cs.threshold as number) || x.signers!.includes(str(c.cs.recovery)) || x.signers!.every(own);
      if (!confirmed && isAdminKey) {
        // One admin cannot leave fewer than the threshold admin people with an unsuspended key.
        const standing = new Set([...keys].filter(([k]) => k !== target && !isSuspended(k, x.t!)).map(([, p]) => p))
          .size;
        if (standing < (c.cs.threshold as number)) {
          changeWhy.set(x.id, 'would-freeze');
          changeFindings.set(x.id, []);
          continue;
        }
      }
      changeWhy.set(x.id, null);
      changeFindings.set(x.id, recordSuspend(x, confirmed));
    } else {
      const bad = evalReinstate(x, c);
      changeWhy.set(x.id, bad);
      const dropped = !bad && !isAdminKey && x.signers!.some((s) => isSuspended(s, x.t!));
      changeFindings.set(x.id, dropped ? ['admin-key-suspended'] : []);
      if (!bad) {
        into(liftedBy, str(x.cs.lifts), x.t!);
        reinstates.push({ k: x, c });
      }
    }
  }
  // Reinstatements again, with every suspension known, to a fixed point (11.13.5): one that falls
  // lets the suspension it lifted apply again, which can make another fall. They only fall, so
  // this ends within as many rounds as there are reinstatements.
  for (let changed = true; changed; ) {
    changed = false;
    for (const { k, c } of reinstates) {
      if (changeWhy.get(k.id) !== null) continue;
      if (countingAdmins(c, k.signers!, str(k.cs.personId), k.t!) >= (c.cs.threshold as number)) continue;
      changeWhy.set(k.id, 'too-few-admins');
      changeFindings.set(k.id, []);
      const list = liftedBy.get(str(k.cs.lifts))!;
      list.splice(list.indexOf(k.t!), 1);
      changed = true;
    }
  }
  for (const { k, c } of reinstates)
    if (changeWhy.get(k.id) === null && k.signers!.some((s) => adminKeys(c).has(s) && markedBelow(s, k.t!)))
      changeFindings.set(k.id, [...(changeFindings.get(k.id) ?? []), 'marked-suspect-below-threshold'].sort());
  // The charter in force at t, now that every charter is read: a step function over time.
  const steps: { t: number; c: Item }[] = [];
  {
    let best: Item | undefined;
    for (const c of [...accepted].filter((x) => x.t !== undefined).sort(byTime)) {
      if (
        !best ||
        (c.cs.version as number) > (best.cs.version as number) ||
        (c.cs.version === best.cs.version && (c.t! < best.t! || (c.t === best.t && c.id < best.id)))
      )
        best = c;
      if (steps.length && steps[steps.length - 1].t === c.t) steps[steps.length - 1].c = best;
      else steps.push({ t: c.t!, c: best });
    }
  }
  const inForce = (t: number): Item | undefined => {
    let lo = 0;
    let hi = steps.length - 1;
    let found: Item | undefined;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (steps[mid].t <= t) {
        found = steps[mid].c;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    return found;
  };
  // Restart and one-admin histories, each charter once (11.13.3).
  const lineage = new Map<string, { restart: boolean; oneAdmin: boolean }>();
  const oneAdmin = (c: Item) => adminPersons(c).size === 1 || c.cs.threshold === 1;
  for (const c of [...accepted].sort(byTime)) {
    const pred = lineage.get(str(c.cs.previous ?? c.cs.restartOf));
    lineage.set(c.id, {
      restart: 'restartOf' in c.cs || (pred?.restart ?? false),
      oneAdmin: oneAdmin(c) || (pred?.oneAdmin ?? false),
    });
  }
  // ---- enrolments (11.13.4), in time order ----
  const enrolWhy = new Map<string, string | null>();
  const enrolDropped = new Set<string>();
  const enrolMarked = new Set<string>();
  const owner = new Map<string, string>();
  for (const e of of('enrolment').sort(byTime)) {
    const r = enrolWhyWith(e, inForce);
    let why = r.why;
    const dropped = r.dropped;
    const key = str(e.cs.staffKey);
    if (why === null) {
      const first = owner.get(key);
      if (first === undefined) owner.set(key, str(e.cs.personId));
      else if (first !== e.cs.personId) why = 'key-other-person';
    }
    enrolWhy.set(e.id, why);
    if (dropped) enrolDropped.add(e.id);
    const keys = charters.get(str(e.cs.charter))
      ? adminKeys(charters.get(str(e.cs.charter))!)
      : new Map<string, string>();
    if (why === null && e.signers!.some((s) => keys.has(s) && markedBelow(s, e.t!))) enrolMarked.add(e.id);
  }
  const validEnrolments = of('enrolment').filter((e) => enrolWhy.get(e.id) === null);
  const validByKey = new Map<string, Item[]>();
  for (const e of validEnrolments) into(validByKey, str(e.cs.staffKey), e);
  const enrolmentsOf = (key: string, person: string) =>
    (validByKey.get(key) ?? []).filter((e) => e.cs.personId === person);
  const enrolmentsOut: Validity[] = of('enrolment').map((e) => {
    const why = enrolWhy.get(e.id);
    const flags = [
      ...(enrolDropped.has(e.id) ? ['admin-key-suspended'] : []),
      ...(enrolMarked.has(e.id) ? ['marked-suspect-below-threshold'] : []),
    ];
    return { id: e.id, valid: !why, findings: why ? [why] : flags };
  });

  const keyChangesOut: Validity[] = of('keyChange').map((k) => {
    const why = changeWhy.get(k.id);
    return { id: k.id, valid: !why, findings: why ? [why] : (changeFindings.get(k.id) ?? []) };
  });
  const chartersOut: Validity[] = [...charters.values()].map((c) => {
    const why = charterWhy.get(c.id) ?? null;
    if (why) return { id: c.id, valid: false, findings: [why] };
    const findings: string[] = [];
    const persons = adminPersons(c).size;
    if ('restartOf' in c.cs) findings.push('restarted');
    const pred = c.cs.previous ?? c.cs.restartOf;
    if (pred !== undefined && accepted.some((o) => o !== c && (o.cs.previous ?? o.cs.restartOf) === pred))
      findings.push('fork');
    if (persons === 1) findings.push('single-admin');
    if (persons > 1 && c.cs.threshold === 1) findings.push('threshold-one');
    if (pred !== undefined && lineage.get(str(pred))?.oneAdmin) findings.push('one-admin-history');
    if (charterDropped.has(c.id)) findings.push('admin-key-suspended');
    if ([...adminKeys(c)].some(([key, p]) => staffOwners.has(key) && staffOwners.get(key)!.person !== p))
      findings.push('key-other-person');
    return { id: c.id, valid: true, findings: findings.sort() };
  });
  const activePeople = (t: number): number =>
    new Set(
      validEnrolments.filter((e) => e.t! <= t && !isSuspended(str(e.cs.staffKey), t)).map((e) => str(e.cs.personId)),
    ).size;

  // ---- sign-offs: pass 1, each on its own (11.13.9, first table) ----
  type S = Item & { signer?: string; findings: string[]; charter?: Item };
  const signoffs: S[] = of('signoff').map((s) => ({ ...s, signer: s.signers?.[0], findings: [] }));
  for (const s of signoffs) {
    if (!s.signer) {
      s.findings.push('bad-signature');
      continue;
    }
    if (s.tokenSetAside) s.findings.push('token-not-pinned');
    if (s.t === undefined) {
      s.findings.push('undated');
      continue;
    }
    const t = s.t;
    const named = charters.get(str(s.cs.charter));
    s.charter = named && charterWhy.get(named.id) === null ? inForce(t) : undefined;
    if (!s.charter) {
      s.findings.push('unknown-charter');
      continue;
    }
    const mine = enrolmentsOf(s.signer, str(s.cs.personId));
    if (mine.length === 0) {
      s.findings.push('not-enrolled');
      continue;
    }
    const enrolment = mine.filter((e) => e.t! <= t).sort((a, b) => b.t! - a.t! || (a.id < b.id ? -1 : 1))[0];
    if (!enrolment) {
      s.findings.push('before-enrolment');
      continue;
    }
    if (t < timeSeconds(enrolment.cs.validFrom)!) s.findings.push('before-valid-from');
    const role = MEANINGS[s.cs.meaning as Meaning];
    if (role !== undefined && !(enrolment.cs.roles as string[]).includes(role)) s.findings.push('role-not-held');
    s.findings.push(...suspendedAt(s.signer, t));
    if (markedBelow(s.signer, t)) s.findings.push('marked-suspect-below-threshold');
    const gap = t - timeSeconds(s.cs.signedAt)!;
    if (gap < -300) s.findings.push('device-after-dated');
    if (gap > (s.charter.cs.gapLimitSeconds as number)) s.findings.push('gap');
    if (s.batchOnly) s.findings.push('batch-time');
    const lin = lineage.get(s.charter.id);
    if (lin?.restart) s.findings.push('after-restart');
    if (lin?.oneAdmin) s.findings.push('one-admin-history');
  }
  const passed = (s: S) => !s.findings.some((f) => REFUSING.has(f));
  const firstPass = new Set(signoffs.filter(passed).map((s) => s.id));
  const byIdMap = new Map(signoffs.map((s) => [s.id, s]));

  // ---- pass 2: withdrawals ----
  for (const w of signoffs) {
    if (w.cs.meaning !== 'withdrawn' || !firstPass.has(w.id)) continue;
    const target = byIdMap.get(str(w.cs.subject));
    if (
      !target ||
      !firstPass.has(target.id) ||
      target.cs.personId !== w.cs.personId ||
      target.cs.meaning === 'withdrawn'
    )
      w.findings.push('bad-withdrawal');
  }
  for (const w of signoffs) {
    if (w.cs.meaning === 'withdrawn' && firstPass.has(w.id) && !w.findings.includes('bad-withdrawal'))
      byIdMap.get(str(w.cs.subject))!.findings.push('withdrawn');
  }
  const counted = (s: S) => firstPass.has(s.id) && !s.findings.includes('withdrawn');

  // ---- pass 3: against each other, through an index by subject ----
  const bySubject = new Map<string, S[]>();
  for (const s of signoffs) into(bySubject, str(s.cs.subject), s);
  /**
   * What pass 3 needs about one record, worked out once (11.13.9). Its makers: for each made or
   * corrected whose proof verifies, the person of its key's valid enrolment and, failing safe,
   * every person any enrolment of that key names. Then the earliest times that matter, by loops
   * (a record can carry very many sign-offs).
   */
  type RecordFacts = {
    makers: Set<string>;
    firstMakerMade: number; // earliest dated made by a maker's key
    firstCountedMade: number; // earliest made with none of the findings that refuse
    firstOuterReview: number; // earliest counted review by someone who is not a maker
    firstVoid: number; // earliest counted voiding
  };
  const facts = new Map<string, RecordFacts>();
  const factsOf = (subject: string): RecordFacts => {
    const known = facts.get(subject);
    if (known) return known;
    const same = bySubject.get(subject) ?? [];
    const makers = new Set<string>();
    let firstMakerMade = Infinity;
    let firstCountedMade = Infinity;
    for (const x of same) {
      if ((x.cs.meaning !== 'made' && x.cs.meaning !== 'corrected') || x.signer === undefined) continue;
      const named = enrolmentsByKey.get(x.signer) ?? [];
      if (named.length === 0) continue;
      for (const e of named) makers.add(str(e.cs.personId));
      if (x.cs.meaning === 'made' && x.t !== undefined && x.t < firstMakerMade) firstMakerMade = x.t;
    }
    let firstOuterReview = Infinity;
    let firstVoid = Infinity;
    for (const x of same) {
      if (x.cs.meaning === 'made' && firstPass.has(x.id) && x.t! < firstCountedMade) firstCountedMade = x.t!;
      if (x.cs.meaning === 'reviewed' && counted(x) && !makers.has(str(x.cs.personId)) && x.t! < firstOuterReview)
        firstOuterReview = x.t!;
      if (x.cs.meaning === 'voided' && counted(x) && x.t! < firstVoid) firstVoid = x.t!;
    }
    const f = { makers, firstMakerMade, firstCountedMade, firstOuterReview, firstVoid };
    facts.set(subject, f);
    return f;
  };
  for (const s of signoffs) {
    if (!firstPass.has(s.id) || !s.charter) continue;
    const t = s.t!;
    const subject = str(s.cs.subject);
    const meaning = s.cs.meaning;
    if (meaning === 'approved') {
      const f = factsOf(subject);
      const approver = str(s.cs.personId);
      if (f.makers.has(approver)) {
        // The exception is the sole operator's own: the charter's one admin person (11.13.9).
        const soleOperator =
          s.charter.cs.soleOperator === true && adminPersons(s.charter).has(approver) && activePeople(t) === 1;
        s.findings.push(soleOperator ? 'sole-operator' : 'self-approval');
      }
      if (f.makers.size === 0) s.findings.push('maker-unknown');
      const recordDated = timeSeconds(input.records?.[subject]?.dated);
      if ((recordDated !== undefined && t < recordDated) || (Number.isFinite(f.firstMakerMade) && t < f.firstMakerMade))
        s.findings.push('approved-before-made');
      if (s.charter.cs.reviewBeforeApproval === true && !(f.firstOuterReview < t))
        s.findings.push('approved-before-review');
      const recordTime = recordDated ?? f.firstCountedMade;
      if (Number.isFinite(recordTime) && t - recordTime > (s.charter.cs.approvalLimitDays as number) * 86400)
        s.findings.push('late-approval');
    }
    if (meaning === 'reviewed' || meaning === 'approved' || meaning === 'acknowledged') {
      const superseded = timeSeconds(input.records?.[subject]?.superseded);
      if ((superseded !== undefined && superseded <= t) || factsOf(subject).firstVoid <= t)
        s.findings.push('on-superseded');
    }
  }
  const signoffsOut: SignoffReport[] = [...signoffs]
    .sort((a, b) => (a.t ?? Infinity) - (b.t ?? Infinity) || (a.id < b.id ? -1 : 1))
    .map((s) => {
      const findings = [...new Set(s.findings)].sort();
      return { id: s.id, counts: !findings.some((f) => REFUSING.has(f)), findings };
    });

  // ---- checkpoints (11.13.8) ----
  const cpWhy = new Map<string, string | null>();
  for (const cp of of('checkpoint')) {
    const { charter: c, why } = charterFor(cp, inForce);
    cpWhy.set(
      cp.id,
      why ??
        (cp.signers!.length !== 1 ||
        !adminKeys(c!).has(cp.signers![0]) ||
        otherPersonsStaffKey(cp.signers![0], adminKeys(c!).get(cp.signers![0])!, cp.t!)
          ? 'not-allowed'
          : isSuspended(cp.signers![0], cp.t!)
            ? 'signer-suspended'
            : null),
    );
  }
  const validCps = of('checkpoint').filter((cp) => cpWhy.get(cp.id) === null);
  const cpById = new Map(validCps.map((cp) => [cp.id, cp]));
  const named = new Set(validCps.flatMap((cp) => cp.cs.previous as string[]));
  const heads = validCps
    .filter((cp) => !named.has(cp.id))
    .map((cp) => cp.id)
    .sort();
  const holes = [...named].filter((id) => !cpById.has(id)).sort();
  const signedBy = signoffs.filter((s) => s.signer !== undefined);
  const bySeq = new Map<string, S[]>();
  for (const s of signedBy) into(bySeq, `${s.signer} ${String(s.cs.seq)}`, s);
  const mismatches: { checkpoint: string; key: string }[] = [];
  for (const cp of [...validCps].sort(byId))
    for (const e of cp.cs.keys as Obj[]) {
      const held = bySeq.get(`${str(e.key)} ${String(e.seq)}`) ?? [];
      if (held.length > 0 && !held.some((s) => s.id === e.last))
        mismatches.push({ checkpoint: cp.id, key: str(e.key) });
    }
  // Reachable from the heads, walked without recursion (a chain can be very long).
  const reachable = new Set<string>();
  const stack = [...heads];
  while (stack.length) {
    const id = stack.pop()!;
    if (reachable.has(id) || !cpById.has(id)) continue;
    reachable.add(id);
    for (const p of cpById.get(id)!.cs.previous as string[]) stack.push(p);
  }
  const allCps = new Map(of('checkpoint').map((cp) => [cp.id, cp]));

  // ---- keys: counters, missing numbers as ranges ----
  const seen = new Map<string, number>();
  const seqsOf = new Map<string, number[]>();
  for (const s of signedBy) {
    seen.set(s.signer!, Math.max(seen.get(s.signer!) ?? 0, s.cs.seq as number));
    into(seqsOf, s.signer!, s.cs.seq as number);
  }
  for (const cp of validCps)
    for (const e of cp.cs.keys as Obj[]) seen.set(str(e.key), Math.max(seen.get(str(e.key)) ?? 0, e.seq as number));
  const keys: KeyReport[] = [...seen.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([key, max]) => {
      const held = [...new Set(seqsOf.get(key) ?? [])].sort((a, b) => a - b);
      const missing: [number, number][] = [];
      let next = 1;
      for (const n of held) {
        if (n > next) missing.push([next, n - 1]);
        next = n + 1;
      }
      if (next <= max) missing.push([next, max]);
      const forks: number[] = [];
      const breaks: number[] = [];
      for (const n of held) {
        const here = bySeq.get(`${key} ${String(n)}`)!;
        if (here.length > 1) forks.push(n);
        const before = bySeq.get(`${key} ${String(n - 1)}`) ?? [];
        const beforeIds = new Set(before.map((b) => b.id));
        if (n > 1 && before.length > 0 && here.some((s) => !beforeIds.has(str(s.cs.prev)))) breaks.push(n);
      }
      return { key, missing, forks, breaks };
    });

  return {
    charters: chartersOut.sort(byId),
    enrolments: enrolmentsOut.sort(byId),
    keyChanges: keyChangesOut.sort(byId),
    signoffs: signoffsOut,
    keys,
    checkpoints: {
      list: of('checkpoint')
        .map((cp) => {
          const why = cpWhy.get(cp.id);
          return { id: cp.id, valid: !why, findings: why ? [why] : [] };
        })
        .sort(byId),
      heads,
      holes,
      mismatches,
    },
    continues: (input.keptHeads ?? []).map((head) => {
      if (reachable.has(head)) return { head, continues: true };
      const held = allCps.get(head);
      const why = !held ? 'not-held' : (cpWhy.get(head) ?? 'not-reachable');
      return { head, continues: false, why };
    }),
    setAside: setAside.sort(byId),
  };
};
