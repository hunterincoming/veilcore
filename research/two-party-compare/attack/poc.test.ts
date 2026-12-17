// Attacks from the independent review of 16 Dec 2026, kept as tests, against the SEMI-HONEST
// engine (engine-prototype.ts). The same attacks against the Polytune engine are in
// attack/engine.test.ts. The attacking side
// runs attack/evil-protocol.ts (the program with attacker changes, built by make-evil.mjs);
// the honest side runs src/protocol.ts unchanged.
//
//   CLOSED       the attack worked on the first prototype and now fails
//   KNOWN LIMIT  the attack still works; the test proves the limit instead of hiding it
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import { leavesOf } from "../../../contract/src/fields.ts";
import { commitmentHex, distinctCandidate, file, reference, referenceLoci, sameCandidate } from "../src/fixtures.ts";
import { NO_RESULT } from "../src/protocol.ts";
import { MemoryLog } from "../src/session-log.ts";
import { clear } from "../test/clear.ts";
import { bindingRecordFile } from "../src/binding.ts";
import { SKIP, lab, otherLab, reasonOf, session } from "../test/helpers.ts";
import { evilPrototypeEngine } from "./evil-engine-prototype.ts";
import { runSession as evil } from "./evil-protocol.ts";

const o = { skip: SKIP };
const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");
const junk = () => Array.from({ length: 16 }, () => new Uint8Array(randomBytes(32)));
const NAMES_A_SIDE = /(reference|candidate) side|put in values/;

test("CLOSED (was C1): a candidate that changes its program cannot report another answer; the honest reference refuses every forged output", o, async () => {
  // Same clone on both sides: the true answer to 'at least 3 differ' is no.
  for (const lie of ["flip-bit", "random", "swap"]) {
    const [r] = await session(reference(), sameCandidate(), { op: "atLeast", n: 3 }, { candidate: { engine: evilPrototypeEngine({ lie }) } });
    assert.equal(r.ok, false, lie);
    assert.match(reasonOf(r), /not an output of this computation/);
  }
});

test("KNOWN LIMIT of the semi-honest engine (C2): a reference that changes its program feeds junk, flips two decode bits, and the honest candidate reads and seals 'at most 0 differ: holds' against a plant that differs at 4 loci", o, async () => {
  const [r, c] = await session(reference(), distinctCandidate(), { op: "atMost", n: 0 }, { request: { minPresent: 16 }, reference: { cheatValues: junk(), engine: evilPrototypeEngine({ forge: 1 }) } });
  assert.ok(r.ok && c.ok, "the honest candidate accepted a forged answer");
  assert.equal(c.result.holds, true);
  assert.equal(r.resultCommitment, c.resultCommitment);
  // The semi-honest engine cannot stop this. attack/engine.test.ts runs the same cheat
  // against the Polytune engine.
});

test("CLOSED (was C3): a stranger who has a record's commitment, leaves, JSON digest and lab signature, but not its values, cannot complete a session as its holder", o, async () => {
  const victimFile = distinctCandidate();
  const victim = sealFieldSetFile(victimFile);
  const seen = { record: hex(victim.commitment), leaves: leavesOf(victim.fieldSet).map(hex), jsonDigest: hex(victim.fieldSet.jsonDigest) };
  const strangersOwn = file("stranger", referenceLoci().map(() => "100/100"));
  for (const lie of [undefined, "flip-bit", "random"]) {
    const [r] = await session(reference(), victimFile, { op: "atLeast", n: 3 }, {
      runCandidate: evil,
      candidate: { own: strangersOwn, ownLabProof: lab!.sign(victimFile), evil: { impersonate: seen }, engine: evilPrototypeEngine({ lie }) },
    });
    assert.equal(r.ok, false, String(lie));
    assert.match(reasonOf(r), lie ? /not an output of this computation/ : /^no result/);
  }
  // KNOWN LIMIT: the same stranger in the REFERENCE role can forge, exactly as in C2.
});

test("CLOSED (was H1): an honest side cannot be framed. A side that builds the circuit with a wrong leaf for the other side gets nothing, and no message names a side", o, async () => {
  const cmp = { op: "atLeast" as const, n: 3 };
  // Evil candidate, honest about its circuit id: refused at the id check.
  const [r1] = await session(reference(), distinctCandidate(), cmp, { runCandidate: evil, candidate: { evil: { framePeer: true } } });
  assert.match(reasonOf(r1), /built different circuits/);
  // Evil candidate that echoes the honest id. The constants live in the reference's garbling,
  // which the candidate cannot change, so the reference still reads the TRUE bits; the
  // session then ends because the two sides name different circuits in the result.
  const [r2] = await session(reference(), distinctCandidate(), cmp, { runCandidate: evil, candidate: { evil: { framePeer: true, echoCircuit: true } } });
  assert.match(reasonOf(r2), /sealed different results/);
  // Evil reference that echoes the id and garbles a circuit in which the candidate's binding fails.
  const [, c3] = await session(reference(), distinctCandidate(), cmp, { runReference: evil, reference: { evil: { framePeer: true, echoCircuit: true } } });
  assert.equal(reasonOf(c3), NO_RESULT);
  for (const s of [r1, r2, c3]) assert.doesNotMatch(reasonOf(s), NAMES_A_SIDE);
  assert.doesNotMatch(NO_RESULT, NAMES_A_SIDE);
});

test("lab-binding mode: a candidate that skips its own checks and sends a binding record for another record, or one edited after signing, is refused by the reference, each by the check meant for it", o, async () => {
  const lb = { binding: "lab-binding/v1" as const };
  const cmp = { op: "atLeast" as const, n: 3 };
  const good = lab!.bind(distinctCandidate());
  // 1. A genuine, lab-signed binding record, but it names another record.
  const other = lab!.bind(sameCandidate());
  const [r1] = await session(reference(), distinctCandidate(), cmp, {
    request: lb, runCandidate: evil,
    candidate: { ownBinding: { ...other, salt: good.salt }, evil: { anyBinding: true } },
  });
  assert.match(reasonOf(r1), /binding record is for a record other than the one the request names/);
  // 2. The right record, but the commitment in it was changed after the laboratory signed.
  const edited = { ...good, statement: { ...good.statement, binding: lab!.bind(reference()).statement.binding } };
  const [r2] = await session(reference(), distinctCandidate(), cmp, {
    request: lb, runCandidate: evil,
    candidate: { ownBinding: edited, evil: { anyBinding: true } },
  });
  assert.match(reasonOf(r2), /binding is refused: the lab signature does not check against the record/);
  // 3. Re-signed by the cheat's own key after editing: that key did not sign the marker record.
  const [r3] = await session(reference(), distinctCandidate(), cmp, {
    request: lb, runCandidate: evil,
    candidate: { ownBinding: { ...edited, labProof: otherLab!.sign(bindingRecordFile(edited.statement, edited.fieldSecret)) }, evil: { anyBinding: true } },
  });
  assert.match(reasonOf(r3), /not signed by the laboratory that signed its record/);
  for (const r of [r1, r2, r3]) assert.equal(r.timings.circuit, undefined);
});

test("CLOSED (was M2): a wrong session id stops the session before anything is opened or computed", o, async () => {
  const [r] = await session(reference(), distinctCandidate(), { op: "atLeast", n: 3 }, { runCandidate: evil, candidate: { evil: { wrongSession: true } } });
  assert.match(reasonOf(r), /did not agree on the session/);
  assert.equal(r.timings.open, undefined);
});

test("CLOSED for the honest side (was H4): the distance cannot be searched threshold by threshold, because the second threshold is refused by the honest side's log", o, async () => {
  const log = new MemoryLog();
  let answered = 0;
  for (const n of [8, 4, 6, 5, 3]) {
    const [r] = await session(reference(), distinctCandidate(), { op: "atLeast", n }, { reference: { log } });
    if (r.ok) answered++;
    else assert.match(reasonOf(r), /already compared with a different question/);
  }
  assert.equal(answered, 1);
});

test("KNOWN LIMIT (H4): the function itself still gives one bit per threshold. A holder who consents each time, or who keeps no log, gives away the exact distance in about 4 answers", () => {
  let lo = 0;
  let hi = 16;
  let q = 0;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    q++;
    if (clear(reference(), distinctCandidate(), "atLeast", mid)[1]) lo = mid;
    else hi = mid - 1;
  }
  assert.equal(lo, 4);
  assert.ok(q <= 5);
});

test("CLOSED (was H2): a record with one marker present is no longer a yes/no test of that marker: every guess gives the same 'no result'", () => {
  const guesses = ["306/312", "308/314", "310/316", "312/318", "314/318", "314/320"]; // the true locus 4 is 312/318
  const answers = guesses.map((g) => {
    const loci: (string | null)[] = Array(16).fill(null);
    loci[4] = g;
    return clear(reference(), file(`probe-${g}`, loci), "atLeast", 1).join();
  });
  assert.deepEqual(new Set(answers), new Set(["0,0"]));
});

test("KNOWN LIMIT (H2): with the minimum met, one answer is still one bit about the other record. 12 known markers and a guess on a 13th test that guess", () => {
  // The prober must already know 12 of the reference's markers (here it is given them).
  // Then 'at least 1 differ' with 13 present says whether its guess at the 13th is wrong.
  const probe = (guess: string) => {
    const loci: (string | null)[] = referenceLoci().map((l, i) => (i < 12 ? l : null));
    loci[12] = guess;
    return clear(reference(), file(`p-${guess}`, loci), "atLeast", 1)[1];
  };
  assert.equal(probe("148/152"), 0);
  assert.equal(probe("148/156"), 1);
  // Each such probe needs its own record signed by a lab on the reference side's list,
  // and the reference side's log shows every one of them.
});

test("CLOSED (was H3, and N3 of the second review): a record with any marker absent no longer gets 'at most 0 differ'; identity needs the whole panel", () => {
  const all = { minPresent: 16 };
  assert.deepEqual(clear(reference(), file("empty", Array(16).fill(null)), "atMost", 0, all), [0, 0]);
  // The four markers left out are exactly where a different plant would differ.
  const fifteen = referenceLoci().map((l, i) => (i === 9 ? null : l));
  assert.deepEqual(clear(reference(), file("fifteen", fifteen), "atMost", 0, all), [0, 0]);
  assert.deepEqual(clear(reference(), file("whole", referenceLoci()), "atMost", 0, all), [1, 1]);
  // And an identity request with a lower minimum is refused outright.
  assert.throws(() => clear(reference(), file("twelve", fifteen), "atMost", 0, { minPresent: 12 }), /every comparable marker present/);
});

test("KNOWN LIMIT (N3): for distinctness the floor is three quarters, so up to 4 of 16 markers can go uncompared", () => {
  // A candidate that differs from the reference at 4 loci, with exactly those 4 left out:
  // 'at least 1 differ' does not hold. Leaving markers out can only hurt a side that wants
  // 'distinct', so this does not help a cheat in this direction; it does mean the answer
  // covers 12 markers, not 16, and the result says only that the minimum was met.
  const loci = referenceLoci().map((l, i) => ([1, 4, 9, 13].includes(i) ? null : l));
  assert.deepEqual(clear(reference(), file("four-out", loci), "atLeast", 1), [1, 0]);
});

test("CLOSED against someone who only watches (was M3): the answer, the output labels and the result commitment do not cross in the clear", o, async () => {
  const seen: { from: string; tag: string; payload: Uint8Array }[] = [];
  const [r, c] = await session(reference(), distinctCandidate(), { op: "atLeast", n: 3 }, { tap: (from, tag, payload) => seen.push({ from, tag, payload: payload.slice() }) });
  assert.ok(r.ok && c.ok);
  const tags = new Set(seen.map((m) => m.tag));
  for (const t of ["decode", "output", "result"]) assert.ok(tags.has(t));
  const text = (m: { payload: Uint8Array }) => Buffer.from(m.payload).toString("latin1");
  for (const m of seen.filter((x) => x.tag === "result")) assert.ok(!text(m).includes(r.resultCommitment));
  // decode is 2 bytes in the clear; boxed it is 12 + 2 + 16.
  for (const m of seen.filter((x) => x.tag === "decode")) assert.equal(m.payload.length, 30);
  for (const m of seen.filter((x) => x.tag === "output")) assert.equal(m.payload.length, 60);
  // KNOWN LIMIT: the key exchange is not authenticated, so a relay that ALTERS messages
  // (not only watches) can sit in the middle. Signing the session with claims keys closes it.
  assert.equal(commitmentHex(reference()), r.result.reference);
});
