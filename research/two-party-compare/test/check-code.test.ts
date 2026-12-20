// The check code two people read out, and the swap that used to beat it. No engine needed.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { CHECK_CODE_BITS, buildRequest, checkCodeOf, oldCheckCode, type OfferParts } from "../src/friend-request.ts";
import { requestHash } from "../src/request.ts";
import { OWN_LIMIT, QueryLedger } from "../src/query-ledger.ts";

const key = () => generateKeyPairSync("ed25519").publicKey.export({ type: "spki", format: "der" }).toString("hex");
const schemaId = randomBytes(32).toString("hex");
const offer = (keyHex = key()): OfferParts => ({ record: randomBytes(32).toString("hex"), key: keyHex, schemaId });
const q = { op: "atMost", n: 0 } as const;

test("the check code is 128 bits, in eight groups of four, and the same on both sides", () => {
  const a = offer();
  const b = offer();
  const ca = checkCodeOf(buildRequest(a, b, q, 16));
  const cb = checkCodeOf(buildRequest(b, a, q, 16));
  assert.equal(ca, cb);
  assert.match(ca, /^([0-9a-f]{4}-){7}[0-9a-f]{4}$/);
  assert.equal(CHECK_CODE_BITS, 128);
  // A side still on the 96-bit version reads the first six groups: they are the same.
  const rq = buildRequest(a, b, q, 16);
  const old96 = createHash("sha256").update(`veilcore two-party check code v1\n${requestHash(rq)}`).digest("hex").slice(0, 24).match(/.{4}/g)!.join("-");
  assert.equal(checkCodeOf(rq).split("-").slice(0, 6).join("-"), old96);
  assert.notEqual(checkCodeOf(buildRequest(a, b, { op: "atLeast", n: 3 }, 12)), ca, "a different question gives a different code");
});

test("the swap that made both sides read the same OLD 32-bit code now gives two different codes", () => {
  // A man in the middle who controls both offer codes makes fake offers for each side until
  // the two sides' codes collide (the review's attack: about 55,000 tries for 32 bits).
  const a = offer();
  const b = offer();
  const keys = Array.from({ length: 400 }, key); // a pool of keys is enough to vary the records
  const seen = new Map<string, OfferParts>();
  let found: [OfferParts, OfferParts] | undefined;
  for (let i = 0; i < 2_000_000 && !found; i++) {
    const m1 = offer(keys[i % keys.length]);
    seen.set(oldCheckCode(buildRequest(a, m1, q, 16)), m1);
    const m2 = offer(keys[(i * 7 + 3) % keys.length]);
    const hit = seen.get(oldCheckCode(buildRequest(b, m2, q, 16)));
    if (hit) found = [hit, m2];
  }
  assert.ok(found, "a collision of the old code is found");
  const [m1, m2] = found!;
  const [ra, rb] = [buildRequest(a, m1, q, 16), buildRequest(b, m2, q, 16)];
  assert.equal(oldCheckCode(ra), oldCheckCode(rb), "the old code: both people would read out the same thing");
  assert.notEqual(checkCodeOf(ra), checkCodeOf(rb), "the new code: the two people read different things, and the swap is noticed");
});

test("the query ledger counts by markers (a new offer from the same markers does not reset it) and by peer record", () => {
  const home = mkdtempSync(join(tmpdir(), "vc-ledger-"));
  try {
    const l = new QueryLedger(home);
    const tag = l.tag(["233/233", null, "180/184"]);
    assert.equal(tag, new QueryLedger(home).tag(["233/233", null, "180/184"]));
    assert.notEqual(tag, l.tag(["233/234", null, "180/184"]));
    assert.equal(l.refusal(tag, "p1"), undefined);
    for (let i = 0; i < 3; i++) l.charge(tag, "p1");
    assert.match(l.refusal(tag, "p1")!, /this other record has already been compared .* 3 times/);
    assert.equal(l.refusal(tag, "p2"), undefined, "another peer record has its own count of 3 but shares the total");
    for (let i = 0; i < OWN_LIMIT - 3; i++) l.charge(tag, `p-${i}`);
    assert.match(l.refusal(tag, "p-new")!, new RegExp(`already been used in ${OWN_LIMIT} comparisons.*--query-limit`));
    assert.equal(l.refusal(tag, "p-new", OWN_LIMIT + 10), undefined, "an explicit higher limit is allowed");
    l.charge(tag, "p1", -1);
    assert.equal(new QueryLedger(home).used(tag, "p1").peer, 2, "a refund is kept on disk");
    assert.equal(statSync(join(home, "ledger-secret")).mode & 0o777, 0o600);
    assert.equal(statSync(join(home, "query-ledger.json")).mode & 0o777, 0o600);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("the query ledger: reserve checks and counts in one step, a damaged or edited file fails closed, an edit that lowers the count is NOT detected", () => {
  const home = mkdtempSync(join(tmpdir(), "vc-ledger2-"));
  try {
    const l = new QueryLedger(home);
    const tag = l.tag(["233/233"]);
    for (let i = 0; i < 3; i++) assert.equal(l.reserve(tag, `p${i}`, 3, 3), undefined);
    assert.match(l.reserve(tag, "p9", 3, 3)!, /already been used in 3 comparisons/);
    assert.equal(l.used(tag, "p9").own, 3, "a refusal does not count");
    l.refund(tag, "p0");
    assert.equal(l.used(tag, "p0").own, 2);
    const file = join(home, "query-ledger.json");
    // A damaged file, or a non-number: refused with one plain line, nothing is counted.
    for (const bad of ["{not json", JSON.stringify({ own: { [tag]: "x" }, peers: {} }), JSON.stringify({ own: { [tag]: -1 }, peers: {} }), "[]"]) {
      writeFileSync(file, bad);
      assert.throws(() => l.reserve(tag, "p1", 3, 3), /counter .* is damaged, so nothing was sent/);
    }
    // Known gap, stated in the README: editing the count back to 0 is accepted.
    writeFileSync(file, JSON.stringify({ own: { [tag]: 0 }, peers: {} }));
    assert.equal(l.reserve(tag, "p1", 3, 3), undefined);
    // Deleting ledger-secret changes every tag: the budget is reset (also stated in the README).
    rmSync(join(home, "ledger-secret"));
    assert.notEqual(new QueryLedger(home).tag(["233/233"]), tag);
    // A stale lock left by a dead run (older than 30 s) is cleared.
    const lock = `${file}.lock`;
    mkdirSync(lock);
    const old = new Date(Date.now() - 120_000);
    utimesSync(lock, old, old);
    assert.equal(new QueryLedger(home).reserve("t", "p", 3, 3), undefined);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
