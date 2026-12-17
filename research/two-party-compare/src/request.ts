// The request a comparison answers: which two records, under which form, which comparison,
// how many markers must be present on both sides, and who sees the answer first. Both sides
// load the same request file and take the comparison FROM IT, never from what they type.
//
// Research stand-in for the examiner request being built for the site. NOT checked here:
// that the request is dated on Midnight, or who the requester is (its name is self-stated).
// SPDX-License-Identifier: Apache-2.0

import { createHash } from "node:crypto";
import { canonicalise } from "../../../contract/src/field-schema.ts";
import { type Comparison, refuseParams } from "./compare-circuit.ts";
import { isPublicKeyHex } from "./identity.ts";

export const REQUEST_TYPE = "veilcore/research/two-party-compare-request/v1";

export type CompareRequest = {
  type: typeof REQUEST_TYPE;
  /** The reference record's commitment (64 lowercase hex). */
  reference: string;
  /** The candidate record's commitment. */
  candidate: string;
  /** The form both records were sealed under. */
  schemaId: string;
  comparison: Comparison;
  /** At least this many comparable markers must be present on both sides. */
  minPresent: number;
  /**
   * How each side's input is tied to its record: "leaves" (the record's own 16 salted
   * hashes, 16 hashes a side in the computation) or "lab-binding/v1" (a compact commitment
   * the record's laboratory signed as well, one or two hashes a side; binding.ts).
   */
  binding: "leaves" | "lab-binding/v1";
  /** Which side learns the answer first (fairness is impossible; the request decides). */
  firstLook: "reference" | "candidate";
  /**
   * Each side's key for the encrypted connection between the two helpers (identity.ts):
   * hex of an Ed25519 public key. Each side connects only to the holder of the other key.
   */
  referenceKey: string;
  candidateKey: string;
  /** Who asks, in their own words. Not verified. */
  requester: string;
  nonce: string;
};

const HEX32 = /^[0-9a-f]{64}$/;
const KEYS = ["binding", "candidate", "candidateKey", "comparison", "firstLook", "minPresent", "nonce", "reference", "referenceKey", "requester", "schemaId", "type"];

/** Why this request is refused, or undefined. `comparableSlots` comes from the form. */
export const refuseRequest = (r: unknown, comparableSlots: number): string | undefined => {
  if (!r || typeof r !== "object" || Array.isArray(r)) return "a request is an object";
  const q = r as Record<string, unknown>;
  if (Object.keys(q).sort().join() !== KEYS.join()) return "a request has exactly its twelve fields";
  if (q.type !== REQUEST_TYPE) return "not a two-party comparison request";
  for (const k of ["reference", "candidate", "schemaId", "nonce"])
    if (typeof q[k] !== "string" || !HEX32.test(q[k] as string)) return `${k} is 64 lowercase hex characters`;
  if (q.reference === q.candidate) return "a record is not compared with itself";
  if (!isPublicKeyHex(q.referenceKey) || !isPublicKeyHex(q.candidateKey)) return "each side's key is an Ed25519 public key in hex";
  if (q.referenceKey === q.candidateKey) return "the two sides' keys must differ";
  if (q.binding !== "leaves" && q.binding !== "lab-binding/v1") return "binding is leaves or lab-binding/v1";
  if (q.firstLook !== "reference" && q.firstLook !== "candidate") return "firstLook is reference or candidate";
  if (typeof q.requester !== "string" || q.requester.trim().length === 0 || q.requester.length > 200)
    return "a request names who asks";
  const c = q.comparison as Record<string, unknown> | null;
  if (!c || typeof c !== "object" || Object.keys(c).sort().join() !== "n,op") return "the comparison has op and n";
  return refuseParams(comparableSlots, c as unknown as Comparison, q.minPresent as number);
};

/** SHA-256 of the request's canonical JSON: what both sides compare and the result carries. */
export const requestHash = (r: CompareRequest): string =>
  createHash("sha256").update(canonicalise(r)).digest("hex");
