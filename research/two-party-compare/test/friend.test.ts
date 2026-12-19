// The two-computer demo (bin/veilcore-demo), run as separate processes on localhost: a relay,
// and for each side `offer` then `compare`, from the sample marker files. RESEARCH DEMO.
//
// What this shows and no more: on one machine, for the sample files, the demo gives the
// expected answer on both sides, writes receipts with the same hash, and none of the
// marker files' contents, salts or secrets appear in the other side's (or anyone's)
// process output, logs, offers, requests or receipts. It does not test across two
// computers, does not capture the bytes on the wire, and says nothing about a cheating side.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { empBuilt } from "../src/engine-emp.ts";
import { PANEL_LOCI, parseMarkers } from "../src/markers.ts";
import { verifyReceipt } from "../src/receipt.ts";
import { SKIP } from "./helpers.ts";

const here = new URL(".", import.meta.url).pathname;
const BIN = join(here, "..", "bin", "veilcore-demo");
const SAMPLES = join(here, "..", "samples");
const o = { skip: SKIP || (empBuilt() ? false : "set VC2PC_EMP to a built engine-emp binary") };
const dir = mkdtempSync(join(tmpdir(), "vc-friend-"));
after(() => rmSync(dir, { recursive: true, force: true }));

type Run = { code: number | null; out: string; err: string };
const sh = (args: string[]): Promise<Run> =>
  new Promise((resolve) => {
    const p = spawn(BIN, args, { stdio: ["ignore", "pipe", "pipe"], env: process.env });
    const guard = setTimeout(() => p.kill("SIGKILL"), 120_000);
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => {
      clearTimeout(guard);
      resolve({ code, out, err });
    });
  });

const startRelay = (): Promise<{ address: string; proc: ChildProcess; log: string[] }> =>
  new Promise((resolve, reject) => {
    const proc = spawn(BIN, ["relay", "--port", "0"], { stdio: ["ignore", "pipe", "pipe"] });
    const log: string[] = [];
    proc.stderr?.on("data", (d) => log.push(...String(d).trim().split("\n")));
    let out = "";
    proc.stdout?.on("data", (d) => {
      out += d;
      const line = out.split("\n").find((l) => l.startsWith("{"));
      if (line) {
        log.push(line);
        resolve({ address: JSON.parse(line).relay, proc, log });
      }
    });
    proc.on("error", reject);
  });

let n = 0;
type Side = { home: string; pass: string; offerDir: string; code: string; markers: string; runs: Run[] };
const makeSide = async (markersFile: string): Promise<Side> => {
  const id = n++;
  const home = join(dir, `side-${id}`, "home");
  const passFile = join(dir, `pass-${id}`);
  writeFileSync(passFile, `test passphrase number ${id}`, { mode: 0o600 });
  chmodSync(passFile, 0o600);
  const r = await sh(["offer", "--markers", markersFile, "--home", home, "--passphrase-file", passFile]);
  assert.equal(r.code, 0, r.err + r.out);
  const code = /^(vc2pc1\.\S+)$/m.exec(r.out)?.[1];
  assert.ok(code, "an offer code is printed");
  const offerDir = /: (\S+\/offers\/[0-9a-f]{12})$/m.exec(r.out)?.[1] ?? "";
  assert.ok(offerDir);
  return { home, pass: passFile, offerDir, code, markers: markersFile, runs: [r] };
};

const compare = (me: Side, other: Side, relay: string, question: string, extra: string[] = []) =>
  sh(["compare", "--offer", me.offerDir, "--theirs", other.code, "--relay", relay, "--question", question, "--home", me.home, "--passphrase-file", me.pass, "--timeout", "60", ...extra]);

const answerOf = (r: Run) => /^RESULT: (YES|NO)$/m.exec(r.out)?.[1];
const checkCodeOf = (r: Run) => /CHECK CODE (\S+):/.exec(r.out)?.[1];
const receiptOf = (s: Side) => {
  const f = readdirSync(s.offerDir).find((x) => /^receipt-.*\.json$/.test(x));
  assert.ok(f, "a receipt was written");
  return JSON.parse(readFileSync(join(s.offerDir, f), "utf8"));
};

const relayP = o.skip ? undefined : await startRelay();
after(() => relayP?.proc.kill());

const PAIRS: [string, string, "YES" | "NO", "YES" | "NO"][] = [
  // [candidate sample, ..., answer to "same", answer to "different"]
  ["same", "reference", "YES", "NO"],
  ["related", "reference", "NO", "NO"],
  ["different", "reference", "NO", "YES"],
];

for (const [sample, , wantSame, wantDifferent] of PAIRS)
  for (const [question, want] of [["same", wantSame], ["different", wantDifferent]] as const)
    test(`reference against the ${sample} sample, question "${question}": both sides get ${want} and the same receipt hash`, o, async () => {
      const a = await makeSide(join(SAMPLES, "reference.csv"));
      const b = await makeSide(join(SAMPLES, `${sample}.csv`));
      const [ra, rb] = await Promise.all([compare(a, b, relayP!.address, question), compare(b, a, relayP!.address, question)]);
      assert.equal(ra.code, 0, ra.err + ra.out);
      assert.equal(rb.code, 0, rb.err + rb.out);
      assert.equal(answerOf(ra), want);
      assert.equal(answerOf(rb), want);
      assert.equal(checkCodeOf(ra), checkCodeOf(rb), "both sides see the same check code");
      const [xa, xb] = [receiptOf(a), receiptOf(b)];
      assert.equal(xa.bodyHash, xb.bodyHash, "the two receipts have the same hash");
      assert.deepEqual(xa.body, xb.body);
      assert.equal(xa.body.answer, want.toLowerCase());
      // Each side's receipt checks out, and each side's own private record is one of its two inputs.
      for (const s of [a, b]) {
        const v = await sh(["verify", "--receipt", join(s.offerDir, readdirSync(s.offerDir).find((x) => /^receipt-.*\.json$/.test(x))!), "--record", join(s.offerDir, "record.json")]);
        assert.equal(v.code, 0, v.out);
      }
      // ...and the other side's record is, too, but a stranger's is not.
      const stranger = await makeSide(join(SAMPLES, "partial.csv"));
      const f = join(a.offerDir, readdirSync(a.offerDir).find((x) => /^receipt-.*\.json$/.test(x))!);
      assert.equal((await sh(["verify", "--receipt", f, "--record", join(stranger.offerDir, "record.json")])).code, 1);
    });

test("nothing of either marker file, and none of either side's salts or secrets, appears in any output, log, offer, request or receipt", o, async () => {
  const a = await makeSide(join(SAMPLES, "reference.csv"));
  const b = await makeSide(join(SAMPLES, "different.csv"));
  const [ra, rb] = await Promise.all([compare(a, b, relayP!.address, "different"), compare(b, a, relayP!.address, "different")]);
  assert.equal(answerOf(ra), "YES");
  assert.equal(answerOf(rb), "YES");

  // What must never be seen: every allele pair and every CSV row of both files, and every
  // secret in either side's private files.
  const forbidden = new Set<string>();
  for (const s of [a, b]) {
    const text = readFileSync(s.markers, "utf8");
    const loci = parseMarkers(text);
    loci.forEach((l, i) => {
      if (!l) return;
      const [x, y] = l.split("/");
      forbidden.add(l); // 180/184
      forbidden.add(`${PANEL_LOCI[i]},${x},${y}`); // SSR02,180,184
    });
    const rec = JSON.parse(readFileSync(join(s.offerDir, "record.json"), "utf8"));
    const bind = JSON.parse(readFileSync(join(s.offerDir, "binding.json"), "utf8"));
    forbidden.add(rec.fieldSet.fieldSecret);
    forbidden.add(rec.fieldSet.jsonDigest);
    forbidden.add(bind.salt);
    forbidden.add(bind.fieldSecret);
  }
  // The sample files have loci where the two differ; those are the other side's markers
  // that this side has never been given, so they must be in the list.
  assert.ok(forbidden.has("180/188") && forbidden.has("180/184"));
  assert.ok(forbidden.size > 40);

  // Everything that is not a private file: process output, relay output, offers, requests,
  // receipts (JSON and text), and each home's session log and key public files.
  const seen: [string, string][] = [
    ["a stdout", ra.out], ["a stderr", ra.err], ["b stdout", rb.out], ["b stderr", rb.err],
    ["relay", relayP!.log.join("\n")],
  ];
  for (const s of [a, b])
    for (const f of readdirSync(s.offerDir))
      if (f !== "record.json" && f !== "binding.json") seen.push([`${s.offerDir}/${f}`, readFileSync(join(s.offerDir, f), "utf8")]);
  for (const s of [a, b]) {
    seen.push([`${s.home}/sessions.log`, readFileSync(join(s.home, "sessions.log"), "utf8")]);
    seen.push([`${s.home}/labs.json`, readFileSync(join(s.home, "labs.json"), "utf8")]);
    for (const f of readdirSync(join(s.home, "keys"))) if (f.endsWith(".pub") || f.endsWith(".used")) seen.push([f, readFileSync(join(s.home, "keys", f), "utf8")]);
  }
  assert.ok(seen.length >= 12);
  for (const [where, text] of seen)
    for (const x of forbidden) assert.ok(!text.includes(x), `${where} contains something private: ${x.length > 12 ? `${x.slice(0, 6)}...` : x}`);
  // The private files are mode 0600 and hold the markers (so this test would notice if they were looked for in the wrong place).
  for (const s of [a, b]) {
    assert.equal(statSync(join(s.offerDir, "record.json")).mode & 0o777, 0o600);
    assert.ok(readFileSync(join(s.offerDir, "record.json"), "utf8").includes('"text":"'));
  }
  // Positive control: the scan above does find these strings where they really are.
  const bRecord = readFileSync(join(b.offerDir, "record.json"), "utf8");
  assert.ok(bRecord.includes("180/188") && bRecord.includes(JSON.parse(bRecord).fieldSet.fieldSecret));
  assert.ok(!bRecord.includes("180/184"), "b's own file has no 180/184 (that is a's)");
});

test("a tampered receipt does not verify", o, async () => {
  const a = await makeSide(join(SAMPLES, "reference.csv"));
  const b = await makeSide(join(SAMPLES, "same.csv"));
  await Promise.all([compare(a, b, relayP!.address, "same"), compare(b, a, relayP!.address, "same")]);
  const r = receiptOf(a);
  assert.equal(verifyReceipt(r).ok, true);
  const flipped = structuredClone(r);
  flipped.body.result.holds = false;
  assert.equal(verifyReceipt(flipped).ok, false);
  const flippedAnswer = structuredClone(r);
  flippedAnswer.body.answer = "no";
  assert.equal(verifyReceipt(flippedAnswer).ok, false);
  const wrongOpening = structuredClone(r);
  wrongOpening.opening.resultFieldSecret = "0".repeat(64);
  assert.equal(verifyReceipt(wrongOpening).ok, false);
  const noOpening = structuredClone(r);
  delete noOpening.opening;
  assert.equal(verifyReceipt(noOpening).ok, true, "a copy without the opening still checks the hash and sentence");
});

test("a file with too few loci read for the question is refused before anything is sent; with enough it still answers", o, async () => {
  const a = await makeSide(join(SAMPLES, "reference.csv"));
  const p = await makeSide(join(SAMPLES, "partial.csv"));
  const refused = await compare(p, a, relayP!.address, "same");
  assert.equal(refused.code, 1);
  assert.match(refused.err, /needs at least 16 loci read/);
  const [ra, rp] = await Promise.all([compare(a, p, relayP!.address, "different"), compare(p, a, relayP!.address, "different")]);
  assert.equal(answerOf(ra), "NO");
  assert.equal(answerOf(rp), "NO");
});

test("two sides that ask different questions never pair, and say so after the time limit", o, async () => {
  const a = await makeSide(join(SAMPLES, "reference.csv"));
  const b = await makeSide(join(SAMPLES, "same.csv"));
  const [ra, rb] = await Promise.all([compare(a, b, relayP!.address, "same", ["--timeout", "6"]), compare(b, a, relayP!.address, "different", ["--timeout", "6"])]);
  assert.notEqual(checkCodeOf(ra), checkCodeOf(rb), "the check codes differ, which is how the two people notice");
  assert.equal(answerOf(ra), undefined);
  assert.equal(answerOf(rb), undefined);
  assert.notEqual(ra.code, 0);
  assert.notEqual(rb.code, 0);
});

test("the marker file reader: order and case free, blanks are absent, bad files named by line and never echoed", () => {
  const rows = PANEL_LOCI.map((l, i) => `${l.toLowerCase()},${200 + i + 1},${200 + i}`).reverse().join("\n");
  const got = parseMarkers(`# a comment\nlocus,allele1,allele2\n${rows}\n`);
  assert.equal(got[0], "200/201");
  assert.equal(got[15], "215/216");
  assert.deepEqual(parseMarkers("SSR01,,\nSSR02,150/160\n").slice(0, 3), [null, "150/160", null]);
  for (const [text, line] of [
    ["SSR17,100,100", /line 1: the first cell/],
    ["SSR01,100,100\nSSR01,100,100", /line 2: SSR01 appears twice/],
    ["SSR01,100", /line 1: expected/],
    ["SSR01,0,100", /line 1: both allele sizes/],
    ["SSR01,100,",/line 1: both allele sizes/],
    ["SSR01,1024,1030", /line 1: (both allele sizes|allele sizes go up)/],
    ["SSR01,12a,100", /line 1: both allele sizes/],
  ] as const)
    assert.throws(() => parseMarkers(text), (e: Error) => line.test(e.message) && !e.message.includes("12a") && !e.message.includes("1030"));
});
