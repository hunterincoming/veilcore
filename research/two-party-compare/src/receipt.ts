// The receipt of one comparison: a plain sentence and a canonical JSON body both sides
// produce byte for byte alike, with a hash of that body that each party signs with its
// one-request key. RESEARCH DEMO: not dated by a trusted clock, not on Midnight. Two signatures
// show that two keys agreed to the text, NOT that the answer was computed.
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

import { createHash, createPrivateKey, createPublicKey, sign, verify } from "node:crypto";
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
  /** The two keys the parties signed with (hex of Ed25519 public keys, as in the offers). */
  parties: { referenceKey: string; candidateKey: string };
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
  /** Each party's Ed25519 signature over bodyHash (hex). Not hashed. Both are needed for `verify`. */
  signatures?: { reference?: string; candidate?: string };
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
  "The receipt is signed by the two parties' one-request keys, but not dated by a trusted clock and not on Midnight. A signature shows that those two keys agreed to this text; it does not show the answer was computed. Two holders who want the same answer can write and sign the same receipt without computing anything. A third party who gets the receipt cannot tell a real run from that.",
  "A receipt shows a comparison happened between two committed records; it says nothing about who holds either plant or animal, or since when (a VeilCore record dated on Midnight shows prior possession by a date; this does not).",
];

export const buildReceipt = (
  result: CompareResult,
  resultCommitment: string,
  resultFieldSecret: string,
  parties: ReceiptBody["parties"],
  local?: Receipt["local"],
  signatures?: Receipt["signatures"],
): Receipt => {
  const body: ReceiptBody = {
    type: RECEIPT_TYPE,
    result,
    resultCommitment,
    question: questionOf(result),
    answer: result.holds ? "yes" : "no",
    sentence: sentenceOf(result),
    parties,
    loci: result.comparableSlots,
    minPresentOnBothSides: result.minPresent,
    countsDisclosed: false,
    shared:
      "Neither side's markers, salts or private files were sent to the other side or to the relay in the clear; they were used only inside the joint computation. The two sides did see each other's record commitments, a salted hash of each side's markers that its laboratory signed (the binding), and this answer.",
    tie: "Each side's input was checked against a compact commitment its (demo) laboratory signed (lab-binding/v1), not against the record's own 16 leaves.",
    notProven: NOT_PROVEN,
  };
  return { body, bodyHash: sha(canonicalise(body)), opening: { resultFieldSecret }, ...(signatures && Object.keys(signatures).length ? { signatures } : {}), ...(local ? { local } : {}) };
};

const SIG_PREFIX = "veilcore two-party receipt v1\n";
/** A party's signature (hex) over the receipt's body hash, from its private key (PEM). */
export const signBodyHash = (bodyHash: string, keyPem: string): string =>
  sign(null, Buffer.from(SIG_PREFIX + bodyHash), createPrivateKey(keyPem)).toString("hex");
/** Whether `sig` is the signature of the holder of `keyHex` (SPKI DER hex) over the body hash. */
export const checkSignature = (bodyHash: string, sig: unknown, keyHex: unknown): boolean => {
  try {
    if (typeof sig !== "string" || !/^[0-9a-f]{128}$/.test(sig) || typeof keyHex !== "string") return false;
    return verify(null, Buffer.from(SIG_PREFIX + bodyHash), createPublicKey({ key: Buffer.from(keyHex, "hex"), format: "der", type: "spki" }), Buffer.from(sig, "hex"));
  } catch {
    return false;
  }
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
    `Receipt hash: ${r.bodyHash}`,
    `Signed by the key named as the reference party: ${r.signatures?.reference ? "yes" : "NO (this copy is not co-signed)"}. Signed by the key named as the candidate party: ${r.signatures?.candidate ? "yes" : "NO (this copy is not co-signed)"}. (Who holds those keys is checked only by giving both offer codes to \`verify --offers\`.)`,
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

export type Verdict = {
  ok: boolean;
  /** True only when two offers were given and they are the two parties the receipt names. Without that, no one's identity was checked. */
  partiesConfirmed: boolean;
  checks: { name: string; ok: boolean; note?: string }[];
};

/** What `verify` does and does not show. Printed before any check, and part of what a verifier is told. */
export const VERIFY_SCOPE = [
  "What this checks: the receipt is written consistently, and BOTH of the keys it names signed it.",
  "What this cannot check: that the answer was really computed. Two people who both sign can sign any answer without running anything.",
  "Also not checked here: that those keys belong to the people you think (without --offers it only shows two keys signed this text; use --offers with each person's offer code), or when it was made.",
];

/**
 * Check a receipt on its own, and optionally that a private record file is one of its two inputs
 * and that given offers (record + key) are the two parties it names.
 */
export const verifyReceipt = (raw: unknown, record?: FieldSetFile, offers: { record: string; key: string }[] = []): Verdict => {
  const checks: Verdict["checks"] = [];
  const add = (name: string, ok: boolean, note?: string) => checks.push({ name, ok, ...(note ? { note } : {}) });
  const r = raw as Receipt;
  let partiesConfirmed = false;
  try {
    if (!r?.body || r.body.type !== RECEIPT_TYPE || typeof r.bodyHash !== "string") {
      add("this is a two-party comparison receipt", false);
      return { ok: false, partiesConfirmed: false, checks };
    }
    add("this is a two-party comparison receipt", true);
    add("the hash matches the body", sha(canonicalise(r.body)) === r.bodyHash);
    add("the sentence and question are the ones the result gives", r.body.sentence === sentenceOf(r.body.result) && r.body.question === questionOf(r.body.result));
    add("the answer field matches the result", r.body.answer === (r.body.result.holds ? "yes" : "no"));
    const p = r.body.parties;
    add("the key named as the reference party signed this receipt", checkSignature(r.bodyHash, r.signatures?.reference, p?.referenceKey), r.signatures?.reference ? undefined : "no signature in this receipt");
    add("the key named as the candidate party signed this receipt", checkSignature(r.bodyHash, r.signatures?.candidate, p?.candidateKey), r.signatures?.candidate ? undefined : "no signature in this receipt");
    if (r.opening) {
      const c = Buffer.from(sealFieldSetFile(resultFile(r.body.result, r.opening.resultFieldSecret)).commitment).toString("hex");
      add("the opening in this copy matches the result commitment (consistency only: whoever writes a receipt can make a matching pair)", c === r.body.resultCommitment);
    }
    if (record) {
      const c = Buffer.from(sealFieldSetFile(record).commitment).toString("hex");
      const which = c === r.body.result.reference ? "reference" : c === r.body.result.candidate ? "candidate" : undefined;
      add("the given record file is one of the two inputs", which !== undefined, which ? `it is the ${which} record` : "its commitment is neither of the two named in the receipt");
    }
    let gotRef = false;
    let gotCand = false;
    for (const o of offers) {
      const isRef = o.record === r.body.result.reference && o.key === p?.referenceKey;
      const isCand = o.record === r.body.result.candidate && o.key === p?.candidateKey;
      gotRef ||= isRef;
      gotCand ||= isCand;
      add("the given offer is one of the two parties named (its record and its key)", isRef || isCand, isRef ? "it is the reference party" : isCand ? "it is the candidate party" : "its record and key are not a pair named in the receipt");
    }
    if (offers.length) add("the given offers are BOTH parties named in the receipt (one offer for each)", gotRef && gotCand, gotRef && gotCand ? undefined : "give the offer code of each of the two people");
    partiesConfirmed = offers.length > 0 && gotRef && gotCand;
  } catch (e) {
    add("the receipt could be read", false, (e as Error).message);
  }
  const ok = checks.every((c) => c.ok);
  return { ok, partiesConfirmed: ok && partiesConfirmed, checks };
};
