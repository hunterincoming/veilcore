// Garbled circuits: free XOR and half-gates (Zahur, Rosulek and Evans 2015), 32 bytes per
// AND gate, hashing with fixed-key AES. SEMI-HONEST and unaudited: a research prototype to
// measure the circuit and test the protocol around it, not something to rely on. The
// design doc says which audited, malicious-secure engine the real thing would use.
// SPDX-License-Identifier: Apache-2.0

import { createCipheriv, createHash, randomBytes } from "node:crypto";
import type { Circuit } from "./circuit.ts";

const L = 16; // label bytes
/** The public AES key for one session's hashing, from the session id both sides agreed. */
export const sessionKey = (session: string): Buffer =>
  createHash("sha256").update(`veilcore:2pc:gc-key:${session}`).digest().subarray(0, 16);

class Hasher {
  private readonly aes: ReturnType<typeof createCipheriv>;
  constructor(key: Uint8Array) {
    this.aes = createCipheriv("aes-128-ecb", key, null).setAutoPadding(false);
  }
  private readonly buf = Buffer.alloc(4 * L);
  /**
   * H(x_i, t_i) = AES(y_i) xor y_i with y_i = sigma(x_i) xor t_i, for up to four labels at
   * once (sigma(l || r) = (l xor r) || l). `out` receives the hashes, in order.
   */
  hash(xs: Uint8Array[], xOff: number[], tweaks: number[], out: Uint8Array): void {
    const n = xs.length;
    const y = this.buf;
    for (let k = 0; k < n; k++) {
      const x = xs[k];
      const o = xOff[k];
      const b = k * L;
      for (let i = 0; i < 8; i++) {
        y[b + i] = x[o + i] ^ x[o + 8 + i];
        y[b + 8 + i] = x[o + i];
      }
      const t = tweaks[k];
      y[b] ^= t & 0xff;
      y[b + 1] ^= (t >>> 8) & 0xff;
      y[b + 2] ^= (t >>> 16) & 0xff;
      y[b + 3] ^= (t >>> 24) & 0xff;
    }
    const e = this.aes.update(y.subarray(0, n * L));
    for (let i = 0; i < n * L; i++) out[i] = e[i] ^ y[i];
  }
}

const xorInto = (dst: Uint8Array, d: number, a: Uint8Array, ao: number, b: Uint8Array, bo: number) => {
  for (let i = 0; i < L; i++) dst[d + i] = a[ao + i] ^ b[bo + i];
};

export type Garbled = {
  /** The zero label of every wire, 16 bytes each (the garbler keeps these). */
  zero: Uint8Array;
  delta: Uint8Array;
  /** Two 16-byte rows per AND gate, in gate order. */
  tables: Uint8Array;
  /** The point-and-permute bit of each output wire's zero label. */
  decode: Uint8Array;
};

export const garble = (c: Circuit, key: Uint8Array): Garbled => {
  const delta = new Uint8Array(randomBytes(L));
  delta[0] |= 1;
  const zero = new Uint8Array(c.nWires * L);
  for (const w of [...c.inputs[0], ...c.inputs[1]]) zero.set(randomBytes(L), w * L);
  const tables = new Uint8Array(c.andCount * 2 * L);
  const h = new Hasher(key);
  const one = new Uint8Array(2 * L);
  const hs = new Uint8Array(4 * L);
  let and = 0;
  for (const g of c.gates) {
    const o = g.out * L;
    if (g.op === "XOR") {
      xorInto(zero, o, zero, g.a * L, zero, g.b * L);
    } else if (g.op === "INV") {
      xorInto(zero, o, zero, g.a * L, delta, 0);
    } else {
      const a0 = g.a * L;
      const b0 = g.b * L;
      xorInto(one, 0, zero, a0, delta, 0); // A1
      xorInto(one, L, zero, b0, delta, 0); // B1
      const j = 2 * and;
      h.hash([zero, one, zero, one], [a0, 0, b0, L], [j, j, j + 1, j + 1], hs);
      const pa = zero[a0] & 1;
      const pb = zero[b0] & 1;
      const t = and * 2 * L;
      for (let i = 0; i < L; i++) {
        const tg = hs[i] ^ hs[L + i] ^ (pb ? delta[i] : 0);
        const te = hs[2 * L + i] ^ hs[3 * L + i] ^ zero[a0 + i];
        tables[t + i] = tg;
        tables[t + L + i] = te;
        const wg = hs[i] ^ (pa ? tg : 0);
        const we = hs[2 * L + i] ^ (pb ? te ^ zero[a0 + i] : 0);
        zero[o + i] = wg ^ we;
      }
      and++;
    }
  }
  const decode = Uint8Array.from(c.outputs.map((w) => {
    if (w < 0) throw new Error("a constant output is not garbled");
    return zero[w * L] & 1;
  }));
  return { zero, delta, tables, decode };
};

/** The label for bit `b` on wire `w`. */
export const labelOf = (g: Garbled, w: number, b: number): Uint8Array => {
  const out = g.zero.slice(w * L, w * L + L);
  if (b) for (let i = 0; i < L; i++) out[i] ^= g.delta[i];
  return out;
};

/** Evaluate with one label per input wire; returns the output wires' labels, 16 bytes each. */
export const evaluateGarbled = (
  c: Circuit,
  inputLabels: Map<number, Uint8Array>,
  tables: Uint8Array,
  key: Uint8Array,
): Uint8Array => {
  if (tables.length !== c.andCount * 2 * L) throw new Error("the garbled tables are the wrong size");
  const lab = new Uint8Array(c.nWires * L);
  for (const [w, l] of inputLabels) {
    if (l.length !== L) throw new Error("a label is 16 bytes");
    lab.set(l, w * L);
  }
  const h = new Hasher(key);
  const hs = new Uint8Array(2 * L);
  let and = 0;
  for (const g of c.gates) {
    const o = g.out * L;
    if (g.op === "XOR") xorInto(lab, o, lab, g.a * L, lab, g.b * L);
    else if (g.op === "INV") lab.copyWithin(o, g.a * L, g.a * L + L);
    else {
      const a = g.a * L;
      const b = g.b * L;
      const j = 2 * and;
      h.hash([lab, lab], [a, b], [j, j + 1], hs);
      const sa = lab[a] & 1;
      const sb = lab[b] & 1;
      const t = and * 2 * L;
      for (let i = 0; i < L; i++) {
        const wg = hs[i] ^ (sa ? tables[t + i] : 0);
        const we = hs[L + i] ^ (sb ? tables[t + L + i] ^ lab[a + i] : 0);
        lab[o + i] = wg ^ we;
      }
      and++;
    }
  }
  const out = new Uint8Array(c.outputs.length * L);
  c.outputs.forEach((w, k) => out.set(lab.subarray(w * L, w * L + L), k * L));
  return out;
};

/** The evaluator's reading of its output labels, given the garbler's decode bits. */
export const decodeLabels = (labels: Uint8Array, decode: Uint8Array): Uint8Array => {
  if (labels.length !== decode.length * L) throw new Error("decode bits and labels do not match");
  return Uint8Array.from(decode, (d, k) => (labels[k * L] & 1) ^ (d & 1));
};

/**
 * The garbler's reading of the labels the evaluator returned: each must be exactly one of
 * the two labels the garbler made for that output wire. The evaluator holds only the label
 * its evaluation produced and cannot make the other one, so it cannot report a different
 * answer. Returns undefined when any label is not one of the two.
 */
export const readReturnedLabels = (c: Circuit, g: Garbled, labels: Uint8Array): Uint8Array | undefined => {
  if (labels.length !== c.outputs.length * L) return undefined;
  const bits = new Uint8Array(c.outputs.length);
  for (let k = 0; k < c.outputs.length; k++) {
    const w = c.outputs[k];
    let is0 = true;
    let is1 = true;
    for (let i = 0; i < L; i++) {
      const z = g.zero[w * L + i];
      if (labels[k * L + i] !== z) is0 = false;
      if (labels[k * L + i] !== (z ^ g.delta[i])) is1 = false;
    }
    if (!is0 && !is1) return undefined;
    bits[k] = is1 ? 1 : 0;
  }
  return bits;
};
