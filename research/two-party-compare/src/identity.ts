// A side's long-term key for the encrypted channel between the two helpers (tunnel.ts).
// Ed25519. Its public key, as hex of the standard SubjectPublicKeyInfo encoding, is what a
// request pins for each side (request.ts `referenceKey`, `candidateKey`).
//
// TLS needs a certificate, so this makes a minimal self-signed X.509 certificate around the
// key. Nothing trusts the certificate as such: each side checks only that the other side's
// public key is the one the request names, and TLS 1.3 proves the other side holds the
// matching private key (its CertificateVerify signature over the handshake).
//
// A key pinned in a request must be a real Ed25519 public key: canonically encoded and not
// of small order. A small-order key (for example the identity point) lets anyone forge a
// signature without a private key, so such keys are refused here (isPublicKeyHex), which is
// the check both the request and the connection use.
//
// Keys per request. The TLS server's certificate goes to whoever answers its handshake, so a
// relay that plays the other side learns that side's public key (it still cannot connect:
// the other side's key is pinned too). With one long-term key that links one holder across
// requests. So each new key is a key for one request by default (`key`, kept in
// keys/NAME.pem), and `run` uses whichever of its keys the request names. The home folder's
// long-term key.pem is made and used only when asked for (`key --long-term`,
// `run --long-term-key`).
//
// The candidate side (the TLS client) is protected by timing, not by design: in TLS 1.3 the
// client sends its certificate with its Finished message, and this helper checks the
// server's key only after the handshake completes. A relay that plays the server therefore
// receives the candidate's certificate too before the candidate hangs up. So per-request keys
// matter for both sides.
// SPDX-License-Identifier: Apache-2.0

import { X509Certificate, createCipheriv, createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, scryptSync, sign } from "node:crypto";
import { closeSync, constants, existsSync, fchmodSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, statSync, unlinkSync, writeSync } from "node:fs";
import { join } from "node:path";

export type Identity = {
  /** PEM, PKCS#8. */
  keyPem: string;
  /** PEM, the self-signed certificate around the public key. */
  certPem: string;
  /** Hex of the public key's SubjectPublicKeyInfo DER (88 hex characters for Ed25519). */
  publicKey: string;
};

// ── a small DER writer, enough for one certificate shape ─────────────────────────────────

const len = (n: number): Buffer => {
  if (n < 0x80) return Buffer.from([n]);
  const b: number[] = [];
  for (let v = n; v > 0; v >>= 8) b.unshift(v & 0xff);
  return Buffer.from([0x80 | b.length, ...b]);
};
const tlv = (tag: number, body: Buffer): Buffer => Buffer.concat([Buffer.from([tag]), len(body.length), body]);
const seq = (...parts: Buffer[]) => tlv(0x30, Buffer.concat(parts));
const set = (...parts: Buffer[]) => tlv(0x31, Buffer.concat(parts));
const oid = (bytes: number[]) => tlv(0x06, Buffer.from(bytes));
const utf8 = (s: string) => tlv(0x0c, Buffer.from(s, "utf8"));
const int = (b: Buffer) => tlv(0x02, b[0] & 0x80 ? Buffer.concat([Buffer.from([0]), b]) : b);
const bitString = (b: Buffer) => tlv(0x03, Buffer.concat([Buffer.from([0]), b]));
const utcTime = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return tlv(0x17, Buffer.from(`${p(d.getUTCFullYear() % 100)}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`));
};
const ED25519 = seq(oid([0x2b, 0x65, 0x70])); // 1.3.101.112
const COMMON_NAME = [0x55, 0x04, 0x03]; // 2.5.4.3

/** A self-signed certificate for an Ed25519 key, valid 2026-2049 (the dates are not checked). */
export const selfSignedCert = (keyPem: string): string => {
  const key = createPrivateKey(keyPem);
  const spki = createPublicKey(key).export({ type: "spki", format: "der" });
  const name = seq(set(seq(oid(COMMON_NAME), utf8("veilcore-compare research demo"))));
  const serial = randomBytes(16);
  // Positive and minimally encoded: a leading 0x00 byte is invalid DER, which OpenSSL
  // refuses ("illegal padding"); before this fix that failed about one key in 128.
  serial[0] = (serial[0] & 0x7f) | 0x40;
  const tbs = seq(
    tlv(0xa0, int(Buffer.from([2]))), // version 3
    int(serial),
    ED25519,
    name,
    seq(utcTime(new Date(Date.UTC(2026, 0, 1))), utcTime(new Date(Date.UTC(2049, 11, 31)))),
    name,
    spki,
  );
  const cert = seq(tbs, ED25519, bitString(sign(null, tbs, key)));
  const pem = `-----BEGIN CERTIFICATE-----\n${cert.toString("base64").match(/.{1,64}/g)?.join("\n")}\n-----END CERTIFICATE-----\n`;
  // Check it reads back and verifies under its own key before anyone uses it.
  const x = new X509Certificate(pem);
  if (!x.verify(createPublicKey(key))) throw new Error("the certificate did not verify");
  return pem;
};

export const publicKeyHex = (keyPem: string): string =>
  createPublicKey(createPrivateKey(keyPem)).export({ type: "spki", format: "der" }).toString("hex");

/** A new identity, in memory. */
export const newIdentity = (): Identity => {
  const { privateKey } = generateKeyPairSync("ed25519");
  const keyPem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  return { keyPem, certPem: selfSignedCert(keyPem), publicKey: publicKeyHex(keyPem) };
};

// ── key files, encrypted at rest ─────────────────────────────────────────────────────────
//
// A key file is standard encrypted PKCS#8 (PEM "ENCRYPTED PRIVATE KEY", RFC 5958 and RFC 8018
// PBES2): the key from the passphrase by scrypt (RFC 7914), then AES-256-CBC. It is the same
// layout `openssl pkcs8 -topk8 -scrypt` writes, so OpenSSL can read it. Node has no option to
// write scrypt-encrypted PKCS#8, so the outer layer is written here with Node's own scrypt and
// AES; Node (OpenSSL) reads it back, and every file is checked to read back before it is kept.
//
// scrypt cost: N = 2^14, r = 8 (16 MB, the most OpenSSL's PKCS#8 reader accepts by default) and
// p = 8 (eight times the work at the same memory; OWASP's floor at this N and r is p = 5).
// About a quarter of a second per try here (0.13 s at p = 4). The cost is stored in each file, so files made with
// an earlier setting (p = 4) still load.
//
// The passphrase never comes from the command line: from a prompt, a file readable only by its
// owner (--passphrase-file), a file descriptor (--passphrase-fd), or VC2PC_KEY_PASSPHRASE for
// a scripted run (passphrase.ts). Next to each key is NAME.pem.pub, its public key in the
// request's hex form, so finding which key a request names needs no passphrase.
// Old unencrypted key files still load, with a warning.

export const PASSPHRASE_ENV = "VC2PC_KEY_PASSPHRASE";
export const KEY_KDF = { N: 1 << 14, r: 8, p: 8 };
/** A new key's passphrase must be at least this long. */
export const MIN_PASSPHRASE = 8;

const PBES2 = [0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x05, 0x0d]; // 1.2.840.113549.1.5.13
const SCRYPT = [0x2b, 0x06, 0x01, 0x04, 0x01, 0xda, 0x47, 0x04, 0x0b]; // 1.3.6.1.4.1.11591.4.11
const AES256_CBC = [0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x01, 0x2a]; // 2.16.840.1.101.3.4.1.42
const octets = (b: Buffer) => tlv(0x04, b);
const uint = (n: number) => {
  const b: number[] = [];
  for (let v = n; v > 0; v = Math.floor(v / 256)) b.unshift(v & 0xff);
  return int(Buffer.from(b.length ? b : [0]));
};
const pemOf = (label: string, der: Buffer) => `-----BEGIN ${label}-----\n${der.toString("base64").match(/.{1,64}/g)?.join("\n")}\n-----END ${label}-----\n`;

export const isEncryptedPem = (text: string): boolean => text.includes("-----BEGIN ENCRYPTED PRIVATE KEY-----");

/** The key in `keyPem`, as encrypted PKCS#8 PEM under `passphrase` (scrypt, AES-256-CBC). */
export const encryptKeyPem = (keyPem: string, passphrase: string, kdf = KEY_KDF): string => {
  if (typeof passphrase !== "string" || passphrase.length === 0) throw new Error("a key file needs a passphrase");
  const der = createPrivateKey(keyPem).export({ type: "pkcs8", format: "der" });
  const salt = randomBytes(16);
  const iv = randomBytes(16);
  const key = scryptSync(Buffer.from(passphrase, "utf8"), salt, 32, { N: kdf.N, r: kdf.r, p: kdf.p, maxmem: 64 * 1024 * 1024 });
  const c = createCipheriv("aes-256-cbc", key, iv);
  const enc = Buffer.concat([c.update(der), c.final()]);
  key.fill(0);
  der.fill(0);
  const info = seq(
    seq(oid(PBES2), seq(seq(oid(SCRYPT), seq(octets(salt), uint(kdf.N), uint(kdf.r), uint(kdf.p))), seq(oid(AES256_CBC), octets(iv)))),
    octets(enc),
  );
  const pem = pemOf("ENCRYPTED PRIVATE KEY", info);
  // It must read back, with this passphrase, to the same key.
  if (publicKeyHex(decryptKeyPem(pem, passphrase, "the new key file")) !== publicKeyHex(keyPem)) throw new Error("the encrypted key did not read back");
  return pem;
};

/** The plain PKCS#8 PEM inside an encrypted key file (kept in memory only). */
export const decryptKeyPem = (pem: string, passphrase: string, what: string): string => {
  try {
    return createPrivateKey({ key: pem, format: "pem", passphrase }).export({ type: "pkcs8", format: "pem" }).toString();
  } catch {
    throw new Error(`the passphrase for ${what} is wrong, or the file is damaged`);
  }
};

const NAME = /^[A-Za-z0-9._-]{1,64}$/;

const keyPath = (home: string, name?: string): string => {
  if (name === undefined) return join(home, "key.pem");
  if (!NAME.test(name) || name.startsWith(".")) throw new Error("a key name is letters, digits, dot, dash or underscore, up to 64");
  return join(home, "keys", `${name}.pem`);
};

/** A fresh name for a key for one request: the date and 8 random hex characters. */
export const newKeyName = (): string => `request-${new Date().toISOString().slice(0, 10)}-${randomBytes(4).toString("hex")}`;

type Warn = (line: string) => void;
const stderr: Warn = (l) => console.error(l);
export type KeyOptions = { passphrase?: string; warn?: Warn };

/**
 * Write a file only its owner can read. Never through a symbolic link (O_NOFOLLOW): someone who
 * can write in the home folder could otherwise point NAME.pem.pub at another of the user's
 * files and have it overwritten. `exclusive` also refuses a file that already exists.
 */
const writePrivate = (path: string, text: string, exclusive = false) => {
  const fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_NOFOLLOW | (exclusive ? constants.O_EXCL : constants.O_TRUNC), 0o600);
  try {
    fchmodSync(fd, 0o600);
    writeSync(fd, text);
  } finally {
    closeSync(fd);
  }
};
/** Whether anything (a file, or a link, even a dangling one) is at `path`. */
const present = (path: string) => {
  try {
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
};
const exists = (e: unknown) => (e as { code?: string }).code === "EEXIST";

/**
 * Make a new key file at `path`, encrypted under `passphrase`, and its .pub. The key file is
 * created exclusively: if another process made it first, this throws EEXIST and theirs stays.
 */
const createKeyFile = (path: string, passphrase: string | undefined): void => {
  if (passphrase === undefined) throw new Error(`a new key needs a passphrase: run in a terminal to be asked, or give --passphrase-file or ${PASSPHRASE_ENV}`);
  if (passphrase.length < MIN_PASSPHRASE) throw new Error(`the passphrase is shorter than ${MIN_PASSPHRASE} characters`);
  const { privateKey } = generateKeyPairSync("ed25519");
  const plain = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  writePrivate(path, encryptKeyPem(plain, passphrase), true);
  // This process owns the new key, so whatever sits at its .pub (a stale file, or a planted
  // link) is removed first; unlink removes a link, not what it points to.
  if (present(`${path}.pub`)) unlinkSync(`${path}.pub`);
  writePrivate(`${path}.pub`, `${publicKeyHex(plain)}\n`, true);
};

/**
 * The public key of the key file at `path`, without the passphrase: from NAME.pem.pub, or, for
 * an old unencrypted file, from the key itself (and then the .pub is written). Throws for an
 * encrypted file with no .pub.
 */
export const publicKeyOfFile = (path: string): string => {
  if (existsSync(`${path}.pub`)) {
    const pub = readFileSync(`${path}.pub`, "utf8").trim().toLowerCase();
    if (!isPublicKeyHex(pub)) throw new Error(`${path}.pub does not hold a public key`);
    return pub;
  }
  const text = readFileSync(path, "utf8");
  if (isEncryptedPem(text)) throw new Error(`${path}.pub is missing, and the key is encrypted`);
  const pub = publicKeyHex(text);
  try {
    writePrivate(`${path}.pub`, `${pub}\n`);
  } catch {
    // A read-only folder: the public key is still known; it is just not saved.
  }
  return pub;
};

/**
 * Read the key file at `path`. An encrypted file needs `passphrase`; an old unencrypted one
 * loads with a warning. Warns if others can read the file. The key must match its .pub.
 */
export const loadIdentity = (path: string, o: KeyOptions = {}): Identity => {
  const warn = o.warn ?? stderr;
  const mode = statSync(path).mode & 0o777;
  if (mode & 0o077) warn(`warning: ${path} can be read by other users of this computer (mode ${mode.toString(8)}); run: chmod 600 ${path}`);
  const text = readFileSync(path, "utf8");
  let keyPem: string;
  if (isEncryptedPem(text)) {
    if (o.passphrase === undefined) throw new Error(`${path} is encrypted: run in a terminal to be asked for its passphrase, or give --passphrase-file or ${PASSPHRASE_ENV}`);
    keyPem = decryptKeyPem(text, o.passphrase, path);
  } else {
    keyPem = text;
    warn(`warning: ${path} is not encrypted: anyone who copies the file has the key. A new key (veilcore-compare key) is encrypted with a passphrase`);
  }
  if (createPrivateKey(keyPem).asymmetricKeyType !== "ed25519") throw new Error(`${path} is not an Ed25519 key`);
  const publicKey = publicKeyHex(keyPem);
  if (existsSync(`${path}.pub`) && readFileSync(`${path}.pub`, "utf8").trim().toLowerCase() !== publicKey) throw new Error(`${path}.pub does not match the key in ${path}`);
  return { keyPem, certPem: selfSignedCert(keyPem), publicKey };
};

/**
 * A key kept in a helper's home folder, made on first use: key.pem (the long-term key), or
 * keys/NAME.pem (a key for one request). New files are encrypted under `passphrase` (mode 0600).
 */
export const loadOrCreateIdentity = (home: string, name?: string, o: KeyOptions = {}): Identity => {
  const path = keyPath(home, name);
  mkdirSync(join(path, ".."), { recursive: true, mode: 0o700 });
  if (!existsSync(path))
    try {
      createKeyFile(path, o.passphrase);
    } catch (e) {
      if (!exists(e)) throw e;
    }
  return loadIdentity(path, o);
};

/** Make (first time) a key file and return its public key; an existing file needs no passphrase. */
export const ensureKeyFile = (home: string, name: string | undefined, passphrase: () => string | undefined): { path: string; publicKey: string; created: boolean } => {
  const path = keyPath(home, name);
  mkdirSync(join(path, ".."), { recursive: true, mode: 0o700 });
  const created = !present(path);
  if (created)
    try {
      createKeyFile(path, passphrase());
    } catch (e) {
      // Another process made this name's key at the same moment. Its key, under its
      // passphrase, is the one kept; this one says so rather than print a key it did not make.
      if (exists(e)) throw new Error(`another process made the key named ${name ?? "key.pem"} at the same moment, with its own passphrase; nothing was made here. Run the command again to see that key, or choose another name`);
      throw e;
    }
  else if (keysWithoutPub(home).includes(path)) {
    // An encrypted key whose .pub is missing: rebuild the .pub from the key itself.
    const pass = passphrase();
    if (pass === undefined) throw new Error(`${path}.pub is missing; its passphrase is needed to rebuild it`);
    const pub = publicKeyHex(decryptKeyPem(readFileSync(path, "utf8"), pass, path));
    if (present(`${path}.pub`)) unlinkSync(`${path}.pub`);
    writePrivate(`${path}.pub`, `${pub}\n`, true);
  }
  return { path, publicKey: publicKeyOfFile(path), created };
};

/**
 * A key for one request is marked "used" (a file next to it, NAME.pem.used) as soon as `run`
 * connects to a relay with it, before the handshake: a relay can capture the key during the
 * handshake even when that run then fails, and nothing reaches the session log.
 */
export const markUsed = (keyFile: string): void => {
  try {
    writePrivate(`${keyFile}.used`, `${new Date().toISOString()}\n`, true);
  } catch (e) {
    if (!exists(e) && (e as { code?: string }).code !== "ELOOP") throw e; // already marked (or a link there: also counts)
  }
};
/** Whether the key has been taken to a relay: anything at NAME.pem.used, even a dangling link. */
export const wasUsed = (keyFile: string): boolean => present(`${keyFile}.used`);

/** Warn when other users can read or change the home folder or its keys folder. */
export const warnIfOpen = (home: string, warn: Warn = stderr): void => {
  for (const d of [home, join(home, "keys")]) {
    if (!existsSync(d)) continue;
    const mode = statSync(d).mode & 0o777;
    if (mode & 0o077) warn(`warning: ${d} can be read or changed by other users of this computer (mode ${mode.toString(8)}); run: chmod 700 ${d}`);
  }
};

/**
 * The long-term key's public key, worked out from key.pem itself (never from key.pem.pub):
 * directly for an unencrypted file, or by decrypting it with `passphrase`. undefined when
 * there is no key.pem; `unknown` when it is encrypted under another passphrase.
 */
export const longTermPublicKey = (home: string, passphrase?: string): string | "unknown" | undefined => {
  const path = join(home, "key.pem");
  if (!existsSync(path)) return undefined;
  try {
    const text = readFileSync(path, "utf8");
    if (!isEncryptedPem(text)) return publicKeyHex(text);
    if (passphrase === undefined) return "unknown";
    return publicKeyHex(decryptKeyPem(text, passphrase, path));
  } catch {
    return "unknown";
  }
};
/** The file a named key is kept in (keys/NAME.pem). */
export const namedKeyFile = (home: string, name: string): string => keyPath(home, name);

export type FoundKey = {
  path: string;
  role: "reference" | "candidate";
  /** The key the request names (what the file's .pub says it holds; checked when loaded). */
  publicKey: string;
  /** The home folder's long-term key (key.pem, or a copy of it under any name), not a key for one request. */
  longTerm: boolean;
  encrypted: boolean;
};

/**
 * Every key file in the home folder whose public key the request names, key.pem first. No
 * passphrase needed. A copy of the long-term key under another name still counts as
 * long-term: it is decided by the key, not the file name.
 */
export const identitiesFor = (home: string, request: { referenceKey?: unknown; candidateKey?: unknown }, warn: Warn = stderr): FoundKey[] => {
  const lt = join(home, "key.pem");
  const paths = [lt];
  const dir = join(home, "keys");
  if (existsSync(dir)) for (const f of readdirSync(dir).sort()) if (f.endsWith(".pem")) paths.push(join(dir, f));
  let ltPub: string | undefined;
  let ltText: string | undefined;
  if (existsSync(lt)) {
    try {
      ltText = readFileSync(lt, "utf8");
      ltPub = publicKeyOfFile(lt);
    } catch {
      // key.pem broken or its .pub missing: copies are still recognised by their bytes.
    }
  }
  const found: FoundKey[] = [];
  for (const path of paths) {
    if (!existsSync(path)) continue;
    // One unreadable or broken key file must not stop every run: skip it and say which.
    let pub: string;
    let text: string;
    try {
      text = readFileSync(path, "utf8");
      pub = publicKeyOfFile(path);
    } catch (e) {
      warn(`warning: skipped ${path}: not a readable key file (${(e as Error).message})`);
      continue;
    }
    const role = request.referenceKey === pub ? "reference" : request.candidateKey === pub ? "candidate" : undefined;
    const longTerm = path === lt || (ltPub !== undefined && pub === ltPub) || (ltText !== undefined && text === ltText);
    if (role) found.push({ path, role, publicKey: pub, longTerm, encrypted: isEncryptedPem(text) });
  }
  return found;
};

/**
 * Encrypted key files in the home folder whose .pub is missing (or is not a readable public
 * key): which key they hold, and so whose, cannot be known without the passphrase.
 */
export const keysWithoutPub = (home: string): string[] => {
  const paths = [join(home, "key.pem")];
  const dir = join(home, "keys");
  if (existsSync(dir)) for (const f of readdirSync(dir).sort()) if (f.endsWith(".pem")) paths.push(join(dir, f));
  return paths.filter((path) => {
    try {
      if (!existsSync(path) || !isEncryptedPem(readFileSync(path, "utf8"))) return false;
    } catch {
      return false;
    }
    try {
      publicKeyOfFile(path);
      return false;
    } catch {
      return true;
    }
  });
};

/** The first of identitiesFor, or undefined. */
export const identityFor = (home: string, request: { referenceKey?: unknown; candidateKey?: unknown }, warn: Warn = stderr): FoundKey | undefined =>
  identitiesFor(home, request, warn)[0];

/** Load a found key, and check it really is the key the request names (whatever its .pub says). */
export const loadFound = (f: FoundKey, o: KeyOptions = {}): Identity => {
  const me = loadIdentity(f.path, o);
  if (me.publicKey !== f.publicKey) throw new Error(`${f.path} does not hold the key the request names`);
  return me;
};

// ── refusing keys that are not real Ed25519 public keys ─────────────────────────────────

const P = 2n ** 255n - 19n;
const mod = (a: bigint) => ((a % P) + P) % P;
const pow = (b: bigint, e: bigint) => {
  let r = 1n;
  for (b = mod(b); e > 0n; e >>= 1n, b = (b * b) % P) if (e & 1n) r = (r * b) % P;
  return r;
};
const inv = (a: bigint) => pow(a, P - 2n);
const D = mod(-121665n * inv(121666n));
const SQRT_M1 = pow(2n, (P - 1n) / 4n);

/** The point an encoding names, or undefined if it is not a canonical encoding of a curve point. */
const decodePoint = (b: Buffer): [bigint, bigint] | undefined => {
  if (b.length !== 32) return undefined;
  const sign = b[31] >> 7;
  const c = Buffer.from(b);
  c[31] &= 0x7f;
  const y = BigInt(`0x${Buffer.from(c).reverse().toString("hex")}`);
  if (y >= P) return undefined; // non-canonical: y not reduced
  const x2 = mod((y * y - 1n) * inv(D * y * y + 1n));
  let x = pow(x2, (P + 3n) / 8n);
  if (mod(x * x - x2) !== 0n) x = mod(x * SQRT_M1);
  if (mod(x * x - x2) !== 0n) return undefined; // not on the curve
  if (x === 0n && sign === 1) return undefined; // non-canonical: negative zero
  if (Number(x & 1n) !== sign) x = P - x;
  return [x, y];
};

const add = ([x1, y1]: [bigint, bigint], [x2, y2]: [bigint, bigint]): [bigint, bigint] => {
  const t = mod(D * x1 * x2 * y1 * y2);
  return [mod((x1 * y2 + y1 * x2) * inv(1n + t)), mod((y1 * y2 + x1 * x2) * inv(1n - t))];
};

/** True when 8 times the point is the identity: one of the eight small-order points. */
export const isSmallOrder = (pt: [bigint, bigint]): boolean => {
  let q = pt;
  for (let i = 0; i < 3; i++) q = add(q, q);
  return q[0] === 0n && q[1] === 1n;
};

/** The raw 32-byte key inside the request's SPKI form, if it has that form. */
const ED25519_SPKI_PREFIX = "302a300506032b6570032100";

/**
 * An Ed25519 public key in the request's form: 88 lowercase hex characters of the standard
 * SPKI encoding, a canonically encoded curve point that is not of small order.
 */
export const isPublicKeyHex = (v: unknown): v is string => {
  if (typeof v !== "string" || !/^[0-9a-f]{88}$/.test(v) || !v.startsWith(ED25519_SPKI_PREFIX)) return false;
  const pt = decodePoint(Buffer.from(v.slice(ED25519_SPKI_PREFIX.length), "hex"));
  if (!pt || isSmallOrder(pt)) return false;
  try {
    return createPublicKey({ key: Buffer.from(v, "hex"), format: "der", type: "spki" }).asymmetricKeyType === "ed25519";
  } catch {
    return false;
  }
};

/** TESTS ONLY: decode a raw 32-byte encoding (undefined if not canonical or not on the curve). */
export const decodeForTest = decodePoint;
