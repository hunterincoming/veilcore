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
import { EXAMPLE_PANEL, type PanelDef, callLocus, expectedLadder, panelDigest, schemaOf } from "./panel.ts";
import { refuseTrustList } from "./trust.ts";
import { type Issued, type IssueArgs, issueRecord, rootOf } from "./record.ts";
import { evaluate, refuseComparison, type Question } from "./rules.ts";
import { falseDifferent, falseNotSame, falseNotSameFixedAbsence, falseNotSameWithDropout, falseSame, enoughPresent, missedDifferent, steeredFalseSame } from "./rates.ts";
import { sampleCommit, statementBytes } from "./statement.ts";
import { TEST_LAB_NAMES, type TestLabId, testLab } from "./testkeys.ts";
import { TRUST_FORMAT, type TrustList } from "./trust.ts";
import { verifyRecord, type Context } from "./verify.ts";
import { fromLabel, hex, utf8 } from "./util.ts";

const panel = EXAMPLE_PANEL;
const digest = panelDigest(panel);
const OFFSETS: [number, number][] = [[0, 0], [-2, 2], [0, 0], [-4, 0], [-2, 4], [0, 0], [-2, 2], [0, 0], [0, 4], [0, 0], [0, 0], [-2, 2], [0, 2], [0, 0], [-2, 2], [2, 6]];
const centre = (i: number): number => panel.loci[i].bins[5].name;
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
    { signer: testLab("zeta").signer, scheme: "ed25519", name: "Lab Zeta, as this list's owner names it", validFrom: "2026-01-01" },
    // A retired key (March) that the list owner later marks compromised (from 1 October).
    { signer: testLab("eta").signer, scheme: "ed25519", name: "Lab Eta, as this list's owner names it", validFrom: "2026-01-01", validUntil: "2026-03-31" },
    { signer: testLab("eta").signer, scheme: "ed25519", name: "Lab Eta (second entry), as this list's owner names it", validFrom: "2026-07-01", status: "compromised", compromisedFrom: "2026-10-01T00:00:00Z" },
  ],
};

const salts = (tag: string) => ({
  privateSalt: hex(fromLabel(`${tag}:private`)),
  bindingSalt: hex(fromLabel(`${tag}:binding`)).slice(0, 30),
  sampleSalt: hex(fromLabel(`${tag}:sample`)),
  recordNonce: hex(fromLabel(`${tag}:nonce`)),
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
type VerifyCase = { name: string; why: string; envelope: unknown; context: { asOf: string; anchoredAt?: string; revoked: Record<string, string[]> | null; minLabs?: number; expectPanel?: { id: string; version: string; digest: string }; expectSubject?: string; expectCommitment?: string; copy?: unknown; recordNonce?: string; panel?: PanelDef; panelEnvelope?: unknown; panelOwner?: string }; expect: Expect };
const cases: VerifyCase[] = [];
const ctxOf = (c: VerifyCase["context"]): Context => ({ trust, panel: c.panelEnvelope === undefined ? (c.panel ?? panel) : c.panel, panelEnvelope: c.panelEnvelope, panelOwner: c.panelOwner, asOf: c.asOf, anchoredAt: c.anchoredAt, revoked: c.revoked === null ? undefined : new Map(Object.entries(c.revoked).map(([k, v]) => [k, new Set(v)])),
  minLabs: c.minLabs, expectPanel: c.expectPanel, expectSubject: c.expectSubject, expectCommitment: c.expectCommitment, copy: c.copy as Context["copy"], recordNonce: c.recordNonce });
const add = (name: string, why: string, envelope: unknown, context: VerifyCase["context"], expect: Expect) => {
  const got = verifyRecord(envelope, ctxOf(context));
  if (got.code !== expect.code || got.ok !== expect.ok || got.signatureValid !== expect.signatureValid || (expect.replaces !== undefined && Boolean(got.replaces) !== expect.replaces)) throw new Error(`vector ${name}: expected ${JSON.stringify(expect)}, the reference gave ${got.code} ${got.ok} ${got.signatureValid} (${got.detail ?? ""})`);
  cases.push({ name, why, envelope, context, expect });
};
const NOW = "2026-12-01T00:00:00Z";
/** Every test lab's own revocation list fetched and empty. */
const ALL: Record<string, string[]> = Object.fromEntries((["alpha", "beta", "gamma", "delta", "epsilon", "zeta", "eta"] as TestLabId[]).map((l) => [testLab(l).signer, []]));
/** One lab's revocation list, by that lab's public key. */
const rv = (lab: TestLabId, rids: string[]): Record<string, string[]> => ({ [testLab(lab).signer]: rids });
/** The record the verifier found on the ledger: its commitment, and the holder's private copy that makes it. An anchor counts only with both. */
const tied = (r: Issued) => ({ expectCommitment: r.commitment, copy: r.copy });
const OK: Expect = { code: "VALID", ok: true, signatureValid: true };

// --- records ---
const A = make("A", "alpha", REF);
add("valid-with-private-copy", "A lab on the list, the panel is right, nothing expired or revoked, and the holder's private copy makes the signed root and binding.", A.envelope, { asOf: NOW, anchoredAt: "2026-10-07T00:00:00Z", revoked: ALL, ...tied(A) }, OK);
add("valid-without-revocation-check", "Same record, revocation list not fetched. Valid, with a note: unreachability is neither validity nor invalidity.", A.envelope, { asOf: NOW, revoked: null }, OK);

// tampered
const tamperedStatement = JSON.parse(Buffer.from(A.envelope.payload, "base64").toString("utf8"));
tamperedStatement.tested = "2026-10-04";
add("tampered-statement", "One date in the signed statement changed after signing.", { ...A.envelope, payload: Buffer.from(utf8(JSON.stringify(Object.fromEntries(Object.entries(tamperedStatement).sort(([x], [y]) => (x < y ? -1 : 1)))))).toString("base64") }, { asOf: NOW, revoked: ALL }, { code: "BAD_SIGNATURE", ok: false, signatureValid: false });
add("tampered-signature", "One hex digit of the signature changed.", { ...A.envelope, signatures: [{ ...A.envelope.signatures[0], sig: (A.envelope.signatures[0].sig[0] === "0" ? "1" : "0") + A.envelope.signatures[0].sig.slice(1) }] }, { asOf: NOW, revoked: ALL }, { code: "BAD_SIGNATURE", ok: false, signatureValid: false });
add("wrong-payload-type", "The envelope names another payload type: refused before anything is checked.", { ...A.envelope, payloadType: "application/json" }, { asOf: NOW, revoked: ALL }, { code: "MALFORMED", ok: false, signatureValid: false });
const spaced = signBody(utf8(JSON.stringify(A.statement, null, 1)), testLab("alpha").seed);
add("non-canonical-payload", "The lab signed the statement with extra white space. The signature holds, and the record is still refused: a statement is in canonical form or it is refused.", spaced, { asOf: NOW, revoked: ALL }, { code: "MALFORMED", ok: false, signatureValid: false });
const extraField = signBody(utf8(JSON.stringify({ ...JSON.parse(Buffer.from(A.envelope.payload, "base64").toString()), genotype: "233/233" }).replace(/\s/g, "")), testLab("alpha").seed);
add("unknown-field", "A signed statement with a field the format does not have (here an allele). Refused, never ignored.", extraField, { asOf: NOW, revoked: ALL }, { code: "MALFORMED", ok: false, signatureValid: false });
add("two-signatures-one-bad", "Two signatures, the first broken, the second by a listed lab. Valid: one good signature from a listed key is enough.", { ...A.envelope, signatures: [{ ...A.envelope.signatures[0], sig: "00".repeat(64) }, A.envelope.signatures[0]] }, { asOf: NOW, revoked: ALL }, OK);

// keys
const D = make("D", "delta", REF);
add("unknown-key", "Signed correctly by a key that is on no list this verifier holds. The lab's identity is not established.", D.envelope, { asOf: NOW, revoked: ALL }, { code: "UNKNOWN_KEY", ok: false, signatureValid: true });
const B = make("B", "beta", REF);
const B2 = make("B2", "beta", REF, { issuedAt: "2026-06-20T09:00:00Z", tested: "2026-06-19" });
add("rotated-key-late-anchor", "The lab retired this key on 2026-06-30. The record says it was issued 2026-06-20 and the holder dated it only on 2026-10-07. The key window follows issuedAt (SPEC 7.3), so the record is valid; the late anchor is not a reason to refuse it.", B2.envelope, { asOf: NOW, anchoredAt: "2026-10-07T00:00:00Z", revoked: ALL, ...tied(B2) }, OK);
const B3 = make("B3", "beta", REF, { issuedAt: "2026-06-30T23:59:59Z", tested: "2026-06-30" });
add("key-valid-until-day-inclusive", "issuedAt is the last second of the key's validUntil day (2026-06-30): inside the window.", B3.envelope, { asOf: NOW, revoked: ALL }, OK);
const B4 = make("B4", "beta", REF, { issuedAt: "2026-07-01T00:00:00Z", tested: "2026-06-30" });
add("key-valid-until-next-second", "issuedAt is the first second of the day after validUntil: outside the window.", B4.envelope, { asOf: NOW, revoked: ALL }, { code: "KEY_NOT_VALID_AT_TIME", ok: false, signatureValid: true });
add("anchor-before-issuedAt", "The record was anchored 2026-10-05, a day before the lab says it issued it (2026-10-06). The anchor already holds the record, so the lab's date is wrong: TIME_CONFLICT.", A.envelope, { asOf: NOW, anchoredAt: "2026-10-05T00:00:00Z", revoked: ALL, ...tied(A) }, { code: "TIME_CONFLICT", ok: false, signatureValid: true });
add("key-not-valid-then", "Signed by a listed key whose listed validity ended 2026-06-30, issued 2026-10-06 (the anchor does not rescue it: the window follows the lab's issuedAt).", B.envelope, { asOf: NOW, anchoredAt: "2026-10-07T00:00:00Z", revoked: ALL, ...tied(B) }, { code: "KEY_NOT_VALID_AT_TIME", ok: false, signatureValid: true });
const G1 = make("G1", "gamma", REF, { issuedAt: "2026-08-15T09:00:00Z", tested: "2026-08-14" });
add("compromised-key-dated-before", "The key is listed as compromised from 2026-09-01. This record was dated on 2026-08-16, before. Valid, with a note.", G1.envelope, { asOf: NOW, anchoredAt: "2026-08-16T00:00:00Z", revoked: ALL, ...tied(G1) }, OK);
add("compromised-key-anchored-after", "The same record, but the only date the verifier can show is 2026-09-20: after the compromise. A later forger could have written any issuedAt, so it is suspect.", G1.envelope, { asOf: NOW, anchoredAt: "2026-09-20T00:00:00Z", revoked: ALL, ...tied(G1) }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("compromised-key-unanchored-before", "Unanchored: the only date is the lab's own issuedAt (2026-08-15), before the compromise. A holder of a stolen key can write any issuedAt, so a key marked compromised needs an anchor from before the compromise. Refused as SUSPECT_KEY (this draft's choice; no separate code).", G1.envelope, { asOf: NOW, revoked: ALL }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("compromised-key-anchor-one-second-before", "The exact boundary: anchored 2026-08-31T23:59:59Z, one second before the key's compromisedFrom. Valid, with a note.", G1.envelope, { asOf: NOW, anchoredAt: "2026-08-31T23:59:59Z", revoked: ALL, ...tied(G1) }, OK);
add("compromised-key-anchor-at-the-instant", "Anchored exactly at compromisedFrom (2026-09-01T00:00:00Z): not before it, so suspect.", G1.envelope, { asOf: NOW, anchoredAt: "2026-09-01T00:00:00Z", revoked: ALL, ...tied(G1) }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("compromised-key-anchor-with-offset", "The same instant written with an offset (2026-09-01T09:00:00+09:00): instants are compared as instants, not as text.", G1.envelope, { asOf: NOW, anchoredAt: "2026-09-01T09:00:00+09:00", revoked: ALL, ...tied(G1) }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("compromised-key-anchor-date-only", "An anchor written as a date only is not an RFC 3339 instant: refused, not read as midnight.", G1.envelope, { asOf: NOW, anchoredAt: "2026-08-16", revoked: ALL, ...tied(G1) }, { code: "MALFORMED", ok: false, signatureValid: false });
const G1b = signBody(Buffer.from(G1.envelope.payload, "base64"), testLab("alpha").seed);
add("two-keys-one-compromised-one-fine", "Signed by the compromised key and also by a key on the list that is not compromised, unanchored. One listed key that passes is enough: VALID.", { ...G1.envelope, signatures: [G1.envelope.signatures[0], G1b.signatures[0]] }, { asOf: NOW, revoked: ALL }, OK);
const G2 = make("G2", "gamma", REF, { issuedAt: "2026-09-10T09:00:00Z", tested: "2026-09-09" });
add("compromised-key-issued-after", "Unanchored, and the lab's own issuedAt is after the compromise.", G2.envelope, { asOf: NOW, revoked: ALL }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });

// panel
add("expected-other-panel-version", "The verifier needs panel example-ssr16 version 0.2; the record is on 0.1.", A.envelope, { asOf: NOW, revoked: ALL, expectPanel: { id: panel.id, version: "0.2", digest } }, { code: "WRONG_PANEL", ok: false, signatureValid: true });
const altPanel: PanelDef = { ...panel, same: { maxDiffering: 3, minPresent: 14 } };
const P = issueRecord({ panel: altPanel, values: REF, lab: { name: TEST_LAB_NAMES.alpha, seed: testLab("alpha").seed }, subject: subjectOf("P"), sampleId: "EXAMPLE-SAMPLE-P", accession: "EXAMPLE-ACC-P", method: { id: "EXAMPLE capillary fragment analysis", version: "0.1" }, tested: "2026-10-05", issuedAt: "2026-10-06T09:00:00Z", rid: ridOf("P"), ladderShiftMilli: 300, ...salts("P") });
add("panel-definition-changed-same-version", "The lab signed a record on a panel definition that has the same id and version but a different rule (so a different digest). The verifier's definition does not match.", P.envelope, { asOf: NOW, revoked: ALL }, { code: "WRONG_PANEL", ok: false, signatureValid: true });

add("expected-panel-digest-of-another-definition", "The verifier pins the digest of a record's panel (the one the lab signed under) but holds a different definition under the same id and version: the definition does not make that digest. Refused, never trusted because the two names agree.", P.envelope, { asOf: NOW, revoked: ALL, expectPanel: { id: panel.id, version: panel.version, digest: P.statement.panel.digest } }, { code: "WRONG_PANEL", ok: false, signatureValid: true });

// number of signatures
const badSig = { ...A.envelope.signatures[0], sig: "00".repeat(64) };
add("four-signatures-last-good", "Four signatures, three broken, the last one by a listed lab: the largest envelope allowed, and valid.", { ...A.envelope, signatures: [badSig, badSig, badSig, A.envelope.signatures[0]] }, { asOf: NOW, revoked: ALL }, OK);
add("five-signatures", "Five signatures: more than an envelope may hold, refused before any signature is checked.", { ...A.envelope, signatures: [badSig, badSig, badSig, badSig, A.envelope.signatures[0]] }, { asOf: NOW, revoked: ALL }, { code: "MALFORMED", ok: false, signatureValid: false });

// hostile input: the verifier answers with a code, never an exception
const lone = Buffer.from(JSON.stringify(A.statement).replace(TEST_LAB_NAMES.alpha, "TEST \\ud800 LAB"), "utf8");
add("escaped-lone-surrogate-in-name", "A payload whose lab name holds an escaped lone surrogate (\\ud800). Not text a statement may hold; refused as MALFORMED instead of crashing the verifier.", signBody(lone, testLab("alpha").seed), { asOf: NOW, revoked: ALL }, { code: "MALFORMED", ok: false, signatureValid: false });
const padded = (() => {
  for (const v of ["0.1", "0.12", "0.123", "0.1234"]) {
    const r = make(`NB64-${v}`, "alpha", REF, { method: { id: "EXAMPLE capillary fragment analysis", version: v } });
    if (r.envelope.payload.endsWith("=")) return r;
  }
  throw new Error("no padded payload found");
})();
const b64 = padded.envelope.payload;
add("base64-without-padding", "The same signed statement with the base64 padding left off. The bytes decode the same and the signature holds, but there is one spelling of an envelope: refused.", { ...padded.envelope, payload: b64.replace(/=+$/, "") }, { asOf: NOW, revoked: ALL }, { code: "MALFORMED", ok: false, signatureValid: false });
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const lastIdx = ALPHABET.indexOf(b64.replace(/=+$/, "").slice(-1));
add("base64-with-nonzero-trailing-bits", "The last base64 character changed in bits that carry no data. Decodes to the same bytes, the signature holds, and it is refused: not the canonical spelling.", { ...padded.envelope, payload: b64.replace(/=+$/, "").slice(0, -1) + ALPHABET[lastIdx | 1] + b64.slice(b64.replace(/=+$/, "").length) }, { asOf: NOW, revoked: ALL }, { code: "MALFORMED", ok: false, signatureValid: false });

// retraction and replacement
const RT = make("RT", "alpha", REF, { replaces: { result: hex(fromLabel("an earlier result")), reason: "retraction" } });
add("retraction-statement", "The lab's statement says it retracts an earlier result. It is signed and on the list, and it is not a result: RETRACTION, never VALID.", RT.envelope, { asOf: NOW, revoked: ALL }, { code: "RETRACTION", ok: false, signatureValid: true });
const CR = make("CR", "alpha", REF, { replaces: { result: hex(fromLabel("an earlier result")), reason: "correction" } });
add("correction-statement", "A statement that replaces an earlier result as a correction. VALID, with the replaced result named in `replaces` and a note that this is not checked against the earlier record.", CR.envelope, { asOf: NOW, revoked: ALL }, { ...OK, replaces: true });

// the statement must make sense on the panel, with or without a copy
const smallPanel: PanelDef = { ...panel, id: "example-ssr12", loci: panel.loci.slice(0, 12), same: { maxDiffering: 2, minPresent: 10 }, different: { minDiffering: 4, minPresent: 10 } };
const SM = issueRecord({ panel: smallPanel, values: REF.slice(0, 12), lab: { name: TEST_LAB_NAMES.alpha, seed: testLab("alpha").seed }, subject: subjectOf("SM"), sampleId: "EXAMPLE-SAMPLE-SM", accession: "EXAMPLE-ACC-SM", method: { id: "EXAMPLE capillary fragment analysis", version: "0.1" }, tested: "2026-10-05", issuedAt: "2026-10-06T09:00:00Z", rid: ridOf("SM"), ladderShiftMilli: 300, presentOverride: 16, ...salts("SM") });
add("present-more-than-the-panel-has", "On a 12-locus panel the lab signed present = 16. No private copy is shown, and the statement is still refused: it cannot be true on this panel.", SM.envelope, { asOf: NOW, revoked: ALL, panel: smallPanel }, { code: "COUNT_MISMATCH", ok: false, signatureValid: true });
const BL = make("BL", "alpha", REF, { bindingLoci: 15 });
add("binding-covers-other-number-of-loci", "The statement's allele binding says 15 loci on a 16-locus panel. No private copy is shown, and it is still refused.", BL.envelope, { asOf: NOW, revoked: ALL }, { code: "BINDING_MISMATCH", ok: false, signatureValid: true });

// the signed panel definition
const ownerSeed = testLab("owner").seed;
const PE = signPanel(panel, ownerSeed);
const ownerKey = testLab("owner").signer;
add("signed-panel-owner-pinned", "The panel definition arrives as a DSSE envelope signed by the panel owner's key, and the verifier pins that key. The record is valid on it.", A.envelope, { asOf: NOW, revoked: ALL, panelEnvelope: PE, panelOwner: ownerKey }, OK);
add("signed-panel-other-owner-pinned", "The same signed definition, but the verifier pins another key as the panel owner: WRONG_PANEL.", A.envelope, { asOf: NOW, revoked: ALL, panelEnvelope: PE, panelOwner: testLab("stranger").signer }, { code: "WRONG_PANEL", ok: false, signatureValid: false });
const peBody = Buffer.from(PE.payload, "base64").toString("utf8");
add("signed-panel-altered", "The signed panel's payload was changed after signing (the rule `same.maxDiffering` 2 to 3, still canonical): the signature no longer holds.", A.envelope, { asOf: NOW, revoked: ALL, panelEnvelope: { ...PE, payload: Buffer.from(peBody.replace('"maxDiffering":2', '"maxDiffering":3')).toString("base64") }, panelOwner: ownerKey }, { code: "BAD_SIGNATURE", ok: false, signatureValid: false });
add("signed-panel-wrong-payload-type", "A panel envelope that names the statement payload type: refused.", A.envelope, { asOf: NOW, revoked: ALL, panelEnvelope: { ...PE, payloadType: "application/vnd.veilcore.marker-panel.v1+json" } }, { code: "MALFORMED", ok: false, signatureValid: false });

// expiry and revocation
const E = make("E", "alpha", REF, { validUntil: "2026-11-01T00:00:00Z" });
add("expired", "The lab's statement ended 2026-11-01; the verifier's clock says 2026-12-01.", E.envelope, { asOf: NOW, revoked: ALL }, { code: "EXPIRED", ok: false, signatureValid: true });
add("not-yet-expired", "The same statement, checked on 2026-10-20.", E.envelope, { asOf: "2026-10-20T00:00:00Z", revoked: ALL }, OK);
add("expiry-exactly-at-validUntil", "The verifier's clock is exactly validUntil: the statement still stands (it is expired only after).", E.envelope, { asOf: "2026-11-01T00:00:00Z", revoked: ALL }, OK);
add("expiry-one-second-after", "One second after validUntil: EXPIRED.", E.envelope, { asOf: "2026-11-01T00:00:01Z", revoked: ALL }, { code: "EXPIRED", ok: false, signatureValid: true });
add("expiry-fractional-second-after", "Half a second after validUntil, written with a fraction: as text it sorts before validUntil, as an instant it is after. Compared as instants: EXPIRED.", E.envelope, { asOf: "2026-11-01T00:00:00.500Z", revoked: ALL }, { code: "EXPIRED", ok: false, signatureValid: true });
add("expiry-clock-with-offset", "The verifier's clock written with an offset (2026-11-01T09:00:01+09:00 is 00:00:01Z): EXPIRED.", E.envelope, { asOf: "2026-11-01T09:00:01+09:00", revoked: ALL }, { code: "EXPIRED", ok: false, signatureValid: true });
add("clock-date-only", "A clock given as a date only is not an RFC 3339 instant: refused, so a missing or sloppy clock cannot switch expiry off.", E.envelope, { asOf: "2026-12-01", revoked: ALL }, { code: "MALFORMED", ok: false, signatureValid: false });
add("clock-not-a-real-date", "2026-02-30 is not a date: refused.", E.envelope, { asOf: "2026-02-30T00:00:00Z", revoked: ALL }, { code: "MALFORMED", ok: false, signatureValid: false });
add("anchor-after-clock", "An anchor later than the verifier's own clock cannot be right: refused.", E.envelope, { asOf: "2026-10-20T00:00:00Z", anchoredAt: "2026-10-21T00:00:00Z", revoked: ALL }, { code: "MALFORMED", ok: false, signatureValid: false });
const R = make("R", "alpha", REF);
add("revoked", "The lab's published list holds this record's rid.", R.envelope, { asOf: NOW, revoked: rv("alpha", [R.statement.rid, ridOf("other")]) }, { code: "REVOKED", ok: false, signatureValid: true });
add("revoked-list-in-upper-case", "The list spells the rid in upper case. rids are compared in lower case, so it still matches: REVOKED.", R.envelope, { asOf: NOW, revoked: rv("alpha", [R.statement.rid.toUpperCase()]) }, { code: "REVOKED", ok: false, signatureValid: true });
add("revoked-entry-not-a-rid", "A revocation list entry that is not 32 hex characters: the list is refused, not skipped.", R.envelope, { asOf: NOW, revoked: rv("alpha", ["not-a-rid"]) }, { code: "MALFORMED", ok: false, signatureValid: false });
add("revocation-list-without-it", "A fetched revocation list that does not hold this rid: valid, no revocation note.", R.envelope, { asOf: NOW, revoked: rv("alpha", [ridOf("other")]) }, OK);

// private copy
add("private-copy-one-allele-changed", "The holder's copy has one allele pair changed to another bin of the ladder: it does not make the signed root.", A.envelope, { asOf: NOW, revoked: ALL, copy: { ...A.copy, values: withChange(A.copy.values, { 3: pair(3, [0, 2]) }) } }, { code: "ROOT_MISMATCH", ok: false, signatureValid: true });
add("private-copy-wrong-binding-salt", "The right alleles and field salt, a wrong binding salt: the root holds, the allele binding does not.", A.envelope, { asOf: NOW, revoked: ALL, copy: { ...A.copy, bindingSalt: "00".repeat(15) } }, { code: "BINDING_MISMATCH", ok: false, signatureValid: true });
add("private-copy-binding-salt-not-hex", "A private copy whose bindingSalt is not 30 hex characters: refused as MALFORMED, not an exception.", A.envelope, { asOf: NOW, revoked: ALL, copy: { ...A.copy, bindingSalt: "zz" } }, { code: "MALFORMED", ok: false, signatureValid: true });
add("private-copy-private-salt-short", "A private copy whose privateSalt is too short.", A.envelope, { asOf: NOW, revoked: ALL, copy: { ...A.copy, privateSalt: "ab" } }, { code: "MALFORMED", ok: false, signatureValid: true });
add("private-copy-null-salt", "A private copy with a null salt.", A.envelope, { asOf: NOW, revoked: ALL, copy: { ...A.copy, privateSalt: null } }, { code: "MALFORMED", ok: false, signatureValid: true });
add("private-copy-is-null", "A private copy that is null.", A.envelope, { asOf: NOW, revoked: ALL, copy: null }, { code: "MALFORMED", ok: false, signatureValid: true });
add("private-copy-values-not-a-list", "A private copy whose values is not a list.", A.envelope, { asOf: NOW, revoked: ALL, copy: { ...A.copy, values: "233/233" } }, { code: "MALFORMED", ok: false, signatureValid: true });
const L = make("L", "alpha", REF, { presentOverride: 15 });
add("lab-signed-wrong-count", "The lab signed present = 15 for a record with 16 loci called. Only a holder who shows the copy can reveal it.", L.envelope, { asOf: NOW, revoked: ALL, copy: L.copy }, { code: "COUNT_MISMATCH", ok: false, signatureValid: true });
const BM = make("BM", "alpha", REF, { bindingValues: withChange(REF, { 0: pair(0, [2, 2]) }) });
add("lab-binding-not-of-its-own-alleles", "The lab computed the allele binding from other alleles than the ones in the field set: the two commitments disagree.", BM.envelope, { asOf: NOW, revoked: ALL, copy: BM.copy }, { code: "BINDING_MISMATCH", ok: false, signatureValid: true });

// a key with two entries: compromise is a fact about the key, whichever entry covers the day
const EPS = (tag: string, issuedAt: string, tested: string) => make(tag, "epsilon", REF, { issuedAt, tested });
const S1 = EPS("S1", "2026-05-20T09:00:00Z", "2026-05-19");
add("split-key-list-unanchored", "One key, two entries: January to June clean, and a later entry marked compromised from 2026-07-02. A thief of that key backdates issuedAt to 2026-05-20, inside the clean entry. Unanchored: SUSPECT_KEY (the compromise belongs to the key, not to one entry).", S1.envelope, { asOf: NOW, revoked: ALL }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("split-key-list-anchored-after-compromise", "The same backdated record, dated only on 2026-12-01 (after the compromise): not shown to be older, SUSPECT_KEY.", S1.envelope, { asOf: NOW, anchoredAt: "2026-12-01T00:00:00Z", revoked: ALL, ...tied(S1) }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("split-key-list-anchored-at-the-instant", "Anchored exactly at the compromise instant (2026-07-02T00:00:00Z): not before it, SUSPECT_KEY.", S1.envelope, { asOf: NOW, anchoredAt: "2026-07-02T00:00:00Z", revoked: ALL, ...tied(S1) }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("split-key-list-anchored-before-compromise", "An honest record of the same key, dated on 2026-06-15 (before the compromise): VALID, with a note.", S1.envelope, { asOf: NOW, anchoredAt: "2026-06-15T00:00:00Z", revoked: ALL, ...tied(S1) }, OK);

// the lab's date against the verifier's clock
add("issued-in-the-future", "The lab says it issued this in 2030; the verifier's clock says 2026-12-01. TIME_CONFLICT, never VALID.", make("FUT", "alpha", REF, { issuedAt: "2030-01-01T00:00:00Z", tested: "2029-12-31" }).envelope, { asOf: NOW, revoked: ALL }, { code: "TIME_CONFLICT", ok: false, signatureValid: true });
add("issued-exactly-the-skew-ahead", "issuedAt is 300 seconds after the verifier's clock: the stated skew, still accepted.", A.envelope, { asOf: "2026-10-06T08:55:00Z", revoked: ALL }, OK);
add("issued-one-second-past-the-skew", "issuedAt is 301 seconds after the verifier's clock: TIME_CONFLICT.", A.envelope, { asOf: "2026-10-06T08:54:59Z", revoked: ALL }, { code: "TIME_CONFLICT", ok: false, signatureValid: true });

// an anchor long after a key's window ended
add("retired-key-anchor-at-the-grace-limit", "The key's last day is 2026-06-30. The record (issued 2026-06-20) is dated on 2026-07-31T00:00:00Z, exactly 30 days after the end of that day: still counts as dated while the key was in use. VALID, no late-anchor note.", B2.envelope, { asOf: NOW, anchoredAt: "2026-07-31T00:00:00Z", revoked: ALL, ...tied(B2) }, OK);
add("retired-key-anchor-one-second-past-the-grace", "One second later (2026-07-31T00:00:01Z): the anchor does not show when the statement was written. VALID, with a note saying the date is only the lab's own issuedAt (an anchor that late counts as no anchor).", B2.envelope, { asOf: NOW, anchoredAt: "2026-07-31T00:00:01Z", revoked: ALL, ...tied(B2) }, OK);

// the panel pin
add("expected-panel-digest-differs", "The record is on the panel the verifier holds (id, version and digest all match the held definition), but the verifier pinned another digest out of band: WRONG_PANEL.", A.envelope, { asOf: NOW, revoked: ALL, expectPanel: { id: panel.id, version: panel.version, digest: hex(fromLabel("another panel digest")) } }, { code: "WRONG_PANEL", ok: false, signatureValid: true });
add("expected-other-panel-id", "The verifier pinned another panel id.", A.envelope, { asOf: NOW, revoked: ALL, expectPanel: { id: "another-panel", version: panel.version, digest } }, { code: "WRONG_PANEL", ok: false, signatureValid: true });
add("expected-panel-exact", "The pin names exactly this panel: VALID.", A.envelope, { asOf: NOW, revoked: ALL, expectPanel: { id: panel.id, version: panel.version, digest } }, OK);

// the ladder shift the lab reports
add("ladder-shift-at-the-panel-bound", "The lab reports a ladder shift of 800 thousandths of a base, the panel's bound: VALID.", make("LS1", "alpha", REF, { ladderShiftMilli: 800 }).envelope, { asOf: NOW, revoked: ALL }, OK);
add("ladder-shift-over-the-panel-bound", "801 thousandths of a base, one over the panel's bound: LADDER_SHIFT.", make("LS2", "alpha", REF, { ladderShiftMilli: 801 }).envelope, { asOf: NOW, revoked: ALL }, { code: "LADDER_SHIFT", ok: false, signatureValid: true });

// tying the statement to a record: the commitment needs the holder's private copy (it holds the record's nonce)
add("record-commitment-matches", "The verifier found this commitment on the ledger, and the holder's private copy makes it with this statement. VALID, and no 'not tied to a record' note.", A.envelope, { asOf: NOW, revoked: ALL, ...tied(A), expectSubject: A.statement.subject }, OK);
add("record-commitment-differs", "The holder's copy and this statement make a commitment other than the one the verifier found on the ledger: RECORD_MISMATCH. A statement is not a bearer item when the verifier names the record.", A.envelope, { asOf: NOW, revoked: ALL, expectCommitment: make("OTHER", "alpha", REF).commitment, copy: A.copy }, { code: "RECORD_MISMATCH", ok: false, signatureValid: true });
add("record-commitment-without-copy", "expectCommitment given and no private copy shown. The commitment cannot be made from the statement alone (it needs the record's nonce, which only the holder has), so it is not checked: VALID, with a note saying so.", A.envelope, { asOf: NOW, revoked: ALL, expectCommitment: A.commitment }, OK);
add("record-subject-differs", "The statement's subject is not the record the verifier is looking at: RECORD_MISMATCH.", A.envelope, { asOf: NOW, revoked: ALL, expectSubject: subjectOf("someone else") }, { code: "RECORD_MISMATCH", ok: false, signatureValid: true });
add("record-commitment-not-hex", "expectCommitment that is not 64 lowercase hex characters: MALFORMED.", A.envelope, { asOf: NOW, revoked: ALL, expectCommitment: "zz" }, { code: "MALFORMED", ok: false, signatureValid: false });

// an anchor is used only when it is the anchor of THIS statement's record (checked by the commitment)
const G3 = make("G3", "gamma", REF, { issuedAt: "2026-03-20T09:00:00Z", tested: "2026-03-19" });
add("orphan-anchor-no-commitment", "A thief of the compromised key (listed from 2026-09-01) backdates a statement to 2026-03-20 and names a victim's record as subject. The verifier holds the victim record's real anchor (2026-04-01) and passes it with expectSubject, but no expectCommitment. An anchor is of a record, and no record is named: the anchor is ignored and the key is compromised, so SUSPECT_KEY.", G3.envelope, { asOf: NOW, anchoredAt: "2026-04-01T00:00:00Z", revoked: ALL, expectSubject: G3.statement.subject }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("orphan-anchor-other-commitment", "The same, but the verifier passes the victim record's commitment and the thief's private copy: the commitment is not the one the statement makes, so the anchor is ignored: SUSPECT_KEY.", G3.envelope, { asOf: NOW, anchoredAt: "2026-04-01T00:00:00Z", revoked: ALL, expectCommitment: make("VICTIM", "alpha", REF).commitment, copy: G3.copy }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("orphan-anchor-commitment-not-opened", "The statement's own commitment is given, but no private copy: the commitment cannot be made from a statement alone, so the anchor is not shown to be this record's: ignored, SUSPECT_KEY.", G3.envelope, { asOf: NOW, anchoredAt: "2026-04-01T00:00:00Z", revoked: ALL, expectCommitment: G3.commitment }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("anchor-tied-to-the-record", "The same statement of the honest holder: the anchor of 2026-04-01 is of this record's commitment, opened by the private copy, and is before the compromise: VALID.", G3.envelope, { asOf: NOW, anchoredAt: "2026-04-01T00:00:00Z", revoked: ALL, ...tied(G3) }, OK);
add("untied-anchor-before-issuedAt-is-ignored", "An anchor 2026-10-05, a day before issuedAt, but no expectCommitment: the anchor is not of this record, so it cannot make TIME_CONFLICT either. VALID, with a note that the anchor was ignored.", A.envelope, { asOf: NOW, anchoredAt: "2026-10-05T00:00:00Z", revoked: ALL }, OK);

// the tie by the record's nonce alone (no private copy, no genotype)
const tiedByNonce = (r: Issued) => ({ expectCommitment: r.commitment, recordNonce: r.copy.recordNonce });
add("tie-by-nonce-alone-clears-a-compromised-key", "The key is listed as compromised from 2026-09-01. The record was issued 2026-08-15 and the verifier found its commitment on the ledger dated 2026-08-16. The verifier is given the record's nonce and NO private copy: the commitment is made from the statement, the panel and the nonce, no genotype is shown, and it matches. The anchor is used: VALID, with the note that the tie shows the presenter holds the nonce and this statement, not the genotype.", G1.envelope, { asOf: NOW, anchoredAt: "2026-08-16T00:00:00Z", revoked: ALL, ...tiedByNonce(G1) }, OK);
add("tie-by-wrong-nonce", "The same, with a nonce that is not the record's: the commitment it makes is not the one on the ledger, so the anchor is ignored and a compromised key stays suspect: SUSPECT_KEY.", G1.envelope, { asOf: NOW, anchoredAt: "2026-08-16T00:00:00Z", revoked: ALL, expectCommitment: G1.commitment, recordNonce: hex(fromLabel("not the nonce")) }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("tie-by-wrong-nonce-on-an-ordinary-key", "A nonce that does not make the commitment, on a key that is not compromised: RECORD_MISMATCH.", A.envelope, { asOf: NOW, revoked: ALL, expectCommitment: A.commitment, recordNonce: hex(fromLabel("not the nonce")) }, { code: "RECORD_MISMATCH", ok: false, signatureValid: true });
add("nonce-and-private-copy-both-given", "The nonce and the private copy together: refused, the copy holds the nonce already: MALFORMED.", A.envelope, { asOf: NOW, revoked: ALL, expectCommitment: A.commitment, recordNonce: A.copy.recordNonce, copy: A.copy }, { code: "MALFORMED", ok: false, signatureValid: false });
add("nonce-without-expectCommitment", "A nonce and no commitment to check it against would be ignored: refused, MALFORMED.", A.envelope, { asOf: NOW, revoked: ALL, recordNonce: A.copy.recordNonce }, { code: "MALFORMED", ok: false, signatureValid: false });
add("anchor-equal-to-issuedAt", "The anchor is exactly the lab's issuedAt (2026-10-06T09:00:00Z): not before it. VALID.", A.envelope, { asOf: NOW, anchoredAt: "2026-10-06T09:00:00Z", revoked: ALL, ...tied(A) }, OK);
add("anchor-300-seconds-before-issuedAt", "The anchor is 300 seconds before issuedAt, the stated skew between the lab's clock and the ledger's: still accepted. VALID.", A.envelope, { asOf: NOW, anchoredAt: "2026-10-06T08:55:00Z", revoked: ALL, ...tied(A) }, OK);
add("anchor-301-seconds-before-issuedAt", "301 seconds before issuedAt: past the skew, the lab's date is wrong: TIME_CONFLICT.", A.envelope, { asOf: NOW, anchoredAt: "2026-10-06T08:54:59Z", revoked: ALL, ...tied(A) }, { code: "TIME_CONFLICT", ok: false, signatureValid: true });

// a retired key, later listed as compromised, with an anchor long after its last day but before the compromise
const H1r = make("ETA1", "eta", REF, { issuedAt: "2026-03-10T09:00:00Z", tested: "2026-03-09" });
add("retired-key-compromised-later-late-anchor-before-it", "Key retired 2026-03-31, listed as compromised from 2026-10-01. The record (issued 2026-03-10) was anchored 2026-09-15: 5 months after the key's last day (a late anchor) and before the compromise. The record is shown to have existed before the compromise: VALID. The report says both facts, and dateEvidence says the anchor is late and is the only date not the lab's word.", H1r.envelope, { asOf: NOW, anchoredAt: "2026-09-15T00:00:00Z", revoked: ALL, ...tied(H1r) }, OK);
add("retired-key-compromised-later-anchor-after-it", "The same record anchored 2026-10-15, after the compromise: SUSPECT_KEY.", H1r.envelope, { asOf: NOW, anchoredAt: "2026-10-15T00:00:00Z", revoked: ALL, ...tied(H1r) }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });
add("retired-key-compromised-later-unanchored", "The same record with no anchor: SUSPECT_KEY.", H1r.envelope, { asOf: NOW, revoked: ALL }, { code: "SUSPECT_KEY", ok: false, signatureValid: true });

// the panel owner pin
add("panel-owner-pinned-without-a-signed-panel", "A panel owner key is pinned, but the panel definition came bare, with no signature to check it against. The pin would be silently ignored, so the input is refused: MALFORMED.", A.envelope, { asOf: NOW, revoked: ALL, panelOwner: ownerKey }, { code: "MALFORMED", ok: false, signatureValid: false });
add("panel-owner-not-hex", "panelOwner that is not 64 lowercase hex characters: MALFORMED.", A.envelope, { asOf: NOW, revoked: ALL, panelEnvelope: PE, panelOwner: "zz" }, { code: "MALFORMED", ok: false, signatureValid: false });

// panels the verifier refuses
const closeBins: PanelDef = { ...panel, id: "example-bins-too-close", loci: panel.loci.map((l, i) => (i === 0 ? { ...l, repeat: 4, minSpacingMilli: 4000, bins: Array.from({ length: 11 }, (_, j) => ({ name: l.bins[0].name + j, expectedMilli: l.bins[0].expectedMilli + 1000 * j })) } : l)) };
add("panel-bins-closer-than-the-repeat", "A panel whose first locus has a 4-base repeat but bins 1 base apart. A ladder mislabelled by one bin would then be only 1 base out, inside the bound, and a wrong call would follow: the definition is refused, MALFORMED.", A.envelope, { asOf: NOW, revoked: ALL, panel: closeBins }, { code: "MALFORMED", ok: false, signatureValid: false });
// microvariants: a locus whose kit reports bins one base apart declares it, and pays with a smaller shift bound
const microLoci = panel.loci.map((l, i) => (i === 0 ? { ...l, minSpacingMilli: 1000, bins: [120, 121, 122, 124, 126, 128, 130].map((n) => ({ name: n, expectedMilli: n * 1000 })) } : l));
const microPanel: PanelDef = { ...panel, id: "example-microvariants", maxShiftMilli: 400, loci: microLoci };
const microValues = withChange(REF, { 0: "121/122" });
const MV = issueRecord({ panel: microPanel, values: microValues, lab: { name: TEST_LAB_NAMES.alpha, seed: testLab("alpha").seed }, subject: subjectOf("MV"), sampleId: "EXAMPLE-SAMPLE-MV", accession: "EXAMPLE-ACC-MV", method: { id: "EXAMPLE capillary fragment analysis", version: "0.1" }, tested: "2026-10-05", issuedAt: "2026-10-06T09:00:00Z", rid: ridOf("MV"), ladderShiftMilli: 300, ...salts("MV") });
add("panel-with-declared-microvariants", "A panel whose first locus declares bins one base apart (minSpacingMilli 1000: the allele codes 120, 121 and 122 are a kit's repeat counts and microvariants) and a shift bound of 0.400 base, under half of that spacing. A record with the call 121/122 on it is VALID. The cost of the declaration is the smaller bound: a ladder a base out is no longer inside it.", MV.envelope, { asOf: NOW, revoked: ALL, panel: microPanel }, OK);
add("panel-with-microvariants-and-the-wide-bound", "The same locus with the example's shift bound of 0.800 base. A ladder mislabelled by one bin is one base out and would sit inside that bound, so the definition is refused, MALFORMED: a microvariant is never made absent silently, and never bought with a bound it cannot support.", MV.envelope, { asOf: NOW, revoked: ALL, panel: { ...microPanel, maxShiftMilli: 800 } }, { code: "MALFORMED", ok: false, signatureValid: false });
add("panel-calibration-reference-dna", "A panel that says calibration kind reference-dna. A call needs a per-bin ladder, so v1 cannot use it: the definition is refused, MALFORMED, with the reason in detail.", A.envelope, { asOf: NOW, revoked: ALL, panel: { ...panel, id: "example-reference-dna", calibration: { kind: "reference-dna", id: "EXAMPLE reference DNA" } } }, { code: "MALFORMED", ok: false, signatureValid: false });
const ADOPTED: PanelDef = { ...panel, status: "adopted" };
const AD = issueRecord({ panel: ADOPTED, values: REF, lab: { name: TEST_LAB_NAMES.alpha, seed: testLab("alpha").seed }, subject: subjectOf("AD"), sampleId: "EXAMPLE-SAMPLE-AD", accession: "EXAMPLE-ACC-AD", method: { id: "EXAMPLE capillary fragment analysis", version: "0.1" }, tested: "2026-10-05", issuedAt: "2026-10-06T09:00:00Z", rid: ridOf("AD"), ladderShiftMilli: 300, ...salts("AD") });
add("record-on-adopted-panel", "status is inside the panel's digest, so the adopted definition has another digest than the example one. A record made under it is VALID against the adopted definition, with no 'not adopted' note.", AD.envelope, { asOf: NOW, revoked: ALL, panel: ADOPTED }, OK);
add("record-on-adopted-panel-against-the-example", "The same record against the definition with status example (the draft this panel was before adoption): another digest, so WRONG_PANEL. Adopting a draft changes the digest; a panel owner who wants earlier records to stand publishes the adopted definition as a new version and says what it replaces.", AD.envelope, { asOf: NOW, revoked: ALL }, { code: "WRONG_PANEL", ok: false, signatureValid: true });
add("record-on-example-panel-against-adopted", "The other way: a record made under the example panel, checked against the adopted definition: WRONG_PANEL.", A.envelope, { asOf: NOW, revoked: ALL, panel: ADOPTED }, { code: "WRONG_PANEL", ok: false, signatureValid: true });

// revocation lists belong to one key
add("revocation-list-of-another-lab", "Another lab's (beta's) list holds this record's rid. A list revokes only records its own key signed: this one is alpha's. VALID, and the report says revocation was not checked for the key that signed.", R.envelope, { asOf: NOW, revoked: rv("beta", [R.statement.rid]) }, OK);
add("revocation-list-of-the-signing-lab-is-empty", "Alpha's own list was fetched and holds nothing about this record: VALID.", R.envelope, { asOf: NOW, revoked: rv("alpha", []) }, OK);

// the raw run file
const RAW = make("RAW", "alpha", REF, { rawDataDigest: hex(fromLabel("EXAMPLE run file bytes")) });
add("raw-data-digest-named", "The lab names the SHA-256 of its raw run file in the signed statement. VALID; the digest is reported, never checked against a file (the verifier has none).", RAW.envelope, { asOf: NOW, revoked: ALL }, OK);
add("raw-data-digest-not-hex", "A signed statement whose rawDataDigest is not 64 lowercase hex characters: MALFORMED.", signBody(Buffer.from(JSON.stringify({ ...RAW.statement, rawDataDigest: "ZZ" }), "utf8"), testLab("alpha").seed), { asOf: NOW, revoked: ALL }, { code: "MALFORMED", ok: false, signatureValid: false });

// more than one lab
const bodyOfA = Buffer.from(A.envelope.payload, "base64");
const zetaSig = signBody(bodyOfA, testLab("zeta").seed).signatures[0];
const TWO = { ...A.envelope, signatures: [A.envelope.signatures[0], zetaSig] };
add("two-labs-both-required", "The statement is signed by alpha and zeta, both on the list under their own names, and the verifier requires two labs. VALID; the report lists both signers.", TWO, { asOf: NOW, revoked: ALL, minLabs: 2 }, OK);
add("one-lab-two-required", "Only alpha signed; the verifier requires two labs: TOO_FEW_LABS.", A.envelope, { asOf: NOW, revoked: ALL, minLabs: 2 }, { code: "TOO_FEW_LABS", ok: false, signatureValid: true });
add("two-labs-one-revoked-two-required", "Alpha and zeta signed; alpha's own list revokes the record. One lab stands, two are required: TOO_FEW_LABS.", TWO, { asOf: NOW, revoked: { ...ALL, ...rv("alpha", [A.statement.rid]) }, minLabs: 2 }, { code: "TOO_FEW_LABS", ok: false, signatureValid: true });
add("two-labs-one-revoked-one-required", "The same, but one lab is enough: VALID. The report shows alpha revoked and zeta counting.", TWO, { asOf: NOW, revoked: { ...ALL, ...rv("alpha", [A.statement.rid]) }, minLabs: 1 }, OK);
add("two-labs-both-revoked", "Both labs' lists name the record: REVOKED.", TWO, { asOf: NOW, revoked: { ...rv("alpha", [A.statement.rid]), ...rv("zeta", [A.statement.rid]) } }, { code: "REVOKED", ok: false, signatureValid: true });
add("min-labs-too-big", "minLabs 5: an envelope holds at most 4 signatures: MALFORMED.", A.envelope, { asOf: NOW, revoked: ALL, minLabs: 5 }, { code: "MALFORMED", ok: false, signatureValid: false });

// a retraction is reported as one before anything about the panel
const RT2 = make("RT2", "alpha", REF, { replaces: { result: hex(fromLabel("an earlier result")), reason: "retraction" }, ladderShiftMilli: 801 });
add("retraction-with-ladder-shift-over-the-bound", "A retraction whose (meaningless) ladderShiftMilli is over the panel's bound. It is a withdrawal, not a result, and says so: RETRACTION, not LADDER_SHIFT.", RT2.envelope, { asOf: NOW, revoked: ALL }, { code: "RETRACTION", ok: false, signatureValid: true });

// statement rules
const testedLate = JSON.parse(Buffer.from(A.envelope.payload, "base64").toString("utf8"));
testedLate.tested = "2026-10-07";
add("tested-after-issuedAt", "A signed statement whose test date (2026-10-07) is after the day the lab issued it (2026-10-06): refused, MALFORMED.", signBody(utf8(JSON.stringify(testedLate)), testLab("alpha").seed), { asOf: NOW, revoked: ALL }, { code: "MALFORMED", ok: false, signatureValid: false });
const notNfc = Buffer.from(JSON.stringify(A.statement).replace(TEST_LAB_NAMES.alpha, "TEST LAB ALPHA e\u0301"), "utf8");
add("lab-name-not-nfc", "A signed statement whose lab name holds e + a combining accent (not NFC). The SDK's one-line rule does not check this; this draft refuses it: MALFORMED.", signBody(notNfc, testLab("alpha").seed), { asOf: NOW, revoked: ALL }, { code: "MALFORMED", ok: false, signatureValid: false });

// --- derived values (so a second implementation can check each step) ---
const derived = [
  ["A", "A", A],
  ["B-same-genotype-other-run", "A2", make("A2", "alpha", REF)],
  ["C-four-loci-differ", "C", make("C", "alpha", withChange(REF, { 1: pair(1, [-2, 4]), 4: pair(4, [0, 4]), 9: pair(9, [-2, 0]), 13: pair(13, [2, 2]) }))],
  // The same statement and private copy as A, a different holder nonce: the commitment is different. This is why a commitment cannot be made from the statement alone.
  ["A-with-another-record-nonce", "A", make("A", "alpha", REF, { recordNonce: hex(fromLabel("another holder nonce")) })],
].map(([name, tag, r]) => {
  const i = r as Issued;
  const { root, schemaId } = rootOf(panel, i.copy.values, i.copy.privateSalt);
  return {
    name,
    values: i.copy.values,
    privateSalt: i.copy.privateSalt,
    bindingSalt: i.copy.bindingSalt,
    sampleSalt: i.copy.sampleSalt,
    recordNonce: i.copy.recordNonce,
    sampleId: `EXAMPLE-SAMPLE-${tag}`,
    labNumber: `EXAMPLE-ACC-${tag}`,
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
  if (derived[3].statementDigest !== a.statementDigest || derived[3].commitment === a.commitment) throw new Error("the record nonce must change the commitment and not the statement");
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
  { name: "typo-compromised-from-lowercase", why: "An entry that marks a key compromised with a mistyped field name (compromisedfrom) and a field the format does not have (compromised). Ignoring them would make a compromised key look clean. Refused.", list: { ...trust, entries: [{ signer: gammaE.signer, scheme: "ed25519", name: gammaE.name, validFrom: "2026-01-01", compromised: true, compromisedfrom: "2026-10-01T00:00:00Z" }] } },
  { name: "typo-valid-until-lowercase", why: "validuntil instead of validUntil: a retired key would look current forever. Refused.", list: { ...trust, entries: [{ ...e0, validuntil: "2026-03-31" }] } },
  { name: "typo-compromised-status-only", why: "status compromised with compromisedfrom (lower case f): refused, whichever of the two is wrong.", list: { ...trust, entries: [{ signer: gammaE.signer, scheme: "ed25519", name: gammaE.name, validFrom: "2026-01-01", status: "compromised", compromisedfrom: "2026-10-01T00:00:00Z" }] } },
  { name: "extra-field-on-the-list", why: "A field on the list itself that the format does not have: refused.", list: { ...trust, expires: "2030-01-01" } },
  { name: "adjacent-windows-are-fine-so-not-in-this-list", why: "Windows that touch on a shared day overlap (days are inclusive): validUntil 2026-03-31 and validFrom 2026-03-31.", list: { ...trust, entries: [{ ...e0, validUntil: "2026-03-31" }, { ...e0, validFrom: "2026-03-31" }] } },
].map((c) => {
  if (!refuseTrustList(c.list)) throw new Error(`trust vector ${c.name}: the reference accepted it`);
  return { ...c, expect: "refused" };
});
const trustAccepted = [
  { name: "one-day-window", why: "validUntil equal to validFrom: a window of one day, accepted.", list: { ...trust, entries: [{ ...e0, validUntil: e0.validFrom }] } },
  { name: "rotation-next-day", why: "Rotation: the old window ends 2026-03-31, the new one starts 2026-04-01. Accepted.", list: { ...trust, entries: [{ ...e0, validUntil: "2026-03-31" }, { ...e0, validFrom: "2026-04-01" }] } },
].map((c) => {
  const why = refuseTrustList(c.list);
  if (why) throw new Error(`trust vector ${c.name}: refused (${why})`);
  return { ...c, expect: "accepted" };
});

// --- binning (the lab's side) ---
const loc0 = panel.loci[0]; // bins 223, 225 ... 243
const NOM = expectedLadder(loc0.bins);
const shifted = (by: number): number[] => loc0.bins.map((b) => b.expectedMilli + by);
const LADDER_HIGH = shifted(800); // the panel's bound
const LADDER_CLOSE = loc0.bins.map((b, i) => b.expectedMilli + (i === 0 ? 800 : i === 1 ? -800 : 0)); // bins 223 and 225 at 223.800 and 224.200: 0.4 base apart, each within the bound
const LADDER_MISSING_PEAK = loc0.bins.map((b, i) => (i === 3 ? null : b.expectedMilli));
const MISSING = "missing" as const;
type BinCase = { name: string; why: string; locus: string; peaksMilli: number[]; ladderMilli?: (number | null)[]; expect: string | null };
type BinTuple = [string, string, number[], string | null, (number | null)[] | typeof MISSING];
const toBinCase = (locus: PanelDef["loci"][number]) => ([name, why, peaks, expect, ladder]: BinTuple): BinCase => {
  const lad = ladder === MISSING ? undefined : (ladder as (number | null)[]);
  const got = callLocus(peaks, locus.bins, panel.windowMilli, lad, panel.maxShiftMilli);
  if (got !== expect) throw new Error(`binning vector ${name}: expected ${expect}, reference gave ${got}`);
  return { name, why, locus: locus.name, peaksMilli: peaks, ...(lad ? { ladderMilli: lad } : {}), expect };
};
const binTuples: BinTuple[] = [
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
];
const binCases: BinCase[] = binTuples.map(toBinCase(loc0));

// A locus whose expected sizes are NOT whole bases: SSR03 (NED) expects each ladder peak 0.270 base above its allele's name.
// The name is the allele code a record carries; the expected size is where the ladder is expected to run.
const loc2 = panel.loci[2];
const EXP2 = expectedLadder(loc2.bins);
const high2 = (by: number): number[] => loc2.bins.map((b) => b.expectedMilli + by);
binCases.push(
  ...([
    ["expected-size-is-not-the-name", "SSR03's bins are expected at the name times 1000 plus 270 (an invented dye offset). A peak at 201.270 on a ladder that ran as expected is the 201 allele: the name is the code, the expected size is where its peak runs.", [201270], "201/201", EXP2],
    ["lower-window-edge-follows-the-expected-size", "The 201 window is centred on 201.270, so it starts at 200.770 (inclusive), not at 200.500: the window follows the expected size, not the name.", [200770], "201/201", EXP2],
    ["one-thousandth-below-the-expected-window", "200.769: outside the window. The name taken as a size would put this peak in the 201 bin; the expected size does not.", [200769], null, EXP2],
    ["ladder-0.7-above-expected-fine-for-this-locus", "The ladder ran 0.700 base above its expected sizes (0.970 base above the integer names, which an integer-nominal rule would have refused). A peak at 201.970 is the 201 allele.", [201970], "201/201", high2(700)],
    ["ladder-0.801-above-expected", "0.801 base above the expected sizes: over the panel's bound of 0.800. Absent.", [202071], null, high2(801)],
    ["another-platform-one-base-out", "A platform whose ladder runs 1.000 base above the expected sizes (the smallest cross-instrument offset the sources report) is not on this panel: every locus whose ladder is that far out is absent. Never a wrong call.", [202270], null, high2(1000)],
    ["another-platform-one-and-a-half-bases-out", "1.500 bases above: absent. (A shift of exactly one repeat, 2.000, would look like a clean shift of one bin: also absent.)", [202770], null, high2(1500)],
    ["two-alleles-at-fractional-sizes", "A heterozygote at SSR03: peaks at 199.270 and 203.270 are the 199 and 203 alleles.", [203270, 199270], "199/203", EXP2],
  ] as BinTuple[]).map(toBinCase(loc2)),
);

// --- comparison (the rule) ---
type CmpCase = { name: string; why: string; question: Question; a: (string | null)[]; b: (string | null)[]; expect: { present: number; differing: number; oneSided: number; bothAbsent: number; answer: string } };
const cmp: CmpCase[] = [];
const addCmp = (name: string, why: string, question: Question, a: (string | null)[], b: (string | null)[], expect: CmpCase["expect"]) => {
  const got = evaluate(question, a, b, panel);
  if (got.present !== expect.present || got.differing !== expect.differing || got.oneSided !== expect.oneSided || got.bothAbsent !== expect.bothAbsent || got.answer !== expect.answer) throw new Error(`compare vector ${name}: expected ${JSON.stringify(expect)}, reference gave ${JSON.stringify(got)}`);
  cmp.push({ name, why, question, a, b, expect });
};
const abs = (v: (string | null)[], idx: number[]) => withChange(v, Object.fromEntries(idx.map((i) => [i, null])));
const d = (n: number): (string | null)[] => withChange(REF, Object.fromEntries(Array.from({ length: n }, (_, k) => [k, pair(k, [OFFSETS[k][0], OFFSETS[k][1] + (OFFSETS[k][1] >= 4 ? -2 : 2)])])));
addCmp("identical-same", "Every locus equal.", "same", REF, REF, { present: 16, differing: 0, oneSided: 0, bothAbsent: 0, answer: "YES" });
addCmp("one-differs-still-same", "One locus differs: within the panel's allowance of 2.", "same", REF, d(1), { present: 16, differing: 1, oneSided: 0, bothAbsent: 0, answer: "YES" });
addCmp("two-differ-same-boundary", "Exactly the allowance: still same.", "same", REF, d(2), { present: 16, differing: 2, oneSided: 0, bothAbsent: 0, answer: "YES" });
addCmp("three-differ-not-same", "One over the allowance: the answer is NO, which means 'not shown to be the same', not 'different'.", "same", REF, d(3), { present: 16, differing: 3, oneSided: 0, bothAbsent: 0, answer: "NO" });
addCmp("three-differ-not-different-either", "The same three differing loci asked the other way round: also NO. Between the two rules the engine answers neither; the answer is never the opposite of the other question.", "different", REF, d(3), { present: 16, differing: 3, oneSided: 0, bothAbsent: 0, answer: "NO" });
addCmp("four-differ-different-boundary", "Exactly the threshold for different.", "different", REF, d(4), { present: 16, differing: 4, oneSided: 0, bothAbsent: 0, answer: "YES" });
addCmp("all-differ", "Every locus differs.", "different", REF, d(16), { present: 16, differing: 16, oneSided: 0, bothAbsent: 0, answer: "YES" });
addCmp("two-absent-still-enough", "Two loci not called on one side: 14 present, the minimum.", "same", abs(REF, [0, 1]), REF, { present: 14, differing: 0, oneSided: 2, bothAbsent: 0, answer: "YES" });
addCmp("absent-on-each-side-counts-once", "Different loci absent on each side: each locus is present only if both sides have it; each of these two is one-sided.", "same", abs(REF, [0]), abs(REF, [5]), { present: 14, differing: 0, oneSided: 2, bothAbsent: 0, answer: "YES" });
addCmp("absent-on-both-sides-costs-half", "The same locus absent on both sides: not present, not one-sided, not a difference, and it still costs half of one against the allowance (since the fourth review): a party who controls both records can hide the same loci in both. Cost 1 half of 4: YES.", "same", abs(REF, [0]), abs(REF, [0]), { present: 15, differing: 0, oneSided: 0, bothAbsent: 1, answer: "YES" });
addCmp("three-absent-no-result", "Three loci missing somewhere: 13 present, below the minimum of 14. No result, not a difference.", "same", abs(REF, [0, 1, 2]), REF, { present: 13, differing: 0, oneSided: 3, bothAbsent: 0, answer: "NO_RESULT" });
addCmp("no-result-also-for-different", "Too few loci present is no result whatever the differences.", "different", abs(REF, [0, 1, 2]), d(8), { present: 13, differing: 5, oneSided: 3, bothAbsent: 0, answer: "NO_RESULT" });
addCmp("one-sided-absent-costs-half", "A locus absent on one side is not a difference, but it costs half of one against the allowance (so 2 differing + 1 one-sided is 2.5 against an allowance of 2, and 1 + 2 is exactly 2). Here one one-sided locus and no difference: still same.", "same", abs(REF, [3]), REF, { present: 15, differing: 0, oneSided: 1, bothAbsent: 0, answer: "YES" });
addCmp("hiding-differing-loci-does-not-win-same", "Two plants differ at 4 loci. One side drops 2 of those 4 (a degraded or mixed sample gives three peaks, so the locus is absent). Under the first draft this was present 14, differing 2: YES, a four-locus difference told 'same'. Now each hidden locus costs half: 2 + 2 halves is 3, over the allowance of 2: NO.", "same", REF, abs(d(4), [0, 1]), { present: 14, differing: 2, oneSided: 2, bothAbsent: 0, answer: "NO" });
addCmp("one-differing-two-one-sided-is-the-boundary", "1 differing and 2 one-sided is exactly the allowance (1 + 1 = 2): YES.", "same", REF, abs(d(3), [0, 1]), { present: 14, differing: 1, oneSided: 2, bothAbsent: 0, answer: "YES" });
addCmp("two-differing-one-one-sided-is-over", "2 differing and 1 one-sided is half over (2.5): NO.", "same", REF, abs(d(3), [0]), { present: 15, differing: 2, oneSided: 1, bothAbsent: 0, answer: "NO" });
addCmp("absence-never-makes-different", "Three loci differ and two others are one-sided. If a one-sided locus counted as a difference this would be 5 and 'different' would hold. It does not: only the three loci present on both sides count, the threshold is 4: NO.", "different", REF, abs(d(3), [3, 4]), { present: 14, differing: 3, oneSided: 2, bothAbsent: 0, answer: "NO" });
addCmp("hiding-the-same-loci-in-both-records-does-not-win-same", "The party who controls both records (a seller with the mother's record and the clone's) hides the same two loci, where the plants differ, in BOTH. Under the rule before the fourth review a locus absent from both was free: present 14, differing 2, YES, a four-locus difference told 'same'. Now each of the two costs half: 2 + 2 halves is 3 against 2: NO.", "same", abs(REF, [0, 1]), abs(d(4), [0, 1]), { present: 14, differing: 2, oneSided: 0, bothAbsent: 2, answer: "NO" });
addCmp("hiding-one-differing-locus-in-both-still-gains-half", "Hiding still pays, by half a difference per hidden locus. Two plants differ at 3 loci (NO on 'same'). The seller hides two of those three in both records: present 14, differing 1, both-absent 2: 1 difference plus two halves is 2 against an allowance of 2, so YES. Absence is cheaper than a difference, not free, so it is NOT true that absence never helps a YES.", "same", abs(REF, [0, 1]), abs(d(3), [0, 1]), { present: 14, differing: 1, oneSided: 0, bothAbsent: 2, answer: "YES" });
addCmp("one-bin-off-is-a-difference", "184/188-type call one bin off (2 bases here): a difference. v1 has no slack inside the comparison.", "same", withChange(REF, { 0: pair(0, [0, 0]) }), withChange(REF, { 0: pair(0, [0, 2]) }), { present: 16, differing: 1, oneSided: 0, bothAbsent: 0, answer: "YES" });
addCmp("heterozygote-against-homozygote", "One shared allele out of two is still a difference at that locus: no half counts.", "different", withChange(REF, { 0: pair(0, [0, 2]) }), withChange(REF, { 0: pair(0, [0, 0]) }), { present: 16, differing: 1, oneSided: 0, bothAbsent: 0, answer: "NO" });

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
  perLocusWrongCallRateSource: "Haaland et al. 2011, BMC Genetics 12:36: a minke whale DNA register, 10 microsatellite loci, 234 of 240 re-typed samples analysed, all labs and years 0.013 per locus. Per laboratory (Canada 1997-2002, Iceland 2003-05, Iceland 2006, Norway 2007-08): 0.024, 0.005, 0 and 0.0026. Not cannabis.",
  perLocusWrongCallRate: E_RATE,
  assumedUnrelatedMatchPerLocus: 0.12,
  assumedUnrelatedMatchDerivedFrom: "total discrimination power the paper says exceeds 0.999999999999988 for a published 19-marker cannabis STR kit, calculated on 85 of its 126 samples (27 marijuana, 58 hemp, all the hemp from one institute; same-case samples removed): 1.2e-14 over 15 loci is about 0.12 per locus if every locus were equally informative",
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
  // A party who controls the records hides loci where two records differ (a degraded or mixed sample drops the locus), in one record or in both (the cost is the same since the fourth review). 16 loci, example rule: 2 differing, 14 present. The adversary hides every differing locus it can, at most 2.
  steering: [0.45, 0.6].map((q) => ({
    perLocusMatch: q,
    perLocusMatchIsAGuess: true,
    noSteering: Number(falseSame(q, 16, 2).toPrecision(4)),
    firstDraftRule: Number(steeredFalseSame(q, 16, 14, 2, 0).toPrecision(4)),
    halfRule: Number(steeredFalseSame(q, 16, 14, 2, 1).toPrecision(4)),
    wholeRule: Number(steeredFalseSame(q, 16, 14, 2, 2).toPrecision(4)),
  })),
  // The cost of the half rule for an honest same pair: loci drop out of a run with chance d (independently), and a locus is miscalled with chance e.
  honestDropout: [0.013, 0.0026].flatMap((e) =>
    [0, 0.005, 0.02].map((dd) => ({
      miscallPerLocus: e,
      dropoutPerLocus: dd,
      firstDraftRule: Number(falseNotSameWithDropout(e, dd, 16, 14, 2, 0).toPrecision(4)),
      halfRule: Number(falseNotSameWithDropout(e, dd, 16, 14, 2, 1).toPrecision(4)),
      wholeRule: Number(falseNotSameWithDropout(e, dd, 16, 14, 2, 2).toPrecision(4)),
    })),
  ),
  // The price of charging a locus absent from BOTH records: a same pair whose plant makes the same loci fail in every run (a null allele, a degraded source). The independent-dropout rows above cannot show it (both-absent is d squared there).
  systematicAbsence: [0.013, 0.0026].flatMap((e) =>
    [0, 1, 2].map((a) => ({
      miscallPerLocus: e,
      lociAbsentFromBothRecords: a,
      bothAbsentFree: Number(falseNotSameFixedAbsence(e, 16, a, 14, 2, 0).toPrecision(4)),
      halfRule: Number(falseNotSameFixedAbsence(e, 16, a, 14, 2, 1).toPrecision(4)),
      wholeRule: Number(falseNotSameFixedAbsence(e, 16, a, 14, 2, 2).toPrecision(4)),
    })),
  ),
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
  binning: { loci: [loc0, loc2], windowMilli: panel.windowMilli, maxShiftMilli: panel.maxShiftMilli, cases: binCases },
  compare: { same: panel.same, different: panel.different, cases: cmp, refuseValues, refuseComparison: refuseCmp },
  model,
};

const path = process.env.VECTORS_OUT ?? fileURLToPath(new URL("../vectors/marker-panel-v1.json", import.meta.url));
writeFileSync(path, JSON.stringify(out, null, 1) + "\n");
console.log(`wrote ${path}: ${cases.length} verify, ${binCases.length} binning, ${cmp.length} compare, ${refuseValues.length} refused values`);
