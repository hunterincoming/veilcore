// The receipt of one comparison: a plain sentence and a canonical JSON body both sides
// produce byte for byte alike, with a hash of that body that either side (or both) can sign
// later. RESEARCH DEMO: nothing here is signed, dated by a trusted clock, or on Midnight.
//
// Layout of the file:
//   body       the same on both sides. Hashed. Holds no marker, no salt, no key.
//   bodyHash   SHA-256 of the body's canonical JSON (contract/src/field-schema.ts canonicalise).
//              This is the value to sign or attach to a record later.
//   opening    this run's result-commitment secret. With it anyone holding the receipt can
//              recompute body.resultCommitment from the body alone. Leave it out of a copy
//              that is posted where the answer should stay private (the commitment alone
//              says nothing about the answer).
//   local      this side's own notes: its clock, its role, its own record commitment. Not
//              hashed, not agreed with the other side, and the clock is not checked by anyone.
//
// "The same file was used", without showing the file: body.result.reference and .candidate
// are the two sealed records' commitments (salted: a commitment reveals no marker). A holder
// who later hands a verifier its private record file lets the verifier recompute that
// commitment (`verifyReceipt` with `record`) and see it is one of the two named here. Only
// that verifier sees the file.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from "node:crypto";
import { type FieldSetFile, canonicalise, sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import { type CompareResult, resultFile } from "./result-record.ts";

export const RECEIPT_TYPE = "veilcore/research/two-party-compare-receipt/v1";

export type ReceiptBody = {
  type: typeof RECEIPT_TYPE;
  result: CompareResult;
  resultCommitment: string;
  question: string;
  answer: "yes" | "no";
  sentence: string;
  loci: number;
  minPresentOnBothSides: number;
  countsDisclosed: false;
  shared: string;
  tie: string;
  notProven: string[];
};

export type Receipt = {
  body: ReceiptBody;
  bodyHash: string;
  opening?: { resultFieldSecret: string };
  local?: { ranAt: string; clock: string; role: string; ownRecord: string };
};

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** The question in words. Deterministic: both sides, and a verifier, get the same text. */
export const questionOf = (r: CompareResult): string => {
  const n = r.comparison.n;
  const m = r.comparableSlots;
  const present =
    r.minPresent === m
      ? `all ${m} present on both sides`
      : `at least ${r.minPresent} of the ${m} present on both sides`;
  return r.comparison.op === "atMost"
    ? `Do the two records differ at no more than ${n} of the ${m} loci (${present})?`
    : `Do the two records differ at ${n} or more of the ${m} loci (${present})?`;
};

export const sentenceOf = (r: CompareResult): string => {
  const n = r.comparison.n;
  const m = r.comparableSlots;
  let what: string;
  if (r.comparison.op === "atMost")
    what = r.holds
      ? n === 0
        ? `The two records matched at all ${m} loci.`
        : `The two records differed at no more than ${n} of the ${m} loci.`
      : `The two records differed at more than ${n} of the ${m} loci.`;
  else
    what = r.holds
      ? `The two records differed at ${n} or more of the ${m} loci.`
      : `The two records differed at fewer than ${n} of the loci present on both sides.`;
  return (
    `${what} Answer: ${r.holds ? "YES" : "NO"}. ` +
    `Question asked: ${questionOf(r)} ` +
    `Two parties each put in one marker record and got this one answer; the engine's design is that neither was shown the other's markers.`
  );
};

const NOT_PROVEN = [
  "No outside cryptographic review of the engine, the wrapper, the helper or this receipt format has been done; the team's own agents wrote and attacked them.",
  "Only tested on one computer (localhost) so far, Linux only.",
  "The laboratory signature in the demo is by a public demo key anyone can use, so nothing here shows the markers were measured by a laboratory or belong to any real plant.",
  "The exact number of loci compared is not disclosed, only the minimum that had to be present on both sides.",
  "The receipt is not signed, not dated by a trusted clock and not on Midnight. Two holders who want the same answer can write the same receipt without computing anything; only the sealed result commitment ties it to a run, and only the two parties can check that.",
  "A receipt shows a comparison happened between two committed records; it says nothing about who holds either plant or animal, or since when (a VeilCore record dated on Midnight shows prior possession by a date; this does not).",
];

export const buildReceipt = (
  result: CompareResult,
  resultCommitment: string,
  resultFieldSecret: string,
  local?: Receipt["local"],
): Receipt => {
  const body: ReceiptBody = {
    type: RECEIPT_TYPE,
    result,
    resultCommitment,
    question: questionOf(result),
    answer: result.holds ? "yes" : "no",
    sentence: sentenceOf(result),
    loci: result.comparableSlots,
    minPresentOnBothSides: result.minPresent,
    countsDisclosed: false,
    shared:
      "Neither side's markers, salts or private files were sent to the other side or to the relay in the clear; they were used only inside the joint computation. The two sides did see each other's record commitments, a salted hash of each side's markers that its laboratory signed (the binding), and this answer.",
    tie: "Each side's input was checked against a compact commitment its (demo) laboratory signed (lab-binding/v1), not against the record's own 16 leaves.",
    notProven: NOT_PROVEN,
  };
  return { body, bodyHash: sha(canonicalise(body)), opening: { resultFieldSecret }, ...(local ? { local } : {}) };
};

/** The receipt as a short text for a person (this side's date and clock caveat included). */
export const receiptText = (r: Receipt, file: string): string => {
  const b = r.body;
  const lines = [
    "VeilCore two-party comparison: receipt (RESEARCH DEMO, not audited, not for real markers)",
    "",
    `Date (this computer's clock, not checked by anyone): ${r.local?.ranAt ?? "not recorded"}`,
    `Question: ${b.question}`,
    `Answer:   ${b.answer.toUpperCase()}`,
    "",
    b.sentence,
    "",
    `Loci in the panel: ${b.loci}. Minimum present on both sides (enforced): ${b.minPresentOnBothSides}. The exact number compared is not disclosed.`,
    `Reference record: ${b.result.reference}`,
    `Candidate record: ${b.result.candidate}`,
    `Receipt hash (what to sign or attach later): ${r.bodyHash}`,
    `Machine-readable receipt: ${file}`,
    "",
    "Shared: " + b.shared,
    "",
    "What is NOT proven:",
    ...b.notProven.map((x) => `  - ${x}`),
    "",
  ];
  return lines.join("\n");
};

export type Verdict = { ok: boolean; checks: { name: string; ok: boolean; note?: string }[] };

/** Check a receipt on its own, and (optionally) that a private record file is one of its two inputs. */
export const verifyReceipt = (raw: unknown, record?: FieldSetFile): Verdict => {
  const checks: Verdict["checks"] = [];
  const add = (name: string, ok: boolean, note?: string) => checks.push({ name, ok, ...(note ? { note } : {}) });
  const r = raw as Receipt;
  try {
    if (!r?.body || r.body.type !== RECEIPT_TYPE || typeof r.bodyHash !== "string") {
      add("this is a two-party comparison receipt", false);
      return { ok: false, checks };
    }
    add("this is a two-party comparison receipt", true);
    add("the hash matches the body", sha(canonicalise(r.body)) === r.bodyHash);
    add("the sentence and question are the ones the result gives", r.body.sentence === sentenceOf(r.body.result) && r.body.question === questionOf(r.body.result));
    add("the answer field matches the result", r.body.answer === (r.body.result.holds ? "yes" : "no"));
    if (r.opening) {
      const c = Buffer.from(sealFieldSetFile(resultFile(r.body.result, r.opening.resultFieldSecret)).commitment).toString("hex");
      add("the result commitment is recomputed from the body and the opening", c === r.body.resultCommitment);
    } else add("the result commitment is recomputed from the body and the opening", true, "skipped: this copy has no opening");
    if (record) {
      const c = Buffer.from(sealFieldSetFile(record).commitment).toString("hex");
      const which = c === r.body.result.reference ? "reference" : c === r.body.result.candidate ? "candidate" : undefined;
      add("the given record file is one of the two inputs", which !== undefined, which ? `it is the ${which} record` : "its commitment is neither of the two named in the receipt");
    }
  } catch (e) {
    add("the receipt could be read", false, (e as Error).message);
  }
  return { ok: checks.every((c) => c.ok), checks };
};
