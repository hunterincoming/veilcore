// The fourth independent review's findings, each as a test that fails without its fix (checked by
// hand mutation with tools/mutate.ts, see the README). TEST KEYS ONLY.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { test } from "node:test";
import { openPanelEnvelope, signBody, signPanel } from "../src/envelope.ts";
import { EXAMPLE_PANEL, type Bin, type PanelDef, PANEL_PAYLOAD_TYPE, callLocus, expectedLadder, ladderShiftMilli, refusePanel } from "../src/panel.ts";
import { binomPmf, falseNotSameFixedAbsence, falseNotSameWithDropout, falseSame, steeredFalseSame } from "../src/rates.ts";
import { commitmentFromNonce, commitmentOf, issueRecord, refuseValues } from "../src/record.ts";
import { evaluate } from "../src/rules.ts";
import { refuseStatement } from "../src/statement.ts";
import { testLab } from "../src/testkeys.ts";
import { TRUST_FORMAT, type KeyEntry, type TrustList, compromisedFromOf, refuseTrustList } from "../src/trust.ts";
import { fromLabel, hex, utf8 } from "../src/util.ts";
import { type Context, verifyRecord } from "../src/verify.ts";

const alpha = testLab("alpha");
const zeta = testLab("zeta");
const clean = (signer: string, over: Partial<KeyEntry> = {}): KeyEntry => ({ signer, scheme: "ed25519", name: "listed", validFrom: "2026-01-01", ...over });
const compromised = (signer: string, from: string, over: Partial<KeyEntry> = {}): KeyEntry => clean(signer, { status: "compromised", compromisedFrom: from, ...over });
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
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) <= Math.abs(b) * 0.01, `${a} vs ${b}`);
const named = (names: number[], expectedOffset = 0): Bin[] => names.map((n) => ({ name: n, expectedMilli: n * 1000 + expectedOffset }));
const withLocus0 = (over: Partial<PanelDef["loci"][0]>, panel: PanelDef = EXAMPLE_PANEL): PanelDef => ({ ...panel, loci: panel.loci.map((l, i) => (i === 0 ? { ...l, ...over } : l)) });
/** A panel whose loci have a 6-base repeat, so the other bounds are the only thing between a value and its refusal. */
const wide = (over: Partial<PanelDef> = {}): PanelDef => ({ ...EXAMPLE_PANEL, loci: EXAMPLE_PANEL.loci.map((l) => ({ ...l, repeat: 6, minSpacingMilli: 6000, bins: named(Array.from({ length: 6 }, (_, j) => 100 + 6 * j)) })), ...over });

// ---------------------------------------------------------------- 1: allele name and expected size are separate
test("F1: the example panel's expected sizes are not whole bases, and a bin's name is not its size", () => {
  const fractional = EXAMPLE_PANEL.loci.flatMap((l) => l.bins).filter((b) => b.expectedMilli % 1000 !== 0);
  assert.ok(fractional.length > 100, "most of the example's bins are at non-integer expected sizes");
  const l = EXAMPLE_PANEL.loci[2]; // NED
  assert.notEqual(l.bins[0].expectedMilli, l.bins[0].name * 1000);
  assert.equal(refuseValues(EXAMPLE_PANEL, EXAMPLE_PANEL.loci.map((x) => `${x.bins[3].name}/${x.bins[5].name}`)), undefined, "an allele pair is written in names");
});

test("F1: a ladder is measured against the EXPECTED sizes: a shift that is fine there but over the bound from the integer names calls correctly", () => {
  const l = EXAMPLE_PANEL.loci[2]; // NED: expected = name * 1000 + 270
  const M = EXAMPLE_PANEL.maxShiftMilli; // 800
  const ladder = l.bins.map((b) => b.expectedMilli + 700); // 0.7 base from expected, 0.97 base from the integer names
  assert.equal(ladderShiftMilli(l.bins, ladder, 500), 700);
  assert.ok(Math.abs(ladder[0] - l.bins[0].name * 1000) > M, "from the integer names this ladder would be out of bound");
  const peak = l.bins[5].expectedMilli + 700;
  assert.equal(callLocus([peak], l.bins, 500, ladder, M), `${l.bins[5].name}/${l.bins[5].name}`);
  assert.equal(callLocus([peak, l.bins[7].expectedMilli + 700], l.bins, 500, ladder, M), `${l.bins[5].name}/${l.bins[7].name}`);
  // and the bound is still a bound, from the expected sizes
  assert.equal(callLocus([peak + 101], l.bins, 500, l.bins.map((b) => b.expectedMilli + 801), M), null);
  assert.equal(callLocus([l.bins[5].expectedMilli + 801], l.bins, 500, l.bins.map((b) => b.expectedMilli + 801), M), null);
});

test("F1: the honest limit: a platform whose ladder runs 1 or 1.5 bases from the expected sizes is not on the panel, its loci are absent", () => {
  const l = EXAMPLE_PANEL.loci[0];
  const M = EXAMPLE_PANEL.maxShiftMilli;
  for (const off of [1000, 1500, -1000, 2000, 13000]) {
    const ladder = l.bins.map((b) => b.expectedMilli + off);
    assert.equal(callLocus([l.bins[5].expectedMilli + off], l.bins, 500, ladder, M), null, `offset ${off}: absent, never a wrong call`);
  }
  // Only a bound at or above half the spacing would accept them, and the panel refuses that bound:
  assert.ok(refusePanel({ ...EXAMPLE_PANEL, maxShiftMilli: 1000 }));
});

test("F1: a bin's expected size must be a whole number of thousandths from 1000 to 2000000, a name 1 to 1023, both ascending, exactly these two fields", () => {
  const bad = (bins: unknown) => refusePanel(withLocus0({ bins: bins as Bin[] }));
  const ok = named([100, 102, 104]);
  assert.equal(bad(ok), undefined);
  assert.ok(bad([{ name: 0, expectedMilli: 5000 }]), "name 0");
  assert.ok(bad([{ name: 1023, expectedMilli: 1_023_000 }]) === undefined, "name 1023");
  assert.ok(bad([{ name: 1024, expectedMilli: 5000 }]), "name 1024");
  assert.ok(bad([{ name: 5.5, expectedMilli: 5000 }]), "name not whole");
  assert.ok(bad([{ name: 5, expectedMilli: 999 }]), "expected size 999");
  assert.equal(bad([{ name: 5, expectedMilli: 1000 }]), undefined, "expected size 1000");
  assert.equal(bad([{ name: 5, expectedMilli: 2_000_000 }]), undefined, "expected size 2000000");
  assert.ok(bad([{ name: 5, expectedMilli: 2_000_001 }]), "expected size 2000001");
  assert.ok(bad([{ name: 5, expectedMilli: 5000.5 }]), "expected size not whole");
  assert.ok(bad([{ name: 5, expectedMilli: 5000, extra: 1 }]), "a field the format does not have");
  assert.ok(bad([{ name: 5 }]), "no expected size");
  assert.ok(bad([102, 104]), "a bare number is not a bin");
  assert.ok(bad([{ name: 104, expectedMilli: 104000 }, { name: 102, expectedMilli: 102000 }]), "names not ascending");
  assert.ok(bad([{ name: 102, expectedMilli: 102000 }, { name: 102, expectedMilli: 104000 }]), "a name twice");
  assert.ok(bad([{ name: 100, expectedMilli: 104000 }, { name: 102, expectedMilli: 102000 }]), "expected sizes not ascending");
  assert.ok(bad([]), "no bins");
  // a locus without minSpacingMilli, or with a stray one
  assert.ok(refusePanel({ ...EXAMPLE_PANEL, loci: EXAMPLE_PANEL.loci.map(({ minSpacingMilli: _m, ...rest }) => rest as never) }));
});

test("F1/F4: the digest follows the expected sizes and the spacing, not only the names", () => {
  const moved = withLocus0({ bins: EXAMPLE_PANEL.loci[0].bins.map((b, i) => (i === 10 ? { ...b, expectedMilli: b.expectedMilli + 1 } : b)) });
  assert.equal(refusePanel(moved), undefined);
  assert.notEqual(JSON.stringify(moved), JSON.stringify(EXAMPLE_PANEL));
  const finer = withLocus0({ minSpacingMilli: 1999 });
  assert.equal(refusePanel(finer), undefined);
});

// ---------------------------------------------------------------- 1b / review finding 4: microvariants
test("F4: a locus declares one-base microvariants with minSpacingMilli: the cost is a shift bound under half a base", () => {
  // bins 120, 121, 122 ... named for the repeat counts and microvariants a kit reports, one base apart, in a dinucleotide locus
  const micro = (maxShiftMilli: number, window = 500): PanelDef => ({ ...withLocus0({ repeat: 2, minSpacingMilli: 1000, bins: named([120, 121, 122, 124, 126]) }), maxShiftMilli, windowMilli: window });
  assert.equal(refusePanel(micro(499)), undefined, "declared, and the bound is under half the declared spacing");
  assert.match(refusePanel(micro(500)) ?? "", /maxShiftMilli must be under half of the locus's minSpacingMilli/, "the example's 0.8 base is no longer allowed once a locus has one-base bins");
  assert.equal(refusePanel({ ...EXAMPLE_PANEL, maxShiftMilli: 800 }), undefined, "and the panel without microvariants keeps it");
  // Without the declaration the same bins are refused, never silently dropped.
  assert.match(refusePanel({ ...withLocus0({ repeat: 2, minSpacingMilli: 2000, bins: named([120, 121, 122]) }), maxShiftMilli: 499 }) ?? "", /at least minSpacingMilli/);
  // The microvariant is a real bin: a record can carry it, and a peak on it is called into it.
  const p = micro(400);
  assert.equal(refuseValues(p, ["121/122", ...p.loci.slice(1).map(() => null)]), undefined);
  const l = p.loci[0];
  assert.equal(callLocus([121000], l.bins, 500, expectedLadder(l.bins), 400), "121/121");
  assert.equal(callLocus([120000, 121000 + 1], l.bins, 500, expectedLadder(l.bins), 400), "120/121");
  // The consequence, in numbers: a ladder 0.4 base out is fine, 0.5 base out is refused, and a ladder mislabelled by one bin (1 base) is out of bound.
  assert.equal(callLocus([121400], l.bins, 500, l.bins.map((b) => b.expectedMilli + 400), 400), "121/121");
  assert.equal(callLocus([121500], l.bins, 500, l.bins.map((b) => b.expectedMilli + 500), 400), null);
  assert.equal(callLocus([122000], l.bins, 500, l.bins.map((b) => b.expectedMilli + 1000), 400), null, "a ladder one bin out: absent, not a call into the neighbour");
});

test("F4: minSpacingMilli is from two windows to one repeat, and not a free number", () => {
  const w = EXAMPLE_PANEL.windowMilli;
  assert.equal(refusePanel({ ...withLocus0({ minSpacingMilli: 2 * w }), maxShiftMilli: 499 }), undefined, "two windows (1000) is allowed for a dinucleotide, with a bound under 500");
  assert.ok(refusePanel(withLocus0({ minSpacingMilli: 2 * w })), "...but not with the example's bound of 800 (800 is over half of 1000)");
  assert.match(refusePanel(withLocus0({ minSpacingMilli: 2 * w - 1 })) ?? "", /minSpacingMilli is from two windows/);
  assert.match(refusePanel(withLocus0({ minSpacingMilli: 2001 })) ?? "", /to one repeat \(2000\)/);
  assert.ok(refusePanel(withLocus0({ minSpacingMilli: 1500.5 })));
  assert.ok(refusePanel(withLocus0({ minSpacingMilli: "2000" as never })));
});

// ---------------------------------------------------------------- 2: absence
test("F2: a locus absent from BOTH records costs half a difference (the fourth review's both-records attack)", () => {
  const P = EXAMPLE_PANEL;
  const A = P.loci.map((l) => `${l.bins[5].name}/${l.bins[5].name}`);
  const B = [...A];
  for (const i of [0, 1, 2, 3]) B[i] = `${P.loci[i].bins[2].name}/${P.loci[i].bins[2].name}`;
  const hideA = [...A];
  const hideB = [...B];
  for (const i of [0, 1]) {
    hideA[i] = null as never;
    hideB[i] = null as never;
  }
  // the reviewer's numbers: 4 differ, the same 2 hidden in both: present 14, differing 2
  assert.deepEqual(evaluate("same", hideA, hideB, P), { present: 14, differing: 2, oneSided: 0, bothAbsent: 2, answer: "NO" }, "was YES before the fourth review");
  // hiding in one record or in both gives the same answer
  const oneSide = [...B];
  for (const i of [0, 1]) oneSide[i] = null as never;
  assert.equal(evaluate("same", A, oneSide, P).answer, "NO");
  // a locus absent from both is not a difference and not one-sided; it is counted on its own
  const e = evaluate("same", hideA, hideA, P);
  assert.deepEqual([e.present, e.differing, e.oneSided, e.bothAbsent, e.answer], [14, 0, 0, 2, "YES"]);
  // for "different" absence still counts for nothing
  assert.equal(evaluate("different", hideA, hideB, P).answer, "NO", "2 differ among 14");
  assert.equal(evaluate("different", A, B, P).answer, "YES", "4 differ among 16");
});

test("F2: 'same' is 2 * differing + (loci not present in both) <= 2 * maxDiffering, checked over every combination", () => {
  const P = EXAMPLE_PANEL;
  const base = P.loci.map((l) => `${l.bins[5].name}/${l.bins[5].name}`);
  const other = P.loci.map((l) => `${l.bins[2].name}/${l.bins[2].name}`);
  for (let d = 0; d <= 5; d++)
    for (let o = 0; o <= 3; o++)
      for (let both = 0; both <= 3; both++) {
        if (d + o + both > 16) continue;
        const a: (string | null)[] = [...base];
        const b: (string | null)[] = [...base];
        let k = 0;
        for (let i = 0; i < d; i++, k++) b[k] = other[k];
        for (let i = 0; i < o; i++) b[k++] = null;
        for (let i = 0; i < both; i++) {
          a[k] = null;
          b[k++] = null;
        }
        const r = evaluate("same", a, b, P);
        const present = 16 - o - both;
        assert.deepEqual([r.present, r.differing, r.oneSided, r.bothAbsent], [present, d, o, both]);
        assert.equal(r.answer, present < 14 ? "NO_RESULT" : 2 * d + o + both <= 4 ? "YES" : "NO", `d=${d} o=${o} both=${both}`);
      }
});

test("F2: the steering model is checked against the rule itself, for a party who hides in one record and for one who hides in both", () => {
  const P = EXAMPLE_PANEL;
  const A = P.loci.map((l) => `${l.bins[5].name}/${l.bins[5].name}`);
  for (const q of [0.45, 0.6]) {
    for (const where of ["one", "both"] as const) {
      let total = 0;
      for (let d = 0; d <= 16; d++) {
        // two different plants that differ at d loci; the attacker hides as many of those as the panel allows (2)
        const B = [...A];
        for (let i = 0; i < d; i++) B[i] = `${P.loci[i].bins[2].name}/${P.loci[i].bins[2].name}`;
        const a: (string | null)[] = [...A];
        const b: (string | null)[] = [...B];
        for (let i = 0; i < Math.min(d, 2); i++) {
          b[i] = null;
          if (where === "both") a[i] = null;
        }
        if (evaluate("same", a, b, P).answer === "YES") total += binomPmf(16, 1 - q, d);
      }
      near(total, steeredFalseSame(q, 16, 14, 2, 1));
    }
  }
  // the rule before the fourth review, for the party who hides in both records: the same as the first draft's numbers
  near(steeredFalseSame(0.45, 16, 14, 2, 0), 0.01494);
  near(steeredFalseSame(0.6, 16, 14, 2, 0), 0.1666);
  near(steeredFalseSame(0.6, 16, 14, 2, 1), 0.06515);
  // and none of it is free: the gain is half a difference per hidden locus, not a whole one
  assert.ok(steeredFalseSame(0.6, 16, 14, 2, 1) > falseSame(0.6, 16, 2), "hiding still helps: it is not true that absence never helps a YES");
  near(steeredFalseSame(0.6, 16, 14, 2, 2), falseSame(0.6, 16, 2));
});

test("F2: what charging both-absent loci costs an honest same pair, by simulation of the rule", () => {
  // independent dropout: both-absent is d squared, so the number moves in the fifth digit
  near(falseNotSameWithDropout(0.013, 0.005, 16, 14, 2, 1), 0.015105);
  near(falseNotSameWithDropout(0.013, 0.02, 16, 14, 2, 1), 0.05221);
  near(falseNotSameWithDropout(0.0026, 0.005, 16, 14, 2, 1), 0.000964);
  near(falseNotSameWithDropout(0.0026, 0.02, 16, 14, 2, 1), 0.02484);
  // a plant whose same loci fail in every run: the price is real (about ten times at 2 loci)
  near(falseNotSameFixedAbsence(0.013, 16, 2, 14, 2, 0), 0.005066);
  near(falseNotSameFixedAbsence(0.013, 16, 2, 14, 2, 1), 0.04942);
  near(falseNotSameFixedAbsence(0.013, 16, 2, 14, 2, 2), 0.3068);
  near(falseNotSameFixedAbsence(0.0026, 16, 2, 14, 2, 1), 0.002354);
  assert.equal(falseNotSameFixedAbsence(0.013, 16, 3, 14, 2, 1), 1, "three absent is below minPresent: never 'same'");
  assert.equal(falseNotSameFixedAbsence(0.013, 16, 0, 14, 2, 1), falseNotSameFixedAbsence(0.013, 16, 0, 14, 2, 0));
  // the model agrees with the rule: two loci absent from both, a miscall pattern of d differing among the 14 present
  const P = EXAMPLE_PANEL;
  const A = P.loci.map((l) => `${l.bins[5].name}/${l.bins[5].name}`);
  const p = 1 - (1 - 0.013) ** 2;
  let yes = 0;
  for (let d = 0; d <= 14; d++) {
    const a: (string | null)[] = [...A];
    const b: (string | null)[] = [...A];
    for (let i = 0; i < d; i++) b[i + 2] = `${P.loci[i + 2].bins[2].name}/${P.loci[i + 2].bins[2].name}`;
    a[0] = a[1] = b[0] = b[1] = null;
    if (evaluate("same", a, b, P).answer === "YES") yes += binomPmf(14, p, d);
  }
  near(1 - yes, falseNotSameFixedAbsence(0.013, 16, 2, 14, 2, 1));
});

// ---------------------------------------------------------------- 3: the nonce
test("F3: the commitment is made from the statement, the panel and the nonce alone: no genotype, no salts", () => {
  const rec = issue();
  assert.equal(commitmentFromNonce(EXAMPLE_PANEL, rec.statement, rec.copy.recordNonce), rec.commitment, "the same number the whole private copy makes");
  assert.equal(commitmentOf(EXAMPLE_PANEL, rec.copy, rec.statement), rec.commitment);
  // another holder's genotype and salts change nothing about it: only the statement's own root and the nonce count
  const other = issue({ values: EXAMPLE_PANEL.loci.map((l) => `${l.bins[1].name}/${l.bins[1].name}`) });
  assert.notEqual(other.statement.fieldSetRoot, rec.statement.fieldSetRoot);
  assert.equal(commitmentFromNonce(EXAMPLE_PANEL, other.statement, other.copy.recordNonce), other.commitment);
  // a wrong nonce makes another commitment
  assert.notEqual(commitmentFromNonce(EXAMPLE_PANEL, rec.statement, hex(fromLabel("not the nonce"))), rec.commitment);
  assert.notEqual(commitmentFromNonce(EXAMPLE_PANEL, rec.statement, rec.copy.recordNonce.replace(/.$/, rec.copy.recordNonce.endsWith("0") ? "1" : "0")), rec.commitment);
  // and without the nonce the public statement gives nothing: the commitment of a record made with another nonce is another number
  assert.notEqual(issue({ recordNonce: hex(fromLabel("another")) }).commitment, rec.commitment);
});

test("F3: expectCommitment is checked with the nonce alone: no copy, no genotype; a wrong nonce fails", () => {
  const rec = issue();
  const t = list([compromised(alpha.signer, "2026-10-10T00:00:00Z")]);
  // the key is listed as compromised from 10 Oct: only a tied anchor from before it makes the record VALID
  const withNonce = verifyRecord(rec.envelope, ctx(t, { expectCommitment: rec.commitment, recordNonce: rec.copy.recordNonce, anchoredAt: "2026-10-07T00:00:00Z" }));
  assert.equal(withNonce.code, "VALID", withNonce.detail ?? "");
  assert.deepEqual(withNonce.dateEvidence?.anchor, { status: "used", given: "2026-10-07T00:00:00Z" });
  assert.equal(withNonce.dateEvidence?.existedBy, "2026-10-07T00:00:00Z");
  assert.ok(withNonce.notes.some((n) => n.startsWith("tied by the record's nonce alone")), "the weaker claim is said");
  // a wrong nonce: the anchor is not tied, so the compromised key is suspect
  const wrong = verifyRecord(rec.envelope, ctx(t, { expectCommitment: rec.commitment, recordNonce: hex(fromLabel("wrong")), anchoredAt: "2026-10-07T00:00:00Z" }));
  assert.equal(wrong.code, "SUSPECT_KEY");
  assert.match(wrong.dateEvidence?.anchor.ignoredBecause ?? "", /is not expectCommitment/);
  // on an ordinary key a wrong nonce is a RECORD_MISMATCH, and the right one VALID
  const t2 = list([clean(alpha.signer)]);
  assert.equal(verifyRecord(rec.envelope, ctx(t2, { expectCommitment: rec.commitment, recordNonce: hex(fromLabel("wrong")) })).code, "RECORD_MISMATCH");
  const ok = verifyRecord(rec.envelope, ctx(t2, { expectCommitment: rec.commitment, recordNonce: rec.copy.recordNonce }));
  assert.equal(ok.code, "VALID");
  assert.ok(!ok.notes.some((n) => n.startsWith("statement not tied")), "a nonce-tied statement is tied");
  // the nonce of ANOTHER record does not tie this statement
  const victim = issue({ subject: hex(fromLabel("victim")), recordNonce: hex(fromLabel("victim nonce")) });
  assert.equal(verifyRecord(rec.envelope, ctx(t2, { expectCommitment: victim.commitment, recordNonce: victim.copy.recordNonce })).code, "RECORD_MISMATCH");
});

test("F3: the nonce is refused with a copy (which has it) and without expectCommitment (it would be ignored), and must be 64 hex", () => {
  const rec = issue();
  const t = list([clean(alpha.signer)]);
  const both = verifyRecord(rec.envelope, ctx(t, { expectCommitment: rec.commitment, recordNonce: rec.copy.recordNonce, copy: rec.copy }));
  assert.equal(both.code, "MALFORMED");
  assert.match(both.detail ?? "", /the nonce or the private copy, not both/);
  const alone = verifyRecord(rec.envelope, ctx(t, { recordNonce: rec.copy.recordNonce }));
  assert.equal(alone.code, "MALFORMED");
  assert.match(alone.detail ?? "", /without expectCommitment/);
  for (const bad of ["zz", rec.copy.recordNonce.toUpperCase(), rec.copy.recordNonce.slice(2), 5 as never])
    assert.equal(verifyRecord(rec.envelope, ctx(t, { expectCommitment: rec.commitment, recordNonce: bad })).code, "MALFORMED", String(bad));
  // with the copy alone the old path is unchanged
  assert.equal(verifyRecord(rec.envelope, ctx(t, { expectCommitment: rec.commitment, copy: rec.copy })).code, "VALID");
});

test("F3: a nonce for another panel's statement is not a tie (the record must be on the panel)", () => {
  const rec = issue();
  const t = list([clean(alpha.signer)]);
  const r = verifyRecord(rec.envelope, ctx(t, { panel: { ...EXAMPLE_PANEL, status: "adopted" }, expectCommitment: rec.commitment, recordNonce: rec.copy.recordNonce }));
  assert.equal(r.code, "WRONG_PANEL");
});

// ---------------------------------------------------------------- 4: the survivors
test("S1: a compromise is a fact about the key: the EARLIEST compromisedFrom of any entry counts, in either list order", () => {
  const early = compromised(alpha.signer, "2026-03-01T00:00:00Z", { validUntil: "2026-06-30" });
  const late = compromised(alpha.signer, "2026-07-02T00:00:00Z", { validFrom: "2026-07-01" });
  for (const entries of [[early, late], [late, early]]) {
    assert.equal(compromisedFromOf(entries, alpha.signer), "2026-03-01T00:00:00Z");
    assert.equal(refuseTrustList(list(entries)), undefined);
    // a record dated 20 June, anchored 25 June: before the later compromise, after the earlier
    const rec = issue({ issuedAt: "2026-06-20T09:00:00Z", tested: "2026-06-19" });
    const r = verifyRecord(rec.envelope, ctx(list(entries), { expectCommitment: rec.commitment, copy: rec.copy, anchoredAt: "2026-06-25T00:00:00Z" }));
    assert.equal(r.code, "SUSPECT_KEY", "late June is after the earlier compromise (1 March), though before the later one (2 July)");
    assert.equal(r.dateEvidence?.keyCompromisedFrom, "2026-03-01T00:00:00Z");
    const before = verifyRecord(rec.envelope, ctx(list(entries), { expectCommitment: rec.commitment, copy: rec.copy, anchoredAt: "2026-02-20T00:00:00Z" }));
    assert.equal(before.code, "TIME_CONFLICT", "an anchor before issuedAt is a conflict first");
  }
  // a clean entry listed before a compromised one: the compromised one still counts; another signer's entries never do
  const clean1 = clean(alpha.signer, { validUntil: "2026-06-30" });
  assert.equal(compromisedFromOf([clean1, late], alpha.signer), "2026-07-02T00:00:00Z");
  assert.equal(compromisedFromOf([late, clean1], alpha.signer), "2026-07-02T00:00:00Z");
  assert.equal(compromisedFromOf([clean1], alpha.signer), undefined);
  assert.equal(compromisedFromOf([late], zeta.signer), undefined);
  assert.equal(compromisedFromOf([compromised(zeta.signer, "2026-01-01T00:00:00Z"), late], alpha.signer), "2026-07-02T00:00:00Z");
  // three entries, the earliest compromise not first and not last, in several orders
  const x = compromised(alpha.signer, "2026-09-01T00:00:00Z", { validFrom: "2026-06-01" });
  const y = compromised(alpha.signer, "2026-02-01T00:00:00Z", { validFrom: "2026-01-01", validUntil: "2026-03-31" });
  const z = compromised(alpha.signer, "2026-05-01T00:00:00Z", { validFrom: "2026-04-01", validUntil: "2026-05-31" });
  for (const perm of [[x, y, z], [z, x, y], [y, z, x], [x, z, y]]) assert.equal(compromisedFromOf(perm, alpha.signer), "2026-02-01T00:00:00Z");
});

test("S2: a signed panel payload that is not the canonical bytes of its own definition is refused, signature or not", () => {
  const owner = testLab("owner");
  const pretty = signBody(utf8(JSON.stringify(EXAMPLE_PANEL, null, 1)), owner.seed, PANEL_PAYLOAD_TYPE);
  const compact = signBody(utf8(JSON.stringify(EXAMPLE_PANEL)), owner.seed, PANEL_PAYLOAD_TYPE);
  for (const env of [pretty, compact]) {
    const o = openPanelEnvelope(env);
    assert.ok("refused" in o);
    assert.match((o as { refused: string }).refused, /canonical form/);
    const r = verifyRecord(issue().envelope, ctx(list([clean(alpha.signer)]), { panel: undefined, panelEnvelope: env }));
    assert.equal(r.code, "MALFORMED");
    assert.match(r.detail ?? "", /panel envelope: the panel payload is not in canonical form/);
  }
  assert.ok(!("refused" in openPanelEnvelope(signPanel(EXAMPLE_PANEL, owner.seed))), "the canonical one is read");
});

test("S3: dateEvidence.keyCompromisedFrom is the earliest over every listed signer, whatever the signature order", () => {
  const rec = issue();
  const second = signBody(Buffer.from(rec.envelope.payload, "base64"), zeta.seed).signatures[0];
  const first = rec.envelope.signatures[0];
  const t = list([compromised(alpha.signer, "2026-11-01T00:00:00Z"), compromised(zeta.signer, "2026-10-20T00:00:00Z")]);
  for (const sigs of [[first, second], [second, first]]) {
    const r = verifyRecord({ ...rec.envelope, signatures: sigs }, ctx(t));
    assert.equal(r.code, "SUSPECT_KEY");
    assert.equal(r.dateEvidence?.keyCompromisedFrom, "2026-10-20T00:00:00Z");
  }
  // and when only the later-dated key signs, its own date is the one reported
  assert.equal(verifyRecord(rec.envelope, ctx(t)).dateEvidence?.keyCompromisedFrom, "2026-11-01T00:00:00Z");
  // a key that is not compromised reports none
  assert.equal(verifyRecord(rec.envelope, ctx(list([clean(alpha.signer)]))).dateEvidence?.keyCompromisedFrom, undefined);
});

test("S4: labSays is the lab's own name from the signed statement, and is shown with the verifier's own name apart from it", () => {
  const rec = issue();
  const t = list([clean(alpha.signer, { name: "what the list owner calls them" })]);
  const ok = verifyRecord(rec.envelope, ctx(t));
  assert.equal(ok.labSays, "TEST LAB ALPHA (not a real laboratory)");
  assert.equal(ok.listedAs, "what the list owner calls them");
  assert.notEqual(ok.labSays, ok.listedAs);
  // it is present on a failure that read the statement, and absent when nothing was read
  const unknown = verifyRecord(rec.envelope, ctx(list([clean(zeta.signer)])));
  assert.equal(unknown.code, "UNKNOWN_KEY");
  assert.equal(unknown.labSays, "TEST LAB ALPHA (not a real laboratory)");
  assert.equal(verifyRecord({ nonsense: 1 }, ctx(t)).labSays, undefined);
});

test("S5: revocation notes: partial checking and lists of other keys are said", () => {
  const rec = issue();
  const second = signBody(Buffer.from(rec.envelope.payload, "base64"), zeta.seed).signatures[0];
  const two = { ...rec.envelope, signatures: [rec.envelope.signatures[0], second] };
  const t = list([clean(alpha.signer, { name: "Alpha" }), clean(zeta.signer, { name: "Zeta" })]);
  // only alpha's list was fetched
  const partial = verifyRecord(two, ctx(t, { revoked: new Map([[alpha.signer, new Set<string>()]]) }));
  assert.equal(partial.code, "VALID");
  assert.ok(partial.notes.includes("revocation not checked for every key that signed"));
  assert.ok(!partial.notes.includes("revocation not checked"));
  // both lists fetched: no such note
  const full = verifyRecord(two, ctx(t, { revoked: new Map([[alpha.signer, new Set<string>()], [zeta.signer, new Set<string>()]]) }));
  assert.ok(!full.notes.some((n) => n.startsWith("revocation not checked")));
  // alpha's list names the record, zeta's was not fetched: alpha's signature is revoked, zeta's stands, and the note says what was not checked
  const half = verifyRecord(two, ctx(t, { revoked: new Map([[alpha.signer, new Set([rec.statement.rid])]]) }));
  assert.equal(half.code, "VALID");
  assert.equal(half.listedAs, "Zeta");
  assert.ok(half.notes.includes("revocation not checked for every key that signed"));
  assert.deepEqual(half.signers?.map((s) => [s.listedAs, s.status]), [["Alpha", "revoked"], ["Zeta", "counts"]]);
  // lists that belong to other keys only
  const other = verifyRecord(rec.envelope, ctx(list([clean(alpha.signer)]), { revoked: new Map([[zeta.signer, new Set([rec.statement.rid])]]) }));
  assert.equal(other.code, "VALID");
  assert.ok(other.notes.includes("revocation not checked for the key that signed: the lists given belong to other keys"));
  assert.ok(!other.notes.includes("revocation not checked for every key that signed"));
  // nothing fetched
  assert.ok(verifyRecord(rec.envelope, ctx(list([clean(alpha.signer)]))).notes.includes("revocation not checked"));
});

test("S6: qc is 1 to 12 entries of at most 60 characters, names not repeated", () => {
  const st = issue().statement;
  const qc = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `q${i}`, value: "v" }));
  assert.equal(refuseStatement({ ...st, qc: qc(1) }), undefined);
  assert.equal(refuseStatement({ ...st, qc: qc(12) }), undefined, "twelve is the cap");
  assert.match(refuseStatement({ ...st, qc: qc(13) }) ?? "", /1 to 12/);
  assert.match(refuseStatement({ ...st, qc: [] }) ?? "", /1 to 12/, "an empty list is omitted, not written");
  assert.ok(refuseStatement({ ...st, qc: "x" as never }));
  assert.ok(refuseStatement({ ...st, qc: [{ name: "a", value: "1" }, { name: "a", value: "2" }] }), "a name twice");
  assert.equal(refuseStatement({ ...st, qc: [{ name: "n".repeat(60), value: "v".repeat(60) }] }), undefined);
  assert.ok(refuseStatement({ ...st, qc: [{ name: "n".repeat(61), value: "v" }] }));
  assert.ok(refuseStatement({ ...st, qc: [{ name: "n", value: "v".repeat(61) }] }));
});

test("S7: windowMilli is 1 to 1000 and maxShiftMilli is 0 to 1000, whole numbers (checked on a locus with room)", () => {
  assert.equal(refusePanel(wide({ windowMilli: 1, maxShiftMilli: 100 })), undefined);
  assert.equal(refusePanel(wide({ windowMilli: 1000, maxShiftMilli: 100 })), undefined);
  assert.ok(refusePanel(wide({ windowMilli: 0, maxShiftMilli: 100 })));
  assert.match(refusePanel(wide({ windowMilli: 1001, maxShiftMilli: 100 })) ?? "", /windowMilli is 1 to 1000/);
  assert.ok(refusePanel(wide({ windowMilli: -1, maxShiftMilli: 100 })));
  assert.ok(refusePanel(wide({ windowMilli: 500.5, maxShiftMilli: 100 })));
  assert.equal(refusePanel(wide({ windowMilli: 500, maxShiftMilli: 0 })), undefined);
  assert.equal(refusePanel(wide({ windowMilli: 500, maxShiftMilli: 1000 })), undefined);
  assert.match(refusePanel(wide({ windowMilli: 500, maxShiftMilli: 1001 })) ?? "", /maxShiftMilli is 0 to 1000/);
  assert.match(refusePanel(wide({ windowMilli: 500, maxShiftMilli: -1 })) ?? "", /maxShiftMilli is 0 to 1000/);
  assert.ok(refusePanel(wide({ windowMilli: 500, maxShiftMilli: 100.5 })));
  // with a zero bound only an exact ladder is used
  const l = wide({ maxShiftMilli: 0 }).loci[0];
  assert.equal(callLocus([l.bins[2].expectedMilli], l.bins, 500, expectedLadder(l.bins), 0), `${l.bins[2].name}/${l.bins[2].name}`);
  assert.equal(callLocus([l.bins[2].expectedMilli], l.bins, 500, l.bins.map((b) => b.expectedMilli + 1), 0), null);
});

test("S8: different.minDiffering may not exceed different.minPresent, and both are at least 1", () => {
  const diff = (d: PanelDef["different"]): PanelDef => ({ ...EXAMPLE_PANEL, different: d });
  assert.equal(refusePanel(diff({ minDiffering: 14, minPresent: 14 })), undefined);
  assert.match(refusePanel(diff({ minDiffering: 15, minPresent: 14 })) ?? "", /minDiffering at most minPresent/);
  assert.equal(refusePanel(diff({ minDiffering: 4, minPresent: 4 })), undefined);
  assert.ok(refusePanel(diff({ minDiffering: 5, minPresent: 4 })));
  assert.ok(refusePanel(diff({ minDiffering: 0, minPresent: 14 })));
  assert.ok(refusePanel(diff({ minDiffering: 4, minPresent: 0 })));
  assert.ok(refusePanel(diff({ minDiffering: 4, minPresent: 17 })));
  assert.ok(refusePanel(diff({ minDiffering: 17, minPresent: 16 })));
});
