// A narrow ASN.1 reader for what a signed PDF carries: CMS SignedData, X.509 certificates and
// certificate revocation lists (firma-digital/README in verify.ts).
//
// Modelled on veilcore-records' RFC 3161 reader (dist/rfc3161.js): single-byte tags, lengths of
// at most four bytes, every length checked against what is left, every loop moving forward, the
// input capped. One difference: CMS made by Java signing tools (BouncyCastle) is often BER, with
// indefinite lengths on the outer structures, so those are read too. That is safe here because
// nothing is ever re-encoded: every signature is checked over the exact bytes the signer signed
// (a certificate's body, a CRL's body, the signed attributes), sliced from the input.
// Malformed input throws DerError; the caller turns it into "can't read this signature".
// SPDX-License-Identifier: Apache-2.0

export class DerError extends Error {}

export type Node = {
  readonly buf: Uint8Array;
  readonly tag: number;
  /** Where the node starts (its tag). */
  readonly start: number;
  /** Length of the tag and length bytes. */
  readonly hdr: number;
  /** Where its content ends (before an end-of-contents marker, for an indefinite length). */
  readonly contentEnd: number;
  /** Where the whole node ends, end-of-contents marker included. */
  readonly end: number;
};

const MAX_CHILDREN = 100_000;
const MAX_DEPTH = 40;
const MAX_OID_ARCS = 32;

export const T = {
  BOOL: 0x01,
  INT: 0x02,
  BITS: 0x03,
  OCTETS: 0x04,
  NULL: 0x05,
  OID: 0x06,
  ENUM: 0x0a,
  UTF8: 0x0c,
  PRINTABLE: 0x13,
  T61: 0x14,
  IA5: 0x16,
  UTCTIME: 0x17,
  GENTIME: 0x18,
  BMP: 0x1e,
  SEQ: 0x30,
  SET: 0x31,
} as const;

/** The node at `pos`, which must end by `limit`. */
export const read = (buf: Uint8Array, pos: number, limit: number, depth = 0): Node => {
  if (depth > MAX_DEPTH) throw new DerError('nested too deeply');
  if (pos + 2 > limit) throw new DerError('data ends inside a header');
  const tag = buf[pos];
  if ((tag & 0x1f) === 0x1f) throw new DerError('multi-byte tags are not used here');
  let p = pos + 1;
  const first = buf[p++];
  if (first === 0x80) {
    // Indefinite length (BER): constructed only, ended by 00 00.
    if (!(tag & 0x20)) throw new DerError('indefinite length on a primitive value');
    let q = p;
    let n = 0;
    for (;;) {
      if (q + 2 > limit) throw new DerError('indefinite length never ends');
      if (buf[q] === 0 && buf[q + 1] === 0) break;
      if (++n > MAX_CHILDREN) throw new DerError('too many elements');
      q = read(buf, q, limit, depth + 1).end;
    }
    return { buf, tag, start: pos, hdr: p - pos, contentEnd: q, end: q + 2 };
  }
  let len: number;
  if (first < 0x80) len = first;
  else {
    const n = first & 0x7f;
    if (n > 4) throw new DerError('length field too large');
    if (p + n > limit) throw new DerError('data ends inside a length');
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + buf[p++];
  }
  if (len > limit - p) throw new DerError('length runs past the end of its container');
  return { buf, tag, start: pos, hdr: p - pos, contentEnd: p + len, end: p + len };
};

/** The one node `bytes` holds; anything after it must be zero padding (a PDF's /Contents is padded). */
export const top = (bytes: Uint8Array, { padded = false } = {}): Node => {
  const n = read(bytes, 0, bytes.length);
  if (n.end !== bytes.length) {
    if (!padded) throw new DerError('trailing data');
    for (let i = n.end; i < bytes.length; i++) if (bytes[i] !== 0) throw new DerError('trailing data');
  }
  return n;
};

export const val = (n: Node): Uint8Array => n.buf.subarray(n.start + n.hdr, n.contentEnd);
export const whole = (n: Node): Uint8Array => n.buf.subarray(n.start, n.end);

export const kids = (n: Node, what: string): Node[] => {
  if (!(n.tag & 0x20)) throw new DerError(`${what} is not a constructed value`);
  const out: Node[] = [];
  let p = n.start + n.hdr;
  while (p < n.contentEnd) {
    if (out.length >= MAX_CHILDREN) throw new DerError(`${what} has too many elements`);
    const c = read(n.buf, p, n.contentEnd);
    out.push(c);
    p = c.end; // c.end >= p + 2: always moves on
  }
  return out;
};

export const expect = (n: Node | undefined, tag: number, what: string): Node => {
  if (!n) throw new DerError(`${what} is missing`);
  if (n.tag !== tag) throw new DerError(`${what} has the wrong type (tag 0x${n.tag.toString(16)})`);
  return n;
};

/** The single node inside an explicit tag (or an OCTET STRING that wraps DER). */
export const inner = (n: Node, what: string): Node => {
  const k = kids(n, what);
  if (k.length !== 1) throw new DerError(`${what} holds ${k.length} values, not 1`);
  return k[0];
};

/** A node read from an OCTET STRING's content (extensions wrap their value this way). */
export const wrapped = (n: Node, what: string): Node => {
  const v = val(expect(n, T.OCTETS, what));
  const c = read(v, 0, v.length);
  if (c.end !== v.length) throw new DerError(`${what} has trailing data`);
  return c;
};

export const oid = (n: Node | undefined, what: string): string => {
  const v = val(expect(n, T.OID, what));
  if (!v.length || v[v.length - 1] & 0x80) throw new DerError(`${what} is not a valid OID`);
  const arcs: number[] = [];
  let acc = 0;
  for (const b of v) {
    acc = acc * 128 + (b & 0x7f);
    if (acc > Number.MAX_SAFE_INTEGER) throw new DerError(`${what} has an arc too large`);
    if (!(b & 0x80)) {
      arcs.push(acc);
      acc = 0;
      if (arcs.length > MAX_OID_ARCS) throw new DerError(`${what} has too many arcs`);
    }
  }
  const head = arcs[0] < 40 ? [0, arcs[0]] : arcs[0] < 80 ? [1, arcs[0] - 40] : [2, arcs[0] - 80];
  return [...head, ...arcs.slice(1)].join('.');
};

/** An INTEGER's content bytes, compared byte for byte (serial numbers), never read as a number. */
export const intBytes = (n: Node | undefined, what: string): Uint8Array => {
  const v = val(expect(n, T.INT, what));
  if (!v.length) throw new DerError(`${what} is empty`);
  return v;
};

export const smallInt = (n: Node | undefined, what: string): number => {
  const v = intBytes(n, what);
  if (v.length > 4 || v[0] & 0x80) throw new DerError(`${what} is out of range`);
  return v.reduce((a, b) => a * 256 + b, 0);
};

/** An unsigned INTEGER's bytes without the sign byte. */
export const unsignedBytes = (n: Node, what: string): Uint8Array => {
  let v = intBytes(n, what);
  if (v[0] & 0x80) throw new DerError(`${what} is negative`);
  while (v.length > 1 && v[0] === 0) v = v.subarray(1);
  return v;
};

const checkedIso = (y: string, mo: string, d: string, h: string, mi: string, s: string): string => {
  const iso = `${y}-${mo}-${d}T${h}:${mi}:${s}Z`;
  const t = new Date(iso);
  if (Number.isNaN(t.getTime()) || t.toISOString().slice(0, 19) !== iso.slice(0, 19))
    throw new DerError('time is not a real calendar time');
  return iso;
};

/** A UTCTime or GeneralizedTime (UTC, whole seconds; fractions are dropped), as ISO 8601. */
export const time = (n: Node | undefined, what: string): string => {
  if (!n) throw new DerError(`${what} is missing`);
  if (n.contentEnd - n.start - n.hdr > 32) throw new DerError(`${what} is not a time`);
  const s = String.fromCharCode(...val(n));
  if (n.tag === T.UTCTIME) {
    const m = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(s);
    if (!m) throw new DerError(`${what} is malformed`);
    return checkedIso(
      String(Number(m[1]) < 50 ? 2000 + Number(m[1]) : 1900 + Number(m[1])),
      m[2],
      m[3],
      m[4],
      m[5],
      m[6],
    );
  }
  if (n.tag === T.GENTIME) {
    const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\.\d{1,9})?Z$/.exec(s);
    if (!m) throw new DerError(`${what} is malformed`);
    return checkedIso(m[1], m[2], m[3], m[4], m[5], m[6]);
  }
  throw new DerError(`${what} is not a time`);
};

/** Display only: no control, direction or invisible characters get through from a certificate. */
export const cleanText = (s: string, max = 256): string =>
  s
    .slice(0, max)
    // eslint-disable-next-line no-control-regex -- control characters are what this removes
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** A directory string (UTF8, Printable, IA5, T61, BMP) as text. */
export const text = (n: Node): string => {
  const v = val(n).subarray(0, 1024);
  let s: string;
  if (n.tag === T.BMP) {
    s = '';
    for (let i = 0; i + 1 < v.length; i += 2) s += String.fromCharCode((v[i] << 8) | v[i + 1]);
  } else if (n.tag === T.T61) s = String.fromCharCode(...v);
  else s = new TextDecoder('utf-8', { fatal: false }).decode(v);
  return cleanText(s);
};

export const eq = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((x, i) => x === b[i]);

export const hex = (b: Uint8Array): string => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
