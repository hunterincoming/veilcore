// A small boolean-circuit builder: XOR, AND and NOT gates, with constants folded away so
// they cost nothing. Research prototype (docs: ../README.md). Not used by the site.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from "node:crypto";

/** A wire: >= 0 is a real wire; ZERO and ONE are constants that never become gates. */
export type Wire = number;
export const ZERO: Wire = -1;
export const ONE: Wire = -2;

export type Gate =
  | { op: "XOR"; a: Wire; b: Wire; out: Wire }
  | { op: "AND"; a: Wire; b: Wire; out: Wire }
  | { op: "INV"; a: Wire; out: Wire };

export class Circuit {
  nWires = 0;
  readonly gates: Gate[] = [];
  /** Input wires of party 0 and party 1, in the order they were asked for. */
  readonly inputs: [Wire[], Wire[]] = [[], []];
  outputs: Wire[] = [];
  andCount = 0;

  input(party: 0 | 1, n: number): Wire[] {
    if (this.gates.length > 0) throw new Error("ask for every input before any gate");
    const ws: Wire[] = [];
    for (let i = 0; i < n; i++) ws.push(this.nWires++);
    this.inputs[party].push(...ws);
    return ws;
  }

  xor(a: Wire, b: Wire): Wire {
    if (a === ZERO) return b;
    if (b === ZERO) return a;
    if (a === ONE) return this.not(b);
    if (b === ONE) return this.not(a);
    if (a === b) return ZERO;
    const out = this.nWires++;
    this.gates.push({ op: "XOR", a, b, out });
    return out;
  }

  and(a: Wire, b: Wire): Wire {
    if (a === ZERO || b === ZERO) return ZERO;
    if (a === ONE) return b;
    if (b === ONE) return a;
    if (a === b) return a;
    const out = this.nWires++;
    this.gates.push({ op: "AND", a, b, out });
    this.andCount++;
    return out;
  }

  not(a: Wire): Wire {
    if (a === ZERO) return ONE;
    if (a === ONE) return ZERO;
    const out = this.nWires++;
    this.gates.push({ op: "INV", a, out });
    return out;
  }

  or(a: Wire, b: Wire): Wire {
    return this.not(this.and(this.not(a), this.not(b)));
  }

  /** AND of every wire (a balanced tree: n - 1 AND gates). */
  all(ws: Wire[]): Wire {
    if (ws.length === 0) return ONE;
    let layer = ws.slice();
    while (layer.length > 1) {
      const next: Wire[] = [];
      for (let i = 0; i + 1 < layer.length; i += 2) next.push(this.and(layer[i], layer[i + 1]));
      if (layer.length % 2) next.push(layer[layer.length - 1]);
      layer = next;
    }
    return layer[0];
  }

  /** 1 when the two equal-length bit vectors are equal. */
  equal(x: Wire[], y: Wire[]): Wire {
    if (x.length !== y.length) throw new Error("equal: lengths differ");
    return this.all(x.map((xi, i) => this.not(this.xor(xi, y[i]))));
  }

  /** 1 when any bit is set. */
  nonzero(x: Wire[]): Wire {
    return this.not(this.all(x.map((xi) => this.not(xi))));
  }

  /** x + y (little-endian bit vectors of equal length), modulo 2^n: one AND per bit but the top. */
  add(x: Wire[], y: Wire[]): Wire[] {
    if (x.length !== y.length) throw new Error("add: lengths differ");
    const out: Wire[] = [];
    let c: Wire = ZERO;
    for (let i = 0; i < x.length; i++) {
      const axc = this.xor(x[i], c);
      const bxc = this.xor(y[i], c);
      out.push(this.xor(axc, y[i]));
      if (i + 1 < x.length) c = this.xor(c, this.and(axc, bxc));
    }
    return out;
  }

  /** 1 when the little-endian number x is at least the constant k. */
  atLeast(x: Wire[], k: number): Wire {
    if (k <= 0) return ONE;
    if (k >= 2 ** x.length) return ZERO;
    // x >= k  <=>  the carry out of x + (2^n - k) is 1.
    const n = x.length;
    const kc = 2 ** n - k;
    let c: Wire = ZERO;
    for (let i = 0; i < n; i++) {
      const yi: Wire = (Math.floor(kc / 2 ** i) & 1) === 1 ? ONE : ZERO;
      const axc = this.xor(x[i], c);
      const bxc = this.xor(yi, c);
      c = this.xor(c, this.and(axc, bxc));
    }
    return c;
  }

  /** The number of set wires, as a little-endian vector of `bits` wires. */
  count(ws: Wire[], bits: number): Wire[] {
    let acc: Wire[] = Array.from({ length: bits }, () => ZERO);
    for (const w of ws) {
      const one: Wire[] = Array.from({ length: bits }, (_, i) => (i === 0 ? w : ZERO));
      acc = this.add(acc, one);
    }
    return acc;
  }
}

/** Evaluate in the clear: the reference every garbled run is tested against. */
export const evaluate = (c: Circuit, in0: Uint8Array, in1: Uint8Array): Uint8Array => {
  if (in0.length !== c.inputs[0].length || in1.length !== c.inputs[1].length)
    throw new Error("evaluate: wrong number of input bits");
  const v = new Uint8Array(c.nWires);
  c.inputs[0].forEach((w, i) => (v[w] = in0[i]));
  c.inputs[1].forEach((w, i) => (v[w] = in1[i]));
  const get = (w: Wire): number => (w === ZERO ? 0 : w === ONE ? 1 : v[w]);
  for (const g of c.gates) {
    if (g.op === "XOR") v[g.out] = get(g.a) ^ get(g.b);
    else if (g.op === "AND") v[g.out] = get(g.a) & get(g.b);
    else v[g.out] = get(g.a) ^ 1;
  }
  return Uint8Array.from(c.outputs.map(get));
};

/**
 * Bristol Fashion lines (the format emp-toolkit, MP-SPDZ and others read), so the same
 * circuit can run on an audited engine. Party 0's inputs are wires 0..n0-1 and party 1's
 * follow; outputs are copied to the last wires, as the format requires.
 */
export function* bristolLines(c: Circuit): Generator<string> {
  const [i0, i1] = c.inputs;
  i0.forEach((w, i) => {
    if (w !== i) throw new Error("toBristol: party 0 inputs must come first");
  });
  i1.forEach((w, i) => {
    if (w !== i0.length + i) throw new Error("toBristol: party 1 inputs must follow party 0");
  });
  const real = (w: Wire): number => {
    if (w < 0) throw new Error("toBristol: a constant reached a gate");
    return w;
  };
  const nGates = c.gates.length + 1 + c.outputs.length;
  const total = c.nWires + 1 + c.outputs.length;
  yield `${nGates} ${total}`;
  yield `2 ${i0.length} ${i1.length}`;
  yield `1 ${c.outputs.length}`;
  yield "";
  for (const g of c.gates) {
    if (g.op === "INV") yield `1 1 ${real(g.a)} ${g.out} INV`;
    else yield `2 1 ${real(g.a)} ${real(g.b)} ${g.out} ${g.op}`;
  }
  const zero = c.nWires; // input 0 XOR input 0
  yield `2 1 0 0 ${zero} XOR`;
  for (let k = 0; k < c.outputs.length; k++) {
    const w = c.outputs[k];
    const o = c.nWires + 1 + k;
    if (w === ZERO) yield `2 1 ${zero} ${zero} ${o} XOR`;
    else if (w === ONE) yield `1 1 ${zero} ${o} INV`;
    else yield `2 1 ${w} ${zero} ${o} XOR`;
  }
}

export const toBristol = (c: Circuit): string => `${[...bristolLines(c)].join("\n")}\n`;

/** SHA-256 of the Bristol text: the circuit's id, named in the result record. */
export const circuitId = (c: Circuit): string => {
  const h = createHash("sha256");
  let batch: string[] = [];
  for (const line of bristolLines(c)) {
    batch.push(line);
    if (batch.length === 8192) {
      h.update(`${batch.join("\n")}\n`);
      batch = [];
    }
  }
  if (batch.length) h.update(`${batch.join("\n")}\n`);
  return h.digest("hex");
};

/** Bytes to bits, each byte least-significant bit first. */
export const bitsOf = (bytes: Uint8Array): Uint8Array => {
  const out = new Uint8Array(bytes.length * 8);
  bytes.forEach((b, i) => {
    for (let k = 0; k < 8; k++) out[i * 8 + k] = (b >> k) & 1;
  });
  return out;
};
