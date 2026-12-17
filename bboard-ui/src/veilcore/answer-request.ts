// The holder's side of a proof request (proof-request.ts): which of their records can answer it,
// and proving exactly what it asks, nothing else. The holder can't change the requester's terms:
// every number, direction and bound comes from the request, and the only other choice is to
// decline (nothing is proved, nothing is sent).
//
// A proof answers a request only if it is made after the request's date on Midnight. So nothing is
// proved until the request's date has checked here, and a claim the holder made before that block
// is never reused for it (proof-request.ts requestOrder). A claim made for this request in an
// earlier visit (after the request's block, with exactly a step's values) is reused, so an answer
// interrupted after one or two of its three claims doesn't publish them twice.
// SPDX-License-Identifier: Apache-2.0

import type { MadeClaim } from './claim-link';
import type { StrainRecord } from './records';
import { labRefFor } from './two-record-lab';
import { labSignatureChecks } from './lab-attest';
import { distinctRefusal, type HeldTwoClaim, type TwoClaim, type TwoRefusal } from './two-record-claims';
import {
  claimIsStep,
  labSteps,
  LAB_FORMS,
  meetsRequest,
  type Answer,
  type DistinctRequest,
  type LabRequest,
  type Step,
} from './proof-request';
import type { LabSignature } from './lab-attest';

type Held = Pick<
  StrainRecord,
  'id' | 'fieldSet' | 'labSignature' | 'labOnChain' | 'claims' | 'recordFingerprint' | 'strainName' | 'labResult'
>;

/** A lab signature that checks against the commitment it names (lab-attest.ts). */
export const signatureOk = (r: { readonly labSignature?: { readonly record: string } }): boolean =>
  !!r.labSignature && labSignatureChecks(r.labSignature as unknown as LabSignature, r.labSignature.record);

/** A held lab result on the requested form, for the requested variety and panel, signed and on Midnight. */
export type LabCandidate<R extends Held = Held> = {
  readonly record: R;
  /** Its sealed percentage meets the request's bound: only then can it be proved. */
  readonly meets: boolean;
};

/**
 * The holder's lab results that a lab-route request is about: the same form, the same
 * registration number and panel, a lab signature that checks and is published on Midnight.
 * Whether each meets the bound is said, never the number.
 */
export const labCandidates = <R extends Held>(r: LabRequest, records: readonly R[]): LabCandidate<R>[] => {
  const f = LAB_FORMS[r.schema];
  if (!f) return [];
  return records
    .filter(
      (x) =>
        x.fieldSet?.schema === r.schema &&
        !!x.labOnChain &&
        signatureOk(x) &&
        x.fieldSet.values[f.variety] === r.variety &&
        x.fieldSet.values[f.panel] === r.panel,
    )
    .map((record) => ({ record, meets: meetsRequest(r, record.fieldSet?.values[f.pct]) }));
};

/**
 * Claims already on the record that answer a step: made after the request's block, with exactly
 * the step's values, on the claims contract the lab signature is on. One per step, or undefined.
 */
export const reusableFor = (
  record: Pick<Held, 'claims' | 'labOnChain'>,
  steps: readonly Step[],
  requestBlock: number,
): (MadeClaim | undefined)[] =>
  steps.map((s) =>
    [...(record.claims ?? [])]
      .reverse()
      .find(
        (c) =>
          c.contract === record.labOnChain?.contract &&
          c.blockHeight !== undefined &&
          c.blockHeight > requestBlock &&
          claimIsStep(c, s),
      ),
  );

type ProveOne = (record: StrainRecord, slot: number, how: Step['how'], bound: bigint) => Promise<MadeClaim>;

/**
 * Prove the three claims a lab-route request asks for, in order, reusing any made for it already;
 * the first carries the lab signature (lab-attest.ts, as a one-number claim's link names it).
 * Refused, before anything is sent, when the record doesn't meet the request.
 */
export const proveLabAnswer = async (
  request: LabRequest,
  record: StrainRecord,
  requestBlock: number,
  prove: ProveOne,
  progress?: (done: number) => void,
): Promise<Answer> => {
  const [c] = labCandidates(request, [record]);
  if (!c) throw new Error('This record isn’t a lab result for the variety and panel asked about. Nothing was sent.');
  if (!c.meets) throw new Error('This result doesn’t meet the request, so it can’t be proved. Nothing was sent.');
  const steps = labSteps(request);
  const out: MadeClaim[] = [];
  const kept = reusableFor(record, steps, requestBlock);
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    out.push(kept[i] ?? (await prove(record, s.slot, s.how, s.bound ?? 0n)));
    progress?.(i + 1);
  }
  const attested = labRefFor(record, out[0].record, out[0].contract, signatureOk);
  if (!attested)
    throw new Error('The lab’s signature on this record isn’t on the same claims contract. Nothing more was sent.');
  return {
    route: 'lab',
    claims: [{ ...out[0], attested }, out[1], out[2]],
  };
};

/** The records a distinct request is about: the one it names to compare with, and the holder's candidates. */
export const distinctParts = <R extends Held>(
  r: DistinctRequest,
  records: readonly R[],
): { readonly against?: R; readonly mine: R[] } => {
  const onForm = records.filter((x) => x.fieldSet?.schema === r.schema && !!x.recordFingerprint);
  const against = onForm.find((x) => x.recordFingerprint === r.against);
  const mine = onForm.filter(
    (x) => x.recordFingerprint !== r.against && (r.record === undefined || x.recordFingerprint === r.record),
  );
  return { against, mine };
};

/** Why two records can't answer a distinct request (two-record-claims.ts distinctRefusal), or undefined. */
export const distinctAnswerRefusal = (mine: Held, against: Held): TwoRefusal | undefined =>
  distinctRefusal(mine, against);

/** The answer from a claim about two records: the claim as its link carries it, never the holder's record ids. */
export const distinctAnswer = (held: HeldTwoClaim | TwoClaim): Answer => {
  const { ids: _ids, ...two } = held as HeldTwoClaim;
  void _ids;
  return { route: 'distinct', two };
};
