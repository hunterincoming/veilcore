// The research demo with the helper: a relay and two helpers, three separate processes,
// made-up records and a made-up laboratory. `npm run demo:relay`. RESEARCH DEMO: not for
// real breeders' markers, not audited.
//
// The functions below are also what test/relay.test.ts uses.
// SPDX-License-Identifier: Apache-2.0

import { type ChildProcess, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { FieldSetFile } from "../../../contract/src/field-schema.ts";
import type { Comparison } from "./compare-circuit.ts";
import { distinctCandidate, exampleLab, reference, requestFor } from "./fixtures.ts";
import { loadOrCreateIdentity } from "./identity.ts";
import { loadContractAttest } from "./lab-check.ts";

const here = new URL(".", import.meta.url).pathname;
const CLI = join(here, "veilcore-compare.ts");
const REGISTER = join(here, "..", "register.mjs");

export type Side = { home: string; record: string; binding: string };
export type DemoFiles = { dir: string; request: string; reference: Side; candidate: Side };

/** Two homes (each with its own key and list of laboratories), records, bindings, a request. */
export const writeDemo = async (
  dir: string,
  o: { ref?: FieldSetFile; cand?: FieldSetFile; comparison?: Comparison; binding?: "leaves" | "lab-binding/v1"; minPresent?: number; keyName?: string } = {},
): Promise<DemoFiles> => {
  const attest = await loadContractAttest();
  if (!attest) throw new Error("needs the repository installed and the claims contract compiled");
  const lab = exampleLab(attest);
  const ref = o.ref ?? reference();
  const cand = o.cand ?? distinctCandidate();
  const side = (name: string, f: FieldSetFile): Side & { publicKey: string } => {
    const home = join(dir, name);
    mkdirSync(home, { recursive: true });
    const { publicKey } = loadOrCreateIdentity(home, o.keyName);
    writeFileSync(join(home, "labs.json"), JSON.stringify([lab.id]));
    const record = join(dir, `${name}-record.json`);
    writeFileSync(record, JSON.stringify({ fieldSet: f, labProof: lab.sign(f) }));
    const binding = join(dir, `${name}-binding.json`);
    writeFileSync(binding, JSON.stringify(lab.bind(f)));
    return { home, record, binding, publicKey };
  };
  const r = side("reference", ref);
  const c = side("candidate", cand);
  const request = join(dir, "request.json");
  writeFileSync(
    request,
    JSON.stringify(
      requestFor(ref, cand, o.comparison ?? { op: "atLeast", n: 3 }, {
        binding: o.binding ?? "lab-binding/v1",
        referenceKey: r.publicKey,
        candidateKey: c.publicKey,
        ...(o.minPresent ? { minPresent: o.minPresent } : {}),
      }),
    ),
  );
  return { dir, request, reference: r, candidate: c };
};

/** Start the command-line relay as its own process. */
export const startRelayProcess = (): Promise<{ address: string; proc: ChildProcess; log: string[] }> =>
  new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, ["--import", REGISTER, CLI, "relay", "--port", "0"], { stdio: ["ignore", "pipe", "pipe"] });
    const log: string[] = [];
    proc.stderr.on("data", (d) => log.push(...String(d).trim().split("\n")));
    let out = "";
    proc.stdout.on("data", (d) => {
      out += d;
      const line = out.split("\n").find((l) => l.startsWith("{"));
      if (line) resolve({ address: JSON.parse(line).relay, proc, log });
    });
    proc.on("error", reject);
    proc.on("close", () => reject(new Error("the relay exited")));
  });

/** One helper as its own process. Resolves with its JSON line. */
export const runHelper = (
  f: DemoFiles,
  role: "reference" | "candidate",
  relay: string,
  o: { timeoutS?: number; home?: string; useBinding?: boolean } = {},
): Promise<Record<string, unknown>> =>
  new Promise((resolve) => {
    const s = f[role];
    const args = ["--import", REGISTER, CLI, "run", "--request", f.request, "--record", s.record, "--relay", relay, "--home", o.home ?? s.home, "--timeout", String(o.timeoutS ?? 60)];
    if (o.useBinding !== false) args.push("--binding", s.binding);
    const proc = spawn(process.execPath, args, { stdio: ["ignore", "pipe", "pipe"] });
    // A helper that outlives its own timeout by half a minute is stopped (this process only).
    const guard = setTimeout(() => proc.kill("SIGKILL"), ((o.timeoutS ?? 60) + 30) * 1000);
    let out = "";
    let err = "";
    proc.stdout.on("data", (d) => (out += d));
    proc.stderr.on("data", (d) => (err += d));
    proc.on("close", (code) => {
      clearTimeout(guard);
      try {
        resolve({ ...JSON.parse(out.trim().split("\n").pop() ?? ""), exitCode: code });
      } catch {
        resolve({ ok: false, reason: `no output (${err.trim().split("\n").pop() ?? ""})`, exitCode: code });
      }
    });
  });

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = mkdtempSync(join(tmpdir(), "vc-compare-demo-"));
  try {
    const files = await writeDemo(dir);
    const relay = await startRelayProcess();
    const [r, c] = await Promise.all([runHelper(files, "reference", relay.address), runHelper(files, "candidate", relay.address)]);
    relay.proc.kill();
    console.log(JSON.stringify({ reference: r, candidate: c, relayLog: relay.log }, null, 2));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
