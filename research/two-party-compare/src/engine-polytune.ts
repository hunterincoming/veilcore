// Runs the comparison circuit under Polytune (engine/, a small Rust program), one process
// per side. Polytune implements authenticated garbling (Wang, Ranellucci and Katz 2017,
// "Global-Scale Secure Multiparty Computation") and states security against malicious
// parties. It is alpha software and NOT audited; nor is the wrapper in engine/.
//
// The side's input bits go to the engine on its standard input, never on its command line.
// SPDX-License-Identifier: Apache-2.0

import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { bristolLines } from "./circuit.ts";
import { type Engine, type EngineContext, Refused, SHAPES, json, parse } from "./engine.ts";

export const ENGINE_BIN =
  process.env.VC2PC_ENGINE ?? fileURLToPath(new URL("../engine/target/release/vc2pc-engine", import.meta.url));

/** Whether the engine has been built (`cargo build --release` in engine/). */
export const engineBuilt = (): boolean => existsSync(ENGINE_BIN);

export type EngineStats = {
  andGates?: number;
  loadMs?: number;
  runMs?: number;
  bytesSent?: number;
  bytesReceived?: number;
  messagesSent?: number;
  peakRssKb?: number;
};

export type EngineRun =
  | ({ ok: true; output: Uint8Array } & EngineStats)
  | ({ ok: false; error: string } & EngineStats);

export type EngineArgs = {
  /** 0 holds the circuit's first input block (the reference record), 1 the second. */
  party: 0 | 1;
  /** The party that evaluates. It learns the output first. */
  evaluator: 0 | 1;
  session: string;
  /** The circuit as a Bristol Fashion file. Both engines hash it and compare. */
  circuitPath: string;
  bits: Uint8Array;
  listen?: number;
  connect?: string;
  /** Test only: extra arguments (`--tamper ...`, `--trace`). */
  extra?: string[];
  stderr?: (text: string) => void;
  timeoutMs?: number;
};

export const runEngine = (a: EngineArgs): Promise<EngineRun> =>
  new Promise((resolve) => {
    const args = ["--party", String(a.party), "--eval", String(a.evaluator), "--session", a.session, "--circuit", a.circuitPath];
    if (a.listen !== undefined) args.push("--listen", String(a.listen));
    else args.push("--connect", a.connect ?? "");
    const p = spawn(ENGINE_BIN, [...args, ...(a.extra ?? [])], { stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => {
      err += d;
      a.stderr?.(String(d));
    });
    p.on("error", (e) => resolve({ ok: false, error: `the engine did not start: ${e.message}` }));
    // An engine left waiting on a peer that went away is stopped (this process only, by handle).
    const timer = setTimeout(() => p.kill(), a.timeoutMs ?? 15 * 60_000);
    p.on("close", () => clearTimeout(timer));
    p.on("close", () => {
      try {
        const j = JSON.parse(out.trim().split("\n").pop() ?? "");
        if (j.ok === true && typeof j.output === "string" && /^[01]+$/.test(j.output))
          resolve({ ...j, ok: true, output: Uint8Array.from(j.output, (ch: string) => (ch === "1" ? 1 : 0)) });
        else resolve({ ...j, ok: false, error: String(j.error ?? "the engine gave no output") });
      } catch {
        resolve({ ok: false, error: `the engine stopped without a result${err ? `: ${err.trim().split("\n").pop()}` : ""}` });
      }
    });
    p.stdin.end(Array.from(a.bits).join(""));
  });

// ───────────────────────────────────────────── as an Engine for protocol.ts


/** Polytune's commit, as pinned in engine/Cargo.toml and engine/Cargo.lock. */
export const POLYTUNE_REV = "0c34fe71d6ccd8819c597ab966a012dac1fbe35d";
export const POLYTUNE_ENGINE_ID = `polytune@${POLYTUNE_REV} via vc2pc-engine/v1 (authenticated garbling; not audited)`;

const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const s = createServer();
    s.on("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address() as { port: number };
      s.close(() => resolve(port));
    });
  });

/**
 * The two engine processes talk over their own TCP connection on this machine's loopback
 * (a research set-up: both sides on one host, or tunnelled). The engines first compare a
 * hash of the session id, the circuit id and who evaluates, and stop if it differs.
 *
 * The side with the first look is Polytune's evaluator: in its output step the evaluator
 * receives the other side's output shares before it sends its own, so it learns the answer
 * first and could stop there.
 */
export const polytuneEngine = (test: { extra?: string[] } = {}): Engine => ({
  id: POLYTUNE_ENGINE_ID,
  async compute(ctx: EngineContext): Promise<Uint8Array> {
    if (!engineBuilt()) throw new Refused("the Polytune engine is not built (cargo build --release in engine/)");
    const dir = mkdtempSync(join(tmpdir(), "vc-2pc-engine-"));
    try {
      const circuitPath = join(dir, "circuit.txt");
      let batch: string[] = [];
      writeFileSync(circuitPath, "");
      for (const line of bristolLines(ctx.circuit)) {
        batch.push(line);
        if (batch.length === 65536) {
          appendFileSync(circuitPath, `${batch.join("\n")}\n`);
          batch = [];
        }
      }
      if (batch.length) appendFileSync(circuitPath, `${batch.join("\n")}\n`);
      ctx.lap("engine-circuit-file");
      const common = {
        party: (ctx.role === "reference" ? 0 : 1) as 0 | 1,
        evaluator: (ctx.firstLook === "reference" ? 0 : 1) as 0 | 1,
        session: ctx.session,
        circuitPath,
        bits: ctx.bits,
        extra: test.extra,
      };
      let run: EngineRun;
      if (ctx.role === "reference") {
        const port = await freePort();
        const started = runEngine({ ...common, listen: port });
        ctx.ch.send("engine", json({ port }));
        run = await started;
      } else {
        const port = parse(await ctx.ch.recv("engine"), SHAPES.engine).port;
        if (!Number.isInteger(port) || (port as number) < 1024 || (port as number) > 65535)
          throw new Refused("the other side sent a malformed engine address");
        run = await runEngine({ ...common, connect: `127.0.0.1:${port}` });
      }
      const { ok: _ok, ...stats } = run as Record<string, unknown>;
      delete stats.output;
      Object.assign(ctx.stats, stats);
      ctx.lap("engine");
      if (!run.ok) throw new Refused(`the engine stopped without an answer (${run.error})`);
      return run.output;
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
});
