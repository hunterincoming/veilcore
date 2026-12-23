// Tests for the findings of the third independent review. Each one fails if the fix it guards is taken
// out (checked by hand mutation; see the README). The attack scripts the reviewer wrote are ported here
// as tests. TEST KEYS ONLY.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { test } from "node:test";
import { createPublicKey } from "node:crypto";
import { decodePoint, ed25519InputsAcceptable, encodePoint, inPrimeOrderSubgroup, pointAdd, signBody, signPanel } from "../src/envelope.ts";
import { EXAMPLE_PANEL, type PanelDef, callLocus, ladderShiftMilli, panelDigest, refusePanel } from "../src/panel.ts";
import { commitmentOf, issueRecord } from "../src/record.ts";
import { evaluate } from "../src/rules.ts";

import { falseNotSameWithDropout, steeredFalseSame } from "../src/rates.ts";
import { refuseStatement } from "../src/statement.ts";
import { testLab } from "../src/testkeys.ts";
import { MAX_TRUST_ENTRIES, TRUST_FORMAT, refuseTrustList, type KeyEntry, type TrustList } from "../src/trust.ts";
import { fromLabel, hex, isOneLine, utf8 } from "../src/util.ts";
import { ANCHOR_GRACE_DAYS, CLOCK_SKEW_SECONDS, type Context, verifyRecord } from "../src/verify.ts";

const alpha = testLab("alpha");
const zeta = testLab("zeta");
const gamma = testLab("gamma");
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
const tie = (r: { commitment: string; copy: Context["copy"] }) => ({ expectCommitment: r.commitment, copy: r.copy });
const iso = (ms: number) => new Date(ms).toISOString().replace(".000Z", "Z");
const compromised = (signer: string, from: string, over: Partial<KeyEntry> = {}): KeyEntry => clean(signer, { status: "compromised", compromisedFrom: from, ...over });

// ---------------------------------------------------------------- H1: an anchor is used only when it is of this record
test("H1: the reviewer's orphan-anchor attack: a victim record's anchor and expectSubject do not clear a compromised key", () => {
  const t = list([compromised(alpha.signer, "2026-10-10T00:00:00Z")]);
  const victimSubject = hex(fromLabel("victim record, anchored in March"));
  const forged = issue({ subject: victimSubject, issuedAt: "2026-03-20T09:00:00Z", tested: "2026-03-19" });
  const attack = verifyRecord(forged.envelope, ctx(t, { expectSubject: victimSubject, anchoredAt: "2026-04-01T00:00:00Z" }));
  assert.equal(attack.code, "SUSPECT_KEY", "this was VALID before the fix");
  assert.equal(attack.dateEvidence?.anchor.status, "ignored");
  assert.match(attack.dateEvidence?.anchor.ignoredBecause ?? "", /no expectCommitment/);
  assert.equal(attack.dateEvidence?.existedBy, undefined);
  // The victim's commitment with the forger's copy: still not this statement's.
  const victim = issue({ subject: victimSubject, recordNonce: hex(fromLabel("victim nonce")) });
  const other = verifyRecord(forged.envelope, ctx(t, { expectCommitment: victim.commitment, copy: forged.copy, anchoredAt: "2026-04-01T00:00:00Z" }));
  assert.equal(other.code, "SUSPECT_KEY");
  assert.match(other.dateEvidence?.anchor.ignoredBecause ?? "", /is not expectCommitment/);
  // The honest holder, whose copy makes the commitment the anchor is of, is fine.
  const honest = verifyRecord(forged.envelope, ctx(t, { ...tie(forged), anchoredAt: "2026-04-01T00:00:00Z" }));
  assert.equal(honest.code, "VALID");
  assert.deepEqual(honest.dateEvidence?.anchor, { status: "used", given: "2026-04-01T00:00:00Z" });
  assert.equal(honest.dateEvidence?.existedBy, "2026-04-01T00:00:00Z");
});

test("H1: an anchor that is not of this record cannot make a TIME_CONFLICT either", () => {
  const t = list([clean(alpha.signer)]);
  const rec = issue();
  const untied = verifyRecord(rec.envelope, ctx(t, { anchoredAt: "2026-10-05T00:00:00Z" }));
  assert.equal(untied.code, "VALID");
  assert.ok(untied.notes.some((n) => n.startsWith("anchoredAt ignored")));
  assert.equal(verifyRecord(rec.envelope, ctx(t, { anchoredAt: "2026-10-05T00:00:00Z", ...tie(rec) })).code, "TIME_CONFLICT");
  // Given the commitment but not the copy that opens it: not tied.
  const unopened = verifyRecord(rec.envelope, ctx(t, { anchoredAt: "2026-10-05T00:00:00Z", expectCommitment: rec.commitment }));
  assert.equal(unopened.code, "VALID");
  assert.match(unopened.dateEvidence?.anchor.ignoredBecause ?? "", /neither the record.s nonce nor a private copy/);
  assert.ok(unopened.notes.some((n) => n.startsWith("expectCommitment not checked")));
  // A copy for another panel's values cannot be opened either: a copy with bad values is not usable for the tie, and the copy checks then refuse it.
  const badCopy = verifyRecord(rec.envelope, ctx(t, { anchoredAt: "2026-10-07T00:00:00Z", expectCommitment: rec.commitment, copy: { ...rec.copy, values: rec.copy.values.map((v, i) => (i === 0 ? "1/1" : v)) } }));
  assert.equal(badCopy.dateEvidence?.anchor.status, "ignored");
  assert.equal(badCopy.code, "ROOT_MISMATCH");
});

test("H1: a commitment made under another panel than the statement's is not the record's, so its anchor is not used", () => {
  const t = list([compromised(alpha.signer, "2026-10-10T00:00:00Z")]);
  const other: PanelDef = { ...EXAMPLE_PANEL, status: "draft" };
  const rec = issue({ panel: other, issuedAt: "2026-03-20T09:00:00Z", tested: "2026-03-19" });
  // What a verifier holding the example panel would compute for this statement and copy: not the commitment the record was sealed under.
  const wrong = commitmentOf(EXAMPLE_PANEL, rec.copy, rec.statement);
  assert.notEqual(wrong, rec.commitment);
  const r = verifyRecord(rec.envelope, ctx(t, { anchoredAt: "2026-04-01T00:00:00Z", expectCommitment: wrong, copy: rec.copy }));
  assert.equal(r.code, "SUSPECT_KEY", "the anchor was not used (WRONG_PANEL would mean it was)");
  assert.equal(r.dateEvidence?.anchor.status, "ignored");
  // On its own panel the same holder is tied and valid (with the note that the panel is a draft).
  assert.equal(verifyRecord(rec.envelope, ctx(t, { panel: other, anchoredAt: "2026-04-01T00:00:00Z", ...tie(rec) })).code, "VALID");
});

// ---------------------------------------------------------------- H2: the commitment needs the holder's nonce
test("H2: the commitment cannot be made from the statement and the panel, and a wrong nonce gives another record", () => {
  const rec = issue();
  const other = issue({ recordNonce: hex(fromLabel("someone else")) });
  assert.equal(other.statementDigest, rec.statementDigest);
  assert.notEqual(other.commitment, rec.commitment);
  const t = list([clean(alpha.signer)]);
  // A private copy with the right values and salts and a guessed nonce is not the record on the ledger.
  const guessed = verifyRecord(rec.envelope, ctx(t, { expectCommitment: rec.commitment, copy: { ...rec.copy, recordNonce: hex(fromLabel("a guess")) } }));
  assert.equal(guessed.code, "RECORD_MISMATCH");
  // The nonce is part of the copy's shape.
  const { recordNonce: _drop, ...noNonce } = rec.copy;
  void _drop;
  assert.equal(verifyRecord(rec.envelope, ctx(t, { copy: noNonce as never })).code, "MALFORMED");
  assert.equal(verifyRecord(rec.envelope, ctx(t, { copy: { ...rec.copy, recordNonce: "ab" } })).code, "MALFORMED");
});

// ---------------------------------------------------------------- H3: exact keys on the key list
test("H3: a mistyped or unknown field on a key-list entry is refused, never ignored", () => {
  const e = clean(alpha.signer);
  const typo = { ...e, compromised: true, compromisedfrom: "2026-10-01T00:00:00Z" };
  assert.match(refuseTrustList(list([typo as never])) ?? "", /field the format does not have/);
  assert.ok(refuseTrustList(list([{ ...e, validuntil: "2026-01-02" } as never])));
  assert.ok(refuseTrustList(list([{ ...e, status: "compromised", compromisedfrom: "2026-10-01T00:00:00Z" } as never])));
  assert.ok(refuseTrustList(list([{ ...e, extra: 1 } as never])));
  assert.ok(refuseTrustList({ ...list([e]), expires: "2030-01-01" } as never));
  assert.ok(refuseTrustList([] as never));
  assert.ok(refuseTrustList(list([[] as never])));
  // The verifier says so: MALFORMED, not VALID.
  const rec = issue();
  const r = verifyRecord(rec.envelope, ctx(list([typo as never])));
  assert.equal(r.code, "MALFORMED");
  assert.match(r.detail ?? "", /^key list:/);
  // Every real field is still allowed, and a field whose value is undefined is absent (it would not survive JSON).
  assert.equal(refuseTrustList(list([{ ...e, validUntil: "2026-12-31", statusUrl: "https://example.org/revoked", ghost: undefined } as never])), undefined);
  assert.equal(refuseTrustList(list([compromised(alpha.signer, "2026-10-01T00:00:00Z", { validUntil: "2026-12-31" })])), undefined);
});

// ---------------------------------------------------------------- H4: absence never helps a YES
test("H4 (rule since the fourth review: absence is never free, but hiding a differing locus still gains): the reviewer's steering attack: 4 differing loci, 2 of them hidden, is no longer 'same'", () => {
  const A = EXAMPLE_PANEL.loci.map((l) => `${l.bins[5].name}/${l.bins[5].name}`);
  const B = [...A];
  for (const i of [0, 1, 2, 3]) B[i] = `${EXAMPLE_PANEL.loci[i].bins[2].name}/${EXAMPLE_PANEL.loci[i].bins[2].name}`;
  assert.deepEqual(evaluate("same", A, B, EXAMPLE_PANEL), { present: 16, differing: 4, oneSided: 0, bothAbsent: 0, answer: "NO" });
  const hidden: (string | null)[] = [...B];
  hidden[0] = null;
  hidden[1] = null;
  assert.deepEqual(evaluate("same", A, hidden, EXAMPLE_PANEL), { present: 14, differing: 2, oneSided: 2, bothAbsent: 0, answer: "NO" }, "was YES under the first draft");
});

test("H4: a one-sided locus costs half a difference for 'same' and nothing for 'different', checked over every count", () => {
  const P = EXAMPLE_PANEL; // maxDiffering 2, minPresent 14, minDiffering 4
  const mk = (d: number, o: number, both: number) => {
    // a is all present; b has `o` loci one-sided, `d` differing among the loci present in both; `both` of the rest are absent in both
    const a: (string | null)[] = P.loci.map((l) => `${l.bins[5].name}/${l.bins[5].name}`);
    const b: (string | null)[] = [...a];
    let k = 0;
    for (let i = 0; i < d; i++) b[k++] = `${P.loci[i].bins[2].name}/${P.loci[i].bins[2].name}`;
    for (let i = 0; i < o; i++) b[k++] = null;
    for (let i = 0; i < both; i++) {
      a[k] = null;
      b[k++] = null;
    }
    return [a, b] as const;
  };
  for (let d = 0; d <= 6; d++)
    for (let o = 0; o <= 4; o++)
      for (let both = 0; both <= 2; both++) {
        if (d + o + both > 16) continue;
        const [a, b] = mk(d, o, both);
        const present = 16 - o - both;
        const same = evaluate("same", a, b, P);
        const diff = evaluate("different", a, b, P);
        assert.deepEqual([same.present, same.differing, same.oneSided, same.bothAbsent], [present, d, o, both]);
        assert.equal(same.answer, present < 14 ? "NO_RESULT" : 2 * d + o + both <= 4 ? "YES" : "NO", `same d=${d} o=${o} both=${both}`);
        assert.equal(diff.answer, present < 14 ? "NO_RESULT" : d >= 4 ? "YES" : "NO", `different d=${d} o=${o} both=${both}`);
      }
});

test("H4: the numbers: the first draft's 1.5% and 17% for the steered cases, and what the half rule makes of them", () => {
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) <= b * 0.01, `${a} vs ${b}`);
  near(steeredFalseSame(0.45, 16, 14, 2, 0), 0.01494);
  near(steeredFalseSame(0.6, 16, 14, 2, 0), 0.1666);
  near(steeredFalseSame(0.45, 16, 14, 2, 1), 0.003456);
  near(steeredFalseSame(0.6, 16, 14, 2, 1), 0.06515);
  // The whole rule closes the attack: the steered chance is the unsteered one.
  near(steeredFalseSame(0.45, 16, 14, 2, 2), 0.000565);
  // What an honest same pair pays for it.
  near(falseNotSameWithDropout(0.013, 0.005, 16, 14, 2, 0), 0.0077983);
  near(falseNotSameWithDropout(0.013, 0.005, 16, 14, 2, 1), 0.015105);
  near(falseNotSameWithDropout(0.013, 0, 16, 14, 2, 1), falseNotSameWithDropout(0.013, 0, 16, 14, 2, 0));
});

// ---------------------------------------------------------------- M1
test("M1: a pinned panel owner with a bare panel is refused, not ignored", () => {
  const t = list([clean(alpha.signer)]);
  const rec = issue();
  const owner = testLab("owner");
  for (const o of [owner.signer, "zz"]) assert.equal(verifyRecord(rec.envelope, ctx(t, { panelOwner: o })).code, "MALFORMED", o);
  const r = verifyRecord(rec.envelope, ctx(t, { panelOwner: owner.signer }));
  assert.match(r.detail ?? "", /not signed/);
  const pe = signPanel(EXAMPLE_PANEL, owner.seed);
  assert.equal(verifyRecord(rec.envelope, { trust: t, panelEnvelope: pe, panelOwner: owner.signer, asOf: "2026-12-20T00:00:00Z" }).code, "VALID");
});

// ---------------------------------------------------------------- M2 and panel rules
const withLocus0 = (over: Partial<PanelDef["loci"][0]>, panel: PanelDef = EXAMPLE_PANEL): PanelDef => ({ ...panel, loci: panel.loci.map((l, i) => (i === 0 ? { ...l, ...over } : l)) });

const named = (names: number[]) => names.map((n) => ({ name: n, expectedMilli: n * 1000 }));

test("M2: bins must be at least the declared spacing apart; the reviewer's repeat-6, 1-base-bins panel is refused", () => {
  const review = { ...withLocus0({ repeat: 6, minSpacingMilli: 6000, bins: named(Array.from({ length: 11 }, (_, j) => 223 + j)) }), maxShiftMilli: 1000 };
  assert.match(refusePanel(review) ?? "", /minSpacingMilli/);
  // The wrong call the rule exists to prevent: on that panel a ladder mislabelled by one bin and a peak at 226.000 call as 225.
  const bins = review.loci[0].bins;
  const mislabelled = bins.map((b) => b.expectedMilli + 1000);
  assert.equal(callLocus([226000], bins, 500, mislabelled, 1000), "225/225", "what an accepted panel would have allowed");
  // The edge: bins exactly the spacing apart are accepted, one base closer are not.
  const four = (gap: number) => withLocus0({ repeat: 4, minSpacingMilli: 4000, bins: named(Array.from({ length: 11 }, (_, j) => 200 + gap * j)) });
  assert.equal(refusePanel(four(4)), undefined);
  assert.ok(refusePanel(four(3)));
  // On an accepted panel the same mislabel is out of bound, so the locus is absent.
  const ok = four(4).loci[0].bins;
  assert.equal(callLocus([226000], ok, 500, ok.map((b) => b.expectedMilli + 4000), EXAMPLE_PANEL.maxShiftMilli), null);
  assert.equal(callLocus([204000], ok, 500, ok.map((b) => b.expectedMilli + 4000), EXAMPLE_PANEL.maxShiftMilli), null);
  // The example panel (bins 2 apart, spacing 2000) is exactly at the edge and stays accepted.
  assert.equal(refusePanel(EXAMPLE_PANEL), undefined);
});

test("M2: calibration kind reference-dna is refused with a clear reason (v1 calls need a ladder)", () => {
  const p = { ...EXAMPLE_PANEL, calibration: { kind: "reference-dna" as const, id: "EXAMPLE" } };
  assert.match(refusePanel(p) ?? "", /reference-dna is not supported in v1/);
  const t = list([clean(alpha.signer)]);
  const r = verifyRecord(issue().envelope, ctx(t, { panel: p }));
  assert.equal(r.code, "MALFORMED");
  assert.match(r.detail ?? "", /reference-dna/);
  assert.equal(refusePanel({ ...EXAMPLE_PANEL, calibration: { kind: "allelic-ladder", id: "x" } }), undefined);
});

test("status is inside the panel digest: adopting a draft makes another digest, and a record under one is WRONG_PANEL on the other", () => {
  const adopted: PanelDef = { ...EXAMPLE_PANEL, status: "adopted" };
  assert.notEqual(panelDigest(adopted), panelDigest(EXAMPLE_PANEL));
  const t = list([clean(alpha.signer)]);
  const rec = issue({ panel: adopted });
  assert.equal(verifyRecord(rec.envelope, ctx(t, { panel: adopted })).code, "VALID");
  assert.equal(verifyRecord(rec.envelope, ctx(t)).code, "WRONG_PANEL");
  assert.equal(verifyRecord(issue().envelope, ctx(t, { panel: adopted })).code, "WRONG_PANEL");
});

// ---------------------------------------------------------------- M3: structured date evidence, and notes that agree with it
test("M3: dateEvidence says which instants were used and what became of the anchor; the notes agree with it", () => {
  const t = list([clean(alpha.signer)]);
  const rec = issue();
  const none = verifyRecord(rec.envelope, ctx(t));
  assert.deepEqual(none.dateEvidence, { labClaimedIssuedAt: "2026-10-06T09:00:00Z", keyWindowDay: "2026-10-06", anchor: { status: "none" } });
  assert.ok(none.notes.includes("not anchored: the date is the lab's own issuedAt"));
  const used = verifyRecord(rec.envelope, ctx(t, { anchoredAt: "2026-10-07T00:00:00Z", ...tie(rec) }));
  assert.deepEqual(used.dateEvidence?.anchor, { status: "used", given: "2026-10-07T00:00:00Z" });
  assert.equal(used.dateEvidence?.existedBy, "2026-10-07T00:00:00Z");
  assert.ok(used.notes.every((n) => !n.startsWith("not anchored") && !n.startsWith("anchoredAt ignored")));
  // Failures carry it too.
  const bad = verifyRecord(issue({ ladderShiftMilli: 801 }).envelope, ctx(t));
  assert.equal(bad.code, "LADDER_SHIFT");
  assert.equal(bad.dateEvidence?.keyWindowDay, "2026-10-06");
});

test("M3: the reviewer's case: a retired key listed as compromised later, anchored late but before it, is VALID and the report says what that does and does not show", () => {
  const t = list([clean(alpha.signer, { validUntil: "2026-03-31" }), compromised(alpha.signer, "2026-10-01T00:00:00Z", { validFrom: "2026-07-01" })]);
  const rec = issue({ issuedAt: "2026-03-10T09:00:00Z", tested: "2026-03-09" });
  const r = verifyRecord(rec.envelope, ctx(t, { anchoredAt: "2026-09-15T00:00:00Z", ...tie(rec) }));
  assert.equal(r.code, "VALID");
  assert.equal(r.dateEvidence?.anchor.late, true);
  assert.equal(r.dateEvidence?.keyCompromisedFrom, "2026-10-01T00:00:00Z");
  assert.equal(r.dateEvidence?.existedBy, "2026-09-15T00:00:00Z");
  const said = r.notes.join(" | ");
  assert.match(said, /shows only that the record existed by then, not that it was written when the lab says/);
  assert.match(said, /shown to have existed before that/);
  assert.doesNotMatch(said, /does not show when/, "the two notes no longer contradict each other");
  assert.equal(verifyRecord(rec.envelope, ctx(t, { anchoredAt: "2026-10-15T00:00:00Z", ...tie(rec) })).code, "SUSPECT_KEY");
  assert.equal(verifyRecord(rec.envelope, ctx(t)).code, "SUSPECT_KEY");
});

// ---------------------------------------------------------------- M4: revocation belongs to one key
test("M4: one lab's revocation list cannot revoke another lab's record", () => {
  const t = list([clean(alpha.signer, { name: "Alpha" }), clean(zeta.signer, { name: "Zeta" })]);
  const rec = issue();
  const zetaList = new Map([[zeta.signer, new Set([rec.statement.rid])]]);
  const r = verifyRecord(rec.envelope, ctx(t, { revoked: zetaList }));
  assert.equal(r.code, "VALID", "was REVOKED when the set was flat");
  assert.ok(r.notes.some((n) => n.startsWith("revocation not checked for the key that signed")));
  assert.equal(verifyRecord(rec.envelope, ctx(t, { revoked: new Map([[alpha.signer, new Set([rec.statement.rid.toUpperCase()])]]) })).code, "REVOKED");
  assert.equal(verifyRecord(rec.envelope, ctx(t, { revoked: new Map([[alpha.signer, new Set<string>()]]) })).notes.some((n) => n.startsWith("revocation not checked")), false);
  // Inputs that are not a map of key to set are refused.
  for (const bad of [new Set([[alpha.signer, new Set<string>()]]), new Set([rec.statement.rid]), [rec.statement.rid], new Map([["zz", new Set<string>()]]), new Map([[alpha.signer, ["x"]]]), new Map([[alpha.signer, new Set(["not-a-rid"])]])])
    assert.equal(verifyRecord(rec.envelope, ctx(t, { revoked: bad as never })).code, "MALFORMED");
});

test("M4: replaces.result cannot be followed from statements alone, because the commitment needs the holder's nonce", () => {
  const earlier = issue();
  const later = issue({ replaces: { result: earlier.commitment, reason: "correction" }, recordNonce: hex(fromLabel("n2")), rid: hex(fromLabel("rid2")).slice(0, 32) });
  const r = verifyRecord(later.envelope, ctx(list([clean(alpha.signer)])));
  assert.equal(r.code, "VALID");
  assert.deepEqual(r.replaces, { result: earlier.commitment, reason: "correction" });
  assert.ok(r.notes.some((n) => n.includes("not checked against that record")));
});

// ---------------------------------------------------------------- M5: rawDataDigest
test("M5: rawDataDigest is signed, reported, never checked against a file, and must be 64 hex", () => {
  const t = list([clean(alpha.signer)]);
  const digest = hex(fromLabel("EXAMPLE run file"));
  const rec = issue({ rawDataDigest: digest });
  assert.equal(rec.statement.rawDataDigest, digest);
  const r = verifyRecord(rec.envelope, ctx(t));
  assert.equal(r.code, "VALID");
  assert.equal(r.rawDataDigest, digest);
  assert.equal(verifyRecord(issue().envelope, ctx(t)).rawDataDigest, undefined);
  for (const bad of ["ZZ", digest.toUpperCase(), digest.slice(2), 5, null]) assert.ok(refuseStatement({ ...rec.statement, rawDataDigest: bad }), String(bad));
  // It is inside the signature and the commitment: changing it is another statement.
  assert.notEqual(rec.statementDigest, issue().statementDigest);
  assert.notEqual(rec.commitment, issue().commitment);
});

// ---------------------------------------------------------------- M7: the public key and R in the prime-order subgroup
test("M7: a mixed-order public key or R, and a non-canonical R, are refused before the platform is asked", () => {
  const pub = Uint8Array.from(Buffer.from(alpha.signer, "hex"));
  const order8 = decodePoint(Uint8Array.from(Buffer.from("c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac037a", "hex"))) as NonNullable<ReturnType<typeof decodePoint>>;
  assert.ok(order8);
  assert.equal(inPrimeOrderSubgroup(pub), true);
  assert.equal(inPrimeOrderSubgroup(encodePoint(order8)), false, "a point of order 8");
  const mixed = encodePoint(pointAdd(decodePoint(pub) as never, order8));
  assert.notEqual(Buffer.from(mixed).toString("hex"), alpha.signer);
  assert.equal(inPrimeOrderSubgroup(mixed), false, "key plus a small-order point: mixed order");
  // The platform alone takes such a key as a key.
  assert.doesNotThrow(() => createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(mixed)]), format: "der", type: "spki" }));
  const rec = issue();
  const sig = Uint8Array.from(Buffer.from(rec.envelope.signatures[0].sig, "hex"));
  assert.equal(ed25519InputsAcceptable(pub, sig), true);
  assert.equal(ed25519InputsAcceptable(mixed, sig), false, "mixed-order key");
  const mixedR = Uint8Array.from(sig);
  mixedR.set(encodePoint(pointAdd(decodePoint(sig.subarray(0, 32)) as never, order8)), 0);
  assert.equal(ed25519InputsAcceptable(pub, mixedR), false, "mixed-order R");
  // Non-canonical R: y of a real point written as y + p.
  const P = 2n ** 255n - 19n;
  const spell = (y: bigint) => {
    const b = new Uint8Array(32);
    let v = y;
    for (let i = 0; i < 32; i++, v >>= 8n) b[i] = Number(v & 0xffn);
    return b;
  };
  assert.ok(decodePoint(spell(3n)), "y = 3 is on the curve");
  assert.equal(decodePoint(spell(3n + P)), null, "y = 3 + p names the same y and is refused");
  const nonCanonR = Uint8Array.from(sig);
  nonCanonR.set(spell(1n + P), 0);
  assert.equal(ed25519InputsAcceptable(pub, nonCanonR), false);
  // y = 1 is the identity; with the sign bit set (x = 0 cannot be negative) it names no point.
  const signedIdentity = spell(1n);
  signedIdentity[31] |= 0x80;
  assert.equal(decodePoint(signedIdentity), null);
  // A point that is not on the curve at all.
  assert.equal(decodePoint(spell(2n)), null);
  assert.equal(decodePoint(new Uint8Array(31)), null);
  // The identity is not accepted as a key or an R.
  assert.equal(inPrimeOrderSubgroup(spell(1n)), false);
  // Honest signatures from the test labs all pass the new checks.
  for (const id of ["alpha", "beta", "gamma", "delta", "epsilon", "zeta", "owner"] as const) {
    const lab = testLab(id);
    const e = signBody(utf8("x"), lab.seed);
    assert.equal(ed25519InputsAcceptable(Uint8Array.from(Buffer.from(lab.signer, "hex")), Uint8Array.from(Buffer.from(e.signatures[0].sig, "hex"))), true, id);
  }
});

// ---------------------------------------------------------------- M8: all signers, and k labs
test("M8: every listed signer is reported, and minLabs counts distinct labs by the verifier's own names", () => {
  const rec = issue();
  const body = Buffer.from(rec.envelope.payload, "base64");
  const two = { ...rec.envelope, signatures: [rec.envelope.signatures[0], signBody(body, zeta.seed).signatures[0]] };
  const named = list([clean(alpha.signer, { name: "Lab A" }), clean(zeta.signer, { name: "Lab Z" })]);
  const both = verifyRecord(two, ctx(named, { minLabs: 2 }));
  assert.equal(both.code, "VALID");
  assert.deepEqual(both.signers?.map((s) => [s.listedAs, s.status]), [["Lab A", "counts"], ["Lab Z", "counts"]]);
  assert.equal(verifyRecord(rec.envelope, ctx(named, { minLabs: 2 })).code, "TOO_FEW_LABS");
  // Two keys that the verifier's list gives one name are one lab.
  const oneLab = list([clean(alpha.signer, { name: "Same Lab" }), clean(zeta.signer, { name: "Same Lab" })]);
  assert.equal(verifyRecord(two, ctx(oneLab, { minLabs: 2 })).code, "TOO_FEW_LABS");
  assert.equal(verifyRecord(two, ctx(oneLab, { minLabs: 1 })).code, "VALID");
  // One signed twice is still one key.
  const dup = { ...rec.envelope, signatures: [rec.envelope.signatures[0], rec.envelope.signatures[0]] };
  assert.equal(verifyRecord(dup, ctx(named)).signers?.length, 1);
  // A signer that does not count is shown with why.
  const t = list([clean(alpha.signer, { name: "Lab A" }), compromised(zeta.signer, "2026-09-01T00:00:00Z", { name: "Lab Z" })]);
  const r = verifyRecord(two, ctx(t));
  assert.equal(r.code, "VALID");
  assert.deepEqual(r.signers?.map((s) => [s.listedAs, s.status]), [["Lab A", "counts"], ["Lab Z", "suspect-key"]]);
  assert.equal(verifyRecord(two, ctx(t, { minLabs: 2 })).code, "TOO_FEW_LABS");
  const retired = list([clean(alpha.signer, { name: "Lab A" }), clean(zeta.signer, { name: "Lab Z", validUntil: "2026-03-31" })]);
  assert.deepEqual(verifyRecord(two, ctx(retired)).signers?.map((s) => s.status), ["counts", "key-not-valid-at-time"]);
  // One lab's revocation is shown and the other still stands; with both revoked it is REVOKED.
  const rv = (ks: string[]) => new Map(ks.map((k) => [k, new Set([rec.statement.rid])]));
  const half = verifyRecord(two, ctx(named, { revoked: rv([alpha.signer]) }));
  assert.equal(half.code, "VALID");
  assert.deepEqual(half.signers?.map((s) => s.status), ["revoked", "counts"]);
  assert.equal(verifyRecord(two, ctx(named, { revoked: rv([alpha.signer]), minLabs: 2 })).code, "TOO_FEW_LABS");
  assert.equal(verifyRecord(two, ctx(named, { revoked: rv([alpha.signer, zeta.signer]) })).code, "REVOKED");
  for (const bad of [0, 5, 1.5, "2", -1]) assert.equal(verifyRecord(two, ctx(named, { minLabs: bad as never })).code, "MALFORMED", String(bad));
  assert.equal(verifyRecord(rec.envelope, ctx(named)).signers?.[0].status, "counts");
});

// ---------------------------------------------------------------- LOW
test("a retraction is reported as one before count, ladder or binding errors", () => {
  const t = list([clean(alpha.signer)]);
  for (const over of [{ ladderShiftMilli: 801 }, { presentOverride: 16, bindingLoci: 15 }]) {
    const rec = issue({ replaces: { result: hex(fromLabel("earlier")), reason: "retraction" }, ...over });
    assert.equal(verifyRecord(rec.envelope, ctx(t)).code, "RETRACTION", JSON.stringify(over));
  }
  // The same fields on a result that is not a retraction are still errors.
  assert.equal(verifyRecord(issue({ ladderShiftMilli: 801 }).envelope, ctx(t)).code, "LADDER_SHIFT");
  // A retraction by a key that is not on the list is still not established.
  assert.equal(verifyRecord(issue({ replaces: { result: hex(fromLabel("earlier")), reason: "retraction" }, lab: { name: "X", seed: gamma.seed } }).envelope, ctx(t)).code, "UNKNOWN_KEY");
});

// ---------------------------------------------------------------- the survivors of the third review's mutation run
test("skew between the anchor and issuedAt: the same 300 seconds as for a statement dated after the clock; equality is fine", () => {
  const t = list([clean(alpha.signer)]);
  const rec = issue(); // issued 2026-10-06T09:00:00Z
  const issuedMs = Date.parse("2026-10-06T09:00:00Z");
  const at = (secondsBefore: number) => verifyRecord(rec.envelope, ctx(t, { anchoredAt: iso(issuedMs - secondsBefore * 1000), ...tie(rec) })).code;
  assert.equal(at(0), "VALID", "anchor equal to issuedAt");
  assert.equal(at(CLOCK_SKEW_SECONDS), "VALID", "exactly the skew");
  assert.equal(at(CLOCK_SKEW_SECONDS + 1), "TIME_CONFLICT");
  assert.equal(verifyRecord(rec.envelope, ctx(t, { anchoredAt: iso(issuedMs - CLOCK_SKEW_SECONDS * 1000 - 1), ...tie(rec) })).code, "TIME_CONFLICT", "one millisecond past the skew");
  assert.equal(verifyRecord(rec.envelope, ctx(t, { anchoredAt: iso(issuedMs + 1000), ...tie(rec) })).code, "VALID");
});

test("the late-anchor edge to the millisecond", () => {
  const t = list([clean(alpha.signer, { validUntil: "2026-06-30" })]);
  const rec = issue({ issuedAt: "2026-06-20T09:00:00Z", tested: "2026-06-19" });
  const limit = Date.parse("2026-06-30T00:00:00Z") + (1 + ANCHOR_GRACE_DAYS) * 86400000;
  const at = (ms: number) => verifyRecord(rec.envelope, ctx(t, { anchoredAt: new Date(ms).toISOString(), ...tie(rec) }));
  assert.equal(at(limit).dateEvidence?.anchor.late, undefined, "exactly at the limit");
  assert.equal(at(limit + 1).dateEvidence?.anchor.late, true, "one millisecond past it");
  assert.equal(at(limit + 1).code, "VALID");
  assert.equal(at(limit - 1).dateEvidence?.anchor.late, undefined);
});

test("a key entry whose validUntil is its validFrom is a window of one day", () => {
  const one = clean(alpha.signer, { validFrom: "2026-10-06", validUntil: "2026-10-06" });
  assert.equal(refuseTrustList(list([one])), undefined);
  assert.ok(refuseTrustList(list([{ ...one, validUntil: "2026-10-05" }])));
  assert.equal(verifyRecord(issue().envelope, ctx(list([one]))).code, "VALID");
  assert.equal(verifyRecord(issue({ issuedAt: "2026-10-07T00:00:00Z", tested: "2026-10-06" }).envelope, ctx(list([one]))).code, "KEY_NOT_VALID_AT_TIME");
});

test("a key list holds at most 1000 entries", () => {
  const many = (n: number) => list(Array.from({ length: n }, (_, i) => clean(hex(fromLabel(`key ${i}`)))));
  assert.equal(MAX_TRUST_ENTRIES, 1000);
  assert.equal(refuseTrustList(many(1000)), undefined);
  assert.ok(refuseTrustList(many(1001)));
});

test("bin windows: bins exactly two windows apart are accepted, one thousandth closer are not", () => {
  // window 500 -> bins 1 base apart touch (half-open windows do not overlap); the locus declares a spacing of one base
  const one = (window: number): PanelDef => withLocus0({ repeat: 1, minSpacingMilli: 2 * window, bins: named(Array.from({ length: 11 }, (_, j) => 200 + j)) }, { ...EXAMPLE_PANEL, windowMilli: window, maxShiftMilli: 100 });
  assert.equal(refusePanel(one(500)), undefined, "spacing 1000 = 2 * 500");
  assert.ok(refusePanel(one(501)), "spacing 1000 < 2 * 501");
  // A locus cannot declare a spacing under two windows: the windows would overlap.
  assert.match(refusePanel({ ...withLocus0({ repeat: 2, minSpacingMilli: 999 }) }) ?? "", /minSpacingMilli is from two windows/);
});

test("ladder peaks exactly two windows apart are usable, one thousandth closer are not", () => {
  const bins = named([10, 11, 12]);
  assert.equal(ladderShiftMilli(bins, [10000, 11000, 12000], 500), 0);
  assert.equal(ladderShiftMilli(bins, [10000, 10999, 12000], 500), null);
  assert.equal(ladderShiftMilli(bins, [10000, 11000, 11999], 500), null);
  assert.equal(callLocus([10000], bins, 500, [10000, 11000, 12000], 100), "10/10");
});

test("same.maxDiffering must be below same.minPresent", () => {
  const wide = (same: PanelDef["same"]): PanelDef => ({ ...EXAMPLE_PANEL, same, different: { minDiffering: 15, minPresent: 15 } });
  assert.equal(refusePanel(wide({ maxDiffering: 13, minPresent: 14 })), undefined);
  assert.ok(refusePanel(wide({ maxDiffering: 14, minPresent: 14 })));
  assert.ok(refusePanel(wide({ maxDiffering: 15, minPresent: 14 })));
});

test("text must be NFC: a decomposed accent is refused, the composed one is not", () => {
  assert.equal(isOneLine("caf\u00e9"), true);
  assert.equal(isOneLine("cafe\u0301"), false);
  const st = issue().statement;
  assert.equal(refuseStatement({ ...st, lab: { name: "caf\u00e9" } }), undefined);
  assert.ok(refuseStatement({ ...st, lab: { name: "cafe\u0301" } }));
  assert.ok(refuseStatement({ ...st, lab: { name: "a\u2028b" } }), "U+2028 is refused (stricter than the SDK)");
  assert.ok(refuseStatement({ ...st, lab: { name: "a\ud800b" } }), "a lone surrogate is refused");
});

test("a statement whose test date is after its issue day is refused; the same day is fine", () => {
  const st = issue().statement;
  assert.equal(refuseStatement({ ...st, tested: "2026-10-06" }), undefined);
  assert.ok(refuseStatement({ ...st, tested: "2026-10-07" }));
});
