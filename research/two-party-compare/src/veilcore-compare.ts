// veilcore-compare: the command-line helper each side runs. RESEARCH DEMO: not for real
// breeders' markers, not audited. English only (a command-line research tool; nothing here
// is shown on veilcore.org).
//
//   veilcore-compare key   [--home DIR] [--for NAME]
//       Make (first time) and print this side's public key, for the request file. With
//       --for, a separate key for one request (keys/NAME.pem), so a relay that learns it
//       cannot link this side's requests to each other. `run` uses whichever key the request
//       names.
//   veilcore-compare run   --request R.json --record REC.json [--binding B.json]
//                          --relay HOST:PORT [--home DIR] [--timeout SECONDS]
//                          [--consent-different-comparison]
//       Answer one request with the other side. Prints one JSON line.
//   veilcore-compare relay --port N [--host 127.0.0.1]
//       Run a relay. It only forwards bytes (src/relay.ts says what it still sees). To be
//       reachable from other machines, --host 0.0.0.0.
//
// The home folder (default ~/.veilcore-compare) holds this side's key (key.pem), its list of
// laboratory keys it accepts (labs.json, a JSON array of keys), and its session log.
// The engine binary is named by VC2PC_EMP or --engine.
// SPDX-License-Identifier: Apache-2.0

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { empBuilt, empEngine } from "./engine-emp.ts";
import { sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import { identityFor, loadOrCreateIdentity, markUsed, namedKeyFile, wasUsed } from "./identity.ts";
import { loadContractAttest } from "./lab-check.ts";
import { runSession } from "./protocol.ts";
import { startRelay } from "./relay.ts";
import { type CompareRequest, refuseRequest, requestHash } from "./request.ts";
import { FileLog } from "./session-log.ts";
import { openTunnel } from "./tunnel.ts";

const BANNER = "veilcore-compare: RESEARCH DEMO. Not for real breeders' markers. Not audited.";

const { values: a, positionals } = parseArgs({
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
  },
});
const home = a.home ?? join(homedir(), ".veilcore-compare");
const out = (x: Record<string, unknown>) => console.log(JSON.stringify(x));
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
  const mine = identityFor(home, request);
  if (!mine) return { ok: false, reason: "this request does not name this side's key" };
  const { me, role, path: keyFile } = mine;
  const named = keyFile.startsWith(join(home, "keys"));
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

  const peerKey = role === "reference" ? request.candidateKey : request.referenceKey;
  // A key for one request: warn if it has been taken to a relay before, then mark it, before
  // connecting (a relay can capture it during the handshake even if this run then fails).
  if (named && wasUsed(keyFile)) console.error(`warning: the key in ${keyFile} has been taken to a relay before; a new --for name gives a new key`);
  if (named) markUsed(keyFile);
  let tunnel;
  try {
    tunnel = await openTunnel({ relay: a.relay ?? "", requestHash: requestHash(request), role, me, peerKey, timeoutMs });
  } catch (e) {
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
    });
    const why = await Promise.race([tunnel.closed, new Promise<undefined>((r) => setTimeout(() => r(undefined), 50))]);
    return {
      ...result,
      ...(result.ok ? {} : why && !result.reason.includes(why) ? { connection: why } : {}),
      role,
      wallMs: Date.now() - started,
      relayBytes: { sent: tunnel.wire.sent, received: tunnel.wire.received },
      helperPeakRssKb: process.resourceUsage().maxRSS,
    };
  } finally {
    clearTimeout(timer);
    tunnel.close();
  }
};

const main = async () => {
  const cmd = positionals[0];
  if (cmd === "key") {
    try {
      const existed = a.for !== undefined && existsSync(join(home, "keys", `${a.for}.pem`));
      const { publicKey } = loadOrCreateIdentity(home, a.for);
      // A key for one request should not be used for a second one: a relay that learns it
      // could link the two. Say so if this name's key has already been used in a session.
      const used = existed ? new FileLog(join(home, "sessions.log")).withKey(publicKey).length : 0;
      const marked = existed && a.for !== undefined && wasUsed(namedKeyFile(home, a.for));
      const warning = used
        ? `the key named ${a.for} was already used in ${used} session(s) in this side's log; a new name gives a new key`
        : marked
          ? `the key named ${a.for} has already been taken to a relay (a run that may have failed); a new name gives a new key`
          : undefined;
      if (warning) console.error(`warning: ${warning}`);
      out({ ok: true, publicKey, home, ...(a.for ? { for: a.for } : {}), ...(warning ? { warning } : {}) });
    } catch (e) {
      out({ ok: false, reason: (e as Error).message });
      process.exit(1);
    }
  } else if (cmd === "relay") {
    const port = Number(a.port ?? "0");
    const r = await startRelay({ port, host: a.host, log: (l) => console.error(l) });
    console.error(`relay listening on ${a.host}:${r.port}`);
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
