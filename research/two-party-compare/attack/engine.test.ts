// The Polytune engine: whole sessions, and what happens when one side cheats. Each side's
// engine is its own process; the two talk over a TCP socket.
//
// What these tests show, and no more: the specific changes tried here are noticed by the
// honest side, which stops with no result. They are not a proof. Polytune states security
// against malicious parties (authenticated garbling, Wang-Ranellucci-Katz 2017); it is alpha
// software and has not been audited.
//
// The cheating side uses the engine binary's TEST-ONLY --tamper option, which flips one bit
// in one message it sends.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { leafOf } from "../../../contract/src/fields.ts";
import { evaluate, toBristol } from "../src/circuit.ts";
import { buildCompareCircuit, inputBitsFor } from "../src/compare-circuit.ts";
import type { Engine } from "../src/engine.ts";
import { POLYTUNE_ENGINE_ID, engineBuilt, polytuneEngine, runEngine } from "../src/engine-polytune.ts";
import { lociOf, packAlleles } from "../src/binding.ts";
import { commitmentHex, distinctCandidate, reference, sameCandidate } from "../src/fixtures.ts";
import { NO_RESULT } from "../src/protocol.ts";
import { SKIP, reasonOf, session } from "../test/helpers.ts";
import { type Side, verdict, whoNoticed } from "./who-stopped.ts";

const NO_ENGINE: string | false = engineBuilt() ? false : "the Polytune engine is not built (cargo build --release in engine/)";
const o = { skip: SKIP || NO_ENGINE };
const junk = () => Array.from({ length: 16 }, () => new Uint8Array(randomBytes(32)));
const both = (extra: { reference?: object; candidate?: object } = {}) => ({
  reference: { engine: polytuneEngine(), ...extra.reference },
  candidate: { engine: polytuneEngine(), ...extra.candidate },
});

test("Polytune engine: the 16-locus comparison between two engine processes gives the true answer, and both sides seal the same result naming the engine", o, async () => {
  const [r, c] = await session(reference(), distinctCandidate(), { op: "atLeast", n: 3 }, both());
  assert.ok(r.ok && c.ok, reasonOf(r) + reasonOf(c));
  assert.equal(r.result.holds, true);
  assert.equal(r.resultCommitment, c.resultCommitment);
  assert.equal(r.result.engine, POLYTUNE_ENGINE_ID);
  assert.equal(r.result.reference, commitmentHex(reference()));
  console.log(`  reference engine: ${JSON.stringify(r.engine)}`);
  console.log(`  candidate engine: ${JSON.stringify(c.engine)}`);
});

test("Polytune engine: 'at most 0 differ' is no for a plant that differs, with the reference given the first look", o, async () => {
  const [r, c] = await session(reference(), distinctCandidate(), { op: "atMost", n: 0 }, { ...both(), request: { minPresent: 16, firstLook: "reference" } });
  assert.ok(r.ok && c.ok, reasonOf(r) + reasonOf(c));
  assert.equal(r.result.holds, false);
  assert.equal(c.result.holds, false);
});

test("Polytune engine, the C2 cheat: a reference that feeds junk values gets no result, and flipping its output share to claim otherwise is refused by the candidate", o, async () => {
  // Same request as the semi-honest KNOWN LIMIT test, where this forgery succeeds.
  const req = { request: { minPresent: 16 } };
  const cmp = { op: "atMost" as const, n: 0 };
  // 1. Junk values, engine unchanged: both sides read valid = 0.
  const [r1, c1] = await session(reference(), distinctCandidate(), cmp, { ...req, ...both({ reference: { cheatValues: junk() } }) });
  assert.equal(reasonOf(r1), NO_RESULT);
  assert.equal(reasonOf(c1), NO_RESULT);
  // 2. Junk values, and the reference's engine flips the 'valid' bit of the output share it
  //    sends (the counterpart of flipping a decode bit). The share carries a MAC under the
  //    candidate's key, so the candidate's engine refuses it.
  const [, c2] = await session(reference(), distinctCandidate(), cmp, {
    ...req,
    ...both({ reference: { cheatValues: junk(), engine: polytuneEngine({ extra: ["--tamper", "output wire shares:0:bool-after-nonzero:0"] }) } }),
  });
  assert.equal(c2.ok, false);
  assert.match(reasonOf(c2), /engine stopped without an answer/);
  assert.match(reasonOf(c2), /message authentication code|MAC/i);
});

test("Polytune engine: a side that only LIES about what its engine said cannot get a result sealed", o, async () => {
  // The reference feeds junk, then claims its engine answered 'valid, holds'.
  const liar: Engine = {
    id: POLYTUNE_ENGINE_ID,
    compute: async (ctx) => {
      await polytuneEngine().compute(ctx);
      return Uint8Array.from([1, 1]);
    },
  };
  const [r, c] = await session(reference(), distinctCandidate(), { op: "atMost", n: 0 }, {
    request: { minPresent: 16 },
    ...both({ reference: { cheatValues: junk(), engine: liar } }),
  });
  assert.equal(reasonOf(c), NO_RESULT); // the candidate's own engine told it the truth
  assert.equal(r.ok, false); // and nobody confirms the liar's result
});

test("Polytune engine: a candidate that changes the output message it sends back is refused by the reference", o, async () => {
  // Same clone on both sides: the true answer to 'at least 3 differ' is no.
  const [r] = await session(reference(), sameCandidate(), { op: "atLeast", n: 3 }, both({
    candidate: { engine: polytuneEngine({ extra: ["--tamper", "lambda:0:bool-after-nonzero:0"] }) },
  }));
  assert.equal(r.ok, false);
  assert.match(reasonOf(r), /engine stopped without an answer/);
});

test("Polytune engine, lab-binding mode (one hash a side): the 16-locus comparison, and the C2 cheat failing, on the lighter circuit", o, async () => {
  const lb = { binding: "lab-binding/v1" as const };
  const [r, c] = await session(reference(), distinctCandidate(), { op: "atLeast", n: 3 }, { ...both(), request: lb });
  assert.ok(r.ok && c.ok, reasonOf(r) + reasonOf(c));
  assert.equal(r.result.holds, true);
  assert.equal(r.resultCommitment, c.resultCommitment);
  console.log(`  lab-binding reference engine: ${JSON.stringify(r.engine)} timings ${JSON.stringify(r.timings)}`);
  console.log(`  lab-binding candidate engine: ${JSON.stringify(c.engine)} timings ${JSON.stringify(c.timings)}`);
  // The reference holds the true record but puts in the candidate's alleles to get 'same'.
  const fake = packAlleles(lociOf(distinctCandidate()), { loci: 16, alleleBits: 10 });
  const req = { request: { ...lb, minPresent: 16 } };
  const cmp = { op: "atMost" as const, n: 0 };
  const [r1, c1] = await session(reference(), distinctCandidate(), cmp, { ...req, ...both({ reference: { cheatPacked: fake } }) });
  assert.equal(reasonOf(r1), NO_RESULT);
  assert.equal(reasonOf(c1), NO_RESULT);
  const [, c2] = await session(reference(), distinctCandidate(), cmp, {
    ...req,
    ...both({ reference: { cheatPacked: fake, engine: polytuneEngine({ extra: ["--tamper", "output wire shares:0:bool-after-nonzero:0"] }) } }),
  });
  assert.equal(c2.ok, false);
  assert.match(reasonOf(c2), /engine stopped without an answer/);
});

// ── one flipped bit in each kind of message, on a small circuit ──────────────────────────

const dir = mkdtempSync(join(tmpdir(), "vc-2pc-sweep-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const values = (seed: number) => Array.from({ length: 16 }, (_, i) => new Uint8Array(32).fill(seed + i));
const salts = Array.from({ length: 16 }, (_, i) => new Uint8Array(23).fill(i));
const small = () => {
  const leaves = (seed: number) => values(seed).map((v, i) => leafOf(v, salts[i]));
  const cc = buildCompareCircuit({ slots: [0, 5], comparison: { op: "atLeast", n: 1 }, minPresent: 2, referenceLeaves: leaves(1), candidateLeaves: leaves(40) });
  const path = join(dir, "small.txt");
  writeFileSync(path, toBristol(cc.circuit));
  const bits = [inputBitsFor([0, 5], { values: values(1), salts }), inputBitsFor([0, 5], { values: values(40), salts })];
  return { path, bits, truth: Array.from(evaluate(cc.circuit, bits[0], bits[1])) };
};

/** The phase names the engine gives its messages, read from one traced, untampered run. */
const phasesOf = async (path: string, bits: Parameters<typeof runEngine>[0]["bits"][], port: number): Promise<string[]> => {
  const seen = new Set<string>();
  const run = (party: 0 | 1) =>
    runEngine({
      party, evaluator: 1, session: "trace", circuitPath: path, bits: bits[party],
      ...(party === 0 ? { listen: port } : { connect: `127.0.0.1:${port}` }),
      extra: ["--trace"],
      stderr: (t) => { for (const m of t.matchAll(/send phase="([^"]+)"/g)) seen.add(m[1]); },
      timeoutMs: 120_000,
    });
  await Promise.all([run(0), run(1)]);
  return [...seen];
};

test("Polytune engine: one flipped bit in the first message of each kind, from either side, never makes the other side accept a wrong answer; and which side noticed", { skip: NO_ENGINE }, async () => {
  const { path, bits, truth } = small();
  const want = truth.join("");
  let port = 5200 + Math.floor(Math.random() * 300);
  const tally: Record<string, number> = {};
  const log: string[] = [];
  const PHASES = await phasesOf(path, bits, ++port);
  assert.ok(PHASES.length > 0, "the traced run named no phases");
  for (const cheat of [0, 1] as const) {
    for (const phase of PHASES) {
      for (const how of ["byte:-1", "byte:12"]) {
        port++;
        let hit = false;
        const run = (party: 0 | 1) =>
          runEngine({
            party, evaluator: 1, session: "sweep", circuitPath: path, bits: bits[party],
            ...(party === 0 ? { listen: port } : { connect: `127.0.0.1:${port}` }),
            extra: party === cheat ? ["--tamper", `${phase}:0:${how}`] : [],
            stderr: (t) => { if (party === cheat && t.includes("TAMPERED")) hit = true; },
            timeoutMs: 120_000,
          });
        const res = await Promise.all([run(0), run(1)]);
        const side = (r: (typeof res)[number]): Side => (r.ok ? { ok: true, output: Array.from(r.output).join("") } : { ok: false, error: r.error });
        // The side that changed its message runs otherwise unchanged code: it is the "sender".
        const [rv, sv] = [verdict(side(res[1 - cheat]), want), verdict(side(res[cheat]), want)];
        const who = hit ? whoNoticed(rv, sv) : "that side sends no such message";
        tally[who] = (tally[who] ?? 0) + 1;
        const msg = (r: (typeof res)[number]) => (r.ok ? "" : ` (${r.error})`);
        log.push(`${cheat === 0 ? "reference" : "candidate"} changes | ${phase} | ${how} | noticed by: ${who} | other side: ${rv}${msg(res[1 - cheat])} | changing side: ${sv}${msg(res[cheat])}`);
        // The one thing that must never happen: the other side accepts a wrong answer.
        assert.notEqual(rv, "WRONG ANSWER", log[log.length - 1]);
      }
    }
  }
  console.log(log.map((l) => `  ${l}`).join("\n"));
  console.log(`  TALLY ${JSON.stringify(tally)}`);
});
