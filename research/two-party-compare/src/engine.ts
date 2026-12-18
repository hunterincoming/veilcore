// What runs the joint computation. protocol.ts does everything around it (request, log,
// leaves, lab signatures, circuit, result) and hands the circuit and this side's bits to an
// engine, which returns the output bits to this side or refuses.
// SPDX-License-Identifier: Apache-2.0

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { Channel } from "./channel.ts";
import type { Circuit } from "./circuit.ts";

/** A reason to stop that is safe to show. */
export class Refused extends Error {}

export type EngineContext = {
  role: "reference" | "candidate";
  /** The side that learns the output first (from the request). */
  firstLook: "reference" | "candidate";
  session: string;
  circuit: Circuit;
  /** SHA-256 of the circuit's Bristol Fashion text, already compared by both sides. */
  circuitId: string;
  /** This side's input bits. */
  bits: Uint8Array;
  ch: Channel;
  /** The two sides' shared key for small sealed messages. */
  chanKey: Uint8Array;
  lap: (name: string) => void;
  /** The engine may record what it measured here (bytes, memory). */
  stats: Record<string, unknown>;
};

export interface Engine {
  /** Names the engine and its exact version. Both sides must match; it goes in the result. */
  readonly id: string;
  /** The circuit's output bits as this side learned them. Throws Refused to stop. */
  compute(ctx: EngineContext): Promise<Uint8Array>;
}

export const json = (x: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(x));
/**
 * The fields each protocol message may have, nested. `true` is one plain value (string,
 * number, boolean or null), "list" a list of at most 64 plain values. A message with any other
 * field, or an object or list where a plain value belongs, is refused, so nothing the other
 * side adds is kept. Fields that are missing are left to the checks that read the message.
 */
type Shape = true | "list" | { [field: string]: Shape };
const POINT: Shape = { x: true, y: true };
const LAB: Shape = { key: POINT, signature: { announcement: POINT, response: true } };
export const SHAPES = {
  hello: { v: true, role: true, engine: true, request: true, record: true, nonce: true, dh: true },
  session: { id: true },
  opening: {
    lab: LAB,
    leaves: "list",
    jsonDigest: true,
    binding: { statement: { loci: true, alleleBits: true, record: true, binding: true, schemaId: true }, fieldSecret: true },
    bindingLab: LAB,
  },
  circuit: { id: true },
  result: { commitment: true },
  engine: { port: true },
} satisfies Record<string, Shape>;

/** The largest protocol message parsed (the tunnel refuses larger ones on their header). */
export const MAX_MESSAGE_BYTES = 64 << 10;

const plain = (v: unknown) => v === null || ["string", "number", "boolean"].includes(typeof v);
const fits = (v: unknown, shape: Shape): boolean => {
  if (shape === true) return plain(v);
  if (shape === "list") return Array.isArray(v) && v.length <= 64 && v.every(plain);
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  for (const [k, x] of Object.entries(v)) if (!Object.hasOwn(shape, k) || !fits(x, shape[k])) return false;
  return true;
};

/** A protocol message from the other side, refused if larger than 64 KB or not of `shape`. */
export const parse = (b: Uint8Array, shape?: { [field: string]: Shape }): Record<string, unknown> => {
  if (b.length > MAX_MESSAGE_BYTES) throw new Refused("the other side sent a message larger than any the protocol has");
  let v: unknown;
  try {
    v = JSON.parse(new TextDecoder().decode(b));
  } catch {
    throw new Refused("the other side sent a malformed message");
  }
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Refused("the other side sent a malformed message");
  if (shape && !fits(v, shape)) throw new Refused("the other side sent a message with fields the protocol does not have");
  return v as Record<string, unknown>;
};

/** Seal a small message to the other side (AES-256-GCM under the session's shared key). */
export const lock = (key: Uint8Array, tag: string, plain: Uint8Array): Uint8Array => {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  c.setAAD(Buffer.from(tag));
  return Buffer.concat([iv, c.update(plain), c.final(), c.getAuthTag()]);
};
export const unlock = (key: Uint8Array, tag: string, boxed: Uint8Array): Uint8Array => {
  if (boxed.length < 28) throw new Refused("the other side sent a malformed message");
  const d = createDecipheriv("aes-256-gcm", key, boxed.subarray(0, 12));
  d.setAAD(Buffer.from(tag));
  d.setAuthTag(boxed.subarray(boxed.length - 16));
  try {
    return new Uint8Array(Buffer.concat([d.update(boxed.subarray(12, boxed.length - 16)), d.final()]));
  } catch {
    throw new Refused("a message from the other side did not decrypt");
  }
};
