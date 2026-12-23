// Hand mutation, as a script: change one line of the reference code at a time (tools/mutants.ts), run the whole
// test suite against the changed copy, and report which changes the tests catch. It works on a COPY of this folder
// and of contract/src in a temporary directory; the working tree is never touched.
//
//   cd research/marker-panel
//   node --import ./register.mjs tools/mutate.ts              # every mutant, one at a time (about 20 minutes)
//   node --import ./register.mjs tools/mutate.ts --jobs 2     # two copies at once
//   node --import ./register.mjs tools/mutate.ts --only panel-kind-ssr,v-skew
//   node --import ./register.mjs tools/mutate.ts --list
//
// A mutant is KILLED when the suite fails (or hangs: it is stopped after four minutes, and that counts as killed) and
// SURVIVES when every test passes. A survivor is either an EQUIVALENT mutant (it cannot change behaviour; the reason is in
// tools/mutants.ts) or a hole in the tests. The script exits 1 if any survivor is not marked equivalent, and also if a
// mutant marked equivalent is killed (the mark is then stale). The last line prints the numbers the README quotes.
// SPDX-License-Identifier: Apache-2.0

import { spawn, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { MUTANTS, type Mutant } from "./mutants.ts";

const here = fileURLToPath(new URL("..", import.meta.url)); // research/marker-panel/
const contractSrc = fileURLToPath(new URL("../../../contract/src", import.meta.url));
const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const jobs = Math.max(1, Number(flag("--jobs") ?? 1));
const only = flag("--only")?.split(",");
const TIMEOUT_MS = 4 * 60 * 1000;

if (args.includes("--list")) {
  for (const m of MUTANTS) console.log(`${m.id}\t${m.file}${m.equivalent ? "\t(equivalent)" : ""}`);
  console.log(`${MUTANTS.length} mutants`);
  process.exit(0);
}

const chosen: Mutant[] = only ? MUTANTS.filter((m) => only.includes(m.id)) : MUTANTS;
if (only && chosen.length !== only.length) throw new Error(`no such mutant: ${only.filter((o) => !MUTANTS.some((m) => m.id === o)).join(", ")}`);

/** A copy of research/marker-panel (without tools and node_modules) and contract/src, laid out as in the repository. */
const makeCopy = (): { root: string; dir: string } => {
  const root = mkdtempSync(join(tmpdir(), "marker-panel-mutation-"));
  const dir = join(root, "research", "marker-panel");
  cpSync(here, dir, {
    recursive: true,
    filter: (src) => {
      const rel = relative(here, src).split("\\").join("/");
      return !(rel === "tools" || rel.startsWith("tools/") || rel === "node_modules" || rel.startsWith("node_modules/"));
    },
  });
  cpSync(contractSrc, join(root, "contract", "src"), { recursive: true });
  return { root, dir };
};

type Outcome = { id: string; killed: boolean; by?: string; timedOut?: boolean };

const runSuite = (dir: string): Promise<{ code: number | null; out: string; timedOut: boolean }> =>
  new Promise((resolve) => {
    const child = spawn(process.execPath, ["--import", "./register.mjs", "--test", "--test-concurrency=1", "test/*.test.ts"], { cwd: dir, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let timedOut = false;
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, TIMEOUT_MS);
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, out, timedOut });
    });
  });

// The suite must pass on the unchanged copy, or every "kill" would mean nothing.
{
  const { root, dir } = makeCopy();
  const base = spawnSync(process.execPath, ["--import", "./register.mjs", "--test", "--test-concurrency=1", "test/*.test.ts"], { cwd: dir, encoding: "utf8" });
  rmSync(root, { recursive: true, force: true });
  if (base.status !== 0) {
    console.error("the suite fails on the unchanged code; nothing to mutate");
    console.error(base.stdout.split("\n").filter((l) => l.startsWith("not ok")).join("\n"));
    process.exit(2);
  }
}

const results: Outcome[] = [];
const queue = [...chosen];
const worker = async (n: number): Promise<void> => {
  const { root, dir } = makeCopy();
  const original = new Map<string, string>();
  try {
    for (;;) {
      const m = queue.shift();
      if (!m) return;
      const path = join(dir, m.file);
      if (!original.has(m.file)) original.set(m.file, readFileSync(path, "utf8"));
      const text = original.get(m.file) as string;
      const parts = text.split(m.find);
      if (parts.length !== 2) throw new Error(`mutant ${m.id}: "${m.find.slice(0, 60)}" occurs ${parts.length - 1} times in ${m.file}, not once: the list must follow the code`);
      writeFileSync(path, parts.join(m.replace));
      const r = await runSuite(dir);
      writeFileSync(path, text);
      const killed = r.timedOut || r.code !== 0;
      const by = killed ? (r.out.split("\n").find((l) => l.startsWith("not ok")) ?? (r.timedOut ? "timed out" : "the run failed")).replace(/^not ok \d+ - /, "") : undefined;
      results.push({ id: m.id, killed, ...(by === undefined ? {} : { by }), ...(r.timedOut ? { timedOut: true } : {}) });
      console.log(`${killed ? "killed  " : "SURVIVED"} ${m.id}${killed ? `  (${by})` : ""}`);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
    void n;
  }
};
await Promise.all(Array.from({ length: jobs }, (_, i) => worker(i)));

const byId = new Map(MUTANTS.map((m) => [m.id, m]));
const survivors = results.filter((r) => !r.killed);
const explained = survivors.filter((r) => byId.get(r.id)?.equivalent);
const unexplained = survivors.filter((r) => !byId.get(r.id)?.equivalent);
const stale = results.filter((r) => r.killed && byId.get(r.id)?.equivalent);
console.log("");
for (const r of explained) console.log(`equivalent: ${r.id}: ${byId.get(r.id)?.equivalent}`);
for (const r of unexplained) console.log(`HOLE: ${r.id} survives and is not marked equivalent`);
for (const r of stale) console.log(`STALE: ${r.id} is marked equivalent but the tests kill it`);
console.log(`mutants: ${results.length}; killed: ${results.length - survivors.length}; survived: ${survivors.length} (equivalent: ${explained.length}, holes: ${unexplained.length})`);
process.exit(unexplained.length > 0 || stale.length > 0 ? 1 : 0);
