// The result of one comparison, as an ordinary sealed field set (SPEC 4.5), built the same
// way by both sides so that both can sign the same commitment. In the full design each
// side signs that commitment with its claims key and proveAttested publishes each
// signature on Midnight (v1 claims contract, unchanged); proveValue can publish slot 0.
// Nothing in it is genetic: the two records' proof codes, the schema, the comparison, the
// circuit and the session.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from "node:crypto";
import { type FieldSchema, type TypedSlotValue, sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import type { Comparison } from "./compare-circuit.ts";

export const RESULT_SCHEMA: FieldSchema = {
  id: "veilcore/research/two-party-compare-result/v0",
  title:
    "RESEARCH, not adopted. The result of comparing two sealed records held by two parties, " +
    "computed jointly so that neither saw the other's values. Slot 0: 1 the comparison holds, " +
    "0 it does not. Slot 1: 0 'at least n slots differ', 1 'at most n slots differ'. Slot 2: n. " +
    "Slot 3: the number of comparable slots. Slots 4-9: the reference record, the candidate " +
    "record, their schema id, the circuit id, the request it answers and the session, as lowercase hex.",
  slots: [
    { slot: 0, path: "result.holds", type: "uint", scale: 1, comparable: true },
    { slot: 1, path: "result.op", type: "uint", scale: 1 },
    { slot: 2, path: "result.n", type: "uint", scale: 1 },
    { slot: 3, path: "result.compared", type: "uint", scale: 1 },
    { slot: 4, path: "result.reference", type: "text" },
    { slot: 5, path: "result.candidate", type: "text" },
    { slot: 6, path: "result.schema", type: "text" },
    { slot: 7, path: "result.circuit", type: "text" },
    { slot: 8, path: "result.request", type: "text" },
    { slot: 9, path: "result.session", type: "text" },
  ],
  k: 1,
};

export type CompareResult = {
  holds: boolean;
  comparison: Comparison;
  compared: number;
  reference: string;
  candidate: string;
  schemaId: string;
  circuitId: string;
  request: string;
  session: string;
};

const sha = (s: string): string => createHash("sha256").update(s).digest("hex");

/** The result's sealed field set and commitment. Same input, same bytes, on both sides. */
export const sealResult = (r: CompareResult) => {
  const u = (n: number): TypedSlotValue => ({ uint: String(n) });
  const t = (s: string): TypedSlotValue => ({ text: s });
  const values: TypedSlotValue[] = [
    u(r.holds ? 1 : 0),
    u(r.comparison.op === "atLeast" ? 0 : 1),
    u(r.comparison.n),
    u(r.compared),
    t(r.reference),
    t(r.candidate),
    t(r.schemaId),
    t(r.circuitId),
    t(r.request || "none"),
    t(r.session),
    null, null, null, null, null, null,
  ];
  return sealFieldSetFile({
    schema: RESULT_SCHEMA,
    values,
    // Both sides know the session, so both derive the same salts. Nothing here is secret.
    fieldSecret: sha(`veilcore:2pc:result-secret:${r.session}`),
    jsonDigest: sha(`{"type":"veilcore/research/two-party-compare-result/v0","session":"${r.session}"}`),
  });
};
