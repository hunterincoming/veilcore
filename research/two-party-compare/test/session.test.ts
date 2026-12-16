// Whole sessions: two sides over an in-memory channel, then as two separate processes.
// Each 16-locus session garbles about 730,000 AND gates, so these take seconds each.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import type { FieldSetFile } from "../../../contract/src/field-schema.ts";
import { memoryPair } from "../src/channel.ts";
import { runTwoProcesses } from "../src/demo.ts";
import { commitmentHex, distinctCandidate, nearCandidate, reference, sameCandidate } from "../src/fixtures.ts";
import { type SessionInput, type SessionOutput, runSession } from "../src/protocol.ts";
import { sealResult } from "../src/result-record.ts";

type Extra = Partial<Pick<SessionInput, "cheatValues" | "cheatOpening" | "peerRecord" | "request">>;

const session = async (
  ref: FieldSetFile,
  cand: FieldSetFile,
  op: "atLeast" | "atMost",
  n: number,
  extra: { reference?: Extra; candidate?: Extra } = {},
): Promise<[SessionOutput, SessionOutput]> => {
  const [a, b] = memoryPair();
  const r = runSession(a, { role: "reference", own: ref, peerRecord: commitmentHex(cand), comparison: { op, n }, request: "", ...extra.reference });
  const c = runSession(b, { role: "candidate", own: cand, peerRecord: commitmentHex(ref), comparison: { op, n }, request: "", ...extra.candidate });
  // A side that stops leaves the other waiting: close both once either ends.
  const done = await Promise.race([r, c]);
  if (!done.ok) return [await Promise.race([r, Promise.resolve(done)]), await Promise.race([c, Promise.resolve(done)])];
  return Promise.all([r, c]);
};

test("distinct: 4 of 16 loci differ, 'at least 3' holds, and both sides seal the same result", async () => {
  const [r, c] = await session(reference(), distinctCandidate(), "atLeast", 3);
  assert.ok(r.ok && c.ok);
  assert.equal(r.result.holds, true);
  assert.equal(r.resultCommitment, c.resultCommitment);
  assert.equal(r.result.reference, commitmentHex(reference()));
  assert.equal(r.result.candidate, commitmentHex(distinctCandidate()));
  assert.equal(r.resultCommitment, Buffer.from(sealResult(c.result).commitment).toString("hex"));
  // What the candidate side sent is small: the garbled circuit flows the other way.
  assert.ok(c.bytesSent < 1_000_000, `candidate sent ${c.bytesSent} bytes`);
});

test("identity: the same genotype sealed twice, 'at most 0 differ' holds; an absent locus is not a difference", async () => {
  const [r] = await session(reference(), sameCandidate(), "atMost", 0);
  assert.ok(r.ok && r.result.holds);
  const [r2] = await session(reference(), nearCandidate(), "atLeast", 2);
  assert.ok(r2.ok && !r2.result.holds);
});

test("a candidate side that puts in other values is caught and gets no result", async () => {
  const junk = Array.from({ length: 16 }, () => new Uint8Array(randomBytes(32)));
  const [r, c] = await session(reference(), sameCandidate(), "atLeast", 3, { candidate: { cheatValues: junk } });
  for (const s of [r, c]) {
    assert.equal(s.ok, false);
    if (!s.ok) assert.match(s.reason, /the candidate side put in values other than its sealed ones/);
  }
});

test("a reference side that puts in other values is caught and gets no result", async () => {
  const junk = Array.from({ length: 16 }, () => new Uint8Array(randomBytes(32)));
  const [r] = await session(reference(), distinctCandidate(), "atLeast", 3, { reference: { cheatValues: junk } });
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.reason, /the reference side put in values/);
});

test("a side that names another record, or shows leaves of another record, is refused before any circuit runs", async () => {
  const [r] = await session(reference(), distinctCandidate(), "atLeast", 3, { reference: { peerRecord: commitmentHex(sameCandidate()) } });
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.match(r.reason, /record other than/);
    assert.equal(r.timings.garble, undefined);
  }
  const [, c] = await session(reference(), distinctCandidate(), "atLeast", 3, { reference: { cheatOpening: true } });
  assert.equal(c.ok, false);
  if (!c.ok) assert.match(c.reason, /leaves do not belong to the record it named/);
});

test("the two sides must answer the same request", async () => {
  const [r] = await session(reference(), distinctCandidate(), "atLeast", 3, { reference: { request: "aa".repeat(32) } });
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.reason, /different requests/);
});

test("two separate processes, each loading only its own file, reach the same sealed result", async () => {
  const [r, c] = await runTwoProcesses(reference(), distinctCandidate(), "atLeast", 3);
  assert.equal(r.ok, true);
  assert.equal(c.ok, true);
  assert.notEqual(r.pid, c.pid);
  assert.equal(r.resultCommitment, c.resultCommitment);
  assert.equal((r.result as { holds: boolean }).holds, true);
});
