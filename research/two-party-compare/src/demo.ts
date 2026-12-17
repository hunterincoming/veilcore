// Two processes, two made-up records: the reference holder and the candidate holder each
// load only their own file. `npm run demo`.
// SPDX-License-Identifier: Apache-2.0

import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { FieldSetFile } from "../../../contract/src/field-schema.ts";
import { distinctCandidate, exampleLab, reference, requestFor } from "./fixtures.ts";
import { type LabProof, loadContractAttest } from "./lab-check.ts";
import type { CompareRequest } from "./request.ts";

const here = new URL(".", import.meta.url).pathname;

/** Run both sides as separate processes; resolves with each side's JSON line. */
export const runTwoProcesses = async (
  ref: { file: FieldSetFile; lab: LabProof },
  cand: { file: FieldSetFile; lab: LabProof },
  request: CompareRequest,
  allow: string[],
  port = 4170 + Math.floor(Math.random() * 500),
  engine: "emp-ag" | "polytune" | "prototype-semi-honest" = "emp-ag",
): Promise<Record<string, unknown>[]> => {
  const dir = mkdtempSync(join(tmpdir(), "vc-2pc-"));
  try {
    const w = (name: string, v: unknown) => {
      const p = join(dir, name);
      writeFileSync(p, JSON.stringify(v));
      return p;
    };
    const rq = w("request.json", request);
    const al = w("labs.json", allow);
    const side = (role: string, s: { file: FieldSetFile; lab: LabProof }) =>
      new Promise<Record<string, unknown>>((resolve, reject) => {
        const p = spawn(
          process.execPath,
          ["--import", join(here, "..", "register.mjs"), join(here, "cli.ts"),
            "--role", role, "--port", String(port),
            "--file", w(`${role}.json`, s.file), "--lab-proof", w(`${role}-lab.json`, s.lab),
            "--request", rq, "--allow", al, "--log", join(dir, `${role}-sessions.log`), "--engine", engine],
          { stdio: ["ignore", "pipe", "inherit"] },
        );
        let out = "";
        p.stdout.on("data", (d) => (out += d));
        p.on("close", (code) => {
          try {
            if (code !== 0) throw new Error(`${role} exited with ${code}`);
            resolve(JSON.parse(out.trim().split("\n").pop() as string));
          } catch (e) {
            reject(e);
          }
        });
      });
    return await Promise.all([side("reference", ref), side("candidate", cand)]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const attest = await loadContractAttest();
  if (!attest) throw new Error("the demo needs the repo installed and the claims contract compiled");
  const lab = exampleLab(attest);
  const [ref, cand] = [reference(), distinctCandidate()];
  const [r, c] = await runTwoProcesses(
    { file: ref, lab: lab.sign(ref) },
    { file: cand, lab: lab.sign(cand) },
    requestFor(ref, cand, { op: "atLeast", n: 3 }),
    [lab.id],
  );
  console.log(JSON.stringify({ reference: r, candidate: c }, null, 2));
}
