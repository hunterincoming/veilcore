// Builds vectors/marker-panel-v1.json. Everything is derived from public labels, so the file
// is the same byte for byte on every run (Ed25519 signatures are deterministic). Expected results
// are written out here by hand, then checked against the reference code: the file is a
// statement of what the draft says, not a copy of what the code does.
//
// TEST KEYS ONLY. Run: npm run vectors (inside research/marker-panel).
// SPDX-License-Identifier: Apache-2.0

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { bindingOf, packAlleles } from "./binding.ts";
import { signBody } from "./envelope.ts";
import { EXAMPLE_PANEL, type PanelDef, callLocus, panelDigest, schemaOf } from "./panel.ts";
import { type Issued, type IssueArgs, issueRecord, rootOf } from "./record.ts";
import { evaluate, refuseComparison, type Question } from "./rules.ts";
import { falseDifferent, falseNotSame, falseSame, enoughPresent, missedDifferent } from "./rates.ts";
import { sampleCommit, statementBytes } from "./statement.ts";
import { TEST_LAB_NAMES, type TestLabId, testLab } from "./testkeys.ts";
import { TRUST_FORMAT, type TrustList } from "./trust.ts";
import { verifyRecord, type Context } from "./verify.ts";
import { fromLabel, hex, utf8 } from "./util.ts";

const panel = EXAMPLE_PANEL;
const digest = panelDigest(panel);
const OFFSETS: [number, number][] = [[0, 0], [-2, 2], [0, 0], [-4, 0], [-2, 4], [0, 0], [-2, 2], [0, 0], [0, 4], [0, 0], [0, 0], [-2, 2], [0, 2], [0, 0], [-2, 2], [2, 6]];
const centre = (i: number): number => panel.loci[i].bins[5];
const pair = (i: number, o: [number, number]): string => `${centre(i) + o[0]}/${centre(i) + o[1]}`;
const REF: (string | null)[] = OFFSETS.map((o, i) => pair(i, o));
const withChange = (v: (string | null)[], ch: Record<number, string | null>): (string | null)[] => v.map((x, i) => (i in ch ? ch[i] : x));

const trust: TrustList = {
  format: TRUST_FORMAT,
  owner: "EXAMPLE verifier (a made-up key list for the vectors)",
  entries: [
    { signer: testLab("alpha").signer, scheme: "ed25519", name: "Lab Alpha, as this list's owner names it", validFrom: "2026-01-01" },
    { signer: testLab("beta").signer, scheme: "ed25519", name: "Lab Beta, as this list's owner names it", validFrom: "2026-01-01", validUntil: "2026-06-30" },
    { signer: testLab("gamma").signer, scheme: "ed25519", name: "Lab Gamma, as this list's owner names it", validFrom: "2026-01-01", status: "compromised", compromisedFrom: "2026-09-01T00:00:00Z" },
  ],
};

const salts = (tag: string) => ({
  privateSalt: hex(fromLabel(`${tag}:private`)),
  bindingSalt: hex(fromLabel(`${tag}:binding`)).slice(0, 30),
  sampleSalt: hex(fromLabel(`${tag}:sample`)),
});
const ridOf = (tag: string): string => hex(fromLabel(`${tag}:rid`)).slice(0, 32);
const subjectOf = (tag: string): string => hex(fromLabel(`${tag}:subject`));

const make = (tag: string, lab: TestLabId, values: (string | null)[], extra: Partial<IssueArgs> = {}): Issued =>
  issueRecord({
    panel,
    values,
    lab: { name: TEST_LAB_NAMES[lab], seed: testLab(lab).seed },
    subject: subjectOf(tag),
    sampleId: `EXAMPLE-SAMPLE-${tag}`,
    accession: `EXAMPLE-ACC-${tag}`,
    method: { id: "EXAMPLE capillary fragment analysis", version: "0.1" },
    tested: "2026-10-05",
    issuedAt: "2026-10-06T09:00:00Z",
    rid: ridOf(tag),
    qc: [
      { name: "callRate", value: `${values.filter((v) => v !== null).length}/16` },
      { name: "sizeStandard", value: "EXAMPLE 500" },
    ],
    ...salts(tag),
    ...extra,
  });

type Expect = { code: string; ok: boolean; signatureValid: boolean };
type VerifyCase = { name: string; why: string; envelope: unknown; context: { asOf: string; anchoredAt?: string; revoked: string[] | null; expectPanel?: { id: string; version: string; digest: string }; copy?: unknown }; expect: Expect };
const cases: VerifyCase[] = [];
const ctxOf = (c: VerifyCase["context"]): Context => ({ trust, panel, asOf: c.asOf, anchoredAt: c.anchoredAt, revoked: c.revoked === null ? undefined : new Set(c.revoked), expectPanel: c.expectPanel, copy: c.copy as Context["copy"] });
const add = (name: string, why: string, envelope: unknown, context: VerifyCase["context"], expect: Expect) => {
  const got = verifyRecord(envelope, ctxOf(context));
  if (got.code !== expect.code || got.ok !== expect.ok || got.signatureValid !== expect.signatureValid) throw new Error(`vector ${name}: expected ${JSON.stringify(expect)}, the reference gave ${got.code} ${got.ok} ${got.signatureValid} (${got.detail ?? ""})`);
  cases.push({ name, why, envelope, context, expect });
};
const NOW = "2026-12-01T00:00:00Z";
const OK: Expect = { code: "VALID", ok: true, signatureValid: true };

// --- records ---
const A = make("A", "alpha", REF);
add("valid-with-private-copy", "A lab on the list, the panel is right, nothing expired or revoked, and the holder's private copy makes the signed root and binding.", A.envelope, { asOf: NOW, anchoredAt: "2026-10-07T00:00:00Z", revoked: [], copy: A.copy }, OK);
add("valid-without-revocation-check", "Same record, revocation list not fetched. Valid, with a note: unreachability is neither validity nor invalidity.", A.envelope, { asOf: NOW, revoked: null }, OK);

// tampered
const tamperedStatement = JSON.parse(Buffer.from(A.envelope.payload, "base64").toString("utf8"));
tamperedStatement.tested = "2026-10-04";
add("tampered-statement", "One date in the signed statement changed after signing.", { ...A.envelope, payload: Buffer.from(utf8(JSON.stringify(Object.fromEntries(Object.entries(tamperedStatement).sort(([x], [y]) => (x < y ? -1 : 1)))))).toString("base64") }, { asOf: NOW, revoked: [] }, { code: "BAD_SIGNATURE", ok: false, signatureValid: false });
add("tampered-signature", "One hex digit of the signature changed.", { ...A.envelope, signatures: [{ ...A.envelope.signatures[0], sig: (A.envelope.signatures[0].sig[0] === "0" ? "1" : "0") + A.envelope.signatures[0].sig.slice(1) }] }, { asOf: NOW, revoked: [] }, { code: "BAD_SIGNATURE", ok: false, signatureValid: false });
add("wrong-payload-type", "The envelope names another payload type: refused before anything is checked.", { ...A.envelope, payloadType: "application/json" }, { asOf: NOW, revoked: [] }, { code: "MALFORMED", ok: false, signatureValid: false });
const spaced = signBody(utf8(JSON.stringify(A.statement, null, 1)), testLab("alpha").seed);
add("non-canonical-payload", "The lab signed the statement with extra white space. The signature holds, and the record is still refused: a statement is in canonical form or it is refused.", spaced, { asOf: NOW, revoked: [] }, { code: "MALFORMED", ok: false, signatureValid: false });
const extraField = signBody(utf8(JSON.stringify({ ...JSON.parse(Buffer.from(A.envelope.payload, "base64").toString()), genotype: "233/233" }).replace(/\s/g, "")), testLab("alpha").seed);
add("unknown-field", "A signed statement with a field the format does not have (here an allele). Refused, never ignored.", extraField, { asOf: NOW, revoked: [] }, { code: "MALFORMED", ok: false, signatureValid: false });
add("two-signatures-one-bad", "Two signatures, the first broken, the second by a listed lab. Valid: one good signature from a listed key is enough.", { ...A.envelope, signatures: [{ ...A.envelope.signatures[0], sig: "00".repeat(64) }, A.envelope.signatures[0]] }, { asOf: NOW, revoked: [] }, OK);

// keys
const D = make("D", "delta", REF);
add("unknown-key", "Signed correctly by a key that is on no list this verifier holds. The lab's identity is not established.", D.envelope, { asOf: NOW, revoked: [] }, { code: "UNKNOWN_KEY", ok: false, signatureValid: true });
const B = make("B", "beta", REF);
add("key-not-valid-then", "Signed by a listed key whose listed validity ended 2026-06-30, issued 2026-10-06.", B.envelope, { asOf: NOW, revoked: [] }, { code: "KEY_NOT_VALID_AT_TIME", ok: false, signatureValid: true });
const G1 = make("G1", "gamma", REF, { issuedAt: "2026-08-15T09:00:00Z", tested: "2026-08-14" });
add("compromised-key-dated-before", "The key is listed as compromised from 2026-09-01. This record was dated on 2026-08-16, before. Valid, with a note.", G1.envelope, { asOf: NOW, anchoredAt: "2026-08-16T00:00:00Z", revoked: [] }, OK);
add("compromised-key-anchored-after", "The same record, but the only date the verifier can show is 2026-09-20: after the compromise. A later forger could have written any issuedAt, so it is suspect.", G1.envelope, { asOf: NOW, anchoredAt: "2026-09-20T00:00:00Z", revoked: [] }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("compromised-key-unanchored-before", "Unanchored: the time is the lab's own issuedAt (2026-08-15), before the compromise. Valid, with the note that the time is the lab's word.", G1.envelope, { asOf: NOW, revoked: [] }, OK);
const G2 = make("G2", "gamma", REF, { issuedAt: "2026-09-10T09:00:00Z", tested: "2026-09-09" });
add("compromised-key-issued-after", "Unanchored, and the lab's own issuedAt is after the compromise.", G2.envelope, { asOf: NOW, revoked: [] }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });

// panel
add("expected-other-panel-version", "The verifier needs panel example-ssr16 version 0.2; the record is on 0.1.", A.envelope, { asOf: NOW, revoked: [], expectPanel: { id: panel.id, version: "0.2", digest } }, { code: "WRONG_PANEL", ok: false, signatureValid: true });
const altPanel: PanelDef = { ...panel, same: { maxDiffering: 3, minPresent: 14 } };
const P = issueRecord({ panel: altPanel, values: REF, lab: { name: TEST_LAB_NAMES.alpha, seed: testLab("alpha").seed }, subject: subjectOf("P"), sampleId: "EXAMPLE-SAMPLE-P", accession: "EXAMPLE-ACC-P", method: { id: "EXAMPLE capillary fragment analysis", version: "0.1" }, tested: "2026-10-05", issuedAt: "2026-10-06T09:00:00Z", rid: ridOf("P"), ...salts("P") });
add("panel-definition-changed-same-version", "The lab signed a record on a panel definition that has the same id and version but a different rule (so a different digest). The verifier's definition does not match.", P.envelope, { asOf: NOW, revoked: [] }, { code: "WRONG_PANEL", ok: false, signatureValid: true });

// expiry and revocation
const E = make("E", "alpha", REF, { validUntil: "2026-11-01T00:00:00Z" });
add("expired", "The lab's statement ended 2026-11-01; the verifier's clock says 2026-12-01.", E.envelope, { asOf: NOW, revoked: [] }, { code: "EXPIRED", ok: false, signatureValid: true });
add("not-yet-expired", "The same statement, checked on 2026-10-20.", E.envelope, { asOf: "2026-10-20T00:00:00Z", revoked: [] }, OK);
const R = make("R", "alpha", REF);
add("revoked", "The lab's published list holds this record's rid.", R.envelope, { asOf: NOW, revoked: [R.statement.rid, ridOf("other")] }, { code: "REVOKED", ok: false, signatureValid: true });
add("revocation-list-without-it", "A fetched revocation list that does not hold this rid: valid, no revocation note.", R.envelope, { asOf: NOW, revoked: [ridOf("other")] }, OK);

// private copy
add("private-copy-one-allele-changed", "The holder's copy has one allele pair changed to another bin of the ladder: it does not make the signed root.", A.envelope, { asOf: NOW, revoked: [], copy: { ...A.copy, values: withChange(A.copy.values, { 3: pair(3, [0, 2]) }) } }, { code: "ROOT_MISMATCH", ok: false, signatureValid: true });
add("private-copy-wrong-binding-salt", "The right alleles and field salt, a wrong binding salt: the root holds, the allele binding does not.", A.envelope, { asOf: NOW, revoked: [], copy: { ...A.copy, bindingSalt: "00".repeat(15) } }, { code: "BINDING_MISMATCH", ok: false, signatureValid: true });
const L = make("L", "alpha", REF, { presentOverride: 15 });
add("lab-signed-wrong-count", "The lab signed present = 15 for a record with 16 loci called. Only a holder who shows the copy can reveal it.", L.envelope, { asOf: NOW, revoked: [], copy: L.copy }, { code: "COUNT_MISMATCH", ok: false, signatureValid: true });
const BM = make("BM", "alpha", REF, { bindingValues: withChange(REF, { 0: pair(0, [2, 2]) }) });
add("lab-binding-not-of-its-own-alleles", "The lab computed the allele binding from other alleles than the ones in the field set: the two commitments disagree.", BM.envelope, { asOf: NOW, revoked: [], copy: BM.copy }, { code: "BINDING_MISMATCH", ok: false, signatureValid: true });

// --- derived values (so a second implementation can check each step) ---
const derived = [
  ["A", A],
  ["B-same-genotype-other-run", make("A2", "alpha", REF)],
  ["C-four-loci-differ", make("C", "alpha", withChange(REF, { 1: pair(1, [-2, 4]), 4: pair(4, [0, 4]), 9: pair(9, [-2, 0]), 13: pair(13, [2, 2]) }))],
].map(([name, r]) => {
  const i = r as Issued;
  const { root, schemaId } = rootOf(panel, i.copy.values, i.copy.privateSalt);
  return {
    name,
    values: i.copy.values,
    privateSalt: i.copy.privateSalt,
    bindingSalt: i.copy.bindingSalt,
    sampleSalt: i.copy.sampleSalt,
    sampleId: `EXAMPLE-SAMPLE-${name === "A" ? "A" : name === "B-same-genotype-other-run" ? "A2" : "C"}`,
    labNumber: `EXAMPLE-ACC-${name === "A" ? "A" : name === "B-same-genotype-other-run" ? "A2" : "C"}`,
    packedAllelesHex: hex(packAlleles(i.copy.values)),
    alleleBinding: hex(bindingOf(packAlleles(i.copy.values), Uint8Array.from(Buffer.from(i.copy.bindingSalt, "hex")))),
    sampleCommit: i.statement.sample.commit,
    schemaId,
    fieldSetRoot: root,
    statementDigest: i.statementDigest,
    commitment: i.commitment,
  };
});
{
  const a = derived[0];
  if (a.sampleCommit !== sampleCommit(Uint8Array.from(Buffer.from(a.sampleSalt, "hex")), a.sampleId, a.labNumber)) throw new Error("sample commit");
  if (a.statementDigest !== hex(new Uint8Array(await import("node:crypto").then((m) => m.createHash("sha256").update(statementBytes(A.statement)).digest())))) throw new Error("digest");
}

// --- binning (the lab's side) ---
const loc0 = panel.loci[0]; // bins 223, 225 ... 243
type BinCase = { name: string; why: string; locus: string; peaksMilli: number[]; expect: string | null };
const binCases: BinCase[] = [
  ["on-the-bin", "A single peak at 233.000: homozygote.", [233000], "233/233"],
  ["lower-window-edge-in", "232.500 is the first size in the 233 window (the window is half-open: [232.500, 233.500)).", [232500], "233/233"],
  ["upper-window-edge-out", "233.500 is not in the 233 window, and no other bin's window holds it: off the ladder.", [233500], null],
  ["just-below-window", "232.499: off the ladder.", [232499], null],
  ["two-peaks", "Two peaks in two bins: a heterozygote, written smaller first.", [235000, 231000], "231/235"],
  ["two-peaks-one-bin", "Two peaks inside one bin's window: one allele, so a homozygote.", [233000, 233400], "233/233"],
  ["one-peak-off-ladder", "One peak on a bin, one off the ladder: the whole locus is absent, never half-called.", [233000, 234000], null],
  ["uncalibrated-run-shifted-one-base", "A run whose sizing is one base high: every peak lands off the ladder, so the locus is absent. Off-by-one never becomes a wrong call.", [234000], null],
  ["no-peak", "Nothing above threshold: absent.", [], null],
  ["three-peaks", "More than two peaks (mixture, extra copy, contamination): absent.", [231000, 233000, 235000], null],
  ["beyond-the-ladder", "Far larger than any bin.", [1100000], null],
].map(([name, why, peaks, expect]) => {
  const got = callLocus(peaks as number[], loc0.bins, panel.windowMilli);
  if (got !== expect) throw new Error(`binning vector ${name}: expected ${expect}, reference gave ${got}`);
  return { name, why, locus: loc0.name, peaksMilli: peaks, expect } as BinCase;
});

// --- comparison (the rule) ---
type CmpCase = { name: string; why: string; question: Question; a: (string | null)[]; b: (string | null)[]; expect: { present: number; differing: number; answer: string } };
const cmp: CmpCase[] = [];
const addCmp = (name: string, why: string, question: Question, a: (string | null)[], b: (string | null)[], expect: CmpCase["expect"]) => {
  const got = evaluate(question, a, b, panel);
  if (got.present !== expect.present || got.differing !== expect.differing || got.answer !== expect.answer) throw new Error(`compare vector ${name}: expected ${JSON.stringify(expect)}, reference gave ${JSON.stringify(got)}`);
  cmp.push({ name, why, question, a, b, expect });
};
const abs = (v: (string | null)[], idx: number[]) => withChange(v, Object.fromEntries(idx.map((i) => [i, null])));
const d = (n: number): (string | null)[] => withChange(REF, Object.fromEntries(Array.from({ length: n }, (_, k) => [k, pair(k, [OFFSETS[k][0], OFFSETS[k][1] + (OFFSETS[k][1] >= 4 ? -2 : 2)])])));
addCmp("identical-same", "Every locus equal.", "same", REF, REF, { present: 16, differing: 0, answer: "YES" });
addCmp("one-differs-still-same", "One locus differs: within the panel's allowance of 2.", "same", REF, d(1), { present: 16, differing: 1, answer: "YES" });
addCmp("two-differ-same-boundary", "Exactly the allowance: still same.", "same", REF, d(2), { present: 16, differing: 2, answer: "YES" });
addCmp("three-differ-not-same", "One over the allowance: the answer is NO, which means 'not shown to be the same', not 'different'.", "same", REF, d(3), { present: 16, differing: 3, answer: "NO" });
addCmp("three-differ-not-different-either", "The same three differing loci asked the other way round: also NO. Between the two rules the engine answers neither; the answer is never the opposite of the other question.", "different", REF, d(3), { present: 16, differing: 3, answer: "NO" });
addCmp("four-differ-different-boundary", "Exactly the threshold for different.", "different", REF, d(4), { present: 16, differing: 4, answer: "YES" });
addCmp("all-differ", "Every locus differs.", "different", REF, d(16), { present: 16, differing: 16, answer: "YES" });
addCmp("two-absent-still-enough", "Two loci not called on one side: 14 present, the minimum.", "same", abs(REF, [0, 1]), REF, { present: 14, differing: 0, answer: "YES" });
addCmp("absent-on-each-side-counts-once", "Different loci absent on each side: each locus counts only if both sides have it.", "same", abs(REF, [0]), abs(REF, [5]), { present: 14, differing: 0, answer: "YES" });
addCmp("three-absent-no-result", "Three loci missing somewhere: 13 present, below the minimum of 14. No result, not a difference.", "same", abs(REF, [0, 1, 2]), REF, { present: 13, differing: 0, answer: "NO_RESULT" });
addCmp("no-result-also-for-different", "Too few loci present is no result whatever the differences.", "different", abs(REF, [0, 1, 2]), d(8), { present: 13, differing: 5, answer: "NO_RESULT" });
addCmp("absent-never-a-difference", "A locus absent on one side adds no difference even when the other side has a value.", "same", abs(REF, [3]), REF, { present: 15, differing: 0, answer: "YES" });
addCmp("one-bin-off-is-a-difference", "184/188-type call one bin off (2 bases here): a difference. v1 has no slack inside the comparison.", "same", withChange(REF, { 0: pair(0, [0, 0]) }), withChange(REF, { 0: pair(0, [0, 2]) }), { present: 16, differing: 1, answer: "YES" });
addCmp("heterozygote-against-homozygote", "One shared allele out of two is still a difference at that locus: no half counts.", "different", withChange(REF, { 0: pair(0, [0, 2]) }), withChange(REF, { 0: pair(0, [0, 0]) }), { present: 16, differing: 1, answer: "NO" });

const bad = { notSmallerFirst: "237/233", notOnLadder: "233/234", zero: "0/233", tooBig: "1024/1024", leadingZero: "0233/233", whitespace: " 233/233", noSlash: "233", text: "AB/CD" };
const refuseValues = Object.entries(bad).map(([name, v]) => ({ name, locus: loc0.name, value: v, expect: "refused" }));

const other = { ...panel, version: "0.2" } as PanelDef;
const refuseCmp = [
  { name: "same-panel-both-have-binding", a: A.statement, b: make("A3", "alpha", REF).statement, expect: null },
  { name: "different-panel-version", a: A.statement, b: { ...A.statement, panel: { ...A.statement.panel, version: "0.2" } }, expect: "PANEL_MISMATCH" },
  { name: "different-panel-digest", a: A.statement, b: { ...A.statement, panel: { ...A.statement.panel, digest: hex(fromLabel("other")) } }, expect: "PANEL_MISMATCH" },
  { name: "no-binding", a: A.statement, b: make("NB", "alpha", REF, { withBinding: false }).statement, expect: "NO_BINDING" },
].map((c) => {
  const got = refuseComparison(c.a, c.b, panel, digest);
  const code = got === undefined ? null : got.split(":")[0];
  if (code !== c.expect) throw new Error(`refuse-comparison ${c.name}: expected ${c.expect}, gave ${code}`);
  return { name: c.name, aPanel: c.a.panel, bPanel: c.b.panel, aHasBinding: Boolean(c.a.alleleBinding), bHasBinding: Boolean(c.b.alleleBinding), expect: c.expect };
});
void other;

// --- the error model ---
const E_RATE = 0.013;
const model = {
  note: "Independence model, literature rates and ASSUMED allele-match chances. A floor on the real error: errors cluster within samples. Not a measurement of any panel. See docs/marker-panel-v1.md section 3.",
  perLocusWrongCallRate: E_RATE,
  assumedUnrelatedMatchPerLocus: 0.12,
  assumedFullSiblingMatchPerLocus: 0.45,
  rows: [0, 1, 2, 3].map((n) => ({
    maxDiffering: n,
    present: 14,
    falseNotSame: Number(falseNotSame(E_RATE, 14, n).toPrecision(4)),
    falseSameUnrelated: Number(falseSame(0.12, 14, n).toPrecision(4)),
    falseSameFullSiblings: Number(falseSame(0.45, 14, n).toPrecision(4)),
  })),
  differentRows: [3, 4, 5].map((k) => ({
    minDiffering: k,
    present: 14,
    falseDifferent: Number(falseDifferent(E_RATE, 14, k).toPrecision(4)),
    missedUnrelated: Number(missedDifferent(0.12, 14, k).toPrecision(4)),
    missedFullSiblings: Number(missedDifferent(0.45, 14, k).toPrecision(4)),
  })),
  enoughPresent: [0.005, 0.02].map((dd) => ({ dropoutPerLocus: dd, minPresent: 14, probability: Number(enoughPresent(dd, 16, 14).toPrecision(4)) })),
};

const out = {
  format: "veilcore/marker-panel-vectors/v1",
  warning: "TEST VECTORS. Every key is derived from a public label and proves nothing. The lab names are made up. The panel is invented. No real laboratory signs marker records yet.",
  panel,
  panelDigest: digest,
  schema: schemaOf(panel),
  trust,
  genotype: REF,
  verify: cases,
  derived,
  binning: { locus: loc0, windowMilli: panel.windowMilli, cases: binCases },
  compare: { same: panel.same, different: panel.different, cases: cmp, refuseValues, refuseComparison: refuseCmp },
  model,
};

const path = process.env.VECTORS_OUT ?? fileURLToPath(new URL("../vectors/marker-panel-v1.json", import.meta.url));
writeFileSync(path, JSON.stringify(out, null, 1) + "\n");
console.log(`wrote ${path}: ${cases.length} verify, ${binCases.length} binning, ${cmp.length} compare, ${refuseValues.length} refused values`);
