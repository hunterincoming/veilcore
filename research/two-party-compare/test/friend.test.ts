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
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { empBuilt } from "../src/engine-emp.ts";
import { PANEL_LOCI, parseMarkers } from "../src/markers.ts";
import { generateKeyPairSync } from "node:crypto";
import { sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import { resultFile } from "../src/result-record.ts";
import { buildReceipt, signBodyHash, verifyReceipt } from "../src/receipt.ts";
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
const makeSide = async (markersFile: string, sameHome?: string): Promise<Side> => {
  const id = n++;
  const home = sameHome ?? join(dir, `side-${id}`, "home");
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

const makeSideInHome = (markersFile: string, home: string) => makeSide(markersFile, home);

const compare = (me: Side, other: Side, relay: string, question: string, extra: string[] = []) =>
  sh(["compare", "--offer", me.offerDir, "--theirs", other.code, "--relay", relay, "--question", question, "--home", me.home, "--passphrase-file", me.pass, "--timeout", "60", ...extra]);

const answerOf = (r: Run) => /^RESULT: (YES|NO)$/m.exec(r.out)?.[1];
const checkCodeOf = (r: Run) => /CHECK CODE (\S+)\s/.exec(r.out)?.[1];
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
        const rf = join(s.offerDir, readdirSync(s.offerDir).find((x) => /^receipt-.*\.json$/.test(x))!);
        const v = await sh(["verify", "--receipt", rf, "--record", join(s.offerDir, "record.json")]);
        assert.equal(v.code, 3, "without --offers: consistent, but the parties are unconfirmed (exit 3, not 0)");
        assert.match(v.out, /PARTIES UNCONFIRMED/);
        assert.doesNotMatch(v.out, /Everything listed above was checked and holds/);
        const vo = await sh(["verify", "--receipt", rf, "--record", join(s.offerDir, "record.json"), "--offers", a.code, "--offers", b.code]);
        assert.equal(vo.code, 0, vo.out);
        assert.doesNotMatch(vo.out, /UNCONFIRMED/);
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
  assert.equal(verifyReceipt(noOpening).ok, true, "a copy without the opening still checks the hash, the sentence and both signatures");
  assert.ok(r.signatures.reference && r.signatures.candidate, "the receipt is signed by both parties");
  const oneSig = structuredClone(r);
  delete oneSig.signatures.candidate;
  assert.equal(verifyReceipt(oneSig).ok, false, "a receipt signed by one party only is refused");
  const noSig = structuredClone(r);
  delete noSig.signatures;
  assert.equal(verifyReceipt(noSig).ok, false);
  const swapped = structuredClone(r);
  [swapped.signatures.reference, swapped.signatures.candidate] = [r.signatures.candidate, r.signatures.reference];
  assert.equal(verifyReceipt(swapped).ok, false, "each signature must match its own party's key");
});

test("the forged receipt from the review (written from the two public commitments, opposite answer) is refused, and verify says what it cannot show", o, async () => {
  const a = await makeSide(join(SAMPLES, "reference.csv"));
  const b = await makeSide(join(SAMPLES, "different.csv"));
  await Promise.all([compare(a, b, relayP!.address, "same"), compare(b, a, relayP!.address, "same")]);
  const real = receiptOf(a);
  assert.equal(real.body.answer, "no");
  // The forger knows only the public values: the two commitments and the keys (all in the offer codes).
  const forgedBody = structuredClone(real.body);
  forgedBody.result.holds = true;
  forgedBody.result.session = "ab".repeat(32);
  // the forger picks its own opening secret and computes the matching commitment
  const fakeCommitment = Buffer.from(sealFieldSetFile(resultFile(forgedBody.result, "11".repeat(32))).commitment).toString("hex");
  const base = buildReceipt(forgedBody.result, fakeCommitment, "11".repeat(32), forgedBody.parties);
  // Unsigned: refused.
  assert.equal(verifyReceipt(base).ok, false);
  assert.equal(verifyReceipt(base).checks.filter((c) => !c.ok).length >= 2, true, "both missing signatures are named");
  // Signed with the forger's own keys, put in place of the real parties' keys: internally consistent...
  const fa = generateKeyPairSync("ed25519");
  const fb = generateKeyPairSync("ed25519");
  const hexKey = (k: typeof fa) => k.publicKey.export({ type: "spki", format: "der" }).toString("hex");
  const pem = (k: typeof fa) => k.privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const mine = buildReceipt(forgedBody.result, fakeCommitment, "11".repeat(32), { referenceKey: hexKey(fa), candidateKey: hexKey(fb) });
  mine.signatures = { reference: signBodyHash(mine.bodyHash, pem(fa)), candidate: signBodyHash(mine.bodyHash, pem(fb)) };
  assert.equal(verifyReceipt(mine).ok, true, JSON.stringify(verifyReceipt(mine).checks.filter((c) => !c.ok)));
  // ...but the real parties' offers (record and key) do not match it.
  const offerOf = (s: Side) => JSON.parse(readFileSync(join(s.offerDir, "offer.json"), "utf8"));
  assert.equal(verifyReceipt(mine, undefined, [offerOf(a)]).ok, false, "the victim's own offer is not a party named in the forged receipt");
  assert.equal(verifyReceipt(real, undefined, [offerOf(a), offerOf(b)]).ok, true, "the real receipt matches both real offers");
  // The command's own words.
  const dir2 = mkdtempSync(join(tmpdir(), "vc-forged-"));
  writeFileSync(join(dir2, "forged.json"), JSON.stringify(base));
  const v = await sh(["verify", "--receipt", join(dir2, "forged.json"), "--record", join(a.offerDir, "record.json")]);
  assert.equal(v.code, 1, v.out);
  assert.match(v.out, /cannot check: that the answer was really computed/);
  assert.match(v.out, /FAILED .*signed this receipt/);
  assert.doesNotMatch(v.out, /recomputed from the body/);
  assert.doesNotMatch(v.out, /consistent\. This does not/);
  const good = await sh(["verify", "--receipt", join(a.offerDir, readdirSync(a.offerDir).find((x) => /^receipt-.*\.json$/.test(x))!)]);
  assert.equal(good.code, 3, good.out);
  assert.match(good.out, /PARTIES UNCONFIRMED/);
  assert.match(good.out, /only shows that two keys signed this text/);
  const goodFile = join(a.offerDir, readdirSync(a.offerDir).find((x) => /^receipt-.*\.json$/.test(x))!);
  const bothOffers = await sh(["verify", "--receipt", goodFile, "--offers", a.code, "--offers", b.code]);
  assert.equal(bothOffers.code, 0, bothOffers.out);
  assert.match(bothOffers.out, /does NOT show the answer was computed/);
  const oneOffer = await sh(["verify", "--receipt", goodFile, "--offers", a.code]);
  assert.equal(oneOffer.code, 1, "one offer leaves the other party unchecked: refused");
  const sameTwice = await sh(["verify", "--receipt", goodFile, "--offers", a.code, "--offers", a.code]);
  assert.equal(sameTwice.code, 1, sameTwice.out);
  // The review's forgery (attacker's own keys, opposite answer, both signed), no --offers: NOT a clean pass.
  const forgedSigned = join(dir2, "forged-signed.json");
  writeFileSync(forgedSigned, JSON.stringify(mine));
  const fs1 = await sh(["verify", "--receipt", forgedSigned, "--record", join(a.offerDir, "record.json")]);
  assert.equal(fs1.code, 3, fs1.out);
  assert.match(fs1.out, /PARTIES UNCONFIRMED/);
  assert.doesNotMatch(fs1.out, /Everything listed above was checked/);
  assert.doesNotMatch(fs1.out, /checked\s+the (reference|candidate) party signed/, "the lines say a KEY named as the party signed");
  const fs2 = await sh(["verify", "--receipt", forgedSigned, "--offers", a.code, "--offers", b.code]);
  assert.equal(fs2.code, 1, "with the real offers the forgery is refused");
  assert.doesNotMatch(good.out, /^ok /m, "no plain ok lines");
  rmSync(dir2, { recursive: true, force: true });
});

test("mistakes give one plain line, never a stack trace", o, async () => {
  const bad = (r: Run) => assert.doesNotMatch(r.err + r.out, /at (file|node):|\.ts:\d+|node_modules/, r.err);
  const pf = join(dir, "short-pass");
  writeFileSync(pf, "short", { mode: 0o600 });
  const home = join(dir, "short-home");
  const r1 = await sh(["offer", "--markers", join(SAMPLES, "reference.csv"), "--home", home, "--passphrase-file", pf]);
  assert.equal(r1.code, 1);
  assert.match(r1.err, /at least 8 characters/);
  bad(r1);
  assert.throws(() => statSync(home), "no empty home folder is left behind");
  const a = await makeSide(join(SAMPLES, "reference.csv"));
  const b = await makeSide(join(SAMPLES, "same.csv"));
  const r2 = await compare(a, b, relayP!.address, "x");
  assert.equal(r2.code, 1);
  bad(r2);
  const r3 = await sh(["compare", "--offer", a.offerDir, "--theirs", b.code, "--relay", relayP!.address, "--op", "atLeast", "--n", "abc", "--min-present", "12", "--home", a.home, "--passphrase-file", a.pass]);
  assert.equal(r3.code, 1);
  assert.match(r3.err, /--n is a whole number/);
  bad(r3);
});

test("local refusals come at once, before waiting: a different question for the same pair, and the query limits", o, async () => {
  const a = await makeSide(join(SAMPLES, "reference.csv"));
  const b = await makeSide(join(SAMPLES, "same.csv"));
  const [r1, r2] = await Promise.all([compare(a, b, relayP!.address, "same"), compare(b, a, relayP!.address, "same")]);
  assert.equal(answerOf(r1), "YES");
  assert.equal(answerOf(r2), "YES");
  const t0 = Date.now();
  const diff = await compare(a, b, relayP!.address, "different");
  assert.ok(Date.now() - t0 < 20_000, "refused without waiting for the other side");
  assert.equal(diff.code, 1);
  assert.match(diff.err, /different question/);
  assert.match(diff.err, /--consent-different-comparison/);
  assert.match(diff.err, /nothing was sent/);
  // The per-markers limit: this side has now run once; a limit of 1 refuses a second comparison with anyone.
  const c = await makeSide(join(SAMPLES, "different.csv"));
  const lim = await compare(a, c, relayP!.address, "same", ["--query-limit", "1"]);
  assert.equal(lim.code, 1);
  assert.match(lim.err, /already been used in 1 comparisons/);
  assert.match(lim.err, /--query-limit/);
  // The same markers offered again (a new record) are still counted.
  const a2 = await makeSideInHome(join(SAMPLES, "reference.csv"), a.home);
  const lim2 = await compare(a2, c, relayP!.address, "same", ["--query-limit", "1"]);
  assert.equal(lim2.code, 1);
  assert.match(lim2.err, /already been used in 1 comparisons/);
  // A peer record already compared 3 times.
  const lim3 = await compare(a, b, relayP!.address, "same", ["--peer-limit", "1"]);
  assert.equal(lim3.code, 1);
  assert.match(lim3.err, /this other record has already been compared/);
});

test("the helper run directly goes through the same question limit; only --no-query-limit skips it", o, async () => {
  const a = await makeSide(join(SAMPLES, "reference.csv"));
  const b = await makeSide(join(SAMPLES, "same.csv"));
  const [r1, r2] = await Promise.all([compare(a, b, relayP!.address, "same"), compare(b, a, relayP!.address, "same")]);
  assert.equal(answerOf(r1), "YES");
  assert.equal(answerOf(r2), "YES");
  const ledgerOf = (s: Side) => JSON.parse(readFileSync(join(s.home, "query-ledger.json"), "utf8")) as { own: Record<string, number>; peers: Record<string, number> };
  assert.deepEqual(Object.values(ledgerOf(a).own), [1], "one comparison is counted once (not by both commands)");
  const reqFile = join(a.offerDir, readdirSync(a.offerDir).find((x) => /^request-.*\.json$/.test(x))!);
  const HELPER = join(dirname(BIN), "veilcore-compare");
  const direct = (extra: string[]) =>
    new Promise<Run>((resolve) => {
      const p = spawn(HELPER, ["run", "--request", reqFile, "--record", join(a.offerDir, "record.json"), "--binding", join(a.offerDir, "binding.json"), "--relay", relayP!.address, "--home", a.home, "--passphrase-file", a.pass, "--timeout", "4", ...extra], { stdio: ["ignore", "pipe", "pipe"] });
      let out = "";
      let err = "";
      p.stdout.on("data", (d) => (out += d));
      p.stderr.on("data", (d) => (err += d));
      p.on("close", (code) => resolve({ code, out, err }));
    });
  const lim = await direct(["--query-limit", "1"]);
  assert.equal(lim.code, 1);
  assert.match(lim.out, /already been used in 1 comparisons.*nothing was sent/);
  const peer = await direct(["--peer-limit", "1"]);
  assert.match(peer.out, /this other record has already been compared/);
  assert.deepEqual(Object.values(ledgerOf(a).own), [1], "a refusal is not counted");
  const bypass = await direct(["--query-limit", "1", "--no-query-limit"]);
  assert.doesNotMatch(bypass.out, /already been used/, "the explicit flag bypasses the limit");
  assert.match(bypass.err, /--no-query-limit: this run is not counted/);
  assert.deepEqual(Object.values(ledgerOf(a).own), [1], "a bypassed run is not counted");
  // A run that never found the other side is given back.
  const again = await direct(["--query-limit", "5", "--peer-limit", "5"]);
  assert.equal(again.code, 1);
  assert.deepEqual(Object.values(ledgerOf(a).own), [1], "no session started, so the count was given back");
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
