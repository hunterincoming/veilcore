// veilcore-demo: "compare genetics with a friend" for two people on two computers.
// RESEARCH DEMO. Not for real breeders' markers, not audited, not part of veilcore.org.
// It wraps the helper (veilcore-compare.ts): same engine, same relay, same checks. What it
// adds is a plain marker file in, a short offer to swap, and a receipt out.
//
//   veilcore-demo offer   --markers FILE [--home DIR] [--passphrase-file PATH]
//       Makes a one-request key and a private record from your marker file, signed by the
//       DEMO laboratory key (a public key anyone can use: it proves nothing about the
//       markers). Prints a short OFFER CODE with no marker in it. Send it to the other side.
//   veilcore-demo compare --offer FOLDER --theirs CODE-OR-FILE --relay HOST:PORT
//                         --question same|different [--home DIR] [--timeout S] [--passphrase-file PATH]
//       Builds the same request on both sides from the two offers and the question, prints a
//       CHECK CODE (both sides must see the same one), runs the comparison, and writes a
//       receipt. Custom question: --op atLeast|atMost --n N --min-present M.
//   veilcore-demo verify  --receipt FILE [--record PRIVATE-RECORD-FILE]
//   veilcore-demo relay   [--port N] [--host ADDR]      (the helper's relay; handled by bin/veilcore-demo)
// SPDX-License-Identifier: Apache-2.0

import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { canonicalise, type FieldSetFile, sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import { type BindingStatement, bindingOf, bindingRecordFile, lociOf, packAlleles } from "./binding.ts";
import type { Comparison } from "./compare-circuit.ts";
import { empBuilt } from "./engine-emp.ts";
import { PANEL_SCHEMA, exampleLab } from "./fixtures.ts";
import { ensureKeyFile, isPublicKeyHex, newKeyName, warnIfOpen } from "./identity.ts";
import { loadContractAttest } from "./lab-check.ts";
import { PANEL_LOCI, parseMarkers, presentCount } from "./markers.ts";
import { getPassphrase, setPassphraseSource } from "./passphrase.ts";
import { buildReceipt, receiptText, verifyReceipt } from "./receipt.ts";
import { type CompareRequest, REQUEST_TYPE, refuseRequest, requestHash } from "./request.ts";
import type { CompareResult } from "./result-record.ts";

const here = new URL(".", import.meta.url).pathname;
const HELPER = join(here, "veilcore-compare.ts");
const REGISTER = join(here, "..", "register.mjs");
const BANNER = "veilcore-demo: RESEARCH DEMO. Not for real breeders' markers. Not audited.";
/** The demo laboratory. Its key comes from this public label, so ANYONE can sign as it. */
export const DEMO_LAB_LABEL = "veilcore two-party DEMO laboratory (public key: signs nothing true)";
const OFFER_PREFIX = "vc2pc1.";

const QUESTIONS: Record<string, { comparison: Comparison; minPresent: number; words: string }> = {
  same: { comparison: { op: "atMost", n: 0 }, minPresent: 16, words: "identical at all 16 loci" },
  different: { comparison: { op: "atLeast", n: 3 }, minPresent: 12, words: "different at 3 or more loci (12 or more loci read on both sides)" },
};

const parsed = (() => {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        markers: { type: "string" },
        home: { type: "string" },
        offer: { type: "string" },
        theirs: { type: "string" },
        relay: { type: "string" },
        question: { type: "string" },
        op: { type: "string" },
        n: { type: "string" },
        "min-present": { type: "string" },
        timeout: { type: "string", default: "300" },
        receipt: { type: "string" },
        record: { type: "string" },
        port: { type: "string" },
        host: { type: "string" },
        "passphrase-file": { type: "string" },
        "consent-different-comparison": { type: "boolean", default: false },
      },
    });
  } catch (e) {
    console.error(`${(e as Error).message.split("\n")[0]}`);
    process.exit(2);
  }
})();
const { values: a, positionals } = parsed;
const home = resolve(a.home ?? join(homedir(), ".veilcore-compare"));
setPassphraseSource({ file: a["passphrase-file"] });

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");
const fail = (msg: string): never => {
  console.error(`\nstopped: ${msg}`);
  process.exit(1);
};
const writePrivate = (path: string, text: string) => {
  writeFileSync(path, text, { mode: 0o600 });
  chmodSync(path, 0o600);
};

type Offer = { type: "veilcore/research/two-party-offer/v1"; record: string; key: string; schemaId: string };
const offerCode = (o: Offer) => OFFER_PREFIX + Buffer.from(JSON.stringify({ r: o.record, k: o.key, s: o.schemaId })).toString("base64url");
const HEX64 = /^[0-9a-f]{64}$/;
const readOffer = (codeOrFile: string): Offer => {
  let text = codeOrFile.trim();
  if (!text.startsWith(OFFER_PREFIX) && existsSync(text)) text = readFileSync(text, "utf8").trim();
  const line = text.split(/\s+/).find((w) => w.startsWith(OFFER_PREFIX));
  if (!line) return fail("that is not an offer code (it starts with vc2pc1.)");
  try {
    const j = JSON.parse(Buffer.from(line.slice(OFFER_PREFIX.length), "base64url").toString("utf8")) as Record<string, unknown>;
    if (Object.keys(j).sort().join() !== "k,r,s" || typeof j.r !== "string" || typeof j.s !== "string" || !HEX64.test(j.r) || !HEX64.test(j.s) || !isPublicKeyHex(j.k)) throw new Error("bad");
    return { type: "veilcore/research/two-party-offer/v1", record: j.r, key: j.k as string, schemaId: j.s };
  } catch {
    return fail("that offer code is damaged; copy it again, all of it");
  }
};

const needInstall = async () => {
  if (!(await loadContractAttest()))
    fail("the laboratory signature check is missing: run `npm ci` at the repository's root and compile the claims contract (see README, 'Try it with a friend in 10 minutes', step 1)");
};

const offer = async () => {
  if (!a.markers) return fail("--markers FILE is required (a CSV of your markers; see samples/)");
  let loci: (string | null)[];
  try {
    loci = parseMarkers(readFileSync(a.markers, "utf8"));
  } catch (e) {
    return fail(`${a.markers}: ${(e as Error).message}`);
  }
  await needInstall();
  const attest = (await loadContractAttest())!;
  const lab = exampleLab(attest, DEMO_LAB_LABEL);
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const passphrase = await getPassphrase("the new key for this comparison", true);
  const { publicKey } = ensureKeyFile(home, newKeyName(), () => passphrase);
  warnIfOpen(home);
  const fieldSet: FieldSetFile = {
    schema: PANEL_SCHEMA,
    values: loci.map((l) => (l === null ? null : { text: l })),
    fieldSecret: randomBytes(32).toString("hex"),
    jsonDigest: randomBytes(32).toString("hex"),
  };
  const sealed = sealFieldSetFile(fieldSet);
  const record = hex(sealed.commitment);
  const alleleBits = 10;
  const salt = randomBytes(15);
  const statement: BindingStatement = {
    loci: 16,
    alleleBits,
    record,
    binding: hex(bindingOf(packAlleles(lociOf(fieldSet), { loci: 16, alleleBits }), salt)),
    schemaId: hex(sealed.schemaId),
  };
  const bindingFieldSecret = randomBytes(32).toString("hex");
  const binding = { statement, fieldSecret: bindingFieldSecret, salt: salt.toString("hex"), labProof: lab.sign(bindingRecordFile(statement, bindingFieldSecret)) };
  const dir = join(home, "offers", record.slice(0, 12));
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  writePrivate(join(dir, "record.json"), JSON.stringify({ fieldSet, labProof: lab.sign(fieldSet) }));
  writePrivate(join(dir, "binding.json"), JSON.stringify(binding));
  const o: Offer = { type: "veilcore/research/two-party-offer/v1", record, key: publicKey, schemaId: hex(sealed.schemaId) };
  writeFileSync(join(dir, "offer.json"), JSON.stringify(o));
  // The helper accepts only laboratory keys on this side's own list.
  const labsPath = join(home, "labs.json");
  const labs: string[] = existsSync(labsPath) ? (JSON.parse(readFileSync(labsPath, "utf8")) as string[]) : [];
  if (!labs.includes(lab.id)) writePrivate(labsPath, JSON.stringify([...labs, lab.id]));
  console.log(`${BANNER}\n`);
  console.log(`Read ${presentCount(loci)} of ${PANEL_LOCI.length} loci from your file. Nothing has left this computer.`);
  console.log(`Your private files (they hold your markers; do not send them): ${dir}`);
  console.log(`\nSend the other side this OFFER CODE (it holds no marker):\n\n${offerCode(o)}\n`);
  console.log(`Then run:  veilcore-demo compare --offer ${dir} --theirs <their code> --relay <host:port> --question same`);
};

const findOffer = (): string => {
  if (a.offer) return resolve(a.offer);
  const d = join(home, "offers");
  const all = existsSync(d) ? readdirSync(d) : [];
  if (all.length === 1) return join(d, all[0]);
  return fail(all.length ? "there is more than one offer in this home folder; name one with --offer FOLDER" : "no offer found: run `veilcore-demo offer --markers FILE` first");
};

const compare = async () => {
  if (!a.theirs) return fail("--theirs CODE (the other side's offer code, or a file holding it) is required");
  if (!a.relay) return fail("--relay HOST:PORT is required (the relay both sides can reach; see README step 3)");
  await needInstall();
  if (!empBuilt()) return fail("the engine is not found: build it with `sh install-engine.sh` and `export VC2PC_EMP=<the path it prints>` (README step 2)");
  const dir = findOffer();
  if (!existsSync(join(dir, "offer.json"))) return fail(`${dir} is not an offer folder (no offer.json)`);
  const own = JSON.parse(readFileSync(join(dir, "offer.json"), "utf8")) as Offer;
  const theirs = readOffer(a.theirs);
  if (own.schemaId !== theirs.schemaId) return fail("the two sides used different panels");
  if (own.record === theirs.record || own.key === theirs.key) return fail("that is your own offer code; ask the other side for theirs");

  let comparison: Comparison;
  let minPresent: number;
  let words: string;
  if (a.question) {
    const q = QUESTIONS[a.question];
    if (!q) return fail(`--question is one of: ${Object.keys(QUESTIONS).join(", ")} (or use --op, --n and --min-present)`);
    ({ comparison, minPresent, words } = q);
  } else if (a.op && a.n !== undefined && a["min-present"] !== undefined) {
    comparison = { op: a.op as Comparison["op"], n: Number(a.n) };
    minPresent = Number(a["min-present"]);
    words = `${a.op === "atMost" ? "at most" : "at least"} ${a.n} of 16 loci differ (at least ${a["min-present"]} read on both sides)`;
  } else return fail("say which question: --question same|different, or --op atLeast|atMost --n N --min-present M");

  const [ref, cand] = own.key < theirs.key ? [own, theirs] : [theirs, own];
  const request: CompareRequest = {
    type: REQUEST_TYPE,
    reference: ref.record,
    candidate: cand.record,
    schemaId: own.schemaId,
    comparison,
    minPresent,
    binding: "lab-binding/v1",
    firstLook: "candidate",
    referenceKey: ref.key,
    candidateKey: cand.key,
    requester: "veilcore-demo (two parties; self-stated, not checked)",
    nonce: sha(canonicalise({ ref: ref.record, cand: cand.record, rk: ref.key, ck: cand.key, comparison, minPresent })),
  };
  const refused = refuseRequest(request, 16);
  if (refused) return fail(`that question is refused: ${refused}`);
  const record = JSON.parse(readFileSync(join(dir, "record.json"), "utf8")) as { fieldSet: FieldSetFile };
  if (presentCount(lociOf(record.fieldSet)) < minPresent)
    return fail(`this question needs at least ${minPresent} loci read on both sides, and your file has fewer; nothing was sent`);
  const rh = requestHash(request);
  const code = `${rh.slice(0, 4)}-${rh.slice(4, 8)}`;
  const requestPath = join(dir, `request-${rh.slice(0, 8)}.json`);
  writeFileSync(requestPath, JSON.stringify(request));
  console.log(`${BANNER}\n`);
  console.log(`Question: are the two records ${words}?`);
  console.log(`CHECK CODE ${code}: the other side must see exactly this code. If theirs differs, stop (Ctrl-C): you asked different questions or used different offers.`);
  console.log(`You are the ${own.key === ref.key ? "reference" : "candidate"} side. Waiting for the other side (up to ${a.timeout} s) ...\n`);

  const args = ["--import", REGISTER, HELPER, "run", "--request", requestPath, "--record", join(dir, "record.json"), "--binding", join(dir, "binding.json"), "--relay", a.relay, "--home", home, "--timeout", a.timeout as string];
  if (a["passphrase-file"]) args.push("--passphrase-file", a["passphrase-file"]);
  if (a["consent-different-comparison"]) args.push("--consent-different-comparison");
  const { out, code: exit } = await new Promise<{ out: string; code: number | null }>((res) => {
    const p = spawn(process.execPath, args, { stdio: ["inherit", "pipe", "inherit"], env: process.env });
    let o = "";
    p.stdout.on("data", (d) => (o += d));
    p.on("close", (c) => res({ out: o, code: c }));
  });
  let r: Record<string, unknown>;
  try {
    r = JSON.parse(out.trim().split("\n").pop() ?? "");
  } catch {
    return fail("the helper gave no answer");
  }
  if (!r.ok) {
    console.log(`\nNO RESULT: ${String(r.reason)}`);
    if (String(r.reason).includes("no result")) console.log("(No result means the values did not match the committed records, or too few markers were read on both sides. It cannot say which, or whose. Nothing about either side's markers was learned.)");
    process.exit(exit || 1);
  }
  const result = r.result as CompareResult;
  const ranAt = new Date().toISOString();
  const receipt = buildReceipt(result, String(r.resultCommitment), String(r.resultFieldSecret), {
    ranAt,
    clock: "this computer's clock; nobody checked it",
    role: String(r.role),
    ownRecord: own.record,
  });
  const base = join(dir, `receipt-${rh.slice(0, 8)}`);
  writeFileSync(`${base}.json`, JSON.stringify(receipt, null, 2));
  writeFileSync(`${base}.txt`, receiptText(receipt, `${base}.json`));
  console.log(`\nRESULT: ${receipt.body.answer.toUpperCase()}`);
  console.log(receipt.body.sentence);
  console.log(`\nReceipt (plain):   ${base}.txt`);
  console.log(`Receipt (JSON):    ${base}.json`);
  console.log(`Receipt hash:      ${receipt.bodyHash}   (the other side's receipt has the same hash)`);
  console.log("This is a research demo: see 'What is NOT proven' in the receipt.");
};

const verify = () => {
  if (!a.receipt) return fail("--receipt FILE is required");
  let rec: FieldSetFile | undefined;
  if (a.record) {
    const j = JSON.parse(readFileSync(a.record, "utf8")) as { fieldSet?: FieldSetFile };
    rec = j.fieldSet;
    if (!rec) return fail("--record is a private record.json made by `offer`");
  }
  const v = verifyReceipt(JSON.parse(readFileSync(a.receipt, "utf8")), rec);
  for (const c of v.checks) console.log(`${c.ok ? "ok  " : "FAIL"}  ${c.name}${c.note ? ` (${c.note})` : ""}`);
  console.log(v.ok ? "\nThe receipt is consistent. This does not make it signed, dated or audited." : "\nThe receipt does NOT check out.");
  process.exit(v.ok ? 0 : 1);
};

const cmd = positionals[0];
if (cmd === "offer") await offer();
else if (cmd === "compare") await compare();
else if (cmd === "verify") verify();
else if (cmd === "relay") fail("run the relay through bin/veilcore-demo relay (the shell wrapper)");
else {
  console.error("usage: veilcore-demo offer | compare | verify | relay   (see the top of src/friend.ts, or README 'Try it with a friend in 10 minutes')");
  process.exit(2);
}
