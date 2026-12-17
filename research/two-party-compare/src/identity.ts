// A side's long-term key for the encrypted channel between the two helpers (tunnel.ts).
// Ed25519. Its public key, as hex of the standard SubjectPublicKeyInfo encoding, is what a
// request pins for each side (request.ts `referenceKey`, `candidateKey`).
//
// TLS needs a certificate, so this makes a minimal self-signed X.509 certificate around the
// key. Nothing trusts the certificate as such: each side checks only that the other side's
// public key is the one the request names, and TLS 1.3 proves the other side holds the
// matching private key (its CertificateVerify signature over the handshake).
// SPDX-License-Identifier: Apache-2.0

import { X509Certificate, createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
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
  serial[0] &= 0x7f;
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

/** The identity kept in a helper's home folder, made on first use (key.pem, mode 0600). */
export const loadOrCreateIdentity = (home: string): Identity => {
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const path = join(home, "key.pem");
  if (!existsSync(path)) {
    const { privateKey } = generateKeyPairSync("ed25519");
    writeFileSync(path, privateKey.export({ type: "pkcs8", format: "pem" }).toString(), { mode: 0o600 });
    chmodSync(path, 0o600);
  }
  const keyPem = readFileSync(path, "utf8");
  if (createPrivateKey(keyPem).asymmetricKeyType !== "ed25519") throw new Error("key.pem is not an Ed25519 key");
  return { keyPem, certPem: selfSignedCert(keyPem), publicKey: publicKeyHex(keyPem) };
};

/** An Ed25519 public key in the request's form: 88 lowercase hex characters, a valid key. */
export const isPublicKeyHex = (v: unknown): v is string => {
  if (typeof v !== "string" || !/^[0-9a-f]{88}$/.test(v)) return false;
  try {
    return createPublicKey({ key: Buffer.from(v, "hex"), format: "der", type: "spki" }).asymmetricKeyType === "ed25519";
  } catch {
    return false;
  }
};
