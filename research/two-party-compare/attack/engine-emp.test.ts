// The emp-ag engine (authenticated garbling by a co-author of the protocol; "AI-assisted
// rewrite, not yet audited" in its own words): whole sessions through the protocol, then
// what each side does when the other side's bytes are changed in transit.
//
// What these tests show and no more: for the changes tried, no side accepted a wrong
// answer. They say nothing about what a cheating side can LEARN. They are not a proof.
//
// Needs VC2PC_EMP (a built engine-emp binary). The last test also needs VC2PC_EMP_TEST, the
// same program built with attack/emp-test-ignore-check.patch applied to emp-tool, which can
// be told to ignore one named check so that the test can see what the OTHER side then does.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import { leavesOf } from "../../../contract/src/fields.ts";
import { bindingOf, lociOf, packAlleles } from "../src/binding.ts";
import { bitsOf, circuitId, toBristol } from "../src/circuit.ts";
import { buildPackedCompareCircuit } from "../src/compare-circuit.ts";
import type { Engine } from "../src/engine.ts";
import { EMP_ENGINE_ID, type EmpRun, empBuilt, empEngine, empSessionId, runEmp } from "../src/engine-emp.ts";
import { distinctCandidate, file, reference, referenceLoci, sameCandidate } from "../src/fixtures.ts";
import { NO_RESULT } from "../src/protocol.ts";
import { SKIP, lab, reasonOf, session } from "../test/helpers.ts";
import { runSession as evil } from "./evil-protocol.ts";
import { type Flip, startProxy } from "./tamper-proxy.ts";
import { type Verdict, verdict, whoNoticed } from "./who-stopped.ts";

const NO_EMP: string | false = empBuilt() ? false : "set VC2PC_EMP to a built engine-emp binary (engine-emp/README.md)";
const o = { skip: SKIP || NO_EMP };
const TEST_BIN = process.env.VC2PC_EMP_TEST ?? "";
const both = (extra: { reference?: object; candidate?: object } = {}) => ({
  reference: { engine: empEngine(), ...extra.reference },
  candidate: { engine: empEngine(), ...extra.candidate },
});
const lb = { binding: "lab-binding/v1" as const };
const NAMES_A_SIDE = /(reference|candidate) side|put in values/;

test("emp-ag engine: lab-binding and leaf modes give the true answer, both sides seal the same result naming the engine and its commit, either side can be given the first look", o, async () => {
  for (const request of [lb, { ...lb, firstLook: "reference" as const }, { binding: "leaves" as const }]) {
    const [r, c] = await session(reference(), distinctCandidate(), { op: "atLeast", n: 3 }, { ...both(), request });
    assert.ok(r.ok && c.ok, reasonOf(r) + reasonOf(c));
    assert.equal(r.result.holds, true);
    assert.equal(r.resultCommitment, c.resultCommitment);
    assert.equal(r.result.engine, EMP_ENGINE_ID);
    assert.match(r.result.engine, /^emp-ag@2f7c1e903e1cc86149a89e20d3ac0e5df378d616/);
    console.log(`  ${JSON.stringify(request)} reference ${JSON.stringify(r.engine)} timings ${JSON.stringify(r.timings)}`);
    console.log(`  ${JSON.stringify(request)} candidate ${JSON.stringify(c.engine)} timings ${JSON.stringify(c.timings)}`);
  }
  const [r2, c2] = await session(reference(), sameCandidate(), { op: "atLeast", n: 3 }, { ...both(), request: lb });
  assert.ok(r2.ok && c2.ok && !r2.result.holds && !c2.result.holds);
});

test("emp-ag engine, the C2 cheat: a side that puts in other values gets no result on either side, in both modes; a side that lies about what its engine said gets nothing sealed", o, async () => {
  const cmp = { op: "atMost" as const, n: 0 };
  // Each cheat puts in the OTHER side's alleles, to look identical.
  const alleles = { reference: packAlleles(lociOf(distinctCandidate()), { loci: 16, alleleBits: 10 }), candidate: packAlleles(lociOf(reference()), { loci: 16, alleleBits: 10 }) };
  const fake = alleles.reference;
  const junk = Array.from({ length: 16 }, () => new Uint8Array(randomBytes(32)));
  // The reference puts in the candidate's alleles (lab-binding) or junk (leaves) to look identical.
  for (const request of [{ ...lb, minPresent: 16 }, { binding: "leaves" as const, minPresent: 16 }]) {
    for (const who of ["reference", "candidate"] as const) {
      const cheat = request.binding === "leaves" ? { cheatValues: junk } : { cheatPacked: alleles[who] };
      const [r, c] = await session(reference(), distinctCandidate(), cmp, { request, ...both({ [who]: cheat }) });
      assert.equal(reasonOf(r), NO_RESULT, `${who} ${request.binding}`);
      assert.equal(reasonOf(c), NO_RESULT, `${who} ${request.binding}`);
    }
  }
  const liar: Engine = {
    id: EMP_ENGINE_ID,
    compute: async (ctx) => {
      await empEngine().compute(ctx);
      return Uint8Array.from([1, 1]);
    },
  };
  const [r, c] = await session(reference(), distinctCandidate(), cmp, { request: { ...lb, minPresent: 16 }, ...both({ reference: { cheatPacked: fake, engine: liar } }) });
  assert.equal(reasonOf(c), NO_RESULT); // the candidate's own engine told it the truth
  assert.equal(r.ok, false); // and nobody confirms the liar's result
});

test("emp-ag engine: a wrong circuit, a wrong session, or a stranger without the values gets nothing, and no message names a side", o, async () => {
  const cmp = { op: "atLeast" as const, n: 3 };
  // A candidate that builds the circuit with one wrong bit in the reference's leaves and echoes the honest circuit id.
  const [r1] = await session(reference(), distinctCandidate(), cmp, { ...both(), request: { binding: "leaves" }, runCandidate: evil, candidate: { engine: empEngine(), evil: { framePeer: true, echoCircuit: true } } });
  assert.equal(r1.ok, false);
  // The same from the reference side.
  const [, c2] = await session(reference(), distinctCandidate(), cmp, { ...both(), request: { binding: "leaves" }, runReference: evil, reference: { engine: empEngine(), evil: { framePeer: true, echoCircuit: true } } });
  assert.equal(c2.ok, false);
  // A wrong session id.
  const [r3] = await session(reference(), distinctCandidate(), cmp, { ...both(), request: lb, runCandidate: evil, candidate: { engine: empEngine(), evil: { wrongSession: true } } });
  assert.match(reasonOf(r3), /did not agree on the session/);
  // A stranger with the victim's leaves, JSON digest and lab signature, but other values.
  const victimFile = distinctCandidate();
  const victim = sealFieldSetFile(victimFile);
  const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");
  const seen = { record: hex(victim.commitment), leaves: leavesOf(victim.fieldSet).map(hex), jsonDigest: hex(victim.fieldSet.jsonDigest) };
  for (const role of ["candidate", "reference"] as const) {
    const strangersOwn = file("stranger", referenceLoci().map(() => "100/100"));
    const impostor = { engine: empEngine(), own: strangersOwn, ownLabProof: lab!.sign(victimFile), evil: { impersonate: seen } };
    const [r, c] =
      role === "candidate"
        ? await session(reference(), victimFile, cmp, { ...both(), request: { binding: "leaves" }, runCandidate: evil, candidate: impostor })
        : await session(victimFile, reference(), cmp, { ...both(), request: { binding: "leaves" }, runReference: evil, reference: impostor });
    const honest = role === "candidate" ? r : c;
    assert.equal(reasonOf(honest), NO_RESULT, `stranger as ${role}`);
  }
  for (const s of [r1, c2, r3]) assert.doesNotMatch(reasonOf(s), NAMES_A_SIDE);
});

// ── one bit flipped in transit, two engine processes with a proxy between them ───────────

const dir = mkdtempSync(join(tmpdir(), "vc-2pc-emp-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const p = { loci: 16, alleleBits: 10 };
const salts = [new Uint8Array(15).fill(3), new Uint8Array(15).fill(9)];
const packed = [reference(), distinctCandidate()].map((f) => packAlleles(lociOf(f), p));
const cc = buildPackedCompareCircuit({
  ...p, comparison: { op: "atLeast", n: 3 }, minPresent: 12,
  referenceBinding: bindingOf(packed[0], salts[0]), candidateBinding: bindingOf(packed[1], salts[1]),
});
const circuitPath = join(dir, "packed.txt");
writeFileSync(circuitPath, toBristol(cc.circuit));
const inputs = [0, 1].map((i) => Uint8Array.from([...bitsOf(packed[i]), ...bitsOf(salts[i])]));
const sessionId = empSessionId("sweep", circuitId(cc.circuit), "candidate");
const TRUTH = "11";

let nextBase = 26000 + Math.floor(Math.random() * 300) * 20;
type Ignore = { party: 1 | 2; check: string };
/** Both parties through the proxy. Link 0 is the connection party 1 dialed, link 1 the one party 2 dialed. */
const runPair = async (flip?: Flip, ignore?: Ignore) => {
  nextBase += 20;
  const [P, Q] = [nextBase, nextBase + 10];
  const proxy = await startProxy([{ listen: P + 2, forwardTo: Q + 2 }, { listen: Q + 1, forwardTo: P + 1 }], flip);
  const ignored: string[] = [];
  const run = (party: 1 | 2, port: number) =>
    runEmp({
      party, port, circuitPath, sessionId, firstLook: 1, bits: inputs[party === 2 ? 0 : 1], timeoutMs: 40_000,
      ...(ignore?.party === party ? { bin: TEST_BIN, env: { VC2PC_TEST_IGNORE_CHECK: ignore.check }, stderr: (t: string) => { if (t.includes("IGNORED CHECK")) ignored.push(t.trim()); } } : {}),
    });
  const [evaluator, garbler] = await Promise.all([run(1, P), run(2, Q)]);
  proxy.close();
  return { evaluator, garbler, counts: proxy.counts, flipped: proxy.flipped, ignored: ignored.length > 0 };
};

type Case = { link: number; fromDialer: boolean; offset: number; total: number; senderIsEvaluator: boolean; senderError: string };
const senderOnly: Case[] = [];

test("emp-ag: one bit flipped in transit, at about 100 places across all four directions, never makes either side accept a wrong answer; and which side noticed", { skip: NO_EMP }, async () => {
  const clean = await runPair();
  assert.equal(clean.evaluator.output, TRUTH);
  assert.equal(clean.garbler.output, TRUTH);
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
        const r = await runPair({ link, fromDialer, offset });
        // On link 0 party 1 (evaluator) dialed; on link 1 party 2 (garbler) dialed.
        const senderIsEvaluator = (link === 0) === fromDialer;
        const [sender, receiver] = senderIsEvaluator ? [r.evaluator, r.garbler] : [r.garbler, r.evaluator];
        const [rv, sv] = [verdict(receiver, TRUTH), verdict(sender, TRUTH)];
        const who = r.flipped ? whoNoticed(rv, sv) : "flip not applied";
        tally[who] = (tally[who] ?? 0) + 1;
        if (who === "sender only") senderOnly.push({ link, fromDialer, offset, total, senderIsEvaluator, senderError: sender.error ?? "" });
        lines.push(`${senderIsEvaluator ? "evaluator->garbler" : "garbler->evaluator"} | conn ${link} | byte ${offset} of ${total} | noticed by: ${who} | receiver: ${rv}${receiver.ok ? "" : ` (${receiver.error})`} | sender: ${sv}${sender.ok ? "" : ` (${sender.error})`}`);
        assert.notEqual(rv, "WRONG ANSWER", lines[lines.length - 1]);
        assert.notEqual(sv, "WRONG ANSWER", lines[lines.length - 1]);
      }
    }
  }
  console.log(lines.map((l) => `  ${l}`).join("\n"));
  console.log(`  TALLY ${JSON.stringify(tally)}`);
});

test("emp-ag: the cases where only the sender's own check fired, run again with a sender that IGNORES that check and carries on: does the receiver then notice, or accept a wrong answer?", { skip: NO_EMP || (existsSync(TEST_BIN) ? false : "set VC2PC_EMP_TEST to the binary built with attack/emp-test-ignore-check.patch") }, async () => {
  assert.ok(senderOnly.length > 0, "the sweep above found no such case in this run");
  const tally: Record<string, number> = {};
  const lines: string[] = [];
  let wrong = 0;
  for (const k of senderOnly) {
    // Ignore the check that fired; if the sender then stops at ANOTHER of its own checks,
    // ignore that one too, up to four deep, until the receiver's own behaviour is seen.
    const ignoring = [k.senderError];
    let r = await runPair({ link: k.link, fromDialer: k.fromDialer, offset: k.offset }, { party: k.senderIsEvaluator ? 1 : 2, check: ignoring.join("|") });
    const pick = (): EmpRun[] => (k.senderIsEvaluator ? [r.evaluator, r.garbler] : [r.garbler, r.evaluator]);
    for (let depth = 0; depth < 3; depth++) {
      const [s0, r0] = pick();
      if (verdict(r0, TRUTH) !== "connection ended" || verdict(s0, TRUTH) !== "own check" || ignoring.includes(s0.error ?? "")) break;
      ignoring.push(s0.error ?? "");
      r = await runPair({ link: k.link, fromDialer: k.fromDialer, offset: k.offset }, { party: k.senderIsEvaluator ? 1 : 2, check: ignoring.join("|") });
    }
    const [sender, receiver] = pick();
    const rv: Verdict = verdict(receiver, TRUTH);
    const sv: Verdict = verdict(sender, TRUTH);
    const outcome =
      rv === "WRONG ANSWER" ? "RECEIVER ACCEPTED A WRONG ANSWER"
      : !r.ignored ? `sender's check did not fire this time (receiver: ${rv})`
      : rv === "own check" ? "receiver then refused by a check"
      : rv === "unreadable message" ? "receiver then could not read a message"
      : rv === "true answer" ? `receiver finished with the true answer (sender: ${sv})`
      : `receiver stopped when the connection ended (sender: ${sv})`;
    tally[outcome] = (tally[outcome] ?? 0) + 1;
    if (rv === "WRONG ANSWER") wrong++;
    lines.push(`${k.senderIsEvaluator ? "evaluator->garbler" : "garbler->evaluator"} | conn ${k.link} | byte ${k.offset} of ${k.total} | sender ignores ${JSON.stringify(ignoring)} | ${outcome} | receiver: ${rv}${receiver.ok ? "" : ` (${receiver.error})`} | sender: ${sv}${sender.ok ? "" : ` (${sender.error})`}`);
  }
  console.log(lines.map((l) => `  ${l}`).join("\n"));
  console.log(`  TALLY ${JSON.stringify(tally)}`);
  assert.equal(wrong, 0, "a receiver accepted a wrong answer: stop and report");
});
