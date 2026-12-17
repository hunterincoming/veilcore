// MEASUREMENT of a second engine: emp-ag (authenticated garbling by the protocol's authors;
// "AI-assisted rewrite, not yet audited" in its own words), on the same Bristol circuit.
// It is not wired into protocol.ts. Each party is its own process (engine-emp/, built
// outside the repo; set VC2PC_EMP to the binary). A proxy between them flips one bit in
// transit and the test records which side noticed.
//
// What this shows and no more: for the changes tried, the side receiving changed bytes
// never accepted a wrong answer. It is not a proof.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { bindingOf, lociOf, packAlleles } from "../src/binding.ts";
import { bitsOf, evaluate, toBristol } from "../src/circuit.ts";
import { buildPackedCompareCircuit } from "../src/compare-circuit.ts";
import { distinctCandidate, reference } from "../src/fixtures.ts";
import { type Flip, startProxy } from "./tamper-proxy.ts";
import { type Side, verdict, whoNoticed } from "./who-stopped.ts";

const BIN = process.env.VC2PC_EMP ?? "";
const o = { skip: existsSync(BIN) ? false : "set VC2PC_EMP to a built engine-emp binary (see engine-emp/README.md)" };

const dir = mkdtempSync(join(tmpdir(), "vc-2pc-emp-"));
after(() => rmSync(dir, { recursive: true, force: true }));

// The lab-binding circuit for the two fixture records. emp party 1 evaluates; we give it
// the candidate's input, and party 2 (garbler) the reference's.
const p = { loci: 16, alleleBits: 10 };
const salts = [new Uint8Array(15).fill(3), new Uint8Array(15).fill(9)];
const packed = [reference(), distinctCandidate()].map((f) => packAlleles(lociOf(f), p));
const cc = buildPackedCompareCircuit({
  ...p, comparison: { op: "atLeast", n: 3 }, minPresent: 12,
  referenceBinding: bindingOf(packed[0], salts[0]), candidateBinding: bindingOf(packed[1], salts[1]),
});
const circuitPath = join(dir, "packed.txt");
writeFileSync(circuitPath, toBristol(cc.circuit));
const bitString = (alleles: Uint8Array, salt: Uint8Array) => Array.from([...bitsOf(alleles), ...bitsOf(salt)]).join("");
const inputs = { reference: bitString(packed[0], salts[0]), candidate: bitString(packed[1], salts[1]) };
const truthOf = (ref: string, cand: string) =>
  Array.from(evaluate(cc.circuit, Uint8Array.from(ref, Number), Uint8Array.from(cand, Number))).join("");

const runParty = (party: 1 | 2, port: number, input: string): Promise<Side & Record<string, unknown>> =>
  new Promise((resolve) => {
    const proc = spawn(BIN, [String(party), "--port", String(port), "--first", "2", "--circuit", circuitPath], { stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    proc.stdout.on("data", (d) => (out += d));
    proc.stderr.on("data", (d) => (err += d));
    let killed = false;
    const timer = setTimeout(() => { killed = true; proc.kill(); }, 60_000);
    proc.on("close", () => {
      clearTimeout(timer);
      try {
        resolve(JSON.parse(out.trim()));
      } catch {
        const last = err.trim().split("\n").pop() ?? "";
        resolve({ ok: false, error: killed ? "killed after waiting 60 s" : last.replace(/ at \/.*$/, "") || "stopped without a result" });
      }
    });
    proc.stdin.end(`${input}\n`);
  });

let nextBase = 26000 + Math.floor(Math.random() * 300) * 20;
/** Run both parties through the proxy. Link 0 is the connection party 1 dialed, link 1 the one party 2 dialed. */
const runPair = async (ref: string, cand: string, flip?: Flip) => {
  nextBase += 20;
  const [P, Q] = [nextBase, nextBase + 10];
  const proxy = await startProxy([{ listen: P + 2, forwardTo: Q + 2 }, { listen: Q + 1, forwardTo: P + 1 }], flip);
  const [evaluator, garbler] = await Promise.all([runParty(1, P, cand), runParty(2, Q, ref)]);
  proxy.close();
  return { evaluator, garbler, counts: proxy.counts, flipped: proxy.flipped };
};

test("emp-ag: the lab-binding comparison between two processes gives the true answer; other alleles than the bound ones give 'no result' on both sides", o, async () => {
  const honest = await runPair(inputs.reference, inputs.candidate);
  assert.equal(honest.evaluator.output, "11");
  assert.equal(honest.garbler.output, "11");
  console.log(`  evaluator ${JSON.stringify(honest.evaluator)}`);
  console.log(`  garbler   ${JSON.stringify(honest.garbler)}`);
  console.log(`  bytes through the proxy [dialer->listener, listener->dialer] per connection: ${JSON.stringify(honest.counts)}`);
  // The reference side (garbler) puts in the candidate's alleles to look identical.
  const fake = bitString(packed[1], salts[0]);
  assert.equal(truthOf(fake, inputs.candidate), "00");
  const cheat = await runPair(fake, inputs.candidate);
  assert.equal(cheat.evaluator.output, "00");
  assert.equal(cheat.garbler.output, "00");
});

test("emp-ag: one bit flipped in transit, at about 100 places across all four directions, never makes the receiving side accept a wrong answer", o, async () => {
  const clean = await runPair(inputs.reference, inputs.candidate);
  const truth = "11";
  const tally: Record<string, number> = {};
  const lines: string[] = [];
  for (const link of [0, 1]) {
    for (const fromDialer of [true, false]) {
      const total = clean.counts[link][fromDialer ? 0 : 1];
      if (total === 0) continue;
      // Thirty places per direction: the first and last bytes, and evenly between.
      const n = Math.min(30, total);
      const offsets = [...new Set(Array.from({ length: n }, (_, i) => (i < 3 ? i * 5 : i >= n - 6 ? total - 1 - (n - 1 - i) * 7 : Math.floor((i * total) / n))))].filter((x) => x >= 0 && x < total);
      for (const offset of offsets) {
        const r = await runPair(inputs.reference, inputs.candidate, { link, fromDialer, offset });
        // On link 0 party 1 (evaluator) dialed; on link 1 party 2 (garbler) dialed.
        const senderIsEvaluator = (link === 0) === fromDialer;
        const [sender, receiver] = senderIsEvaluator ? [r.evaluator, r.garbler] : [r.garbler, r.evaluator];
        const rv = verdict(receiver, truth);
        const sv = verdict(sender, truth);
        const who = r.flipped ? whoNoticed(rv, sv) : "flip not applied";
        tally[who] = (tally[who] ?? 0) + 1;
        lines.push(`${senderIsEvaluator ? "evaluator->garbler" : "garbler->evaluator"} | conn ${link} | byte ${offset} of ${total} | noticed by: ${who} | receiver: ${rv}${receiver.ok ? "" : ` (${receiver.error})`} | sender: ${sv}${sender.ok ? "" : ` (${sender.error})`}`);
        assert.notEqual(rv, "WRONG ANSWER", lines[lines.length - 1]);
        // The sender's own answer must not be wrong either.
        assert.notEqual(sv, "WRONG ANSWER", lines[lines.length - 1]);
      }
    }
  }
  console.log(lines.map((l) => `  ${l}`).join("\n"));
  console.log(`  TALLY ${JSON.stringify(tally)}`);
});
