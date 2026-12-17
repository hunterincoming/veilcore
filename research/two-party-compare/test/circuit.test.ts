// The circuits, checked in the clear against the reference implementation, and the
// garbled evaluation checked against the clear one. No install needed.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { type FieldSetFile, sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import { leafOf, leavesOf } from "../../../contract/src/fields.ts";
import { Circuit, bitsOf, circuitId, evaluate, toBristol } from "../src/circuit.ts";
import { bindingOf, packAlleles } from "../src/binding.ts";
import { buildCompareCircuit, buildPackedCompareCircuit, inputBitsFor, minPresentFloor, refuseParams } from "../src/compare-circuit.ts";
import { distinctCandidate, file, nearCandidate, reference, referenceLoci, sameCandidate } from "../src/fixtures.ts";
import { decodeLabels, evaluateGarbled, garble, labelOf, readReturnedLabels, sessionKey } from "../src/garble.ts";
import { leafCircuit } from "../src/sha256-circuit.ts";
import { buildSnpCircuit, packSnps, snpReference } from "../src/snp-circuit.ts";

import { clear } from "./clear.ts";

const unhex = (s: string) => new Uint8Array(Buffer.from(s, "hex"));

test("the leaf circuit gives the conformance vectors' leaves", () => {
  const v = JSON.parse(readFileSync(new URL("../../../contract/vectors/fields-v1.json", import.meta.url), "utf8"));
  const c = new Circuit();
  const value = c.input(0, 256);
  const salt = c.input(0, 184);
  c.input(1, 1);
  c.outputs = leafCircuit(c, value, salt);
  for (const set of v.fieldSets) {
    const e = set.expected;
    e.slotValues.forEach((sv: string, i: number) => {
      const out = evaluate(c, Uint8Array.from([...bitsOf(unhex(sv)), ...bitsOf(unhex(e.salts[i]))]), new Uint8Array(1));
      assert.deepEqual(out, bitsOf(unhex(e.leaves[i])), `${set.name}, slot ${i}`);
    });
  }
});

test("in the clear: 4 loci differ, so 'at least 3 differ' holds and 'at least 5' does not", () => {
  assert.deepEqual(clear(reference(), distinctCandidate(), "atLeast", 3), [1, 1]);
  assert.deepEqual(clear(reference(), distinctCandidate(), "atLeast", 4), [1, 1]);
  assert.deepEqual(clear(reference(), distinctCandidate(), "atLeast", 5), [1, 0]);
});

test("in the clear: the same genotype sealed twice is identical ('at most 0 differ')", () => {
  assert.deepEqual(clear(reference(), sameCandidate(), "atMost", 0, { minPresent: 16 }), [1, 1]);
  assert.deepEqual(clear(reference(), sameCandidate(), "atLeast", 1), [1, 0]);
});

test("in the clear: one absent locus is not counted as a difference, and 15 present is enough", () => {
  // nearCandidate: one locus differs, one is absent.
  assert.deepEqual(clear(reference(), nearCandidate(), "atLeast", 1), [1, 1]);
  assert.deepEqual(clear(reference(), nearCandidate(), "atLeast", 2), [1, 0]);
  // ...but not when the request requires all 16 present on both sides, as identity always does.
  assert.deepEqual(clear(reference(), nearCandidate(), "atLeast", 1, { minPresent: 16 }), [0, 0]);
  assert.deepEqual(clear(reference(), nearCandidate(), "atMost", 1, { minPresent: 16 }), [0, 0]);
});

test("in the clear, with every party running the circuit as written: other values give no answer", () => {
  const junk = Array.from({ length: 16 }, () => new Uint8Array(randomBytes(32)));
  assert.deepEqual(clear(reference(), distinctCandidate(), "atLeast", 3, { cheat: { side: 1, values: junk } }), [0, 0]);
  assert.deepEqual(clear(reference(), distinctCandidate(), "atLeast", 3, { cheat: { side: 0, values: junk } }), [0, 0]);
  // The subtle cheat: change one locus by one repeat to move the count.
  const r = sealFieldSetFile(reference());
  const nudged = r.fieldSet.values.map((v) => new Uint8Array(v));
  nudged[3] = sealFieldSetFile(file("x", referenceLoci().map((x, i) => (i === 3 ? "155/161" : x)))).fieldSet.values[3];
  assert.deepEqual(clear(reference(), sameCandidate(), "atMost", 0, { minPresent: 16, cheat: { side: 0, values: nudged } }), [0, 0]);
});

test("trivial and out-of-range comparisons are refused", () => {
  const floor = minPresentFloor(16);
  assert.equal(floor, 12);
  assert.match(refuseParams(16, { op: "atLeast", n: 0 }, 12) ?? "", /0 always holds/);
  assert.match(refuseParams(16, { op: "atLeast", n: 17 }, 12) ?? "", /1 to the number/);
  assert.match(refuseParams(16, { op: "atMost", n: 12 }, 12) ?? "", /trivially/);
  assert.match(refuseParams(16, { op: "atMost", n: 16 }, 16) ?? "", /trivially/);
  assert.match(refuseParams(16, { op: "atMost", n: 0 }, 11) ?? "", /minimum present/);
  assert.match(refuseParams(16, { op: "atMost", n: 0 }, 17) ?? "", /minimum present/);
  assert.match(refuseParams(16, { op: "atMost", n: 0.5 }, 12) ?? "", /whole number/);
  assert.match(refuseParams(0, { op: "atMost", n: 0 }, 0) ?? "", /1 to 16 comparable/);
  // Identity needs the whole panel: with 12 of 16 a side could leave out 4 markers that differ.
  for (const min of [12, 13, 14, 15]) assert.match(refuseParams(16, { op: "atMost", n: 0 }, min) ?? "", /every comparable marker present/);
  assert.equal(refuseParams(16, { op: "atMost", n: 0 }, 16), undefined);
  assert.equal(refuseParams(16, { op: "atLeast", n: 3 }, 12), undefined);
  assert.equal(refuseParams(16, { op: "atLeast", n: 16 }, 16), undefined);
});

const small = () => {
  const leaves = (seed: number) => Array.from({ length: 16 }, (_, i) => leafOf(new Uint8Array(32).fill(seed + i), new Uint8Array(23).fill(i)));
  return buildCompareCircuit({ slots: [0, 5], comparison: { op: "atLeast", n: 1 }, minPresent: 2, referenceLeaves: leaves(1), candidateLeaves: leaves(40) });
};

test("garbled evaluation equals the clear one on random inputs, and the garbler reads the same bits from the returned labels", () => {
  const c = small().circuit;
  const key = sessionKey("test");
  for (let trial = 0; trial < 5; trial++) {
    const in0 = Uint8Array.from(randomBytes(c.inputs[0].length), (x) => x & 1);
    const in1 = Uint8Array.from(randomBytes(c.inputs[1].length), (x) => x & 1);
    const g = garble(c, key);
    const labels = new Map<number, Uint8Array>();
    c.inputs[0].forEach((w, i) => labels.set(w, labelOf(g, w, in0[i])));
    c.inputs[1].forEach((w, i) => labels.set(w, labelOf(g, w, in1[i])));
    const out = evaluateGarbled(c, labels, g.tables, key);
    assert.deepEqual(decodeLabels(out, g.decode), evaluate(c, in0, in1));
    assert.deepEqual(readReturnedLabels(c, g, out), evaluate(c, in0, in1));
  }
});

test("garbled: a true input gives [1, 1], and a returned label that was changed in any way is not accepted", () => {
  const values = (seed: number) => Array.from({ length: 16 }, (_, i) => new Uint8Array(32).fill(seed + i));
  const salts = Array.from({ length: 16 }, (_, i) => new Uint8Array(23).fill(i));
  const cc = small();
  const c = cc.circuit;
  const key = sessionKey("test");
  const g = garble(c, key);
  const in0 = inputBitsFor([0, 5], { values: values(1), salts });
  const in1 = inputBitsFor([0, 5], { values: values(40), salts });
  const labels = new Map<number, Uint8Array>();
  c.inputs[0].forEach((w, i) => labels.set(w, labelOf(g, w, in0[i])));
  c.inputs[1].forEach((w, i) => labels.set(w, labelOf(g, w, in1[i])));
  const out = evaluateGarbled(c, labels, g.tables, key);
  assert.deepEqual(Array.from(readReturnedLabels(c, g, out) ?? []), [1, 1]);
  for (let i = 0; i < out.length; i++) {
    const bad = out.slice();
    bad[i] ^= 1;
    assert.equal(readReturnedLabels(c, g, bad), undefined);
  }
  assert.equal(readReturnedLabels(c, g, new Uint8Array(randomBytes(32))), undefined);
  assert.equal(readReturnedLabels(c, g, out.subarray(0, 16)), undefined);
  // A wrong session key garbles differently: the evaluation gives labels the garbler does not know.
  assert.equal(readReturnedLabels(c, g, evaluateGarbled(c, labels, g.tables, sessionKey("other"))), undefined);
});

test("the circuit id is fixed by the comparison, the minimum and both records' leaves; the Bristol header is well formed", () => {
  const r = leavesOf(sealFieldSetFile(reference()).fieldSet);
  const k = leavesOf(sealFieldSetFile(sameCandidate()).fieldSet);
  const mk = (n: number, minPresent: number, cand = k) =>
    buildCompareCircuit({ slots: [0, 1, 2, 3], comparison: { op: "atLeast", n }, minPresent, referenceLeaves: r, candidateLeaves: cand }).circuit;
  const a = mk(1, 3);
  assert.equal(circuitId(a), circuitId(mk(1, 3)));
  assert.notEqual(circuitId(a), circuitId(mk(2, 3)));
  assert.notEqual(circuitId(a), circuitId(mk(1, 4)));
  const other = k.map((l, i) => (i === 2 ? Uint8Array.from(l, (b, j) => (j === 0 ? b ^ 1 : b)) : l));
  assert.notEqual(circuitId(a), circuitId(mk(1, 3, other)));
  const lines = toBristol(a).split("\n");
  const [gates, wires] = lines[0].split(" ").map(Number);
  assert.equal(lines[1], `2 ${a.inputs[0].length} ${a.inputs[1].length}`);
  assert.equal(lines[2], "1 2");
  assert.equal(lines.filter((l) => /(XOR|AND|INV)$/.test(l)).length, gates);
  assert.ok(wires > a.nWires);
});

test("the packed circuit (one binding hash a side) answers as the 16-leaf circuit does, and is 16 times smaller", () => {
  const run = (refLoci: (string | null)[], candLoci: (string | null)[], op: "atLeast" | "atMost", n: number, minPresent: number, cheat?: (string | null)[]) => {
    const p = { loci: 16, alleleBits: 10 };
    const salts = [new Uint8Array(15).fill(3), new Uint8Array(15).fill(9)];
    const packed = [packAlleles(refLoci, p), packAlleles(candLoci, p)];
    const cc = buildPackedCompareCircuit({ ...p, comparison: { op, n }, minPresent, referenceBinding: bindingOf(packed[0], salts[0]), candidateBinding: bindingOf(packed[1], salts[1]) });
    const input = (i: number, v: Uint8Array) => Uint8Array.from([...bitsOf(v), ...bitsOf(salts[i])]);
    return { out: Array.from(evaluate(cc.circuit, input(0, packed[0]), input(1, cheat ? packAlleles(cheat, p) : packed[1]))), and: cc.circuit.andCount };
  };
  const ref = referenceLoci();
  const files = { distinct: distinctCandidate(), same: sameCandidate(), near: nearCandidate() };
  for (const [name, f] of Object.entries(files)) {
    const loci = f.values.map((v) => (v === null ? null : (v as { text: string }).text));
    for (const [op, n, min] of [["atLeast", 1, 12], ["atLeast", 3, 12], ["atLeast", 5, 12], ["atMost", 0, 16], ["atMost", 3, 16]] as const)
      assert.deepEqual(run(ref, loci, op, n, min).out, clear(reference(), f, op, n, { minPresent: min }), `${name} ${op} ${n}`);
  }
  // Other alleles than the bound ones: no answer.
  assert.deepEqual(run(ref, ref, "atLeast", 1, 12, ref.map((l, i) => (i === 3 ? "155/161" : l))).out, [0, 0]);
  const { and } = run(ref, ref, "atLeast", 1, 12);
  assert.ok(and < 46_000 && and * 15 < 727_555, `${and} AND gates`);
  // Alleles that do not fit are refused when packing, not silently cut.
  assert.throws(() => packAlleles(ref.map((l, i) => (i === 0 ? "233/1024" : l)), { loci: 16, alleleBits: 10 }), /does not fit/);
});

test("1,000-SNP circuit: Rogers similarity at 91 % agrees with the plain computation, and too few calls give no answer", () => {
  const slots = 8;
  const run = (a: number[], b: number[], minCalled: number) => {
    const salts = Array.from({ length: slots }, () => new Uint8Array(randomBytes(23)));
    const pa = packSnps(a, slots);
    const pb = packSnps(b, slots);
    const { circuit: c } = buildSnpCircuit({
      snps: 1000, p: 91, q: 100, minCalled,
      referenceLeaves: pa.map((v, i) => leafOf(v, salts[i])), candidateLeaves: pb.map((v, i) => leafOf(v, salts[i])),
    });
    const bitsFor = (vs: Uint8Array[]) => Uint8Array.from([...vs.flatMap((v) => [...bitsOf(v)]), ...salts.flatMap((s) => [...bitsOf(s)])]);
    return Array.from(evaluate(c, bitsFor(pa), bitsFor(pb)));
  };
  for (const flips of [0, 60, 120]) {
    const a = Array.from({ length: 1000 }, () => 1 + randomInt(3));
    const b = a.slice();
    for (let k = 0; k < flips; k++) b[randomInt(1000)] = 1 + randomInt(3);
    assert.deepEqual(run(a, b, 900), snpReference(a, b, 91, 100, 900), `${flips} changes`);
  }
  // One SNP called on the candidate side: no answer, whatever it is.
  const a = Array.from({ length: 1000 }, () => 1 + randomInt(3));
  for (const g of [1, 2, 3]) {
    const b = Array.from({ length: 1000 }, (_, i) => (i === 17 ? g : 0));
    assert.deepEqual(run(a, b, 900), [0, 0]);
  }
});
