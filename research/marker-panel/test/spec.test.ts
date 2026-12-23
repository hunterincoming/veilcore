// Checks on the definitions themselves: what a panel, a statement and a key list must and must not
// say, and that the vectors file is exactly what the generator writes.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { EXAMPLE_PANEL, type PanelDef, binOf, expectedLadder, panelDigest, refusePanel, schemaOf } from "../src/panel.ts";
import { type Statement, refuseStatement } from "../src/statement.ts";
import { refuseTrustList, TRUST_FORMAT } from "../src/trust.ts";
import { testLab } from "../src/testkeys.ts";
import { signStatement, openEnvelope } from "../src/envelope.ts";
import { sampleCommit } from "../src/statement.ts";
import { fromLabel } from "../src/util.ts";

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

test("the example panel is a valid definition and says it is an example", () => {
  assert.equal(refusePanel(EXAMPLE_PANEL), undefined);
  assert.equal(EXAMPLE_PANEL.status, "example");
  assert.match(EXAMPLE_PANEL.publisher, /EXAMPLE ONLY/);
});

test("panel definitions that are refused", () => {
  const bad = (f: (p: PanelDef) => void): string | undefined => {
    const p = clone(EXAMPLE_PANEL);
    f(p);
    return refusePanel(p);
  };
  assert.ok(bad((p) => { (p as { binTolerance: number }).binTolerance = 1; }), "slack inside the comparison is not in v1");
  assert.ok(bad((p) => { p.same.maxDiffering = 4; }), "allowance at or above the different threshold leaves no gap");
  assert.ok(bad((p) => { p.same.maxDiffering = 14; }), "allowance at or above the minimum present");
  assert.ok(bad((p) => { p.loci[3].slot = 4; }), "slots in order");
  assert.ok(bad((p) => { p.loci[0].bins = [{ name: 223.4, expectedMilli: 223000 }]; }), "a bin name is a whole number");
  assert.ok(bad((p) => { p.loci[0].bins = [{ name: 223, expectedMilli: 223000.5 }]; }), "an expected size is a whole number of thousandths");
  assert.ok(bad((p) => { p.loci[0].bins = [{ name: 223, expectedMilli: 223000 }, { name: 224, expectedMilli: 224000 }]; p.windowMilli = 600; }), "windows that overlap");
  assert.ok(bad((p) => { p.loci[1].name = p.loci[0].name; }), "a locus name used twice");
  assert.ok(bad((p) => { p.loci = []; }), "no loci");
  assert.ok(bad((p) => { (p as unknown as Record<string, unknown>).extra = 1; }), "a field the format does not have");
  assert.ok(bad((p) => { p.loci[0].bins = [{ name: 1024, expectedMilli: 1024000 }]; }), "a bin name that does not fit in 10 bits");
});

test("the panel digest follows every rule in it, and the schema id follows the digest", () => {
  const p2 = clone(EXAMPLE_PANEL);
  p2.same.maxDiffering = 3;
  assert.notEqual(panelDigest(p2), panelDigest(EXAMPLE_PANEL));
  assert.notEqual(schemaOf(p2).title, schemaOf(EXAMPLE_PANEL).title);
  const p3 = clone(EXAMPLE_PANEL);
  p3.loci[5].bins.push({ name: 999, expectedMilli: 999000 });
  assert.notEqual(panelDigest(p3), panelDigest(EXAMPLE_PANEL));
  // k, the threshold a distinct claim uses, is the panel's own number
  assert.equal(schemaOf(EXAMPLE_PANEL).k, EXAMPLE_PANEL.different.minDiffering);
  assert.equal(schemaOf(EXAMPLE_PANEL).slots.length, 16);
  assert.ok(schemaOf(EXAMPLE_PANEL).slots.every((s) => s.comparable && s.format === "allele-pair"));
});

test("binning is half-open and never guesses", () => {
  const bins = EXAMPLE_PANEL.loci[0].bins;
  const nom = expectedLadder(bins);
  const m = EXAMPLE_PANEL.maxShiftMilli;
  assert.equal(binOf(232500, bins, 500, nom, m), 233);
  assert.equal(binOf(233499, bins, 500, nom, m), 233);
  assert.equal(binOf(233500, bins, 500, nom, m), null);
  assert.throws(() => binOf(233.5, bins, 500, nom, m));
});

const validStatement = (): Statement => {
  const lab = testLab("alpha");
  void lab;
  return {
    format: "veilcore/marker-panel/v1",
    panel: { id: "example-ssr16", version: "0.1", digest: "a".repeat(64) },
    lab: { name: "TEST LAB ALPHA (not a real laboratory)" },
    subject: "b".repeat(64),
    sample: { commit: "c".repeat(64) },
    method: { id: "EXAMPLE", version: "0.1" },
    tested: "2026-10-05",
    issuedAt: "2026-10-06T09:00:00Z",
    present: 16,
    fieldSetRoot: "d".repeat(64),
    rid: "e".repeat(32),
    ladderShiftMilli: 300,
  };
};

test("statements that are refused", () => {
  assert.equal(refuseStatement(validStatement()), undefined);
  const bad = (f: (s: Record<string, unknown>) => void) => {
    const s = clone(validStatement()) as unknown as Record<string, unknown>;
    f(s);
    return refuseStatement(s);
  };
  assert.ok(bad((s) => { s.extra = 1; }), "unknown field");
  assert.ok(bad((s) => { delete s.rid; }), "missing field");
  assert.ok(bad((s) => { s.tested = "2026-02-30"; }), "a date that is not real");
  assert.ok(bad((s) => { s.issuedAt = "2026-10-06T09:00:00.000Z"; }), "an instant in another form");
  assert.ok(bad((s) => { s.validUntil = "2026-10-06T09:00:00Z"; }), "validUntil not after issuedAt");
  assert.ok(bad((s) => { s.tested = "2026-10-07"; }), "tested after issuedAt");
  assert.ok(bad((s) => { s.present = 17; }), "present above 16");
  assert.ok(bad((s) => { s.present = 1.5; }), "present not whole");
  assert.ok(bad((s) => { s.rid = "E".repeat(32); }), "upper-case hex");
  assert.ok(bad((s) => { (s.lab as Record<string, unknown>).name = " padded"; }), "white space at the end of a name");
  assert.ok(bad((s) => { (s.lab as Record<string, unknown>).name = "zero\u200bwidth"; }), "a format character in a name");
  assert.ok(bad((s) => { s.qc = []; }), "an empty qc list is left out, not written");
  assert.ok(bad((s) => { s.qc = [{ name: "a", value: "1" }, { name: "a", value: "2" }]; }), "qc names repeated");
  assert.ok(bad((s) => { s.alleleBinding = { mode: "other", alleleBits: 10, loci: 16, binding: "f".repeat(64) }; }), "unknown binding mode");
  assert.ok(bad((s) => { s.sampleId = "S-1"; }), "a sample name in the statement");
  assert.ok(bad((s) => { s.genotype = "233/233"; }), "an allele in the statement");
});

test("no statement holds an allele, a sample name or an accession number", () => {
  const lab = testLab("alpha");
  const st = validStatement();
  const env = signStatement(st, lab.seed);
  const text = Buffer.from(env.payload, "base64").toString("utf8");
  assert.ok(!/\d{3}\/\d{3}/.test(text));
  assert.ok(openEnvelope(env) && !("refused" in openEnvelope(env)));
});

test("a sample commitment opens only with the salt, the id and the number", () => {
  const salt = fromLabel("s");
  const c = sampleCommit(salt, "S-1", "ACC-9");
  assert.notEqual(c, sampleCommit(fromLabel("t"), "S-1", "ACC-9"));
  assert.notEqual(c, sampleCommit(salt, "S-2", "ACC-9"));
  assert.notEqual(c, sampleCommit(salt, "S-1", "ACC-8"));
  assert.notEqual(sampleCommit(salt, "S-1A", "CC-9"), sampleCommit(salt, "S-1", "ACC-9"), "the parts cannot slide into each other");
  assert.throws(() => sampleCommit(salt.slice(1), "S-1", "ACC-9"));
});

test("key lists that are refused", () => {
  const good = { format: TRUST_FORMAT, owner: "me", entries: [{ signer: testLab("alpha").signer, scheme: "ed25519", name: "x", validFrom: "2026-01-01" }] };
  assert.equal(refuseTrustList(good), undefined);
  assert.ok(refuseTrustList({ ...good, entries: [{ ...good.entries[0], status: "compromised" }] }), "compromised without a date");
  assert.ok(refuseTrustList({ ...good, entries: [{ ...good.entries[0], validUntil: "2025-01-01" }] }), "ends before it starts");
  assert.ok(refuseTrustList({ ...good, entries: [{ ...good.entries[0], scheme: "rsa" }] }), "another scheme");
  assert.ok(refuseTrustList({ ...good, entries: [{ ...good.entries[0], statusUrl: "http://x" }] }), "not https");
});

test("the vectors file is exactly what the generator writes", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-vectors-"));
  try {
    const out = join(dir, "v.json");
    const r = spawnSync(process.execPath, ["--import", "./register.mjs", "src/make-vectors.ts"], {
      cwd: fileURLToPath(new URL("..", import.meta.url)),
      env: { ...process.env, VECTORS_OUT: out },
      encoding: "utf8",
    });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(readFileSync(out, "utf8"), readFileSync(new URL("../vectors/marker-panel-v1.json", import.meta.url), "utf8"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
