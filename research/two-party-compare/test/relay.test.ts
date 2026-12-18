// The helper (veilcore-compare) through a relay: two helpers and the relay as separate
// processes; a relay that changes, drops, repeats or reorders bytes; strangers with the
// wrong key. RESEARCH DEMO: not for real breeders' markers, not audited.
//
// What these tests show and no more: for the changes tried, neither helper ever reported a
// wrong answer. They are not a proof, and say nothing about what a cheating side can learn.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { type DemoFiles, runHelper, startRelayProcess, writeDemo } from "../src/demo-relay.ts";
import { empBuilt } from "../src/engine-emp.ts";
import { loadOrCreateIdentity, newIdentity } from "../src/identity.ts";
import { startRelay } from "../src/relay.ts";
import { requestHash } from "../src/request.ts";
import { openTunnel } from "../src/tunnel.ts";
import { SKIP } from "./helpers.ts";

const o = { skip: SKIP || (empBuilt() ? false : "set VC2PC_EMP to a built engine-emp binary") };
const dir = mkdtempSync(join(tmpdir(), "vc-compare-relay-"));
after(() => rmSync(dir, { recursive: true, force: true }));

type Out = Record<string, unknown> & { ok?: boolean; result?: { holds: boolean }; resultCommitment?: string; reason?: string };
const both = (f: DemoFiles, relay: string, timeoutS = 60) =>
  Promise.all([runHelper(f, "reference", relay, { timeoutS }), runHelper(f, "candidate", relay, { timeoutS })]) as Promise<[Out, Out]>;
const summary = (x: Out) => ({
  wallMs: x.wallMs,
  relayBytes: x.relayBytes,
  helperPeakRssKb: x.helperPeakRssKb,
  engine: x.engine && { runMs: (x.engine as Record<string, unknown>).runMs, peakRssKb: (x.engine as Record<string, unknown>).peakRssKb },
});

test("two helpers and the relay, three separate processes: both modes give the true answer and both sides seal the same result", o, async () => {
  const relay = await startRelayProcess();
  try {
    for (const binding of ["lab-binding/v1", "leaves"] as const) {
      const f = await writeDemo(join(dir, `three-${binding.replace("/", "-")}`), { binding });
      const [r, c] = await both(f, relay.address, 120);
      assert.ok(r.ok && c.ok, `${r.reason} ${c.reason}`);
      assert.equal(r.result?.holds, true);
      assert.equal(r.resultCommitment, c.resultCommitment);
      console.log(`  ${binding} reference ${JSON.stringify(summary(r))}`);
      console.log(`  ${binding} candidate ${JSON.stringify(summary(c))}`);
    }
    // The same plant: "at least 3 differ" is no.
    const f = await writeDemo(join(dir, "three-same"), { cand: (await import("../src/fixtures.ts")).sameCandidate() });
    const [r, c] = await both(f, relay.address);
    assert.ok(r.ok && c.ok && r.result?.holds === false && c.result?.holds === false);
  } finally {
    relay.proc.kill();
  }
  console.log(`  relay log: ${relay.log.join(" / ")}`);
});

test("a stranger with another key gets nothing, as either role; a helper whose key the request does not name refuses before it connects", o, async () => {
  const f = await writeDemo(join(dir, "stranger"));
  const req = JSON.parse((await import("node:fs")).readFileSync(f.request, "utf8"));
  const relay = await startRelay({ port: 0 });
  const addr = `127.0.0.1:${relay.port}`;
  try {
    const stranger = newIdentity();
    for (const role of ["candidate", "reference"] as const) {
      const honestRole = role === "candidate" ? "reference" : "candidate";
      // The stranger knows the request (so the room) and the honest side's key, but holds another key.
      const honestKey = role === "candidate" ? req.referenceKey : req.candidateKey;
      const [honest, intruder] = await Promise.all([
        runHelper(f, honestRole, addr, { timeoutS: 30 }) as Promise<Out>,
        openTunnel({ relay: addr, requestHash: requestHash(req), role, me: stranger, peerKey: honestKey, timeoutMs: 30_000 }).then(
          async (t) => {
            // If the stranger ever got a connection, see whether the honest side sends it anything.
            const got = await Promise.race([t.recv("hello").then(() => "got a message"), new Promise((r) => setTimeout(() => r("nothing"), 3000))]).catch(() => "nothing");
            t.close();
            return got;
          },
          (e: Error) => `refused: ${e.message}`,
        ),
      ]);
      assert.equal(honest.ok, false, role);
      assert.match(String(honest.reason), /the other side's key is not the one the request names|encrypted connection failed/, role);
      assert.notEqual(intruder, "got a message", role);
      console.log(`  stranger as ${role}: honest side "${honest.reason}"; stranger: ${intruder}`);
    }
    // A helper run with a home whose key is not in the request.
    const otherHome = join(dir, "stranger-home");
    loadOrCreateIdentity(otherHome, "other", { passphrase: "another passphrase" });
    const lone = (await runHelper(f, "candidate", addr, { home: otherHome, timeoutS: 5 })) as Out;
    assert.equal(lone.reason, "this request does not name this side's key");
  } finally {
    await relay.close();
  }
});

// ── a relay that changes the bytes ───────────────────────────────────────────────────────

type Kind = "flip" | "drop" | "replay" | "reorder";
const tamperingRelay = async (kind: Kind, dirOf: 0 | 1, at: number) => {
  let applied = false;
  let held: Buffer | undefined;
  const r = await startRelay({
    port: 0,
    tap: (d, chunk, offset) => {
      if (d !== dirOf) return [chunk];
      if (held) {
        const out = [chunk, held];
        held = undefined;
        return out;
      }
      if (applied || at < offset || at >= offset + chunk.length) return [chunk];
      applied = true;
      if (kind === "flip") {
        const c = Buffer.from(chunk);
        c[at - offset] ^= 1;
        return [c];
      }
      if (kind === "drop") return [];
      if (kind === "replay") return [chunk, chunk];
      held = chunk; // reorder: send it after the next chunk
      return [];
    },
  });
  return { r, applied: () => applied };
};

test("a relay that flips, drops, repeats or reorders bytes, in either direction and at every stage, never makes a helper report a wrong answer", o, async () => {
  const f = await writeDemo(join(dir, "tamper"));
  // A clean run first, to know how many bytes go each way.
  const clean = await startRelay({ port: 0 });
  const [r0, c0] = await both(f, `127.0.0.1:${clean.port}`);
  await clean.close();
  assert.ok(r0.ok && c0.ok);
  const truth = r0.result?.holds;
  const totals = [(r0.relayBytes as { sent: number }).sent, (c0.relayBytes as { sent: number }).sent];
  const tally: Record<string, number> = {};
  const lines: string[] = [];
  for (const kind of ["flip", "drop", "replay", "reorder"] as const) {
    for (const d of [0, 1] as const) {
      const T = totals[d];
      // In the TLS handshake, around our first messages, in the middle of the engine's
      // traffic, and near the end.
      for (const at of [40, 900, 4000, Math.floor(T / 2), T - 60]) {
        const { r, applied } = await tamperingRelay(kind, d, at);
        const [ref, cand] = await both(f, `127.0.0.1:${r.port}`, 15);
        await r.close();
        const verdict = (x: Out) => (x.ok ? (x.result?.holds === truth ? "true answer" : "WRONG ANSWER") : "no result");
        const [vr, vc] = [verdict(ref), verdict(cand)];
        const outcome = !applied() ? "not applied" : vr === "no result" && vc === "no result" ? "no result on either side" : vr === "WRONG ANSWER" || vc === "WRONG ANSWER" ? "WRONG ANSWER" : vr === "true answer" && vc === "true answer" ? "both got the true answer" : "one side got the true answer, the other none";
        tally[outcome] = (tally[outcome] ?? 0) + 1;
        const line = `${kind} | ${d === 0 ? "reference->candidate" : "candidate->reference"} | byte ${at} of ${T} | ${outcome} | reference: ${ref.ok ? vr : ref.reason} | candidate: ${cand.ok ? vc : cand.reason}`;
        lines.push(line);
        assert.notEqual(vr, "WRONG ANSWER", line);
        assert.notEqual(vc, "WRONG ANSWER", line);
      }
    }
  }
  console.log(lines.map((l) => `  ${l}`).join("\n"));
  console.log(`  TALLY ${JSON.stringify(tally)}`);
});
