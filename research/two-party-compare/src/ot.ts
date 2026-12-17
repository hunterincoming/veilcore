// Oblivious transfer: the evaluator gets the label for each of its input bits without the
// garbler learning the bit, and without learning the other label.
//   - 128 base OTs: Chou and Orlandi's "simplest OT" in the 2048-bit MODP group (RFC 3526,
//     group 14), using Node's Diffie-Hellman for the exponentiations.
//   - IKNP OT extension (Ishai, Kilian, Nissim and Petrank 2003) for the rest.
// SEMI-HONEST and unaudited: group elements are not validated and the extension has no
// consistency check, so a cheating side can attack it. Research prototype only; never reuse.
// SPDX-License-Identifier: Apache-2.0

import { createCipheriv, createDiffieHellman, createHash, getDiffieHellman, randomBytes } from "node:crypto";
import type { Channel } from "./channel.ts";

const KAPPA = 128;
const group = getDiffieHellman("modp14");
const P = BigInt(`0x${group.getPrime("hex")}`);
const PRIME = group.getPrime();
const GEN = group.getGenerator();

const toBig = (b: Uint8Array): bigint => BigInt(`0x${Buffer.from(b).toString("hex") || "0"}`);
const fromBig = (x: bigint): Buffer => Buffer.from(x.toString(16).padStart(512, "0"), "hex");
const modInv = (a: bigint, m: bigint): bigint => {
  let [r0, r1, s0, s1] = [a % m, m, 1n, 0n];
  while (r1 !== 0n) {
    const q = r0 / r1;
    [r0, r1] = [r1, r0 - q * r1];
    [s0, s1] = [s1, s0 - q * s1];
  }
  return ((s0 % m) + m) % m;
};
const kdf = (tag: string, i: number, x: Uint8Array): Buffer =>
  createHash("sha256").update(`veilcore:2pc:baseot:${tag}:${i}:`).update(x).digest().subarray(0, 16);

const dh = (priv?: Buffer) => {
  const d = createDiffieHellman(PRIME, GEN);
  if (priv) d.setPrivateKey(priv);
  d.generateKeys();
  return d;
};

const concat = (xs: Uint8Array[]): Buffer => Buffer.concat(xs.map((x) => Buffer.from(x)));
const split = (b: Uint8Array, size: number): Buffer[] => {
  const out: Buffer[] = [];
  for (let o = 0; o < b.length; o += size) out.push(Buffer.from(b.subarray(o, o + size)));
  return out;
};

/** Base OT, sending side: returns 128 random key pairs. */
const baseSend = async (ch: Channel, tag: string): Promise<[Buffer, Buffer][]> => {
  const a = dh();
  // Always 256 bytes: Node drops leading zero bytes about once in 256 runs.
  const A = fromBig(toBig(a.getPublicKey()));
  ch.send("baseot.A", A);
  const Ainv = modInv(toBig(A), P);
  const Bs = split(await ch.recv("baseot.B"), 256);
  if (Bs.length !== KAPPA) throw new Error("base OT: wrong count");
  return Bs.map((B, i) => {
    const k0 = kdf(tag, i, a.computeSecret(B));
    const k1 = kdf(tag, i, a.computeSecret(fromBig((toBig(B) * Ainv) % P)));
    return [k0, k1];
  });
};

/** Base OT, receiving side: gets the key chosen by each bit of `choice`. */
const baseRecv = async (ch: Channel, choice: Uint8Array, tag: string): Promise<Buffer[]> => {
  const A = await ch.recv("baseot.A");
  if (A.length !== 256) throw new Error("base OT: wrong length");
  const Abig = toBig(A);
  const keys: Buffer[] = [];
  const Bs: Buffer[] = [];
  for (let i = 0; i < KAPPA; i++) {
    const b = dh();
    const gb = toBig(b.getPublicKey());
    Bs.push(fromBig(choice[i] ? (Abig * gb) % P : gb));
    keys.push(kdf(tag, i, b.computeSecret(A)));
  }
  ch.send("baseot.B", concat(Bs));
  return keys;
};

const prg = (seed: Uint8Array, bytes: number): Buffer => {
  const c = createCipheriv("aes-128-ctr", Buffer.from(seed), Buffer.alloc(16));
  return c.update(Buffer.alloc(bytes));
};
const rowHash = (tag: string, j: number, row: Uint8Array): Buffer =>
  createHash("sha256").update(`veilcore:2pc:iknp:${tag}:${j}:`).update(row).digest().subarray(0, 16);

/** Transpose 128 columns of m bits into m rows of 128 bits (16 bytes each). */
const transpose = (cols: Buffer[], m: number): Buffer => {
  const rows = Buffer.alloc(m * 16);
  for (let i = 0; i < KAPPA; i++) {
    const col = cols[i];
    const byte = i >> 3;
    const bit = 1 << (i & 7);
    for (let j = 0; j < m; j++) if ((col[j >> 3] >> (j & 7)) & 1) rows[j * 16 + byte] |= bit;
  }
  return rows;
};

/** OT extension, sending side (the garbler): sends one of each pair of 16-byte messages. */
export const otSend = async (ch: Channel, pairs: [Uint8Array, Uint8Array][], tag: string): Promise<void> => {
  const m = pairs.length;
  const bytes = Math.ceil(m / 8);
  const s = new Uint8Array(randomBytes(KAPPA / 8));
  const sBits = Uint8Array.from({ length: KAPPA }, (_, i) => (s[i >> 3] >> (i & 7)) & 1);
  const seeds = await baseRecv(ch, sBits, tag);
  const uAll = await ch.recv("iknp.u");
  if (uAll.length !== KAPPA * bytes) throw new Error("OT: wrong message length");
  const us = split(uAll, bytes);
  const qcols = seeds.map((seed, i) => {
    const q = prg(seed, bytes);
    if (sBits[i]) for (let b = 0; b < bytes; b++) q[b] ^= us[i][b];
    return q;
  });
  const Q = transpose(qcols, m);
  const out = Buffer.alloc(m * 32);
  for (let j = 0; j < m; j++) {
    const q = Q.subarray(j * 16, j * 16 + 16);
    const qs = Buffer.alloc(16);
    for (let b = 0; b < 16; b++) qs[b] = q[b] ^ s[b];
    const h0 = rowHash(tag, j, q);
    const h1 = rowHash(tag, j, qs);
    for (let b = 0; b < 16; b++) {
      out[j * 32 + b] = pairs[j][0][b] ^ h0[b];
      out[j * 32 + 16 + b] = pairs[j][1][b] ^ h1[b];
    }
  }
  ch.send("iknp.y", out);
};

/** OT extension, receiving side (the evaluator): gets message choice[j] of pair j. */
export const otRecv = async (ch: Channel, choice: Uint8Array, tag: string): Promise<Uint8Array[]> => {
  const m = choice.length;
  const bytes = Math.ceil(m / 8);
  const r = Buffer.alloc(bytes);
  choice.forEach((c, j) => {
    if (c) r[j >> 3] |= 1 << (j & 7);
  });
  const pairs = await baseSend(ch, tag);
  const tcols: Buffer[] = [];
  const us: Buffer[] = [];
  for (const [k0, k1] of pairs) {
    const t = prg(k0, bytes);
    const u = prg(k1, bytes);
    for (let b = 0; b < bytes; b++) u[b] ^= t[b] ^ r[b];
    tcols.push(t);
    us.push(u);
  }
  ch.send("iknp.u", concat(us));
  const T = transpose(tcols, m);
  const y = await ch.recv("iknp.y");
  if (y.length !== m * 32) throw new Error("OT: wrong reply length");
  const out: Uint8Array[] = [];
  for (let j = 0; j < m; j++) {
    const h = rowHash(tag, j, T.subarray(j * 16, j * 16 + 16));
    const off = j * 32 + (choice[j] ? 16 : 0);
    const msg = new Uint8Array(16);
    for (let b = 0; b < 16; b++) msg[b] = y[off + b] ^ h[b];
    out.push(msg);
  }
  return out;
};
