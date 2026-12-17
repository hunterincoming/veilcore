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
export const parse = (b: Uint8Array): Record<string, unknown> => {
  const v: unknown = JSON.parse(new TextDecoder().decode(b));
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Refused("the other side sent a malformed message");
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
