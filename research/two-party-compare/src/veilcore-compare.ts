// veilcore-compare: the command-line helper each side runs. RESEARCH DEMO: not for real
// breeders' markers, not audited. English only (a command-line research tool; nothing here
// is shown on veilcore.org).
//
//   veilcore-compare key   [--home DIR] [--for NAME | --long-term]
//       Make a key and print its public key, for the request file. By default a new key for
//       one request (keys/NAME.pem, a fresh name each time), so a relay that learns it cannot
//       link this side's requests to each other. --for NAME names it (the same name gives the
//       same key). --long-term prints this home's one long-term key (key.pem) instead, which
//       a relay can use to link requests. Asks for a passphrase to encrypt a new key.
//       [--passphrase-file PATH | --passphrase-fd N]: read the passphrase from a file only
//       its owner can read, or from an open file descriptor, instead of asking (also for run).
//   veilcore-compare run   --request R.json --record REC.json [--binding B.json]
//                          --relay HOST:PORT [--home DIR] [--timeout SECONDS]
//                          [--consent-different-comparison] [--long-term-key]
//                          [--query-limit N] [--peer-limit N] [--no-query-limit]
//       Answer one request with the other side. Prints one JSON line. Uses whichever of this
//       home's keys the request names; it refuses the long-term key unless --long-term-key.
//       Asks for the key's passphrase. It keeps this home's count of questions (query-ledger.ts):
//       20 with the same markers and 3 with the same other record by default, then it refuses
//       before anything is sent. --query-limit and --peer-limit change the numbers.
//       --no-query-limit turns the counting OFF for this run: it BYPASSES the limit (and the
//       run is not counted). For tests; do not use it to answer someone else's requests.
//   veilcore-compare relay --port N [--host 127.0.0.1] [--max-connections N]
//       Run a relay. It only forwards bytes (src/relay.ts says what it still sees). To be
//       reachable from other machines, --host 0.0.0.0. --port 0 takes any free port.
//       --max-connections (16 to 1,000,000) overrides the limit worked out from the
//       open-file limit (relay.ts relayLimits).
//
// The home folder (default ~/.veilcore-compare) holds this side's keys (keys/NAME.pem, and
// key.pem if a long-term key was made), its list of laboratory keys it accepts (labs.json, a
// JSON array of keys), and its session log. Key files are encrypted with a passphrase
// (identity.ts), which comes from a prompt, a file, a file descriptor or VC2PC_KEY_PASSPHRASE,
// never from the command line (passphrase.ts says which is best). The engine binary is named by VC2PC_EMP or --engine.
// SPDX-License-Identifier: Apache-2.0

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { empBuilt, empEngine } from "./engine-emp.ts";
import { sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import { PASSPHRASE_ENV, ensureKeyFile, identitiesFor, keysWithoutPub, loadFound, longTermPublicKey, warnIfOpen, markUsed, namedKeyFile, newKeyName, wasUsed } from "./identity.ts";
import { getPassphrase, setPassphraseSource } from "./passphrase.ts";
import { loadContractAttest } from "./lab-check.ts";
import { runSession } from "./protocol.ts";
import { buildReceipt, checkSignature, signBodyHash } from "./receipt.ts";
import { openFileLimit, startRelay } from "./relay.ts";
import { type CompareRequest, refuseRequest, requestHash } from "./request.ts";
import { safeJson } from "./safe-json.ts";
import { FileLog } from "./session-log.ts";
import { lociOf } from "./binding.ts";
import { OWN_LIMIT, PEER_LIMIT, QueryLedger } from "./query-ledger.ts";
import { openTunnel } from "./tunnel.ts";

const BANNER = "veilcore-compare: RESEARCH DEMO. Not for real breeders' markers. Not audited.";

const parseCommandLine = () =>
  parseArgs({
  allowPositionals: true,
  options: {
    home: { type: "string" },
    for: { type: "string" },
    request: { type: "string" },
    record: { type: "string" },
    binding: { type: "string" },
    relay: { type: "string" },
    timeout: { type: "string", default: "300" },
    engine: { type: "string" },
    port: { type: "string" },
    host: { type: "string", default: "127.0.0.1" },
    "consent-different-comparison": { type: "boolean", default: false },
    "long-term": { type: "boolean", default: false },
    "long-term-key": { type: "boolean", default: false },
    "query-limit": { type: "string" },
    "peer-limit": { type: "string" },
    "no-query-limit": { type: "boolean", default: false },
    "passphrase-file": { type: "string" },
    "passphrase-fd": { type: "string" },
    "max-connections": { type: "string" },
  },
});
let parsed;
try {
  parsed = parseCommandLine();
} catch (e) {
  // A bad option (an unknown one, or a value that looks like an option, such as --port -1):
  // the usual JSON line, not a stack trace.
  console.log(safeJson({ ok: false, reason: (e as Error).message.split("\n")[0] }));
  process.exit(2);
}
const { values: a, positionals } = parsed;
const home = a.home ?? join(homedir(), ".veilcore-compare");
setPassphraseSource({ file: a["passphrase-file"], fd: a["passphrase-fd"] === undefined ? undefined : /^[0-9]{1,6}$/.test(a["passphrase-fd"]) ? Number(a["passphrase-fd"]) : Number.NaN });
const out = (x: Record<string, unknown>) => console.log(safeJson(x));
const readJson = (path: string | undefined, what: string): unknown => {
  if (!path) throw new Error(`--${what} is required`);
  return JSON.parse(readFileSync(path, "utf8"));
};

const run = async (): Promise<Record<string, unknown>> => {
  console.error(BANNER);
  const started = Date.now();
  const request = readJson(a.request, "request") as CompareRequest;
  if (!request || typeof request !== "object") return { ok: false, reason: "the request file is not a request" };
  const record = readJson(a.record, "record") as { fieldSet?: unknown; labProof?: unknown };
  // The whole request is checked before anything else, and before any connection: a request
  // with a missing or invalid key for either side is refused here.
  let slots: number;
  try {
    slots = sealFieldSetFile(record.fieldSet as never).terms.comparable.filter(Boolean).length;
  } catch {
    return { ok: false, reason: "the record file does not hold a sealed field set" };
  }
  const refused = refuseRequest(request, slots);
  if (refused) return { ok: false, reason: `the request is refused: ${refused}` };
  warnIfOpen(home);
  // A key file whose public key cannot be read without its passphrase (encrypted, .pub
  // missing) could be either side's key; going ahead could run this side with the other's.
  const unknown = keysWithoutPub(home);
  if (unknown.length)
    return { ok: false, reason: `${unknown.join(", ")} ${unknown.length === 1 ? "is an encrypted key without its .pub" : "are encrypted keys without their .pub"}, so this run cannot tell whose key it is; rebuild the .pub with: veilcore-compare key --for NAME (it asks for the passphrase), or move the file out of the home folder` };
  const candidates = identitiesFor(home, request);
  if (!candidates.length) return { ok: false, reason: "this request does not name this side's key" };
  const found = candidates[0];
  const { role } = found;
  // One home folder holding keys for both sides of a request cannot say which side it is.
  if (candidates.some((f) => f.role !== role))
    return { ok: false, reason: "this home folder holds keys for both sides of this request; run each side with its own --home" };
  // A key for one request is the default. The long-term key links every request it is used
  // for (a relay can learn it), so it is used only when asked for.
  if (found.longTerm && !a["long-term-key"])
    return { ok: false, role, reason: "the request names this side's long-term key (key.pem), which lets a relay link this request with others made with it; make a key for this request (veilcore-compare key) and put that in the request, or pass --long-term-key to use it anyway" };
  if (found.longTerm) console.error(`warning: using the long-term key ${found.path}: a relay that learns it can link this request with others made with it`);
  const binding = a.binding ? readJson(a.binding, "binding") : undefined;
  const labsPath = join(home, "labs.json");
  const labAllowList = existsSync(labsPath) ? (JSON.parse(readFileSync(labsPath, "utf8")) as string[]) : [];
  if (!Array.isArray(labAllowList) || labAllowList.some((k) => typeof k !== "string")) return { ok: false, reason: "labs.json is a JSON array of laboratory keys" };
  const attest = await loadContractAttest();
  if (!attest) return { ok: false, reason: "the laboratory signature check needs the repository installed and the claims contract compiled" };
  if (a.engine) process.env.VC2PC_EMP = a.engine;
  if (!empBuilt()) return { ok: false, reason: "name a built emp-ag engine binary with VC2PC_EMP or --engine" };
  const timeoutMs = Number(a.timeout) * 1000;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return { ok: false, reason: "--timeout is a number of seconds" };

  // Load the first file that really holds the named key. Several files can claim it (their
  // .pub files say so); one that turns out to hold another key, or cannot be read, is
  // skipped and named, and the next is tried. The passphrase is asked for once.
  let me;
  let keyFile = found.path;
  let passphrase: string | undefined;
  const failures: string[] = [];
  try {
    for (const f of candidates) {
      if (f.role !== role || f.longTerm !== found.longTerm) continue; // the checks above were for this role and kind
      try {
        if (f.encrypted && passphrase === undefined) passphrase = await getPassphrase(f.path);
        me = loadFound(f, { passphrase: f.encrypted ? passphrase : undefined });
        keyFile = f.path;
        break;
      } catch (e) {
        failures.push((e as Error).message);
        if (candidates.length > 1) console.error(`warning: skipped ${f.path}: ${(e as Error).message}`);
      }
    }
    // To tell whether the loaded key is a copy of the long-term key.pem, key.pem itself is
    // read. If it is encrypted and no passphrase was needed so far (an unencrypted key was
    // loaded), a passphrase from a file, a descriptor or the environment is used; the helper
    // does not stop to ask for one just for this check, and warns below that it was skipped.
    if (me && passphrase === undefined && longTermPublicKey(home) === "unknown") {
      try {
        passphrase = await getPassphrase(join(home, "key.pem"), false, false);
      } catch {
        // none to be had: the warning below says what could not be checked
      }
    }
  } finally {
    delete process.env[PASSPHRASE_ENV]; // the engine process must not inherit it
  }
  if (!me) return { ok: false, role, reason: failures.join("; ") };
  // The long-term check again, now from the keys themselves: the loaded key against key.pem
  // decrypted (key.pem.pub and file names are only hints, and can be wrong or missing).
  const ltKey = longTermPublicKey(home, passphrase);
  const isLongTerm = found.longTerm || ltKey === me.publicKey;
  if (isLongTerm && !a["long-term-key"])
    return { ok: false, role, reason: `the key in ${keyFile} is this side's long-term key (the same key as key.pem), which lets a relay link this request with others made with it; make a key for this request (veilcore-compare key), or pass --long-term-key to use it anyway` };
  if (ltKey === "unknown")
    console.error(`warning: key.pem is encrypted under another passphrase, so this run could not check that ${keyFile} is not a copy of it`);
  // The question count (query-ledger.ts), here so that a direct `veilcore-compare run` is counted too.
  const whole = (v: string | undefined, dflt: number, flag: string): number => {
    if (v === undefined) return dflt;
    if (!/^[0-9]{1,4}$/.test(v)) throw new Error(`${flag} is a whole number`);
    return Number(v);
  };
  const ownLimit = whole(a["query-limit"], OWN_LIMIT, "--query-limit");
  const peerLimit = whole(a["peer-limit"], PEER_LIMIT, "--peer-limit");
  const sessionLog = new FileLog(join(home, "sessions.log"));
  const ledger = a["no-query-limit"] ? undefined : new QueryLedger(home);
  const ledgerTag = ledger?.tag(lociOf(record.fieldSet as never));
  const peerRecord = role === "reference" ? request.candidate : request.reference;
  const sessionsBefore = sessionLog.withKey(me.publicKey).length;
  if (ledger && ledgerTag) {
    const limited = ledger.reserve(ledgerTag, peerRecord, ownLimit, peerLimit);
    if (limited) return { ok: false, role, reason: `${limited}; nothing was sent` };
  } else console.error("warning: --no-query-limit: this run is not counted and the limit is not applied");
  // Counted before anything runs, and given back if no session started (the other side never came).
  const refund = () => {
    if (ledger && ledgerTag && sessionLog.withKey(me.publicKey).length === sessionsBefore) ledger.refund(ledgerTag, peerRecord);
  };
  const peerKey = role === "reference" ? request.candidateKey : request.referenceKey;
  // A key for one request: warn if it has been taken to a relay before, then mark it, before
  // connecting (a relay can capture it during the handshake even if this run then fails).
  if (!isLongTerm && wasUsed(keyFile)) console.error(`warning: the key in ${keyFile} has been taken to a relay before; make a new key for each request (veilcore-compare key)`);
  if (!isLongTerm) markUsed(keyFile);
  let tunnel;
  try {
    tunnel = await openTunnel({ relay: a.relay ?? "", requestHash: requestHash(request), role, me, peerKey, timeoutMs });
  } catch (e) {
    refund();
    return { ok: false, role, reason: (e as Error).message };
  }
  const timer = setTimeout(() => tunnel.abort("the comparison did not finish in time"), timeoutMs);
  try {
    const result = await runSession(tunnel, {
      role,
      own: record.fieldSet as never,
      ownLabProof: record.labProof as never,
      ownBinding: binding as never,
      request,
      labAllowList,
      verifyLab: attest.verify,
      log: new FileLog(join(home, "sessions.log")),
      ownKey: me.publicKey,
      engine: empEngine(),
      consentToDifferentComparison: a["consent-different-comparison"],
      // Both sides sign the receipt's body hash with their one-request keys and swap signatures.
      cosign: {
        sign: (r) => signBodyHash(buildReceipt(r.result, r.resultCommitment, r.resultFieldSecret, { referenceKey: request.referenceKey, candidateKey: request.candidateKey }).bodyHash, me.keyPem),
        check: (r, sig) => checkSignature(buildReceipt(r.result, r.resultCommitment, r.resultFieldSecret, { referenceKey: request.referenceKey, candidateKey: request.candidateKey }).bodyHash, sig, peerKey),
      },
    });
    const receiptSignatures: Record<string, string> | undefined = result.ok
      ? { ...(result.ownReceiptSignature ? { [role]: result.ownReceiptSignature } : {}), ...(result.peerReceiptSignature ? { [role === "reference" ? "candidate" : "reference"]: result.peerReceiptSignature } : {}) }
      : undefined;
    const why = await Promise.race([tunnel.closed, new Promise<undefined>((r) => setTimeout(() => r(undefined), 50))]);
    return {
      ...result,
      ...(receiptSignatures ? { receiptSignatures } : {}),
      ...(result.ok ? {} : why && !result.reason.includes(why) ? { connection: why } : {}),
      role,
      wallMs: Date.now() - started,
      relayBytes: { sent: tunnel.wire.sent, received: tunnel.wire.received },
      helperPeakRssKb: process.resourceUsage().maxRSS,
    };
  } finally {
    clearTimeout(timer);
    tunnel.close();
    refund();
  }
};

const main = async () => {
  const cmd = positionals[0];
  if (cmd === "key") {
    try {
      if (a.for !== undefined && a["long-term"]) throw new Error("--for and --long-term are two different keys; give one");
      // The default is a new key for one request.
      const name = a["long-term"] ? undefined : (a.for ?? newKeyName());
      const target = name === undefined ? join(home, "key.pem") : namedKeyFile(home, name); // refuses a bad name first
      const isNew = !existsSync(target);
      // A new key, or an existing encrypted one whose .pub is missing (rebuilt from the key).
      const rebuild = !isNew && keysWithoutPub(home).includes(target);
      const passphrase = isNew ? await getPassphrase(`the new key ${target}`, true) : rebuild ? await getPassphrase(target) : undefined;
      const { path, publicKey } = ensureKeyFile(home, name, () => passphrase);
      warnIfOpen(home);
      // A key for one request should not be used for a second one: a relay that learns it
      // could link the two. Say so if this name's key has already been used.
      const used = !isNew ? new FileLog(join(home, "sessions.log")).withKey(publicKey).length : 0;
      const marked = !isNew && name !== undefined && wasUsed(path);
      const warning = name === undefined
        ? "this is the long-term key: a relay that learns it can link every request it is used for, and run refuses it without --long-term-key"
        : used
          ? `the key named ${name} was already used in ${used} session(s) in this side's log; a new key (veilcore-compare key) is better`
          : marked
            ? `the key named ${name} has already been taken to a relay (a run that may have failed); a new key (veilcore-compare key) is better`
            : undefined;
      if (warning) console.error(`warning: ${warning}`);
      out({ ok: true, publicKey, home, file: path, ...(name !== undefined ? { for: name } : { longTerm: true }), ...(warning ? { warning } : {}) });
    } catch (e) {
      out({ ok: false, reason: (e as Error).message });
      process.exit(1);
    }
  } else if (cmd === "relay") {
    const fail = (reason: string): never => {
      out({ ok: false, reason });
      process.exit(1);
    };
    // An empty or blank --host would make Node listen on every interface: refused. The
    // default stays 127.0.0.1.
    if (!a.host || !a.host.trim() || /\s/.test(a.host)) return fail("--host is an address to listen on, such as 127.0.0.1 (the default) or 0.0.0.0");
    // Plain digits only: no sign, spaces, hex, exponent or empty value.
    const whole = (v: string | undefined) => (v !== undefined && /^[0-9]{1,9}$/.test(v) ? Number(v) : undefined);
    const port = a.port === undefined ? 0 : whole(a.port);
    if (port === undefined || port > 65535) return fail("--port is a whole number from 1 to 65535 (or 0 for any free port)");
    const maxConnections = a["max-connections"] === undefined ? undefined : whole(a["max-connections"]);
    if (a["max-connections"] !== undefined && (maxConnections === undefined || maxConnections < 16 || maxConnections > 1_000_000))
      return fail("--max-connections is a whole number from 16 to 1,000,000");
    const files = openFileLimit();
    if (maxConnections !== undefined && files !== undefined && maxConnections > files - 64)
      console.error(`warning: --max-connections ${maxConnections} is more than the open-file limit (${files}) allows; past that, new connections are dropped without the "relay is full" reply`);
    let r;
    try {
      r = await startRelay({ port, host: a.host, log: (l) => console.error(l), maxConnections });
    } catch (e) {
      return fail(`the relay did not start: ${(e as Error).message}`);
    }
    console.error(`relay listening on ${a.host}:${r.port}`);
    const L = r.limits;
    console.error(`limits: ${L.maxConnections} connections and ${L.maxWaiting} waiting in all; per IPv4 address or IPv6 /64 ${L.maxPerAddress} and ${L.maxWaitingPerAddress} waiting; per IPv6 /48 ${L.maxPerBlock} and ${L.maxWaitingPerBlock} waiting`);
    if (maxConnections === undefined && L.maxConnections < 8192)
      console.error(`the open-file limit (${r.openFiles ?? "unknown"}) caps this relay at ${L.maxConnections} connections; raise the hard limit (ulimit -Hn) or set --max-connections`);
    out({ relay: `${a.host}:${r.port}` });
  } else if (cmd === "run") {
    let res: Record<string, unknown>;
    try {
      res = await run();
    } catch (e) {
      res = { ok: false, reason: `the helper stopped: ${(e as Error).message}` };
    }
    out(res);
    process.exit(res.ok ? 0 : 1);
  } else {
    console.error("usage: veilcore-compare key | run | relay  (see the top of src/veilcore-compare.ts)");
    process.exit(2);
  }
};

await main();
