// The signed envelope. Borrowed whole from DSSE (the signing envelope in-toto uses): the signature
// is over a "pre-authentication encoding" of the payload type and bytes, so a statement cannot be
// re-read as another type of message. The only change: the signer's public key is in `signer`
// (64 hex characters) instead of DSSE's free-form `keyid`, and the scheme is named.
// SPDX-License-Identifier: Apache-2.0

import { createPrivateKey, createPublicKey, sign as edSign, verify as edVerify } from "node:crypto";
import { PAYLOAD_TYPE, type Statement, refuseStatement, statementBytes } from "./statement.ts";
import { fromHex, hex, utf8, cat } from "./util.ts";

export type Signature = { scheme: "ed25519"; signer: string; sig: string };
export type Envelope = { payloadType: typeof PAYLOAD_TYPE; payload: string; signatures: Signature[] };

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
export const signBody = (body: Uint8Array, seed: Uint8Array): Envelope => {
  const priv = createPrivateKey({ key: Buffer.from(cat(PKCS8, seed)), format: "der", type: "pkcs8" });
  const sig = edSign(null, Buffer.from(pae(PAYLOAD_TYPE, body)), priv);
  return {
    payloadType: PAYLOAD_TYPE,
    payload: Buffer.from(body).toString("base64"),
    signatures: [{ scheme: "ed25519", signer: publicKeyOf(seed), sig: hex(new Uint8Array(sig)) }],
  };
};

export const signStatement = (s: Statement, seed: Uint8Array): Envelope => signBody(statementBytes(s), seed);

/** Does one signature verify over these payload bytes? Never throws. */
export const signatureHolds = (type: string, body: Uint8Array, s: Signature): boolean => {
  try {
    if (s.scheme !== "ed25519" || !/^[0-9a-f]{64}$/.test(s.signer) || !/^[0-9a-f]{128}$/.test(s.sig)) return false;
    const pub = createPublicKey({ key: Buffer.from(cat(SPKI, fromHex(s.signer))), format: "der", type: "spki" });
    return edVerify(null, Buffer.from(pae(type, body)), pub, Buffer.from(fromHex(s.sig)));
  } catch {
    return false;
  }
};

/** Read the payload of an envelope: the exact bytes and the statement, or why it is refused. */
export const openEnvelope = (e: unknown): { body: Uint8Array; statement: Statement } | { refused: string } => {
  const env = e as Partial<Envelope> | null;
  if (!env || typeof env !== "object" || Array.isArray(env)) return { refused: "an envelope is an object" };
  const k = Object.keys(env).sort().join(",");
  if (k !== "payload,payloadType,signatures") return { refused: "an envelope has payloadType, payload and signatures" };
  if (env.payloadType !== PAYLOAD_TYPE) return { refused: "the payload type is not marker-panel/v1" };
  if (typeof env.payload !== "string" || !/^[A-Za-z0-9+/]*={0,2}$/.test(env.payload)) return { refused: "the payload is not base64" };
  if (!Array.isArray(env.signatures) || env.signatures.length < 1 || env.signatures.length > 4) return { refused: "an envelope has 1 to 4 signatures" };
  for (const s of env.signatures) {
    if (!s || typeof s !== "object" || Object.keys(s).sort().join(",") !== "scheme,sig,signer") return { refused: "a signature has scheme, signer and sig" };
  }
  const body = new Uint8Array(Buffer.from(env.payload, "base64"));
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  } catch {
    return { refused: "the payload is not JSON" };
  }
  const why = refuseStatement(parsed);
  if (why) return { refused: why };
  const statement = parsed as Statement;
  // Refused, not tidied: a payload whose bytes are not the canonical bytes of its own statement
  // could be read two ways by two implementations.
  if (hex(body) !== hex(statementBytes(statement))) return { refused: "the payload is not in canonical form" };
  return { body, statement };
};
