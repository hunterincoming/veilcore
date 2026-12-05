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
//   - anyone can hit pause; only the group can change the past or the rules. One admin, or the
//     person, can pause a key from now on; only a suspension the admins' threshold (or the
//     recovery key) confirms takes back what a key signed from a past date, and a pause never
//     takes an admin's vote, so the honest majority can always outvote one stolen key.
// From six independent reviews (4 Dec 2026), each case with a vector: an organisation's id is
// fixed by its first charter; a restart needs the recovery or outward key; enrolments, key
// changes and checkpoints name the charter in force when they are dated, signed by its admins;
// the maker is the person the signing key is validly enrolled to, and no maker means the
// approval does not count; only a pinned timestamp authority's time leads; the earliest sealing
// counts; a reinstatement lifts the one suspension it names.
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
/** SPEC 11.13.5: the recovery wait, 7 days. What the recovery key does alone waits this long. */
export const RECOVERY_WAIT = 604_800;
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
/** A lone surrogate is not text: it has no UTF-8 form, so two such strings could hash alike. */
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
const goodText = (v: string) => !LONE_SURROGATE.test(v) && v.normalize('NFC') === v;
const allNfc = (root: unknown): boolean => {
  const stack: [unknown, number][] = [[root, 1]];
  while (stack.length) {
    const [v, depth] = stack.pop()!;
    if (typeof v === 'string') {
      if (!goodText(v)) return false;
      continue;
    }
    if (typeof v !== 'object' || v === null) continue;
    if (depth > MAX_DEPTH) return false;
    if (Array.isArray(v)) for (const x of v) stack.push([x, depth + 1]);
    else
      for (const [k, x] of Object.entries(v)) {
        if (!goodText(k)) return false;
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
  // No way back (11.13.3): one lost or stolen key would stop it for good.
  if (!('recovery' in cs) && cs.threshold === persons.size) return 'no-way-back';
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
  if (cs.change === 'cancel') {
    // A cancel names the recovery act it voids, and no key (11.13.5).
    if (!exactly(cs, ['format', 'charter', 'change', 'cancels', 'reason', 'signedAt', 'timeZone'])) return 'members';
    if (!isId(cs.charter) || !isId(cs.cancels)) return 'an id';
    if (!isLine(cs.reason, 500)) return 'reason';
    if (!isTime(cs.signedAt) || !isZone(cs.timeZone)) return 'time';
    return undefined;
  }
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
export type Validity = {
  readonly id: string;
  readonly valid: boolean;
  readonly findings: readonly string[];
  /** For an enrolment taken back: the dated time of the confirmed suspension that took it back. */
  readonly takenBackOn?: string;
  /** For a recovery act still waiting when the history ends: when it would take effect. */
  readonly takesEffectOn?: string;
};
export type SignoffReport = {
  readonly id: string;
  readonly counts: boolean;
  readonly findings: readonly string[];
  /** For a sign-off refused because an enrolment was taken back: when. */
  readonly takenBackOn?: string;
};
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
  'maker-unknown',
  'enrolment-taken-back',
  'maker-enrolment-taken-back',
]);

type Item = {
  id: string;
  kind: Kind;
  org: string;
  cs: Obj;
  signers: string[] | undefined;
  /** When it is read: the dated time, or for a recovery act on the charter the end of its wait (11.13.5). */
  t: number | undefined;
  /** The dated time (SPEC 11.13.7): the earliest of a pinned token's time, else the batch's. */
  dated: number | undefined;
  batchOnly: boolean;
  tokenSetAside: boolean;
};

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const str = (v: unknown) => v as string;

/** Is this dating in form: a sealing, or a non-empty list of them (11.13.10)? */
const datingInForm = (d: unknown): boolean => {
  const one = (e: unknown) =>
    isObj(e) &&
    Object.keys(e).every((k) => k === 'rfc3161' || k === 'pinned' || k === 'batch') &&
    ('rfc3161' in e || 'batch' in e) &&
    (!('rfc3161' in e) || isTime(e.rfc3161)) &&
    (!('batch' in e) || isTime(e.batch)) &&
    (!('pinned' in e) || isBool(e.pinned));
  return Array.isArray(d) ? d.length > 0 && d.every(one) : one(d);
};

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
  /**
   * Stop reading at a moment, and report the history as it stood then: what a decision made at
   * that moment saw (11.13.5, Order). `rank` orders a second: 0 suspensions, 1 reinstatements and
   * cancels, 2 charter changes, 3 enrolments, 4 recovery acts whose waits end.
   */
  readonly until?: { readonly t: number; readonly rank: number };
};

/** A set of half-open windows [from, to) of whole seconds, merged, looked up by binary search. */
class Windows {
  private list: [number, number][] = [];
  add(from: number, to: number) {
    this.list.push([from, to]);
  }
  seal() {
    this.list.sort((a, b) => a[0] - b[0]);
    const merged: [number, number][] = [];
    for (const w of this.list) {
      const last = merged[merged.length - 1];
      if (last && w[0] <= last[1]) last[1] = Math.max(last[1], w[1]);
      else merged.push([w[0], w[1]]);
    }
    this.list = merged;
  }
  has(t: number): boolean {
    let lo = 0;
    let hi = this.list.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const [from, to] = this.list[mid];
      if (t < from) hi = mid - 1;
      else if (t >= to) lo = mid + 1;
      else return true;
    }
    return false;
  }
}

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
  // Odd input is read as far as it goes, never a crash: no list of objects is an empty one, and
  // a dates map that is not a map leaves every object's dating out of form.
  const objects: readonly unknown[] = Array.isArray(input.objects) ? input.objects : [];
  const dates: Record<string, unknown> | undefined = isObj(input.dates) ? input.dates : undefined;
  for (const o of objects) {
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
    // The same object given twice is one object (11.13.9). One whose id cannot be worked out
    // (too deep to serialise) is never merged with another: each is listed, set aside.
    if (id !== '' && seenIds.has(id)) continue;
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
    const dating = dates !== undefined && Object.hasOwn(dates, id) ? dates[id] : undefined;
    if (dates === undefined || (dating !== undefined && !datingInForm(dating))) {
      setAside.push({ id, why: 'form' });
      continue;
    }
    const dated = datedTime(dating as Dated | Dated[] | undefined);
    const cs = obj.credentialSubject as Obj;
    items.push({
      id,
      kind: form.kind,
      org,
      cs,
      signers: verify(obj),
      dated: dated.t,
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

  // ---- pauses, suspensions and recovery acts (11.13.5) ----
  // Anyone can hit pause; only the group can change the past or the rules; the recovery key acts
  // alone only after a wait the admins can stop. A confirmed suspension takes effect from E
  // (`from`) and takes back what its key signed from then; a pause takes effect from its own
  // dated time. `marks` is an earlier start that is only shown: a pause's, or a recovery act's
  // (which, once in effect, is a confirmed suspension from its own dated time).
  type Suspension = { id: string; key: string; dated: number; from: number; marks?: number; effective: number };
  const confirmedOf = new Map<string, Suspension[]>();
  const pausesOf = new Map<string, Suspension[]>();
  const liftedBy = new Map<string, number[]>(); // suspension id -> dated times of the reinstatements lifting it
  /** Lifted by a reinstatement dated after it and before t (ties go against the signer). */
  const lifted = (s: Suspension, t: number) => (liftedBy.get(s.id) ?? []).some((d) => d > s.dated && d < t);
  /** Under a confirmed suspension at t: no vote, and what it signs is taken back. */
  const confirmedAt = (key: string, t: number) =>
    (confirmedOf.get(key) ?? []).some((s) => s.from <= t && !lifted(s, t));
  /** Paused at t; for signing a pause, only by a pause dated in an earlier second. */
  const pausedAt = (key: string, t: number, earlier = false) =>
    (pausesOf.get(key) ?? []).some((s) => (earlier ? s.dated < t : s.dated <= t) && !lifted(s, t));
  /** Its sign-offs, checkpoints and enrolment signatures dated at t don't count. */
  let stoppedAt = (key: string, t: number) => confirmedAt(key, t) || pausedAt(key, t);
  /** The window a pause or a recovery act marks, without taking it back. */
  let markedBy = (key: string, t: number): string[] => [
    ...((pausesOf.get(key) ?? []).some((s) => s.marks !== undefined && s.marks <= t && t < s.dated)
      ? ['marked-suspect-by-pause']
      : []),
    ...((confirmedOf.get(key) ?? []).some((s) => s.marks !== undefined && s.marks <= t && t < s.dated)
      ? ['marked-suspect-by-recovery']
      : []),
  ];

  // ---- charters (11.13.3), key changes and enrolments, in time order ----
  const charters = new Map(of('charter').map((c) => [c.id, c]));
  const accepted: Item[] = [];
  const charterWhy = new Map<string, string | null>();
  const charterDropped = new Set<string>();
  // Charters are accepted in time order (each when read, a recovery act when its wait ends), so
  // the one in force at t is the best of those accepted up to t: kept as a running best, found by
  // binary search.
  const acceptedTimed: Item[] = [];
  const bestUpTo: Item[] = [];
  const accept = (c: Item) => {
    accepted.push(c);
    acceptedIds.add(c.id);
    if (c.t === undefined) return;
    const best = bestUpTo[bestUpTo.length - 1];
    const better =
      !best ||
      (c.cs.version as number) > (best.cs.version as number) ||
      (c.cs.version === best.cs.version && (c.t < best.t! || (c.t === best.t && c.id < best.id)));
    acceptedTimed.push(c);
    bestUpTo.push(better ? c : best);
  };
  /** The charter in force at t among those accepted so far; strictly before t when `strict`. */
  const inForceAmong = (t: number, strict: boolean): Item | undefined => {
    let lo = 0;
    let hi = acceptedTimed.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (strict ? acceptedTimed[mid].t! < t : acceptedTimed[mid].t! <= t) lo = mid + 1;
      else hi = mid;
    }
    return lo === 0 ? undefined : bestUpTo[lo - 1];
  };
  /**
   * Staff keys given to other people by valid enrolments dated before t: as admin keys they don't
   * count (11.13.4). As the history read so far shows them.
   */
  const staffOwners = new Map<string, { person: string; t: number }>();
  const otherPersonsStaffKey = (key: string, adminPerson: string, t: number) => {
    const o = staffOwners.get(key);
    return o !== undefined && o.person !== adminPerson && o.t < t;
  };
  /** Votes on a charter change, confirmation, reinstatement or cancel: a pause never removes one. */
  const voteKeys = (keys: Map<string, string>, signers: readonly string[], t: number) =>
    signers.filter((s) => keys.has(s) && !confirmedAt(s, t) && !otherPersonsStaffKey(s, keys.get(s)!, t));
  const votes = (keys: Map<string, string>, signers: readonly string[], t: number) =>
    new Set(voteKeys(keys, signers, t).map((s) => keys.get(s)!)).size;
  /** Recovery acts the admins cancelled within the wait (11.13.5). */
  const cancelled = new Set<string>();
  const evalCharter = (c: Item): string | null => {
    if (!c.signers) return 'bad-signature';
    const signers = c.signers;
    const own = adminKeys(c);
    const counted = (keys: Map<string, string>) =>
      c.t === undefined
        ? new Set(signers.filter((s) => keys.has(s)).map((s) => keys.get(s)!)).size
        : votes(keys, signers, c.t);
    if (signers.some((s) => own.has(s) && c.t !== undefined && confirmedAt(s, c.t))) charterDropped.add(c.id);
    if (c.cs.version === 1 && !('previous' in c.cs) && !('restartOf' in c.cs)) {
      if (genesisOrg(c.cs) !== c.org) return 'org-not-genesis';
      if (signers.some((s) => !own.has(s))) return 'unknown-signer';
      return counted(own) < (c.cs.threshold as number) ? 'too-few-admins' : null;
    }
    if (c.t === undefined) return 'undated';
    const restart = 'restartOf' in c.cs;
    const named = charters.get(str(restart ? c.cs.restartOf : c.cs.previous));
    // Valid means decided valid: a recovery act still in its wait is not yet a charter to build on.
    if (
      !named ||
      (charterWhy.has(named.id) && charterWhy.get(named.id) !== null) ||
      (recoveryCharters.has(named.id) && !acceptedIds.has(named.id))
    )
      return 'unknown-previous';
    if (inForceAmong(c.t, true)?.id !== named.id) return 'charter-not-in-force';
    if (c.cs.version !== (named.cs.version as number) + 1) return 'wrong-version';
    const allowed = new Set(own.keys());
    if (restart) {
      if (typeof named.cs.recovery === 'string') allowed.add(named.cs.recovery);
    } else {
      for (const k of adminKeys(named).keys()) allowed.add(k);
      if (typeof named.cs.recovery === 'string') allowed.add(named.cs.recovery);
    }
    if (signers.some((s) => !allowed.has(s))) return 'unknown-signer';
    if (counted(own) < (c.cs.threshold as number)) return 'too-few-admins';
    if (!restart) {
      // The old recovery key counts as one more admin, never as the only one.
      const old = counted(adminKeys(named));
      const recovered = typeof named.cs.recovery === 'string' && signers.includes(named.cs.recovery) ? 1 : 0;
      if (old === 0 || old + recovered < (named.cs.threshold as number)) return 'too-few-admins';
    } else if (!(typeof named.cs.recovery === 'string' && signers.includes(named.cs.recovery))) {
      return 'restart-unsigned';
    }
    // No way back, judged on the admins who count: not another person's staff key, not under a
    // confirmed suspension (11.13.3). And the recovery key is no one's staff key.
    if (!('recovery' in c.cs)) {
      const effective = new Set(
        [...own].filter(([k, p]) => !otherPersonsStaffKey(k, p, c.t!) && !confirmedAt(k, c.t!)).map(([, p]) => p),
      );
      if ((c.cs.threshold as number) >= effective.size) return 'no-way-back';
    } else {
      const o = staffOwners.get(str(c.cs.recovery));
      if (o !== undefined && o.t < c.t) return 'recovery-key-in-use';
    }
    return null;
  };
  /** A key change names the charter in force strictly before its second (11.13.3). */
  const keyChangeCharter = (k: Item): { charter?: Item; why?: string } => {
    if (!k.signers) return { why: 'bad-signature' };
    if (k.t === undefined) return { why: 'undated' };
    const named = charters.get(str(k.cs.charter));
    // One not yet decided is, as the history stands, not a charter: a status naming it is read
    // again once it is decided.
    if (!named || charterWhy.get(named.id) !== null) return { why: 'unknown-charter' };
    if (inForceAmong(k.t, true)?.id !== named.id) return { why: 'charter-not-in-force' };
    return { charter: named };
  };
  /** The charter an enrolment or checkpoint made at t must name: the one in force then. */
  const charterFor = (x: Item, inF: (t: number) => Item | undefined): { charter?: Item; why?: string } => {
    if (!x.signers) return { why: 'bad-signature' };
    if (x.t === undefined) return { why: 'undated' };
    const named = charters.get(str(x.cs.charter));
    if (!named || charterWhy.get(named.id) !== null) return { why: 'unknown-charter' };
    if (inF(x.t)?.id !== named.id) return { why: 'charter-not-in-force' };
    return { charter: named };
  };
  /** Admin people on an enrolment, leaving out stopped keys and the person themself. */
  const countingAdmins = (
    c: Item,
    signers: readonly string[],
    person: string,
    t: number,
    stopped: (key: string, t: number) => boolean = stoppedAt,
  ): number => {
    const keys = adminKeys(c);
    const persons = adminPersons(c);
    const soleAdmin = persons.size === 1 && persons.has(person);
    return new Set(
      signers
        .filter((s) => keys.has(s) && !stopped(s, t) && !otherPersonsStaffKey(s, keys.get(s)!, t))
        .map((s) => keys.get(s)!)
        .filter((p) => soleAdmin || p !== person),
    ).size;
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
    const dropped = signers.some((s) => keys.has(s) && stoppedAt(s, e.t!));
    if (countingAdmins(c, signers, person, e.t!) < (c.cs.threshold as number))
      return { why: 'too-few-admins', dropped };
    if (keys.has(staffKey) && keys.get(staffKey) !== person) return { why: 'key-other-person', dropped };
    return { why: null, dropped };
  };

  // Enrolments read so far, valid, by staff key, as the history read so far shows them.
  const enrolled = new Map<string, Item[]>();
  const enrolOwner = new Map<string, string>();
  const enrolledBefore = (key: string, person: string, t: number) =>
    (enrolled.get(key) ?? []).some((e) => e.cs.personId === person && e.t! <= t);
  const enrolWhy = new Map<string, string | null>();
  const enrolDropped = new Set<string>();
  /** Reads an enrolment; returns how to undo what it added (11.13.5 Order: it may be read again). */
  const readEnrolment = (e: Item, inF: (t: number) => Item | undefined): (() => void) => {
    const r = enrolWhyWith(e, inF);
    let why = r.why;
    const key = str(e.cs.staffKey);
    let setOwner = false;
    let setStaff = false;
    if (why === null) {
      const first = enrolOwner.get(key);
      if (first === undefined) {
        enrolOwner.set(key, str(e.cs.personId));
        setOwner = true;
      } else if (first !== e.cs.personId) why = 'key-other-person';
    }
    if (why === null) {
      into(enrolled, key, e);
      if (!staffOwners.has(key)) {
        staffOwners.set(key, { person: str(e.cs.personId), t: e.t! });
        setStaff = true;
      }
    }
    enrolWhy.set(e.id, why);
    if (r.dropped) enrolDropped.add(e.id);
    return () => {
      if (why === null) enrolled.get(key)!.pop();
      if (setOwner) enrolOwner.delete(key);
      if (setStaff) staffOwners.delete(key);
      enrolWhy.delete(e.id);
      enrolDropped.delete(e.id);
    };
  };

  const changeWhy = new Map<string, string | null>();
  const changeFindings = new Map<string, string[]>();
  const suspendsById = new Map(
    of('keyChange')
      .filter((k) => k.cs.change === 'suspend')
      .map((k) => [k.id, k]),
  );
  /** E: the earliest of its dated time, validUntil and compromisedFrom. */
  const startOf = (k: Item) => {
    let start = k.t!;
    for (const x of [k.cs.validUntil, k.cs.compromisedFrom]) {
      const v = timeSeconds(x);
      if (v !== undefined && v < start) start = v;
    }
    return start;
  };
  /** The checks every suspend and reinstate has: its charter, and a key enrolled to, or an admin key of, its person. */
  const keyChangeBase = (k: Item): { c?: Item; why?: string } => {
    const { charter: c, why } = keyChangeCharter(k);
    if (!c) return { why: why ?? 'unknown-charter' };
    const person = str(k.cs.personId);
    const target = str(k.cs.staffKey);
    if (adminKeys(c).get(target) !== person && !enrolledBefore(target, person, k.t!)) return { why: 'not-enrolled' };
    return { c };
  };
  type SuspendRead = { why: string | null; as?: 'confirmed' | 'recovery' | 'pause'; dropped?: boolean };
  /**
   * A suspend: who may sign it, and what it is: confirmed (the threshold), a recovery act (the
   * recovery key without the threshold), or a pause, which needs one signer not paused before its second.
   */
  const readSuspend = (k: Item, lastReading = false): SuspendRead => {
    const { c, why } = keyChangeBase(k);
    if (!c) return { why: why! };
    const keys = adminKeys(c);
    const person = str(k.cs.personId);
    const t = k.t!;
    const own = (s: string) => keys.get(s) === person || enrolledBefore(s, person, t);
    const signers = k.signers!;
    if (signers.some((s) => !keys.has(s) && s !== c.cs.recovery && !own(s))) return { why: 'not-allowed' };
    if (!lastReading && votes(keys, signers, t) >= (c.cs.threshold as number))
      return { why: null, as: 'confirmed', dropped: signers.some((s) => keys.has(s) && confirmedAt(s, t)) };
    if (!lastReading && signers.includes(str(c.cs.recovery))) return { why: null, as: 'recovery' };
    const standing = signers.filter((s) => !confirmedAt(s, t) && !pausedAt(s, t, true));
    if (standing.length === 0) return { why: 'signer-suspended' };
    return { why: null, as: 'pause', dropped: signers.some((s) => keys.has(s) && !standing.includes(s)) };
  };
  const recoveryActs = new Set<string>();
  /** Commits a suspend as read; for a pause (or one refused), returns how to undo it. */
  const commitSuspend = (k: Item, r: SuspendRead): (() => void) => {
    const undo = () => {
      changeWhy.delete(k.id);
      changeFindings.delete(k.id);
    };
    changeWhy.set(k.id, r.why);
    if (r.why !== null) {
      changeFindings.set(k.id, []);
      return undo;
    }
    const start = startOf(k);
    const key = str(k.cs.staffKey);
    if (r.as === 'recovery')
      recoveryActs.add(k.id); // in effect only after the wait
    else if (r.as === 'confirmed') into(confirmedOf, key, { id: k.id, key, dated: k.t!, from: start, effective: k.t! });
    else
      into(pausesOf, key, {
        id: k.id,
        key,
        dated: k.t!,
        from: k.t!,
        effective: k.t!,
        ...(start < k.t! ? { marks: start } : {}),
      });
    suspTick++;
    changeFindings.set(k.id, [
      ...(r.as === 'pause' ? ['pause'] : r.as === 'recovery' ? ['recovery'] : []),
      ...(start < k.t! ? ['retroactive'] : []),
      ...(r.dropped ? ['admin-key-suspended'] : []),
    ]);
    return () => {
      if (r.as === 'pause') pausesOf.get(key)!.pop();
      suspTick++;
      undo();
    };
  };
  const reinstates: { k: Item; c: Item }[] = [];
  /** A reinstatement: admins only, the threshold of votes, lifting a suspension of that key dated earlier. */
  const readReinstate = (k: Item): (() => void) => {
    const { c, why } = keyChangeBase(k);
    let bad: string | null = why ?? null;
    if (c) {
      const keys = adminKeys(c);
      const named = suspendsById.get(str(k.cs.lifts));
      bad = k.signers!.some((s) => !keys.has(s))
        ? 'unknown-signer'
        : votes(keys, k.signers!, k.t!) < (c.cs.threshold as number)
          ? 'too-few-admins'
          : !named || named.cs.staffKey !== k.cs.staffKey || named.t === undefined || named.t >= k.t!
            ? 'unknown-suspension'
            : null;
    }
    changeWhy.set(k.id, bad);
    changeFindings.set(k.id, []);
    if (bad === null) {
      into(liftedBy, str(k.cs.lifts), k.t!);
      suspTick++;
      reinstates.push({ k, c: c! });
    }
    return () => {
      if (bad === null) {
        liftedBy.get(str(k.cs.lifts))!.pop();
        reinstates.pop();
        suspTick++;
      }
      changeWhy.delete(k.id);
      changeFindings.delete(k.id);
    };
  };
  /** Charter changes and restarts read as recovery acts, by id. */
  const recoveryCharters = new Map<string, Item>();
  /** A cancel: the threshold of admins, within the wait, naming a recovery act of an earlier second. */
  const readCancel = (k: Item) => {
    const { charter: c, why } = keyChangeCharter(k);
    let bad: string | null = why ?? null;
    if (c) {
      const keys = adminKeys(c);
      const named = str(k.cs.cancels);
      const act = recoveryActs.has(named) ? suspendsById.get(named) : recoveryCharters.get(named);
      const actDated = act?.dated;
      bad = k.signers!.some((s) => !keys.has(s))
        ? 'unknown-signer'
        : votes(keys, k.signers!, k.t!) < (c.cs.threshold as number)
          ? 'too-few-admins'
          : actDated === undefined || actDated >= k.t!
            ? 'unknown-recovery-act'
            : k.t! - actDated >= RECOVERY_WAIT
              ? 'too-late'
              : null;
    }
    changeWhy.set(k.id, bad);
    changeFindings.set(
      k.id,
      bad === null && k.signers!.some((s) => confirmedAt(s, k.t!)) ? ['admin-key-suspended'] : [],
    );
    if (bad === null) cancelled.add(str(k.cs.cancels));
  };

  // ---- recovery acts: the wait, and the dead-man's switch (11.13.5, point 4) ----
  // The last dated time in the history: a wait that ends after it has not ended yet.
  let horizon = -Infinity;
  for (const x of items) if (x.dated !== undefined && x.dated > horizon) horizon = x.dated;
  /** Recovery acts still waiting when the history ends: by id, when they would take effect. */
  const pendingUntil = new Map<string, number>();
  /** Signatures that can show an admin at work, by key, each list in time order. */
  const votesOf = new Map<string, { t: number; item: Item }[]>();
  const workOf = new Map<string, { t: number; item: Item }[]>();
  for (const x of items)
    if (x.dated !== undefined && x.signers !== undefined)
      for (const key of x.signers)
        into(x.kind === 'charter' || x.kind === 'keyChange' ? votesOf : workOf, key, { t: x.dated, item: x });
  for (const map of [votesOf, workOf]) for (const list of map.values()) list.sort((a, b) => a.t - b.t);
  /** Where a key is stopped (paused or under a confirmed suspension), as merged [from, to) windows. */
  let suspTick = 0;
  const stopCache = new Map<string, { tick: number; windows: [number, number][] }>();
  const stoppedWindows = (key: string): [number, number][] => {
    const hit = stopCache.get(key);
    if (hit && hit.tick === suspTick) return hit.windows;
    const firstLift = (s: Suspension) => {
      let best = Infinity;
      for (const d of liftedBy.get(s.id) ?? []) if (d > s.dated && d < best) best = d;
      return best;
    };
    const raw: [number, number][] = [
      ...(confirmedOf.get(key) ?? []).map((s): [number, number] => [s.from, firstLift(s) + 1]),
      ...(pausesOf.get(key) ?? []).map((s): [number, number] => [s.dated, firstLift(s) + 1]),
    ].sort((a, b) => a[0] - b[0]);
    const windows: [number, number][] = [];
    for (const r of raw) {
      const last = windows[windows.length - 1];
      if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
      else windows.push([r[0], r[1]]);
    }
    stopCache.set(key, { tick: suspTick, windows });
    return windows;
  };
  /** Every key any enrolment here names for a person: their staff keys may show them at work. */
  const staffKeysOf = new Map<string, Set<string>>();
  for (const e of of('enrolment')) {
    const p = str(e.cs.personId);
    if (!staffKeysOf.has(p)) staffKeysOf.set(p, new Set());
    staffKeysOf.get(p)!.add(str(e.cs.staffKey));
  }
  const acceptedIds = new Set<string>();
  /** Does this signature, dated in a wait, count as the work of one of these admin people? */
  const countsAsActivity = (key: string, x: Item, cx: Item, eligible: Set<string>): boolean => {
    const t = x.dated!;
    if (x.kind === 'signoff') {
      // A sign-off by a staff key a valid enrolment gives to one of these people.
      const e = (enrolled.get(key) ?? []).find((y) => y.t! <= t && eligible.has(str(y.cs.personId)));
      const named = charters.get(str(x.cs.charter));
      return e !== undefined && !!named && charterWhy.get(named.id) === null && !stoppedAt(key, t);
    }
    const person = adminKeys(cx).get(key);
    if (person === undefined || !eligible.has(person)) return false;
    if (x.kind === 'charter')
      return acceptedIds.has(x.id) && !confirmedAt(key, x.t!) && !otherPersonsStaffKey(key, person, x.t!);
    // Only a proof that counts is work: not another person's staff key listed as an admin key.
    if (otherPersonsStaffKey(key, person, t)) return false;
    if (x.kind === 'enrolment') return enrolWhy.get(x.id) === null && !stoppedAt(key, t);
    if (x.kind === 'checkpoint') {
      const named = charters.get(str(x.cs.charter));
      return (
        x.signers!.length === 1 &&
        !!named &&
        charterWhy.get(named.id) === null &&
        inForceAmong(t, false)?.id === named.id &&
        adminKeys(named).has(key) &&
        !otherPersonsStaffKey(key, adminKeys(named).get(key)!, t) &&
        !stoppedAt(key, t)
      );
    }
    // A key change that holds and is not itself a recovery act.
    if (changeWhy.get(x.id) !== null || recoveryActs.has(x.id)) return false;
    const pause = x.cs.change === 'suspend' && !decided.has(x.id);
    return !confirmedAt(key, t) && !(pause && pausedAt(key, t, true));
  };
  /**
   * Why a recovery act whose wait ends now is void, if it is: cancelled (or lifted) in the wait,
   * the admins still around, or its recovery key no longer the charter's.
   */
  const voidOf = (act: Item, cx: Item, target?: string): string | null => {
    const end = act.dated! + RECOVERY_WAIT;
    if (cancelled.has(act.id) || (liftedBy.get(act.id) ?? []).some((d) => d > act.dated! && d < end))
      return 'cancelled';
    const keys = adminKeys(cx);
    // Only a proof that still counts as a vote exempts its person: a key under a confirmed
    // suspension, or another person's staff key, does not.
    const signers = new Set(voteKeys(keys, act.signers!, act.dated!).map((s) => keys.get(s)!));
    const eligible = new Set([...keys.values()].filter((p) => !signers.has(p) && p !== target));
    // Only the keys of those people: their admin keys here, and any staff key named for them.
    const watched = new Set<string>();
    for (const [k, p] of keys) if (eligible.has(p)) watched.add(k);
    for (const p of eligible) for (const k of staffKeysOf.get(p) ?? []) watched.add(k);
    const after = (list: { t: number }[], t: number) => {
      let lo = 0;
      let hi = list.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (list[mid].t <= t) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    };
    const counts = (key: string, x: Item) =>
      x !== act && !recoveryCharters.has(x.id) && countsAsActivity(key, x, cx, eligible);
    for (const key of watched) {
      // Charter changes and key changes: a paused admin's vote still counts, so each is read.
      const votes = votesOf.get(key) ?? [];
      for (let i = after(votes, act.dated!); i < votes.length && votes[i].t <= end; i++)
        if (counts(key, votes[i].item)) return 'admins-active';
      // Sign-offs, enrolments and checkpoints count only from a key not stopped then: the
      // windows where it is stopped are skipped whole.
      const work = workOf.get(key) ?? [];
      const stops = stoppedWindows(key);
      let w = 0;
      for (let i = after(work, act.dated!); i < work.length && work[i].t <= end; ) {
        const t = work[i].t;
        while (w < stops.length && stops[w][1] <= t) w++;
        if (w < stops.length && stops[w][0] <= t) {
          i = after(work, stops[w][1] - 1);
          continue;
        }
        if (counts(key, work[i].item)) return 'admins-active';
        i++;
      }
    }
    if (act.kind === 'keyChange' && inForceAmong(end, true)?.cs.recovery !== cx.cs.recovery) return 'recovery-dropped';
    return null;
  };
  /** A suspension by the recovery key, at the end of its wait: decided, then committed. */
  const decideRecovery = (k: Item) => voidOf(k, charters.get(str(k.cs.charter))!, str(k.cs.personId));
  const settleRecovery = (k: Item, why: string | null) => {
    if (why !== null) {
      changeWhy.set(k.id, why);
      changeFindings.set(k.id, []);
      return;
    }
    const end = k.t! + RECOVERY_WAIT;
    if (end > horizon) {
      pendingUntil.set(k.id, end);
      changeFindings.set(k.id, [...(changeFindings.get(k.id) ?? []), 'recovery-pending']);
      return;
    }
    const start = startOf(k);
    const key = str(k.cs.staffKey);
    suspTick++;
    into(confirmedOf, key, {
      id: k.id,
      key,
      dated: k.t!,
      from: k.t!,
      effective: end,
      ...(start < k.t! ? { marks: start } : {}),
    });
  };
  /** Is this charter change a recovery act: a restart, or one that needs the recovery key's vote? */
  const isRecoveryCharter = (c: Item): boolean => {
    if (c.t === undefined || !c.signers || c.cs.version === 1) return false;
    if ('restartOf' in c.cs) return true;
    const named = charters.get(str(c.cs.previous));
    if (!named || typeof named.cs.recovery !== 'string' || !c.signers.includes(named.cs.recovery)) return false;
    return votes(adminKeys(named), c.signers, c.t) < (named.cs.threshold as number);
  };
  /** A charter recovery act, at the end of its wait (its t is then that time): decided, then committed. */
  const decideCharter = (c: Item) => {
    const why = evalCharter(c);
    return why !== null ? why : voidOf(c, charters.get(str(c.cs.restartOf ?? c.cs.previous))!);
  };
  const settleCharter = (c: Item, why: string | null) => {
    if (why === null && c.t! > horizon) {
      pendingUntil.set(c.id, c.t!);
      charterWhy.set(c.id, null);
      return;
    }
    charterWhy.set(c.id, why);
    if (why === null) accept(c);
  };

  // The first reading: everything in time order; within a second, suspensions (read together:
  // none changes another's votes or signers), then reinstatements and cancels, charters,
  // enrolments, then by id, and last the recovery acts whose wait ends in that second.
  // Undated first charters are valid but never in force.
  type Event = { t: number | undefined; rank: number; id: string; item: Item; effect?: true };
  const rankOf = (x: Item) =>
    x.kind === 'keyChange' ? (x.cs.change === 'suspend' ? 0 : 1) : x.kind === 'charter' ? 2 : 3;
  const inTimeOrder = (
    a: { t: number | undefined; rank: number; id: string },
    b: { t: number | undefined; rank: number; id: string },
  ) => (a.t ?? -Infinity) - (b.t ?? -Infinity) || a.rank - b.rank || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const event = (x: Item): Event => ({ t: x.t, rank: rankOf(x), id: x.id, item: x });
  const timeline: Event[] = [
    ...[...of('charter'), ...of('keyChange'), ...of('enrolment')].map(event),
    // When each suspend's or charter's wait would end: it matters only for a recovery act.
    ...[...suspendsById.values(), ...of('charter')]
      .filter((k) => k.t !== undefined)
      .map((k): Event => ({ t: k.t! + RECOVERY_WAIT, rank: 4, id: k.id, item: k, effect: true })),
  ].sort(inTimeOrder);
  const decided = new Set<string>(); // confirmed suspensions and recovery acts: read once
  // One reading, in time order (11.13.5, Order). A decision (whether a suspension is confirmed or a
  // recovery act, whether a charter change, a cancel or a recovery act's outcome holds) is made
  // once, when read, on the history as it stands then: what this report would show if the history
  // ended there. Everything else (enrolments, and so whose staff key each key is; pauses and
  // refused suspensions; reinstatements) is a status: judged in time order with every decision,
  // each from things before it, so one pass decides it. When a decision reaches back (a confirmed
  // suspension from E, a recovery suspension from its own date), the statuses from the first one
  // its key signed in that time are read again, in order: this log says how to undo each.
  type Logged = { t: number; rank: number; id: string; item: Item; undo: () => void };
  const statusLog: Logged[] = [];
  const readStatus = (x: Item, first: boolean) => {
    const undo =
      x.kind === 'enrolment'
        ? readEnrolment(x, (t) => inForceAmong(t, false))
        : x.cs.change === 'reinstate'
          ? readReinstate(x)
          : commitSuspend(x, readSuspend(x, !first));
    statusLog.push({ t: x.t!, rank: rankOf(x), id: x.id, item: x, undo });
  };
  /** Every status dated at or after t0 read again, in time order, with the decisions now known. */
  const rewind = (t0: number) => {
    let i = statusLog.length;
    while (i > 0 && statusLog[i - 1].t >= t0) i--;
    if (i === statusLog.length) return;
    const again = statusLog.splice(i);
    for (let j = again.length - 1; j >= 0; j--) again[j].undo();
    for (const x of again) readStatus(x.item, false);
  };
  /** Statuses naming each charter, in time order: read again when it is decided. */
  const namingTimes = new Map<string, number[]>();
  for (const x of items)
    if (x.t !== undefined && (x.kind === 'enrolment' || (x.kind === 'keyChange' && x.cs.change !== 'cancel')))
      into(namingTimes, str(x.cs.charter), x.t);
  for (const list of namingTimes.values()) list.sort((a, b) => a - b);
  const decidedCharter = (c: Item) => {
    const first = namingTimes.get(c.id)?.[0];
    if (first !== undefined) rewind(first);
  };
  /** Status items each key signed, in time order: where a newly stopped key's statuses begin. */
  const statusTimes = new Map<string, number[]>();
  for (const x of items)
    if (
      x.t !== undefined &&
      x.signers &&
      (x.kind === 'enrolment' || (x.kind === 'keyChange' && x.cs.change !== 'cancel'))
    )
      for (const key of new Set(x.signers)) into(statusTimes, key, x.t);
  for (const list of statusTimes.values()) list.sort((a, b) => a - b);
  /**
   * Where statuses must be read again because these keys are newly stopped from these times: the
   * first status each signed at or after it. A key that an earlier confirmed suspension, never
   * lifted, already stopped from that first status on changes nothing.
   */
  const rewindFor = (stopped: readonly (readonly [key: string, from: number, id: string])[]) => {
    const fresh = new Set(stopped.map(([, , id]) => id));
    let t0 = Infinity;
    for (const [key, from] of stopped) {
      const list = statusTimes.get(key) ?? [];
      let lo = 0;
      let hi = list.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (list[mid] < from) lo = mid + 1;
        else hi = mid;
      }
      if (lo === list.length) continue;
      const first = list[lo];
      if (
        (confirmedOf.get(key) ?? []).some(
          (s) => !fresh.has(s.id) && s.from <= first && !(liftedBy.get(s.id) ?? []).some((d) => d > s.dated),
        )
      )
        continue;
      t0 = Math.min(t0, first);
    }
    if (t0 !== Infinity) rewind(t0);
  };
  const until = options.until;
  for (let i = 0; i < timeline.length; i++) {
    const ev = timeline[i];
    const x = ev.item;
    if (until && ev.t !== undefined && (ev.t > until.t || (ev.t === until.t && ev.rank >= until.rank))) break;
    if (ev.effect) {
      // The recovery acts whose waits end in this second, read together: each is decided on the
      // history as it stands, then they take effect.
      const group = [ev];
      while (i + 1 < timeline.length && timeline[i + 1].effect && timeline[i + 1].t === ev.t) group.push(timeline[++i]);
      const ending = group
        .map((g) => g.item)
        .filter(
          (y) =>
            (y.kind === 'keyChange' && recoveryActs.has(y.id) && changeWhy.get(y.id) === null) ||
            (y.kind === 'charter' && recoveryCharters.has(y.id)),
        );
      const read = ending.map((y) => [y, y.kind === 'keyChange' ? decideRecovery(y) : decideCharter(y)] as const);
      for (const [y, why] of read) {
        if (y.kind === 'keyChange') settleRecovery(y, why);
        else settleCharter(y, why);
      }
      // A recovery suspension that took effect stops its key from its own dated time; a charter
      // that took effect is in force from this second, for the statuses already read in it.
      if (read.some(([y]) => y.kind === 'charter' && acceptedIds.has(y.id))) rewind(ev.t!);
      for (const [y] of read) if (y.kind === 'charter') decidedCharter(y);
      rewindFor(
        read
          .filter(([y]) => y.kind === 'keyChange' && confirmedOf.get(str(y.cs.staffKey))?.some((s) => s.id === y.id))
          .map(([y]) => [str(y.cs.staffKey), y.t!, y.id] as const),
      );
    } else if (ev.rank === 0) {
      // Suspensions of one second, read together: none changes another's votes or signers.
      const group = [ev];
      while (i + 1 < timeline.length && timeline[i + 1].rank === 0 && timeline[i + 1].t === ev.t)
        group.push(timeline[++i]);
      const read = group.map((g) => [g.item, readSuspend(g.item)] as const);
      for (const [k, r] of read) {
        if (r.as === 'confirmed' || r.as === 'recovery') {
          commitSuspend(k, r);
          decided.add(k.id);
        } else statusLog.push({ t: k.t!, rank: 0, id: k.id, item: k, undo: commitSuspend(k, r) });
      }
      rewindFor(
        read.filter(([, r]) => r.as === 'confirmed').map(([k]) => [str(k.cs.staffKey), startOf(k), k.id] as const),
      );
    } else if (x.kind === 'enrolment') readStatus(x, true);
    else if (x.kind === 'charter') {
      if (isRecoveryCharter(x)) {
        // Read again, as of the end of its wait.
        recoveryCharters.set(x.id, x);
        x.t = x.dated! + RECOVERY_WAIT;
        continue;
      }
      const why = evalCharter(x);
      charterWhy.set(x.id, why);
      if (why === null) accept(x);
      decidedCharter(x);
    } else if (x.cs.change === 'cancel') readCancel(x);
    else readStatus(x, true);
  }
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

  let suspensionFindings: (key: string, t: number) => string[] = () => [];
  // Every suspension is now known: index each key's windows, so a key with very many pauses
  // and very many sign-offs is read in n log n, not n squared.
  {
    const firstLift = (s: Suspension) => {
      let best = Infinity;
      for (const d of liftedBy.get(s.id) ?? []) if (d > s.dated && d < best) best = d;
      return best;
    };
    const windows = (pick: (s: Suspension, isPause: boolean) => [number, number] | undefined) => {
      const out = new Map<string, Windows>();
      for (const [map, isPause] of [
        [confirmedOf, false],
        [pausesOf, true],
      ] as const)
        for (const [key, list] of map)
          for (const s of list) {
            const w = pick(s, isPause);
            if (w && w[0] < w[1]) {
              let ws = out.get(key);
              if (!ws) out.set(key, (ws = new Windows()));
              ws.add(w[0], w[1]);
            }
          }
      for (const ws of out.values()) ws.seal();
      return out;
    };
    // Half-open windows of whole seconds; a lift at L still leaves the key stopped at L.
    const stopped = windows((s) => [s.from, firstLift(s) + 1]);
    const after = windows((s) => [s.dated, firstLift(s) + 1]);
    const suspect = windows((s, isPause) => (isPause ? undefined : [s.from, s.dated]));
    const byPause = windows((s, isPause) => (isPause && s.marks !== undefined ? [s.marks, s.dated] : undefined));
    const byRecovery = windows((s, isPause) => (!isPause && s.marks !== undefined ? [s.marks, s.dated] : undefined));
    const has = (m: Map<string, Windows>, key: string, t: number) => m.get(key)?.has(t) ?? false;
    stoppedAt = (key, t) => has(stopped, key, t);
    markedBy = (key, t) => [
      ...(has(byPause, key, t) ? ['marked-suspect-by-pause'] : []),
      ...(has(byRecovery, key, t) ? ['marked-suspect-by-recovery'] : []),
    ];
    suspensionFindings = (key, t) => [
      ...(has(after, key, t) ? ['after-suspension'] : []),
      ...(has(suspect, key, t) ? ['marked-suspect'] : []),
      ...markedBy(key, t),
    ];
  }
  for (const { k, c } of reinstates) {
    if (changeWhy.get(k.id) !== null) continue;
    const keys = adminKeys(c);
    const flags = [
      ...(k.signers!.some((s) => keys.has(s) && confirmedAt(s, k.t!)) ? ['admin-key-suspended'] : []),
      ...new Set(k.signers!.filter((s) => keys.has(s)).flatMap((s) => markedBy(s, k.t!))),
    ];
    changeFindings.set(k.id, flags);
  }
  // An enrolment that held when made, until a confirmed suspension dated later took back an
  // admin signature it needed, says so, with that suspension's date (11.13.9).
  const takenBackOn = new Map<string, number>();
  for (const e of of('enrolment')) {
    if (enrolWhy.get(e.id) !== 'too-few-admins') continue;
    const c = charters.get(str(e.cs.charter))!;
    const keys = adminKeys(c);
    const asMade = (key: string, t: number) =>
      (confirmedOf.get(key) ?? []).some((s) => s.effective <= t && s.from <= t && !lifted(s, t)) || pausedAt(key, t);
    if (countingAdmins(c, e.signers!, str(e.cs.personId), e.t!, asMade) < (c.cs.threshold as number)) continue;
    let on = Infinity;
    for (const s of e.signers!)
      if (keys.has(s))
        for (const x of confirmedOf.get(s) ?? [])
          if (x.effective > e.t! && x.from <= e.t! && !lifted(x, e.t!)) on = Math.min(on, x.effective);
    enrolWhy.set(e.id, 'taken-back');
    takenBackOn.set(e.id, on);
  }
  const enrolMarked = new Map<string, string[]>();
  for (const e of of('enrolment')) {
    const ch = charters.get(str(e.cs.charter));
    if (enrolWhy.get(e.id) !== null) continue;
    const marks = [...new Set(e.signers!.filter((s) => adminKeys(ch!).has(s)).flatMap((s) => markedBy(s, e.t!)))];
    if (marks.length) enrolMarked.set(e.id, marks);
  }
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
  const validEnrolments = of('enrolment').filter((e) => enrolWhy.get(e.id) === null);
  const validByKey = enrolled;
  const enrolmentsOf = (key: string, person: string) =>
    (validByKey.get(key) ?? []).filter((e) => e.cs.personId === person);
  /** When the key's enrolments (to this person, if named) were taken back, if they were. */
  const takenBack = new Map<string, { person: string; on: number }[]>();
  for (const [id, on] of takenBackOn) {
    const e = of('enrolment').find((x) => x.id === id)!;
    into(takenBack, str(e.cs.staffKey), { person: str(e.cs.personId), on });
  }
  const takenBackFor = (key: string, person?: string): number | undefined => {
    let on: number | undefined;
    for (const x of takenBack.get(key) ?? [])
      if (person === undefined || x.person === person) on = on === undefined ? x.on : Math.min(on, x.on);
    return on;
  };
  const iso = (t: number) => new Date(t * 1000).toISOString().replace('.000Z', 'Z');
  const enrolmentsOut: Validity[] = of('enrolment').map((e) => {
    const why = enrolWhy.get(e.id);
    const flags = [...(enrolDropped.has(e.id) ? ['admin-key-suspended'] : []), ...(enrolMarked.get(e.id) ?? [])];
    return {
      id: e.id,
      valid: !why,
      findings: why ? [why] : flags.sort(),
      ...(why === 'taken-back' ? { takenBackOn: iso(takenBackOn.get(e.id)!) } : {}),
    };
  });

  const keyChangesOut: Validity[] = of('keyChange').map((k) => {
    const why = changeWhy.get(k.id);
    const pending = why ? undefined : pendingUntil.get(k.id);
    return {
      id: k.id,
      valid: !why,
      findings: why ? [why] : [...(changeFindings.get(k.id) ?? [])].sort(),
      ...(pending !== undefined ? { takesEffectOn: iso(pending) } : {}),
    };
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
    const pending = pendingUntil.get(c.id);
    if (pending !== undefined) findings.push('recovery-pending');
    return {
      id: c.id,
      valid: true,
      findings: findings.sort(),
      ...(pending !== undefined ? { takesEffectOn: iso(pending) } : {}),
    };
  });
  const activePeople = (t: number): number =>
    new Set(
      validEnrolments.filter((e) => e.t! <= t && !stoppedAt(str(e.cs.staffKey), t)).map((e) => str(e.cs.personId)),
    ).size;

  // ---- sign-offs: pass 1, each on its own (11.13.9, first table) ----
  type S = Item & { signer?: string; findings: string[]; charter?: Item; takenBackOn?: number };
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
      s.takenBackOn = takenBackFor(s.signer, str(s.cs.personId));
      s.findings.push(s.takenBackOn === undefined ? 'not-enrolled' : 'enrolment-taken-back');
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
    s.findings.push(...suspensionFindings(s.signer, t));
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
   * corrected whose proof verifies, the person its key has a valid enrolment to. Then the
   * earliest times that matter, by loops (a record can carry very many sign-offs).
   */
  type RecordFacts = {
    makers: Set<string>;
    firstMakerMade: number; // earliest dated made by a maker's key
    firstCountedMade: number; // earliest made with none of the findings that refuse
    firstOuterReview: number; // earliest counted review by someone who is not a maker
    firstVoid: number; // earliest counted voiding
    takenBackOn?: number; // when a make's key's enrolment was taken back, if one was
    formerMakers: Set<string>; // people a make's key was enrolled to before it was re-enrolled
  };
  const facts = new Map<string, RecordFacts>();
  const factsOf = (subject: string): RecordFacts => {
    const known = facts.get(subject);
    if (known) return known;
    const same = bySubject.get(subject) ?? [];
    const makers = new Set<string>();
    let takenBackOnRecord: number | undefined;
    const formerMakers = new Set<string>();
    let firstMakerMade = Infinity;
    let firstCountedMade = Infinity;
    for (const x of same) {
      if ((x.cs.meaning !== 'made' && x.cs.meaning !== 'corrected') || x.signer === undefined) continue;
      // The maker: the person the key has valid enrolments to (one at most), never the id it claims.
      const maker = validByKey.get(x.signer)?.[0];
      if (!maker) {
        const on = takenBackFor(x.signer);
        if (on !== undefined) takenBackOnRecord = Math.min(takenBackOnRecord ?? on, on);
        continue;
      }
      makers.add(str(maker.cs.personId));
      for (const x2 of takenBack.get(x.signer) ?? []) if (x2.person !== maker.cs.personId) formerMakers.add(x2.person);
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
    const f = {
      makers,
      formerMakers,
      firstMakerMade,
      firstCountedMade,
      firstOuterReview,
      firstVoid,
      takenBackOn: takenBackOnRecord,
    };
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
      if (!f.makers.has(approver) && f.formerMakers.has(approver)) s.findings.push('key-re-enrolled');
      if (f.makers.size === 0 && f.takenBackOn !== undefined) {
        s.findings.push('maker-enrolment-taken-back');
        s.takenBackOn = f.takenBackOn;
      } else if (f.makers.size === 0) s.findings.push('maker-unknown');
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
      const back = findings.includes('enrolment-taken-back') || findings.includes('maker-enrolment-taken-back');
      return {
        id: s.id,
        counts: !findings.some((f) => REFUSING.has(f)),
        findings,
        ...(back && s.takenBackOn !== undefined ? { takenBackOn: iso(s.takenBackOn) } : {}),
      };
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
          : stoppedAt(cp.signers![0], cp.t!)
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
          return { id: cp.id, valid: !why, findings: why ? [why] : markedBy(cp.signers![0], cp.t!).sort() };
        })
        .sort(byId),
      heads,
      holes,
      mismatches,
    },
    continues: (Array.isArray(input.keptHeads) ? input.keptHeads : [])
      .filter((x): x is string => typeof x === 'string')
      .map((head) => {
        if (reachable.has(head)) return { head, continues: true };
        const held = allCps.get(head);
        const why = !held ? 'not-held' : (cpWhy.get(head) ?? 'not-reachable');
        return { head, continues: false, why };
      }),
    setAside: setAside.sort(byId),
  };
};
