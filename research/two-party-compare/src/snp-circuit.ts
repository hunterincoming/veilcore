// For measuring only: a SNP-panel comparison of the kind the ISF maize EDV guideline uses
// (similarity from Rogers' distance, compared with a threshold such as 91 %).
// Each side's SNP calls are packed 2 bits per SNP, 128 per 32-byte slot (0 = no call,
// 1 = AA, 2 = AB, 3 = BB), so 1,000 SNPs fill 8 slots. No VeilCore form packs SNPs today:
// this would need a new slot type in the SDK (not a contract change). Input binding is the
// same leaf check as the 16-locus circuit: leaves are public constants, and a minimum number
// of SNPs called on both sides is part of the answer (with one SNP called, the similarity is
// 1, 0.5 or 0, which would read that SNP).
// SPDX-License-Identifier: Apache-2.0

import { Circuit, type Wire, ZERO } from "./circuit.ts";
import { constantWires } from "./compare-circuit.ts";
import { leafCircuit } from "./sha256-circuit.ts";

export type SnpParams = {
  snps: number;
  /** Similarity threshold as a fraction p/q: holds when similarity >= p/q. */
  p: number;
  q: number;
  /** At least this many SNPs must be called on both sides, or there is no answer. */
  minCalled: number;
  /** The packed slots' leaves of each record (public). */
  referenceLeaves: Uint8Array[];
  candidateLeaves: Uint8Array[];
};

/** Multiply a little-endian vector by a small constant (shift and add), widening to `bits`. */
const mulConst = (c: Circuit, x: Wire[], k: number, bits: number): Wire[] => {
  let acc: Wire[] = Array.from({ length: bits }, () => ZERO);
  for (let s = 0; 2 ** s <= k; s++) {
    if ((Math.floor(k / 2 ** s) & 1) === 0) continue;
    const shifted: Wire[] = Array.from({ length: bits }, (_, i) => (i - s >= 0 && i - s < x.length ? x[i - s] : ZERO));
    acc = c.add(acc, shifted);
  }
  return acc;
};

/** 1 when x >= y (little-endian, equal length): the carry out of x + not(y) + 1. */
const geq = (c: Circuit, x: Wire[], y: Wire[]): Wire => {
  let carry: Wire = c.not(ZERO);
  for (let i = 0; i < x.length; i++) {
    const ny = c.not(y[i]);
    const axc = c.xor(x[i], carry);
    const bxc = c.xor(ny, carry);
    carry = c.xor(carry, c.and(axc, bxc));
  }
  return carry;
};

export const buildSnpCircuit = ({ snps, p, q, minCalled, referenceLeaves, candidateLeaves }: SnpParams) => {
  const slots = Math.ceil(snps / 128);
  const c = new Circuit();
  const take = (party: 0 | 1) => {
    const values = Array.from({ length: slots }, () => c.input(party, 256));
    const salts = Array.from({ length: slots }, () => c.input(party, 184));
    return { values, salts };
  };
  const A = take(0);
  const B = take(1);
  if (referenceLeaves.length !== slots || candidateLeaves.length !== slots) throw new Error("one leaf per packed slot");
  if (!Number.isInteger(minCalled) || minCalled < 1 || minCalled > snps) throw new Error("minCalled is 1 to the number of SNPs");
  const bound = (own: typeof A, leaves: Uint8Array[]): Wire =>
    c.all(own.values.map((v, i) => c.equal(leafCircuit(c, v, own.salts[i]), constantWires(leaves[i]))));
  const okA = bound(A, referenceLeaves);
  const okB = bound(B, candidateLeaves);

  const called: Wire[] = [];
  const one: Wire[] = [];
  const two: Wire[] = [];
  for (let s = 0; s < snps; s++) {
    const slot = Math.floor(s / 128);
    const o = (s % 128) * 2;
    const [a0, a1] = [A.values[slot][o], A.values[slot][o + 1]];
    const [b0, b1] = [B.values[slot][o], B.values[slot][o + 1]];
    const both = c.and(c.or(a0, a1), c.or(b0, b1));
    const same = c.and(c.not(c.xor(a0, b0)), c.not(c.xor(a1, b1)));
    const t = c.and(c.and(a0, b0), c.xor(a1, b1)); // AA vs BB: distance 2
    called.push(both);
    two.push(t);
    one.push(c.and(both, c.and(c.not(same), c.not(t))));
  }
  const bits = Math.ceil(Math.log2(2 * snps + 2)) + Math.ceil(Math.log2(2 * q + 2));
  const N = c.count(called, bits);
  const D1 = c.count(one, bits);
  const D2 = c.count(two, bits);
  const D = c.add(D1, [ZERO, ...D2.slice(0, bits - 1)]); // D1 + 2*D2
  // similarity = 1 - D / (2N) >= p/q   <=>   2(q - p) N >= q D
  const lhs = mulConst(c, N, 2 * (q - p), bits);
  const rhs = mulConst(c, D, q, bits);
  const valid = c.and(c.and(okA, okB), c.atLeast(N, minCalled));
  c.outputs = [valid, c.and(valid, geq(c, lhs, rhs))];
  return { circuit: c, slots };
};

/** The same comparison in the clear, for tests. Calls are 0..3 per SNP. */
export const snpReference = (a: number[], b: number[], p: number, q: number, minCalled: number): [number, number] => {
  let N = 0;
  let D = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === 0 || b[i] === 0) continue;
    N++;
    D += Math.abs(a[i] - b[i]) === 0 ? 0 : (a[i] === 2 || b[i] === 2 ? 1 : 2);
  }
  const valid = N >= minCalled;
  return [valid ? 1 : 0, valid && 2 * (q - p) * N >= q * D ? 1 : 0];
};

/** Pack 2-bit calls into 32-byte slot values. */
export const packSnps = (calls: number[], slots: number): Uint8Array[] => {
  const out = Array.from({ length: slots }, () => new Uint8Array(32));
  calls.forEach((g, s) => {
    const slot = Math.floor(s / 128);
    const bit = (s % 128) * 2;
    out[slot][bit >> 3] |= g << (bit & 7);
  });
  return out;
};
