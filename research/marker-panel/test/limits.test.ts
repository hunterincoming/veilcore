// The edges of every check, written after the first full run of tools/mutate.ts left holes: a mutant that moved a limit by one
// (or dropped a check) and every test still passed. Each test here fails against the mutants named in its title. TEST KEYS ONLY.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { test } from "node:test";
import { packAlleles } from "../src/binding.ts";
import { ed25519InputsAcceptable, signatureHolds, openEnvelope, openPanelEnvelope, signBody } from "../src/envelope.ts";
import { EXAMPLE_PANEL, type Bin, type PanelDef, PANEL_PAYLOAD_TYPE, binOf, callLocus, expectedLadder, ladderShiftMilli, panelDigest, refusePanel } from "../src/panel.ts";
import { issueRecord, refuseCopyShape } from "../src/record.ts";
import { evaluate, refuseComparison } from "../src/rules.ts";
import { type Statement, refuseStatement, statementBytes } from "../src/statement.ts";
import { testLab } from "../src/testkeys.ts";
import { TRUST_FORMAT, compromisedFromOf, type KeyEntry, type TrustList, refuseTrustList } from "../src/trust.ts";
import { fromHex, fromLabel, hex, isInstant, isOneLine, utf8 } from "../src/util.ts";
import { type Context, keyAt, verifyRecord } from "../src/verify.ts";

const alpha = testLab("alpha");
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
const ctx = (trust: TrustList, over: Partial<Context> = {}): Context => ({ trust, panel: EXAMPLE_PANEL, asOf: "2026-12-20T00:00:00Z", ...over });
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const withLocus0 = (over: Partial<PanelDef["loci"][0]>): PanelDef => ({ ...EXAMPLE_PANEL, loci: EXAMPLE_PANEL.loci.map((l, i) => (i === 0 ? { ...l, ...over } : l)) });
const bins2000 = (n: number): Bin[] => Array.from({ length: n }, (_, j) => ({ name: j + 1, expectedMilli: (j + 1) * 2000 }));

// ---------------------------------------------------------------- panel limits
test("limits: a panel has at most 16 loci, a locus name at most 16 characters, a locus at most 64 bins, a repeat at most 6", () => {
  const extra = { ...clone(EXAMPLE_PANEL.loci[0]), slot: 16, name: "SSR17" };
  assert.match(refusePanel({ ...EXAMPLE_PANEL, loci: [...EXAMPLE_PANEL.loci, extra] }) ?? "", /1 to 16 loci/);
  assert.equal(refusePanel(withLocus0({ name: "A".repeat(16) })), undefined);
  assert.match(refusePanel(withLocus0({ name: "A".repeat(17) })) ?? "", /1 to 16 capitals/);
  assert.equal(refusePanel(withLocus0({ bins: bins2000(64) })), undefined, "64 bins");
  assert.match(refusePanel(withLocus0({ bins: bins2000(65) })) ?? "", /1 to 64 bins/);
  assert.equal(refusePanel(withLocus0({ repeat: 6, minSpacingMilli: 2000 })), undefined);
  assert.match(refusePanel(withLocus0({ repeat: 7, minSpacingMilli: 2000 })) ?? "", /repeat is 1 to 6/);
  // an empty panel and a repeat of 0 are refused (by this check or by the ones after it)
  assert.ok(refusePanel({ ...EXAMPLE_PANEL, loci: [] }));
  assert.ok(refusePanel(withLocus0({ repeat: 0 })));
});

test("limits: same.maxDiffering may be 0 (exact equality), and same.minPresent and different.minDiffering may not be 0", () => {
  assert.equal(refusePanel({ ...EXAMPLE_PANEL, same: { maxDiffering: 0, minPresent: 14 } }), undefined);
  assert.ok(refusePanel({ ...EXAMPLE_PANEL, same: { maxDiffering: 0, minPresent: 0 } }));
  assert.ok(refusePanel({ ...EXAMPLE_PANEL, same: { maxDiffering: -1, minPresent: 14 } }));
  assert.ok(refusePanel({ ...EXAMPLE_PANEL, different: { minDiffering: 0, minPresent: 14 } }));
});

test("limits: the text fields of a panel are one line of at most 120 characters, the id is lower case and at most 63 characters, the status is one of three", () => {
  for (const k of ["version", "publisher", "organism", "primerSet"] as const) {
    assert.equal(refusePanel({ ...EXAMPLE_PANEL, [k]: "x".repeat(120) }), undefined, `${k} of 120`);
    for (const bad of ["", "a\nb", "x".repeat(121), " padded"]) assert.match(refusePanel({ ...EXAMPLE_PANEL, [k]: bad }) ?? "", /is one line of text/, `${k}: ${JSON.stringify(bad.slice(0, 6))}`);
  }
  assert.equal(refusePanel({ ...EXAMPLE_PANEL, id: "a".repeat(63) }), undefined);
  assert.ok(refusePanel({ ...EXAMPLE_PANEL, id: "a".repeat(64) }));
  assert.ok(refusePanel({ ...EXAMPLE_PANEL, id: "Upper" }));
  assert.ok(refusePanel({ ...EXAMPLE_PANEL, status: "x" as never }));
  for (const ok of ["example", "draft", "adopted"] as const) assert.equal(refusePanel({ ...EXAMPLE_PANEL, status: ok }), undefined);
});

test("limits: the digest of a panel that is refused is an error, not a number", () => {
  assert.throws(() => panelDigest({ ...EXAMPLE_PANEL, status: "x" as never }), /panel definition refused/);
  assert.equal(panelDigest(EXAMPLE_PANEL).length, 64);
});

// ---------------------------------------------------------------- binning
test("limits: a ladder entry is a whole number of thousandths; a size of 0 is a size, not an error; a call returns the bin's NAME", () => {
  const bins = EXAMPLE_PANEL.loci[0].bins;
  assert.equal(ladderShiftMilli(bins, bins.map((b, i) => b.expectedMilli + (i === 3 ? 0.5 : 0)), 500), null, "a half thousandth");
  assert.equal(callLocus([bins[3].expectedMilli], bins, 500, bins.map((b, i) => b.expectedMilli + (i === 3 ? 0.5 : 0)), 800), null);
  assert.equal(binOf(0, bins, 500, expectedLadder(bins), 800), null, "a size of 0 is off the ladder");
  assert.throws(() => binOf(-1, bins, 500, expectedLadder(bins), 800));
  // the name is the allele code, whatever the size: bins named 7 and 9 that run at 120 and 122 bases
  const odd: Bin[] = [{ name: 7, expectedMilli: 120000 }, { name: 9, expectedMilli: 122000 }];
  assert.equal(callLocus([120000], odd, 500, expectedLadder(odd), 800), "7/7");
  assert.equal(callLocus([122000, 120000], odd, 500, expectedLadder(odd), 800), "7/9");
});

// ---------------------------------------------------------------- record issue, comparison
test("limits: `present` in an issued statement is the number of loci called, not the number of slots", () => {
  const values = EXAMPLE_PANEL.loci.map((l, i) => (i < 3 ? null : `${l.bins[5].name}/${l.bins[5].name}`));
  assert.equal(issue({ values }).statement.present, 13);
  assert.equal(issue().statement.present, 16);
});

test("limits: two records on one panel must have one value per locus, both of them", () => {
  const full = EXAMPLE_PANEL.loci.map((l) => `${l.bins[5].name}/${l.bins[5].name}`);
  assert.throws(() => evaluate("same", full, full.slice(0, 15), EXAMPLE_PANEL));
  assert.throws(() => evaluate("same", full.slice(0, 15), full, EXAMPLE_PANEL));
  assert.throws(() => evaluate("same", full, [...full, full[0]], EXAMPLE_PANEL));
});

test("limits: two statements are comparable only on the same id, version AND digest, and both need a binding", () => {
  const rec = issue();
  const d = panelDigest(EXAMPLE_PANEL);
  const st = (panel: { id: string; version: string; digest: string }, binding = true) => ({ panel, alleleBinding: binding ? rec.statement.alleleBinding : undefined });
  const good = { id: EXAMPLE_PANEL.id, version: EXAMPLE_PANEL.version, digest: d };
  assert.equal(refuseComparison(st(good), st(good), EXAMPLE_PANEL, d), undefined);
  assert.match(refuseComparison(st({ ...good, id: "other" }), st(good), EXAMPLE_PANEL, d) ?? "", /^PANEL_MISMATCH/);
  assert.match(refuseComparison(st(good), st({ ...good, id: "other" }), EXAMPLE_PANEL, d) ?? "", /^PANEL_MISMATCH/);
  assert.match(refuseComparison(st({ ...good, version: "9" }), st(good), EXAMPLE_PANEL, d) ?? "", /^PANEL_MISMATCH/);
  assert.match(refuseComparison(st({ ...good, digest: "0".repeat(64) }), st(good), EXAMPLE_PANEL, d) ?? "", /^PANEL_MISMATCH/);
  assert.match(refuseComparison(st(good, false), st(good), EXAMPLE_PANEL, d) ?? "", /^NO_BINDING/);
  assert.match(refuseComparison(st(good), st(good, false), EXAMPLE_PANEL, d) ?? "", /^NO_BINDING/);
});

// ---------------------------------------------------------------- statement fields
const REQUIRED = ["format", "panel", "lab", "subject", "sample", "method", "tested", "issuedAt", "present", "ladderShiftMilli", "fieldSetRoot", "rid"];

test("limits: every required field of a statement is required, and nothing else is allowed", () => {
  const st = issue().statement as unknown as Record<string, unknown>;
  assert.equal(refuseStatement(st), undefined);
  for (const k of REQUIRED) {
    const without = { ...st };
    delete without[k];
    assert.match(refuseStatement(without) ?? "", /published fields/, `without ${k}`);
  }
  assert.match(refuseStatement({ ...st, extra: 1 }) ?? "", /published fields/);
  assert.match(refuseStatement([]) ?? "", /published fields/);
  assert.match(refuseStatement(null) ?? "", /published fields/);
  assert.throws(() => statementBytes({ ...(st as unknown as Statement), present: 17 }), /statement refused/);
});

test("limits: the hex fields of a statement are 64 lowercase hex characters (the rid 32), and the one-line fields are one line", () => {
  const st = issue().statement;
  const bad64 = ["", "zz", "A".repeat(64), "a".repeat(63), "a".repeat(65), 5];
  for (const v of bad64) {
    assert.ok(refuseStatement({ ...st, subject: v }), `subject ${String(v).slice(0, 8)}`);
    assert.ok(refuseStatement({ ...st, fieldSetRoot: v }), `fieldSetRoot ${String(v).slice(0, 8)}`);
    assert.ok(refuseStatement({ ...st, sample: { commit: v } }), `sample.commit ${String(v).slice(0, 8)}`);
    assert.ok(refuseStatement({ ...st, panel: { ...st.panel, digest: v } }), `panel.digest ${String(v).slice(0, 8)}`);
    assert.ok(refuseStatement({ ...st, rawDataDigest: v }), `rawDataDigest ${String(v).slice(0, 8)}`);
    if (st.alleleBinding) assert.ok(refuseStatement({ ...st, alleleBinding: { ...st.alleleBinding, binding: v } }), `binding ${String(v).slice(0, 8)}`);
    assert.ok(refuseStatement({ ...st, replaces: { result: v, reason: "re-test" } }), `replaces.result ${String(v).slice(0, 8)}`);
  }
  assert.equal(refuseStatement({ ...st, rawDataDigest: "a".repeat(64) }), undefined);
  assert.equal(refuseStatement({ ...st, replaces: { result: "a".repeat(64), reason: "re-test" } }), undefined);
  assert.ok(refuseStatement({ ...st, replaces: { reason: "re-test" } as never }), "replaces without a result");
  assert.ok(refuseStatement({ ...st, replaces: { result: "a".repeat(64), reason: "x" as never } }), "replaces with another reason");
  for (const reason of ["re-test", "correction", "retraction"] as const) assert.equal(refuseStatement({ ...st, replaces: { result: "a".repeat(64), reason } }), undefined);
  for (const v of ["", "a\nb", " x", "x".repeat(201)]) {
    assert.ok(refuseStatement({ ...st, method: { id: v, version: "1" } }), `method.id ${JSON.stringify(v.slice(0, 5))}`);
    assert.ok(refuseStatement({ ...st, method: { id: "m", version: v } }), `method.version ${JSON.stringify(v.slice(0, 5))}`);
  }
  assert.ok(refuseStatement({ ...st, rid: "a".repeat(31) }));
  assert.ok(refuseStatement({ ...st, rid: "a".repeat(33) }));
  assert.equal(refuseStatement({ ...st, rid: "a".repeat(32) }), undefined);
});

test("limits: present is 0 to 16, ladderShiftMilli 0 to 100000, the binding covers 1 to 16 loci with 10-bit alleles", () => {
  const st = issue().statement;
  for (const ok of [0, 1, 16]) assert.equal(refuseStatement({ ...st, present: ok }), undefined, `present ${ok}`);
  for (const bad of [-1, 17, 1.5, "3"]) assert.ok(refuseStatement({ ...st, present: bad }), `present ${bad}`);
  for (const ok of [0, 1, 100000]) assert.equal(refuseStatement({ ...st, ladderShiftMilli: ok }), undefined, `ladder ${ok}`);
  for (const bad of [-1, 100001]) assert.ok(refuseStatement({ ...st, ladderShiftMilli: bad }), `ladder ${bad}`);
  const b = st.alleleBinding as NonNullable<Statement["alleleBinding"]>;
  for (const ok of [1, 12, 16]) assert.equal(refuseStatement({ ...st, alleleBinding: { ...b, loci: ok } }), undefined, `binding loci ${ok}`);
  for (const bad of [0, 17, 1.5, "16"]) assert.ok(refuseStatement({ ...st, alleleBinding: { ...b, loci: bad as never } }), `binding loci ${bad}`);
  assert.ok(refuseStatement({ ...st, alleleBinding: { ...b, alleleBits: 8 as never } }));
  assert.ok(refuseStatement({ ...st, alleleBinding: { ...b, mode: "other" as never } }));
  assert.ok(refuseStatement({ ...st, alleleBinding: { ...b, extra: 1 } as never }));
});

test("limits: qc is a list; anything else is refused without an error", () => {
  const st = issue().statement;
  for (const bad of ["x", 5, { length: 1 }, { length: 1, 0: { name: "a", value: "b" } }, null]) {
    let got: string | undefined;
    assert.doesNotThrow(() => (got = refuseStatement({ ...st, qc: bad })), JSON.stringify(bad));
    assert.ok(got, JSON.stringify(bad));
  }
});

// ---------------------------------------------------------------- key lists
test("limits: compromisedFrom is a UTC instant, a date alone is refused; windows that touch on one day overlap, in either order", () => {
  const c = (over: Partial<KeyEntry>) => clean(alpha.signer, over);
  assert.ok(refuseTrustList(list([c({ status: "compromised", compromisedFrom: "2026-09-01" })])), "a date alone");
  assert.ok(refuseTrustList(list([c({ status: "compromised", compromisedFrom: "2026-09-01T00:00:00+09:00" })])), "an offset");
  assert.equal(refuseTrustList(list([c({ status: "compromised", compromisedFrom: "2026-09-01T00:00:00Z" })])), undefined);
  const early = c({ validFrom: "2026-01-01", validUntil: "2026-06-30" });
  const next = (from: string) => c({ validFrom: from });
  for (const order of [[early, next("2026-06-30")], [next("2026-06-30"), early]]) assert.match(refuseTrustList(list(order)) ?? "", /same day/, "the end day of one is the first day of the other");
  for (const order of [[early, next("2026-07-01")], [next("2026-07-01"), early]]) assert.equal(refuseTrustList(list(order)), undefined, "the next day is fine");
  assert.match(refuseTrustList(list([c({ validFrom: "2026-01-01" }), c({ validFrom: "2030-01-01" })])) ?? "", /same day/, "an open-ended window covers every later day");
});

test("limits: of one key's entries the one that covers the day is used, wherever it is in the list", () => {
  const e1 = clean(alpha.signer, { name: "old", validFrom: "2026-01-01", validUntil: "2026-06-30" });
  const e2 = clean(alpha.signer, { name: "new", validFrom: "2026-07-01" });
  for (const entries of [[e1, e2], [e2, e1]]) {
    assert.equal(keyAt(entries, alpha.signer, "2026-08-01")?.name, "new");
    assert.equal(keyAt(entries, alpha.signer, "2026-03-01")?.name, "old");
    const r = verifyRecord(issue({ issuedAt: "2026-08-01T09:00:00Z", tested: "2026-08-01" }).envelope, ctx(list(entries)));
    assert.equal(r.code, "VALID", "the later window covers the day, however the list is ordered");
    assert.equal(r.listedAs, "new");
  }
  // a day no entry covers: the first entry is returned (and is outside its window, which the verifier reports)
  assert.equal(keyAt([e1, e2], alpha.signer, "2025-01-01")?.name, "old");
  assert.equal(keyAt([e1, e2], zetaSigner(), "2026-08-01"), undefined);
});
const zetaSigner = () => testLab("zeta").signer;

// ---------------------------------------------------------------- the verifier's inputs and the private copy
test("limits: a revocation list is a Set, not any iterable", () => {
  const rec = issue();
  const t = list([clean(alpha.signer)]);
  const r = verifyRecord(rec.envelope, ctx(t, { revoked: new Map([[alpha.signer, [rec.statement.rid] as never]]) }));
  assert.equal(r.code, "MALFORMED");
  assert.match(r.detail ?? "", /a set of rids/);
});

test("limits: a private copy that is not usable is refused as such, and with the panel wrong the nonce tie is not made", () => {
  const rec = issue();
  const t = list([clean(alpha.signer)]);
  // a copy with a salt of the wrong length and a commitment to check: the copy is refused for what it is, the tie is "unopened"
  const badCopy = { ...rec.copy, privateSalt: "ab" };
  const r = verifyRecord(rec.envelope, ctx(t, { expectCommitment: rec.commitment, copy: badCopy, anchoredAt: "2026-10-07T00:00:00Z" }));
  assert.equal(r.code, "MALFORMED");
  assert.match(r.detail ?? "", /^private copy: /);
  assert.match(r.dateEvidence?.anchor.ignoredBecause ?? "", /neither the record's nonce nor a private copy/);
  // the same record against another panel with the nonce: the tie is "unopened", never computed on the wrong panel
  const wrongPanel = verifyRecord(rec.envelope, ctx(t, { panel: { ...EXAMPLE_PANEL, status: "adopted" }, expectCommitment: rec.commitment, recordNonce: rec.copy.recordNonce, anchoredAt: "2026-10-07T00:00:00Z" }));
  assert.equal(wrongPanel.code, "WRONG_PANEL");
  assert.match(wrongPanel.dateEvidence?.anchor.ignoredBecause ?? "", /neither the record's nonce nor a private copy/);
});

test("limits: a private copy whose values are not on the ladder is ROOT_MISMATCH, one whose count is not the signed one is COUNT_MISMATCH", () => {
  const t = list([clean(alpha.signer)]);
  const rec = issue();
  const off = verifyRecord(rec.envelope, ctx(t, { copy: { ...rec.copy, values: rec.copy.values.map((v, i) => (i === 0 ? "99/99" : v)) } }));
  assert.equal(off.code, "ROOT_MISMATCH");
  assert.match(off.detail ?? "", /^private copy: /);
  // a statement that claims 16 loci called, over a copy that has 15 (the root is the copy's own)
  const values = EXAMPLE_PANEL.loci.map((l, i) => (i === 4 ? null : `${l.bins[5].name}/${l.bins[5].name}`));
  const lying = issue({ values, presentOverride: 16 });
  assert.equal(verifyRecord(lying.envelope, ctx(t, { copy: lying.copy })).code, "COUNT_MISMATCH");
  const honest = issue({ values });
  assert.equal(verifyRecord(honest.envelope, ctx(t, { copy: honest.copy })).code, "VALID");
  // and one claiming fewer than the copy holds
  const modest = issue({ presentOverride: 15 });
  assert.equal(verifyRecord(modest.envelope, ctx(t, { copy: modest.copy })).code, "COUNT_MISMATCH");
});

// ---------------------------------------------------------------- envelopes
test("limits: a signature is checked at its exact lengths, and only the scheme ed25519 counts", () => {
  const rec = issue();
  const s = rec.envelope.signatures[0];
  const pub = fromHex(s.signer);
  const sig = fromHex(s.sig);
  assert.equal(ed25519InputsAcceptable(pub, sig), true);
  assert.equal(ed25519InputsAcceptable(pub.subarray(0, 31), sig), false, "a 31-byte key");
  assert.equal(ed25519InputsAcceptable(new Uint8Array([...pub, 0]), sig), false, "a 33-byte key");
  assert.equal(ed25519InputsAcceptable(pub, sig.subarray(0, 63)), false, "a 63-byte signature");
  assert.equal(ed25519InputsAcceptable(pub, new Uint8Array([...sig, 0])), false, "a 65-byte signature");
  const t = list([clean(alpha.signer)]);
  assert.equal(verifyRecord({ ...rec.envelope, signatures: [{ ...s, scheme: "ed448" }] }, ctx(t)).code, "BAD_SIGNATURE", "an unknown scheme is not a signature");
  assert.equal(verifyRecord({ ...rec.envelope, signatures: [{ ...s, signer: s.signer.toUpperCase() }] }, ctx(t)).code, "BAD_SIGNATURE");
  assert.equal(verifyRecord({ ...rec.envelope, signatures: [{ ...s, sig: s.sig.slice(0, 126) }] }, ctx(t)).code, "BAD_SIGNATURE");
  assert.equal(verifyRecord({ ...rec.envelope, signatures: [{ ...s, sig: s.sig.toUpperCase() }] }, ctx(t)).code, "BAD_SIGNATURE");
});

test("limits: an envelope has exactly payloadType, payload and signatures; a signature exactly scheme, signer and sig", () => {
  const rec = issue();
  assert.ok("body" in openEnvelope(rec.envelope));
  const extra = openEnvelope({ ...rec.envelope, keyid: "x" });
  assert.match((extra as { refused: string }).refused, /payloadType, payload and signatures/);
  const extraSig = openEnvelope({ ...rec.envelope, signatures: [{ ...rec.envelope.signatures[0], keyid: "x" }] });
  assert.match((extraSig as { refused: string }).refused, /scheme, signer and sig/);
  assert.match((openEnvelope({ ...rec.envelope, signatures: [{ scheme: "ed25519", signer: "a" }] }) as { refused: string }).refused, /scheme, signer and sig/);
});

test("limits: a payload is refused for what is wrong with it: invalid UTF-8 is not JSON, an unknown field is not a statement, a bad panel is not a panel", () => {
  const seed = alpha.seed;
  const bytes = new Uint8Array([0x7b, 0x22, 0xff, 0x22, 0x3a, 0x31, 0x7d]); // {"\xff":1}
  assert.match((openEnvelope(signBody(bytes, seed)) as { refused: string }).refused, /not JSON/);
  const st = issue().statement;
  const unknown = signBody(utf8(JSON.stringify({ ...st, genotype: "1/1" })), seed);
  assert.match((openEnvelope(unknown) as { refused: string }).refused, /published fields/);
  const panelEnv = signBody(utf8(JSON.stringify({ ...EXAMPLE_PANEL, extra: 1 })), seed, PANEL_PAYLOAD_TYPE);
  assert.match((openPanelEnvelope(panelEnv) as { refused: string }).refused, /published fields/);
});

// ---------------------------------------------------------------- text, dates, packing
test("limits: text and instants: empty is not a line, 24:00 is not an hour", () => {
  assert.equal(isOneLine(""), false);
  assert.equal(isOneLine("a"), true);
  assert.equal(isOneLine("😀".repeat(200)), true, "200 emoji are 200 characters");
  assert.equal(isOneLine("😀".repeat(201)), false);
  assert.equal(isInstant("2026-01-01T23:59:59Z"), true);
  assert.equal(isInstant("2026-01-01T24:00:00Z"), false, "the engine reads it as the next midnight; it is not that text");
  assert.equal(isInstant("2026-01-01T00:00:00.000Z"), false);
});

test("limits: an allele pair packs at 10 bits, smaller first, and 1024 does not fit", () => {
  assert.equal(packAlleles(["1/1023"]).length, 3);
  assert.throws(() => packAlleles(["1/1024"]), /does not fit/);
  assert.throws(() => packAlleles(["5/4"]), /smaller first/);
  assert.doesNotThrow(() => packAlleles(["4/4"]));
});

// ---------------------------------------------------------------- the last edges
test("limits: a ladder entry of -1 is not a size (the first bin may be close enough to 0 for the shift bound alone not to refuse it)", () => {
  const bins: Bin[] = [{ name: 1, expectedMilli: 1000 }, { name: 2, expectedMilli: 5000 }];
  assert.equal(ladderShiftMilli(bins, [-1, 5000], 500), null);
  assert.equal(ladderShiftMilli(bins, [0, 5000], 500), 1000, "0 is a number, only a far one");
});

test("limits: a private copy that is a list is refused as 'not an object', not as a missing key", () => {
  assert.match(refuseCopyShape([]) ?? "", /is an object/);
  assert.match(refuseCopyShape(null) ?? "", /is an object/);
  assert.match(refuseCopyShape({}) ?? "", /has values, privateSalt/);
});

test("limits: the compromise instant of a key is found among its entries wherever the clean ones are", () => {
  const clean1 = clean(alpha.signer, { validFrom: "2026-01-01", validUntil: "2026-06-30" });
  const bad = clean(alpha.signer, { validFrom: "2026-07-01", status: "compromised", compromisedFrom: "2026-08-01T00:00:00Z" });
  for (const entries of [[clean1, bad], [bad, clean1]]) assert.equal(compromisedFromOf(entries, alpha.signer), "2026-08-01T00:00:00Z");
  assert.equal(compromisedFromOf([clean1], alpha.signer), undefined);
});

test("limits: a signature is held only when the signer and the signature are lower case hex, whatever the bytes", () => {
  const rec = issue();
  const s = rec.envelope.signatures[0];
  const body = Buffer.from(rec.envelope.payload, "base64");
  const type = rec.envelope.payloadType;
  assert.equal(signatureHolds(type, body, s), true);
  assert.equal(signatureHolds(type, body, { ...s, signer: s.signer.toUpperCase() }), false);
  assert.equal(signatureHolds(type, body, { ...s, sig: s.sig.toUpperCase() }), false);
});
