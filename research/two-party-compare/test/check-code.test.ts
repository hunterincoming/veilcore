// The check code two people read out, and the swap that used to beat it. No engine needed.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { generateKeyPairSync, randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { CHECK_CODE_BITS, buildRequest, checkCodeOf, oldCheckCode, type OfferParts } from "../src/friend-request.ts";
import { OWN_LIMIT, QueryLedger } from "../src/query-ledger.ts";

const key = () => generateKeyPairSync("ed25519").publicKey.export({ type: "spki", format: "der" }).toString("hex");
const schemaId = randomBytes(32).toString("hex");
const offer = (keyHex = key()): OfferParts => ({ record: randomBytes(32).toString("hex"), key: keyHex, schemaId });
const q = { op: "atMost", n: 0 } as const;

test("the check code is 96 bits, in groups of four, and the same on both sides", () => {
  const a = offer();
  const b = offer();
  const ca = checkCodeOf(buildRequest(a, b, q, 16));
  const cb = checkCodeOf(buildRequest(b, a, q, 16));
  assert.equal(ca, cb);
  assert.match(ca, /^([0-9a-f]{4}-){5}[0-9a-f]{4}$/);
  assert.equal(CHECK_CODE_BITS, 96);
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
