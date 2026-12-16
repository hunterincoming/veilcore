// The comparison circuit evaluated in the clear, with nobody cheating the engine: what the
// agreed function itself answers. Returns [valid, result].
// SPDX-License-Identifier: Apache-2.0

import { type FieldSetFile, sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import { leavesOf } from "../../../contract/src/fields.ts";
import { evaluate } from "../src/circuit.ts";
import { buildCompareCircuit, inputBitsFor } from "../src/compare-circuit.ts";

const ALL = [...Array(16).keys()];

export const clear = (
  refFile: FieldSetFile,
  candFile: FieldSetFile,
  op: "atLeast" | "atMost",
  n: number,
  o: { minPresent?: number; cheat?: { side: 0 | 1; values: Uint8Array[] } } = {},
): number[] => {
  const r = sealFieldSetFile(refFile);
  const c = sealFieldSetFile(candFile);
  const cc = buildCompareCircuit({
    slots: ALL, comparison: { op, n }, minPresent: o.minPresent ?? 12,
    referenceLeaves: leavesOf(r.fieldSet), candidateLeaves: leavesOf(c.fieldSet),
  });
  const rv = o.cheat?.side === 0 ? o.cheat.values : r.fieldSet.values;
  const cv = o.cheat?.side === 1 ? o.cheat.values : c.fieldSet.values;
  return Array.from(evaluate(cc.circuit, inputBitsFor(ALL, { values: rv, salts: r.fieldSet.salts }), inputBitsFor(ALL, { values: cv, salts: c.fieldSet.salts })));
};

