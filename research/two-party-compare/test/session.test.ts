// Whole sessions between two sides that both run this program unchanged: over an in-memory
// channel, then as two separate processes. What a side that CHANGES the program can and
// cannot do is in attack/poc.test.ts.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import { memoryPair } from "../src/channel.ts";
import { runTwoProcesses } from "../src/demo.ts";
import { PANEL_SCHEMA, commitmentHex, distinctCandidate, file, nearCandidate, reference, referenceLoci, requestFor, sameCandidate } from "../src/fixtures.ts";
import { NO_RESULT, runSession } from "../src/protocol.ts";
import { refuseRequest, requestHash } from "../src/request.ts";
import { resultFile, sealResult } from "../src/result-record.ts";
import { FileLog, MemoryLog } from "../src/session-log.ts";
import { lociOf, packAlleles } from "../src/binding.ts";
import { SKIP, TEST_ENGINE, lab, otherLab, reasonOf, session, sideInput } from "./helpers.ts";

const o = { skip: SKIP };

test("distinct: 4 of 16 loci differ, 'at least 3' holds, and both sides seal the same result", o, async () => {
  const [r, c] = await session(reference(), distinctCandidate(), { op: "atLeast", n: 3 });
  assert.ok(r.ok && c.ok, reasonOf(r) + reasonOf(c));
  assert.equal(r.result.holds, true);
  assert.equal(r.resultCommitment, c.resultCommitment);
  assert.equal(r.result.reference, commitmentHex(reference()));
  assert.equal(r.result.candidate, commitmentHex(distinctCandidate()));
  assert.equal(r.result.comparableSlots, 16);
  assert.equal(r.result.minPresent, 12);
  assert.equal(r.result.request, requestHash(requestFor(reference(), distinctCandidate(), { op: "atLeast", n: 3 })));
  // Anyone given the result file rebuilds the commitment; an onlooker without the secret cannot.
  const again = sealFieldSetFile(resultFile(c.result, c.resultFieldSecret));
  assert.equal(Buffer.from(again.commitment).toString("hex"), r.resultCommitment);
  assert.notEqual(Buffer.from(sealResult(c.result, "").commitment).toString("hex"), r.resultCommitment);
  assert.match(r.result.engine, TEST_ENGINE === "prototype-semi-honest" ? /semi-honest/ : new RegExp(`^${TEST_ENGINE}@[0-9a-f]{40}`));
});

test("identity through the garbled path: 'at most 0 differ' holds for the same genotype and fails for a different plant; the reference can be given the first look", o, async () => {
  const [r] = await session(reference(), sameCandidate(), { op: "atMost", n: 0 }, { request: { firstLook: "reference", minPresent: 16 } });
  assert.ok(r.ok && r.result.holds, reasonOf(r));
  const [r2, c2] = await session(reference(), distinctCandidate(), { op: "atMost", n: 0 }, { request: { minPresent: 16 } });
  assert.ok(r2.ok && c2.ok && !r2.result.holds && !c2.result.holds);
});

test("one missing marker is not a difference; a request for all 16 present gives no result, naming no side", o, async () => {
  const [r] = await session(reference(), nearCandidate(), { op: "atLeast", n: 2 });
  assert.ok(r.ok && !r.result.holds, reasonOf(r));
  // The candidate's own record has 15 present, so its own program refuses a request for 16.
  const [r2, c2] = await session(reference(), nearCandidate(), { op: "atLeast", n: 2 }, { request: { minPresent: 16 } });
  assert.equal(c2.ok, false);
  assert.match(reasonOf(c2), /fewer markers present than the request requires/);
  assert.equal(r2.ok, false);
  assert.equal(r2.timings.garble, undefined);
});

test("a form with 8 comparable slots runs through a whole session", o, async () => {
  const schema = { ...PANEL_SCHEMA, id: "veilcore/research/example-ssr-panel-8/v0", slots: PANEL_SCHEMA.slots.slice(0, 8) };
  const mk = (label: string, loci: string[]) => ({ ...file(label, [...loci, ...Array(8).fill(null)]), schema });
  const a = mk("a8", referenceLoci().slice(0, 8));
  const b = mk("b8", referenceLoci().slice(0, 8).map((l, i) => (i === 2 ? "201/205" : l)));
  const [r, c] = await session(a, b, { op: "atLeast", n: 1 }, { request: { minPresent: 6 } });
  assert.ok(r.ok && c.ok && r.result.holds, reasonOf(r) + reasonOf(c));
  assert.equal(r.result.comparableSlots, 8);
});

test("when a side running this program puts in other values there is no result, and no side is named", o, async () => {
  const junk = () => Array.from({ length: 16 }, () => new Uint8Array(randomBytes(32)));
  for (const who of ["reference", "candidate"] as const) {
    const [r, c] = await session(reference(), sameCandidate(), { op: "atLeast", n: 3 }, { [who]: { cheatValues: junk() } });
    for (const s of [r, c]) {
      assert.equal(s.ok, false);
      assert.equal(reasonOf(s), NO_RESULT);
      assert.doesNotMatch(reasonOf(s), /reference|candidate/);
    }
  }
});

test("refused before anything is computed: a record the request does not name, leaves of another record, a different request", o, async () => {
  const req = requestFor(reference(), distinctCandidate(), { op: "atLeast", n: 3 });
  // This side's own record is not the one named.
  const [a, b] = memoryPair();
  const lone = await runSession(a, sideInput("candidate", sameCandidate(), req));
  assert.match(reasonOf(lone), /does not name this record as the candidate/);
  b.close();
  const [, c] = await session(reference(), distinctCandidate(), { op: "atLeast", n: 3 }, { reference: { cheatOpening: true } });
  assert.match(reasonOf(c), /leaves do not belong to the record the request names/);
  assert.equal(c.timings.circuit, undefined);
  const [r3] = await session(reference(), distinctCandidate(), { op: "atLeast", n: 3 }, { candidate: { request: { ...req, nonce: "ab".repeat(32) } } });
  assert.match(reasonOf(r3), /different requests/);
  assert.equal(r3.timings.open, undefined);
});

test("a record whose lab signature is missing, wrong, or from a key not on this side's list is refused", o, async () => {
  const cmp = { op: "atLeast" as const, n: 3 };
  // Signed by a key the reference side did not list.
  const [r] = await session(reference(), distinctCandidate(), cmp, { candidate: { ownLabProof: otherLab!.sign(distinctCandidate()) } });
  assert.match(reasonOf(r), /not on this side's list of laboratories/);
  assert.equal(r.timings.circuit, undefined);
  // A listed lab's signature, but on another record.
  const [r2] = await session(reference(), distinctCandidate(), cmp, { candidate: { ownLabProof: lab!.sign(sameCandidate()) } });
  assert.match(reasonOf(r2), /lab signature does not check against the record/);
  // No signature at all, or garbage.
  for (const bad of [undefined, {}, { key: { x: "1", y: "2" }, signature: { announcement: { x: "zz", y: "1" }, response: "1" } }]) {
    const [r3] = await session(reference(), distinctCandidate(), cmp, { candidate: { ownLabProof: bad as never } });
    assert.match(reasonOf(r3), /lab signature is malformed/);
  }
  // An empty allow-list accepts nobody.
  const [r4] = await session(reference(), distinctCandidate(), cmp, { reference: { labAllowList: [] } });
  assert.match(reasonOf(r4), /not on this side's list/);
});

test("lab-binding mode: the same answers with one hash a side instead of sixteen", o, async () => {
  const lb = { binding: "lab-binding/v1" as const };
  const [r, c] = await session(reference(), distinctCandidate(), { op: "atLeast", n: 3 }, { request: lb });
  assert.ok(r.ok && c.ok, reasonOf(r) + reasonOf(c));
  assert.equal(r.result.holds, true);
  assert.equal(r.resultCommitment, c.resultCommitment);
  assert.ok(r.andGates < 50_000, `${r.andGates} AND gates`);
  const [r2] = await session(reference(), sameCandidate(), { op: "atMost", n: 0 }, { request: { ...lb, minPresent: 16 } });
  assert.ok(r2.ok && r2.result.holds, reasonOf(r2));
  const [r3] = await session(reference(), distinctCandidate(), { op: "atMost", n: 0 }, { request: { ...lb, minPresent: 16 } });
  assert.ok(r3.ok && !r3.result.holds, reasonOf(r3));
  // One locus differs and one is absent: 'at least 2 differ' is no.
  const [r4] = await session(reference(), nearCandidate(), { op: "atLeast", n: 2 }, { request: lb });
  assert.ok(r4.ok && !r4.result.holds, reasonOf(r4));
});

test("lab-binding mode: other alleles than the laboratory bound give no result; a binding the record's laboratory did not sign, or for another record, is refused", o, async () => {
  const lb = { request: { binding: "lab-binding/v1" as const } };
  const cmp = { op: "atLeast" as const, n: 3 };
  // The candidate holds the same genotype as the reference and puts in the distinct plant's alleles.
  const other = packAlleles(lociOf(distinctCandidate()), { loci: 16, alleleBits: 10 });
  for (const who of ["reference", "candidate"] as const) {
    const [r, c] = await session(reference(), sameCandidate(), cmp, { ...lb, [who]: { cheatPacked: other } });
    assert.equal(reasonOf(r), NO_RESULT);
    assert.equal(reasonOf(c), NO_RESULT);
  }
  // A binding record signed by a key that did not sign the marker record.
  const [r1] = await session(reference(), distinctCandidate(), cmp, { ...lb, candidate: { ownBinding: otherLab!.bind(distinctCandidate()) } });
  assert.match(reasonOf(r1), /not signed by the laboratory that signed its record/);
  assert.equal(r1.timings.circuit, undefined);
  // A genuine binding record, but for another record (here: the distinct plant's alleles bound to... the same clone's record).
  const swapped = lab!.bind(sameCandidate());
  const [r2, c2] = await session(reference(), distinctCandidate(), cmp, {
    ...lb,
    candidate: { ownBinding: { ...lab!.bind(distinctCandidate()), statement: swapped.statement, fieldSecret: swapped.fieldSecret, labProof: swapped.labProof } },
  });
  assert.match(reasonOf(c2), /this side's binding record is for another record or form/);
  // A candidate running this program is stopped by its own check; what the REFERENCE does
  // with such a record from a candidate that skips that check is in attack/poc.test.ts.
  assert.match(reasonOf(r2), /the session stopped|closed/);
  // A binding whose statement was edited after signing.
  const good = lab!.bind(distinctCandidate());
  const edited = { ...good, statement: { ...good.statement, binding: lab!.bind(reference()).statement.binding } };
  const [r3, c3] = await session(reference(), distinctCandidate(), cmp, { ...lb, candidate: { ownBinding: edited } });
  assert.match(reasonOf(c3), /this side's binding record does not match this record's markers/);
  assert.equal(r3.ok, false);
  // No binding record at all.
  const [, c4] = await session(reference(), distinctCandidate(), cmp, { ...lb, candidate: { ownBinding: undefined } });
  assert.match(reasonOf(c4), /needs the laboratory's binding record/);
});

test("requests: self-comparison, trivial comparisons, a missing requester and extra or missing fields are refused", () => {
  const good = requestFor(reference(), distinctCandidate(), { op: "atLeast", n: 3 });
  assert.equal(refuseRequest(good, 16), undefined);
  assert.match(refuseRequest({ ...good, candidate: good.reference }, 16) ?? "", /not compared with itself/);
  assert.match(refuseRequest({ ...good, comparison: { op: "atLeast", n: 0 } }, 16) ?? "", /0 always holds/);
  assert.match(refuseRequest({ ...good, comparison: { op: "atMost", n: 16 } }, 16) ?? "", /trivially/);
  assert.match(refuseRequest({ ...good, minPresent: 1 }, 16) ?? "", /minimum present/);
  assert.match(refuseRequest({ ...good, comparison: { op: "atMost", n: 0 } }, 16) ?? "", /every comparable marker present/);
  assert.equal(refuseRequest({ ...good, comparison: { op: "atMost", n: 0 }, minPresent: 16 }, 16), undefined);
  assert.match(refuseRequest({ ...good, requester: " " }, 16) ?? "", /names who asks/);
  assert.match(refuseRequest({ ...good, extra: 1 }, 16) ?? "", /exactly its twelve fields/);
  assert.match(refuseRequest({ ...good, comparison: { op: "atLeast", n: 3, also: 1 } }, 16) ?? "", /op and n/);
  assert.match(refuseRequest({ ...good, reference: "AB".repeat(32) }, 16) ?? "", /lowercase hex/);
  for (const bad of [null, "", "none", [], 7]) assert.match(refuseRequest(bad, 16) ?? "", /a request is an object/);
  // Same request, any key order: same hash.
  const shuffled = Object.fromEntries(Object.entries(good).reverse()) as typeof good;
  assert.equal(requestHash(shuffled), requestHash(good));
});

test("a second, different question about the same pair is refused by this side's own log, before anything is sent", o, async () => {
  const log = new MemoryLog();
  const [r] = await session(reference(), distinctCandidate(), { op: "atLeast", n: 3 }, { reference: { log } });
  assert.ok(r.ok);
  assert.equal(log.entries.length, 1);
  const [r2, c2] = await session(reference(), distinctCandidate(), { op: "atLeast", n: 4 }, { reference: { log } });
  assert.match(reasonOf(r2), /already compared with a different question/);
  assert.equal(r2.bytesSent, 0);
  assert.equal(c2.ok, false);
  // A different minimum is a different question too.
  const [r3] = await session(reference(), distinctCandidate(), { op: "atLeast", n: 3 }, { reference: { log }, request: { minPresent: 14 } });
  assert.match(reasonOf(r3), /already compared with a different question/);
  // Swapping the roles does not buy a second question: this side held the reference before
  // and is now asked, as the candidate, a different question about the same two records.
  const [, c5] = await session(distinctCandidate(), reference(), { op: "atLeast", n: 5 }, { candidate: { log } });
  assert.match(reasonOf(c5), /already compared with a different question/);
  assert.equal(c5.bytesSent, 0);
  // The same question again is allowed (same bit), and so is a new one with fresh consent.
  const [r4] = await session(reference(), distinctCandidate(), { op: "atLeast", n: 4 }, { reference: { log, consentToDifferentComparison: true } });
  assert.ok(r4.ok && r4.result.holds, reasonOf(r4));
  assert.equal(log.entries.length, 2);
});

test("the log entry is written before anything is computed, so an abandoned session still counts; and it survives on disk", o, async () => {
  const dir = mkdtempSync(join(tmpdir(), "vc-2pc-log-"));
  try {
    const path = join(dir, "sessions.log");
    const req = requestFor(reference(), distinctCandidate(), { op: "atLeast", n: 3 });
    const [a, b] = memoryPair();
    const r = runSession(a, sideInput("reference", reference(), req, { log: new FileLog(path) }));
    // The other side says hello, agrees the session, then walks away.
    const hello = JSON.parse(new TextDecoder().decode(await b.recv("hello")));
    b.send("hello", new TextEncoder().encode(JSON.stringify({ ...hello, role: "candidate", record: req.candidate, nonce: "11".repeat(32) })));
    await b.recv("session");
    b.close();
    const out = await r;
    assert.equal(out.ok, false);
    const entries = new FileLog(path).forPair(req.reference, req.candidate);
    assert.equal(entries.length, 0, "a peer that never agreed the session id is not logged");
    // Now a peer that does agree, then leaves: logged.
    const [r5, c5] = await session(reference(), distinctCandidate(), { op: "atLeast", n: 3 }, {
      reference: { log: new FileLog(path) },
      candidate: { cheatOpening: true },
    });
    assert.equal(r5.ok, false);
    assert.equal(c5.ok, false);
    assert.equal(new FileLog(path).forPair(req.reference, req.candidate).length, 1);
    const [r6] = await session(reference(), distinctCandidate(), { op: "atLeast", n: 5 }, { reference: { log: new FileLog(path) } });
    assert.match(reasonOf(r6), /already compared with a different question/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("malformed messages end the session cleanly instead of throwing", o, async () => {
  const req = requestFor(reference(), distinctCandidate(), { op: "atLeast", n: 3 });
  const bad: [string, (hello: Record<string, unknown>) => unknown][] = [
    ["malformed hello", (h) => ({ ...h, role: "candidate", record: "xyz" })],
    ["malformed hello", (h) => ({ ...h, role: "candidate", record: req.candidate, nonce: 5 })],
    ["wrong role", (h) => ({ ...h, record: req.candidate })],
    ["different protocol version", (h) => ({ ...h, v: "v0" })],
    ["malformed message", () => [1, 2]],
  ];
  for (const [want, make] of bad) {
    const [a, b] = memoryPair();
    const r = runSession(a, sideInput("reference", reference(), req));
    const hello = JSON.parse(new TextDecoder().decode(await b.recv("hello")));
    b.send("hello", new TextEncoder().encode(JSON.stringify(make(hello))));
    const out = await r;
    assert.equal(out.ok, false);
    assert.match(reasonOf(out), new RegExp(want));
  }
  // Not JSON at all, an unexpected tag, and a connection that just ends.
  for (const act of [
    (b: ReturnType<typeof memoryPair>[1]) => b.send("hello", new Uint8Array([0xff, 0x00])),
    (b: ReturnType<typeof memoryPair>[1]) => b.send("tables", new Uint8Array(4)),
    (b: ReturnType<typeof memoryPair>[1]) => b.close(),
  ]) {
    const [a, b] = memoryPair();
    const r = runSession(a, sideInput("reference", reference(), req));
    act(b);
    const out = await r;
    assert.equal(out.ok, false);
    assert.match(reasonOf(out), /the session stopped|malformed/);
  }
});

test(`two separate processes (${TEST_ENGINE} engine), each loading only its own files, reach the same sealed result`, o, async () => {
  const [ref, cand] = [reference(), distinctCandidate()];
  const [r, c] = await runTwoProcesses(
    { file: ref, lab: lab!.sign(ref) },
    { file: cand, lab: lab!.sign(cand) },
    requestFor(ref, cand, { op: "atLeast", n: 3 }),
    [lab!.id],
    undefined,
    TEST_ENGINE as "emp-ag",
  );
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(c.ok, true, JSON.stringify(c));
  assert.notEqual(r.pid, c.pid);
  assert.equal(r.resultCommitment, c.resultCommitment);
  assert.equal((r.result as { holds: boolean }).holds, true);
});
