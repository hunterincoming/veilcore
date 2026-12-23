// Tests for the findings of the second independent review. Each one fails if the fix it guards is
// taken out (checked by hand mutation; see the README). TEST KEYS ONLY.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { test } from "node:test";
import { createPublicKey, verify as edVerify } from "node:crypto";
import { ed25519InputsAcceptable, signBody, signatureHolds, signPanel, openEnvelope, openPanelEnvelope, pae } from "../src/envelope.ts";
import { EXAMPLE_PANEL, type PanelDef, binOf, callLocus, ladderShiftMilli, expectedLadder, refusePanel } from "../src/panel.ts";
import { issueRecord } from "../src/record.ts";
import { falseNotSame } from "../src/rates.ts";
import { refuseStatement } from "../src/statement.ts";
import { testLab } from "../src/testkeys.ts";
import { TRUST_FORMAT, compromisedFromOf, refuseTrustList, type KeyEntry, type TrustList } from "../src/trust.ts";
import { fromLabel, hex, isOneLine, rfc3339Ms, utf8 } from "../src/util.ts";
import { ANCHOR_GRACE_DAYS, CLOCK_SKEW_SECONDS, type Context, verifyRecord } from "../src/verify.ts";

const alpha = testLab("alpha");
const eps = testLab("epsilon");
const clean = (signer: string, over: Partial<KeyEntry> = {}): KeyEntry => ({ signer, scheme: "ed25519", name: "listed", validFrom: "2026-01-01", ...over });
const list = (entries: KeyEntry[]): TrustList => ({ format: TRUST_FORMAT, owner: "me", entries });
const issue = (over: Partial<Parameters<typeof issueRecord>[0]> = {}) =>
  issueRecord({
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
    ...over,
  });
/** What a verifier passes to tie an anchor to a record: the commitment found on the ledger and the holder's private copy that makes it. */
const tie = (r: { commitment: string; copy: Context["copy"] }) => ({ expectCommitment: r.commitment, copy: r.copy });
const ctx = (trust: TrustList, over: Partial<Context> = {}): Context => ({ trust, panel: EXAMPLE_PANEL, asOf: "2026-12-01T00:00:00Z", ...over });

// --- HIGH 1: a compromise belongs to the key, not to one entry ---
test("a key with a clean entry and a later compromised entry is compromised for both", () => {
  const split = list([clean(eps.signer, { validUntil: "2026-06-30" }), clean(eps.signer, { validFrom: "2026-07-01", status: "compromised", compromisedFrom: "2026-07-02T00:00:00Z" })]);
  assert.equal(refuseTrustList(split), undefined, "the windows are disjoint, so the list itself is accepted");
  assert.equal(compromisedFromOf(split.entries, eps.signer), "2026-07-02T00:00:00Z");
  const thief = issue({ lab: { name: "X", seed: eps.seed }, issuedAt: "2026-05-20T09:00:00Z", tested: "2026-05-19" });
  assert.equal(verifyRecord(thief.envelope, ctx(split)).code, "SUSPECT_KEY", "backdated into the clean entry, unanchored");
  assert.equal(verifyRecord(thief.envelope, ctx(split, { anchoredAt: "2026-12-01T00:00:00Z", ...tie(thief) })).code, "SUSPECT_KEY", "anchored after the compromise");
  assert.equal(verifyRecord(thief.envelope, ctx(split, { anchoredAt: "2026-07-02T00:00:00Z", ...tie(thief) })).code, "SUSPECT_KEY", "anchored at the instant");
  assert.equal(verifyRecord(thief.envelope, ctx(split, { anchoredAt: "2026-07-01T23:59:59Z", ...tie(thief) })).code, "VALID", "an honest record dated just before");
  // The same record under a list with the single compromised entry gave SUSPECT_KEY before; the split list must agree.
  const single = list([clean(eps.signer, { status: "compromised", compromisedFrom: "2026-07-02T00:00:00Z" })]);
  assert.equal(verifyRecord(thief.envelope, ctx(single)).code, "SUSPECT_KEY");
});

test("the earliest compromisedFrom of any entry of a key is the one used", () => {
  const e = [clean(eps.signer, { validUntil: "2026-03-31", status: "compromised", compromisedFrom: "2026-03-15T00:00:00Z" }), clean(eps.signer, { validFrom: "2026-04-01", status: "compromised", compromisedFrom: "2026-08-01T00:00:00Z" })];
  assert.equal(compromisedFromOf(e, eps.signer), "2026-03-15T00:00:00Z");
  assert.equal(compromisedFromOf(e, alpha.signer), undefined);
});

test("a key cannot be compromised before its entry begins", () => {
  assert.ok(refuseTrustList(list([clean(eps.signer, { validFrom: "2026-04-01", status: "compromised", compromisedFrom: "2026-03-31T23:59:59Z" })])));
  assert.equal(refuseTrustList(list([clean(eps.signer, { validFrom: "2026-04-01", status: "compromised", compromisedFrom: "2026-04-01T00:00:00Z" })])), undefined);
});

// --- HIGH 3 and MEDIUM 6: the ladder is required and bounded ---
const bins = EXAMPLE_PANEL.loci[0].bins;
const M = EXAMPLE_PANEL.maxShiftMilli;
const shifted = (by: number) => bins.map((b) => b.expectedMilli + by);

test("a missing or incomplete ladder gives absent, never a nominal-size call and never an Error", () => {
  const calls = (ladder: unknown) => callLocus([233000], bins, 500, ladder, M);
  assert.equal(calls(expectedLadder(bins)), "233/233");
  for (const bad of [undefined, null, 5, "x", {}, [], expectedLadder(bins).slice(0, 10), [...expectedLadder(bins), 999000], bins.map((b, i) => (i === 3 ? null : b.expectedMilli)), bins.map((b, i) => (i === 3 ? 223.5 : b.expectedMilli)), bins.map((b, i) => (i === 3 ? -1 : b.expectedMilli)), bins.map((b, i) => (i === 3 ? "x" : b.expectedMilli))])
    assert.equal(calls(bad), null, JSON.stringify(bad));
  assert.equal(binOf(233000, bins, 500, undefined, M), null);
});

test("a ladder shifted by more than the panel's bound is not used: +0.8 calls, +0.801, +2 and +10 bases do not", () => {
  assert.equal(callLocus([234100], bins, 500, shifted(800), M), "233/233");
  assert.equal(callLocus([234101], bins, 500, shifted(801), M), null);
  // +2 bases (one repeat): without the bound a peak at 233.000 falls in the 231 bin, a wrong call.
  assert.equal(callLocus([233000], bins, 500, shifted(2000), M), null);
  assert.equal(callLocus([233000], bins, 500, shifted(2000), 5000), "231/231", "the wrong call the bound exists to prevent");
  assert.equal(callLocus([243000], bins, 500, shifted(10000), M), null);
  assert.equal(callLocus([233000], bins, 500, shifted(-2000), M), null);
});

test("ladder shift: the largest distance from nominal, or null when the ladder cannot be used", () => {
  assert.equal(ladderShiftMilli(bins, expectedLadder(bins), 500), 0);
  assert.equal(ladderShiftMilli(bins, bins.map((b, i) => b.expectedMilli + (i === 2 ? -700 : i === 5 ? 650 : 0)), 500), 700);
  assert.equal(ladderShiftMilli(bins, bins.map((b, i) => b.expectedMilli + (i === 0 ? 800 : i === 1 ? -800 : 0)), 500), null, "two peaks 0.4 base apart");
});

test("a panel's shift bound is under half a repeat of every locus", () => {
  assert.equal(refusePanel(EXAMPLE_PANEL), undefined);
  assert.ok(refusePanel({ ...EXAMPLE_PANEL, maxShiftMilli: 1000 }), "half a repeat of a dinucleotide locus is 1.000 base");
  assert.equal(refusePanel({ ...EXAMPLE_PANEL, maxShiftMilli: 999 }), undefined);
  assert.ok(refusePanel({ ...EXAMPLE_PANEL, maxShiftMilli: -1 }));
  const noBound = { ...EXAMPLE_PANEL } as Partial<PanelDef>;
  delete noBound.maxShiftMilli;
  assert.ok(refusePanel(noBound));
});

test("the statement carries the measured ladder shift, the verifier shows it and refuses one over the panel's bound", () => {
  const t = list([clean(alpha.signer)]);
  const ok = verifyRecord(issue({ ladderShiftMilli: 800 }).envelope, ctx(t));
  assert.equal(ok.code, "VALID");
  assert.equal(ok.ladderShiftMilli, 800);
  const over = verifyRecord(issue({ ladderShiftMilli: 801 }).envelope, ctx(t));
  assert.equal(over.code, "LADDER_SHIFT");
  assert.equal(over.ladderShiftMilli, 801);
  const st = issue().statement;
  for (const bad of [-1, 1.5, 100001, "3", undefined]) assert.ok(refuseStatement({ ...st, ladderShiftMilli: bad }), String(bad));
});

// --- MEDIUM 4: a late anchor on a key whose window has ended ---
test("an anchor more than the grace period after the key's last day is reported as not showing the date", () => {
  const t = list([clean(alpha.signer, { validUntil: "2026-06-30" })]);
  const rec = issue({ issuedAt: "2026-06-20T09:00:00Z", tested: "2026-06-19" });
  const limit = Date.parse("2026-06-30T00:00:00Z") + (1 + ANCHOR_GRACE_DAYS) * 86400000;
  const iso = (ms: number) => new Date(ms).toISOString().replace(".000Z", "Z");
  const atLimit = verifyRecord(rec.envelope, ctx(t, { anchoredAt: iso(limit), ...tie(rec) }));
  assert.equal(atLimit.code, "VALID");
  assert.ok(!atLimit.notes.some((n) => n.includes("it shows only that the record existed by then")), "inside the grace");
  const late = verifyRecord(rec.envelope, ctx(t, { anchoredAt: iso(limit + 1000), ...tie(rec) }));
  assert.equal(late.code, "VALID", "a late anchor counts as no anchor, not as worse than none");
  assert.ok(late.notes.some((n) => n.includes("it shows only that the record existed by then")));
  // A key with no end date has no such note.
  const open = verifyRecord(rec.envelope, ctx(list([clean(alpha.signer)]), { anchoredAt: "2026-12-01T00:00:00Z", ...tie(rec) }));
  assert.ok(!open.notes.some((n) => n.includes("it shows only that the record existed by then")));
});

// --- MEDIUM 5: a statement dated after the verifier's clock ---
test("issuedAt after the verifier's clock, beyond the skew, is TIME_CONFLICT", () => {
  const t = list([clean(alpha.signer)]);
  const rec = issue({ issuedAt: "2030-01-01T00:00:00Z", tested: "2029-12-31" });
  assert.equal(verifyRecord(rec.envelope, ctx(t)).code, "TIME_CONFLICT");
  const r = issue(); // issued 2026-10-06T09:00:00Z
  const asOf = (secondsBefore: number) => new Date(Date.parse("2026-10-06T09:00:00Z") - secondsBefore * 1000).toISOString().replace(".000Z", "Z");
  assert.equal(verifyRecord(r.envelope, ctx(t, { asOf: asOf(CLOCK_SKEW_SECONDS) })).code, "VALID");
  assert.equal(verifyRecord(r.envelope, ctx(t, { asOf: asOf(CLOCK_SKEW_SECONDS + 1) })).code, "TIME_CONFLICT");
});

// --- MEDIUM 7: the pinned panel digest ---
test("a pinned digest that is not the record's refuses it, though the record matches the held panel", () => {
  const t = list([clean(alpha.signer)]);
  const rec = issue();
  const p = EXAMPLE_PANEL;
  const pin = (over: Partial<{ id: string; version: string; digest: string }>) => ({ id: p.id, version: p.version, digest: rec.statement.panel.digest, ...over });
  assert.equal(verifyRecord(rec.envelope, ctx(t, { expectPanel: pin({}) })).code, "VALID");
  assert.equal(verifyRecord(rec.envelope, ctx(t, { expectPanel: pin({ digest: hex(fromLabel("x")) }) })).code, "WRONG_PANEL");
  assert.equal(verifyRecord(rec.envelope, ctx(t, { expectPanel: pin({ id: "other" }) })).code, "WRONG_PANEL");
  assert.equal(verifyRecord(rec.envelope, ctx(t, { expectPanel: pin({ version: "9" }) })).code, "WRONG_PANEL");
});

// --- MEDIUM 8: tying a statement to a record ---
test("the commitment is not computable from the statement: it needs the holder's record nonce", () => {
  const rec = issue();
  const other = issue({ recordNonce: hex(fromLabel("another nonce")) });
  assert.equal(other.statementDigest, rec.statementDigest, "the same statement");
  assert.notEqual(other.commitment, rec.commitment, "a different commitment: the nonce is in the committed record and not in the statement");
  assert.equal(JSON.stringify(rec.statement).includes(rec.copy.recordNonce), false, "the nonce is nowhere in the statement");
});

test("expectCommitment and expectSubject tie a valid statement to the record being looked at", () => {
  const t = list([clean(alpha.signer)]);
  const rec = issue();
  const bare = verifyRecord(rec.envelope, ctx(t));
  assert.equal(bare.code, "VALID");
  assert.ok(bare.notes.some((n) => n.startsWith("statement not tied to a record")));
  const tied = verifyRecord(rec.envelope, ctx(t, { ...tie(rec), expectSubject: rec.statement.subject }));
  assert.equal(tied.code, "VALID");
  assert.ok(!tied.notes.some((n) => n.startsWith("statement not tied")));
  assert.equal(verifyRecord(rec.envelope, ctx(t, { expectCommitment: issue({ privateSalt: hex(fromLabel("p2")) }).commitment, copy: rec.copy })).code, "RECORD_MISMATCH");
  assert.equal(verifyRecord(rec.envelope, ctx(t, { expectSubject: hex(fromLabel("elsewhere")) })).code, "RECORD_MISMATCH");
  assert.equal(verifyRecord(rec.envelope, ctx(t, { expectCommitment: "ABC" })).code, "MALFORMED");
  assert.equal(verifyRecord(rec.envelope, ctx(t, { expectSubject: 5 as never })).code, "MALFORMED");
});

// --- LOW: size, characters, instants, Ed25519, status, arithmetic ---
test("an oversize payload is refused from its length alone", () => {
  const big = { payloadType: "application/vnd.veilcore.marker-panel.v1+json", payload: "A".repeat(100 * 1024 * 1024), signatures: [{ scheme: "ed25519", signer: alpha.signer, sig: "00".repeat(64) }] };
  const t0 = Date.now();
  const o = openEnvelope(big);
  assert.ok("refused" in o && /larger than/.test(o.refused));
  assert.ok(Date.now() - t0 < 500, "refused without decoding");
  assert.equal(verifyRecord(big, ctx(list([clean(alpha.signer)]))).code, "MALFORMED");
  // The edge: 16 KiB of payload is 21848 base64 characters. That length passes the size check (and is refused for being no statement); one block more does not.
  const at = (n: number) => openEnvelope({ ...big, payload: "A".repeat(n) });
  const atLimit = at(21848);
  assert.ok("refused" in atLimit && !/larger than/.test(atLimit.refused));
  const over = at(21852);
  assert.ok("refused" in over && /larger than/.test(over.refused));
  const bigPanel = { payloadType: "application/vnd.veilcore.marker-panel-def.v1+json", payload: "A".repeat(1024 * 1024), signatures: big.signatures };
  const p = openPanelEnvelope(bigPanel);
  assert.ok("refused" in p && /larger than/.test(p.refused));
  // A real panel is well under its limit.
  assert.ok(!("refused" in openPanelEnvelope(signPanel(EXAMPLE_PANEL, alpha.seed))));
});

test("characters are code points: 200 emoji fit, 201 do not", () => {
  assert.equal(isOneLine("😀".repeat(200)), true);
  assert.equal(isOneLine("😀".repeat(201)), false);
  assert.equal(isOneLine("a".repeat(200)), true);
  assert.equal(isOneLine("a".repeat(201)), false);
  assert.equal(isOneLine("😀".repeat(60), 60), true);
  assert.equal(isOneLine("😀".repeat(61), 60), false);
});

test("instants: upper-case T and Z only, no -00:00, no leap second, at most milliseconds", () => {
  assert.equal(rfc3339Ms("2026-12-01T00:00:00Z"), Date.UTC(2026, 11, 1));
  assert.equal(rfc3339Ms("2026-12-01T00:00:00+00:00"), Date.UTC(2026, 11, 1));
  assert.equal(rfc3339Ms("2026-12-01T00:00:00.123Z"), Date.UTC(2026, 11, 1) + 123);
  for (const bad of ["2026-12-01t00:00:00Z", "2026-12-01T00:00:00z", "2026-12-01T00:00:00-00:00", "2026-12-31T23:59:60Z", "2026-12-01T00:00:00.1234Z", "2026-12-01T00:00:00.5000001Z", "2026-12-01 00:00:00Z"])
    assert.equal(rfc3339Ms(bad), null, bad);
});

test("Ed25519: a scalar not below the group order, a small-order key and a non-canonical key are refused before the platform is asked", () => {
  const rec = issue();
  const s = rec.envelope.signatures[0];
  assert.equal(ed25519InputsAcceptable(Uint8Array.from(Buffer.from(s.signer, "hex")), Uint8Array.from(Buffer.from(s.sig, "hex"))), true);
  const L = 2n ** 252n + 27742317777372353535851937790883648493n;
  const sig = Buffer.from(s.sig, "hex");
  const S = BigInt("0x" + Buffer.from(sig.subarray(32)).reverse().toString("hex"));
  const malleable = Buffer.from(sig);
  Buffer.from((S + L).toString(16).padStart(64, "0"), "hex").reverse().copy(malleable, 32);
  assert.equal(signatureHolds(rec.envelope.payloadType, Buffer.from(rec.envelope.payload, "base64"), { ...s, sig: malleable.toString("hex") }), false, "S + L");
  assert.equal(ed25519InputsAcceptable(Uint8Array.from(Buffer.from(s.signer, "hex")), Uint8Array.from(malleable)), false);
  const key = (hexStr: string) => Uint8Array.from(Buffer.from(hexStr, "hex"));
  const anySig = new Uint8Array(64);
  const identity = "01" + "00".repeat(31);
  const minusOne = "ec" + "ff".repeat(30) + "7f";
  const order4 = "00".repeat(32);
  const order8 = "c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac037a";
  const order8b = "26e8958fc2b227b045c3f489f2ef98f0d5dfac05d3c63339b13802886d53fc05";
  for (const k of [identity, minusOne, order4, order8, order8b, order8.slice(0, 62) + "fa", order4.slice(0, 62) + "80"]) assert.equal(ed25519InputsAcceptable(key(k), anySig), false, k);
  // y = p (non-canonical spelling of y = 0) and y = p + 3
  assert.equal(ed25519InputsAcceptable(key("ed" + "ff".repeat(30) + "7f"), anySig), false);
  assert.equal(ed25519InputsAcceptable(key("f0" + "ff".repeat(30) + "7f"), anySig), false);
  assert.equal(ed25519InputsAcceptable(new Uint8Array(31), anySig), false);
  assert.equal(ed25519InputsAcceptable(key(s.signer), new Uint8Array(63)), false);
  // A signature by a small-order key over any message is refused whatever the platform says.
  const body = utf8("anything");
  const forged = { scheme: "ed25519" as const, signer: identity, sig: identity + "00".repeat(32) };
  assert.equal(signatureHolds("t", body, forged), false);
  void createPublicKey; void edVerify; void pae; void signBody;
});

test("VALID on a panel that is not adopted says so", () => {
  const t = list([clean(alpha.signer)]);
  const example = verifyRecord(issue().envelope, ctx(t));
  assert.equal(example.code, "VALID");
  assert.ok(example.notes.some((n) => n.includes('panel status is "example"')));
  const adopted: PanelDef = { ...EXAMPLE_PANEL, status: "adopted" };
  const r = verifyRecord(issue({ panel: adopted }).envelope, ctx(t, { panel: adopted }));
  assert.equal(r.code, "VALID");
  assert.ok(!r.notes.some((n) => n.includes("panel status")));
  const draft: PanelDef = { ...EXAMPLE_PANEL, status: "draft" };
  assert.ok(verifyRecord(issue({ panel: draft }).envelope, ctx(t, { panel: draft })).notes.some((n) => n.includes('"draft"')));
});

test("the exact-equality claim at the lowest per-lab rate: about 7 pairs in 100, not 'a few'", () => {
  // e = 0.0026 per locus per run; a locus differs between two runs with chance 1 - (1 - e)^2 = 0.005193;
  // 14 loci present, exact equality fails when any differs: 1 - (1 - 0.005193)^14 = 0.0703.
  const p = falseNotSame(0.0026, 14, 0);
  assert.ok(p > 0.07 && p < 0.0706, String(p));
  assert.ok(Math.abs(falseNotSame(0.013, 14, 0) - 0.307) < 0.001, "the whale-register row of the table");
});
