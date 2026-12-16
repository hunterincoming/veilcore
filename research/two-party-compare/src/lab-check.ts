// Each side checks, before anything is computed, that a laboratory key ON ITS OWN ALLOW-LIST
// signed the other side's record. The signature is the one proveAttested checks on Midnight
// (Schnorr over Jubjub on the record commitment), verified here with the contract's own
// off-chain code (contract/src/attest.ts verifyRecordSignature).
//
// NOT checked here: that the proveAttested call is on Midnight, or its date. Who a key
// belongs to is the allow-list's owner's decision, as everywhere in VeilCore.
// SPDX-License-Identifier: Apache-2.0

export type Point = { x: bigint; y: bigint };
export type Signature = { announcement: Point; response: bigint };
export type LabVerifier = (key: Point, record: Uint8Array, sig: Signature) => boolean;

/** The proveAttested data for one record, as sent between the sides (decimal strings). */
export type LabProof = {
  key: { x: string; y: string };
  signature: { announcement: { x: string; y: string }; response: string };
};

const DEC = /^(0|[1-9][0-9]{0,79})$/;
const num = (v: unknown): bigint | undefined => (typeof v === "string" && DEC.test(v) ? BigInt(v) : undefined);
const point = (v: unknown): Point | undefined => {
  const p = v as { x?: unknown; y?: unknown } | null;
  const x = num(p?.x);
  const y = num(p?.y);
  return x === undefined || y === undefined ? undefined : { x, y };
};

/** A lab key as an allow-list entry: x and y, 64 hex characters each, joined by ":". */
export const keyId = (k: Point): string =>
  `${k.x.toString(16).padStart(64, "0")}:${k.y.toString(16).padStart(64, "0")}`;

export const proofOf = (key: Point, sig: Signature): LabProof => ({
  key: { x: key.x.toString(), y: key.y.toString() },
  signature: {
    announcement: { x: sig.announcement.x.toString(), y: sig.announcement.y.toString() },
    response: sig.response.toString(),
  },
});

/** Why this lab proof is refused for this record, or undefined. */
export const refuseLabProof = (
  proof: unknown,
  record: Uint8Array,
  allow: readonly string[],
  verify: LabVerifier,
): string | undefined => {
  const p = proof as { key?: unknown; signature?: { announcement?: unknown; response?: unknown } } | null;
  const key = point(p?.key);
  const announcement = point(p?.signature?.announcement);
  const response = num(p?.signature?.response);
  if (!key || !announcement || response === undefined) return "the lab signature is malformed";
  if (!allow.includes(keyId(key))) return "the record is signed by a key that is not on this side's list of laboratories";
  if (!verify(key, record, { announcement, response })) return "the lab signature does not check against the record";
  return undefined;
};

/**
 * The contract's own signer and verifier. They need the repo installed (`npm ci` at the
 * root) and the claims contract compiled locally (contract/src/managed). Returns undefined
 * when either is missing; a session cannot run without a verifier.
 */
export const loadContractAttest = async (): Promise<
  | { verify: LabVerifier; sign: (secret: bigint, record: Uint8Array) => Signature; keyOf: (secret: bigint) => Point }
  | undefined
> => {
  try {
    const m = await import("../../../contract/src/attest.ts");
    return { verify: m.verifyRecordSignature, sign: m.signRecord, keyOf: m.attesterKeyOf as (s: bigint) => Point };
  } catch {
    return undefined;
  }
};
