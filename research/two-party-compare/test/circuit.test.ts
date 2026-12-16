// The circuits, checked in the clear against the reference implementation, and the
// garbled evaluation checked against the clear one.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import { leavesOf } from "../../../contract/src/fields.ts";
import { Circuit, bitsOf, circuitId, evaluate, toBristol } from "../src/circuit.ts";
import { buildCompareCircuit, inputBitsFor } from "../src/compare-circuit.ts";
import { distinctCandidate, nearCandidate, reference, sameCandidate } from "../src/fixtures.ts";
import { evaluateGarbled, garble, labelOf } from "../src/garble.ts";
import { leafCircuit } from "../src/sha256-circuit.ts";
import { buildSnpCircuit, packSnps, snpReference } from "../src/snp-circuit.ts";

const unhex = (s: string) => new Uint8Array(Buffer.from(s, "hex"));
const ALL = [...Array(16).keys()];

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

const clear = (refFile = reference(), candFile = distinctCandidate(), op: "atLeast" | "atMost" = "atLeast", n = 3, cheat?: { side: 0 | 1; values: Uint8Array[] }) => {
  const r = sealFieldSetFile(refFile);
  const c = sealFieldSetFile(candFile);
  const cc = buildCompareCircuit({ slots: ALL, comparison: { op, n } });
  const rv = cheat?.side === 0 ? cheat.values : r.fieldSet.values;
  const cv = cheat?.side === 1 ? cheat.values : c.fieldSet.values;
  const in0 = inputBitsFor(ALL, { values: rv, salts: r.fieldSet.salts }, leavesOf(c.fieldSet));
  const in1 = inputBitsFor(ALL, { values: cv, salts: c.fieldSet.salts }, leavesOf(r.fieldSet));
  return Array.from(evaluate(cc.circuit, in0, in1));
};

test("in the clear: 4 loci differ, so 'at least 3 differ' holds and 'at least 5' does not", () => {
  assert.deepEqual(clear(reference(), distinctCandidate(), "atLeast", 3), [1, 1, 1]);
  assert.deepEqual(clear(reference(), distinctCandidate(), "atLeast", 4), [1, 1, 1]);
  assert.deepEqual(clear(reference(), distinctCandidate(), "atLeast", 5), [1, 1, 0]);
});

test("in the clear: the same genotype sealed twice is identical ('at most 0 differ')", () => {
  assert.deepEqual(clear(reference(), sameCandidate(), "atMost", 0), [1, 1, 1]);
  assert.deepEqual(clear(reference(), sameCandidate(), "atLeast", 1), [1, 1, 0]);
});

test("in the clear: an absent locus never counts as a difference", () => {
  // nearCandidate: one locus differs, one is absent.
  assert.deepEqual(clear(reference(), nearCandidate(), "atMost", 1), [1, 1, 1]);
  assert.deepEqual(clear(reference(), nearCandidate(), "atLeast", 2), [1, 1, 0]);
});

test("in the clear: values other than the sealed ones are caught, and the answer withheld", () => {
  const junk = Array.from({ length: 16 }, () => new Uint8Array(randomBytes(32)));
  assert.deepEqual(clear(reference(), distinctCandidate(), "atLeast", 3, { side: 1, values: junk }), [1, 0, 0]);
  assert.deepEqual(clear(reference(), distinctCandidate(), "atLeast", 3, { side: 0, values: junk }), [0, 1, 0]);
  // The subtle cheat: change one locus by one repeat to move the count.
  const r = sealFieldSetFile(reference());
  const nudged = r.fieldSet.values.map((v) => new Uint8Array(v));
  nudged[3] = sealFieldSetFile({ ...reference(), values: reference().values.map((x, i) => (i === 3 ? { text: "155/161" } : x)) }).fieldSet.values[3];
  assert.deepEqual(clear(reference(), sameCandidate(), "atMost", 0, { side: 0, values: nudged }), [0, 1, 0]);
});

test("garbled evaluation equals the clear one on random inputs", () => {
  const cc = buildCompareCircuit({ slots: [0, 5], comparison: { op: "atLeast", n: 1 } });
  const c = cc.circuit;
  for (let trial = 0; trial < 5; trial++) {
    const in0 = Uint8Array.from(randomBytes(c.inputs[0].length), (x) => x & 1);
    const in1 = Uint8Array.from(randomBytes(c.inputs[1].length), (x) => x & 1);
    const g = garble(c);
    const labels = new Map<number, Uint8Array>();
    c.inputs[0].forEach((w, i) => labels.set(w, labelOf(g, w, in0[i])));
    c.inputs[1].forEach((w, i) => labels.set(w, labelOf(g, w, in1[i])));
    assert.deepEqual(evaluateGarbled(c, labels, g.tables, g.decode), evaluate(c, in0, in1));
  }
});

test("the circuit id is fixed by the comparison, and the Bristol header is well formed", () => {
  const a = buildCompareCircuit({ slots: [0, 1], comparison: { op: "atLeast", n: 1 } }).circuit;
  const b = buildCompareCircuit({ slots: [0, 1], comparison: { op: "atLeast", n: 1 } }).circuit;
  const d = buildCompareCircuit({ slots: [0, 1], comparison: { op: "atLeast", n: 2 } }).circuit;
  assert.equal(circuitId(a), circuitId(b));
  assert.notEqual(circuitId(a), circuitId(d));
  const lines = toBristol(a).split("\n");
  const [gates, wires] = lines[0].split(" ").map(Number);
  assert.equal(lines[1], `2 ${a.inputs[0].length} ${a.inputs[1].length}`);
  assert.equal(lines[2], "1 3");
  assert.equal(lines.filter((l) => /(XOR|AND|INV)$/.test(l)).length, gates);
  assert.ok(wires > a.nWires);
});

test("1,000-SNP circuit: Rogers similarity at 91 % agrees with the plain computation", () => {
  const { circuit: c, slots } = buildSnpCircuit({ snps: 1000, p: 91, q: 100 });
  for (const flips of [0, 30, 60, 90, 120]) {
    const a = Array.from({ length: 1000 }, () => 1 + randomInt(3));
    const b = a.slice();
    for (let k = 0; k < flips; k++) b[randomInt(1000)] = randomInt(4);
    const salts = Array.from({ length: slots }, () => new Uint8Array(randomBytes(23)));
    const pa = packSnps(a, slots);
    const pb = packSnps(b, slots);
    // Leaves are not checked here (binding is tested above); feed matching leaves.
    const leaf = (vs: Uint8Array[]) => vs.map((v, i) => {
      const k = new Circuit();
      const x = k.input(0, 256);
      const s = k.input(0, 184);
      k.input(1, 1);
      k.outputs = leafCircuit(k, x, s);
      const bits = evaluate(k, Uint8Array.from([...bitsOf(v), ...bitsOf(salts[i])]), new Uint8Array(1));
      return Uint8Array.from({ length: 32 }, (_, j) => bits.slice(j * 8, j * 8 + 8).reduce((acc, bit, t) => acc | (bit << t), 0));
    });
    const bitsFor = (vs: Uint8Array[], peer: Uint8Array[]) =>
      Uint8Array.from([...vs.flatMap((v) => [...bitsOf(v)]), ...salts.flatMap((s) => [...bitsOf(s)]), ...peer.flatMap((l) => [...bitsOf(l)])]);
    const out = evaluate(c, bitsFor(pa, leaf(pb)), bitsFor(pb, leaf(pa)));
    assert.deepEqual(Array.from(out), [1, 1, snpReference(a, b, 91, 100) ? 1 : 0], `${flips} changes`);
  }
});
