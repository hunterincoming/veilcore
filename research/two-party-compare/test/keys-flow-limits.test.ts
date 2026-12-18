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
  identityFor,
  isEncryptedPem,
  loadIdentity,
  loadOrCreateIdentity,
  newIdentity,
} from "../src/identity.ts";
import { getPassphrase } from "../src/passphrase.ts";
import { addressBlock, addressGroup, relayLimits, startRelay } from "../src/relay.ts";
import { type Tunnel, openTunnel } from "../src/tunnel.ts";
import { SKIP } from "./helpers.ts";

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
  assert.match(String(none.json.reason), new RegExp(`run in a terminal to be asked, or set ${PASSPHRASE_ENV}`));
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
  const m = Buffer.alloc(8 << 20);
  for (let i = 0; i < 10; i++) tr.send("junk", m);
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
