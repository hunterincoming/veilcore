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
import { signBody, signPanel } from "./envelope.ts";
import { EXAMPLE_PANEL, type PanelDef, callLocus, nominalLadder, panelDigest, schemaOf } from "./panel.ts";
import { refuseTrustList } from "./trust.ts";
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
    // One key, two entries: a clean window (January to June) and a later one marked compromised from 2 July.
    { signer: testLab("epsilon").signer, scheme: "ed25519", name: "Lab Epsilon, as this list's owner names it", validFrom: "2026-01-01", validUntil: "2026-06-30" },
    { signer: testLab("epsilon").signer, scheme: "ed25519", name: "Lab Epsilon (second entry), as this list's owner names it", validFrom: "2026-07-01", status: "compromised", compromisedFrom: "2026-07-02T00:00:00Z" },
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
    ladderShiftMilli: 300,
    qc: [
      { name: "callRate", value: `${values.filter((v) => v !== null).length}/16` },
      { name: "sizeStandard", value: "EXAMPLE 500" },
    ],
    ...salts(tag),
    ...extra,
  });

type Expect = { code: string; ok: boolean; signatureValid: boolean; replaces?: boolean };
type VerifyCase = { name: string; why: string; envelope: unknown; context: { asOf: string; anchoredAt?: string; revoked: string[] | null; expectPanel?: { id: string; version: string; digest: string }; expectSubject?: string; expectCommitment?: string; copy?: unknown; panel?: PanelDef; panelEnvelope?: unknown; panelOwner?: string }; expect: Expect };
const cases: VerifyCase[] = [];
const ctxOf = (c: VerifyCase["context"]): Context => ({ trust, panel: c.panelEnvelope === undefined ? (c.panel ?? panel) : c.panel, panelEnvelope: c.panelEnvelope, panelOwner: c.panelOwner, asOf: c.asOf, anchoredAt: c.anchoredAt, revoked: c.revoked === null ? undefined : new Set(c.revoked), expectPanel: c.expectPanel, expectSubject: c.expectSubject, expectCommitment: c.expectCommitment, copy: c.copy as Context["copy"] });
const add = (name: string, why: string, envelope: unknown, context: VerifyCase["context"], expect: Expect) => {
  const got = verifyRecord(envelope, ctxOf(context));
  if (got.code !== expect.code || got.ok !== expect.ok || got.signatureValid !== expect.signatureValid || (expect.replaces !== undefined && Boolean(got.replaces) !== expect.replaces)) throw new Error(`vector ${name}: expected ${JSON.stringify(expect)}, the reference gave ${got.code} ${got.ok} ${got.signatureValid} (${got.detail ?? ""})`);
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
const B2 = make("B2", "beta", REF, { issuedAt: "2026-06-20T09:00:00Z", tested: "2026-06-19" });
add("rotated-key-late-anchor", "The lab retired this key on 2026-06-30. The record says it was issued 2026-06-20 and the holder dated it only on 2026-10-07. The key window follows issuedAt (SPEC 7.3), so the record is valid; the late anchor is not a reason to refuse it.", B2.envelope, { asOf: NOW, anchoredAt: "2026-10-07T00:00:00Z", revoked: [] }, OK);
const B3 = make("B3", "beta", REF, { issuedAt: "2026-06-30T23:59:59Z", tested: "2026-06-30" });
add("key-valid-until-day-inclusive", "issuedAt is the last second of the key's validUntil day (2026-06-30): inside the window.", B3.envelope, { asOf: NOW, revoked: [] }, OK);
const B4 = make("B4", "beta", REF, { issuedAt: "2026-07-01T00:00:00Z", tested: "2026-06-30" });
add("key-valid-until-next-second", "issuedAt is the first second of the day after validUntil: outside the window.", B4.envelope, { asOf: NOW, revoked: [] }, { code: "KEY_NOT_VALID_AT_TIME", ok: false, signatureValid: true });
add("anchor-before-issuedAt", "The record was anchored 2026-10-05, a day before the lab says it issued it (2026-10-06). The anchor already holds the record, so the lab's date is wrong: TIME_CONFLICT.", A.envelope, { asOf: NOW, anchoredAt: "2026-10-05T00:00:00Z", revoked: [] }, { code: "TIME_CONFLICT", ok: false, signatureValid: true });
add("key-not-valid-then", "Signed by a listed key whose listed validity ended 2026-06-30, issued 2026-10-06 (the anchor does not rescue it: the window follows the lab's issuedAt).", B.envelope, { asOf: NOW, anchoredAt: "2026-10-07T00:00:00Z", revoked: [] }, { code: "KEY_NOT_VALID_AT_TIME", ok: false, signatureValid: true });
const G1 = make("G1", "gamma", REF, { issuedAt: "2026-08-15T09:00:00Z", tested: "2026-08-14" });
add("compromised-key-dated-before", "The key is listed as compromised from 2026-09-01. This record was dated on 2026-08-16, before. Valid, with a note.", G1.envelope, { asOf: NOW, anchoredAt: "2026-08-16T00:00:00Z", revoked: [] }, OK);
add("compromised-key-anchored-after", "The same record, but the only date the verifier can show is 2026-09-20: after the compromise. A later forger could have written any issuedAt, so it is suspect.", G1.envelope, { asOf: NOW, anchoredAt: "2026-09-20T00:00:00Z", revoked: [] }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("compromised-key-unanchored-before", "Unanchored: the only date is the lab's own issuedAt (2026-08-15), before the compromise. A holder of a stolen key can write any issuedAt, so a key marked compromised needs an anchor from before the compromise. Refused as SUSPECT_KEY (this draft's choice; no separate code).", G1.envelope, { asOf: NOW, revoked: [] }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("compromised-key-anchor-one-second-before", "The exact boundary: anchored 2026-08-31T23:59:59Z, one second before the key's compromisedFrom. Valid, with a note.", G1.envelope, { asOf: NOW, anchoredAt: "2026-08-31T23:59:59Z", revoked: [] }, OK);
add("compromised-key-anchor-at-the-instant", "Anchored exactly at compromisedFrom (2026-09-01T00:00:00Z): not before it, so suspect.", G1.envelope, { asOf: NOW, anchoredAt: "2026-09-01T00:00:00Z", revoked: [] }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("compromised-key-anchor-with-offset", "The same instant written with an offset (2026-09-01T09:00:00+09:00): instants are compared as instants, not as text.", G1.envelope, { asOf: NOW, anchoredAt: "2026-09-01T09:00:00+09:00", revoked: [] }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("compromised-key-anchor-date-only", "An anchor written as a date only is not an RFC 3339 instant: refused, not read as midnight.", G1.envelope, { asOf: NOW, anchoredAt: "2026-08-16", revoked: [] }, { code: "MALFORMED", ok: false, signatureValid: false });
const G1b = signBody(Buffer.from(G1.envelope.payload, "base64"), testLab("alpha").seed);
add("two-keys-one-compromised-one-fine", "Signed by the compromised key and also by a key on the list that is not compromised, unanchored. One listed key that passes is enough: VALID.", { ...G1.envelope, signatures: [G1.envelope.signatures[0], G1b.signatures[0]] }, { asOf: NOW, revoked: [] }, OK);
const G2 = make("G2", "gamma", REF, { issuedAt: "2026-09-10T09:00:00Z", tested: "2026-09-09" });
add("compromised-key-issued-after", "Unanchored, and the lab's own issuedAt is after the compromise.", G2.envelope, { asOf: NOW, revoked: [] }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });

// panel
add("expected-other-panel-version", "The verifier needs panel example-ssr16 version 0.2; the record is on 0.1.", A.envelope, { asOf: NOW, revoked: [], expectPanel: { id: panel.id, version: "0.2", digest } }, { code: "WRONG_PANEL", ok: false, signatureValid: true });
const altPanel: PanelDef = { ...panel, same: { maxDiffering: 3, minPresent: 14 } };
const P = issueRecord({ panel: altPanel, values: REF, lab: { name: TEST_LAB_NAMES.alpha, seed: testLab("alpha").seed }, subject: subjectOf("P"), sampleId: "EXAMPLE-SAMPLE-P", accession: "EXAMPLE-ACC-P", method: { id: "EXAMPLE capillary fragment analysis", version: "0.1" }, tested: "2026-10-05", issuedAt: "2026-10-06T09:00:00Z", rid: ridOf("P"), ladderShiftMilli: 300, ...salts("P") });
add("panel-definition-changed-same-version", "The lab signed a record on a panel definition that has the same id and version but a different rule (so a different digest). The verifier's definition does not match.", P.envelope, { asOf: NOW, revoked: [] }, { code: "WRONG_PANEL", ok: false, signatureValid: true });

add("expected-panel-digest-of-another-definition", "The verifier pins the digest of a record's panel (the one the lab signed under) but holds a different definition under the same id and version: the definition does not make that digest. Refused, never trusted because the two names agree.", P.envelope, { asOf: NOW, revoked: [], expectPanel: { id: panel.id, version: panel.version, digest: P.statement.panel.digest } }, { code: "WRONG_PANEL", ok: false, signatureValid: true });

// number of signatures
const badSig = { ...A.envelope.signatures[0], sig: "00".repeat(64) };
add("four-signatures-last-good", "Four signatures, three broken, the last one by a listed lab: the largest envelope allowed, and valid.", { ...A.envelope, signatures: [badSig, badSig, badSig, A.envelope.signatures[0]] }, { asOf: NOW, revoked: [] }, OK);
add("five-signatures", "Five signatures: more than an envelope may hold, refused before any signature is checked.", { ...A.envelope, signatures: [badSig, badSig, badSig, badSig, A.envelope.signatures[0]] }, { asOf: NOW, revoked: [] }, { code: "MALFORMED", ok: false, signatureValid: false });

// hostile input: the verifier answers with a code, never an exception
const lone = Buffer.from(JSON.stringify(A.statement).replace(TEST_LAB_NAMES.alpha, "TEST \\ud800 LAB"), "utf8");
add("escaped-lone-surrogate-in-name", "A payload whose lab name holds an escaped lone surrogate (\\ud800). Not text a statement may hold; refused as MALFORMED instead of crashing the verifier.", signBody(lone, testLab("alpha").seed), { asOf: NOW, revoked: [] }, { code: "MALFORMED", ok: false, signatureValid: false });
const padded = (() => {
  for (const v of ["0.1", "0.12", "0.123", "0.1234"]) {
    const r = make(`NB64-${v}`, "alpha", REF, { method: { id: "EXAMPLE capillary fragment analysis", version: v } });
    if (r.envelope.payload.endsWith("=")) return r;
  }
  throw new Error("no padded payload found");
})();
const b64 = padded.envelope.payload;
add("base64-without-padding", "The same signed statement with the base64 padding left off. The bytes decode the same and the signature holds, but there is one spelling of an envelope: refused.", { ...padded.envelope, payload: b64.replace(/=+$/, "") }, { asOf: NOW, revoked: [] }, { code: "MALFORMED", ok: false, signatureValid: false });
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const lastIdx = ALPHABET.indexOf(b64.replace(/=+$/, "").slice(-1));
add("base64-with-nonzero-trailing-bits", "The last base64 character changed in bits that carry no data. Decodes to the same bytes, the signature holds, and it is refused: not the canonical spelling.", { ...padded.envelope, payload: b64.replace(/=+$/, "").slice(0, -1) + ALPHABET[lastIdx | 1] + b64.slice(b64.replace(/=+$/, "").length) }, { asOf: NOW, revoked: [] }, { code: "MALFORMED", ok: false, signatureValid: false });

// retraction and replacement
const RT = make("RT", "alpha", REF, { replaces: { result: hex(fromLabel("an earlier result")), reason: "retraction" } });
add("retraction-statement", "The lab's statement says it retracts an earlier result. It is signed and on the list, and it is not a result: RETRACTION, never VALID.", RT.envelope, { asOf: NOW, revoked: [] }, { code: "RETRACTION", ok: false, signatureValid: true });
const CR = make("CR", "alpha", REF, { replaces: { result: hex(fromLabel("an earlier result")), reason: "correction" } });
add("correction-statement", "A statement that replaces an earlier result as a correction. VALID, with the replaced result named in `replaces` and a note that this is not checked against the earlier record.", CR.envelope, { asOf: NOW, revoked: [] }, { ...OK, replaces: true });

// the statement must make sense on the panel, with or without a copy
const smallPanel: PanelDef = { ...panel, id: "example-ssr12", loci: panel.loci.slice(0, 12), same: { maxDiffering: 2, minPresent: 10 }, different: { minDiffering: 4, minPresent: 10 } };
const SM = issueRecord({ panel: smallPanel, values: REF.slice(0, 12), lab: { name: TEST_LAB_NAMES.alpha, seed: testLab("alpha").seed }, subject: subjectOf("SM"), sampleId: "EXAMPLE-SAMPLE-SM", accession: "EXAMPLE-ACC-SM", method: { id: "EXAMPLE capillary fragment analysis", version: "0.1" }, tested: "2026-10-05", issuedAt: "2026-10-06T09:00:00Z", rid: ridOf("SM"), ladderShiftMilli: 300, presentOverride: 16, ...salts("SM") });
add("present-more-than-the-panel-has", "On a 12-locus panel the lab signed present = 16. No private copy is shown, and the statement is still refused: it cannot be true on this panel.", SM.envelope, { asOf: NOW, revoked: [], panel: smallPanel }, { code: "COUNT_MISMATCH", ok: false, signatureValid: true });
const BL = make("BL", "alpha", REF, { bindingLoci: 15 });
add("binding-covers-other-number-of-loci", "The statement's allele binding says 15 loci on a 16-locus panel. No private copy is shown, and it is still refused.", BL.envelope, { asOf: NOW, revoked: [] }, { code: "BINDING_MISMATCH", ok: false, signatureValid: true });

// the signed panel definition
const ownerSeed = testLab("owner").seed;
const PE = signPanel(panel, ownerSeed);
const ownerKey = testLab("owner").signer;
add("signed-panel-owner-pinned", "The panel definition arrives as a DSSE envelope signed by the panel owner's key, and the verifier pins that key. The record is valid on it.", A.envelope, { asOf: NOW, revoked: [], panelEnvelope: PE, panelOwner: ownerKey }, OK);
add("signed-panel-other-owner-pinned", "The same signed definition, but the verifier pins another key as the panel owner: WRONG_PANEL.", A.envelope, { asOf: NOW, revoked: [], panelEnvelope: PE, panelOwner: testLab("stranger").signer }, { code: "WRONG_PANEL", ok: false, signatureValid: false });
const peBody = Buffer.from(PE.payload, "base64").toString("utf8");
add("signed-panel-altered", "The signed panel's payload was changed after signing (the rule `same.maxDiffering` 2 to 3, still canonical): the signature no longer holds.", A.envelope, { asOf: NOW, revoked: [], panelEnvelope: { ...PE, payload: Buffer.from(peBody.replace('"maxDiffering":2', '"maxDiffering":3')).toString("base64") }, panelOwner: ownerKey }, { code: "BAD_SIGNATURE", ok: false, signatureValid: false });
add("signed-panel-wrong-payload-type", "A panel envelope that names the statement payload type: refused.", A.envelope, { asOf: NOW, revoked: [], panelEnvelope: { ...PE, payloadType: "application/vnd.veilcore.marker-panel.v1+json" } }, { code: "MALFORMED", ok: false, signatureValid: false });

// expiry and revocation
const E = make("E", "alpha", REF, { validUntil: "2026-11-01T00:00:00Z" });
add("expired", "The lab's statement ended 2026-11-01; the verifier's clock says 2026-12-01.", E.envelope, { asOf: NOW, revoked: [] }, { code: "EXPIRED", ok: false, signatureValid: true });
add("not-yet-expired", "The same statement, checked on 2026-10-20.", E.envelope, { asOf: "2026-10-20T00:00:00Z", revoked: [] }, OK);
add("expiry-exactly-at-validUntil", "The verifier's clock is exactly validUntil: the statement still stands (it is expired only after).", E.envelope, { asOf: "2026-11-01T00:00:00Z", revoked: [] }, OK);
add("expiry-one-second-after", "One second after validUntil: EXPIRED.", E.envelope, { asOf: "2026-11-01T00:00:01Z", revoked: [] }, { code: "EXPIRED", ok: false, signatureValid: true });
add("expiry-fractional-second-after", "Half a second after validUntil, written with a fraction: as text it sorts before validUntil, as an instant it is after. Compared as instants: EXPIRED.", E.envelope, { asOf: "2026-11-01T00:00:00.500Z", revoked: [] }, { code: "EXPIRED", ok: false, signatureValid: true });
add("expiry-clock-with-offset", "The verifier's clock written with an offset (2026-11-01T09:00:01+09:00 is 00:00:01Z): EXPIRED.", E.envelope, { asOf: "2026-11-01T09:00:01+09:00", revoked: [] }, { code: "EXPIRED", ok: false, signatureValid: true });
add("clock-date-only", "A clock given as a date only is not an RFC 3339 instant: refused, so a missing or sloppy clock cannot switch expiry off.", E.envelope, { asOf: "2026-12-01", revoked: [] }, { code: "MALFORMED", ok: false, signatureValid: false });
add("clock-not-a-real-date", "2026-02-30 is not a date: refused.", E.envelope, { asOf: "2026-02-30T00:00:00Z", revoked: [] }, { code: "MALFORMED", ok: false, signatureValid: false });
add("anchor-after-clock", "An anchor later than the verifier's own clock cannot be right: refused.", E.envelope, { asOf: "2026-10-20T00:00:00Z", anchoredAt: "2026-10-21T00:00:00Z", revoked: [] }, { code: "MALFORMED", ok: false, signatureValid: false });
const R = make("R", "alpha", REF);
add("revoked", "The lab's published list holds this record's rid.", R.envelope, { asOf: NOW, revoked: [R.statement.rid, ridOf("other")] }, { code: "REVOKED", ok: false, signatureValid: true });
add("revoked-list-in-upper-case", "The list spells the rid in upper case. rids are compared in lower case, so it still matches: REVOKED.", R.envelope, { asOf: NOW, revoked: [R.statement.rid.toUpperCase()] }, { code: "REVOKED", ok: false, signatureValid: true });
add("revoked-entry-not-a-rid", "A revocation list entry that is not 32 hex characters: the list is refused, not skipped.", R.envelope, { asOf: NOW, revoked: ["not-a-rid"] }, { code: "MALFORMED", ok: false, signatureValid: false });
add("revocation-list-without-it", "A fetched revocation list that does not hold this rid: valid, no revocation note.", R.envelope, { asOf: NOW, revoked: [ridOf("other")] }, OK);

// private copy
add("private-copy-one-allele-changed", "The holder's copy has one allele pair changed to another bin of the ladder: it does not make the signed root.", A.envelope, { asOf: NOW, revoked: [], copy: { ...A.copy, values: withChange(A.copy.values, { 3: pair(3, [0, 2]) }) } }, { code: "ROOT_MISMATCH", ok: false, signatureValid: true });
add("private-copy-wrong-binding-salt", "The right alleles and field salt, a wrong binding salt: the root holds, the allele binding does not.", A.envelope, { asOf: NOW, revoked: [], copy: { ...A.copy, bindingSalt: "00".repeat(15) } }, { code: "BINDING_MISMATCH", ok: false, signatureValid: true });
add("private-copy-binding-salt-not-hex", "A private copy whose bindingSalt is not 30 hex characters: refused as MALFORMED, not an exception.", A.envelope, { asOf: NOW, revoked: [], copy: { ...A.copy, bindingSalt: "zz" } }, { code: "MALFORMED", ok: false, signatureValid: true });
add("private-copy-private-salt-short", "A private copy whose privateSalt is too short.", A.envelope, { asOf: NOW, revoked: [], copy: { ...A.copy, privateSalt: "ab" } }, { code: "MALFORMED", ok: false, signatureValid: true });
add("private-copy-null-salt", "A private copy with a null salt.", A.envelope, { asOf: NOW, revoked: [], copy: { ...A.copy, privateSalt: null } }, { code: "MALFORMED", ok: false, signatureValid: true });
add("private-copy-is-null", "A private copy that is null.", A.envelope, { asOf: NOW, revoked: [], copy: null }, { code: "MALFORMED", ok: false, signatureValid: true });
add("private-copy-values-not-a-list", "A private copy whose values is not a list.", A.envelope, { asOf: NOW, revoked: [], copy: { ...A.copy, values: "233/233" } }, { code: "MALFORMED", ok: false, signatureValid: true });
const L = make("L", "alpha", REF, { presentOverride: 15 });
add("lab-signed-wrong-count", "The lab signed present = 15 for a record with 16 loci called. Only a holder who shows the copy can reveal it.", L.envelope, { asOf: NOW, revoked: [], copy: L.copy }, { code: "COUNT_MISMATCH", ok: false, signatureValid: true });
const BM = make("BM", "alpha", REF, { bindingValues: withChange(REF, { 0: pair(0, [2, 2]) }) });
add("lab-binding-not-of-its-own-alleles", "The lab computed the allele binding from other alleles than the ones in the field set: the two commitments disagree.", BM.envelope, { asOf: NOW, revoked: [], copy: BM.copy }, { code: "BINDING_MISMATCH", ok: false, signatureValid: true });

// a key with two entries: compromise is a fact about the key, whichever entry covers the day
const EPS = (tag: string, issuedAt: string, tested: string) => make(tag, "epsilon", REF, { issuedAt, tested });
const S1 = EPS("S1", "2026-05-20T09:00:00Z", "2026-05-19");
add("split-key-list-unanchored", "One key, two entries: January to June clean, and a later entry marked compromised from 2026-07-02. A thief of that key backdates issuedAt to 2026-05-20, inside the clean entry. Unanchored: SUSPECT_KEY (the compromise belongs to the key, not to one entry).", S1.envelope, { asOf: NOW, revoked: [] }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("split-key-list-anchored-after-compromise", "The same backdated record, dated only on 2026-12-01 (after the compromise): not shown to be older, SUSPECT_KEY.", S1.envelope, { asOf: NOW, anchoredAt: "2026-12-01T00:00:00Z", revoked: [] }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("split-key-list-anchored-at-the-instant", "Anchored exactly at the compromise instant (2026-07-02T00:00:00Z): not before it, SUSPECT_KEY.", S1.envelope, { asOf: NOW, anchoredAt: "2026-07-02T00:00:00Z", revoked: [] }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("split-key-list-anchored-before-compromise", "An honest record of the same key, dated on 2026-06-15 (before the compromise): VALID, with a note.", S1.envelope, { asOf: NOW, anchoredAt: "2026-06-15T00:00:00Z", revoked: [] }, OK);

// the lab's date against the verifier's clock
add("issued-in-the-future", "The lab says it issued this in 2030; the verifier's clock says 2026-12-01. TIME_CONFLICT, never VALID.", make("FUT", "alpha", REF, { issuedAt: "2030-01-01T00:00:00Z", tested: "2029-12-31" }).envelope, { asOf: NOW, revoked: [] }, { code: "TIME_CONFLICT", ok: false, signatureValid: true });
add("issued-exactly-the-skew-ahead", "issuedAt is 300 seconds after the verifier's clock: the stated skew, still accepted.", A.envelope, { asOf: "2026-10-06T08:55:00Z", revoked: [] }, OK);
add("issued-one-second-past-the-skew", "issuedAt is 301 seconds after the verifier's clock: TIME_CONFLICT.", A.envelope, { asOf: "2026-10-06T08:54:59Z", revoked: [] }, { code: "TIME_CONFLICT", ok: false, signatureValid: true });

// an anchor long after a key's window ended
add("retired-key-anchor-at-the-grace-limit", "The key's last day is 2026-06-30. The record (issued 2026-06-20) is dated on 2026-07-31T00:00:00Z, exactly 30 days after the end of that day: still counts as dated while the key was in use. VALID, no late-anchor note.", B2.envelope, { asOf: NOW, anchoredAt: "2026-07-31T00:00:00Z", revoked: [] }, OK);
add("retired-key-anchor-one-second-past-the-grace", "One second later (2026-07-31T00:00:01Z): the anchor does not show when the statement was written. VALID, with a note saying the date is only the lab's own issuedAt (an anchor that late counts as no anchor).", B2.envelope, { asOf: NOW, anchoredAt: "2026-07-31T00:00:01Z", revoked: [] }, OK);

// the panel pin
add("expected-panel-digest-differs", "The record is on the panel the verifier holds (id, version and digest all match the held definition), but the verifier pinned another digest out of band: WRONG_PANEL.", A.envelope, { asOf: NOW, revoked: [], expectPanel: { id: panel.id, version: panel.version, digest: hex(fromLabel("another panel digest")) } }, { code: "WRONG_PANEL", ok: false, signatureValid: true });
add("expected-other-panel-id", "The verifier pinned another panel id.", A.envelope, { asOf: NOW, revoked: [], expectPanel: { id: "another-panel", version: panel.version, digest } }, { code: "WRONG_PANEL", ok: false, signatureValid: true });
add("expected-panel-exact", "The pin names exactly this panel: VALID.", A.envelope, { asOf: NOW, revoked: [], expectPanel: { id: panel.id, version: panel.version, digest } }, OK);

// the ladder shift the lab reports
add("ladder-shift-at-the-panel-bound", "The lab reports a ladder shift of 800 thousandths of a base, the panel's bound: VALID.", make("LS1", "alpha", REF, { ladderShiftMilli: 800 }).envelope, { asOf: NOW, revoked: [] }, OK);
add("ladder-shift-over-the-panel-bound", "801 thousandths of a base, one over the panel's bound: LADDER_SHIFT.", make("LS2", "alpha", REF, { ladderShiftMilli: 801 }).envelope, { asOf: NOW, revoked: [] }, { code: "LADDER_SHIFT", ok: false, signatureValid: true });

// tying the statement to a record
add("record-commitment-matches", "The verifier found this commitment on the ledger, and it is the one the statement and panel make. VALID, and no 'not tied to a record' note.", A.envelope, { asOf: NOW, revoked: [], expectCommitment: A.commitment, expectSubject: A.statement.subject }, OK);
add("record-commitment-differs", "A valid statement, shown beside another record's commitment: RECORD_MISMATCH. A statement is not a bearer item when the verifier names the record.", A.envelope, { asOf: NOW, revoked: [], expectCommitment: make("OTHER", "alpha", REF).commitment }, { code: "RECORD_MISMATCH", ok: false, signatureValid: true });
add("record-subject-differs", "The statement's subject is not the record the verifier is looking at: RECORD_MISMATCH.", A.envelope, { asOf: NOW, revoked: [], expectSubject: subjectOf("someone else") }, { code: "RECORD_MISMATCH", ok: false, signatureValid: true });
add("record-commitment-not-hex", "expectCommitment that is not 64 lowercase hex characters: MALFORMED.", A.envelope, { asOf: NOW, revoked: [], expectCommitment: "zz" }, { code: "MALFORMED", ok: false, signatureValid: false });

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

// --- key lists that are refused ---
const e0 = trust.entries[0];
const gammaE = trust.entries[2];
const trustRefused = [
  { name: "overlapping-windows-plain-first", why: "Two entries for one key whose days overlap, the plain one first. A verifier that took the first match would never see the compromise. The list is refused.", list: { ...trust, entries: [{ ...e0, signer: gammaE.signer }, gammaE] }, },
  { name: "overlapping-windows-compromised-first", why: "The same two entries the other way round: refused too, so the order of the list never decides.", list: { ...trust, entries: [gammaE, { ...e0, signer: gammaE.signer }] } },
  { name: "same-key-twice-identical", why: "One entry listed twice.", list: { ...trust, entries: [e0, e0] } },
  { name: "compromised-before-the-entry-starts", why: "compromisedFrom (2026-03-01) is earlier than the entry's own validFrom (2026-04-01): a key cannot be compromised before its window began. Refused.", list: { ...trust, entries: [{ ...gammaE, validFrom: "2026-04-01", compromisedFrom: "2026-03-01T00:00:00Z" }] } },
  { name: "adjacent-windows-are-fine-so-not-in-this-list", why: "Windows that touch on a shared day overlap (days are inclusive): validUntil 2026-03-31 and validFrom 2026-03-31.", list: { ...trust, entries: [{ ...e0, validUntil: "2026-03-31" }, { ...e0, validFrom: "2026-03-31" }] } },
].map((c) => {
  if (!refuseTrustList(c.list)) throw new Error(`trust vector ${c.name}: the reference accepted it`);
  return { ...c, expect: "refused" };
});
const trustAccepted = [
  { name: "rotation-next-day", why: "Rotation: the old window ends 2026-03-31, the new one starts 2026-04-01. Accepted.", list: { ...trust, entries: [{ ...e0, validUntil: "2026-03-31" }, { ...e0, validFrom: "2026-04-01" }] } },
].map((c) => {
  const why = refuseTrustList(c.list);
  if (why) throw new Error(`trust vector ${c.name}: refused (${why})`);
  return { ...c, expect: "accepted" };
});

// --- binning (the lab's side) ---
const loc0 = panel.loci[0]; // bins 223, 225 ... 243
const NOM = nominalLadder(loc0.bins);
const shifted = (by: number): number[] => loc0.bins.map((b) => b * 1000 + by);
const LADDER_HIGH = shifted(800); // the panel's bound
const LADDER_CLOSE = loc0.bins.map((b, i) => b * 1000 + (i === 0 ? 800 : i === 1 ? -800 : 0)); // bins 223 and 225 at 223.800 and 224.200: 0.4 base apart, each within the bound
const LADDER_MISSING_PEAK = loc0.bins.map((b, i) => (i === 3 ? null : b * 1000));
const MISSING = "missing" as const;
type BinCase = { name: string; why: string; locus: string; peaksMilli: number[]; ladderMilli?: (number | null)[]; expect: string | null };
const binCases: BinCase[] = [
  ["on-the-bin", "A single peak at 233.000: homozygote.", [233000], "233/233", NOM],
  ["lower-window-edge-in", "232.500 is the first size in the 233 window (the window is half-open: [232.500, 233.500)).", [232500], "233/233", NOM],
  ["upper-window-edge-out", "233.500 is not in the 233 window, and no other bin's window holds it: off the ladder.", [233500], null, NOM],
  ["just-below-window", "232.499: off the ladder.", [232499], null, NOM],
  ["two-peaks", "Two peaks in two bins: a heterozygote, written smaller first.", [235000, 231000], "231/235", NOM],
  ["two-peaks-one-bin", "Two peaks inside one bin's window: one allele, so a homozygote.", [233000, 233400], "233/233", NOM],
  ["one-peak-off-ladder", "One peak on a bin, one off the ladder: the whole locus is absent, never half-called.", [233000, 234000], null, NOM],
  ["uncalibrated-run-shifted-one-base", "A run whose sizing is one base high but whose ladder did not move (a ladder run on the nominal sizes): every peak lands off the ladder, so the locus is absent. Off-by-one never becomes a wrong call.", [234000], null, NOM],
  ["no-peak", "Nothing above threshold: absent.", [], null, NOM],
  ["run-sized-high-with-its-ladder", "Ladder-relative sizes: this run sized everything 0.8 base high (the panel's bound), and its ladder ran 0.8 base high with it. A peak at 234.100 is the 233 allele. The same peak against a ladder at the nominal sizes is off the ladder (next case).", [234100], "233/233", LADDER_HIGH],
  ["same-peak-with-the-ladder-at-nominal", "The same peak, 234.100, in a run whose ladder ran on the nominal sizes: off the ladder, so absent.", [234100], null, NOM],
  ["ladder-relative-lower-edge-in", "With the ladder 0.8 base high, the 233 window starts at 233.300 (inclusive).", [233300], "233/233", LADDER_HIGH],
  ["ladder-relative-lower-edge-out", "233.299: one thousandth below the window: absent.", [233299], null, LADDER_HIGH],
  ["ladder-peaks-too-close", "A ladder whose bins 223 and 225 ran 0.4 base apart (each within the panel's shift bound): windows would overlap, the ladder is not usable, the locus is absent. Never a nearest-bin guess.", [233000], null, LADDER_CLOSE],
  ["ladder-missing", "No ladder at all for this locus: absent. There is no fall-back to the nominal sizes.", [233000], null, MISSING],
  ["ladder-peak-not-seen", "The ladder peak for one bin was not seen (null): the ladder is incomplete, the locus is absent.", [233000], null, LADDER_MISSING_PEAK],
  ["ladder-too-short", "A ladder with one peak fewer than the panel has bins: absent, not an error.", [233000], null, NOM.slice(0, 10)],
  ["ladder-shift-just-over-the-bound", "The ladder ran 0.801 base high, one thousandth over the panel's bound of 0.800: absent, though the peak (234.101) would sit in the window.", [234101], null, shifted(801)],
  ["ladder-shifted-one-repeat", "The ladder ran 2.000 bases high (a ladder mislabelled by one repeat looks exactly like this). Without a bound a peak at 233.000 would be called 231/231, a wrong answer. Over the bound: absent.", [233000], null, shifted(2000)],
  ["ladder-shifted-ten-bases", "The ladder ran 10 bases high: absent.", [243000], null, shifted(10000)],
  ["three-peaks", "More than two peaks (mixture, extra copy, contamination): absent.", [231000, 233000, 235000], null, NOM],
  ["beyond-the-ladder", "Far larger than any bin.", [1100000], null, NOM],
].map(([name, why, peaks, expect, ladder]) => {
  const lad = ladder === MISSING ? undefined : (ladder as (number | null)[]);
  const got = callLocus(peaks as number[], loc0.bins, panel.windowMilli, lad, panel.maxShiftMilli);
  if (got !== expect) throw new Error(`binning vector ${name}: expected ${expect}, reference gave ${got}`);
  return { name, why, locus: loc0.name, peaksMilli: peaks, ...(lad ? { ladderMilli: lad } : {}), expect } as BinCase;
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
  note: "Independence model: one literature rate and ASSUMED allele-match chances. An order of magnitude, direction unknown (a modern single lab may be well below the rate; error that repeats between runs of one sample, and errors that cluster across samples, push the other way). Not a measurement of any panel. See docs/marker-panel-v1.md section 2.4.",
  perLocusWrongCallRateSource: "Haaland et al. 2011, BMC Genetics 12:36: a minke whale DNA register, 10 microsatellite loci, all labs and years 0.013 per locus. Per laboratory: 0.024, 0.005, 0 and 0.0026 (falling over the years). Not cannabis.",
  perLocusWrongCallRate: E_RATE,
  assumedUnrelatedMatchPerLocus: 0.12,
  assumedUnrelatedMatchDerivedFrom: "combined discrimination power 0.999999999999988 of a published 15-locus cannabis STR kit on 85 samples (58 of them hemp, mostly from one source per the paper; not confirmed): 1.2e-14 over 15 loci is about 0.12 per locus if every locus were equally informative",
  assumedFullSiblingMatchPerLocus: 0.45,
  assumedFullSiblingMatchIsAGuess: true,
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
  trustLists: { refused: trustRefused, accepted: trustAccepted },
  binning: { locus: loc0, windowMilli: panel.windowMilli, maxShiftMilli: panel.maxShiftMilli, cases: binCases },
  compare: { same: panel.same, different: panel.different, cases: cmp, refuseValues, refuseComparison: refuseCmp },
  model,
};

const path = process.env.VECTORS_OUT ?? fileURLToPath(new URL("../vectors/marker-panel-v1.json", import.meta.url));
writeFileSync(path, JSON.stringify(out, null, 1) + "\n");
console.log(`wrote ${path}: ${cases.length} verify, ${binCases.length} binning, ${cmp.length} compare, ${refuseValues.length} refused values`);
