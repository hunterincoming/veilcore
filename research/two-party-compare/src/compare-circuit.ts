// The two-party comparison circuit. Each side puts in the values and salts of the
// comparable slots of ITS OWN sealed record, plus the leaves the OTHER side showed it.
// The circuit recomputes every leaf from the values put in and checks it against the
// leaves the other side holds, which that side has already checked against the lab-signed
// record commitment. So a side that puts in anything but its sealed values gets caught,
// and the answer is withheld.
//
// Outputs (3 bits, nothing else):
//   okA     party 0's values hash to the leaves party 1 checked
//   okB     party 1's values hash to the leaves party 0 checked
//   result  okA AND okB AND (the comparison holds)
//
// The comparison is the one proveDistinct makes on chain (claims contract, checkDistinct):
// a comparable slot counts as a difference when both values are present (non-zero) and
// they differ. "atLeast k" is distinctness; "atMost m" is the identity direction.
// SPDX-License-Identifier: Apache-2.0

import { Circuit, type Wire } from "./circuit.ts";
import { leafCircuit } from "./sha256-circuit.ts";

export type Comparison = { op: "atLeast" | "atMost"; n: number };

export type CompareParams = {
  /** The comparable slots, from the schema both records were sealed under. */
  slots: number[];
  comparison: Comparison;
};

export type CompareCircuit = {
  circuit: Circuit;
  params: CompareParams;
  /** Bits each party puts in, in order: values, salts, the other side's leaves. */
  inputBits: number;
};

const VALUE = 256;
const SALT = 184;
const LEAF = 256;

export const buildCompareCircuit = (params: CompareParams): CompareCircuit => {
  const { slots, comparison } = params;
  const m = slots.length;
  if (m < 1 || m > 16) throw new Error("1 to 16 comparable slots");
  if (!Number.isInteger(comparison.n) || comparison.n < 0 || comparison.n > m)
    throw new Error("the threshold is 0 to the number of comparable slots");
  const c = new Circuit();
  const take = (party: 0 | 1) => {
    const values: Wire[][] = [];
    const salts: Wire[][] = [];
    const peerLeaves: Wire[][] = [];
    for (let i = 0; i < m; i++) values.push(c.input(party, VALUE));
    for (let i = 0; i < m; i++) salts.push(c.input(party, SALT));
    for (let i = 0; i < m; i++) peerLeaves.push(c.input(party, LEAF));
    return { values, salts, peerLeaves };
  };
  const A = take(0);
  const B = take(1);

  // Input binding: each side's values must hash to the leaves the other side checked.
  const bound = (own: typeof A, checker: typeof B): Wire =>
    c.all(own.values.map((v, i) => c.equal(leafCircuit(c, v, own.salts[i]), checker.peerLeaves[i])));
  const okA = bound(A, B);
  const okB = bound(B, A);

  // The comparison.
  const differs = A.values.map((x, i) => {
    const y = B.values[i];
    return c.and(c.not(c.equal(x, y)), c.and(c.nonzero(x), c.nonzero(y)));
  });
  const bits = Math.ceil(Math.log2(m + 2));
  const count = c.count(differs, bits);
  const holds =
    comparison.op === "atLeast"
      ? c.atLeast(count, comparison.n)
      : c.not(c.atLeast(count, comparison.n + 1));
  c.outputs = [okA, okB, c.and(c.and(okA, okB), holds)];
  return { circuit: c, params, inputBits: m * (VALUE + SALT + LEAF) };
};

/** One side's input bits: its own values and salts, then the other side's leaves. */
export const inputBitsFor = (
  slots: number[],
  own: { values: Uint8Array[]; salts: Uint8Array[] },
  peerLeaves: Uint8Array[],
): Uint8Array => {
  const parts: Uint8Array[] = [];
  for (const s of slots) parts.push(own.values[s]);
  for (const s of slots) parts.push(own.salts[s]);
  for (const s of slots) parts.push(peerLeaves[s]);
  const bytes = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    bytes.set(p, o);
    o += p.length;
  }
  const bits = new Uint8Array(bytes.length * 8);
  bytes.forEach((b, i) => {
    for (let k = 0; k < 8; k++) bits[i * 8 + k] = (b >> k) & 1;
  });
  return bits;
};
