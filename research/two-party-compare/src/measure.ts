// Measure both circuits on this machine: size, garbling, evaluation, oblivious transfer and
// bytes on the wire. `npm run measure`. Prints JSON.
// SPDX-License-Identifier: Apache-2.0

import { randomBytes } from "node:crypto";
import { memoryPair } from "./channel.ts";
import { type Circuit, evaluate } from "./circuit.ts";
import { buildCompareCircuit } from "./compare-circuit.ts";
import { decodeLabels, evaluateGarbled, garble, labelOf, sessionKey } from "./garble.ts";
import { otRecv, otSend } from "./ot.ts";
import { buildSnpCircuit } from "./snp-circuit.ts";

const ms = (t: number) => Math.round(performance.now() - t);

const run = async (name: string, build: () => Circuit) => {
  let t = performance.now();
  const c = build();
  const buildMs = ms(t);
  const in0 = Uint8Array.from(randomBytes(c.inputs[0].length), (x) => x & 1);
  const in1 = Uint8Array.from(randomBytes(c.inputs[1].length), (x) => x & 1);
  t = performance.now();
  const key = sessionKey("measure");
  const g = garble(c, key);
  const garbleMs = ms(t);
  const labels = new Map<number, Uint8Array>();
  c.inputs[0].forEach((w, i) => labels.set(w, labelOf(g, w, in0[i])));
  const [a, b] = memoryPair();
  t = performance.now();
  const [, got] = await Promise.all([
    otSend(a, c.inputs[1].map((w) => [labelOf(g, w, 0), labelOf(g, w, 1)] as [Uint8Array, Uint8Array]), "measure"),
    otRecv(b, in1, "measure"),
  ]);
  const otMs = ms(t);
  c.inputs[1].forEach((w, i) => labels.set(w, got[i]));
  t = performance.now();
  const out = decodeLabels(evaluateGarbled(c, labels, g.tables, key), g.decode);
  const evalMs = ms(t);
  const plain = evaluate(c, in0, in1);
  if (out.some((x, i) => x !== plain[i])) throw new Error(`${name}: garbled and plain disagree`);
  const bytes = g.tables.length + c.inputs[0].length * 16 + a.sent + b.sent;
  return {
    name,
    andGates: c.andCount,
    allGates: c.gates.length,
    inputBitsEach: [c.inputs[0].length, c.inputs[1].length],
    buildMs,
    garbleMs,
    otMs,
    evalMs,
    megabytesOnWire: +(bytes / 1e6).toFixed(1),
    rssMB: Math.round(process.memoryUsage().rss / 1e6),
  };
};

const leaves = (n: number) => Array.from({ length: n }, () => new Uint8Array(randomBytes(32)));

const all = [
  await run("16 SSR loci, at least 3 differ, at least 12 present on both sides (16 slots bound each side)", () =>
    buildCompareCircuit({ slots: [...Array(16).keys()], comparison: { op: "atLeast", n: 3 }, minPresent: 12, referenceLeaves: leaves(16), candidateLeaves: leaves(16) }).circuit,
  ),
  await run("1,000 SNPs, Rogers similarity >= 91 %, at least 900 called on both sides (8 packed slots bound each side)", () =>
    buildSnpCircuit({ snps: 1000, p: 91, q: 100, minCalled: 900, referenceLeaves: leaves(8), candidateLeaves: leaves(8) }).circuit,
  ),
];
console.log(JSON.stringify({ node: process.version, cpu: (await import("node:os")).cpus()[0]?.model, runs: all }, null, 2));
