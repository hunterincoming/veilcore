// The signed envelope. Borrowed whole from DSSE (the signing envelope in-toto uses): the signature
// is over a "pre-authentication encoding" of the payload type and bytes, so a statement cannot be
// re-read as another type of message. The only change: the signer's public key is in `signer`
// (64 hex characters) instead of DSSE's free-form `keyid`, and the scheme is named.
// SPDX-License-Identifier: Apache-2.0

import { createPrivateKey, createPublicKey, sign as edSign, verify as edVerify } from "node:crypto";
import { PAYLOAD_TYPE, type Statement, refuseStatement, statementBytes } from "./statement.ts";
import { canonicalise } from "../../../contract/src/field-schema.ts";
import { type PanelDef, PANEL_PAYLOAD_TYPE, refusePanel } from "./panel.ts";
import { fromHex, hex, isCanonicalBase64, utf8, cat } from "./util.ts";

export type Signature = { scheme: "ed25519"; signer: string; sig: string };
export type Envelope = { payloadType: string; payload: string; signatures: Signature[] };

/** DSSE PAE: "DSSEv1" SP len(type) SP type SP len(body) SP body, lengths in ASCII decimal bytes. */
export const pae = (type: string, body: Uint8Array): Uint8Array => {
  const t = utf8(type);
  return cat(utf8(`DSSEv1 ${t.length} `), t, utf8(` ${body.length} `), body);
};

const SPKI = Uint8Array.from([0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x03, 0x21, 0x00]);
const PKCS8 = Uint8Array.from([0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20]);

/** The public key (64 hex characters) of an Ed25519 seed. */
export const publicKeyOf = (seed: Uint8Array): string => {
  const priv = createPrivateKey({ key: Buffer.from(cat(PKCS8, seed)), format: "der", type: "pkcs8" });
  // createPublicKey takes a private KeyObject at run time; this @types version does not say so.
  const pub = createPublicKey(priv as never).export({ format: "der", type: "spki" });
  return hex(new Uint8Array(pub).slice(SPKI.length));
};

/** Sign exact payload bytes. Only for building vectors that must carry bytes a conforming writer would not produce. */
export const signBody = (body: Uint8Array, seed: Uint8Array, type: string = PAYLOAD_TYPE): Envelope => {
  const priv = createPrivateKey({ key: Buffer.from(cat(PKCS8, seed)), format: "der", type: "pkcs8" });
  const sig = edSign(null, Buffer.from(pae(type, body)), priv);
  return {
    payloadType: type,
    payload: Buffer.from(body).toString("base64"),
    signatures: [{ scheme: "ed25519", signer: publicKeyOf(seed), sig: hex(new Uint8Array(sig)) }],
  };
};

export const signStatement = (s: Statement, seed: Uint8Array): Envelope => signBody(statementBytes(s), seed);

/** Largest payload an envelope may carry, in bytes, checked before anything is decoded: a statement, and a panel definition. */
export const MAX_STATEMENT_BYTES = 16 * 1024;
export const MAX_PANEL_BYTES = 32 * 1024;

const P = 2n ** 255n - 19n;
const L = 2n ** 252n + 27742317777372353535851937790883648493n;
const leInt = (b: Uint8Array): bigint => b.reduceRight((n, x) => (n << 8n) | BigInt(x), 0n);

// --- edwards25519, just enough to ask "is this point in the prime-order subgroup?" (RFC 8032 section 5.1) ---
const mod = (a: bigint): bigint => ((a % P) + P) % P;
const powMod = (b: bigint, e: bigint): bigint => {
  let r = 1n;
  let x = mod(b);
  for (let k = e; k > 0n; k >>= 1n) {
    if (k & 1n) r = mod(r * x);
    x = mod(x * x);
  }
  return r;
};
const D = mod(-121665n * powMod(121666n, P - 2n));
const SQRT_M1 = powMod(2n, (P - 1n) / 4n);
/** A point in extended coordinates (X, Y, Z, T), x = X/Z, y = Y/Z, T = XY/Z. */
export type Point = readonly [bigint, bigint, bigint, bigint];
const IDENTITY: Point = [0n, 1n, 1n, 0n];

/** RFC 8032 5.1.3: the point an encoding names, or null when it names none (y not below p, no x, or a sign bit on x = 0). */
export const decodePoint = (enc: Uint8Array): Point | null => {
  if (enc.length !== 32) return null;
  const y = leInt(enc) & ((1n << 255n) - 1n);
  const sign = (enc[31] >> 7) & 1;
  if (y >= P) return null;
  const y2 = mod(y * y);
  const u = mod(y2 - 1n);
  const v = mod(D * y2 + 1n);
  let x = mod(u * powMod(v, 3n) * powMod(u * powMod(v, 7n), (P - 5n) / 8n));
  const vx2 = mod(v * x * x);
  if (vx2 !== u) {
    if (vx2 !== mod(-u)) return null;
    x = mod(x * SQRT_M1);
  }
  if (x === 0n && sign === 1) return null;
  if (Number(x & 1n) !== sign) x = mod(-x);
  return [x, y, 1n, mod(x * y)];
};

export const encodePoint = (pt: Point): Uint8Array => {
  const zi = powMod(pt[2], P - 2n);
  const x = mod(pt[0] * zi);
  const y = mod(pt[1] * zi);
  const out = new Uint8Array(32);
  let v = y | ((x & 1n) << 255n);
  for (let i = 0; i < 32; i++, v >>= 8n) out[i] = Number(v & 0xffn);
  return out;
};

/** RFC 8032 5.1.4 unified addition (also doubles). */
export const pointAdd = (p: Point, q: Point): Point => {
  const a = mod((p[1] - p[0]) * (q[1] - q[0]));
  const b = mod((p[1] + p[0]) * (q[1] + q[0]));
  const c = mod(p[3] * 2n * D * q[3]);
  const d = mod(p[2] * 2n * q[2]);
  const e = b - a;
  const f = d - c;
  const g = d + c;
  const h = b + a;
  return [mod(e * f), mod(g * h), mod(f * g), mod(e * h)];
};

const pointMul = (k: bigint, p: Point): Point => {
  let r = IDENTITY;
  let q = p;
  for (let e = k; e > 0n; e >>= 1n) {
    if (e & 1n) r = pointAdd(r, q);
    q = pointAdd(q, q);
  }
  return r;
};

const isIdentity = (p: Point): boolean => p[0] === 0n && mod(p[1] - p[2]) === 0n;

/** True when the encoding names a point of the prime-order subgroup (L times it is the identity) other than the identity itself. A point of small order, or one with a small-order component (mixed order), is not. */
export const inPrimeOrderSubgroup = (enc: Uint8Array): boolean => {
  const pt = decodePoint(enc);
  if (pt === null) return false;
  if (isIdentity(pt)) return false;
  return isIdentity(pointMul(L, pt));
};

/**
 * The verification rules the spec pins (section 1.5): RFC 8032 section 5.1.7 as the platform's
 * Ed25519 does it, plus checks made here so they do not depend on the platform:
 * - the scalar S of the signature is below the group order L (no malleable second spelling);
 * - the public key and the signature's R each have a canonical encoding (y below p), are on the curve
 *   and name a point of the PRIME-ORDER subgroup. That excludes the eight points of small order (with
 *   such a key a signature that verifies for any message can be made, so L times them is not the identity,
 *   and the identity itself is refused by name) and any small-order component (a "mixed-order" key or R, for
 *   which the cofactored and the cofactorless verification equations can disagree, so two implementations
 *   could disagree about one signature, and a signer could later repudiate it). With both in the
 *   prime-order subgroup the two equations agree.
 * The platform's own Ed25519 (OpenSSL 3.5 on the reference's Node) already refuses S at or above L;
 * the check is made here too so it holds where the platform does not.
 */
export const ed25519InputsAcceptable = (pub: Uint8Array, sig: Uint8Array): boolean => {
  if (pub.length !== 32 || sig.length !== 64) return false;
  if (leInt(sig.subarray(32)) >= L) return false;
  return inPrimeOrderSubgroup(pub) && inPrimeOrderSubgroup(sig.subarray(0, 32));
};

/** Does one signature verify over these payload bytes? Never throws. */
export const signatureHolds = (type: string, body: Uint8Array, s: Signature): boolean => {
  try {
    if (s.scheme !== "ed25519" || !/^[0-9a-f]{64}$/.test(s.signer) || !/^[0-9a-f]{128}$/.test(s.sig)) return false;
    if (!ed25519InputsAcceptable(fromHex(s.signer), fromHex(s.sig))) return false;
    const pub = createPublicKey({ key: Buffer.from(cat(SPKI, fromHex(s.signer))), format: "der", type: "spki" });
    return edVerify(null, Buffer.from(pae(type, body)), pub, Buffer.from(fromHex(s.sig)));
  } catch {
    return false;
  }
};

/** Sign a panel definition (its canonical bytes) with the panel owner's key. Its own payload type, so a panel signature cannot be read as a statement. */
export const signPanel = (p: PanelDef, seed: Uint8Array): Envelope => {
  const why = refusePanel(p);
  if (why) throw new Error(`panel definition refused: ${why}`);
  return signBody(utf8(canonicalise(p)), seed, PANEL_PAYLOAD_TYPE);
};

/**
 * The shared checks of an envelope: its shape, its payload type, strict base64, 1 to 4 signatures
 * of the right shape, a payload that is JSON. Never throws.
 */
const openShape = (e: unknown, type: string, maxBytes: number): { body: Uint8Array; parsed: unknown } | { refused: string } => {
  const env = e as Partial<Envelope> | null;
  if (!env || typeof env !== "object" || Array.isArray(env)) return { refused: "an envelope is an object" };
  const k = Object.keys(env).sort().join(",");
  if (k !== "payload,payloadType,signatures") return { refused: "an envelope has payloadType, payload and signatures" };
  if (env.payloadType !== type) return { refused: `the payload type is not ${type}` };
  // Size first, from the text's length alone: nothing is decoded or parsed that is larger than a statement may be.
  if (typeof env.payload === "string" && env.payload.length > Math.ceil(maxBytes / 3) * 4) return { refused: `the payload is larger than ${maxBytes} bytes` };
  // Exactly the spelling Buffer writes: padded, trailing bits zero. Another spelling of the same bytes is refused, not tidied.
  if (!isCanonicalBase64(env.payload)) return { refused: "the payload is not canonical base64" };
  if (!Array.isArray(env.signatures) || env.signatures.length < 1 || env.signatures.length > 4) return { refused: "an envelope has 1 to 4 signatures" };
  for (const s of env.signatures) {
    if (!s || typeof s !== "object" || Object.keys(s).sort().join(",") !== "scheme,sig,signer") return { refused: "a signature has scheme, signer and sig" };
  }
  const body = new Uint8Array(Buffer.from(env.payload as string, "base64"));
  try {
    return { body, parsed: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)) };
  } catch {
    return { refused: "the payload is not JSON" };
  }
};

/** Read the payload of an envelope: the exact bytes and the statement, or why it is refused. Never throws. */
export const openEnvelope = (e: unknown): { body: Uint8Array; statement: Statement } | { refused: string } => {
  const o = openShape(e, PAYLOAD_TYPE, MAX_STATEMENT_BYTES);
  if ("refused" in o) return o;
  try {
    const why = refuseStatement(o.parsed);
    if (why) return { refused: why };
    const statement = o.parsed as Statement;
    // Refused, not tidied: a payload whose bytes are not the canonical bytes of its own statement
    // could be read two ways by two implementations.
    if (hex(o.body) !== hex(statementBytes(statement))) return { refused: "the payload is not in canonical form" };
    return { body: o.body, statement };
  } catch {
    return { refused: "the payload is not a statement that can be put in canonical form" };
  }
};

/** Read a signed panel definition: the exact bytes and the definition, or why it is refused. Never throws. */
export const openPanelEnvelope = (e: unknown): { body: Uint8Array; panel: PanelDef } | { refused: string } => {
  const o = openShape(e, PANEL_PAYLOAD_TYPE, MAX_PANEL_BYTES);
  if ("refused" in o) return o;
  try {
    const why = refusePanel(o.parsed);
    if (why) return { refused: why };
    const panel = o.parsed as PanelDef;
    if (hex(o.body) !== hex(utf8(canonicalise(panel)))) return { refused: "the panel payload is not in canonical form" };
    return { body: o.body, panel };
  } catch {
    return { refused: "the payload is not a panel definition that can be put in canonical form" };
  }
};
