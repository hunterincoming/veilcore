// The two-party comparison circuit. Each side puts in only the values and salts of the
// comparable slots of ITS OWN sealed record. The leaves of both records are PUBLIC CONSTANTS
// of the circuit: both sides saw them, and each checked the other's against the record
// commitment before the circuit was built. So neither side can feed in a wrong leaf to make
// the other's check fail (an earlier version took the leaves as private inputs, and an
// honest side could be framed that way).
//
// Outputs (2 bits, nothing else):
//   valid   both sides' values hash to their record's leaves, AND at least `minPresent`
//           comparable slots are present (non-zero) on both sides
//   result  valid AND (the comparison holds)
//
// `valid = 0` does not say which condition failed or whose input it was. It cannot name
// anyone: with this prototype's engine either side can make it 0 or 1 by cheating.
//
// The comparison counts a comparable slot as a difference when both values are present and
// they differ. For "atLeast" that is the rule proveDistinct uses on chain (claims contract,
// checkDistinct), where a missing marker can only hurt the prover. "atMost" (identity) has
// no on-chain twin, and there a missing marker HELPS whoever wants "same". That is why the
// minimum number present on both sides is part of the circuit and of the answer.
// SPDX-License-Identifier: Apache-2.0

import { Circuit, ONE, type Wire, ZERO } from "./circuit.ts";
import { leafCircuit, sha256Message } from "./sha256-circuit.ts";

export type Comparison = { op: "atLeast" | "atMost"; n: number };

export type CompareParams = {
  /** The comparable slots, from the form both records were sealed under. */
  slots: number[];
  comparison: Comparison;
  /** At least this many comparable slots must be present on both sides, or there is no answer. */
  minPresent: number;
  /** All 16 leaves of the reference record and of the candidate record (public). */
  referenceLeaves: Uint8Array[];
  candidateLeaves: Uint8Array[];
};

export type CompareCircuit = {
  circuit: Circuit;
  params: CompareParams;
  /** Bits each party puts in, in order: its values, then its salts. */
  inputBits: number;
};

const VALUE = 256;
const SALT = 184;

/** The prototype's own floor for `minPresent`: three quarters of the comparable slots. */
export const minPresentFloor = (comparableSlots: number): number => Math.ceil((comparableSlots * 3) / 4);

/** Why these parameters are refused, or undefined when they are acceptable. */
export const refuseParams = (m: number, comparison: Comparison, minPresent: number): string | undefined => {
  if (!Number.isInteger(m) || m < 1 || m > 16) return "a form has 1 to 16 comparable slots";
  if (comparison?.op !== "atLeast" && comparison?.op !== "atMost") return "the comparison is atLeast or atMost";
  if (!Number.isInteger(comparison.n)) return "the threshold is a whole number";
  if (!Number.isInteger(minPresent) || minPresent > m || minPresent < minPresentFloor(m))
    return `the minimum present on both sides is ${minPresentFloor(m)} to ${m} for this form`;
  if (comparison.op === "atLeast" && (comparison.n < 1 || comparison.n > m))
    return "'at least n differ' needs n from 1 to the number of comparable slots (0 always holds)";
  if (comparison.op === "atMost" && (comparison.n < 0 || comparison.n >= minPresent))
    return "'at most n differ' needs n below the minimum present on both sides (otherwise it can hold trivially)";
  // In the identity direction a marker left out cannot count against "same", so a side
  // could leave out the markers that differ. Identity therefore needs the whole panel.
  if (comparison.op === "atMost" && minPresent !== m)
    return "'at most n differ' (identity) needs every comparable marker present on both sides";
  return undefined;
};

/** A 32-byte public value as constant wires, each byte least significant bit first. */
export const constantWires = (bytes: Uint8Array): Wire[] => {
  const out: Wire[] = [];
  for (const b of bytes) for (let k = 0; k < 8; k++) out.push((b >> k) & 1 ? ONE : ZERO);
  return out;
};

export const buildCompareCircuit = (params: CompareParams): CompareCircuit => {
  const { slots, comparison, minPresent, referenceLeaves, candidateLeaves } = params;
  const m = slots.length;
  const refused = refuseParams(m, comparison, minPresent);
  if (refused) throw new Error(refused);
  for (const leaves of [referenceLeaves, candidateLeaves]) {
    if (leaves.length !== 16 || leaves.some((l) => l.length !== 32)) throw new Error("a record has 16 leaves of 32 bytes");
  }
  const c = new Circuit();
  const take = (party: 0 | 1) => {
    const values: Wire[][] = [];
    const salts: Wire[][] = [];
    for (let i = 0; i < m; i++) values.push(c.input(party, VALUE));
    for (let i = 0; i < m; i++) salts.push(c.input(party, SALT));
    return { values, salts };
  };
  const A = take(0); // reference
  const B = take(1); // candidate

  // Input binding: each side's values must hash to its record's public leaves.
  const bound = (own: typeof A, leaves: Uint8Array[]): Wire =>
    c.all(own.values.map((v, i) => c.equal(leafCircuit(c, v, own.salts[i]), constantWires(leaves[slots[i]]))));
  const okA = bound(A, referenceLeaves);
  const okB = bound(B, candidateLeaves);

  // The comparison, and how many slots it really covered.
  const both: Wire[] = [];
  const differs: Wire[] = [];
  A.values.forEach((x, i) => {
    const y = B.values[i];
    const present = c.and(c.nonzero(x), c.nonzero(y));
    both.push(present);
    differs.push(c.and(c.not(c.equal(x, y)), present));
  });
  const bits = Math.ceil(Math.log2(m + 2));
  const enough = c.atLeast(c.count(both, bits), minPresent);
  const count = c.count(differs, bits);
  const holds =
    comparison.op === "atLeast"
      ? c.atLeast(count, comparison.n)
      : c.not(c.atLeast(count, comparison.n + 1));
  const valid = c.and(c.and(okA, okB), enough);
  c.outputs = [valid, c.and(valid, holds)];
  return { circuit: c, params, inputBits: m * (VALUE + SALT) };
};

/** One side's input bits: its own values, then its own salts, for the comparable slots. */
export const inputBitsFor = (slots: number[], own: { values: Uint8Array[]; salts: Uint8Array[] }): Uint8Array => {
  const parts: Uint8Array[] = [];
  for (const s of slots) parts.push(own.values[s]);
  for (const s of slots) parts.push(own.salts[s]);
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

// ───────────────────────────── the lighter circuit: packed alleles, one binding hash a side

export type PackedParams = {
  loci: number;
  alleleBits: number;
  comparison: Comparison;
  minPresent: number;
  /** Each record's lab-signed binding, SHA-256(packed alleles || 15-byte salt) (public). */
  referenceBinding: Uint8Array;
  candidateBinding: Uint8Array;
};

/**
 * The same comparison and the same two output bits as buildCompareCircuit, over packed
 * alleles (binding.ts). Each side puts in its packed alleles and its binding salt; the
 * circuit hashes them once and compares with that record's binding. A locus counts as
 * present when either allele is non-zero.
 */
export const buildPackedCompareCircuit = (params: PackedParams): CompareCircuit => {
  const { loci: m, alleleBits, comparison, minPresent, referenceBinding, candidateBinding } = params;
  const refused = refuseParams(m, comparison, minPresent);
  if (refused) throw new Error(refused);
  if (alleleBits !== 10 && alleleBits !== 16) throw new Error("a binding uses 10 or 16 bits per allele");
  if (referenceBinding.length !== 32 || candidateBinding.length !== 32) throw new Error("a binding is 32 bytes");
  const valueBits = Math.ceil((m * 2 * alleleBits) / 8) * 8;
  const c = new Circuit();
  const take = (party: 0 | 1) => ({ packed: c.input(party, valueBits), salt: c.input(party, 120) });
  const A = take(0);
  const B = take(1);
  const okA = c.equal(sha256Message(c, [...A.packed, ...A.salt]), constantWires(referenceBinding));
  const okB = c.equal(sha256Message(c, [...B.packed, ...B.salt]), constantWires(candidateBinding));
  const both: Wire[] = [];
  const differs: Wire[] = [];
  for (let i = 0; i < m; i++) {
    const x = A.packed.slice(i * 2 * alleleBits, (i + 1) * 2 * alleleBits);
    const y = B.packed.slice(i * 2 * alleleBits, (i + 1) * 2 * alleleBits);
    const present = c.and(c.nonzero(x), c.nonzero(y));
    both.push(present);
    differs.push(c.and(c.not(c.equal(x, y)), present));
  }
  const bits = Math.ceil(Math.log2(m + 2));
  const enough = c.atLeast(c.count(both, bits), minPresent);
  const count = c.count(differs, bits);
  const holds = comparison.op === "atLeast" ? c.atLeast(count, comparison.n) : c.not(c.atLeast(count, comparison.n + 1));
  const valid = c.and(c.and(okA, okB), enough);
  c.outputs = [valid, c.and(valid, holds)];
  return { circuit: c, params: params as unknown as CompareParams, inputBits: valueBits + 120 };
};
