// The fifth independent review's findings, each as a test that fails without its fix or its rule. TEST KEYS ONLY.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { test } from "node:test";
import { signBody } from "../src/envelope.ts";
import { EXAMPLE_PANEL } from "../src/panel.ts";
import { issueRecord } from "../src/record.ts";
import { testLab } from "../src/testkeys.ts";
import { TRUST_FORMAT, type KeyEntry, type TrustList, refuseTrustList } from "../src/trust.ts";
import { fromLabel, hex } from "../src/util.ts";
import { type Context, verifyRecord } from "../src/verify.ts";

const alpha = testLab("alpha");
const zeta = testLab("zeta");
const clean = (signer: string, over: Partial<KeyEntry> = {}): KeyEntry => ({ signer, scheme: "ed25519", name: "listed", validFrom: "2026-01-01", ...over });
const list = (entries: KeyEntry[]): TrustList => ({ format: TRUST_FORMAT, owner: "me", entries });
const ctx = (trust: TrustList, over: Partial<Context> = {}): Context => ({ trust, panel: EXAMPLE_PANEL, asOf: "2026-12-20T00:00:00Z", ...over });
const rec = issueRecord({
  panel: EXAMPLE_PANEL,
  values: EXAMPLE_PANEL.loci.map((l) => `${l.bins[5].name}/${l.bins[5].name}`),
  lab: { name: "TEST LAB ALPHA (not a real laboratory)", seed: alpha.seed },
  subject: hex(fromLabel("s")),
  sampleId: "S",
  accession: "A",
  method: { id: "EXAMPLE", version: "0.1" },
  tested: "2026-10-05",
  issuedAt: "2026-10-06T09:00:00Z",
  rid: hex(fromLabel("rid")).slice(0, 32),
  ladderShiftMilli: 300,
  privateSalt: hex(fromLabel("p")),
  bindingSalt: hex(fromLabel("b")).slice(0, 30),
  sampleSalt: hex(fromLabel("m")),
  recordNonce: hex(fromLabel("n")),
});

test("T1: a status that is not exactly `compromised` is refused, with or without compromisedFrom (a typo is not a clean key)", () => {
  for (const status of ["compromized", "Compromised", "revoked", "", null, 1, true]) {
    const e = clean(alpha.signer, { status: status as never });
    assert.match(refuseTrustList(list([e])) ?? "", /status is compromised or left out/, JSON.stringify(status));
    const withFrom = clean(alpha.signer, { status: status as never, compromisedFrom: "2026-09-01T00:00:00Z" });
    assert.ok(refuseTrustList(list([withFrom])), `${JSON.stringify(status)} with compromisedFrom`);
  }
  assert.equal(refuseTrustList(list([clean(alpha.signer, { status: "compromised", compromisedFrom: "2026-09-01T00:00:00Z" })])), undefined);
  assert.equal(refuseTrustList(list([clean(alpha.signer)])), undefined);
  // and a verifier given such a list says MALFORMED, never VALID
  const bad = list([clean(alpha.signer, { status: "compromized" as never })]);
  assert.notEqual(verifyRecord(rec.envelope, ctx(bad)).code, "VALID");
});

test("V1: with two counting labs, `late` is judged against the EARLIEST key end, whatever the order", () => {
  const body = Buffer.from(rec.envelope.payload, "base64");
  const two = { ...rec.envelope, signatures: [rec.envelope.signatures[0], signBody(body, zeta.seed).signatures[0]] };
  const swapped = { ...two, signatures: [two.signatures[1], two.signatures[0]] };
  const tie = { expectCommitment: rec.commitment, copy: rec.copy, anchoredAt: "2026-12-15T00:00:00Z" };
  // alpha's key ended 31 October (anchor is 45 days later: late for alpha), zeta's ends 31 December (not late for zeta)
  for (const entries of [
    [clean(alpha.signer, { name: "Lab A", validUntil: "2026-10-31" }), clean(zeta.signer, { name: "Lab Z", validUntil: "2026-12-31" })],
    [clean(zeta.signer, { name: "Lab Z", validUntil: "2026-12-31" }), clean(alpha.signer, { name: "Lab A", validUntil: "2026-10-31" })],
  ])
    for (const env of [two, swapped]) {
      const r = verifyRecord(env, ctx(list(entries), tie));
      assert.equal(r.code, "VALID");
      assert.equal(r.dateEvidence?.anchor.status, "used");
      assert.equal(r.dateEvidence?.anchor.late, true, "late for one counting lab is late");
      assert.ok(r.notes.some((n) => n.includes("(2026-10-31)")), "the note names the earliest key end");
    }
  // an open-ended key beside a retired one does not hide the retired one's end, and never supplies one
  const openEnded = list([clean(alpha.signer, { name: "Lab A", validUntil: "2026-10-31" }), clean(zeta.signer, { name: "Lab Z" })]);
  assert.equal(verifyRecord(two, ctx(openEnded, tie)).dateEvidence?.anchor.late, true);
  const bothOpen = list([clean(alpha.signer, { name: "Lab A" }), clean(zeta.signer, { name: "Lab Z" })]);
  assert.notEqual(verifyRecord(two, ctx(bothOpen, tie)).dateEvidence?.anchor.late, true);
  // not late for either: both end on or after the anchor's grace
  const fine = list([clean(alpha.signer, { name: "Lab A", validUntil: "2026-12-10" }), clean(zeta.signer, { name: "Lab Z", validUntil: "2026-12-31" })]);
  assert.notEqual(verifyRecord(two, ctx(fine, tie)).dateEvidence?.anchor.late, true);
});

test("V2: a refusal after the signers are counted names the first counting signer in the envelope, not the last", () => {
  const body = Buffer.from(rec.envelope.payload, "base64");
  const two = { ...rec.envelope, signatures: [rec.envelope.signatures[0], signBody(body, zeta.seed).signatures[0]] };
  const swapped = { ...two, signatures: [two.signatures[1], two.signatures[0]] };
  const t = list([clean(alpha.signer, { name: "Lab A" }), clean(zeta.signer, { name: "Lab Z" })]);
  const wrong = { id: EXAMPLE_PANEL.id, version: EXAMPLE_PANEL.version + "x", digest: "00".repeat(32) };
  const a = verifyRecord(two, ctx(t, { expectPanel: wrong }));
  assert.equal(a.code, "WRONG_PANEL");
  assert.equal(a.listedAs, "Lab A");
  assert.equal(verifyRecord(swapped, ctx(t, { expectPanel: wrong })).listedAs, "Lab Z");
});
