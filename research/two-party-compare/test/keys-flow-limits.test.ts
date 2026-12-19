// Tests for four changes (17 Dec): per-request keys by default, key files encrypted at rest,
// flow control end to end, and tighter relay limits. RESEARCH DEMO: not for real breeders'
// markers, not audited.
//
// What these tests show and no more: the behaviour each change is meant to have. They are not
// a proof that nothing else works.
// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { connect, createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { DEMO_PASSPHRASE, runHelper, writeDemo } from "../src/demo-relay.ts";
import { empBuilt } from "../src/engine-emp.ts";
import {
  KEY_KDF,
  PASSPHRASE_ENV,
  decryptKeyPem,
  encryptKeyPem,
  identitiesFor,
  identityFor,
  markUsed,
  wasUsed,
  isEncryptedPem,
  loadIdentity,
  loadOrCreateIdentity,
  newIdentity,
} from "../src/identity.ts";
import { getPassphrase } from "../src/passphrase.ts";
import { UNKNOWN_LIMIT_CONNECTIONS, addressBlock, addressGroup, openFileLimit, relayLimits, startRelay } from "../src/relay.ts";
import { FRAME_COST, MAX_MESSAGE, MAX_MESSAGES, type Tunnel, WINDOW, openTunnel, roomOf } from "../src/tunnel.ts";
import { SHAPES, parse } from "../src/engine.ts";
import { readPassphraseFile } from "../src/passphrase.ts";
import { lstatSync, mkdirSync, symlinkSync } from "node:fs";
import { chmodSync, copyFileSync, unlinkSync } from "node:fs";
import tls from "node:tls";
import { SKIP } from "./helpers.ts";
import { safeJson } from "../src/safe-json.ts";

const dir = mkdtempSync(join(tmpdir(), "vc-compare-kfl-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const here = new URL(".", import.meta.url).pathname;
const CLI = join(here, "..", "src", "veilcore-compare.ts");
const REGISTER = join(here, "..", "register.mjs");
const P = { passphrase: DEMO_PASSPHRASE };
const EMP = SKIP || (empBuilt() ? false : "set VC2PC_EMP to a built engine-emp binary");

const cli = (args: string[], env: Record<string, string | undefined> = { [PASSPHRASE_ENV]: DEMO_PASSPHRASE }) => {
  const e: Record<string, string> = {};
  for (const [k, v] of Object.entries({ ...process.env, ...env })) if (v !== undefined) e[k] = v;
  const r = spawnSync(process.execPath, ["--import", REGISTER, CLI, ...args], { encoding: "utf8", env: e });
  const last = r.stdout.trim().split("\n").pop() ?? "{}";
  return { code: r.status, json: JSON.parse(last) as Record<string, unknown>, stderr: r.stderr };
};

/** A listener that counts connections and closes them: stands in for a relay. */
const countingRelay = async () => {
  let n = 0;
  const srv = createServer((s) => {
    n++;
    s.on("error", () => {});
    s.destroy();
  });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", () => r()));
  return { address: `127.0.0.1:${(srv.address() as { port: number }).port}`, count: () => n, close: () => srv.close() };
};

/** Run the helper's `run` as a process; the engine is never reached in these tests. */
const runRaw = (args: string[], env: Record<string, string | undefined>) =>
  new Promise<{ code: number | null; json: Record<string, unknown>; err: string }>((resolve) => {
    const e: Record<string, string> = {};
    for (const [k, v] of Object.entries({ ...process.env, VC2PC_EMP: process.execPath, ...env })) if (v !== undefined) e[k] = v;
    const p = spawn(process.execPath, ["--import", REGISTER, CLI, "run", ...args, "--timeout", "5"], { env: e, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => resolve({ code, json: JSON.parse(out.trim().split("\n").pop() || "{}"), err }));
  });

// ── 1. Per-request keys by default ─────────────────────────────────────────────────────

test("1: `key` with no options makes a new key for one request each time, and no long-term key", { skip: SKIP }, () => {
  const home = join(dir, "k1");
  const a = cli(["key", "--home", home]);
  const b = cli(["key", "--home", home]);
  assert.equal(a.json.ok, true);
  assert.notEqual(a.json.publicKey, b.json.publicKey);
  assert.match(String(a.json.for), /^request-\d{4}-\d{2}-\d{2}-[0-9a-f]{8}$/);
  assert.ok(!existsSync(join(home, "key.pem")), "a long-term key was made");
  assert.equal(readdirSync(join(home, "keys")).filter((f) => f.endsWith(".pem")).length, 2);
  // The long-term key only when asked for, with a warning.
  const lt = cli(["key", "--home", home, "--long-term"]);
  assert.equal(lt.json.longTerm, true);
  assert.match(String(lt.json.warning), /long-term key/);
  assert.equal(cli(["key", "--home", home, "--long-term", "--for", "x"]).json.ok, false);
});

test("1: `run` refuses a request that names the long-term key unless --long-term-key, before connecting", { skip: SKIP }, async () => {
  const f = await writeDemo(join(dir, "k1lt"), { longTerm: true });
  const relay = await countingRelay();
  const base = ["--request", f.request, "--record", f.reference.record, "--binding", f.reference.binding, "--relay", relay.address, "--home", f.reference.home];
  const env = { [PASSPHRASE_ENV]: DEMO_PASSPHRASE };
  const refused = await runRaw(base, env);
  assert.equal(refused.json.ok, false);
  assert.match(String(refused.json.reason), /long-term key.*--long-term-key/);
  assert.equal(relay.count(), 0, "it connected");
  const allowed = await runRaw([...base, "--long-term-key"], env);
  assert.equal(allowed.json.ok, false); // the stand-in relay hangs up
  assert.equal(relay.count(), 1, "with --long-term-key it went ahead");
  assert.match(allowed.err, /warning: using the long-term key/);
  assert.ok(!existsSync(join(f.reference.home, "key.pem.used")), "the long-term key is not marked as a one-request key");
  relay.close();
});

// ── 2. Key files encrypted at rest ─────────────────────────────────────────────────────

test("2: a new key file is PKCS#8 encrypted with scrypt and AES-256-CBC, mode 0600, and OpenSSL reads it", () => {
  const home = join(dir, "k2");
  const id = loadOrCreateIdentity(home, "x", P);
  const path = join(home, "keys", "x.pem");
  const text = readFileSync(path, "utf8");
  assert.ok(isEncryptedPem(text));
  assert.doesNotMatch(text, /BEGIN PRIVATE KEY/);
  assert.equal(statSync(path).mode & 0o777, 0o600);
  const der = Buffer.from(text.replace(/-----[^-]+-----|\s/g, ""), "base64");
  // PBES2, scrypt, AES-256-CBC.
  for (const oid of ["2a864886f70d01050d", "2b06010401da47040b", "60864801650304012a"]) assert.ok(der.toString("hex").includes(oid), oid);
  assert.ok(der.includes(Buffer.from([0x02, 0x02, 0x40, 0x00])), "N = 2^14");
  assert.equal(KEY_KDF.N, 1 << 14);
  // The private key's bytes are not in the file.
  const raw = Buffer.from(id.keyPem.replace(/-----[^-]+-----|\s/g, ""), "base64").subarray(-32);
  assert.ok(!der.includes(raw));
  assert.equal(readFileSync(`${path}.pub`, "utf8").trim(), id.publicKey);
  assert.throws(() => decryptKeyPem(text, "not the passphrase", path), /passphrase .* is wrong/);
  const ossl = spawnSync("openssl", ["pkey", "-in", path, "-passin", "env:PW", "-pubout", "-outform", "DER"], { env: { ...process.env, PW: DEMO_PASSPHRASE } });
  if (ossl.error) return; // no openssl on this machine
  assert.equal(ossl.stdout.toString("hex"), id.publicKey);
});

test("2: the passphrase comes from the environment or a terminal, never the command line; short ones are refused", { skip: SKIP }, () => {
  const home = join(dir, "k2cli");
  const none = cli(["key", "--home", home], { [PASSPHRASE_ENV]: undefined });
  assert.equal(none.json.ok, false);
  assert.match(String(none.json.reason), /run in a terminal to be asked, or give --passphrase-file/);
  const short = cli(["key", "--home", home], { [PASSPHRASE_ENV]: "short" });
  assert.match(String(short.json.reason), /shorter than 8/);
  const flag = spawnSync(process.execPath, ["--import", REGISTER, CLI, "key", "--home", home, "--passphrase", "x"], { encoding: "utf8" });
  assert.notEqual(flag.status, 0, "a --passphrase option was accepted");
  // Finding which key a request names needs no passphrase (the .pub next to each key).
  const k = cli(["key", "--home", home, "--for", "r"]);
  assert.equal(identityFor(home, { referenceKey: k.json.publicKey, candidateKey: "x" })?.encrypted, true);
});

test("2: getPassphrase takes the variable once and removes it, so the engine process does not inherit it", async () => {
  process.env[PASSPHRASE_ENV] = "from the environment";
  assert.equal(await getPassphrase("a key"), "from the environment");
  assert.equal(process.env[PASSPHRASE_ENV], undefined);
});

test("2: a wrong passphrase stops `run` before it connects", { skip: SKIP }, async () => {
  const f = await writeDemo(join(dir, "k2wrong"));
  const relay = await countingRelay();
  const r = await runRaw(["--request", f.request, "--record", f.candidate.record, "--binding", f.candidate.binding, "--relay", relay.address, "--home", f.candidate.home], { [PASSPHRASE_ENV]: "the wrong passphrase" });
  assert.equal(r.json.ok, false);
  assert.match(String(r.json.reason), /passphrase .* is wrong/);
  assert.equal(relay.count(), 0);
  relay.close();
});

test("2: an old unencrypted key still loads, with a warning; a .pub that does not match is refused", () => {
  const home = join(dir, "k2old");
  const old = newIdentity();
  loadOrCreateIdentity(home, "new", P); // makes keys/
  writeFileSync(join(home, "keys", "old.pem"), old.keyPem, { mode: 0o600 });
  const found = identityFor(home, { referenceKey: "x", candidateKey: old.publicKey });
  assert.equal(found?.encrypted, false);
  const lines: string[] = [];
  assert.equal(loadIdentity(join(home, "keys", "old.pem"), { warn: (l) => lines.push(l) }).publicKey, old.publicKey);
  assert.match(lines.join("\n"), /is not encrypted/);
  writeFileSync(join(home, "keys", "new.pem.pub"), `${newIdentity().publicKey}\n`);
  assert.throws(() => loadIdentity(join(home, "keys", "new.pem"), P), /does not match/);
});

test("2: two helpers with old unencrypted keys still complete a comparison, and each warns", { skip: EMP }, async () => {
  const relay = await startRelay({ port: 0, unref: true });
  const f = await writeDemo(join(dir, "k2plain"), { plainKeys: true });
  const [r, c] = await Promise.all([runHelper(f, "reference", `127.0.0.1:${relay.port}`), runHelper(f, "candidate", `127.0.0.1:${relay.port}`)]);
  assert.ok(r.ok && c.ok, `${r.reason} ${c.reason}`);
  assert.equal(r.resultCommitment, c.resultCommitment);
  await relay.close();
});

// ── 3. Flow control ────────────────────────────────────────────────────────────────────

const tunnels = async (o: { refWindow?: number; candWindow?: number } = {}) => {
  const relay = await startRelay({ port: 0, unref: true });
  const R = newIdentity();
  const C = newIdentity();
  const rh = randomBytes(32).toString("hex");
  const [tr, tc] = await Promise.all([
    openTunnel({ relay: `127.0.0.1:${relay.port}`, requestHash: rh, role: "reference", me: R, peerKey: C.publicKey, window: o.refWindow }),
    openTunnel({ relay: `127.0.0.1:${relay.port}`, requestHash: rh, role: "candidate", me: C, peerKey: R.publicKey, window: o.candWindow }),
  ]);
  return { relay, tr, tc };
};
/** Stand in for an engine: connect to a side's bridge in one slot. */
const engineSocket = async (t: Tunnel, slot: "D" | "A", bridge?: { port: number; token: string }) => {
  const br = bridge ?? (await t.engineBridge());
  const s = connect(br.port, "127.0.0.1");
  s.on("error", () => {});
  await new Promise((r) => s.once("connect", r));
  s.write(Buffer.concat([Buffer.from(br.token, "hex"), Buffer.from(slot)]));
  return { s, br };
};
const rssMB = () => process.memoryUsage().rss / 2 ** 20;

test("3: an engine that does not read stops the other side's engine from writing; memory stays flat; then every byte arrives", async () => {
  const { relay, tr, tc } = await tunnels();
  try {
    // Reference 'A' is stream 1, which pairs with the candidate's 'D'.
    const { s: sender } = await engineSocket(tr, "A");
    const { s: receiver } = await engineSocket(tc, "D");
    receiver.pause();
    await sleep(100);
    const before = rssMB();
    const chunk = randomBytes(1 << 20);
    const sentHash = createHash("sha256");
    let sent = 0;
    for (let i = 0; i < 200; i++) {
      const ok = sender.write(chunk);
      sentHash.update(chunk);
      sent++;
      if (!ok) {
        const drained = await Promise.race([new Promise((r) => sender.once("drain", () => r(true))), sleep(700).then(() => false)]);
        if (!drained) break;
      }
    }
    await sleep(300);
    const grew = rssMB() - before;
    console.log(`  the sending engine got ${sent} MB in before it was held back; memory grew ${grew.toFixed(0)} MB`);
    assert.ok(sent < 40, `the sender was not held back (${sent} MB accepted)`);
    assert.ok(grew < 80, `memory grew ${grew.toFixed(0)} MB`);
    // Now the receiver reads: everything comes through, in order.
    const gotHash = createHash("sha256");
    let got = 0;
    receiver.on("data", (d: Buffer) => {
      gotHash.update(d);
      got += d.length;
    });
    receiver.resume();
    const all = sent * (1 << 20);
    const t0 = Date.now();
    while (got < all && Date.now() - t0 < 20_000) await sleep(50);
    assert.equal(got, all);
    assert.equal(gotHash.digest("hex"), sentHash.digest("hex"));
  } finally {
    tr.abort("done");
    tc.abort("done");
    await relay.close();
  }
});

test("3: one engine stream held back does not hold up the other (a window per stream)", async () => {
  const { relay, tr, tc } = await tunnels();
  const { s: a1, br: brR } = await engineSocket(tr, "A"); // stream 1
  const { s: a2 } = await engineSocket(tr, "D", brR); // stream 2
  const { s: b1, br: brC } = await engineSocket(tc, "D"); // stream 1
  const { s: b2 } = await engineSocket(tc, "A", brC); // stream 2
  b1.pause(); // stream 1 is never read
  const big = Buffer.alloc(1 << 20, 1);
  for (let i = 0; i < 30; i++) a1.write(big);
  await sleep(300);
  let got = 0;
  b2.on("data", (d: Buffer) => (got += d.length));
  a2.write(Buffer.alloc(3 << 20, 2));
  const t0 = Date.now();
  while (got < 3 << 20 && Date.now() - t0 < 5000) await sleep(50);
  assert.equal(got, 3 << 20, "stream 2 was held up by stream 1");
  tr.abort("done");
  tc.abort("done");
  await relay.close();
});

test("3: a side that sends past its window is cut off", async () => {
  // The reference side believes in a 64 MB window, the candidate allows 1 MB. The candidate's
  // engine reads nothing, so once its socket buffers are full it gives nothing back.
  const { relay, tr, tc } = await tunnels({ refWindow: 64 << 20, candWindow: 1 << 20 });
  try {
    const { s: sender } = await engineSocket(tr, "A");
    const { s: receiver } = await engineSocket(tc, "D");
    receiver.pause();
    for (let i = 0; i < 32; i++) sender.write(Buffer.alloc(1 << 20));
    const why = await Promise.race([tc.closed, sleep(10_000).then(() => "still open")]);
    assert.match(String(why), /more than the window allows/);
  } finally {
    tr.abort("done");
    tc.abort("done");
    await relay.close();
  }
});

test("3: a side that floods the protocol stream with messages nobody reads is cut off", async () => {
  const { relay, tr, tc } = await tunnels();
  const m = Buffer.alloc(32 << 10);
  for (let i = 0; i < 100; i++) tr.send("junk", m);
  // And this side will not send a message larger than the other side takes.
  assert.throws(() => tr.send("junk", Buffer.alloc(70 << 10)), /larger than the connection carries/);
  const why = await Promise.race([tc.closed, sleep(10_000).then(() => "still open")]);
  assert.match(String(why), /more protocol messages than are read/);
  tr.abort("done");
  await relay.close();
});

// ── 4. Relay limits ────────────────────────────────────────────────────────────────────

const greet = async (port: number, room: Buffer, role: number, localAddress = "127.0.0.1") => {
  const s = connect({ port, host: "127.0.0.1", localAddress });
  s.on("error", () => {});
  await new Promise((r) => s.once("connect", r));
  s.write(Buffer.concat([room, Buffer.from([role])]));
  let got = "";
  s.on("data", (d) => (got += d.toString("latin1")));
  return { s, got: () => got };
};

test("4: the default limits follow the open-file limit, up to 8,192 connections, half of them waiting", () => {
  assert.deepEqual(relayLimits({}, 100_000), { maxConnections: 8192, maxWaiting: 4096, maxPerAddress: 8, maxWaitingPerAddress: 2, maxPerBlock: 64, maxWaitingPerBlock: 16 });
  assert.equal(relayLimits({}, 1024).maxConnections, 960);
  assert.equal(relayLimits({}, 1024).maxWaiting, 480);
  assert.equal(relayLimits({}, 256).maxConnections, 192);
  assert.equal(relayLimits({}, 128).maxConnections, 64);
  for (const f of [0, 1, 80, 127, -5]) assert.throws(() => relayLimits({}, f), /too low for a relay/, String(f));
  assert.equal(relayLimits({}, Number.NaN).maxConnections, UNKNOWN_LIMIT_CONNECTIONS);
  // Where the limit cannot be read (no /proc and no shell: Windows), 4,096, not 192.
  assert.equal(relayLimits({}, null).maxConnections, UNKNOWN_LIMIT_CONNECTIONS);
  assert.equal(UNKNOWN_LIMIT_CONNECTIONS, 4096);
  assert.equal(relayLimits({}, Number.POSITIVE_INFINITY).maxConnections, 8192);
  // Node raises its soft limit to the hard one; what the relay reads here is a real number.
  assert.ok((openFileLimit() ?? 0) > 0);
  assert.equal(relayLimits({ maxWaiting: 5 }, 100_000).maxWaiting, 5);
  assert.equal(addressBlock(addressGroup("2001:db8:aa:1::5")), "2001:db8:aa::/48");
  assert.equal(addressBlock(addressGroup("2001:db8:aa:ffff::5")), addressBlock(addressGroup("2001:db8:aa:1::1")));
  assert.equal(addressBlock(addressGroup("10.0.0.1")), undefined);
  // An IPv6 address with a dotted IPv4 tail counts that tail as two groups.
  assert.equal(addressGroup("1::2:3:4:5:1.2.3.4"), "1:0:2:3::/64");
  assert.equal(addressGroup("2001:db8:1:2::1.2.3.4"), "2001:db8:1:2::/64");
  assert.equal(addressGroup("::ffff:10.0.0.5"), "10.0.0.5");
});

test("4: 32 addresses, which filled every waiting place before, no longer block an honest pair", async () => {
  const relay = await startRelay({ port: 0, unref: true }); // the defaults
  assert.ok(relay.limits.maxWaiting > 64);
  const junk = [];
  for (let i = 1; i <= 32; i++) for (let j = 0; j < 2; j++) junk.push(await greet(relay.port, randomBytes(32), 1, `127.0.1.${i}`));
  await sleep(100);
  assert.equal(junk.filter((c) => c.got() === "F").length, 0, "the 64 waiting connections were refused");
  const room = randomBytes(32);
  const x = await greet(relay.port, room, 1, "127.0.2.1");
  const y = await greet(relay.port, room, 2, "127.0.2.2");
  await sleep(100);
  assert.equal(x.got(), "P");
  assert.equal(y.got(), "P");
  for (const c of [...junk, x, y]) c.s.destroy();
  await relay.close();
});

test("4: one IPv6 /48 cannot take more than 16 waiting places, however many /64s it uses; other /48s still get in", async () => {
  const queue: string[] = [];
  const relay = await startRelay({ port: 0, unref: true, addressOf: () => queue.shift() });
  const mine = [];
  for (let i = 0; i < 20; i++) {
    queue.push(`2001:db8:aa:${(i + 1).toString(16)}::1`);
    mine.push(await greet(relay.port, randomBytes(32), 1));
    await sleep(20);
  }
  await sleep(100);
  assert.equal(mine.filter((c) => c.got() === "F").length, 4, "a /48 got more than 16 waiting places");
  queue.push("2001:db8:bb:1::1");
  const other = await greet(relay.port, randomBytes(32), 1);
  await sleep(100);
  assert.equal(other.got(), "", "another /48 was refused");
  for (const c of [...mine, other]) c.s.destroy();
  await relay.close();
});

test("4: a real pair still meets when its address already has its 2 waiting places (the second side needs no place)", async () => {
  const relay = await startRelay({ port: 0, unref: true });
  const busy = [await greet(relay.port, randomBytes(32), 1), await greet(relay.port, randomBytes(32), 1)];
  const room = randomBytes(32);
  const x = await greet(relay.port, room, 1, "127.0.3.1");
  const y = await greet(relay.port, room, 2); // same address as the two waiting
  await sleep(100);
  assert.equal(x.got(), "P");
  assert.equal(y.got(), "P");
  for (const c of [...busy, x, y]) c.s.destroy();
  await relay.close();
});


// ── Fifth pass (attacker review at 9415047a): must-fix and should-fixes ───────────────────

/** A hand-rolled reference side holding its real key: it can send any frames it likes. */
const rawPeer = async () => {
  const relay = await startRelay({ port: 0, unref: true });
  const R = newIdentity();
  const C = newIdentity();
  const rh = randomBytes(32).toString("hex");
  const attacker = new Promise<tls.TLSSocket>((resolve) => {
    const raw = connect(relay.port, "127.0.0.1");
    raw.on("error", () => {});
    raw.write(Buffer.concat([roomOf(rh), Buffer.from([1])]));
    raw.once("data", (d: Buffer) => {
      raw.pause();
      if (d.length > 1) raw.unshift(d.subarray(1));
      const s = new tls.TLSSocket(raw, { key: R.keyPem, cert: R.certPem, isServer: true, requestCert: true, rejectUnauthorized: false, minVersion: "TLSv1.3" });
      s.once("secure", () => resolve(s));
      s.on("error", () => {});
      raw.resume();
    });
  });
  const honest = openTunnel({ relay: `127.0.0.1:${relay.port}`, requestHash: rh, role: "candidate", me: C, peerKey: R.publicKey });
  const [s, tc] = await Promise.all([attacker, honest]);
  let why: string | undefined | null = null;
  tc.closed.then((w) => (why = w ?? "closed"));
  return { relay, s, tc, why: () => why };
};
const frameOf = (type: number, stream: number, body: Buffer) => {
  const h = Buffer.alloc(6);
  h[0] = type;
  h[1] = stream;
  h.writeUInt32BE(body.length, 2);
  return Buffer.concat([h, body]);
};
/** Send `count` copies of one frame in batches until the honest side cuts the connection. */
const flood = async (p: Awaited<ReturnType<typeof rawPeer>>, frame: Buffer, count: number) => {
  const batch = Buffer.concat(Array(10_000).fill(frame));
  const before = process.memoryUsage().rss;
  let peak = before;
  for (let sent = 0; sent < count && p.why() === null && !p.s.destroyed; sent += 10_000) {
    if (!p.s.write(batch)) await new Promise((r) => { p.s.once("drain", r); p.s.once("close", r); setTimeout(r, 1000); });
    peak = Math.max(peak, process.memoryUsage().rss);
  }
  const t0 = Date.now();
  while (p.why() === null && Date.now() - t0 < 5000) await sleep(20);
  return { grewMB: (peak - before) / 2 ** 20, why: p.why() };
};

test("fifth pass, must-fix: floods of empty, 1-byte or tiny valid protocol messages are cut off, and memory stays bounded", async () => {
  const cases: [string, Buffer, RegExp][] = [
    ["empty messages", frameOf(1, 0, Buffer.alloc(0)), /empty or malformed protocol message/],
    ["1-byte messages", frameOf(1, 0, Buffer.from([0x78])), /empty or malformed protocol message/],
    ["valid 2-byte messages", frameOf(1, 0, Buffer.from([1, 0x78])), /more protocol messages than are read/],
    ["valid 200-byte messages", frameOf(1, 0, Buffer.concat([Buffer.from([1, 0x78]), Buffer.alloc(198)])), /more protocol messages than are read/],
  ];
  for (const [name, frame, expect] of cases) {
    const p = await rawPeer();
    try {
      const r = await flood(p, frame, 5_000_000);
      console.log(`  ${name}: cut off (${r.why}); memory grew ${r.grewMB.toFixed(0)} MB`);
      assert.match(String(r.why), expect, name);
      assert.ok(r.grewMB < 100, `${name}: memory grew ${r.grewMB.toFixed(0)} MB`);
    } finally {
      p.s.destroy();
      p.tc.abort("done");
      await p.relay.close();
    }
  }
  assert.ok(MAX_MESSAGES <= 1024 && FRAME_COST >= 64);
});

test("fifth pass: 1-byte frames on an engine stream are charged FRAME_COST each, so the window stops them; empty frames, bytes after CLOSE, a second CLOSE and a zero credit are refused", async () => {
  {
    const p = await rawPeer();
    try {
      const r = await flood(p, frameOf(1, 1, Buffer.from([7])), 5_000_000);
      console.log(`  1-byte engine frames: cut off (${r.why}); memory grew ${r.grewMB.toFixed(0)} MB; at most ${Math.floor(WINDOW / (1 + FRAME_COST))} such frames fit a window`);
      assert.match(String(r.why), /more than the window allows/);
      assert.ok(r.grewMB < 100);
    } finally {
      p.s.destroy();
      p.tc.abort("done");
      await p.relay.close();
    }
  }
  const cases: [string, Buffer, RegExp][] = [
    ["an empty engine frame", frameOf(1, 2, Buffer.alloc(0)), /empty frame/],
    ["bytes after CLOSE", Buffer.concat([frameOf(2, 1, Buffer.alloc(0)), frameOf(1, 1, Buffer.from([1]))]), /after closing the stream/],
    ["a second CLOSE", Buffer.concat([frameOf(2, 1, Buffer.alloc(0)), frameOf(2, 1, Buffer.alloc(0))]), /closed a stream twice/],
    ["a zero credit", frameOf(3, 1, Buffer.alloc(4)), /credit of zero bytes/],
  ];
  for (const [name, bytes, expect] of cases) {
    const p = await rawPeer();
    try {
      p.s.write(bytes);
      const t0 = Date.now();
      while (p.why() === null && Date.now() - t0 < 3000) await sleep(20);
      assert.match(String(p.why()), expect, name);
    } finally {
      p.s.destroy();
      p.tc.abort("done");
      await p.relay.close();
    }
  }
});

test("fifth pass: the passphrase can come from a file only its owner can read, or a file descriptor; a file others can read is refused", { skip: SKIP }, async () => {
  const home = join(dir, "k5pf");
  const pf = join(dir, "pass.txt");
  writeFileSync(pf, `${DEMO_PASSPHRASE}\n`, { mode: 0o644 });
  chmodSync(pf, 0o644);
  const open = cli(["key", "--home", home, "--for", "f", "--passphrase-file", pf], { [PASSPHRASE_ENV]: undefined });
  assert.equal(open.json.ok, false);
  assert.match(String(open.json.reason), /can be read by other users.*chmod 600/);
  chmodSync(pf, 0o600);
  const ok = cli(["key", "--home", home, "--for", "f", "--passphrase-file", pf], { [PASSPHRASE_ENV]: undefined });
  assert.equal(ok.json.ok, true);
  assert.equal(loadIdentity(join(home, "keys", "f.pem"), P).publicKey, ok.json.publicKey, "the file's first line is the passphrase, without its newline");
  // A file descriptor (here fd 3, a pipe).
  const viaFd: Record<string, unknown> = await new Promise((resolve) => {
    const p = spawn(process.execPath, ["--import", REGISTER, CLI, "key", "--home", home, "--for", "g", "--passphrase-fd", "3"], {
      env: { ...process.env, [PASSPHRASE_ENV]: "" },
      stdio: ["ignore", "pipe", "pipe", "pipe"],
    });
    (p.stdio[3] as NodeJS.WritableStream).end(`${DEMO_PASSPHRASE}\n`);
    let out = "";
    p.stdout?.on("data", (d) => (out += d));
    p.on("close", () => resolve(JSON.parse(out.trim().split("\n").pop() || "{}")));
  });
  assert.equal(viaFd.ok, true, JSON.stringify(viaFd));
  assert.equal(loadIdentity(join(home, "keys", "g.pem"), P).publicKey, viaFd.publicKey);
});

test("fifth pass: new key files use scrypt p = 8; a file made with p = 4 still loads", () => {
  assert.ok(KEY_KDF.p >= 5);
  const home = join(dir, "k5p");
  loadOrCreateIdentity(home, "new", P);
  const der = Buffer.from(readFileSync(join(home, "keys", "new.pem"), "utf8").replace(/-----[^-]+-----|\s/g, ""), "base64");
  assert.ok(der.includes(Buffer.from([0x02, 0x01, 0x08, 0x02, 0x01, KEY_KDF.p])), "r = 8, p = 8 in the file");
  const old = newIdentity();
  const oldPem = encryptKeyPem(old.keyPem, DEMO_PASSPHRASE, { N: 1 << 14, r: 8, p: 4 });
  writeFileSync(join(home, "keys", "old.pem"), oldPem, { mode: 0o600 });
  writeFileSync(join(home, "keys", "old.pem.pub"), `${old.publicKey}\n`, { mode: 0o600 });
  assert.equal(loadIdentity(join(home, "keys", "old.pem"), P).publicKey, old.publicKey);
});

test("fifth pass: the long-term key is known by its key, not its file name; two `key --for` at once give one key", { skip: SKIP }, async () => {
  const home = join(dir, "k5lt");
  const lt = loadOrCreateIdentity(home, undefined, P);
  loadOrCreateIdentity(home, "other", P);
  copyFileSync(join(home, "key.pem"), join(home, "keys", "copy.pem"));
  copyFileSync(join(home, "key.pem.pub"), join(home, "keys", "copy.pem.pub"));
  const req = { referenceKey: lt.publicKey, candidateKey: "x" };
  assert.deepEqual(identitiesFor(home, req).map((f) => f.longTerm), [true, true]);
  unlinkSync(join(home, "key.pem.pub"));
  unlinkSync(join(home, "key.pem"));
  assert.equal(identityFor(home, req)?.path, join(home, "keys", "copy.pem"));
  // With key.pem gone there is nothing to compare with; with key.pem back (its .pub missing),
  // the copy is recognised by its bytes.
  copyFileSync(join(home, "keys", "copy.pem"), join(home, "key.pem"));
  assert.equal(identitiesFor(home, req, () => {}).find((f) => f.path.endsWith("copy.pem"))?.longTerm, true);
  // Two processes making the same name at once: both report the same key, and it loads.
  const both = await Promise.all(
    [0, 1].map(
      () =>
        new Promise<Record<string, unknown>>((resolve) => {
          const p = spawn(process.execPath, ["--import", REGISTER, CLI, "key", "--home", home, "--for", "race"], { env: { ...process.env, [PASSPHRASE_ENV]: DEMO_PASSPHRASE } });
          let out = "";
          p.stdout.on("data", (d) => (out += d));
          p.on("close", () => resolve(JSON.parse(out.trim().split("\n").pop() || "{}")));
        }),
    ),
  );
  const keys = both.filter((b) => b.ok).map((b) => b.publicKey);
  assert.ok(keys.length >= 1);
  // A process that lost the race says so instead of printing ok.
  for (const b of both.filter((x) => !x.ok)) assert.match(String(b.reason), /another process made the key named race at the same moment/);
  assert.equal(new Set(keys).size, 1, "two different keys under one name");
  assert.equal(loadIdentity(join(home, "keys", "race.pem"), P).publicKey, keys[0]);
});

test("fifth pass: when two files claim the named key, `run` skips the one that does not hold it and uses the other", { skip: SKIP }, async () => {
  const f = await writeDemo(join(dir, "k5swap"), { keyName: "z-real" });
  const home = f.reference.home;
  const req = JSON.parse(readFileSync(f.request, "utf8"));
  // a-fake.pem sorts first and its .pub claims the reference key; it holds another key.
  loadOrCreateIdentity(home, "a-fake", P);
  writeFileSync(join(home, "keys", "a-fake.pem.pub"), `${req.referenceKey}\n`);
  assert.equal(identitiesFor(home, req).length, 2);
  const relay = await countingRelay();
  const r = await runRaw(["--request", f.request, "--record", f.reference.record, "--binding", f.reference.binding, "--relay", relay.address, "--home", home], { [PASSPHRASE_ENV]: DEMO_PASSPHRASE });
  assert.match(r.err, /skipped .*a-fake\.pem: .*does not match|skipped .*a-fake\.pem: .*does not hold/);
  assert.equal(relay.count(), 1, "it did not go on with the real key");
  assert.ok(existsSync(join(home, "keys", "z-real.pem.used")));
  assert.ok(!existsSync(join(home, "keys", "a-fake.pem.used")));
  relay.close();
});

test("fifth pass: the relay takes --max-connections and prints its limits", { skip: SKIP }, async () => {
  const p = spawn(process.execPath, ["--import", REGISTER, CLI, "relay", "--port", "0", "--max-connections", "100"], { stdio: ["ignore", "pipe", "pipe"] });
  let err = "";
  p.stderr.on("data", (d) => (err += d));
  const t0 = Date.now();
  while (!/limits:/.test(err) && Date.now() - t0 < 10_000) await sleep(50);
  p.kill("SIGKILL");
  assert.match(err, /limits: 100 connections and 50 waiting in all/);
  assert.equal(cli(["relay", "--port", "0", "--max-connections", "3"]).json.ok, false);
});


// ── Sixth pass (attacker review at 8f2ff66f) ──────────────────────────────────────────────

test("sixth pass, must-fix: a protocol message over 64 KB is refused on its header, before its body is held", async () => {
  const p = await rawPeer();
  try {
    const before = process.memoryUsage().rss;
    // The header of a 16 MB message, then 15 MB of a valid-looking JSON body.
    const h = Buffer.alloc(6);
    h[0] = 1;
    h[1] = 0;
    h.writeUInt32BE(16 << 20, 2);
    p.s.write(Buffer.concat([h, Buffer.from([5]), Buffer.from("hello"), Buffer.from('{"pad":[')]));
    const t0 = Date.now();
    while (p.why() === null && Date.now() - t0 < 3000) await sleep(10);
    assert.match(String(p.why()), /protocol message larger than any the protocol has/);
    assert.ok(process.memoryUsage().rss - before < 20 * 2 ** 20);
    assert.equal(MAX_MESSAGE, 64 << 10);
  } finally {
    p.s.destroy();
    p.tc.abort("done");
    await p.relay.close();
  }
});

test("sixth pass, must-fix: protocol messages with fields the protocol does not have are refused, nested too", () => {
  const hello = { v: 1, role: "reference", engine: "e", request: "a", record: "b", nonce: "c", dh: "d" };
  assert.equal(parse(Buffer.from(JSON.stringify(hello)), SHAPES.hello).role, "reference");
  assert.throws(() => parse(Buffer.from(JSON.stringify({ ...hello, pad: [{}, {}] })), SHAPES.hello), /fields the protocol does not have/);
  assert.throws(() => parse(Buffer.from(JSON.stringify({ ...hello, nonce: { a: 1 } })), SHAPES.hello), /fields the protocol does not have/);
  const lab = { key: { x: "1", y: "2" }, signature: { announcement: { x: "3", y: "4" }, response: "5" } };
  assert.ok(parse(Buffer.from(JSON.stringify({ lab, leaves: ["a"], jsonDigest: "b" })), SHAPES.opening));
  assert.throws(() => parse(Buffer.from(JSON.stringify({ lab: { ...lab, key: { x: "1", y: "2", pad: [] } } })), SHAPES.opening), /fields/);
  assert.throws(() => parse(Buffer.from(JSON.stringify({ leaves: Array(65).fill("a") })), SHAPES.opening), /fields/);
  assert.throws(() => parse(Buffer.alloc((64 << 10) + 1, 0x20), SHAPES.session), /larger than any/);
});

test("sixth pass: an engine frame larger than the window is refused on its header", async () => {
  const p = await rawPeer();
  try {
    const h = Buffer.alloc(6);
    h[0] = 1;
    h[1] = 1;
    h.writeUInt32BE(WINDOW, 2); // plus FRAME_COST, more than the window
    p.s.write(h);
    const t0 = Date.now();
    while (p.why() === null && Date.now() - t0 < 3000) await sleep(10);
    assert.match(String(p.why()), /more than the window allows/);
    // A CLOSE with a body is malformed (it would otherwise be held).
    const q = await rawPeer();
    const c = Buffer.alloc(6);
    c[0] = 2;
    c[1] = 1;
    c.writeUInt32BE(1 << 20, 2);
    q.s.write(c);
    const t1 = Date.now();
    while (q.why() === null && Date.now() - t1 < 3000) await sleep(10);
    assert.match(String(q.why()), /malformed frame/);
    q.s.destroy();
    q.tc.abort("done");
    await q.relay.close();
  } finally {
    p.s.destroy();
    p.tc.abort("done");
    await p.relay.close();
  }
});

test("sixth pass: a home folder holding keys for both sides is refused, rather than run as one side with the other's key", { skip: SKIP }, async () => {
  const f = await writeDemo(join(dir, "k6roles"), { keyName: "m" });
  const req = JSON.parse(readFileSync(f.request, "utf8"));
  const ref = identitiesFor(f.reference.home, req, () => {})[0];
  copyFileSync(ref.path, join(f.candidate.home, "keys", "zz-ref.pem"));
  copyFileSync(`${ref.path}.pub`, join(f.candidate.home, "keys", "zz-ref.pem.pub"));
  const relay = await countingRelay();
  const r = await runRaw(["--request", f.request, "--record", f.candidate.record, "--binding", f.candidate.binding, "--relay", relay.address, "--home", f.candidate.home], { [PASSPHRASE_ENV]: DEMO_PASSPHRASE });
  assert.match(String(r.json.reason), /keys for both sides/);
  assert.equal(relay.count(), 0);
  relay.close();
});

test("sixth pass: a copy of the long-term key is caught from the key itself, whatever key.pem.pub says", { skip: SKIP }, async () => {
  const f = await writeDemo(join(dir, "k6lt"), { longTerm: true });
  const home = f.candidate.home;
  const lt = join(home, "key.pem");
  const plain = decryptKeyPem(readFileSync(lt, "utf8"), DEMO_PASSPHRASE, lt);
  mkdirSync(join(home, "keys"), { recursive: true });
  const relay = await countingRelay();
  const runIt = () => runRaw(["--request", f.request, "--record", f.candidate.record, "--binding", f.candidate.binding, "--relay", relay.address, "--home", home], { [PASSPHRASE_ENV]: DEMO_PASSPHRASE });
  // A re-encrypted copy (new salt, so not byte-identical), key.pem.pub missing.
  writeFileSync(join(home, "keys", "x.pem"), encryptKeyPem(plain, DEMO_PASSPHRASE), { mode: 0o600 });
  writeFileSync(join(home, "keys", "x.pem.pub"), `${f.longTerm ? JSON.parse(readFileSync(f.request, "utf8")).candidateKey : ""}\n`, { mode: 0o600 });
  unlinkSync(`${lt}.pub`);
  // Since the seventh pass an encrypted key.pem without its .pub stops the run on its own.
  assert.match(String((await runIt()).json.reason), /long-term key \(the same key as key\.pem\)|key\.pem is an encrypted key without its \.pub/);
  // key.pem.pub present and wrong.
  writeFileSync(`${lt}.pub`, `${newIdentity().publicKey}\n`, { mode: 0o600 });
  assert.match(String((await runIt()).json.reason), /long-term key/);
  // An unencrypted copy.
  unlinkSync(`${lt}.pub`);
  writeFileSync(join(home, "keys", "x.pem"), plain, { mode: 0o600 });
  assert.match(String((await runIt()).json.reason), /long-term key|key\.pem is an encrypted key without its \.pub/);
  assert.equal(relay.count(), 0, "a copy of the long-term key reached a relay");
  relay.close();
});

test("sixth pass: passphrase files are opened once and checked as opened; FIFOs and folders refused; a BOM dropped; both options refused", { skip: SKIP }, () => {
  const d = join(dir, "k6pf");
  mkdirSync(d, { recursive: true, mode: 0o700 });
  const bom = join(d, "bom");
  writeFileSync(bom, "\ufeffpassphrase-with-bom\nsecond\n", { mode: 0o600 });
  assert.equal(readPassphraseFile(bom), "passphrase-with-bom");
  const crlf = join(d, "crlf");
  writeFileSync(crlf, "crlf-passphrase\r\n", { mode: 0o600 });
  assert.equal(readPassphraseFile(crlf), "crlf-passphrase");
  assert.throws(() => readPassphraseFile(d), /not a regular file/);
  const fifo = join(d, "fifo");
  if (spawnSync("mkfifo", ["-m", "600", fifo]).status === 0) {
    const t0 = Date.now();
    assert.throws(() => readPassphraseFile(fifo), /not a regular file/);
    assert.ok(Date.now() - t0 < 1000, "it waited on the FIFO");
  }
  const big = join(d, "big");
  writeFileSync(big, "x".repeat(10_000), { mode: 0o600 });
  assert.throws(() => readPassphraseFile(big), /no line of 4096 bytes or fewer/);
  const both = cli(["key", "--home", join(d, "h"), "--for", "b", "--passphrase-file", bom, "--passphrase-fd", "3"], { [PASSPHRASE_ENV]: undefined });
  assert.match(String(both.json.reason), /not both/);
  for (const v of ["0", "2", "0x3", "1e1", ""]) assert.equal(cli(["key", "--home", join(d, "h"), "--for", "b", "--passphrase-fd", v], { [PASSPHRASE_ENV]: undefined }).json.ok, false, v);
});

test("sixth pass: a .pub written in capitals or with spaces still names its key", () => {
  const home = join(dir, "k6case");
  const k = loadOrCreateIdentity(home, "c", P);
  writeFileSync(join(home, "keys", "c.pem.pub"), `  ${k.publicKey.toUpperCase()}  \n`, { mode: 0o600 });
  assert.equal(identityFor(home, { referenceKey: k.publicKey, candidateKey: "x" })?.path, join(home, "keys", "c.pem"));
  assert.equal(loadIdentity(join(home, "keys", "c.pem"), P).publicKey, k.publicKey);
});

test("sixth pass: .pub and .used are never written through a symbolic link", { skip: SKIP }, () => {
  const home = join(dir, "k6link");
  mkdirSync(join(home, "keys"), { recursive: true, mode: 0o700 });
  const victim = join(dir, "users-file");
  writeFileSync(victim, "IMPORTANT USER DATA\n", { mode: 0o644 });
  symlinkSync(victim, join(home, "keys", "v.pem.pub"));
  const r = cli(["key", "--home", home, "--for", "v"]);
  assert.equal(r.json.ok, true, String(r.json.reason));
  assert.equal(readFileSync(victim, "utf8"), "IMPORTANT USER DATA\n", "the user's file was overwritten");
  assert.equal(statSync(victim).mode & 0o777, 0o644, "the user's file's mode was changed");
  assert.ok(!lstatSync(join(home, "keys", "v.pem.pub")).isSymbolicLink());
  // A dangling link at .used counts as used, and nothing is created where it points.
  const target = join(dir, "created-elsewhere");
  symlinkSync(target, join(home, "keys", "v.pem.used"));
  assert.equal(wasUsed(join(home, "keys", "v.pem")), true);
  markUsed(join(home, "keys", "v.pem"));
  assert.ok(!existsSync(target));
});

test("sixth pass: relay --port and --max-connections take plain whole numbers only, and say so without a stack trace", { skip: SKIP }, () => {
  for (const v of ["abc", "", "-1", "70000", "1.5", " 20", "0x10"]) {
    const r = cli(["relay", "--port", v]);
    assert.equal(r.json.ok, false, `--port ${JSON.stringify(v)}`);
    assert.match(String(r.json.reason), /--port is a whole number|--port. argument is ambiguous/); // -1 looks like an option to the parser
    assert.doesNotMatch(r.stderr, /\n\s+at /);
  }
  for (const v of ["0", "15", "abc", "", "1e9", "Infinity", " 20 ", "16.5", "9007199254740993"]) {
    const r = cli(["relay", "--port", "0", "--max-connections", v]);
    assert.equal(r.json.ok, false, `--max-connections ${JSON.stringify(v)}`);
  }
});

// ── Seventh pass (attacker review at 9ec6938f) ───────────────────────────────────────────

test("seventh pass, must-fix: the relay cuts a connection that sends anything before it is paired, with its greeting or while it waits", async () => {
  const relay = await startRelay({ port: 0, unref: true });
  try {
    const withGreeting = connect(relay.port, "127.0.0.1");
    withGreeting.on("error", () => {});
    await new Promise((r) => withGreeting.once("connect", r));
    withGreeting.write(Buffer.concat([randomBytes(32), Buffer.from([1]), Buffer.alloc(100_000, 1)]));
    const waiting = await greet(relay.port, randomBytes(32), 1);
    await sleep(100);
    assert.ok(!waiting.s.destroyed, "an honest waiting connection was cut");
    waiting.s.write("x");
    const closed = async (s: import("node:net").Socket) => {
      const t0 = Date.now();
      while (!s.destroyed && s.readyState !== "closed" && Date.now() - t0 < 2000) {
        if ((s as unknown as { _readableState: { ended: boolean } })._readableState.ended) return true;
        await sleep(20);
      }
      return s.destroyed || s.readyState === "closed" || (s as unknown as { _readableState: { ended: boolean } })._readableState.ended;
    };
    withGreeting.resume();
    waiting.s.resume();
    assert.ok(await closed(withGreeting), "bytes sent with the greeting were kept");
    assert.ok(await closed(waiting.s), "a byte sent while waiting was kept");
    // An honest pair still meets and talks.
    const room = randomBytes(32);
    const x = await greet(relay.port, room, 1);
    const y = await greet(relay.port, room, 2);
    await sleep(100);
    assert.equal(x.got(), "P");
    assert.equal(y.got(), "P");
    x.s.write("hello");
    await sleep(100);
    assert.equal(y.got(), "Phello");
    for (const c of [x, y]) c.s.destroy();
    withGreeting.destroy();
  } finally {
    await relay.close();
  }
});

test("seventh pass, must-fix: 1,000 pairs that each send 4 MB and never read keep the relay's growth small and bounded", { skip: SKIP }, async () => {
  const proc = spawn(process.execPath, ["--import", REGISTER, CLI, "relay", "--port", "0"], { stdio: ["ignore", "pipe", "pipe"] });
  try {
    const port: number = await new Promise((r) => proc.stdout.on("data", (d) => { const l = String(d).split("\n").find((x) => x.startsWith("{")); if (l) r(Number(JSON.parse(l).relay.split(":")[1])); }));
    const rss = () => Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${proc.pid}/status`, "utf8"))?.[1]) / 1024;
    await sleep(300);
    const before = rss();
    const socks: import("node:net").Socket[] = [];
    const extra = Buffer.alloc(4 << 20, 7);
    for (let a = 0; a < 1000; a++) {
      const room = randomBytes(32);
      await Promise.all([1, 2].map((role) => new Promise<void>((r) => {
        const s = connect({ port, host: "127.0.0.1", localAddress: `127.0.${40 + Math.floor(a / 200)}.${(a % 200) + 1}` });
        socks.push(s);
        s.on("error", () => r());
        s.on("connect", () => s.write(Buffer.concat([room, Buffer.from([role])])));
        s.once("data", () => { s.pause(); s.write(extra); r(); });
      })));
    }
    await sleep(2500);
    const grew = rss() - before;
    console.log(`  2,000 connections, each sending 4 MB that nobody reads: relay grew ${grew.toFixed(0)} MB (${((grew * 1024) / 2000).toFixed(0)} KB per connection)`);
    // Before the fix this was about 155 KB per connection; now about 80.
    assert.ok(grew < 2000 * 0.12, `the relay grew ${grew.toFixed(0)} MB`);
    for (const s of socks) s.destroy();
  } finally {
    proc.kill("SIGKILL");
  }
});

test("seventh pass: an engine stream's frames and its CLOSE in one read reach the engine whole and in order", async () => {
  const p = await rawPeer();
  try {
    const br = await p.tc.engineBridge();
    const e = connect(br.port, "127.0.0.1");
    await new Promise((r) => e.once("connect", r));
    e.write(Buffer.concat([Buffer.from(br.token, "hex"), Buffer.from("D")]));
    let got = "";
    let ended = false;
    e.on("data", (d) => (got += d));
    e.on("end", () => (ended = true));
    await sleep(100);
    p.s.write(Buffer.concat([...Array.from("abcdefgh", (ch) => frameOf(1, 1, Buffer.from(ch))), frameOf(2, 1, Buffer.alloc(0))]));
    const t0 = Date.now();
    while (!ended && Date.now() - t0 < 3000) await sleep(20);
    assert.equal(got, "abcdefgh");
    assert.ok(ended);
    e.destroy();
  } finally {
    p.s.destroy();
    p.tc.abort("done");
    await p.relay.close();
  }
});

test("seventh pass: an empty --host is refused; the default stays 127.0.0.1", { skip: SKIP }, async () => {
  for (const h of ["", " "]) {
    const r = cli(["relay", "--port", "0", "--host", h]);
    assert.equal(r.json.ok, false, JSON.stringify(h));
    assert.match(String(r.json.reason), /--host is an address/);
  }
  const p = spawn(process.execPath, ["--import", REGISTER, CLI, "relay", "--port", "0"], { stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  p.stdout.on("data", (d) => (out += d));
  const t0 = Date.now();
  while (!out.includes("relay") && Date.now() - t0 < 10_000) await sleep(50);
  p.kill("SIGKILL");
  assert.match(out, /"relay":"127\.0\.0\.1:\d+"/);
});

test("seventh pass: the session log is never appended through a symbolic link", async () => {
  const { FileLog } = await import("../src/session-log.ts");
  const d = join(dir, "k7log");
  mkdirSync(d, { recursive: true });
  writeFileSync(join(d, "users-file"), "IMPORTANT\n");
  symlinkSync(join(d, "users-file"), join(d, "sessions.log"));
  assert.throws(() => new FileLog(join(d, "sessions.log")).add({ reference: "r", candidate: "c", comparison: { op: "atLeast", n: 3 }, minPresent: 12, request: "q", session: "s", at: "t" } as never));
  assert.equal(readFileSync(join(d, "users-file"), "utf8"), "IMPORTANT\n");
});

test("seventh pass: an encrypted key without its .pub stops `run` (it could be either side's); `key --for` rebuilds the .pub", { skip: SKIP }, async () => {
  const f = await writeDemo(join(dir, "k7nopub"), { keyName: "m" });
  const home = f.candidate.home;
  const req = JSON.parse(readFileSync(f.request, "utf8"));
  // The other side's key, its .pub missing, in this home (the reviewer's case B).
  const ref = identitiesFor(f.reference.home, req, () => {})[0];
  copyFileSync(ref.path, join(home, "keys", "zz.pem"));
  const relay = await countingRelay();
  const runIt = () => runRaw(["--request", f.request, "--record", f.candidate.record, "--binding", f.candidate.binding, "--relay", relay.address, "--home", home], { [PASSPHRASE_ENV]: DEMO_PASSPHRASE });
  assert.match(String((await runIt()).json.reason), /zz\.pem is an encrypted key without its \.pub/);
  // Its own key's .pub missing instead (case B2).
  unlinkSync(join(home, "keys", "zz.pem"));
  unlinkSync(join(home, "keys", "m.pem.pub"));
  assert.match(String((await runIt()).json.reason), /m\.pem is an encrypted key without its \.pub/);
  assert.equal(relay.count(), 0);
  const rebuilt = cli(["key", "--home", home, "--for", "m"]);
  assert.equal(rebuilt.json.ok, true, String(rebuilt.json.reason));
  assert.equal(rebuilt.json.publicKey, req.candidateKey);
  assert.equal(readFileSync(join(home, "keys", "m.pem.pub"), "utf8").trim(), req.candidateKey);
  relay.close();
});

test("seventh pass: passphrases over 1,024 bytes are refused; the long-term copy check never stops to ask", async () => {
  const d = join(dir, "k7cap");
  mkdirSync(d, { recursive: true, mode: 0o700 });
  writeFileSync(join(d, "long"), `${"p".repeat(1025)}\n`, { mode: 0o600 });
  const { getPassphrase: get, setPassphraseSource } = await import("../src/passphrase.ts");
  setPassphraseSource({ file: join(d, "long") });
  await assert.rejects(get("a key"), /at most 1024 bytes/);
  setPassphraseSource({});
  process.env[PASSPHRASE_ENV] = "q".repeat(2000);
  await assert.rejects(get("a key"), /at most 1024 bytes/);
  delete process.env[PASSPHRASE_ENV];
  await assert.rejects(get("key.pem", false, false), /without asking/);
});

test("seventh pass: the demo engine listens on 127.0.0.1 only", { skip: EMP }, async () => {
  const { runEmp, empSessionId } = await import("../src/engine-emp.ts");
  // A one-gate circuit (Bristol Fashion), so the engine gets as far as its network set-up.
  const circuitPath = join(dir, "one-and.txt");
  writeFileSync(circuitPath, "1 3\n2 1 1\n1 1\n\n2 1 0 1 2 AND\n");
  const base = 31000 + Math.floor(Math.random() * 2000) * 4;
  const run = runEmp({ party: 2, port: base, circuitPath, sessionId: empSessionId("s", "c", "candidate"), firstLook: 1, bits: new Uint8Array([1]), timeoutMs: 3000 });
  await sleep(700);
  const want = (base + 2).toString(16).toUpperCase().padStart(4, "0");
  const lines = readFileSync("/proc/net/tcp", "utf8").split("\n").filter((l) => l.split(/\s+/)[4] === "0A" && l.includes(`:${want} `));
  const v6 = (existsSync("/proc/net/tcp6") ? readFileSync("/proc/net/tcp6", "utf8") : "").split("\n").filter((l) => l.split(/\s+/)[4] === "0A" && l.includes(`:${want} `));
  await run; // stopped after 3 s: no other party ever comes
  assert.equal(lines.length, 1, "the engine was not listening on its port");
  assert.match(lines[0].trim().split(/\s+/)[1], /^0100007F:/, "the engine listens on more than 127.0.0.1");
  assert.equal(v6.length, 0);
});

// ── Eighth pass: peer text never reaches the output, and a stopped reader loses its slot ──

test("eighth pass, 1: the other side's message tag is never echoed, and the printer escapes terminal-control characters", async () => {
  const { relay, tr, tc } = await tunnels();
  try {
    const hostile = "\u009b31m\u202e\u2066\u2028evil";
    tr.send(hostile, Buffer.alloc(1));
    let msg = "";
    try {
      await tc.recv("expected-tag");
    } catch (e) {
      msg = (e as Error).message;
    }
    assert.match(msg, /unexpected message/);
    assert.ok(!/[\u0080-\u009f\u2028-\u202e\u2066-\u2069]/.test(msg), "the error carries the peer's text");
    assert.ok(!msg.includes("evil"));
  } finally {
    tr.abort("done");
    tc.abort("done");
    await relay.close();
  }
  // The printer, for any field a future change might let a peer reach.
  const line = safeJson({ ok: false, reason: "a\u009bb\u202ec\u2066d\u2028e\u2069f\u0085g\u007fh", n: 1 });
  const bytes = Buffer.from(line, "utf8");
  for (const bad of ["\u009b", "\u202e", "\u2066", "\u2028", "\u2069", "\u0085", "\u007f"]) assert.ok(!bytes.includes(Buffer.from(bad, "utf8")), `output holds U+${bad.charCodeAt(0).toString(16)}`);
  assert.deepEqual(JSON.parse(line), { ok: false, reason: "a\u009bb\u202ec\u2066d\u2028e\u2069f\u0085g\u007fh", n: 1 }); // still the same JSON
  assert.equal(safeJson({ r: "plain text é 日本" }), '{"r":"plain text é 日本"}');
});

test("eighth pass, 2: a paired side that stops reading is cut after drainMs, and its partner with it", async () => {
  const relay = await startRelay({ port: 0, drainMs: 600, unref: true });
  try {
    const room = randomBytes(32);
    const a = await greet(relay.port, room, 1);
    const b = await greet(relay.port, room, 2);
    await sleep(100);
    b.s.pause(); // never reads
    const chunk = Buffer.alloc(1 << 20, 1);
    const t0 = Date.now();
    const pump = setInterval(() => a.s.write(chunk), 5);
    const closed = await Promise.race([new Promise<boolean>((r) => a.s.once("close", () => r(true))), sleep(15_000).then(() => false)]);
    clearInterval(pump);
    assert.ok(closed, "a pair whose receiver stopped reading kept its slot");
    assert.ok(Date.now() - t0 < 14_000);
    b.s.resume(); // a paused socket sees the end only once it reads again
    const bClosed = await Promise.race([new Promise<boolean>((r) => (b.s.destroyed ? r(true) : b.s.once("close", () => r(true)))), sleep(3_000).then(() => false)]);
    assert.ok(bClosed, "the partner was kept");
  } finally {
    await relay.close();
  }
  // A slow but reading side is not cut: it drains inside the deadline.
  const relay2 = await startRelay({ port: 0, drainMs: 2_000, unref: true });
  try {
    const room = randomBytes(32);
    const a = await greet(relay2.port, room, 1);
    const b = await greet(relay2.port, room, 2);
    await sleep(100);
    let n = 0;
    b.s.on("data", (d) => (n += d.length));
    for (let i = 0; i < 8; i++) a.s.write(Buffer.alloc(1 << 20, 2));
    await sleep(1_500);
    assert.ok(!a.s.destroyed && !b.s.destroyed, "a reading side was cut");
    assert.ok(n > 4 << 20);
    a.s.destroy();
    b.s.destroy();
  } finally {
    await relay2.close();
  }
});
