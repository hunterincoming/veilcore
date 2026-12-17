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
// requests. So a home folder can hold a separate key per request (`key --for NAME`, kept in
// keys/NAME.pem), and `run` uses whichever of its keys the request names.
//
// The candidate side (the TLS client) is protected by timing, not by design: in TLS 1.3 the
// client sends its certificate with its Finished message, and this helper checks the
// server's key only after the handshake completes. A relay that plays the server therefore
// receives the candidate's certificate too before the candidate hangs up. So per-request keys
// matter for both sides.
// SPDX-License-Identifier: Apache-2.0

import { X509Certificate, createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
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

const NAME = /^[A-Za-z0-9._-]{1,64}$/;

const keyPath = (home: string, name?: string): string => {
  if (name === undefined) return join(home, "key.pem");
  if (!NAME.test(name) || name.startsWith(".")) throw new Error("a key name is letters, digits, dot, dash or underscore, up to 64");
  return join(home, "keys", `${name}.pem`);
};

const readIdentity = (path: string, warn: (line: string) => void): Identity => {
  const mode = statSync(path).mode & 0o777;
  if (mode & 0o077) warn(`warning: ${path} can be read by other users of this computer (mode ${mode.toString(8)}); run: chmod 600 ${path}`);
  const keyPem = readFileSync(path, "utf8");
  if (createPrivateKey(keyPem).asymmetricKeyType !== "ed25519") throw new Error(`${path} is not an Ed25519 key`);
  return { keyPem, certPem: selfSignedCert(keyPem), publicKey: publicKeyHex(keyPem) };
};

/**
 * An identity kept in a helper's home folder, made on first use (mode 0600): key.pem, or
 * keys/NAME.pem for a key used for one request only. Warns if the file is readable by others.
 */
export const loadOrCreateIdentity = (home: string, name?: string, warn: (line: string) => void = (l) => console.error(l)): Identity => {
  const path = keyPath(home, name);
  mkdirSync(join(path, ".."), { recursive: true, mode: 0o700 });
  if (!existsSync(path)) {
    const { privateKey } = generateKeyPairSync("ed25519");
    writeFileSync(path, privateKey.export({ type: "pkcs8", format: "pem" }).toString(), { mode: 0o600 });
    chmodSync(path, 0o600);
  }
  return readIdentity(path, warn);
};

/**
 * A key for one request is marked "used" (a file next to it, NAME.pem.used) as soon as `run`
 * connects to a relay with it, before the handshake: a relay can capture the key during the
 * handshake even when that run then fails, and nothing reaches the session log.
 */
export const markUsed = (keyFile: string): void => {
  if (!existsSync(`${keyFile}.used`)) writeFileSync(`${keyFile}.used`, `${new Date().toISOString()}\n`, { mode: 0o600 });
};
export const wasUsed = (keyFile: string): boolean => existsSync(`${keyFile}.used`);
/** The file a named key is kept in (keys/NAME.pem). */
export const namedKeyFile = (home: string, name: string): string => keyPath(home, name);

/** The home folder's key that a request names, and in which role; undefined if none. */
export const identityFor = (
  home: string,
  request: { referenceKey?: unknown; candidateKey?: unknown },
  warn: (line: string) => void = (l) => console.error(l),
): { me: Identity; role: "reference" | "candidate"; path: string } | undefined => {
  const paths = [join(home, "key.pem")];
  const dir = join(home, "keys");
  if (existsSync(dir)) for (const f of readdirSync(dir).sort()) if (f.endsWith(".pem")) paths.push(join(dir, f));
  for (const path of paths) {
    if (!existsSync(path)) continue;
    // One unreadable or broken key file must not stop every run: skip it and say which.
    let pub: string;
    try {
      pub = publicKeyHex(readFileSync(path, "utf8"));
    } catch (e) {
      warn(`warning: skipped ${path}: not a readable private key (${(e as Error).message})`);
      continue;
    }
    const role = request.referenceKey === pub ? "reference" : request.candidateKey === pub ? "candidate" : undefined;
    if (!role) continue;
    try {
      return { me: readIdentity(path, warn), role, path };
    } catch (e) {
      warn(`warning: skipped ${path}: ${(e as Error).message}`);
    }
  }
  return undefined;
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
