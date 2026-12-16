// Two claims about a PAIR of the holder's own records (SPEC 4.5; docs/claims-design.md), on the
// claims contract that is already on Midnight's main network:
//
//   distinct   "these two records are different": they differ in at least k of the numbers
//              their form compares (proveDistinct). k and which numbers are compared are fixed
//              by the published form, never chosen per claim. Which numbers differ, and how
//              many, are never published.
//   unchanged  "a correction only changed what it says": outside the numbers the holder ticks,
//              the two records hold the same numbers (proveUnchanged). The ticked list is
//              published; the numbers are not.
//
// This file is the site's side, apart from its screen (components/document/TwoRecordClaims.tsx)
// and the call (chain/claims-call.ts): which forms offer them, the checks made here before a
// minute of proving (the contract makes the same ones and would refuse), the link, and comparing
// what the chain recorded with what a link says. What neither claim shows is said wherever it is
// offered or checked (SPEC 4.5, "Limits that shall be stated").
//
// Only on the forms a holder types in: a lab's genotype or call forms are kept out (marker-claims.ts
// rule 4), where "differs in at least 1" would publish only that two lab calls differ.
//
// A lab-signed pair (16 Dec 2026; docs/lab-signing.md, "Two records a lab signed"): when BOTH records carry a lab's
// signature that has been published on Midnight (proveAttested, lab-attest.ts), the link also
// names each record's signature call (`attestedFirst`, `attestedSecond`). The check page reads
// both calls and confirms each signed record commitment is exactly the one the two-record proof
// published (compareTwoLab). The binding is that equality, nothing more: proveAttested signs the
// record commitment, and proveDistinct / proveUnchanged recompute the same commitment from the
// values they count, so one 32-byte value ties the signature to the numbers compared. On such a
// pair, "only these changed" is also offered on a lab's own result forms (a lab re-test that
// replaces an earlier result, reissueOf), and a lab's copy can be used. "Different" stays on the
// holder-typed forms only (rule 4).
// SPDX-License-Identifier: Apache-2.0

import { base64urlnopad } from '@scure/base';
import { fieldSchemaId, type FieldSchema } from '../../../contract/src/field-schema';
import type { Claim } from '../../../contract/src/verify-claims';
import { SCHEMAS, type HeldFieldSet } from './field-set';
import { isTxHash } from './tx-hash-rule';
import { DISTINCT_SCHEMAS } from './marker-claims';
import { CLAIM_CHECK_PATH, compareAttested, type LabVerdict, type MadeClaim } from './claim-link';
import { keyBoundFingerprint } from './key-binding';
import type { AppKey } from '../i18n/app/en';

export type TwoKind = 'distinct' | 'unchanged';

/** The forms both claims are offered on: the holder-typed ones (marker-claims.ts DISTINCT_SCHEMAS). */
export const TWO_RECORD_FORMS: readonly string[] = DISTINCT_SCHEMAS;

export const twoRecordFormOffered = (schema: string | undefined): boolean =>
  !!schema && TWO_RECORD_FORMS.includes(schema) && !!SCHEMAS[schema];

/**
 * The forms "only these changed" is offered on when a lab signed both records: the holder-typed
 * ones, and a lab's own result forms, where a re-test that replaces an earlier result changes a
 * count or a call. Not a DNA mark (a seal, not a number), a viability result (test network only)
 * or a withdrawal. "Different" is never offered on these lab forms (marker-claims.ts rule 4).
 */
export const TWO_RECORD_LAB_FORMS: readonly string[] = [
  ...DISTINCT_SCHEMAS,
  'veilcore/schema/pathogen/v1',
  'veilcore/schema/genetic-match/v1',
  'veilcore/schema/lineage-check/v1',
  'veilcore/schema/variety-similarity/v1',
  'veilcore/schema/variety-identity/v1',
  'veilcore/schema/animal-parentage/v1',
];

/** Whether `kind` is offered on `schema`, for a pair a lab signed both of (`labSigned`) or not. */
export const twoKindOffered = (kind: TwoKind, schema: string | undefined, labSigned: boolean): boolean =>
  twoRecordFormOffered(schema) ||
  (kind === 'unchanged' && labSigned && !!schema && TWO_RECORD_LAB_FORMS.includes(schema) && !!SCHEMAS[schema]);

/**
 * A lab's own result form (not one a holder types in). "Only these changed" compares the 16
 * numbers only; what was tested (the sample, plant, target, method) is in each result's signed
 * statement, in the committed JSON, which the circuit doesn't compare. Two unrelated "not
 * detected" results would pass as "unchanged". So on these forms it is offered only for a lab's
 * re-test of its own earlier result about the same record (reissueOf: same key, same subject), a
 * link is read only when one key signed both, and the page says what it doesn't show
 * (app.tworec.not.sameSample).
 */
export const isLabForm = (schema: string | undefined): boolean =>
  !!schema && !twoRecordFormOffered(schema) && TWO_RECORD_LAB_FORMS.includes(schema) && !!SCHEMAS[schema];

/** One record's lab signature as a link names it: the same shape as a one-number claim's (claim-link.ts). */
export type TwoLabRef = NonNullable<MadeClaim['attested']>;

/** A claim about two records, kept on both (outside their fingerprints) and in its link. */
export type TwoClaim = {
  readonly kind: TwoKind;
  /** The claims contract it was made on. */
  readonly contract: string;
  readonly txId: string;
  readonly blockHeight?: number;
  readonly blockTime?: number;
  /** distinct: the first record's commitment; unchanged: the earlier record's. */
  readonly record: string;
  /** distinct: the other record's commitment; unchanged: the correction's. */
  readonly other: string;
  /** Each record's key binding: with its commitment, its dated proof code. */
  readonly keyBinding?: string;
  readonly otherKeyBinding?: string;
  /** The published form's document id ("veilcore/schema/potency/v1"). */
  readonly schema: string;
  /** unchanged: the slots the correction was allowed to change, in order. Published. */
  readonly mayChange?: readonly number[];
  /**
   * Link only, both or neither: each record's lab signature as published on Midnight
   * (proveAttested). Checked like the claim itself (compareTwoLab); never believed from the link.
   */
  readonly attestedFirst?: TwoLabRef;
  readonly attestedSecond?: TwoLabRef;
};

/**
 * A claim about two records as this browser keeps it on both: the claim, and which of this
 * holder's records it names first and second (`ids`). The ids stay here: never in a link.
 */
export type HeldTwoClaim = TwoClaim & { readonly ids: readonly [string, string] };

/** What this file needs of a record: its id, its proof code and its sealed numbers. */
export type PairRecord = {
  readonly id: string;
  readonly recordFingerprint?: string;
  readonly fieldSet?: Pick<HeldFieldSet, 'schema' | 'values'>;
  /** A lab's copy of its own result (records.ts StrainRecord.copy): offered only in a pair a lab signed both of. */
  readonly copy?: true;
  /** A lab's signature on the record's commitment (lab-attest.ts), and its proveAttested call. */
  readonly labSignature?: { readonly record: string; readonly key: string };
  readonly labOnChain?: { readonly contract: string; readonly txId: string };
  /** A lab result v2's statement (lab-result.ts): only what a re-test needs. */
  readonly labResult?: {
    readonly statement: {
      readonly subject: string;
      readonly tested: string;
      readonly replaces?: { readonly result: string; readonly reason: string };
    };
  };
};

/** A lab signed the record and its signature is on Midnight (proveAttested). */
export const labSignedOnChain = (r: PairRecord): boolean => !!r.labSignature && !!r.labOnChain;

/** Both records lab-signed, with their signatures on Midnight. */
export const labPair = (a: PairRecord, b: PairRecord): boolean => labSignedOnChain(a) && labSignedOnChain(b);

/** Why a claim about two records can't be made, as an app key and its values. */
export type TwoRefusal = { readonly key: AppKey; readonly vars?: Record<string, string> };

const valueAt = (r: PairRecord, slot: number): bigint | undefined => {
  const v = r.fieldSet?.values[slot];
  return v === null || v === undefined ? undefined : BigInt(v);
};

/** The form's slots, in order. */
export const formSlots = (schema: string): readonly { slot: number; path: string }[] =>
  (SCHEMAS[schema]?.slots ?? []).map((s) => ({ slot: s.slot, path: s.path }));

/** The slots the form compares for distinctness, and its threshold k. */
export const comparedOf = (schema: string): { readonly slots: readonly number[]; readonly k: number } => {
  const s = SCHEMAS[schema] as (FieldSchema & { k: number }) | undefined;
  return { slots: (s?.slots ?? []).filter((x) => x.comparable).map((x) => x.slot), k: s?.k ?? 0 };
};

/**
 * How many compared numbers differ, counting only numbers present in both: exactly what the
 * contract counts (veilcore-claims.compact checkDistinct). Never shown to anyone but the holder.
 */
export const differingCount = (a: PairRecord, b: PairRecord): number => {
  const schema = a.fieldSet?.schema ?? '';
  return comparedOf(schema).slots.filter((i) => {
    const x = valueAt(a, i);
    const y = valueAt(b, i);
    return x !== undefined && y !== undefined && x !== y;
  }).length;
};

/** The slots whose sealed value differs between the two, a number added or removed included. */
export const changedSlots = (a: PairRecord, b: PairRecord): readonly number[] =>
  Array.from({ length: 16 }, (_, i) => i).filter((i) => valueAt(a, i) !== valueAt(b, i));

const samePair = (a: PairRecord, b: PairRecord): boolean =>
  a.id === b.id || (!!a.recordFingerprint && a.recordFingerprint === b.recordFingerprint);

/**
 * The refusals both claims share: a form offered, numbers on both, two records, one form. A lab's
 * copy only in a pair a lab signed both of: its numbers are the lab's, so they are compared only
 * with the lab's signature in the link.
 */
const pairRefusal = (a: PairRecord, b: PairRecord, kind: TwoKind): TwoRefusal | undefined => {
  if (!a.fieldSet || !b.fieldSet) return { key: 'app.tworec.refuse.noNumbers' };
  const lab = labPair(a, b);
  if (!twoKindOffered(kind, a.fieldSet.schema, lab) || (!lab && (a.copy === true || b.copy === true)))
    return { key: 'app.tworec.refuse.notOffered' };
  if (samePair(a, b)) return { key: 'app.tworec.refuse.sameRecord' };
  if (a.fieldSet.schema !== b.fieldSet.schema) return { key: 'app.tworec.refuse.otherForm' };
  // A lab's result form: only the lab's re-test of its own earlier result (isLabForm). `a` is the
  // earlier record, `b` the re-test.
  if (isLabForm(a.fieldSet.schema) && reissueOf(b, [a, b])?.id !== a.id) return { key: 'app.tworec.refuse.notReissue' };
  return undefined;
};

/** Why "these two records are different" can't be proved, or undefined when it can. */
export const distinctRefusal = (a: PairRecord, b: PairRecord): TwoRefusal | undefined => {
  const why = pairRefusal(a, b, 'distinct');
  if (why) return why;
  const { k } = comparedOf(a.fieldSet!.schema);
  const n = differingCount(a, b);
  if (k < 1 || n < k) return { key: 'app.tworec.refuse.tooFew', vars: { n: String(n), k: String(k) } };
  return undefined;
};

/** The mask the contract takes: slot i may change when it is in `slots`. */
export const maskOf = (slots: readonly number[]): boolean[] => Array.from({ length: 16 }, (_, i) => slots.includes(i));

/** The slots a mask allows to change, in order. */
export const slotsOfMask = (mask: readonly boolean[]): number[] => mask.flatMap((b, i) => (b ? [i] : []));

/**
 * Whether a list of slots allowed to change says nothing: every slot the form describes is in it
 * (SPEC 4.5 check 8: the others are empty in every record, so equality there says nothing).
 */
export const maskSaysNothing = (schema: string, slots: readonly number[]): boolean => {
  const described = formSlots(schema).map((s) => s.slot);
  return slots.length >= 16 || described.every((i) => slots.includes(i));
};

/**
 * Why "a correction only changed what it says" can't be proved, or undefined when it can.
 * `original` is the earlier record, `corrected` the correction, `mayChange` the ticked slots.
 */
export const unchangedRefusal = (
  original: PairRecord,
  corrected: PairRecord,
  mayChange: readonly number[],
  words: (slot: number) => string = String,
): TwoRefusal | undefined => {
  const why = pairRefusal(original, corrected, 'unchanged');
  if (why) return why;
  const schema = original.fieldSet!.schema;
  if (maskSaysNothing(schema, mayChange)) return { key: 'app.tworec.refuse.saysNothing' };
  const undeclared = changedSlots(original, corrected).filter((i) => !mayChange.includes(i));
  if (undeclared.length > 0)
    return { key: 'app.tworec.refuse.undeclared', vars: { list: undeclared.map(words).join(', ') } };
  return undefined;
};

/**
 * SPEC 4.5 disclosure accounting, for a correction: what earlier claims already published about
 * the earlier record's numbers. Proving that every number outside the list is unchanged makes
 * each of those claims true of the correction as well, for every number left unticked. The ones
 * on ticked numbers don't carry over. Shown to the holder before anything is proved.
 */
export const carriedClaims = <C extends { readonly slot: number }>(
  earlier: readonly C[] | undefined,
  mayChange: readonly number[],
): C[] => (earlier ?? []).filter((c) => !mayChange.includes(c.slot));

/**
 * The earlier result a lab re-test replaces, when the holder holds both (SPEC 11.12 "Replacing",
 * the rule lab-result.ts replacedBy applies): the later result names the earlier one's code, the
 * same key signed both, about the same record, not tested earlier, as a re-test or correction,
 * under the same form, both signatures on Midnight. Undefined otherwise. The holder is then offered
 * "only these changed" with nothing more from the lab.
 */
export const reissueOf = <R extends PairRecord>(record: R, all: readonly R[]): R | undefined => {
  const s = record.labResult?.statement;
  const rep = s?.replaces;
  if (!s || !rep || (rep.reason !== 're-test' && rep.reason !== 'correction') || !labSignedOnChain(record))
    return undefined;
  return all.find(
    (o) =>
      o.id !== record.id &&
      labSignedOnChain(o) &&
      o.labSignature!.record === rep.result &&
      o.labSignature!.key === record.labSignature!.key &&
      o.labResult?.statement.subject === s.subject &&
      o.labResult.statement.tested <= s.tested &&
      // Two results naming each other replace neither (replacedBy).
      o.labResult.statement.replaces?.result !== record.labSignature!.record &&
      !!o.fieldSet &&
      o.fieldSet.schema === record.fieldSet?.schema,
  );
};

/** The other records a claim with this one can be about: the same form, numbers sealed, not this one. */
export const pairCandidates = <R extends PairRecord>(record: R, all: readonly R[], skip: (r: R) => boolean): R[] =>
  all.filter(
    (r) =>
      !samePair(record, r) &&
      !skip(r) &&
      !!r.fieldSet &&
      !!record.fieldSet &&
      r.fieldSet.schema === record.fieldSet.schema,
  );

// ---- the link: /check-claim#p=<base64url of {"v":1,...}> -------------------------------------

const HEX64 = /^[0-9a-f]{64}$/;

/** Only what a link carries: never this browser's record ids. */
const linkPart = (c: TwoClaim): TwoClaim => ({
  kind: c.kind,
  contract: c.contract,
  txId: c.txId,
  ...(c.blockHeight !== undefined ? { blockHeight: c.blockHeight } : {}),
  ...(c.blockTime !== undefined ? { blockTime: c.blockTime } : {}),
  record: c.record,
  other: c.other,
  ...(c.keyBinding ? { keyBinding: c.keyBinding } : {}),
  ...(c.otherKeyBinding ? { otherKeyBinding: c.otherKeyBinding } : {}),
  schema: c.schema,
  ...(c.mayChange ? { mayChange: [...c.mayChange] } : {}),
  ...(c.attestedFirst && c.attestedSecond
    ? { attestedFirst: labRefPart(c.attestedFirst), attestedSecond: labRefPart(c.attestedSecond) }
    : {}),
});

const labRefPart = (a: TwoLabRef): TwoLabRef => ({
  txId: a.txId,
  attester: a.attester,
  ...(a.about ? { about: a.about } : {}),
  ...(a.about && a.bindingSalt ? { bindingSalt: a.bindingSalt } : {}),
});

/** One record's lab signature from a link, checked for form only (as claim-link.ts reads `attested`). */
const readLabRef = (v: unknown): TwoLabRef | undefined => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return undefined;
  const a = v as Record<string, unknown>;
  if (
    !isTxHash(a.txId) ||
    typeof a.attester !== 'string' ||
    !/^[0-9a-f]{128}$/.test(a.attester) ||
    (a.about !== undefined && (typeof a.about !== 'string' || !HEX64.test(a.about))) ||
    (a.bindingSalt !== undefined &&
      (typeof a.bindingSalt !== 'string' || !HEX64.test(a.bindingSalt) || a.about === undefined))
  )
    return undefined;
  return {
    txId: a.txId,
    attester: a.attester,
    ...(typeof a.about === 'string' ? { about: a.about } : {}),
    ...(typeof a.bindingSalt === 'string' ? { bindingSalt: a.bindingSalt } : {}),
  };
};

export const twoClaimLink = (c: TwoClaim, origin: string): string =>
  `${origin}${CLAIM_CHECK_PATH}#p=${base64urlnopad.encode(new TextEncoder().encode(JSON.stringify({ v: 1, ...linkPart(c) })))}`;

/** Whether a check link's # part is a claim about two records. */
export const isTwoClaimHash = (hash: string): boolean => new URLSearchParams(hash.replace(/^#/, '')).has('p');

/** The claim a link describes, checked for form only; undefined when it can't be read. */
export const readTwoClaimLink = (hash: string): TwoClaim | undefined => {
  const p = new URLSearchParams(hash.replace(/^#/, '')).get('p');
  if (!p) return undefined;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(base64urlnopad.decode(p))) as Record<
      string,
      unknown
    >;
  } catch {
    return undefined;
  }
  if (typeof o !== 'object' || o === null || Array.isArray(o) || o.v !== 1) return undefined;
  const str = (k: string) => (typeof o[k] === 'string' ? o[k] : undefined);
  const kind = o.kind === 'distinct' || o.kind === 'unchanged' ? o.kind : undefined;
  const contract = str('contract');
  const txId = str('txId');
  const record = str('record');
  const other = str('other');
  const schema = str('schema');
  // The transaction by its hash only (tx-hash-rule.ts): anything else is refused here, never asked about.
  if (!kind || !contract || !HEX64.test(contract) || !isTxHash(txId)) return undefined;
  if (!record || !HEX64.test(record) || !other || !HEX64.test(other) || record === other) return undefined;
  // Both lab signatures, or neither: "a lab signed both" is the only lab statement this page makes.
  let attestedFirst: TwoLabRef | undefined;
  let attestedSecond: TwoLabRef | undefined;
  if (o.attestedFirst !== undefined || o.attestedSecond !== undefined) {
    attestedFirst = readLabRef(o.attestedFirst);
    attestedSecond = readLabRef(o.attestedSecond);
    if (!attestedFirst || !attestedSecond || attestedFirst.txId === attestedSecond.txId || attestedFirst.txId === txId)
      return undefined;
  }
  // Only a form this site offers these claims on: its words are the only ones the page can say.
  if (!schema || !twoKindOffered(kind, schema, !!attestedFirst)) return undefined;
  // On a lab's result form, only one key's re-test of its own result (isLabForm): one key signed both.
  if (isLabForm(schema) && attestedFirst?.attester !== attestedSecond?.attester) return undefined;
  const keyBinding = str('keyBinding');
  const otherKeyBinding = str('otherKeyBinding');
  if (keyBinding !== undefined && !HEX64.test(keyBinding)) return undefined;
  if (otherKeyBinding !== undefined && !HEX64.test(otherKeyBinding)) return undefined;
  let mayChange: number[] | undefined;
  if (kind === 'unchanged') {
    if (!Array.isArray(o.mayChange)) return undefined;
    const m = o.mayChange as unknown[];
    if (!m.every((i) => typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < 16)) return undefined;
    mayChange = [...new Set(m as number[])].sort((a, b) => a - b);
    if (mayChange.length !== m.length) return undefined;
  } else if (o.mayChange !== undefined) return undefined;
  return {
    kind,
    contract,
    txId,
    record,
    other,
    schema,
    ...(keyBinding ? { keyBinding } : {}),
    ...(otherKeyBinding ? { otherKeyBinding } : {}),
    ...(mayChange ? { mayChange } : {}),
    ...(attestedFirst && attestedSecond ? { attestedFirst, attestedSecond } : {}),
    ...(typeof o.blockHeight === 'number' ? { blockHeight: o.blockHeight } : {}),
    ...(typeof o.blockTime === 'number' ? { blockTime: o.blockTime } : {}),
  };
};

/** The proof codes the two records were dated under. */
export const datedCodesOf = (c: Pick<TwoClaim, 'record' | 'other' | 'keyBinding' | 'otherKeyBinding'>) => ({
  first: c.keyBinding ? keyBoundFingerprint(c.keyBinding, c.record) : c.record,
  second: c.otherKeyBinding ? keyBoundFingerprint(c.otherKeyBinding, c.other) : c.other,
});

export type TwoVerdict =
  | {
      readonly ok: true;
      readonly blockHeight?: number;
      readonly blockTime?: number;
      /** When the link names both records' lab signatures: each one checked (compareTwoLab), first then second. */
      readonly labs?: readonly [LabVerdict, LabVerdict];
    }
  /** `unreadable`: nothing found wrong, it just couldn't be read from Midnight (claim-link.ts ClaimVerdict). */
  | { readonly ok: false; readonly reason: string; readonly unreadable?: true };

const hex = (b: Uint8Array): string => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

/**
 * Compare what the claims contract recorded for one call with what the link says. Nothing in the
 * link is believed: the kind, both records in their order, the form (its id recomputed here from
 * the published document) and, for a correction, the exact list of numbers allowed to change.
 * A correction whose list covers every number the form describes says nothing and is refused
 * (SPEC 4.5 check 8), whatever the chain holds.
 */
export const compareTwoClaim = (
  link: TwoClaim,
  onChain: Pick<Claim, 'kind' | 'record' | 'other' | 'schema' | 'mayChange'>,
): TwoVerdict => {
  const schema = SCHEMAS[link.schema] as FieldSchema | undefined;
  if (!schema) return { ok: false, reason: 'The link names a schema this site doesn’t publish.' };
  if (onChain.kind !== link.kind) return { ok: false, reason: 'That transaction made a different kind of claim.' };
  if (hex(onChain.record) !== link.record || !onChain.other || hex(onChain.other) !== link.other)
    return { ok: false, reason: 'That claim is about different records.' };
  if (hex(onChain.schema) !== hex(fieldSchemaId(schema)))
    return { ok: false, reason: 'That claim was made under a different schema.' };
  if (link.kind === 'unchanged') {
    const onChainSlots = slotsOfMask(onChain.mayChange ?? []);
    if (onChainSlots.join(',') !== (link.mayChange ?? []).join(','))
      return { ok: false, reason: 'That claim allowed different numbers to change.' };
    if (maskSaysNothing(link.schema, onChainSlots))
      return { ok: false, reason: 'That claim allows every number to change, so it says nothing.' };
  }
  return { ok: true };
};

/** What the claims contract recorded for a proveAttested call, as compareAttested reads it. */
type AttestedOnChain = Parameters<typeof compareAttested>[1];

/**
 * The binding check for a lab-signed pair, made in the checker's browser: each proveAttested call
 * the link names is a laboratory signature on exactly the record commitment the two-record proof
 * published in that place (first on `record`, second on `other`), by the key the link names. A
 * signature on any other record, even the pair's other one, is refused: the commitment is what the
 * lab signed and what the circuit counted, so equality here is the whole binding.
 */
export const compareTwoLab = (
  link: Pick<TwoClaim, 'record' | 'other' | 'attestedFirst' | 'attestedSecond'>,
  first: AttestedOnChain,
  second: AttestedOnChain,
): readonly [LabVerdict, LabVerdict] => [compareTwoLabAt(link, 0, first), compareTwoLabAt(link, 1, second)];

/** The same for one of the two: 0 the first record (`record`), 1 the second (`other`). */
export const compareTwoLabAt = (
  link: Pick<TwoClaim, 'record' | 'other' | 'attestedFirst' | 'attestedSecond'>,
  which: 0 | 1,
  onChain: AttestedOnChain,
): LabVerdict =>
  which === 0
    ? compareAttested({ record: link.record, attested: link.attestedFirst }, onChain)
    : compareAttested({ record: link.other, attested: link.attestedSecond }, onChain);

/** Both lab signatures checked, so the page may say a lab signed both records' numbers. */
export const labsStand = (v: TwoVerdict | undefined): boolean => !!v?.ok && !!v.labs && v.labs[0].ok && v.labs[1].ok;

/**
 * The one lab verdict the page's top line goes by (components/verify/verdict.ts claimVerdict), as
 * a one-number claim's `lab`: the first signature that didn't check, else the first whose lab
 * withdrew its name or whose key two labs claim. Undefined when both stand with nothing to warn of.
 */
export const twoTopLab = (v: TwoVerdict | undefined): LabVerdict | undefined =>
  !v?.ok || !v.labs
    ? undefined
    : (v.labs.find((l) => !l.ok) ??
      v.labs.find((l) => l.ok && (l.signer?.kind === 'retracted' || l.signer?.kind === 'conflict')));

/** The two-record verdict as claimVerdict reads one: with the lab verdict its top line goes by. */
export const twoTopVerdict = (
  v: TwoVerdict | undefined,
): TwoVerdict | (TwoVerdict & { lab?: LabVerdict }) | undefined => (v?.ok && v.labs ? { ...v, lab: twoTopLab(v) } : v);

/** The contract circuit each claim calls. */
export const twoCircuit = (kind: TwoKind): 'proveDistinct' | 'proveUnchanged' =>
  kind === 'distinct' ? 'proveDistinct' : 'proveUnchanged';

/** A claim's status line: built and not yet run on mainnet, until its circuit's reviewed flag says it has. */
export const twoRecordStatusKey = (ranOnMainnet: boolean): AppKey =>
  ranOnMainnet ? 'app.tworec.status.ran' : 'app.tworec.status.notYet';
