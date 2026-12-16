// Two processes, two made-up records: the reference holder and the candidate holder each
// load only their own file. `npm run demo`.
// SPDX-License-Identifier: Apache-2.0

import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { FieldSetFile } from "../../../contract/src/field-schema.ts";
import { commitmentHex, distinctCandidate, reference } from "./fixtures.ts";

const here = new URL(".", import.meta.url).pathname;

/** Run both sides as separate processes; resolves with each side's JSON line. */
export const runTwoProcesses = async (
  ref: FieldSetFile,
  cand: FieldSetFile,
  op: "atLeast" | "atMost",
  n: number,
  port = 4170 + Math.floor(Math.random() * 500),
): Promise<Record<string, unknown>[]> => {
  const dir = mkdtempSync(join(tmpdir(), "vc-2pc-"));
  try {
    const rf = join(dir, "reference.json");
    const cf = join(dir, "candidate.json");
    writeFileSync(rf, JSON.stringify(ref));
    writeFileSync(cf, JSON.stringify(cand));
    const side = (role: string, file: string, peer: string) =>
      new Promise<Record<string, unknown>>((resolve, reject) => {
        const p = spawn(
          process.execPath,
          ["--import", join(here, "..", "register.mjs"), join(here, "cli.ts"),
            "--role", role, "--port", String(port), "--file", file,
            "--peer-record", peer, "--op", op, "--n", String(n)],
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
    return await Promise.all([
      side("reference", rf, commitmentHex(cand)),
      side("candidate", cf, commitmentHex(ref)),
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const [r, c] = await runTwoProcesses(reference(), distinctCandidate(), "atLeast", 3);
  console.log(JSON.stringify({ reference: r, candidate: c }, null, 2));
}
