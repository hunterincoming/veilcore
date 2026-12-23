// What "same" and "different" mean for two records on one panel, in the clear. This is the
// function the two-party comparison engine must compute without either side showing its alleles:
// the engine's answer is this function's answer, and nothing else.
//
// Every number comes from the panel definition. A request never carries its own.
// SPDX-License-Identifier: Apache-2.0

import type { PanelDef } from "./panel.ts";

export type Question = "same" | "different";

/** YES: the panel's rule holds. NO: it does not (and that is NOT the opposite answer). NO_RESULT: too few loci were present on both sides. */
export type Answer = "YES" | "NO" | "NO_RESULT";

export type Evaluation = {
  /** Loci present in BOTH records. */
  present: number;
  /** Of those, how many differ. */
  differing: number;
  /** Loci present in exactly one of the two records. */
  oneSided: number;
  /** Loci present in neither record. */
  bothAbsent: number;
  answer: Answer;
};

/** The exact question the engine is given for a panel: no free numbers. */
export const requestFor = (panel: PanelDef, question: Question) =>
  question === "same"
    ? ({ question, comparison: "at-most", differing: panel.same.maxDiffering, minPresent: panel.same.minPresent, binTolerance: panel.binTolerance } as const)
    : ({ question, comparison: "at-least", differing: panel.different.minDiffering, minPresent: panel.different.minPresent, binTolerance: panel.binTolerance } as const);

/**
 * A locus is PRESENT when both records have it; it DIFFERS when the two allele pairs are not the same
 * text; it is ONE-SIDED when exactly one record has it and BOTH-ABSENT when neither does. Off by one bin is
 * a difference: v1 has no slack inside the comparison, the bins are the slack (docs/marker-panel-v1.md, section 2.3).
 *
 * Absence is never free, but it is cheaper than a difference, so it is NOT true that absence cannot help an answer
 * of "same": hiding a locus where two plants differ turns a whole difference into half of one.
 * - "same": a locus not present in both (one-sided OR absent from both) costs HALF a difference, so "same" holds when
 *   2 * differing + oneSided + bothAbsent <= 2 * maxDiffering (integers, no fractions). A locus absent from both costs
 *   the same as a one-sided one because a party who controls both records (a seller who holds the mother's record and
 *   the clone's) can hide the same loci in both; if that were free the rule would only bind a party who controls one.
 * - "different": a locus that is not present in both counts for nothing, so absence cannot manufacture a "different".
 * `minPresent` counts only loci present in both.
 */
export const evaluate = (question: Question, a: readonly (string | null)[], b: readonly (string | null)[], panel: PanelDef): Evaluation => {
  if (a.length !== panel.loci.length || b.length !== panel.loci.length) throw new Error("both records have one value per locus of the panel");
  let present = 0;
  let differing = 0;
  let oneSided = 0;
  let bothAbsent = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (x === null && y === null) {
      bothAbsent++;
      continue;
    }
    if (x === null || y === null) {
      oneSided++;
      continue;
    }
    present++;
    if (x !== y) differing++;
  }
  const r = requestFor(panel, question);
  if (present < r.minPresent) return { present, differing, oneSided, bothAbsent, answer: "NO_RESULT" };
  const holds = r.comparison === "at-most" ? 2 * differing + oneSided + bothAbsent <= 2 * r.differing : differing >= r.differing;
  return { present, differing, oneSided, bothAbsent, answer: holds ? "YES" : "NO" };
};

/** Why two statements cannot be compared, or undefined. The engine refuses before it computes. */
export const refuseComparison = (
  a: { panel: { id: string; version: string; digest: string }; alleleBinding?: unknown },
  b: { panel: { id: string; version: string; digest: string }; alleleBinding?: unknown },
  panel: PanelDef,
  panelDigestHex: string,
): string | undefined => {
  for (const s of [a, b]) {
    if (s.panel.digest !== panelDigestHex || s.panel.id !== panel.id || s.panel.version !== panel.version) return "PANEL_MISMATCH: a record is not on this exact panel (id, version and digest)";
    if (!s.alleleBinding) return "NO_BINDING: a record has no allele binding, so the fast comparison cannot check its inputs";
  }
  return undefined;
};
