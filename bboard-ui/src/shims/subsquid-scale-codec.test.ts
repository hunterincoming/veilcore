// SPDX-License-Identifier: Apache-2.0

// Proves that VeilCore's own SCALE compact reader/writer (subsquid-scale-codec.ts) does what the
// GPL package it replaces in the site build does: the same bytes out, the same value back, the
// same refusals with the same messages, over the format's published test values, every edge of
// every size, and many thousands of seeded random inputs. The original package is used here, and
// only here, as the yardstick: tests are not shipped (the build guard and no-gpl-in-bundle.test.ts
// check what is).

import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { ByteSink, Src } from './subsquid-scale-codec';

type Compact = number | bigint;
interface Impl {
  ByteSink: new () => { compact(v: Compact): void; toBytes(): Uint8Array };
  Src: new (b: Uint8Array) => { compact(): Compact; assertEOF(): void };
}
const original = createRequire(import.meta.url)('@subsquid/scale-codec') as Impl;
const ours: Impl = { ByteSink, Src };

// Never throws: what an input did, as something two implementations can be compared on.
const encode = (impl: Impl, value: unknown): string => {
  try {
    const sink = new impl.ByteSink();
    sink.compact(value as Compact);
    return `bytes:${Buffer.from(sink.toBytes()).toString('hex')}`;
  } catch (e) {
    return `error:${(e as Error).message}`;
  }
};
const decode = (impl: Impl, bytes: Uint8Array): string => {
  try {
    const src = new impl.Src(bytes);
    const value = src.compact();
    src.assertEOF();
    return `${typeof value}:${value}`;
  } catch (e) {
    return `error:${(e as Error).message}`;
  }
};

// Seeded, so a failure can be replayed.
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const randomBigInt = (rand: () => number, bits: number): bigint => {
  let v = 0n;
  for (let done = 0; done < bits; done += 24) v = (v << 24n) | BigInt(Math.floor(rand() * 0x1000000));
  return v & ((1n << BigInt(bits)) - 1n);
};

const hex = (h: string) => Uint8Array.from(Buffer.from(h, 'hex'));
let compared = 0;
const same = (a: string, b: string, what: string) => {
  compared++;
  if (a !== b) throw new Error(`differs for ${what}\n  original: ${a}\n  ours:     ${b}`);
};

describe('the published SCALE compact test values', () => {
  // From the SCALE codec specification's examples.
  const vectors: [bigint, string][] = [
    [0n, '00'],
    [1n, '04'],
    [42n, 'a8'],
    [63n, 'fc'],
    [64n, '0101'],
    [69n, '1501'],
    [16383n, 'fdff'],
    [16384n, '02000100'],
    [65535n, 'feff0300'],
    [(1n << 30n) - 1n, 'feffffff'],
    [1n << 30n, '0300000040'],
    [100000000000000n, '0b00407a10f35a'],
  ];
  for (const [value, bytes] of vectors) {
    it(`${value} is ${bytes}`, () => {
      expect(encode(ours, value)).toBe(`bytes:${bytes}`);
      expect(decode(ours, hex(bytes))).toMatch(new RegExp(`:${value}$`));
    });
  }

  it('the largest number is 2^536 - 1, in 67 bytes; the next one is refused', () => {
    const top = (1n << 536n) - 1n;
    expect(encode(ours, top)).toBe(`bytes:ff${'ff'.repeat(67)}`);
    expect(decode(ours, hex(`ff${'ff'.repeat(67)}`))).toBe(`bigint:${top}`);
    expect(encode(ours, 1n << 536n)).toMatch(/^error:.* is too large for a compact$/);
  });

  it('reads a longer form than needed, as the original does', () => {
    expect(decode(ours, hex('0100'))).toBe('number:0');
    expect(decode(ours, hex('0300000000'))).toBe('number:0');
  });
});

describe('the same as the original package', () => {
  it('writes the same bytes at every size boundary and refuses the same values', () => {
    const values: unknown[] = [];
    for (let bit = 0; bit <= 540; bit++) {
      const p = 1n << BigInt(bit);
      values.push(p - 1n, p, p + 1n);
      if (bit > 8) values.push(p - 255n, p + 255n, p - 65535n);
    }
    // Every value of the one-, two- and four-byte forms' first stretch, and of each form's edges.
    for (let v = 0n; v < 70000n; v++) values.push(v);
    // Whole numbers held as doubles, including ones beyond 2^53 and ones too big for the format.
    for (const n of [
      0,
      1,
      5,
      63,
      64,
      65,
      255,
      256,
      16383,
      16384,
      2 ** 30 - 1,
      2 ** 30,
      2 ** 31,
      2 ** 32 - 1,
      2 ** 32,
      2 ** 40,
      2 ** 52,
      2 ** 53 - 1,
      2 ** 53,
      2 ** 53 + 2,
      2 ** 60,
      2 ** 64,
      1e21,
      1e100,
      1e160,
      1e161,
      1e300,
      1.7976931348623157e308,
      -0,
    ])
      values.push(n);
    // Not numbers the format can hold.
    values.push(
      -1n,
      -64n,
      -(1n << 100n),
      -1,
      -1e9,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      '5',
      '',
      null,
      undefined,
      true,
      false,
      {},
      [],
      [1],
      () => 1,
      Symbol('x'),
    );
    for (const v of values) {
      // Symbols cannot be put in a template string: describe by type.
      const label = typeof v === 'symbol' || typeof v === 'function' ? typeof v : String(v).slice(0, 40);
      same(encode(original, v), encode(ours, v), `encode ${typeof v} ${label}`);
    }
  });

  it('writes the same bytes for random numbers of every length (seeded)', () => {
    const rand = rng(20261221);
    for (let i = 0; i < 25000; i++) {
      const bits = Math.floor(rand() * 545);
      const v = randomBigInt(rand, bits);
      same(encode(original, v), encode(ours, v), `encode ${v}`);
    }
  });

  it('writes the same bytes for random whole numbers held as doubles (seeded)', () => {
    const rand = rng(77);
    for (let i = 0; i < 5000; i++) {
      const v = Math.floor(rand() * 2 ** (1 + Math.floor(rand() * 53)));
      same(encode(original, v), encode(ours, v), `encode number ${v}`);
    }
  });

  it('reads every one- and two-byte start, and every length, the same way', () => {
    for (let first = 0; first < 256; first++) {
      for (let length = 0; length <= 72; length++) {
        // zeros, ones, and a counting pattern after the first byte
        for (const fill of [0x00, 0xff, -1]) {
          const bytes = new Uint8Array(length);
          for (let i = 0; i < length; i++) bytes[i] = i === 0 ? first : fill === -1 ? (i * 37 + 11) & 255 : fill;
          same(decode(original, bytes), decode(ours, bytes), `decode ${Buffer.from(bytes).toString('hex')}`);
        }
      }
    }
  });

  it('reads random bytes the same way (seeded)', () => {
    const rand = rng(424242);
    for (let i = 0; i < 30000; i++) {
      const length = Math.floor(rand() * 75);
      const bytes = new Uint8Array(length);
      for (let j = 0; j < length; j++) bytes[j] = Math.floor(rand() * 256);
      same(decode(original, bytes), decode(ours, bytes), `decode ${Buffer.from(bytes).toString('hex')}`);
    }
  });

  it('reads written numbers back, cut short and with extra bytes, the same way (seeded)', () => {
    const rand = rng(99);
    for (let i = 0; i < 15000; i++) {
      const v = randomBigInt(rand, Math.floor(rand() * 537));
      const sink = new original.ByteSink();
      sink.compact(v);
      const written = Buffer.from(sink.toBytes());
      expect(decode(ours, written)).toBe(decode(original, written));
      expect(BigInt(decode(ours, written).split(':')[1])).toBe(v);
      compared += 2;
      const cut = written.subarray(0, Math.floor(rand() * written.length));
      same(decode(original, cut), decode(ours, cut), `cut ${written.toString('hex')}`);
      const longer = Buffer.concat([written, Buffer.from([Math.floor(rand() * 256)])]);
      same(decode(original, longer), decode(ours, longer), `longer ${longer.toString('hex')}`);
    }
  });

  it('works on Buffers, plain byte arrays and a part of a larger array alike', () => {
    const whole = Buffer.from('ffff0101ffff', 'hex');
    for (const view of [
      whole.subarray(2, 4),
      new Uint8Array(whole).subarray(2, 4),
      Buffer.from('0101', 'hex'),
      Uint8Array.from([1, 1]),
    ]) {
      same(decode(original, view), decode(ours, view), 'view');
      expect(decode(ours, view)).toBe('number:64');
    }
  });

  it('keeps reading after a number, so two in a row come out the same', () => {
    const bytes = hex('0004fd');
    const a = new original.Src(bytes);
    const b = new ours.Src(bytes);
    expect([b.compact(), b.compact()]).toEqual([a.compact(), a.compact()]);
    expect(() => b.compact()).toThrow('Unexpected EOF');
    expect(() => a.compact()).toThrow('Unexpected EOF');
  });

  it('is reported once, so the size of the proof is on record', () => {
    console.log(`subsquid-scale-codec differential: ${compared} comparisons, all identical`);
    expect(compared).toBeGreaterThan(100000);
  });
});

describe('where it deliberately differs (input the Midnight library never sends)', () => {
  it('refuses a number that is not whole, which the original wrote wrongly', () => {
    for (const n of [0.5, 1.5, 63.5, 64.5, 0.1, 1e-7]) expect(encode(ours, n)).toBe('error:invalid compact');
    // The original wrote bytes that do not read back as the number given.
    expect(encode(original, 1.5)).toBe('bytes:06');
  });

  it('wants bytes as a Uint8Array, not a text string', () => {
    expect(() => new Src('0x00' as unknown as Uint8Array)).toThrow(TypeError);
  });
});

describe('what the original is, so a change to it is noticed', () => {
  it('is the version this was proved against, and GPL', () => {
    const pkg = createRequire(import.meta.url)('@subsquid/scale-codec/package.json') as {
      version: string;
      license: string;
    };
    expect(pkg.license).toBe('GPL-3.0-or-later');
    // A new version has to be proved again, then this number moved on.
    expect(pkg.version).toBe('4.0.1');
  });
});
