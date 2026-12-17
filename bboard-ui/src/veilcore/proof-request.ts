// A proof request ("examiner request", docs/proof-request.md): someone other than the holder (an
// examining office, a buyer, a licensee) names the comparison and the threshold, and the holder
// proves exactly that, or declines. Contract v1, unchanged; everything here runs in the browser.
//
// Two routes, by what contract v1 can carry:
//
//   lab       On a laboratory's signed comparison (variety-similarity/v1, variety-identity/v1):
//             "this plant's lab-signed result is at most (or at least) X % similar to registered
//             variety N, on marker panel P". Three claims on the one lab-signed record: proveRange
//             on the percentage with the requester's own bound (a range claim takes its bound per
//             call, so the requester really sets the threshold), proveValue on the registration
//             number and proveValue on the panel. The lab's signature on that same record
//             (proveAttested) is already on Midnight; the link names it.
//   distinct  On two records a holder typed in (marker-claims.ts DISTINCT_SCHEMAS): "record R
//             differs from record S in at least k of the numbers the form compares". The requester
//             names S (by proof code) and the form; k is fixed inside the form's schema id, so the
//             requester can't set it. The numbers are the holder's own (two-record-claims.ts).
//
// The request is sealed as a document record kept on the requester's device only: its terms are
// the record's notes, also sealed as the one file "proof-request.json" (a document needs a file),
// so its Midnight date comes like any record's, from its proof code alone. The link the requester
// sends carries the sealed fields after the # (document-link.ts), so whoever opens it recomputes
// the proof code from them and looks up its date; nothing in a link is believed.
//
// How a proof is tied to the request, with no contract change (the plan's section A2):
//   1. every value the proof published equals the request's (the bound and its direction, the
//      registration number, the panel; or the form and the other record's proof code);
//   2. the request's date on Midnight (its batch anchor's block) comes before every claim's block;
//   3. on the lab route, the lab signature is on exactly the record the three claims name.
// The request is NOT an input to the circuits (v1 has no context field), so a proof made for one
// request also matches another with the same terms that is dated before it. The statement is
// still true; it just isn't pinned to one request inside the proof. The pages say so.
// SPDX-License-Identifier: Apache-2.0

import { base64urlnopad } from '@scure/base';
import { CLAIM_CHECK_PATH, readClaimLink, claimLink, type MadeClaim } from './claim-link';
import { comparedOf, datedCodesOf, readTwoClaimLink, twoClaimLink, type TwoClaim } from './two-record-claims';
import { DISTINCT_SCHEMAS } from './marker-claims';
import { DOCUMENT_PROFILE, validateDocumentFields } from './document-profile';
import { appRecordOfFields, type DocumentFields } from './document-link';
import { fingerprintRecord } from './commitment';
import type { AppKey } from '../i18n/app/en';

export const REQUEST_PROOF_PATH = '/request-proof';
export const ANSWER_REQUEST_PATH = '/answer-request';
/** The request's terms, as the one file its document record seals. */
export const REQUEST_FILE = 'proof-request.json';
export const REQUEST_KIND = 'veilcore-proof-request';

export const SIMILARITY_SCHEMA = 'veilcore/schema/variety-similarity/v1';
export const IDENTITY_SCHEMA = 'veilcore/schema/variety-identity/v1';

/** Where each lab form keeps the percentage, the registration number and the panel, and its panel codes. */
export const LAB_FORMS: Readonly<
  Record<
    string,
    { readonly pct: number; readonly variety: number; readonly panel: number; readonly panels: readonly string[] }
  >
> = {
  [SIMILARITY_SCHEMA]: { pct: 0, variety: 4, panel: 5, panels: ['1', '2', '0'] },
  [IDENTITY_SCHEMA]: { pct: 0, variety: 3, panel: 4, panels: ['1', '2', '3', '0'] },
};

export type Op = 'at-most' | 'at-least';

type Asker = {
  readonly kind: typeof REQUEST_KIND;
  readonly v: 1;
  /** Who asks, in their own words: shown as theirs, never checked. */
  readonly by: string;
  readonly org: string;
  /** 32 random bytes: two requests with the same terms are still two records. */
  readonly nonce: string;
};

export type LabRequest = Asker & {
  readonly route: 'lab';
  readonly schema: string;
  readonly op: Op;
  /** The percentage times 100, as the form stores it (90 % is "9000"). */
  readonly bound: string;
  /** The registration or certificate number, digits only, as the form stores it. */
  readonly variety: string;
  /** The panel's code on the form ("1" BARCSoySNP6K, …). */
  readonly panel: string;
};

export type DistinctRequest = Asker & {
  readonly route: 'distinct';
  readonly schema: string;
  /** The proof code of the record to compare with: chosen by the requester. */
  readonly against: string;
  /** The proof code of the holder's record to compare, when the requester names it. */
  readonly record?: string;
};

export type ProofRequest = LabRequest | DistinctRequest;

const HEX64 = /^[0-9a-f]{64}$/;
const DIGITS = /^[1-9]\d{0,17}$/;
const PANEL = /^\d$/;
const BOUND = /^(?:[1-9]\d{0,4}|0)$/;
const LINE_MAX = 120;

const lineOk = (s: unknown, required: boolean): s is string =>
  typeof s === 'string' &&
  s === s.trim() &&
  Array.from(s).length <= LINE_MAX &&
  !/[\p{Cc}\p{Cf}\u2028\u2029]/u.test(s) &&
  (!required || s.length > 0);

/** What is wrong with a request's terms, as a key for the page, or undefined. */
export const requestProblem = (r: ProofRequest): AppKey | undefined => {
  if (!lineOk(r.by, true)) return 'app.req.bad.by';
  if (!lineOk(r.org, false)) return 'app.req.bad.org';
  if (!HEX64.test(r.nonce)) return 'app.req.bad.link';
  if (r.route === 'lab') {
    const f = LAB_FORMS[r.schema];
    if (!f) return 'app.req.bad.link';
    if (r.op !== 'at-most' && r.op !== 'at-least') return 'app.req.bad.link';
    if (!BOUND.test(r.bound)) return 'app.req.bad.bound';
    const b = Number(r.bound);
    // "At most 100 %" and "at least 0 %" say nothing: refused, as the prove panel refuses "at least 0".
    if (b > 10000 || (r.op === 'at-most' && b >= 10000) || (r.op === 'at-least' && b <= 0)) return 'app.req.bad.bound';
    if (!DIGITS.test(r.variety)) return 'app.req.bad.variety';
    if (!PANEL.test(r.panel) || !f.panels.includes(r.panel)) return 'app.req.bad.link';
    return undefined;
  }
  if (r.route === 'distinct') {
    if (!DISTINCT_SCHEMAS.includes(r.schema)) return 'app.req.bad.link';
    if (!HEX64.test(r.against)) return 'app.req.bad.against';
    if (r.record !== undefined && (!HEX64.test(r.record) || r.record === r.against)) return 'app.req.bad.record';
    return undefined;
  }
  return 'app.req.bad.link';
};

/** The request as sealed: one JSON text with its keys in a fixed order, so it reads back to the same bytes. */
export const requestText = (r: ProofRequest): string =>
  r.route === 'lab'
    ? JSON.stringify({
        kind: REQUEST_KIND,
        v: 1,
        route: 'lab',
        schema: r.schema,
        op: r.op,
        bound: r.bound,
        variety: r.variety,
        panel: r.panel,
        by: r.by,
        org: r.org,
        nonce: r.nonce,
      })
    : JSON.stringify({
        kind: REQUEST_KIND,
        v: 1,
        route: 'distinct',
        schema: r.schema,
        against: r.against,
        ...(r.record !== undefined ? { record: r.record } : {}),
        by: r.by,
        org: r.org,
        nonce: r.nonce,
      });

/** The request a sealed text holds, only when it is exactly the text this site would seal for it. */
export const readRequestText = (text: string): ProofRequest | undefined => {
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return undefined;
  }
  if (typeof o !== 'object' || o === null || o.kind !== REQUEST_KIND || o.v !== 1) return undefined;
  const s = (k: string) => (typeof o[k] === 'string' ? o[k] : '');
  const base = {
    kind: REQUEST_KIND as typeof REQUEST_KIND,
    v: 1 as const,
    by: s('by'),
    org: s('org'),
    nonce: s('nonce'),
  };
  const r: ProofRequest | undefined =
    o.route === 'lab'
      ? {
          ...base,
          route: 'lab',
          schema: s('schema'),
          op: s('op') as Op,
          bound: s('bound'),
          variety: s('variety'),
          panel: s('panel'),
        }
      : o.route === 'distinct'
        ? {
            ...base,
            route: 'distinct',
            schema: s('schema'),
            against: s('against'),
            ...(o.record !== undefined ? { record: typeof o.record === 'string' ? o.record : '' } : {}),
          }
        : undefined;
  if (!r || requestProblem(r) || requestText(r) !== text) return undefined;
  return r;
};

const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const utf8 = (s: string) => new TextEncoder().encode(s);
const sha256 = async (s: string): Promise<string> => hex(await crypto.subtle.digest('SHA-256', utf8(s)));

/** What sealDocumentRecord (seal-record.ts) is given for a request: kept on this device only. */
export const requestSealInput = async (r: ProofRequest, title: string) => {
  const problem = requestProblem(r);
  if (problem) throw new Error(problem);
  const text = requestText(r);
  return {
    deviceOnly: true,
    title,
    type: 'other' as const,
    issuer: r.org,
    reference: '',
    issued: '',
    files: [{ name: REQUEST_FILE, sha256: await sha256(text), size: utf8(text).length }],
    about: [],
    holder: r.by,
    notes: text,
  };
};

/** A record that is a proof request, by its sealed file (records.ts shape). */
export const isRequestRecord = (r: {
  readonly notes?: string;
  readonly document?: { readonly files?: readonly { readonly name: string }[] };
}): boolean => r.document?.files?.length === 1 && r.document.files[0].name === REQUEST_FILE && !!r.notes;

const encode = (o: unknown) => base64urlnopad.encode(utf8(JSON.stringify(o)));
const decode = (s: string): unknown =>
  JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(base64urlnopad.decode(s)));

/** The most a request or answer link may carry after its #, in characters. */
export const REQUEST_LINK_MAX = 20_000;

/** The link the requester sends the holder: the request's sealed fields after the #. */
export const requestLink = (fields: DocumentFields, origin: string): string =>
  `${origin}${ANSWER_REQUEST_PATH}#q=${encode({ v: 1, f: fields })}`;

export type ReadRequest = {
  readonly fields: DocumentFields;
  readonly request: ProofRequest;
  /** The request record's proof code, recomputed here from its sealed fields: its date is looked up by it. */
  readonly code: string;
};

/**
 * A request's sealed fields, checked: a document record under the profile, its one file the
 * terms in its notes byte for byte, the terms well formed, and the name and organisation on the
 * record the ones in the terms. Its proof code is recomputed here. Undefined for anything else.
 */
export const readRequestFields = async (raw: unknown): Promise<ReadRequest | undefined> => {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const f = raw as Record<string, unknown>;
  if (f.profile !== DOCUMENT_PROFILE || validateDocumentFields(f).length) return undefined;
  const fields = f as unknown as DocumentFields;
  if (fields.type !== 'other' || fields.files.length !== 1 || fields.about.length !== 0) return undefined;
  if (fields.fieldSchema !== undefined) return undefined;
  const file = fields.files[0];
  const request = readRequestText(fields.notes);
  if (!request || file.name !== REQUEST_FILE) return undefined;
  if (file.sha256 !== (await sha256(fields.notes)) || file.size !== utf8(fields.notes).length) return undefined;
  if (fields.holder !== request.by || fields.issuer !== request.org) return undefined;
  return { fields, request, code: await fingerprintRecord(appRecordOfFields(fields)) };
};

/** The request a link to /answer-request carries (#q=…), checked; undefined when it can't be read. */
export const readRequestLink = async (hash: string): Promise<ReadRequest | undefined> => {
  const q = new URLSearchParams(hash.replace(/^#/, '')).get('q');
  if (!q || q.length > REQUEST_LINK_MAX) return undefined;
  try {
    const o = decode(q) as { v?: unknown; f?: unknown };
    if (typeof o !== 'object' || o === null || o.v !== 1) return undefined;
    return await readRequestFields(o.f);
  } catch {
    return undefined;
  }
};

// ---- the answer ---------------------------------------------------------------------------

/** What the holder proved for a request: the three lab-route claims, or one claim about two records. */
export type Answer =
  | { readonly route: 'lab'; readonly claims: readonly [MadeClaim, MadeClaim, MadeClaim] }
  | { readonly route: 'distinct'; readonly two: TwoClaim };

/** The check link for an answer: the request's sealed fields, and the claims, after the #. */
export const answerLink = (fields: DocumentFields, a: Answer, origin: string): string => {
  // Each part exactly as its own check link carries it, so it is read back the same way.
  // One claim per number: a claim's own `more` never rides along (readAnswerLink refuses it).
  const parts =
    a.route === 'lab'
      ? {
          c: a.claims.map(({ more: _more, ...c }) => {
            void _more;
            return JSON.parse(atobUrl(claimLink(c, '').split('#c=')[1])) as unknown;
          }),
        }
      : { p: JSON.parse(atobUrl(twoClaimLink(a.two, '').split('#p=')[1])) as unknown };
  return `${origin}${CLAIM_CHECK_PATH}#a=${encode({ v: 1, f: fields, ...parts })}`;
};

const atobUrl = (s: string): string => new TextDecoder().decode(base64urlnopad.decode(s));

/** Whether a check link's # part is an answer to a request. */
export const isAnswerHash = (hash: string): boolean => new URLSearchParams(hash.replace(/^#/, '')).has('a');

export type ReadAnswer = ReadRequest & { readonly answer: Answer };

/**
 * An answer link (/check-claim#a=…): the request, read as on the holder's page, and each claim
 * read exactly as its own check link would be (claim-link.ts readClaimLink, two-record-claims.ts
 * readTwoClaimLink). Undefined when any part can't be read.
 */
export const readAnswerLink = async (hash: string): Promise<ReadAnswer | undefined> => {
  const a = new URLSearchParams(hash.replace(/^#/, '')).get('a');
  if (!a || a.length > REQUEST_LINK_MAX) return undefined;
  let o: { v?: unknown; f?: unknown; c?: unknown; p?: unknown };
  try {
    o = decode(a) as typeof o;
  } catch {
    return undefined;
  }
  if (typeof o !== 'object' || o === null || o.v !== 1) return undefined;
  const req = await readRequestFields(o.f);
  if (!req) return undefined;
  if (req.request.route === 'lab') {
    if (!Array.isArray(o.c) || o.c.length !== 3 || o.p !== undefined) return undefined;
    const claims = o.c.map((c) => readClaimLink(`#c=${encode(c)}`));
    if (claims.some((c) => !c || c.more)) return undefined;
    return { ...req, answer: { route: 'lab', claims: claims as unknown as [MadeClaim, MadeClaim, MadeClaim] } };
  }
  if (o.c !== undefined || o.p === undefined) return undefined;
  const two = readTwoClaimLink(`#p=${encode(o.p)}`);
  return two ? { ...req, answer: { route: 'distinct', two } } : undefined;
};

/** One step of the lab route: which number, which way, and the bound (as stored). */
export type Step = {
  readonly slot: number;
  readonly how: Op | 'exactly';
  readonly bound?: bigint;
  readonly value?: string;
};

/** The three claims a lab-route request asks for, in the order the answer carries them. */
export const labSteps = (r: LabRequest): readonly [Step, Step, Step] => {
  const f = LAB_FORMS[r.schema];
  return [
    { slot: f.pct, how: r.op, bound: BigInt(r.bound) },
    { slot: f.variety, how: 'exactly', value: r.variety },
    { slot: f.panel, how: 'exactly', value: r.panel },
  ];
};

/** Whether a claim is exactly one step: the same number, the same direction and bound, or the same value. */
export const claimIsStep = (c: Pick<MadeClaim, 'kind' | 'slot' | 'op' | 'bound' | 'value'>, s: Step): boolean =>
  c.slot === s.slot &&
  (s.how === 'exactly'
    ? c.kind === 'value' && c.value === s.value
    : c.kind === 'range' && c.op === s.how && c.bound === s.bound?.toString());

export type Match = { readonly ok: true } | { readonly ok: false; readonly key: AppKey };

/**
 * Whether what the answer says it proved is exactly what the request asks: every published value
 * equal to the request's, all three lab-route claims on one record under the requested form on
 * one claims contract, and the lab's signature named on it. The chain is not read here: each
 * claim is checked against Midnight on its own (chain/claim-check.ts), and the page needs both.
 */
export const matchesRequest = (r: ProofRequest, a: Answer): Match => {
  if (r.route !== a.route) return { ok: false, key: 'app.req.why.route' };
  if (r.route === 'lab' && a.route === 'lab') {
    const [first] = a.claims;
    const same = a.claims.every(
      (c) =>
        c.record === first.record &&
        c.contract === first.contract &&
        c.schema === first.schema &&
        (c.keyBinding ?? '') === (first.keyBinding ?? ''),
    );
    if (!same) return { ok: false, key: 'app.req.why.oneRecord' };
    if (new Set(a.claims.map((c) => c.txId)).size !== 3) return { ok: false, key: 'app.req.why.oneRecord' };
    if (first.schema !== r.schema) return { ok: false, key: 'app.req.why.form' };
    const steps = labSteps(r);
    if (!claimIsStep(a.claims[0], steps[0])) return { ok: false, key: 'app.req.why.bound' };
    if (!claimIsStep(a.claims[1], steps[1])) return { ok: false, key: 'app.req.why.variety' };
    if (!claimIsStep(a.claims[2], steps[2])) return { ok: false, key: 'app.req.why.panel' };
    if (!first.attested) return { ok: false, key: 'app.req.why.noLab' };
    return { ok: true };
  }
  if (r.route === 'distinct' && a.route === 'distinct') {
    const two = a.two;
    if (two.kind !== 'distinct') return { ok: false, key: 'app.req.why.route' };
    if (two.schema !== r.schema) return { ok: false, key: 'app.req.why.form' };
    const codes = datedCodesOf(two);
    if (codes.second !== r.against) return { ok: false, key: 'app.req.why.against' };
    if (r.record !== undefined && codes.first !== r.record) return { ok: false, key: 'app.req.why.record' };
    return { ok: true };
  }
  return { ok: false, key: 'app.req.why.route' };
};

/** A block on Midnight, as a checked date or a checked claim gives it. */
export type At = { readonly blockHeight?: number; readonly blockTime?: number };

/**
 * Whether the request was dated on Midnight before every proof: by block height where both have
 * one, else by block time; strictly before (the same block is not "before"). `unknown` until the
 * request's date and every proof's block have been read.
 */
export const requestOrder = (
  request: At | undefined,
  proofs: readonly (At | undefined)[],
): 'before' | 'not-before' | 'unknown' => {
  if (!request || proofs.length === 0) return 'unknown';
  let unknown = false;
  for (const p of proofs) {
    if (!p) {
      unknown = true;
      continue;
    }
    if (request.blockHeight !== undefined && p.blockHeight !== undefined) {
      if (!(p.blockHeight > request.blockHeight)) return 'not-before';
    } else if (request.blockTime !== undefined && p.blockTime !== undefined) {
      if (!(p.blockTime > request.blockTime)) return 'not-before';
    } else unknown = true;
  }
  return unknown ? 'unknown' : 'before';
};

/** The k a distinct request's form fixes (the requester can't set it). */
export const distinctK = (schema: string): number => comparedOf(schema).k;

/** Whether a held number meets a lab-route request's bound. */
export const meetsRequest = (r: LabRequest, sealed: string | null | undefined): boolean => {
  if (sealed === null || sealed === undefined || !/^\d+$/.test(sealed)) return false;
  const v = BigInt(sealed);
  const b = BigInt(r.bound);
  return r.op === 'at-most' ? v <= b : v >= b;
};

/** The percentage as the requester typed it, from the stored bound ("9000" → "90", "9437" → "94.37"). */
export const percentOf = (stored: string): string => {
  const n = Number(stored);
  return (n / 100).toFixed(2).replace(/\.?0+$/, '');
};

/** A typed percentage as the form stores it, or undefined: at most two decimals, 0 to 100. */
export const storedPercent = (typed: string): string | undefined => {
  const v = typed.trim().replace(',', '.');
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(v)) return undefined;
  const [w, d = ''] = v.split('.');
  const n = Number(w) * 100 + Number(d.padEnd(2, '0'));
  return n > 10000 ? undefined : String(n);
};

/** A fresh request nonce: 32 random bytes. */
export const newRequestNonce = (): string => hex(crypto.getRandomValues(new Uint8Array(32)).buffer);

export const PANEL_KEYS: Readonly<Record<string, AppKey>> = {
  '1': 'app.req.panel.1',
  '2': 'app.req.panel.2',
  '3': 'app.req.panel.3',
  '0': 'app.req.panel.0',
};

// ---- the check page's one line ----------------------------------------------------------------

/** One claim's answer from Midnight, as chain/claim-check.ts gives it (a ClaimVerdict or TwoVerdict). */
type ChainAnswer =
  | {
      readonly ok: true;
      readonly blockHeight?: number;
      readonly blockTime?: number;
      readonly lab?: { readonly ok: boolean; readonly signer?: { readonly kind: string } };
    }
  | { readonly ok: false; readonly reason: string; readonly unreadable?: true };

export type AnswerTop = { readonly tone: 'ok' | 'wait' | 'warn' | 'fail'; readonly key: AppKey };

/**
 * The one line at the top of an answer's check page, never kinder than the parts below it:
 * green only when the proof says exactly what the request asks, every claim checked on Midnight,
 * the lab's signature checked (lab route), the request's date checked, and that date is before
 * every claim's block. What Midnight contradicts, a mismatch, or a request dated after the proof
 * fails; what couldn't be read yet is said as that, never as a failure.
 */
export const answerTop = (o: {
  readonly route: ProofRequest['route'];
  readonly match: Match;
  /** Each claim's answer, in the link's order; undefined while it is being read. */
  readonly verdicts: readonly (ChainAnswer | undefined)[];
  /** The request record's date (verify/verdict.ts NamedRecordDate). */
  readonly requestDate: 'checking' | 'dated' | 'unconfirmed' | 'failed';
  readonly order: 'before' | 'not-before' | 'unknown';
  /**
   * How far the signing key is known to be a lab's (attesters.ts labIdentity, on the binding the
   * registry ties to it; docs/lab-identity-levels.md). Undefined when no lab is tied to the key.
   */
  readonly labLevel?: string;
}): AnswerTop => {
  if (!o.match.ok) return { tone: 'fail', key: 'app.req.check.v.mismatch' };
  if (o.verdicts.some((v) => v && !v.ok && !v.unreadable)) return { tone: 'fail', key: 'app.req.check.v.failed' };
  if (o.order === 'not-before') return { tone: 'fail', key: 'app.req.check.v.after' };
  if (o.requestDate === 'failed') return { tone: 'fail', key: 'app.req.check.v.requestDate' };
  const first = o.verdicts[0];
  if (o.route === 'lab' && first?.ok && first.lab && !first.lab.ok) return { tone: 'fail', key: 'app.req.check.v.lab' };
  if (o.verdicts.some((v) => !v) || o.requestDate === 'checking')
    return { tone: 'wait', key: 'app.req.check.v.checking' };
  if (o.verdicts.some((v) => v && !v.ok)) return { tone: 'warn', key: 'app.req.check.v.unreadable' };
  if (o.route === 'lab' && (!first?.ok || !first.lab)) return { tone: 'fail', key: 'app.req.check.v.lab' };
  if (
    o.route === 'lab' &&
    first?.ok &&
    (first.lab?.signer?.kind === 'retracted' || first.lab?.signer?.kind === 'conflict')
  )
    return { tone: 'warn', key: 'app.req.check.v.labWho' };
  if (o.requestDate !== 'dated') return { tone: 'warn', key: 'app.req.check.v.undated' };
  if (o.order !== 'before') return { tone: 'wait', key: 'app.req.check.v.checking' };
  // Green only for a key verified against a public listing (docs/lab-identity-levels.md: "green
  // only for the listing"). Anyone can register a key with any name and post a binding, so every
  // lower level is amber and is worded as a key, never as "a lab signed".
  if (o.route === 'lab') {
    if (!labBound(first)) return { tone: 'warn', key: 'app.req.check.v.labUnnamed' };
    if (o.labLevel === 'website') return { tone: 'warn', key: 'app.req.check.v.labWebsite' };
    if (!labVerified(o.labLevel)) return { tone: 'warn', key: 'app.req.check.v.labNotVerified' };
  }
  return { tone: 'ok', key: 'app.req.check.v.ok' };
};

/** Whether the registry ties one key binding to the key that signed (claim-link.ts LabSigner `bound`). */
export const labBound = (first: ChainAnswer | undefined): boolean =>
  !!first?.ok && !!first.lab?.ok && first.lab.signer?.kind === 'bound';

/** The one level that may be called "a lab": a current match to a public listing. */
export const labVerified = (level: string | undefined): boolean => level === 'listing';

const KEY_ONLY: readonly AppKey[] = [
  'app.req.check.v.labUnnamed',
  'app.req.check.v.labNotVerified',
  'app.req.check.v.labWebsite',
];

/**
 * What the page and the summary may say was proved: `proved` only under a green line; `key-only`
 * when everything checked but the signing key isn't verified as a lab's (said as "signed by a key
 * calling itself …", with the warning); otherwise nothing is listed as proved, only what was checked and what failed.
 */
export type AnswerState = 'proved' | 'key-only' | 'checking' | 'not-proved';
export const answerState = (top: AnswerTop): AnswerState =>
  top.tone === 'ok'
    ? 'proved'
    : KEY_ONLY.includes(top.key)
      ? 'key-only'
      : top.tone === 'wait'
        ? 'checking'
        : 'not-proved';

/** The sentence that says what was proved: "a lab signed" only for a key verified against a public listing. */
export const leadKey = (r: ProofRequest, named: boolean): AppKey =>
  r.route === 'distinct'
    ? 'app.req.check.lead.distinct'
    : r.schema === IDENTITY_SCHEMA
      ? named
        ? 'app.req.check.lead.identity'
        : 'app.req.check.lead.identityKey'
      : named
        ? 'app.req.check.lead.similarity'
        : 'app.req.check.lead.similarityKey';

/** One line of "What was checked", as the page and the summary both say it. */
export type CheckLine = { readonly name: string; readonly state: 'ok' | 'fail' | 'wait'; readonly text: string };
export const CHECK_MARK: Readonly<Record<CheckLine['state'], string>> = { ok: '✓', fail: '✗', wait: '…' };

/**
 * The summary's two lists. "What is proved" holds the lead sentence only when it was proved
 * (`proved`, or `key-only` with its key-worded lead); in every other state it is empty and the
 * summary says so. "What was checked" always lists every check with its mark, passed or failed.
 * No summary is offered while the page is still checking.
 */
export const summaryLists = (
  state: AnswerState,
  lead: string,
  checks: readonly CheckLine[],
): { readonly offered: boolean; readonly proved: readonly string[]; readonly checked: readonly string[] } => ({
  offered: state !== 'checking',
  proved: state === 'proved' || state === 'key-only' ? [lead] : [],
  checked: checks.map((c) => `${CHECK_MARK[c.state]} ${c.text}`),
});
