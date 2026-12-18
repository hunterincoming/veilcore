// Runs the comparison circuit under emp-ag (engine-emp/, a small C++ program built outside
// this repository at pinned commits), one process per side. emp-ag is authenticated garbling
// by a co-author of the protocol; its README calls it an "AI-assisted rewrite, not yet
// audited". The wrapper in engine-emp/ is not reviewed either.
//
// The reference side runs emp-ag's garbler (party 2), the candidate side its evaluator
// (party 1). The outputs are opened to the request's first-look side first, then to the
// other. The side's input bits go to the engine on standard input.
// SPDX-License-Identifier: Apache-2.0

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bristolLines } from "./circuit.ts";
import { type Engine, type EngineContext, Refused, SHAPES, json, parse } from "./engine.ts";
import type { Tunnel } from "./tunnel.ts";

/** The commits engine-emp/README.md says to build from. */
export const EMP_COMMITS = {
  "emp-ag": "2f7c1e903e1cc86149a89e20d3ac0e5df378d616",
  "emp-ot": "5215f259f9fddac0f05f98b858ec056fa5d8d6e9",
  "emp-tool": "a86af26cce26081565f66f76508a75358c6d54ba",
};
export const EMP_ENGINE_ID =
  `emp-ag@${EMP_COMMITS["emp-ag"]} (emp-ot@${EMP_COMMITS["emp-ot"].slice(0, 12)}, emp-tool@${EMP_COMMITS["emp-tool"].slice(0, 12)}) ` +
  "via vc2pc-emp/v1 (authenticated garbling; not audited)";

/** The engine binary, from VC2PC_EMP (read when used). */
export const empBin = (): string => process.env.VC2PC_EMP ?? "";
/** Whether a built engine-emp binary was named in VC2PC_EMP. */
export const empBuilt = (): boolean => empBin() !== "" && existsSync(empBin());

export type EmpRun = { ok: boolean; output?: string; error?: string } & Record<string, unknown>;

export type EmpArgs = {
  /** emp-ag's party: 1 evaluates, 2 garbles. */
  party: 1 | 2;
  /**
   * Either: listen on 127.0.0.1:port + party and dial 127.0.0.1:port + (the other party)
   * (tests and the two-process demo only); or: dial a local bridge (tunnel.ts) and listen on nothing.
   */
  port?: number;
  bridge?: { port: number; token: string };
  circuitPath: string;
  /** 32 hex characters, bound into emp-ag's session id. */
  sessionId: string;
  firstLook: 1 | 2;
  bits: Uint8Array;
  /** Test only: another binary, and extra environment for it. */
  bin?: string;
  env?: Record<string, string>;
  timeoutMs?: number;
  stderr?: (text: string) => void;
};

export const runEmp = (a: EmpArgs): Promise<EmpRun> =>
  new Promise((resolve) => {
    const proc = spawn(
      a.bin ?? empBin(),
      [String(a.party), ...(a.bridge ? ["--connect-local", String(a.bridge.port)] : ["--port", String(a.port)]), "--first", "2", "--circuit", a.circuitPath, "--session", a.sessionId, "--first-look", String(a.firstLook)],
      { stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, ...(a.env ?? {}) } },
    );
    let out = "";
    let err = "";
    proc.stdout.on("data", (d) => (out += d));
    proc.stderr.on("data", (d) => {
      err += d;
      a.stderr?.(String(d));
    });
    proc.on("error", (e) => resolve({ ok: false, error: `the engine did not start: ${e.message}` }));
    let killed = false;
    // A process left waiting on a peer that went away is stopped (this process only).
    const timer = setTimeout(() => {
      killed = true;
      proc.kill();
    }, a.timeoutMs ?? 10 * 60_000);
    proc.on("close", () => {
      clearTimeout(timer);
      try {
        const j = JSON.parse(out.trim());
        if (j.ok === true && (typeof j.output !== "string" || !/^[01]+$/.test(j.output))) throw new Error("no output");
        resolve(j);
      } catch {
        const last = (err.trim().split("\n").pop() ?? "").replace(/ at \/.*$/, "");
        resolve({ ok: false, error: killed ? "killed after waiting" : last || "stopped without a result" });
      }
    });
    proc.stdin.end(`${a.bridge ? `${a.bridge.token}\n` : ""}${Array.from(a.bits).join("")}\n`);
  });

/** A base port whose +1 and +2 are free on loopback right now. */
const freeBase = async (): Promise<number> => {
  const free = (port: number) =>
    new Promise<boolean>((resolve) => {
      const s = createServer();
      s.once("error", () => resolve(false));
      s.listen(port, "127.0.0.1", () => s.close(() => resolve(true)));
    });
  for (let i = 0; i < 200; i++) {
    const base = 20000 + Math.floor(Math.random() * 20000);
    if ((await free(base + 1)) && (await free(base + 2))) return base;
  }
  throw new Refused("no free port for the engine");
};

/** The 16 bytes both engines must agree on: the session, the exact circuit, who looks first. */
export const empSessionId = (session: string, circuitId: string, firstLook: string): string =>
  createHash("sha256").update(`veilcore:2pc:engine:emp-ag:v1\0${session}\0${circuitId}\0${firstLook}`).digest("hex").slice(0, 32);

export const empEngine = (): Engine => ({
  id: EMP_ENGINE_ID,
  async compute(ctx: EngineContext): Promise<Uint8Array> {
    if (!empBuilt()) throw new Refused("the emp-ag engine is not built (engine-emp/README.md; set VC2PC_EMP)");
    const dir = mkdtempSync(join(tmpdir(), "vc-2pc-emp-"));
    try {
      const circuitPath = join(dir, "circuit.txt");
      writeFileSync(circuitPath, "");
      let batch: string[] = [];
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
        circuitPath,
        sessionId: empSessionId(ctx.session, ctx.circuitId, ctx.firstLook),
        firstLook: (ctx.firstLook === "reference" ? 2 : 1) as 1 | 2,
        bits: ctx.bits,
      };
      let run: EmpRun;
      const tunnel = ctx.ch as Partial<Tunnel>;
      if (tunnel.engineBridge) {
        // Over the encrypted connection between the helpers: nothing listens on a network.
        const bridge = await tunnel.engineBridge();
        try {
          run = await runEmp({ ...common, party: ctx.role === "reference" ? 2 : 1, bridge });
        } finally {
          bridge.close();
        }
      } else if (ctx.role === "reference") {
        const port = await freeBase();
        ctx.ch.send("engine", json({ port }));
        run = await runEmp({ ...common, party: 2, port });
      } else {
        const port = parse(await ctx.ch.recv("engine"), SHAPES.engine).port;
        if (!Number.isInteger(port) || (port as number) < 1024 || (port as number) > 65000)
          throw new Refused("the other side sent a malformed engine address");
        run = await runEmp({ ...common, party: 1, port: port as number });
      }
      const { ok, output, error, ...stats } = run;
      Object.assign(ctx.stats, stats);
      ctx.lap("engine");
      if (!ok || !output) throw new Refused(`the engine stopped without an answer (${error ?? "no output"})`);
      return Uint8Array.from(output, (c) => (c === "1" ? 1 : 0));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
});
