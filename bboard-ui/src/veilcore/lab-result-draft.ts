// What a lab types for one result, turned into what it signs (lab-result.ts). The form keeps
// text as typed; this tidies only what has one meaning (a proof code's case, a check link around
// it, a FASTA header) and leaves the statement's own check to refuse anything else.
// SPDX-License-Identifier: Apache-2.0

import { numbersOf, type TypedNumbers } from './field-set';
import { readProofCode } from './proof-code-qr';
import { VIABILITY_RESULTS_ENABLED } from '../config/network';
import {
  DECIMAL,
  THOUSANDS_LOOKALIKE,
  LAB_RESULT_FORMAT,
  checkedStatement,
  isFutureDate,
  newMarkOpening,
  problemOf,
  sequenceOk,
  tidySequence,
  LabResultProblem,
  type LabResultInput,
  type LabResultStatement,
  type MarkOpening,
  type ProblemCode,
  type ReplaceReason,
  type ResultKind,
  type ViabilityResult,
  type ViabilityStage,
} from './lab-result';

export type YesNo = '' | 'yes' | 'no';

export type ResultDraft = {
  readonly kind: ResultKind;
  readonly title: string;
  readonly subject: string;
  readonly sampleId: string;
  readonly accession: string;
  readonly method: string;
  readonly methodVersion: string;
  readonly panel: string;
  readonly panelVersion: string;
  readonly tested: string;
  readonly received: string;
  readonly qc: readonly { readonly name: string; readonly value: string }[];
  readonly form: string;
  readonly typed: TypedNumbers;
  readonly target: string;
  readonly sampleType: string;
  readonly detected: YesNo;
  readonly ct: string;
  readonly other: string;
  readonly otherSampleId: string;
  readonly matches: YesNo;
  readonly compared: string;
  readonly differing: string;
  readonly parent1: string;
  readonly parent2: string;
  readonly consistent: YesNo;
  readonly conflicts1: string;
  readonly conflicts2: string;
  readonly sequence: string;
  readonly markLabel: string;
  readonly found: YesNo;
  readonly replaces: string;
  readonly reason: ReplaceReason | '';
  // A viability result (lab-result.ts ViabilityResult): a sample before or after a kill step.
  readonly batch: string;
  readonly stage: ViabilityStage | '';
  readonly killStep: string;
  /** An after-sample's before-sample result: its code, or a check link ending in it. */
  readonly before: string;
  readonly strain: string;
  readonly sampled: string;
  /** What the test recovers (kept apart from a pathogen test's target, which starts as HLVd). */
  readonly recovers: string;
  readonly portion: string;
  readonly cultures: readonly { readonly medium: string; readonly time: string; readonly temperature: string }[];
  readonly lodValue: string;
  readonly lodUnit: string;
  readonly countValue: string;
  readonly countUnit: string;
  readonly positive: string;
  readonly positiveGrew: YesNo;
  /** 'not-run' when the lab ran no negative control. */
  readonly negativeGrew: YesNo | 'not-run';
};

/** Today on the lab's own calendar, YYYY-MM-DD (not UTC: an evening in the Americas is still today). */
export const today = (d = new Date()): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const emptyDraft = (kind: ResultKind = 'pathogen'): ResultDraft => ({
  kind,
  title: '',
  subject: '',
  sampleId: '',
  accession: '',
  method: '',
  methodVersion: '',
  panel: '',
  panelVersion: '',
  tested: today(),
  received: '',
  qc: [],
  form: '',
  typed: {},
  target: kind === 'pathogen' ? 'HLVd' : '',
  sampleType: '',
  detected: '',
  ct: '',
  other: '',
  otherSampleId: '',
  matches: '',
  compared: '',
  differing: '',
  parent1: '',
  parent2: '',
  consistent: '',
  conflicts1: '',
  conflicts2: '',
  sequence: '',
  markLabel: '',
  found: '',
  replaces: '',
  reason: '',
  batch: '',
  stage: '',
  killStep: '',
  before: '',
  strain: '',
  sampled: '',
  recovers: '',
  portion: '',
  cultures: [{ medium: '', time: '', temperature: '' }],
  lodValue: '',
  lodUnit: '',
  countValue: '',
  countUnit: '',
  positive: '',
  positiveGrew: '',
  negativeGrew: '',
});

/**
 * A proof code as pasted, typed or scanned: 64 hex in any case, alone; the record page's QR text
 * (`VCP…`, its check passed); or a check link, read for its `fp` or its one code
 * (proof-code-qr.ts). A cell holding two codes, or a code inside other text, is not read: a result
 * signed about the wrong record (or with one parent of two) can't be unsigned.
 */
export const proofCodeOf = (v: string): string | undefined => {
  const r = readProofCode(v);
  return r.ok ? r.code : undefined;
};

const bad = (code: ProblemCode, message: string): never => {
  throw new LabResultProblem(code, message);
};

const count = (v: string): number | undefined => {
  const t = v.trim();
  if (!t) return undefined;
  if (!/^\d{1,10}$/.test(t)) bad('counts', 'Counts are whole numbers.');
  return Number(t);
};

const call = (v: YesNo, code: ProblemCode = 'result'): boolean => {
  if (v === '') bad(code, 'Choose the result.');
  return v === 'yes';
};

const code = (v: string, c: ProblemCode): string => proofCodeOf(v) ?? bad(c, 'A proof code is 64 hex characters.');

/**
 * A number as typed, refused unless it is a plain decimal: digits, and a point only before the
 * decimals. Nothing is tidied or guessed: "1,000" may be a thousand or one, "0,5" a half, and
 * "1.000" a thousand to a lab in Germany or France. A whole number followed by exactly three
 * decimals ("1.000", "4.300") reads either way, so it is refused too, and the message says how to
 * type each (SPEC 11.12: a value in any other form is refused, never tidied).
 */
const decimal = (v: string, c: 'lodNumber' | 'countNumber'): string => {
  const t = v.trim();
  if (t === '') return t;
  if (!DECIMAL.test(t) || THOUSANDS_LOOKALIKE.test(t))
    bad(
      c,
      'Type a plain number: digits, with a point only before decimals (1000, 0.5). No commas, spaces or thousands points.',
    );
  return t;
};

const viability = (d: ResultDraft): ViabilityResult => {
  const stage: ViabilityStage =
    d.stage || bad('stage', 'Say whether the sample was taken before or after the kill step.');
  const after = stage === 'after';
  // A run whose controls failed isn't signed: say so here, before anything else is checked.
  if (d.positiveGrew === 'no' || d.negativeGrew === 'yes')
    bad('controls', 'A run whose positive control didn’t grow, or whose negative control did, isn’t signed.');
  if (d.positiveGrew === '') bad('controls', 'Say whether the positive control grew.');
  if (d.negativeGrew === '') bad('controls', 'Say whether a negative control was run.');
  const cultures = d.cultures
    .map((c) => ({ medium: c.medium.trim(), time: c.time.trim(), temperature: c.temperature.trim() }))
    .filter((c) => c.medium || c.time || c.temperature);
  const lod = decimal(d.lodValue, 'lodNumber');
  // A count only when some were recovered, and optional then (enrichment gives none); none
  // recovered is below the limit of detection, never 0.
  const some = call(d.detected);
  const count = some ? decimal(d.countValue, 'countNumber') : '';
  if (count && !d.countUnit.trim()) bad('count', 'Give the count’s unit.');
  // A unit typed with no count is not dropped without a word: the lab may have meant to give one.
  if (some && !count && d.countUnit.trim()) bad('countUnitAlone', 'Type the count, or clear its unit.');
  return {
    batch: d.batch.trim(),
    stage,
    ...(after ? { killStep: d.killStep.trim() } : {}),
    ...(after && d.before.trim() ? { before: code(d.before, 'before') } : {}),
    strain: code(d.strain, 'strain'),
    sampled: d.sampled.trim(),
    target: d.recovers.trim(),
    portion: d.portion.trim(),
    cultures,
    lod: { value: lod, unit: d.lodUnit.trim() },
    detected: some,
    ...(count ? { count: { value: count, unit: d.countUnit.trim() } } : {}),
    controls: {
      positive: d.positive.trim(),
      positiveGrew: true,
      ...(d.negativeGrew === 'no' ? { negativeGrew: false } : {}),
    },
  };
};

/**
 * The input to sign for a draft, and, for a DNA mark, the opening the lab must keep. Throws a
 * LabResultProblem naming the field to fix.
 */
export const draftToInput = (
  d: ResultDraft,
  labName: string,
  lang?: string,
): { input: LabResultInput; opening?: MarkOpening } => {
  const subject = code(d.subject, 'subject');
  let result: LabResultStatement['result'];
  let values: (bigint | null)[] | undefined;
  let opening: MarkOpening | undefined;
  switch (d.kind) {
    case 'numbers': {
      if (!d.form) bad('form', 'Choose the form of the numbers.');
      // Read the way the form showed it ("1.379" is 1379 in Spanish): field-set.ts readNumber.
      const n = numbersOf(d.form, d.typed, lang);
      if (n.bad.length || !n.any) bad('calls', 'Type the numbers exactly as in your report.');
      result = { form: d.form };
      values = n.values;
      break;
    }
    case 'pathogen':
      result = {
        target: d.target.trim(),
        sampleType: d.sampleType.trim(),
        detected: call(d.detected),
        ...(d.ct.trim() ? { ct: d.ct.trim().replace(',', '.') } : {}),
      };
      break;
    case 'match': {
      const compared = count(d.compared);
      const differing = count(d.differing);
      result = {
        other: code(d.other, 'other'),
        ...(d.otherSampleId.trim() ? { otherSampleId: d.otherSampleId.trim() } : {}),
        matches: call(d.matches),
        ...(compared !== undefined ? { compared } : {}),
        ...(differing !== undefined ? { differing } : {}),
      };
      break;
    }
    case 'lineage': {
      const parents = [d.parent1, d.parent2].filter((p) => p.trim()).map((p) => code(p, 'parents'));
      if (!parents.length) bad('parents', 'Name at least one parent by its proof code.');
      const compared = count(d.compared);
      const conflicts = [count(d.conflicts1), count(d.conflicts2)].slice(0, parents.length);
      result = {
        parents,
        consistent: call(d.consistent),
        ...(compared !== undefined ? { compared } : {}),
        ...(conflicts.every((c) => c !== undefined) ? { conflicts: conflicts } : {}),
      };
      break;
    }
    case 'dna-mark': {
      const seq = tidySequence(d.sequence);
      if (!sequenceOk(seq)) bad('seal', 'A mark is 10 to 100,000 letters, A, C, G or T only.');
      opening = newMarkOpening(seq);
      result = {
        seal: opening.seal,
        found: call(d.found),
        ...(d.markLabel.trim() ? { label: d.markLabel.trim() } : {}),
      };
      break;
    }
    case 'viability':
      result = viability(d);
      break;
    case 'retraction':
      result = undefined;
      break;
  }
  // A detail with no value (an unfilled row of the usual ones) isn't signed.
  const qc = d.qc.map((q) => ({ name: q.name.trim(), value: q.value.trim() })).filter((q) => q.value);
  const panel = d.panel.trim();
  const panelVersion = d.panelVersion.trim();
  const replaces = d.replaces.trim();
  const reason = d.kind === 'retraction' ? 'retraction' : d.reason;
  const statement = {
    kind: d.kind,
    subject,
    sampleId: d.sampleId.trim(),
    accession: d.accession.trim(),
    method: { id: d.method.trim(), version: d.methodVersion.trim() },
    ...(panel || panelVersion ? { panel: { id: panel, version: panelVersion } } : {}),
    tested: d.tested.trim(),
    ...(d.received.trim() ? { received: d.received.trim() } : {}),
    ...(qc.length ? { qc } : {}),
    ...(result !== undefined ? { result } : {}),
    ...(replaces || d.kind === 'retraction'
      ? { replaces: { result: code(replaces, 'replaces'), reason: reason || 're-test' } }
      : {}),
  };
  checkedStatement({ format: LAB_RESULT_FORMAT, ...statement });
  if (isFutureDate(statement.tested)) bad('future', 'The date tested is after tomorrow.');
  return {
    input: { labName, title: d.title.trim(), statement, ...(values ? { values } : {}) },
    ...(opening ? { opening } : {}),
  };
};

/** draftToInput, or the problem to show. */
export const tryDraft = (
  d: ResultDraft,
  labName: string,
  viabilityOn: boolean = VIABILITY_RESULTS_ENABLED,
  /** The language the numbers were typed in (field-set.ts readNumber), as the form read them. */
  lang?: string,
): { ok: true; input: LabResultInput; opening?: MarkOpening } | { ok: false; code: ProblemCode; message: string } => {
  // A viability result is signed only where it is switched on (config/network.ts): the forms
  // don't offer it elsewhere, and nothing else gets one past here.
  if (d.kind === 'viability' && !viabilityOn)
    return { ok: false, code: 'kind', message: 'Viability results are on the test network only.' };
  try {
    return { ok: true, ...draftToInput(d, labName, lang) };
  } catch (e) {
    return { ok: false, ...problemOf(e) };
  }
};
