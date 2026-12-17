// The result of one comparison, as an ordinary sealed field set (SPEC 4.5), built the same
// way by both sides so that both can sign the same commitment. In the full design each
// side signs that commitment with its claims key and proveAttested publishes each
// signature on Midnight (v1 claims contract, unchanged); proveValue can publish slot 0.
// That signing is NOT wired in this prototype.
// Nothing in it is genetic: the two records' proof codes, the form, the comparison, the
// minimum present on both sides, the circuit, the request and the session.
//
// What two signatures on it would and would not show: both holders agreed to this answer.
// Not that the answer is true: two holders who both want the same answer can sign it
// without computing anything.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from "node:crypto";
import { type FieldSchema, type FieldSetFile, type TypedSlotValue, sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import type { Comparison } from "./compare-circuit.ts";

export const RESULT_SCHEMA: FieldSchema = {
  id: "veilcore/research/two-party-compare-result/v2",
  title:
    "RESEARCH, not adopted. The result of comparing two sealed records held by two parties, " +
    "computed jointly so that neither saw the other's values. Slot 0: 1 the comparison holds, " +
    "0 it does not. Slot 1: 0 'at least n slots differ', 1 'at most n slots differ'. Slot 2: n. " +
    "Slot 3: the number of comparable slots in the form (not the number compared). Slot 4: the " +
    "minimum number of slots present on both sides, which the computation enforced; how many " +
    "were actually present is not disclosed. Slots 5-10: the reference record, the candidate " +
    "record, their schema id, the circuit id, the request hash and the session, as lowercase hex. " +
    "Slot 11: the name and version of the engine that ran the computation.",
  slots: [
    { slot: 0, path: "result.holds", type: "uint", scale: 1, comparable: true },
    { slot: 1, path: "result.op", type: "uint", scale: 1 },
    { slot: 2, path: "result.n", type: "uint", scale: 1 },
    { slot: 3, path: "result.comparableSlots", type: "uint", scale: 1 },
    { slot: 4, path: "result.minPresent", type: "uint", scale: 1 },
    { slot: 5, path: "result.reference", type: "text" },
    { slot: 6, path: "result.candidate", type: "text" },
    { slot: 7, path: "result.schema", type: "text" },
    { slot: 8, path: "result.circuit", type: "text" },
    { slot: 9, path: "result.request", type: "text" },
    { slot: 10, path: "result.session", type: "text" },
    { slot: 11, path: "result.engine", type: "text" },
  ],
  k: 1,
};

export type CompareResult = {
  holds: boolean;
  comparison: Comparison;
  comparableSlots: number;
  minPresent: number;
  reference: string;
  candidate: string;
  schemaId: string;
  circuitId: string;
  request: string;
  session: string;
  /** The engine that computed the answer (engine.ts `id`). */
  engine: string;
};

const sha = (s: string): string => createHash("sha256").update(s).digest("hex");

/**
 * The result's field secret. `sharedSecret` is known only to the two sides (from their key
 * exchange), so someone who watched the session cannot work out the two possible
 * commitments and read the answer off the chain.
 */
export const resultSecret = (session: string, sharedSecret: string): string =>
  sha(`veilcore:2pc:result-secret:${session}:${sharedSecret}`);

/**
 * The result as a field-set file. Whoever is given this file can recompute the commitment
 * with SHA-256 alone; it holds nothing genetic.
 */
export const resultFile = (r: CompareResult, fieldSecret: string): FieldSetFile => {
  const u = (n: number): TypedSlotValue => ({ uint: String(n) });
  const t = (s: string): TypedSlotValue => ({ text: s });
  return {
    schema: RESULT_SCHEMA,
    values: [
      u(r.holds ? 1 : 0),
      u(r.comparison.op === "atLeast" ? 0 : 1),
      u(r.comparison.n),
      u(r.comparableSlots),
      u(r.minPresent),
      t(r.reference),
      t(r.candidate),
      t(r.schemaId),
      t(r.circuitId),
      t(r.request),
      t(r.session),
      t(r.engine),
      null, null, null, null,
    ],
    fieldSecret,
    jsonDigest: sha(`{"type":"veilcore/research/two-party-compare-result/v2","session":"${r.session}"}`),
  };
};

/** The sealed result. Same input, same bytes, on both sides. */
export const sealResult = (r: CompareResult, sharedSecret: string) =>
  sealFieldSetFile(resultFile(r, resultSecret(r.session, sharedSecret)));
