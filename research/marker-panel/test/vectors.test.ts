// Runs the published vectors through the reference code. The runner uses only the public functions
// (verifyRecord, callLocus, evaluate, ...), never the generator, so a second implementation can
// do the same with the JSON alone. TEST KEYS ONLY.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bindingOf, packAlleles } from "../src/binding.ts";
import { callLocus, panelDigest, schemaOf, type PanelDef } from "../src/panel.ts";
import { enoughPresent, falseDifferent, falseNotSame, falseSame, missedDifferent } from "../src/rates.ts";
import { refuseValues, rootOf } from "../src/record.ts";
import { evaluate, refuseComparison } from "../src/rules.ts";
import { sampleCommit } from "../src/statement.ts";
import { verifyRecord, type Context } from "../src/verify.ts";
import { fromHex, hex, sha256 } from "../src/util.ts";
import { fieldSchemaId } from "../../../contract/src/field-schema.ts";

const V = JSON.parse(readFileSync(new URL("../vectors/marker-panel-v1.json", import.meta.url), "utf8"));
const panel = V.panel as PanelDef;

test("the panel digest and schema id in the vectors are the ones the code computes", () => {
  assert.equal(panelDigest(panel), V.panelDigest);
  assert.equal(JSON.stringify(schemaOf(panel)), JSON.stringify(V.schema));
  assert.equal(V.schema.k, panel.different.minDiffering);
  assert.equal(hex(fieldSchemaId(V.schema)).length, 64);
});

for (const c of V.verify) {
  test(`verify: ${c.name}`, () => {
    const ctx: Context = {
      trust: V.trust,
      panel,
      asOf: c.context.asOf,
      anchoredAt: c.context.anchoredAt,
      revoked: c.context.revoked === null ? undefined : new Set<string>(c.context.revoked),
      expectPanel: c.context.expectPanel,
      copy: c.context.copy,
    };
    const got = verifyRecord(c.envelope, ctx);
    assert.equal(got.code, c.expect.code, got.detail ?? "");
    assert.equal(got.ok, c.expect.ok);
    assert.equal(got.signatureValid, c.expect.signatureValid);
    // The name shown is the verifier's own, never the lab's.
    if (got.listedAs) assert.match(got.listedAs, /as this list's owner names it/);
  });
}

test("verify: notes say what was not checked", () => {
  const find = (n: string) => V.verify.find((c: { name: string }) => c.name === n);
  const run = (n: string) => {
    const c = find(n);
    return verifyRecord(c.envelope, { trust: V.trust, panel, asOf: c.context.asOf, anchoredAt: c.context.anchoredAt, revoked: c.context.revoked === null ? undefined : new Set<string>(c.context.revoked), copy: c.context.copy });
  };
  assert.ok(run("valid-without-revocation-check").notes.includes("revocation not checked"));
  assert.ok(run("valid-with-private-copy").notes.every((n: string) => !n.includes("revocation")));
  assert.ok(run("compromised-key-unanchored-before").notes.some((n: string) => n.startsWith("not anchored")));
  assert.ok(run("compromised-key-dated-before").notes.some((n: string) => n.includes("compromised")));
  assert.equal(run("valid-with-private-copy").effective?.from, "anchor");
});

for (const d of V.derived) {
  test(`derived: ${d.name}`, () => {
    const salt = Uint8Array.from(fromHex(d.bindingSalt));
    assert.equal(hex(packAlleles(d.values)), d.packedAllelesHex);
    assert.equal(hex(bindingOf(packAlleles(d.values), salt)), d.alleleBinding);
    assert.equal(sampleCommit(fromHex(d.sampleSalt), d.sampleId, d.labNumber), d.sampleCommit);
    const r = rootOf(panel, d.values, d.privateSalt);
    assert.equal(r.root, d.fieldSetRoot);
    assert.equal(r.schemaId, d.schemaId);
    assert.equal(refuseValues(panel, d.values), undefined);
    assert.equal(d.statementDigest.length, 64);
    assert.equal(d.commitment.length, 64);
  });
}

for (const c of V.binning.cases) {
  test(`binning: ${c.name}`, () => assert.equal(callLocus(c.peaksMilli, V.binning.locus.bins, V.binning.windowMilli), c.expect));
}

for (const c of V.compare.cases) {
  test(`compare: ${c.name}`, () => assert.deepEqual(evaluate(c.question, c.a, c.b, panel), c.expect));
}

test("values that are refused", () => {
  const base = V.genotype.slice();
  for (const c of V.compare.refuseValues) {
    const v = base.slice();
    v[0] = c.value;
    assert.ok(refuseValues(panel, v), `${c.name}: ${c.value} should be refused`);
  }
  assert.equal(refuseValues(panel, base), undefined);
  assert.ok(refuseValues(panel, base.slice(0, 15)), "a record with 15 values is refused");
});

test("comparisons that are refused before anything is computed", () => {
  const digest = panelDigest(panel);
  for (const c of V.compare.refuseComparison) {
    const mk = (p: unknown, has: boolean) => ({ panel: p as { id: string; version: string; digest: string }, alleleBinding: has ? {} : undefined });
    const got = refuseComparison(mk(c.aPanel, c.aHasBinding), mk(c.bPanel, c.bHasBinding), panel, digest);
    assert.equal(got === undefined ? null : got.split(":")[0], c.expect, c.name);
  }
});

test("the error model numbers are the ones the functions give", () => {
  const m = V.model;
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) <= Math.abs(b) * 1e-3 + 1e-15, `${a} vs ${b}`);
  for (const r of m.rows) {
    near(falseNotSame(m.perLocusWrongCallRate, r.present, r.maxDiffering), r.falseNotSame);
    near(falseSame(m.assumedUnrelatedMatchPerLocus, r.present, r.maxDiffering), r.falseSameUnrelated);
    near(falseSame(m.assumedFullSiblingMatchPerLocus, r.present, r.maxDiffering), r.falseSameFullSiblings);
  }
  for (const r of m.differentRows) {
    near(falseDifferent(m.perLocusWrongCallRate, r.present, r.minDiffering), r.falseDifferent);
    near(missedDifferent(m.assumedUnrelatedMatchPerLocus, r.present, r.minDiffering), r.missedUnrelated);
    near(missedDifferent(m.assumedFullSiblingMatchPerLocus, r.present, r.minDiffering), r.missedFullSiblings);
  }
  for (const r of m.enoughPresent) near(enoughPresent(r.dropoutPerLocus, 16, r.minPresent), r.probability);
  // The panel's example rule is the row of the table the text points at.
  assert.equal(panel.same.maxDiffering, 2);
  assert.ok(m.rows[0].falseNotSame > 0.25, "exact equality (n = 0) would tell about three in ten true-same pairs they are not the same");
  assert.ok(m.rows[2].falseNotSame < 0.01);
});

test("the allele binding matches the research prototype's construction (known answer)", () => {
  // Computed with research/two-party-compare/src/binding.ts (packAlleles, bindingOf) at engine
  // commit b3846604 on the same inputs, then compared by hand.
  const loci = ["233/233", "180/184", null, "155/159", "312/318", null, "222/226", "1/1023", "260/264", "175/175", "290/290", "133/137", "148/152", "301/301", "210/214", "187/191"];
  const salt = Uint8Array.from({ length: 15 }, (_, i) => i * 17 + 3);
  assert.equal(hex(packAlleles(loci)), "e9a4430b2e0000b0c92738f9040000de8813c0ff0421f4ca2b22895448229460d2524bd258b3cb2f");
  assert.equal(hex(bindingOf(packAlleles(loci), salt)), "7d812b3acd73e4f614ac0f720e303ea27e2eaec8ed675f5620208cd1d88fdaab");
  assert.equal(hex(sha256("")).slice(0, 8), "e3b0c442");
});
