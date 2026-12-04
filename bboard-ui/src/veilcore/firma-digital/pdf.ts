// The signatures inside a PDF, found without a PDF library (ISO 32000-1 12.8.1).
//
// A signed PDF says which bytes are signed in its signature dictionary's /ByteRange
// [a b c d]: bytes a..a+b and c..c+d, everything but the gap a+b..c, and the gap holds the
// signature itself as /Contents <hex>. That is all that is needed: the gap must be exactly one
// hex string, and the signature (CMS) is read from it. The dictionary around it is only read for
// its /SubFilter, which says what kind of signature it is. Signatures in a file saved again after
// signing still cover only their own range: whether a signature covers the whole file is
// reported (`whole`), never assumed.
// SPDX-License-Identifier: Apache-2.0

export type PdfSignature = {
  /** The signed byte ranges, [start, length] pairs. */
  readonly ranges: readonly (readonly [number, number])[];
  /** The CMS from /Contents (zero padding left on: the reader allows it). */
  readonly cms: Uint8Array;
  /** /SubFilter, e.g. adbe.pkcs7.detached, ETSI.CAdES.detached, ETSI.RFC3161. */
  readonly subFilter?: string;
  /** Whether the signed ranges cover the whole file but the signature itself. */
  readonly whole: boolean;
};

/** More than this many signature dictionaries is not a lab report: the rest are ignored. */
export const MAX_SIGNATURES = 20;
const enc = new TextEncoder();
const BYTE_RANGE = enc.encode('/ByteRange');

/** Whether the bytes look like a PDF: %PDF- within the first kilobyte. */
export const isPdf = (b: Uint8Array): boolean => {
  const head = String.fromCharCode(...b.subarray(0, 1024));
  return head.includes('%PDF-');
};

const indexOf = (hay: Uint8Array, needle: Uint8Array, from: number): number => {
  const first = needle[0];
  outer: for (
    let i = hay.indexOf(first, from);
    i !== -1 && i <= hay.length - needle.length;
    i = hay.indexOf(first, i + 1)
  ) {
    for (let j = 1; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
    return i;
  }
  return -1;
};

const latin1 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return s;
};

const hexValue = (c: number): number =>
  c >= 0x30 && c <= 0x39 ? c - 0x30 : c >= 0x61 && c <= 0x66 ? c - 0x57 : c >= 0x41 && c <= 0x46 ? c - 0x37 : -1;

/** The gap's hex string, decoded; undefined unless the gap is exactly <hex> (whitespace allowed inside). */
const gapHex = (gap: Uint8Array): Uint8Array | undefined => {
  if (gap.length < 2 || gap[0] !== 0x3c || gap[gap.length - 1] !== 0x3e) return undefined;
  const out = new Uint8Array(Math.floor((gap.length - 2) / 2));
  let o = 0;
  let hi = -1;
  for (let i = 1; i < gap.length - 1; i++) {
    const c = gap[i];
    if (c === 0x20 || c === 0x0a || c === 0x0d || c === 0x09) continue;
    const v = hexValue(c);
    if (v < 0) return undefined;
    if (hi < 0) hi = v;
    else {
      out[o++] = (hi << 4) | v;
      hi = -1;
    }
  }
  return out.subarray(0, o);
};

/** Every signature in the PDF, in file order. Anything that isn't a well-formed signature is skipped. */
export const findSignatures = (pdf: Uint8Array): PdfSignature[] => {
  const out: PdfSignature[] = [];
  const seen = new Set<string>();
  for (
    let at = indexOf(pdf, BYTE_RANGE, 0);
    at !== -1 && out.length < MAX_SIGNATURES;
    at = indexOf(pdf, BYTE_RANGE, at + 1)
  ) {
    const after = latin1(pdf.subarray(at + BYTE_RANGE.length, at + BYTE_RANGE.length + 120));
    const m = /^\s*\[\s*(\d{1,12})\s+(\d{1,12})\s+(\d{1,12})\s+(\d{1,12})\s*\]/.exec(after);
    if (!m) continue;
    const [a, b, c, d] = m.slice(1, 5).map(Number);
    if (a !== 0 || b <= 0 || c <= b || d < 0 || c + d > pdf.length) continue;
    const key = `${b}:${c}:${d}`;
    if (seen.has(key)) continue;
    const cms = gapHex(pdf.subarray(b, c));
    if (!cms || cms.length < 16) continue;
    seen.add(key);
    // /SubFilter sits in the same dictionary: looked for near /ByteRange and the gap.
    const near = latin1(
      pdf.subarray(Math.max(0, Math.min(at, b) - 2048), Math.min(pdf.length, Math.max(at, c) + 2048)),
    );
    const sf = /\/SubFilter\s*\/([A-Za-z0-9.#_-]{1,64})/.exec(near);
    out.push({
      ranges: [
        [a, b],
        [c, d],
      ],
      cms,
      ...(sf ? { subFilter: sf[1] } : {}),
      whole: c + d === pdf.length,
    });
  }
  return out;
};
