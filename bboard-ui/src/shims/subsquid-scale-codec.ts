// SPDX-License-Identifier: Apache-2.0

// VeilCore's own SCALE "compact integer" reader and writer. It stands in, in the site's build
// only, for the third-party package @subsquid/scale-codec (licence GPL-3.0-or-later, which does
// not fit VeilCore's Apache-2.0) that Midnight's wallet-sdk-address-format pulls in. That one
// library file uses exactly three things from it, all for a "dust" address, which is a single
// number written in SCALE compact form:
//
//     new ByteSink()  .compact(number)  .toBytes()      writing
//     new Src(bytes)  .compact()        .assertEOF()    reading
//
// so those are the only things here. (The site's own Midnight libraries use that library only
// for MidnightBech32m and the shielded keys, never for a dust address, so this code is not run
// by any page today; it is here so the GPL code is not shipped, and it is proved identical in
// case a page ever does.) Nothing else of the original is provided, on purpose: if
// Midnight's library ever asks for more, the build fails (scripts/licence-guard.mjs, and
// src/no-gpl-in-bundle.test.ts, which reads that library's source for what it uses).
//
// HOW THIS WAS WRITTEN. From the public SCALE codec specification (Polkadot / Substrate docs,
// "Compact/general integers"), not from the GPL source, which was never opened for this: the
// original's behaviour was learned only by calling it and looking at what came out
// (src/shims/subsquid-scale-codec.test.ts does that again, over thousands of inputs, and
// requires the same bytes, values and error messages).
//
// THE FORMAT. The two lowest bits of the first byte say how the number is stored:
//   00  one byte:   the number is the byte shifted right by 2 (0 to 63)
//   01  two bytes:  little-endian, shifted right by 2 (64 to 2^14 - 1)
//   10  four bytes: little-endian, shifted right by 2 (2^14 to 2^30 - 1)
//   11  big number: the upper six bits of the first byte hold (length - 4), then that many
//       bytes follow, little-endian (4 to 67 bytes, so up to 2^536 - 1)
// Writing always uses the shortest form. Reading takes any form that fits, including a longer
// one than needed ("01 00" for 0): the original does, and an address read by one must read
// the same by the other.
//
// Where this deliberately differs from the original, only for input the Midnight library never
// sends (it passes a bigint it has checked, or bytes from a Bech32m string):
//   - a number that is not a whole number (1.5, 0.1) is refused with "invalid compact"; the
//     original wrote bytes for it that do not read back as the number that was given.
//   - the error for a negative or non-numeric value is a plain Error with the same message,
//     not a Node assert error.
//   - bytes must be a Uint8Array (a Buffer is one); the original also took a "0x..." string.

const COMPACT_LIMIT = 1n << 536n;
const BIG_MODE_MIN_BYTES = 4;
// Up to this many bytes a big-mode number is returned as a plain number, beyond it as a bigint
// (as the original does; the one caller wraps the result in BigInt() either way).
const NUMBER_RETURN_MAX_BYTES = 6;

const toWholeBigInt = (value: number | bigint): bigint => {
  if (typeof value === 'bigint') {
    if (value < 0n) throw new Error('invalid compact');
  } else if (typeof value === 'number') {
    if (Number.isNaN(value) || value < 0) throw new Error('invalid compact');
    // Infinity has no whole-number form; the message is the same as for a number too big.
    if (!Number.isFinite(value)) throw new Error(`${value.toString(16)} is too large for a compact`);
    if (!Number.isInteger(value)) throw new Error('invalid compact');
    value = BigInt(value);
  } else {
    throw new Error('invalid compact');
  }
  return value;
};

export class ByteSink {
  private readonly out: number[] = [];

  compact(given: number | bigint): void {
    const value = toWholeBigInt(given);
    if (value >= COMPACT_LIMIT) throw new Error(`${given.toString(16)} is too large for a compact`);
    if (value < 1n << 6n) {
      this.little((value << 2n) | 0n, 1);
    } else if (value < 1n << 14n) {
      this.little((value << 2n) | 1n, 2);
    } else if (value < 1n << 30n) {
      this.little((value << 2n) | 2n, 4);
    } else {
      let length = 0;
      for (let rest = value; rest > 0n; rest >>= 8n) length++;
      // value >= 2^30, so it has at least four bytes already.
      this.out.push(((length - BIG_MODE_MIN_BYTES) << 2) | 3);
      this.little(value, length);
    }
  }

  toBytes(): Uint8Array {
    return Uint8Array.from(this.out);
  }

  private little(value: bigint, length: number): void {
    for (let i = 0; i < length; i++) this.out.push(Number((value >> BigInt(8 * i)) & 0xffn));
  }
}

export class Src {
  private position = 0;
  private readonly bytes: Uint8Array;

  constructor(bytes: Uint8Array) {
    if (!(bytes instanceof Uint8Array)) throw new TypeError('Src needs a Uint8Array');
    this.bytes = bytes;
  }

  compact(): number | bigint {
    const first = this.next();
    const mode = first & 3;
    if (mode === 0) return first >> 2;
    if (mode === 1) return this.number(first, 1) >>> 2;
    if (mode === 2) return this.number(first, 3) >>> 2;
    const length = (first >> 2) + BIG_MODE_MIN_BYTES;
    this.need(length);
    let value = 0n;
    for (let i = length - 1; i >= 0; i--) value = (value << 8n) | BigInt(this.bytes[this.position + i]);
    this.position += length;
    return length <= NUMBER_RETURN_MAX_BYTES ? Number(value) : value;
  }

  assertEOF(): void {
    if (this.position < this.bytes.length) throw new Error('Unprocessed data left');
  }

  private need(count: number): void {
    if (this.position + count > this.bytes.length) throw new Error('Unexpected EOF');
  }

  private next(): number {
    this.need(1);
    return this.bytes[this.position++];
  }

  // The first byte already read, then `more` further bytes, as one little-endian number.
  private number(first: number, more: number): number {
    this.need(more);
    let value = first;
    for (let i = 0; i < more; i++) value += this.bytes[this.position + i] * 2 ** (8 * (i + 1));
    this.position += more;
    return value;
  }
}
