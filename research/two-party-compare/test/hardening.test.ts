// The fixes after the first attacker review of the helper and relay (17 Dec): one test per
// finding. RESEARCH DEMO: not for real breeders' markers, not audited.
//
// What these tests show and no more: the specific attacks the review found now fail. They
// are not a proof that nothing else works.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { createPublicKey, randomBytes, verify } from "node:crypto";
import { appendFileSync, chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { type Socket, connect, createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { after, test } from "node:test";
import tls from "node:tls";
import { DEMO_PASSPHRASE, runHelper, writeDemo } from "../src/demo-relay.ts";
import { empBuilt } from "../src/engine-emp.ts";
import { reference, distinctCandidate, requestFor } from "../src/fixtures.ts";
import { PASSPHRASE_ENV, decodeForTest, identityFor, isPublicKeyHex, isSmallOrder, loadOrCreateIdentity, newIdentity } from "../src/identity.ts";
import { addressGroup, startRelay } from "../src/relay.ts";
import { refuseRequest } from "../src/request.ts";
import { openTunnel, roomOf } from "../src/tunnel.ts";
import { MemoryLog } from "../src/session-log.ts";
import { SKIP, session } from "./helpers.ts";

const dir = mkdtempSync(join(tmpdir(), "vc-compare-hardening-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const SPKI = "302a300506032b6570032100";
const here = new URL(".", import.meta.url).pathname;
const CLI = join(here, "..", "src", "veilcore-compare.ts");
const REGISTER = join(here, "..", "register.mjs");
const P = { passphrase: DEMO_PASSPHRASE };

/** A raw client: greet the relay, return the socket and every byte it gets back. */
const join_ = async (port: number, room: Buffer, role: number, localAddress = "127.0.0.1") => {
  const s = connect({ port, host: "127.0.0.1", localAddress });
  s.on("error", () => {});
  await new Promise((r) => s.once("connect", r));
  s.write(Buffer.concat([room, Buffer.from([role])]));
  let got = Buffer.alloc(0);
  s.on("data", (d) => (got = Buffer.concat([got, d])));
  return { s, got: () => got };
};
const closedWithin = (s: Socket, ms: number) =>
  Promise.race([new Promise<boolean>((r) => (s.destroyed ? r(true) : s.once("close", () => r(true)))), sleep(ms).then(() => false)]);

// ── 1. A request with no key for the other side must never connect ──────────────────────

test("finding 1: a missing or invalid peer key is refused before connecting, and a peer without a certificate never passes the pin", async () => {
  const relay = await startRelay({ port: 0, unref: true });
  const me = newIdentity();
  for (const peerKey of [undefined, null, 42, "", "00", `${SPKI}${"01" + "00".repeat(31)}`]) {
    await assert.rejects(
      openTunnel({ relay: `127.0.0.1:${relay.port}`, requestHash: "ab".repeat(32), role: "reference", me, peerKey: peerKey as never, timeoutMs: 2000 }),
      /does not name a valid key for the other side/,
      String(peerKey),
    );
  }
  // The attacker's case, with a real pinned key: a client with no certificate at all.
  const rh = randomBytes(32).toString("hex");
  const server = openTunnel({ relay: `127.0.0.1:${relay.port}`, requestHash: rh, role: "reference", me, peerKey: newIdentity().publicKey, timeoutMs: 3000 });
  const { s: raw } = await join_(relay.port, roomOf(rh), 2);
  await sleep(100);
  const c = tls.connect({ socket: raw, rejectUnauthorized: false, minVersion: "TLSv1.3", checkServerIdentity: () => undefined });
  c.on("error", () => {});
  await assert.rejects(server, /the other side's key is not the one the request names|encrypted connection failed/);
  await relay.close();
});

test("finding 1, the helper: a request without the other side's key is refused before any connection is made", { skip: SKIP }, async () => {
  const f = await writeDemo(join(dir, "nokey"));
  const req = JSON.parse(readFileSync(f.request, "utf8"));
  delete req.candidateKey;
  writeFileSync(f.request, JSON.stringify(req));
  let connections = 0;
  const fake = createServer((s) => {
    connections++;
    s.destroy();
  });
  await new Promise<void>((r) => fake.listen(0, "127.0.0.1", () => r()));
  const out = await runHelper(f, "reference", `127.0.0.1:${(fake.address() as { port: number }).port}`, { timeoutS: 10 });
  fake.close();
  assert.equal(out.ok, false);
  assert.match(String(out.reason), /the request is refused/);
  assert.equal(connections, 0, "the helper connected to the relay");
});

// ── 2. Weak keys ────────────────────────────────────────────────────────────────────────

/** libsodium's blocklist of small-order encodings (ge25519_has_small_order), sign bit clear. */
const BLOCKLIST = [
  "0000000000000000000000000000000000000000000000000000000000000000",
  "0100000000000000000000000000000000000000000000000000000000000000",
  "26e8958fc2b227b045c3f489f2ef98f0d5dfac05d3c63339b13802886d53fc05",
  "c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac037a",
  "ecffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f",
  "edffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f",
  "eeffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f",
];
const withSign = (h: string) => {
  const b = Buffer.from(h, "hex");
  b[31] |= 0x80;
  return b.toString("hex");
};

test("finding 2: small-order and non-canonical Ed25519 keys are refused everywhere a key is pinned", async () => {
  // The attack itself: with the identity point as the key, (R = identity, S = 0) verifies
  // for any message. Node accepts it, so the refusal has to be ours.
  const idKey = createPublicKey({ key: Buffer.from(`${SPKI}01${"00".repeat(31)}`, "hex"), format: "der", type: "spki" });
  assert.ok(verify(null, Buffer.from("any message"), idKey, Buffer.concat([Buffer.from(`01${"00".repeat(31)}`, "hex"), Buffer.alloc(32)])));

  let small = 0;
  for (const h of [...BLOCKLIST, ...BLOCKLIST.map(withSign)]) {
    assert.equal(isPublicKeyHex(SPKI + h), false, h);
    const pt = decodeForTest(Buffer.from(h, "hex"));
    if (pt) {
      assert.ok(isSmallOrder(pt), `${h} decodes to a point that is not of small order`);
      small++;
    }
  }
  assert.equal(small, 8, "the list and its sign-bit forms cover exactly the eight small-order points");
  // Non-canonical encodings of ordinary points: y + p for small y.
  for (let y = 2; y < 19; y++) {
    const b = Buffer.alloc(32);
    b.writeUInt8(0xed + y, 0);
    b.fill(0xff, 1, 31);
    b[31] = 0x7f;
    assert.equal(isPublicKeyHex(SPKI + b.toString("hex")), false, b.toString("hex"));
  }
  // Also makes 1,000 certificates: a serial number starting with a zero byte used to fail.
  for (let i = 0; i < 1000; i++) assert.ok(isPublicKeyHex(newIdentity().publicKey));
  // A request naming such a key is refused.
  const weak = `${SPKI}${BLOCKLIST[1]}`;
  const req = requestFor(reference(), distinctCandidate(), { op: "atLeast", n: 3 }, { candidateKey: weak });
  assert.match(String(refuseRequest(req, 16)), /key/);
});

// ── 3. The first side's waiting timer must not cut a paired session ────────────────────

test("finding 3: a paired session outlives the first side's waiting deadline", async () => {
  const relay = await startRelay({ port: 0, waitMs: 1000, unref: true });
  const room = randomBytes(32);
  const a = await join_(relay.port, room, 1);
  await sleep(800);
  const b = await join_(relay.port, room, 2);
  const iv = setInterval(() => a.s.destroyed || a.s.write("x"), 50);
  const cut = await closedWithin(a.s, 2000);
  clearInterval(iv);
  assert.equal(cut, false, "the paired session was cut by the waiting timer");
  assert.ok(b.got().length > 10, "bytes flowed");
  a.s.destroy();
  b.s.destroy();
  await relay.close();
});

// ── 4. Backpressure and limits ─────────────────────────────────────────────────────────

test("finding 4: the relay stops reading when the other side does not, and its memory stays flat", { skip: existsSync("/proc/self/status") ? false : "needs /proc" }, async () => {
  const proc = spawn(process.execPath, ["--import", REGISTER, CLI, "relay", "--port", "0"], { stdio: ["ignore", "pipe", "pipe"] });
  try {
    const port: number = await new Promise((r) => proc.stdout.on("data", (d) => { const l = String(d).split("\n").find((x) => x.startsWith("{")); if (l) r(Number(JSON.parse(l).relay.split(":")[1])); }));
    const rss = () => Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${proc.pid}/status`, "utf8"))?.[1]) / 1024;
    const room = randomBytes(32);
    const a = await join_(port, room, 1);
    const b = await join_(port, room, 2);
    await sleep(100);
    b.s.pause(); // the receiver never reads
    const before = rss();
    const chunk = Buffer.alloc(1 << 20, 7);
    let sent = 0;
    // A well-behaved sender: write until the relay stops taking bytes.
    for (let i = 0; i < 400; i++) {
      if (!a.s.write(chunk)) {
        const drained = await Promise.race([new Promise((r) => a.s.once("drain", () => r(true))), sleep(500).then(() => false)]);
        if (!drained) break;
      }
      sent++;
    }
    await sleep(300);
    const grew = rss() - before;
    console.log(`  sender got ${sent} MB in before the relay stopped reading; relay memory grew ${grew.toFixed(0)} MB`);
    assert.ok(sent < 200, `the relay kept reading (${sent} MB) from a side whose partner reads nothing`);
    assert.ok(grew < 100, `relay memory grew ${grew.toFixed(0)} MB`);
    a.s.destroy();
    b.s.destroy();
  } finally {
    proc.kill("SIGKILL");
  }
});

test("finding 4: a cap per source address, a greeting deadline, a full relay says so, and caps on session time and bytes", async () => {
  // Per address: one address cannot fill the relay for everyone.
  const relay = await startRelay({ port: 0, maxPerAddress: 4, maxWaitingPerAddress: 4, maxWaiting: 6, greetingMs: 300, unref: true });
  const mine = [];
  for (let i = 0; i < 4; i++) mine.push(await join_(relay.port, randomBytes(32), 1));
  const fifth = await join_(relay.port, randomBytes(32), 1);
  assert.ok(await closedWithin(fifth.s, 1000), "a fifth connection from one address was kept");
  assert.equal(fifth.got().toString(), "F");
  // Another address still gets paired (127.0.0.2 is loopback too on Linux).
  const room = randomBytes(32);
  const x = await join_(relay.port, room, 1, "127.0.0.2");
  const y = await join_(relay.port, room, 2, "127.0.0.2");
  await sleep(100);
  assert.equal(x.got().toString(), "P");
  assert.equal(y.got().toString(), "P");
  // Greeting deadline: a connection that says nothing is closed.
  const quiet = connect({ port: relay.port, host: "127.0.0.1", localAddress: "127.0.0.3" });
  quiet.on("error", () => {});
  assert.ok(await closedWithin(quiet, 1500), "a silent connection was kept past the greeting deadline");
  for (const c of [...mine, x, y]) c.s.destroy();
  await relay.close();

  const capped = await startRelay({ port: 0, maxSessionMs: 400, maxSessionBytes: 4000, unref: true });
  const r1 = randomBytes(32);
  const p = await join_(capped.port, r1, 1);
  const q = await join_(capped.port, r1, 2);
  assert.ok(await closedWithin(p.s, 1500), "a session past its time cap was kept");
  q.s.destroy();
  const r2 = randomBytes(32);
  const u = await join_(capped.port, r2, 1);
  const v = await join_(capped.port, r2, 2);
  await sleep(100);
  u.s.write(Buffer.alloc(5000));
  assert.ok(await closedWithin(u.s, 300), "a session past its byte cap was kept");
  v.s.destroy();
  await capped.close();
});

test("a second connection to a room in the same role is told the room is taken", async () => {
  const relay = await startRelay({ port: 0, unref: true });
  const rh = randomBytes(32).toString("hex");
  const squat = await join_(relay.port, roomOf(rh), 1);
  await sleep(50);
  await assert.rejects(
    openTunnel({ relay: `127.0.0.1:${relay.port}`, requestHash: rh, role: "reference", me: newIdentity(), peerKey: newIdentity().publicKey, timeoutMs: 2000 }),
    /already waiting in this request's room in this role/,
  );
  squat.s.destroy();
  await relay.close();
});

// ── 5. A key per request ───────────────────────────────────────────────────────────────

test("finding 5: a home folder can hold a key per request, and the helper uses the one the request names", async () => {
  const home = join(dir, "home5");
  const main = loadOrCreateIdentity(home, undefined, P);
  const a = loadOrCreateIdentity(home, "request-a", P);
  const b = loadOrCreateIdentity(home, "request-b", P);
  assert.equal(new Set([main.publicKey, a.publicKey, b.publicKey]).size, 3);
  assert.equal(loadOrCreateIdentity(home, "request-a", P).publicKey, a.publicKey, "the same name gives the same key");
  assert.throws(() => loadOrCreateIdentity(home, "../escape", P));
  assert.equal(identityFor(home, { referenceKey: b.publicKey, candidateKey: "x" })?.role, "reference");
  assert.equal(identityFor(home, { referenceKey: "x", candidateKey: a.publicKey })?.publicKey, a.publicKey);
  assert.equal(identityFor(home, { referenceKey: "x", candidateKey: "y" }), undefined);
});

test("finding 5, the helper: two helpers using per-request keys complete a comparison through the relay", { skip: SKIP || (empBuilt() ? false : "set VC2PC_EMP") }, async () => {
  const relay = await startRelay({ port: 0, unref: true });
  const f = await writeDemo(join(dir, "per-request"), { keyName: "this-request" });
  assert.ok(existsSync(join(f.reference.home, "keys", "this-request.pem")));
  assert.ok(!existsSync(join(f.reference.home, "key.pem")), "the long-term key was made too");
  const [r, c] = await Promise.all([runHelper(f, "reference", `127.0.0.1:${relay.port}`), runHelper(f, "candidate", `127.0.0.1:${relay.port}`)]);
  assert.ok(r.ok && c.ok, `${r.reason} ${c.reason}`);
  assert.equal(r.resultCommitment, c.resultCommitment);
  await relay.close();
});

// ── Smaller fixes ──────────────────────────────────────────────────────────────────────

test("the local bridge closes a connection that does not present its token in time, and a wrong token", async () => {
  const relay = await startRelay({ port: 0, unref: true });
  const R = newIdentity();
  const C = newIdentity();
  const rh = randomBytes(32).toString("hex");
  const [tr, tc] = await Promise.all([
    openTunnel({ relay: `127.0.0.1:${relay.port}`, requestHash: rh, role: "reference", me: R, peerKey: C.publicKey }),
    openTunnel({ relay: `127.0.0.1:${relay.port}`, requestHash: rh, role: "candidate", me: C, peerKey: R.publicKey }),
  ]);
  const br = await tr.engineBridge(300);
  const half = connect(br.port, "127.0.0.1");
  half.on("error", () => {});
  await new Promise((r) => half.once("connect", r));
  half.write(Buffer.from(br.token, "hex").subarray(0, 8));
  assert.ok(await closedWithin(half, 1500), "a half-sent token was kept open");
  const wrong = connect(br.port, "127.0.0.1");
  wrong.on("error", () => {});
  await new Promise((r) => wrong.once("connect", r));
  wrong.write(Buffer.concat([Buffer.alloc(16), Buffer.from("D")]));
  assert.ok(await closedWithin(wrong, 1000), "a wrong token was kept open");
  br.close();
  tr.abort("done");
  tc.abort("done");
  await relay.close();
});

test("a key file other users can read gets a warning", () => {
  const home = join(dir, "home-perm");
  loadOrCreateIdentity(home, undefined, P);
  const lines: string[] = [];
  loadOrCreateIdentity(home, undefined, { ...P, warn: (l) => lines.push(l) });
  assert.equal(lines.length, 0);
  chmodSync(join(home, "key.pem"), 0o644);
  loadOrCreateIdentity(home, undefined, { ...P, warn: (l) => lines.push(l) });
  assert.match(lines.join("\n"), /can be read by other users.*chmod 600/);
});

// ── Second attacker pass (17 Dec, at c81adcb2) ─────────────────────────────────────────

test("second pass, 1: four addresses can no longer fill the waiting places: 2 waiting per address, IPv6 counted by /64", async () => {
  const relay = await startRelay({ port: 0, unref: true }); // the default limits
  const junk = [];
  let refused = 0;
  for (const ip of ["127.0.0.1", "127.0.0.2", "127.0.0.3", "127.0.0.4"])
    for (let i = 0; i < 16; i++) {
      const c = await join_(relay.port, randomBytes(32), 1, ip);
      junk.push(c);
    }
  await sleep(200);
  for (const c of junk) if (c.got().toString() === "F") refused++;
  assert.equal(refused, 4 * 14, "each address may have 2 waiting, the rest are told the relay is full");
  // An honest pair from another address still gets through.
  const room = randomBytes(32);
  const x = await join_(relay.port, room, 1, "127.0.0.9");
  const y = await join_(relay.port, room, 2, "127.0.0.10");
  await sleep(100);
  assert.equal(x.got().toString(), "P");
  assert.equal(y.got().toString(), "P");
  for (const c of [...junk, x, y]) c.s.destroy();
  await relay.close();
  // How addresses are grouped.
  assert.equal(addressGroup("::ffff:10.0.0.5"), "10.0.0.5");
  assert.equal(addressGroup("2001:db8:1:2:3:4:5:6"), addressGroup("2001:db8:1:2::9"));
  assert.equal(addressGroup("2001:0db8:0001:0002:ffff::1"), "2001:db8:1:2::/64");
  assert.notEqual(addressGroup("2001:db8:1:2::1"), addressGroup("2001:db8:1:3::1"));
});

test("second pass, 3: one broken key file in keys/ is skipped, named, and does not stop the run", () => {
  const home = join(dir, "home-broken");
  const good = loadOrCreateIdentity(home, "good", P);
  mkdirSync(join(home, "keys"), { recursive: true });
  writeFileSync(join(home, "keys", "a-broken.pem"), "not a key", { mode: 0o600 });
  const lines: string[] = [];
  const found = identityFor(home, { referenceKey: "x", candidateKey: good.publicKey }, (l) => lines.push(l));
  assert.equal(found?.publicKey, good.publicKey);
  assert.equal(found?.role, "candidate");
  assert.match(lines.join("\n"), /skipped .*a-broken\.pem/);
});

const cli = (...args: string[]) => {
  const r = spawnSync(process.execPath, ["--import", REGISTER, CLI, ...args], { encoding: "utf8", env: { ...process.env, [PASSPHRASE_ENV]: DEMO_PASSPHRASE } });
  const last = r.stdout.trim().split("\n").pop() ?? "";
  return { code: r.status, json: JSON.parse(last) as Record<string, unknown>, stderr: r.stderr };
};

test("second pass, 4: a refused key name gives the usual JSON error, not a stack trace", { skip: SKIP }, () => {
  const home = join(dir, "home-cli4");
  for (const name of ["../escape", ".hidden", "a b"]) {
    const r = cli("key", "--home", home, "--for", name);
    assert.equal(r.code, 1, name);
    assert.equal(r.json.ok, false);
    assert.match(String(r.json.reason), /a key name is/);
    assert.doesNotMatch(r.stderr, /\n\s+at /, "a stack trace was printed");
  }
});

test("second pass, 5: reusing a --for name whose key is already in the session log warns", { skip: SKIP }, () => {
  const home = join(dir, "home-cli5");
  const first = cli("key", "--home", home, "--for", "request-1");
  assert.equal(first.json.ok, true);
  assert.equal(first.json.warning, undefined);
  const again = cli("key", "--home", home, "--for", "request-1");
  assert.equal(again.json.publicKey, first.json.publicKey, "the same name gives the same key");
  assert.equal(again.json.warning, undefined, "not used yet, so no warning");
  // A session that used this key, as the helper logs it.
  appendFileSync(join(home, "sessions.log"), `${JSON.stringify({ reference: "r", candidate: "c", comparison: { op: "atLeast", n: 3 }, minPresent: 12, request: "q", session: "s", at: "2026-12-17T00:00:00Z", key: first.json.publicKey })}\n`);
  const used = cli("key", "--home", home, "--for", "request-1");
  assert.match(String(used.json.warning), /already used in 1 session/);
  assert.match(used.stderr, /warning: the key named request-1/);
  const other = cli("key", "--home", home, "--for", "request-2");
  assert.equal(other.json.warning, undefined);
  assert.notEqual(other.json.publicKey, first.json.publicKey);
});

test("second pass, 5: the session log records this side's own key for each session, which the warning reads", { skip: SKIP }, async () => {
  const [logR, logC] = [new MemoryLog(), new MemoryLog()];
  const [r, c] = await session(reference(), distinctCandidate(), { op: "atLeast", n: 3 }, {
    reference: { log: logR, ownKey: "reference-key" },
    candidate: { log: logC, ownKey: "candidate-key" },
  });
  assert.ok(r.ok && c.ok);
  assert.equal(logR.entries[0]?.key, "reference-key");
  assert.equal(logC.entries[0]?.key, "candidate-key");
});

test("third pass: a --for key taken to a relay warns on reuse even when that run failed at the key check", { skip: SKIP }, async () => {
  const f = await writeDemo(join(dir, "marked"), { keyName: "once" });
  const marker = join(f.reference.home, "keys", "once.pem.used");
  // Seen from the stranger's side of the connection: when the helper's first bytes reach the
  // stranger, the marker must already exist (it is written before connecting).
  let markerAtFirstByte: boolean | undefined;
  const relay = await startRelay({
    port: 0,
    unref: true,
    tap: (direction, chunk) => {
      if (direction === 0 && markerAtFirstByte === undefined) markerAtFirstByte = existsSync(marker);
      return [chunk];
    },
  });
  // The reference helper's run fails at the key check: a stranger takes the candidate's place.
  const req = JSON.parse(readFileSync(f.request, "utf8"));
  const { requestHash } = await import("../src/request.ts");
  const runOnce = async () => {
    const helper = new Promise<{ code: number | null; out: string; err: string }>((resolve) => {
      const p = spawn(process.execPath, ["--import", REGISTER, CLI, "run", "--request", f.request, "--record", f.reference.record, "--binding", f.reference.binding, "--relay", `127.0.0.1:${relay.port}`, "--home", f.reference.home, "--timeout", "15"], {
        // The engine is never started (the run stops at the key check); any existing file passes the start-up check.
        env: { ...process.env, VC2PC_EMP: process.execPath, [PASSPHRASE_ENV]: DEMO_PASSPHRASE },
      });
      let out = "";
      let err = "";
      p.stdout.on("data", (d) => (out += d));
      p.stderr.on("data", (d) => (err += d));
      p.on("close", (code) => resolve({ code, out, err }));
    });
    const stranger = openTunnel({ relay: `127.0.0.1:${relay.port}`, requestHash: requestHash(req), role: "candidate", me: newIdentity(), peerKey: req.referenceKey, timeoutMs: 15_000 });
    stranger.catch(() => {});
    const res = await helper;
    assert.equal(res.code, 1);
    assert.match(res.out, /the other side's key is not the one the request names|encrypted connection failed/);
    return res;
  };
  const first = await runOnce();
  assert.equal(markerAtFirstByte, true, "the marker did not exist when the helper's first bytes reached the stranger");
  assert.doesNotMatch(first.err, /has been taken to a relay before/, "the first run warned");
  const log = join(f.reference.home, "sessions.log");
  assert.ok(!existsSync(log) || readFileSync(log, "utf8").trim() === "", "the failed run logged a session");
  assert.ok(existsSync(marker), "the key was not marked as used");
  const again = cli("key", "--home", f.reference.home, "--for", "once");
  assert.match(String(again.json.warning), /already been taken to a relay/);
  // A second run with the same key warns on stderr.
  const second = await runOnce();
  assert.match(second.err, /warning: the key in .*once\.pem has been taken to a relay before/);
  await relay.close();
});
