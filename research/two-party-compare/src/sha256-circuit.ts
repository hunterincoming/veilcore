// SHA-256 of one 64-byte block from the standard initial value, as a boolean circuit.
// A VeilCore leaf is SHA-256(value || salt), 55 bytes, which pads to exactly one block
// (contract/src/fields.ts leafOf), so one compression is the whole hash.
// SPDX-License-Identifier: Apache-2.0

import { type Circuit, type Wire, ONE, ZERO } from "./circuit.ts";

type Word = Wire[]; // 32 wires, least significant bit first

const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];
const IV = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
];

const constWord = (x: number): Word =>
  Array.from({ length: 32 }, (_, i) => ((x >>> i) & 1 ? ONE : ZERO));
const rotr = (w: Word, n: number): Word => w.map((_, i) => w[(i + n) % 32]);
const shr = (w: Word, n: number): Word => w.map((_, i) => (i + n < 32 ? w[i + n] : ZERO));

/**
 * The block as 64 bytes, each byte's 8 wires least significant bit first. Returns the
 * 32-byte digest in the same layout.
 */
export const sha256Block = (c: Circuit, block: Wire[]): Wire[] => {
  if (block.length !== 512) throw new Error("a block is 512 wires");
  const x3 = (a: Word, b: Word, d: Word): Word => a.map((ai, i) => c.xor(c.xor(ai, b[i]), d[i]));
  const add = (a: Word, b: Word): Word => c.add(a, b);
  // Big-endian words from bytes.
  const W: Word[] = [];
  for (let j = 0; j < 16; j++) {
    const w: Word = [];
    for (let t = 0; t < 32; t++) w.push(block[(4 * j + (3 - (t >> 3))) * 8 + (t & 7)]);
    W.push(w);
  }
  for (let j = 16; j < 64; j++) {
    const s0 = x3(rotr(W[j - 15], 7), rotr(W[j - 15], 18), shr(W[j - 15], 3));
    const s1 = x3(rotr(W[j - 2], 17), rotr(W[j - 2], 19), shr(W[j - 2], 10));
    W.push(add(add(W[j - 16], s0), add(W[j - 7], s1)));
  }
  let [a, b, cc, d, e, f, g, h] = IV.map(constWord);
  for (let j = 0; j < 64; j++) {
    const S1 = x3(rotr(e, 6), rotr(e, 11), rotr(e, 25));
    const ch = e.map((ei, i) => c.xor(g[i], c.and(ei, c.xor(f[i], g[i]))));
    const t1 = add(add(add(h, S1), add(ch, constWord(K[j]))), W[j]);
    const S0 = x3(rotr(a, 2), rotr(a, 13), rotr(a, 22));
    const maj = a.map((ai, i) => c.xor(ai, c.and(c.xor(ai, b[i]), c.xor(ai, cc[i]))));
    const t2 = add(S0, maj);
    h = g;
    g = f;
    f = e;
    e = add(d, t1);
    d = cc;
    cc = b;
    b = a;
    a = add(t1, t2);
  }
  const H = [a, b, cc, d, e, f, g, h].map((w, i) => add(w, constWord(IV[i])));
  const out: Wire[] = [];
  for (let j = 0; j < 8; j++)
    for (let byte = 0; byte < 4; byte++)
      for (let k = 0; k < 8; k++) out.push(H[j][(3 - byte) * 8 + k]);
  return out;
};

/**
 * leaf = SHA-256(value || salt): 32 + 23 = 55 bytes, then 0x80 and the bit length 440,
 * which fills one block exactly.
 */
export const leafCircuit = (c: Circuit, value: Wire[], salt: Wire[]): Wire[] => {
  if (value.length !== 256 || salt.length !== 184) throw new Error("value 256 wires, salt 184");
  const pad = new Uint8Array(9);
  pad[0] = 0x80;
  pad[7] = 0x01; // 440 = 0x01b8, big-endian in the last 8 bytes
  pad[8] = 0xb8;
  const padWires: Wire[] = [];
  for (const byte of pad) for (let k = 0; k < 8; k++) padWires.push((byte >> k) & 1 ? ONE : ZERO);
  return sha256Block(c, [...value, ...salt, ...padWires]);
};
