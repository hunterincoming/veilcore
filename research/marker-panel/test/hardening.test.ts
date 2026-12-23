// Checks that go below the vectors: the verifier never throws, the helpers' edges, the key lookup
// whatever the order of a list, the signed panel definition. Each one fails if the fix it guards is
// taken out (checked by hand mutation; see the README).
// TEST KEYS ONLY.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { test } from "node:test";
import { openEnvelope, openPanelEnvelope, signBody, signPanel, signStatement } from "../src/envelope.ts";
import { EXAMPLE_PANEL, type PanelDef, binOf, panelDigest, refusePanel } from "../src/panel.ts";
import { issueRecord } from "../src/record.ts";
import { refuseTrustList, TRUST_FORMAT, type KeyEntry, type TrustList } from "../src/trust.ts";
import { testLab } from "../src/testkeys.ts";
import { isCanonicalBase64, isOneLine, rfc3339Ms, fromLabel, hex, utf8 } from "../src/util.ts";
import { type Context, keyAt, verifyRecord } from "../src/verify.ts";

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const alpha = testLab("alpha");
const trust: TrustList = { format: TRUST_FORMAT, owner: "me", entries: [{ signer: alpha.signer, scheme: "ed25519", name: "Alpha as listed", validFrom: "2026-01-01" }] };
const issue = (over: Partial<Parameters<typeof issueRecord>[0]> = {}) =>
  issueRecord({
    panel: EXAMPLE_PANEL,
    values: EXAMPLE_PANEL.loci.map((l) => `${l.bins[5]}/${l.bins[5]}`),
    lab: { name: "TEST LAB ALPHA (not a real laboratory)", seed: alpha.seed },
    subject: hex(fromLabel("s")),
    sampleId: "S",
    accession: "A",
    method: { id: "EXAMPLE", version: "0.1" },
    tested: "2026-10-05",
    issuedAt: "2026-10-06T09:00:00Z",
    rid: hex(fromLabel("rid")).slice(0, 32),
    privateSalt: hex(fromLabel("p")),
    bindingSalt: hex(fromLabel("b")).slice(0, 30),
    sampleSalt: hex(fromLabel("m")),
    ...over,
  });
const ctx = (over: Partial<Context> = {}): Context => ({ trust, panel: EXAMPLE_PANEL, asOf: "2026-12-01T00:00:00Z", ...over });

test("one-line text must be well formed: a lone surrogate is refused", () => {
  assert.equal(isOneLine("fine"), true);
  assert.equal(isOneLine("x\ud800y"), false);
  assert.equal(isOneLine("x\udc00"), false);
});

test("an unsigned envelope with an escaped lone surrogate is refused, not thrown on", () => {
  const rec = issue();
  const text = JSON.stringify(rec.statement).replace("TEST LAB ALPHA", "TEST \\ud800");
  const env = signBody(utf8(text), alpha.seed);
  assert.doesNotThrow(() => openEnvelope(env));
  assert.ok("refused" in openEnvelope(env));
  assert.equal(verifyRecord(env, ctx()).code, "MALFORMED");
});

test("the verifier answers with a code for any hostile input; it never throws", () => {
  const rec = issue();
  const hostile: unknown[] = [undefined, null, 0, "x", [], {}, { payloadType: 1 }, { ...rec.envelope, signatures: null }, { ...rec.envelope, payload: 7 }, { ...rec.envelope, signatures: [null] }];
  for (const e of hostile) assert.doesNotThrow(() => verifyRecord(e, ctx()));
  const ctxs: unknown[] = [undefined, null, 5, {}, ctx({ trust: null as never }), ctx({ panel: null as never }), ctx({ asOf: undefined as never }), ctx({ revoked: ["a"] as never }), ctx({ copy: 5 as never }), ctx({ panelEnvelope: 5 })];
  for (const c of ctxs) {
    let r: ReturnType<typeof verifyRecord> | undefined;
    assert.doesNotThrow(() => { r = verifyRecord(rec.envelope, c as Context); });
    assert.equal(r?.ok, false);
  }
  // A context object that throws when read is still answered with a code.
  const evil = ctx();
  Object.defineProperty(evil, "trust", { get() { throw new Error("boom"); } });
  assert.equal(verifyRecord(rec.envelope, evil).code, "MALFORMED");
});

test("a missing or sloppy clock never switches expiry off", () => {
  const rec = issue({ validUntil: "2026-11-01T00:00:00Z" });
  assert.equal(verifyRecord(rec.envelope, ctx({ asOf: undefined as never })).code, "MALFORMED");
  assert.equal(verifyRecord(rec.envelope, ctx({ asOf: "" })).code, "MALFORMED");
  assert.equal(verifyRecord(rec.envelope, ctx({ asOf: "2026-12-01" })).code, "MALFORMED");
  assert.equal(verifyRecord(rec.envelope, ctx({ asOf: "2026-12-01T00:00:00Z" })).code, "EXPIRED");
});

test("RFC 3339 instants are read as instants, field by field", () => {
  assert.equal(rfc3339Ms("2026-12-01T00:00:00Z"), Date.UTC(2026, 11, 1));
  assert.equal(rfc3339Ms("2026-12-01T09:00:00+09:00"), Date.UTC(2026, 11, 1));
  assert.equal(rfc3339Ms("2026-12-01T00:00:00.500Z"), Date.UTC(2026, 11, 1) + 500);
  assert.equal(rfc3339Ms("2028-02-29T00:00:00Z") !== null, true);
  for (const bad of ["2026-12-01", "2026-02-30T00:00:00Z", "2027-02-29T00:00:00Z", "2026-12-01T24:00:00Z", "2026-12-01T00:00:60Z", "2026-12-01T00:00:00", "2026-13-01T00:00:00Z", "2026-12-01T00:00:00+25:00", "", 5, null, undefined])
    assert.equal(rfc3339Ms(bad), null, String(bad));
});

test("only the canonical spelling of base64 is accepted", () => {
  assert.equal(isCanonicalBase64("AAAA"), true);
  assert.equal(isCanonicalBase64("AA=="), true);
  assert.equal(isCanonicalBase64("AA"), false);
  assert.equal(isCanonicalBase64("AB=="), false, "non-zero trailing bits");
  assert.equal(isCanonicalBase64("AAA"), false);
  assert.equal(isCanonicalBase64(""), true);
  assert.equal(isCanonicalBase64(5), false);
});

test("a key list never lets its order decide: overlapping entries are refused, and keyAt picks the compromised one either way", () => {
  const plain: KeyEntry = { signer: alpha.signer, scheme: "ed25519", name: "plain", validFrom: "2026-01-01" };
  const bad: KeyEntry = { ...plain, name: "compromised", status: "compromised", compromisedFrom: "2026-08-01T00:00:00Z" };
  for (const entries of [[plain, bad], [bad, plain]]) {
    assert.ok(refuseTrustList({ format: TRUST_FORMAT, owner: "me", entries }));
    assert.equal(keyAt(entries, alpha.signer, "2026-09-01")?.name, "compromised");
  }
  // Touching on one day overlaps; the next day does not.
  assert.ok(refuseTrustList({ format: TRUST_FORMAT, owner: "me", entries: [{ ...plain, validUntil: "2026-03-31" }, { ...plain, validFrom: "2026-03-31" }] }));
  assert.equal(refuseTrustList({ format: TRUST_FORMAT, owner: "me", entries: [{ ...plain, validUntil: "2026-03-31" }, { ...plain, validFrom: "2026-04-01" }] }), undefined);
  // Different keys may share days.
  const other = testLab("beta").signer;
  assert.equal(refuseTrustList({ format: TRUST_FORMAT, owner: "me", entries: [plain, { ...plain, signer: other }] }), undefined);
});

test("a key marked compromised needs an anchor; the key's window follows issuedAt", () => {
  const gamma = testLab("gamma");
  const t: TrustList = { ...trust, entries: [...trust.entries, { signer: gamma.signer, scheme: "ed25519" as const, name: "Gamma as listed", validFrom: "2026-01-01", status: "compromised" as const, compromisedFrom: "2026-09-01T00:00:00Z" }] };
  const rec = issue({ lab: { name: "TEST LAB GAMMA (not a real laboratory)", seed: gamma.seed }, issuedAt: "2026-08-15T09:00:00Z", tested: "2026-08-14" });
  const r = verifyRecord(rec.envelope, ctx({ trust: t }));
  assert.equal(r.code, "SUSPECT_KEY");
  assert.match(r.detail ?? "", /no anchor/);
  assert.equal(verifyRecord(rec.envelope, ctx({ trust: t, anchoredAt: "2026-08-16T00:00:00Z" })).code, "VALID");
  // A forged anchor-less statement from an honest, uncompromised lab is still fine.
  assert.equal(verifyRecord(issue().envelope, ctx()).code, "VALID");
});

test("a retraction is never VALID, and a replacement says it was not checked", () => {
  const retraction = issue({ replaces: { result: hex(fromLabel("old")), reason: "retraction" } });
  const r = verifyRecord(retraction.envelope, ctx());
  assert.equal(r.code, "RETRACTION");
  assert.equal(r.ok, false);
  assert.equal(r.signatureValid, true);
  const retest = verifyRecord(issue({ replaces: { result: hex(fromLabel("old")), reason: "re-test" } }).envelope, ctx());
  assert.equal(retest.code, "VALID");
  assert.equal(retest.replaces?.reason, "re-test");
});

test("a private copy with the wrong shape is a code, not a crash", () => {
  const rec = issue();
  for (const bad of [null, 5, "x", [], {}, { ...rec.copy, bindingSalt: "zz" }, { ...rec.copy, bindingSalt: rec.copy.bindingSalt + "00" }, { ...rec.copy, privateSalt: null }, { ...rec.copy, privateSalt: "AB".repeat(32) }, { ...rec.copy, values: null }, { ...rec.copy, values: [5] }, { ...rec.copy, extra: 1 }]) {
    const r = verifyRecord(rec.envelope, ctx({ copy: bad as never }));
    assert.equal(r.ok, false, JSON.stringify(bad));
    assert.equal(r.code, "MALFORMED", JSON.stringify(bad));
  }
  assert.equal(verifyRecord(rec.envelope, ctx({ copy: rec.copy })).code, "VALID");
});

test("a panel definition names its primer set and a dye for every locus", () => {
  assert.equal(refusePanel(EXAMPLE_PANEL), undefined);
  const noPrimer = clone(EXAMPLE_PANEL) as unknown as Record<string, unknown>;
  delete noPrimer.primerSet;
  assert.ok(refusePanel(noPrimer));
  const noDye = clone(EXAMPLE_PANEL);
  delete (noDye.loci[2] as unknown as Record<string, unknown>).dye;
  assert.ok(refusePanel(noDye));
  const badDye = clone(EXAMPLE_PANEL);
  badDye.loci[2].dye = "fam";
  assert.ok(refusePanel(badDye));
  const other = clone(EXAMPLE_PANEL);
  other.primerSet = "another primer set";
  assert.notEqual(panelDigest(other), panelDigest(EXAMPLE_PANEL), "the digest commits to the primer set");
});

test("sizes are ladder-relative: the window follows where the ladder ran, and a ladder that ran badly gives no call", () => {
  const bins = [223, 225, 227];
  const high = bins.map((b) => b * 1000 + 1300);
  assert.equal(binOf(224300, bins, 500, high), 223);
  assert.equal(binOf(224300, bins, 500), null);
  assert.equal(binOf(223800, bins, 500, high), 223);
  assert.equal(binOf(223799, bins, 500, high), null);
  assert.equal(binOf(224300, bins, 500, [223000 + 1300, 225000 - 100, 227000]), null, "ladder peaks closer than two windows");
  assert.throws(() => binOf(223000, bins, 500, [223000]), /one ladder peak per bin/);
});

test("a panel definition is signed in its own envelope, and only that type opens it", () => {
  const owner = testLab("owner");
  const pe = signPanel(EXAMPLE_PANEL, owner.seed);
  const opened = openPanelEnvelope(pe);
  assert.ok(!("refused" in opened));
  if (!("refused" in opened)) assert.equal(panelDigest(opened.panel), panelDigest(EXAMPLE_PANEL));
  // A statement envelope is not a panel envelope, and a panel envelope is not a statement.
  assert.ok("refused" in openPanelEnvelope(signStatement(issue().statement, alpha.seed)));
  assert.ok("refused" in openEnvelope(pe));
  // Pinned to the owner it verifies; pinned to anyone else it does not.
  const rec = issue();
  assert.equal(verifyRecord(rec.envelope, ctx({ panel: undefined, panelEnvelope: pe, panelOwner: owner.signer })).code, "VALID");
  assert.equal(verifyRecord(rec.envelope, ctx({ panel: undefined, panelEnvelope: pe, panelOwner: alpha.signer })).code, "WRONG_PANEL");
  // A definition handed over beside the envelope must be the signed one.
  const changed: PanelDef = { ...clone(EXAMPLE_PANEL), same: { maxDiffering: 3, minPresent: 14 } };
  assert.equal(verifyRecord(rec.envelope, ctx({ panel: changed, panelEnvelope: pe, panelOwner: owner.signer })).code, "WRONG_PANEL");
});

test("an envelope with the signature counts at the edges: four pass, five do not", () => {
  const rec = issue();
  const s = rec.envelope.signatures[0];
  assert.equal(verifyRecord({ ...rec.envelope, signatures: [s, s, s, s] }, ctx()).code, "VALID");
  assert.equal(verifyRecord({ ...rec.envelope, signatures: [s, s, s, s, s] }, ctx()).code, "MALFORMED");
  assert.equal(verifyRecord({ ...rec.envelope, signatures: [] }, ctx()).code, "MALFORMED");
});
