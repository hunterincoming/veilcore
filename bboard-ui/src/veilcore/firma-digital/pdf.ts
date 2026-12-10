// The signatures inside a PDF, found without a PDF library (ISO 32000-1 12.8.1).
//
// A signed PDF says which bytes are signed in its signature dictionary's /ByteRange
// [a b c d]: bytes a..a+b and c..c+d, everything but the gap a+b..c, and the gap holds the
// signature itself as /Contents <hex>. That is all that is needed: the gap must be exactly one
// hex string, and the signature (CMS) is read from it. Signatures in a file saved again after
// signing still cover only their own range: whether a signature covers the whole file is
// reported (`whole`), never assumed.
//
// The /ByteRange must be signed itself, and must belong to the dictionary whose /Contents is the
// gap: otherwise an attacker can move the gap's hex somewhere else inside the signed bytes (into a
// page's content, say) and write a new /ByteRange after the file that describes that rearrangement
// (signature wrapping, Mladenov et al., CCS 2019). The digest still matches, but the file shown is
// not the one signed. So a /ByteRange is used only when its own text lies inside the signed bytes,
// and the one signature dictionary holding it, at its top level (not inside a nested dictionary
// or an array), also holds /Contents whose value is exactly the gap, and closes inside the signed
// bytes. /SubFilter is read from that dictionary.
//
// Finding that dictionary means reading back from the /ByteRange, which a crafted file can make
// slow (strings never closed, thousands of /ByteRange texts). So the dictionary must lie within
// 64 KB of the /ByteRange and the gap on either side, and the bytes read for all of them together
// share one budget with decoding each gap's hex (once per gap), white space included: four times
// the file's size plus 1 MB, at most 32 MB. When it runs out, no signature is found, so nothing is
// ever shown as signed.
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

const isWs = (c: number | undefined) =>
  c === 0x20 || c === 0x0a || c === 0x0d || c === 0x09 || c === 0x0c || c === 0x00;
const isDelim = (c: number | undefined) =>
  c === 0x28 ||
  c === 0x29 ||
  c === 0x3c ||
  c === 0x3e ||
  c === 0x5b ||
  c === 0x5d ||
  c === 0x7b ||
  c === 0x7d ||
  c === 0x2f ||
  c === 0x25;
const NAME_BR = '/ByteRange';
const NAME_CONTENTS = '/Contents';
/**
 * How far a signature dictionary may reach before and after its /ByteRange and gap (the gap
 * itself aside), and how many places it may start at.
 */
const DICT_SPAN = 65_536;
const DICT_TRIES = 64;
/** Bytes read looking for signatures, per file: four times its size plus 1 MB, at most 32 MB. */
const scanBudget = (size: number) => ({ left: Math.min(32 * 1024 * 1024, 4 * size + 1024 * 1024) });
class OutOfBudget extends Error {}

/**
 * The dictionary that starts with "<<" at `s`, read to its matching ">>": where it ends, and at
 * its top level, where /ByteRange is (only one allowed), whether the value of /Contents is a hex
 * string starting at `gapAt` (only one /Contents allowed), and its /SubFilter. Undefined when it
 * isn't a dictionary this reader can follow.
 */
const readDict = (
  pdf: Uint8Array,
  s: number,
  gap: readonly [number, number],
  limit: number,
  budget: { left: number },
): { end: number; byteRange?: number; contentsIsGap: boolean; subFilter?: string } | undefined => {
  if (pdf[s] !== 0x3c || pdf[s + 1] !== 0x3c) return undefined;
  const [gapAt, gapEnd] = gap;
  // What is open: '<' a dictionary, '[' an array. Top level is the outer dictionary alone.
  const open: string[] = [];
  let i = s;
  let last: string | undefined;
  let byteRange: number | undefined;
  let brCount = 0;
  let contentsCount = 0;
  let contentsIsGap = false;
  let subFilter: string | undefined;
  let wantSub = false;
  const charge = (from: number) => {
    if ((budget.left -= i - from) < 0) throw new OutOfBudget();
  };
  while (i < limit) {
    const c = pdf[i];
    const from = i;
    if (isWs(c)) {
      // White space is read too, and charged: every byte looked at counts.
      while (i < limit && isWs(pdf[i])) i++;
      charge(from);
      continue;
    }
    const top = open.length === 1 && open[0] === '<';
    if (c === 0x25) {
      while (i < limit && pdf[i] !== 0x0a && pdf[i] !== 0x0d) i++;
    } else if (c === 0x3c && pdf[i + 1] === 0x3c) {
      open.push('<');
      i += 2;
      last = '<<';
    } else if (c === 0x5b) {
      open.push('[');
      i++;
      last = '[';
    } else if (c === 0x5d) {
      if (open.pop() !== '[') return undefined;
      i++;
      last = ']';
    } else if (c === 0x3e && pdf[i + 1] === 0x3e) {
      if (open.pop() !== '<') return undefined;
      i += 2;
      if (open.length === 0)
        return {
          end: i,
          ...(byteRange !== undefined ? { byteRange } : {}),
          contentsIsGap: contentsIsGap && brCount === 1 && contentsCount === 1,
          ...(subFilter ? { subFilter } : {}),
        };
      last = '>>';
    } else if (c === 0x3c) {
      if (i === gapAt) {
        // The gap, already read as exactly one hex string (gapHex): stepped over, not read again.
        if (top && last === NAME_CONTENTS) contentsIsGap = true;
        i = gapEnd;
        last = '<>';
        continue;
      }
      while (i < limit && pdf[i] !== 0x3e) i++;
      i++;
      last = '<>';
    } else if (c === 0x28) {
      let d = 0;
      for (; i < limit; i++) {
        if (pdf[i] === 0x5c) i++;
        else if (pdf[i] === 0x28) d++;
        else if (pdf[i] === 0x29 && --d === 0) break;
      }
      i++;
      last = '()';
    } else if (c === 0x2f) {
      const start = i;
      i++;
      while (i < limit && !isWs(pdf[i]) && !isDelim(pdf[i])) i++;
      const nm = String.fromCharCode(...pdf.subarray(start, Math.min(i, start + 130)));
      if (top && wantSub) subFilter = nm.slice(1);
      wantSub = top && nm === '/SubFilter';
      if (top && nm === NAME_BR && last !== '/SubFilter') {
        brCount++;
        byteRange = start;
      }
      if (top && nm === NAME_CONTENTS) contentsCount++;
      last = nm;
      charge(from);
      continue;
    } else {
      i++;
      while (i < limit && !isWs(pdf[i]) && !isDelim(pdf[i])) i++;
      last = 'w';
    }
    charge(from);
    wantSub = false;
  }
  return undefined;
};

/**
 * The signature dictionary for the /ByteRange at `at` with gap [b, c): the one, found by going
 * back from it, that holds this /ByteRange and a /Contents that is the gap at its top level, and
 * that closes after the gap.
 */
const signatureDict = (pdf: Uint8Array, at: number, b: number, c: number, budget: { left: number }) => {
  // The /ByteRange and the gap sit close together in one dictionary (the gap aside).
  if (at < b ? b - at > DICT_SPAN : at - c > DICT_SPAN) return undefined;
  const first = Math.min(at, b);
  const limit = Math.min(pdf.length, Math.max(at, c) + DICT_SPAN);
  let tries = 0;
  for (let s = first - 1; s >= Math.max(0, first - DICT_SPAN) && tries < DICT_TRIES; s--) {
    if (--budget.left < 0) throw new OutOfBudget();
    if (pdf[s] !== 0x3c || pdf[s + 1] !== 0x3c || pdf[s - 1] === 0x3c) continue;
    tries++;
    const d = readDict(pdf, s, [b, c], limit, budget);
    if (d && d.byteRange === at && d.contentsIsGap && d.end > c) return { start: s, ...d };
  }
  return undefined;
};

/** Every signature in the PDF, in file order. Anything that isn't a well-formed signature is skipped. */
export const findSignatures = (pdf: Uint8Array): PdfSignature[] => {
  try {
    return signaturesIn(pdf, scanBudget(pdf.length));
  } catch (e) {
    // Too much to read: nothing is reported as signed.
    if (e instanceof OutOfBudget) return [];
    throw e;
  }
};

const signaturesIn = (pdf: Uint8Array, budget: { left: number }): PdfSignature[] => {
  const out: PdfSignature[] = [];
  const seen = new Set<string>();
  const gaps = new Map<string, Uint8Array | null>();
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
    // The /ByteRange text itself must be signed: wholly in [0, b) or in [c, c + d).
    const end = at + BYTE_RANGE.length + m[0].length;
    if (!(end <= b || (at >= c && end <= c + d))) continue;
    const key = `${b}:${c}:${d}`;
    if (seen.has(key)) continue;
    // The /ByteRange and the gap must be close (signatureDict): checked before the gap is read.
    if (at < b ? b - at > DICT_SPAN : at - c > DICT_SPAN) continue;
    // Each gap is decoded once, its bytes charged to the budget; a gap seen before is not re-read.
    let cms = gaps.get(`${b}:${c}`);
    if (cms === undefined) {
      if ((budget.left -= c - b) < 0) throw new OutOfBudget();
      cms = gapHex(pdf.subarray(b, c)) ?? null;
      gaps.set(`${b}:${c}`, cms);
    }
    if (!cms || cms.length < 16) continue;
    // The one dictionary that holds this /ByteRange and whose /Contents is the gap, signed but for
    // the gap: it starts before the gap and closes inside the second signed range.
    const dict = signatureDict(pdf, at, b, c, budget);
    if (!dict || dict.end > c + d) continue;
    seen.add(key);
    const subFilter = dict.subFilter && /^[A-Za-z0-9.#_-]{1,64}$/.test(dict.subFilter) ? dict.subFilter : undefined;
    out.push({
      ranges: [
        [a, b],
        [c, d],
      ],
      cms,
      ...(subFilter ? { subFilter } : {}),
      whole: c + d === pdf.length,
    });
  }
  return out;
};
