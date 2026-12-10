// What was added to a PDF after a signature: whether it is only long-term validation data,
// document timestamps or further signatures (ISO 32000-1 7.5.6, 12.8; ETSI EN 319 142-1 5.4).
//
// A signature covers the file as it was when signed. Signing again, adding revocation data (a
// /DSS dictionary, with /VRI) or a document timestamp (/DocTimeStamp) is done by appending an
// incremental update, so the first signature no longer covers the whole file. That is normal and
// changes nothing on the pages. Anything else appended could change what is shown (a new
// annotation over the text, a replaced page, a changed form value) while the signed part stays
// intact, so the page warns unless this module proves the update is only the harmless kind.
//
// The proof is strict on purpose: anything this reader can't follow keeps the warning. Each
// update must be a classic cross-reference section (no cross-reference or object streams, which
// would hide objects in compressed data), whose table lists exactly the objects written in it,
// at their offsets, and whose trailer chains to the one before. Every object written must be one
// of:
//   - the catalog again, the same but for /DSS, /AcroForm and /Extensions;
//   - a page again, the same but for new entries at the end of /Annots;
//   - the form (/AcroForm) again, the same but for new entries at the end of /Fields and /SigFlags;
//   - an /Annots or /Fields array again, the same but for new entries at its end;
//   - the /DSS or its /VRI again, or a new one, holding only revocation data and keeping, first
//     and unchanged, every entry the one before held;
//   - a new signature field (a widget with /FT /Sig) that can't be seen or printed: a /Rect with
//     no area, or the Hidden flag (ISO 32000-1 12.5.3). NoView is not enough (it still prints
//     with Print, and ToggleNoView shows it), nor is Invisible (it only applies to annotation
//     types a viewer doesn't know, never to a widget). Its appearance must be a form XObject,
//     and its value a signature or document timestamp dictionary with nothing it points to;
//   - a new stream of revocation data (a certificate, CRL or OCSP answer the /DSS lists).
// New entries in /Annots and /Fields must be new signature fields written in the same update.
//
// A "new" object is one the file before never refers to: its number is above every number any
// earlier table lists (not only /Size), and no object any earlier table lists, nor any earlier
// trailer, holds a reference to it, even one nothing resolves (dangling). Otherwise an attacker
// could prepare a document whose page already points at a missing object, have it signed, and
// fill the object in later as "revocation data" or "an appearance" (the shadow hide-and-replace
// attacks of Mainka, Mladenov and Rohlmann, NDSS 2021). Any other object written again is
// refused.
//
// The references are found by reading every object every earlier table lists with the same
// reader as the rest (which treats a comment as white space and reads leading zeros), never by
// matching bytes. If any of them can't be read exactly (a stray R, "+99 0 R", "99 0R", anything
// this reader doesn't know), or is an object stream or cross-reference stream, the update isn't
// proved and the warning stays. A content stream can't refer to an object by number, only to a
// resource by name (ISO 32000-1 7.8.2, 7.8.3), and object streams are refused, so a reference can
// only sit in an object's dictionary or array, which is exactly what is read.
//
// What this proves is only ever used to soften how "something was added after signing" reads
// (FirmaParts.tsx): never to show the whole file as signed. Three security reviews of #329 found
// ways to make a viewer show something else while this proof passed, through the repairs viewers
// make to a broken file (rebuilding the cross-reference table by scanning for "n g obj", even
// inside stream data). So the check is of the version that was signed, which the person can save
// (signedVersion), and `laterAdditions` adds refuse-only safety nets on top of the proof: each can
// only keep the warning, never lift it.
// SPDX-License-Identifier: Apache-2.0

import { Unzlib } from 'fflate';

// ---- a small reader of PDF objects ----------------------------------------------------------------

type Ref = { readonly t: 'ref'; readonly n: number; readonly g: number };
type Val =
  | { readonly t: 'null' }
  | { readonly t: 'bool'; readonly v: boolean }
  | { readonly t: 'num'; readonly v: number }
  | { readonly t: 'name'; readonly v: string }
  | { readonly t: 'str'; readonly v: string }
  | { readonly t: 'arr'; readonly v: readonly Val[] }
  | { readonly t: 'dict'; readonly v: ReadonlyMap<string, Val> }
  | Ref;

class Refused extends Error {}
const no = (why: string): never => {
  throw new Refused(why);
};

const isWs = (c: number) => c === 0x20 || c === 0x0a || c === 0x0d || c === 0x09 || c === 0x0c || c === 0x00;
const isDelim = (c: number) =>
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
const isDigit = (c: number) => c >= 0x30 && c <= 0x39;
const MAX_DEPTH = 32;
const MAX_TOKEN = 256;
/** The most entries all the cross-reference tables may hold together. */
const MAX_ENTRIES = 200_000;

class Reader {
  constructor(
    readonly b: Uint8Array,
    public p: number,
    readonly end: number = b.length,
  ) {}

  /** Skips whitespace and comments. */
  ws(): void {
    while (this.p < this.end) {
      const c = this.b[this.p];
      if (isWs(c)) this.p++;
      else if (c === 0x25) while (this.p < this.end && this.b[this.p] !== 0x0a && this.b[this.p] !== 0x0d) this.p++;
      else break;
    }
  }

  /** A run of regular characters (a keyword or a number), without moving. */
  peekWord(): string {
    let q = this.p;
    while (q < this.end && !isWs(this.b[q]) && !isDelim(this.b[q])) {
      // A name is at most 127 bytes (ISO 32000-1 C.2) and a number far shorter: longer is refused,
      // which also keeps every pattern below fast.
      if (++q - this.p > MAX_TOKEN) no('a token too long');
    }
    return String.fromCharCode(...this.b.subarray(this.p, q));
  }

  word(): string {
    const w = this.peekWord();
    this.p += w.length;
    return w;
  }

  /** The next keyword, which must be `w`. */
  keyword(w: string): void {
    this.ws();
    if (this.word() !== w) no(`expected ${w}`);
  }

  /** A non-negative integer. */
  uint(): number {
    this.ws();
    const w = this.word();
    if (!/^\d{1,10}$/.test(w)) no('expected a number');
    return Number(w);
  }

  value(depth = 0): Val {
    if (depth > MAX_DEPTH) no('nested too deeply');
    this.ws();
    if (this.p >= this.end) no('ended early');
    const c = this.b[this.p];
    if (c === 0x3c && this.b[this.p + 1] === 0x3c) {
      this.p += 2;
      const m = new Map<string, Val>();
      for (;;) {
        this.ws();
        if (this.b[this.p] === 0x3e && this.b[this.p + 1] === 0x3e) {
          this.p += 2;
          return { t: 'dict', v: m };
        }
        const k = this.value(depth + 1);
        if (k.t !== 'name') no('a dictionary key is not a name');
        const name = (k as { v: string }).v;
        if (m.has(name)) no(`/${name} twice in one dictionary`);
        const v = this.value(depth + 1);
        // A key whose value is null is the same as no key (7.3.7).
        if (v.t !== 'null') m.set(name, v);
      }
    }
    if (c === 0x5b) {
      this.p++;
      const a: Val[] = [];
      for (;;) {
        this.ws();
        if (this.b[this.p] === 0x5d) {
          this.p++;
          return { t: 'arr', v: a };
        }
        if (this.p >= this.end) no('an array ended early');
        a.push(this.value(depth + 1));
      }
    }
    if (c === 0x2f) {
      this.p++;
      const raw = this.word();
      const v = raw.replace(/#([0-9a-fA-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)));
      return { t: 'name', v };
    }
    if (c === 0x28) return this.literal();
    if (c === 0x3c) return this.hexString();
    const w = this.word();
    if (w === 'true' || w === 'false') return { t: 'bool', v: w === 'true' };
    if (w === 'null') return { t: 'null' };
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) {
      // N G R: a reference.
      if (/^\d+$/.test(w)) {
        const save = this.p;
        this.ws();
        const g = this.peekWord();
        if (/^\d+$/.test(g)) {
          this.p += g.length;
          this.ws();
          if (this.peekWord() === 'R') {
            this.p++;
            return { t: 'ref', n: Number(w), g: Number(g) };
          }
        }
        this.p = save;
      }
      return { t: 'num', v: Number(w) };
    }
    return no(`unexpected ${JSON.stringify(w.slice(0, 20)) || 'character'}`);
  }

  private literal(): Val {
    this.p++;
    let depth = 1;
    let out = '';
    while (this.p < this.end) {
      const c = this.b[this.p++];
      if (c === 0x5c) {
        const e = this.b[this.p++];
        const map: Record<number, string> = {
          0x6e: '\n',
          0x72: '\r',
          0x74: '\t',
          0x62: '\b',
          0x66: '\f',
          0x28: '(',
          0x29: ')',
          0x5c: '\\',
        };
        if (map[e] !== undefined) out += map[e];
        else if (e >= 0x30 && e <= 0x37) {
          let o = e - 0x30;
          for (let k = 0; k < 2 && this.b[this.p] >= 0x30 && this.b[this.p] <= 0x37; k++)
            o = o * 8 + (this.b[this.p++] - 0x30);
          out += String.fromCharCode(o & 0xff);
        } else if (e === 0x0d) {
          if (this.b[this.p] === 0x0a) this.p++;
        } else if (e !== 0x0a) out += String.fromCharCode(e);
        continue;
      }
      if (c === 0x28) depth++;
      if (c === 0x29 && --depth === 0) return { t: 'str', v: out };
      out += String.fromCharCode(c);
    }
    return no('a string ended early');
  }

  private hexString(): Val {
    this.p++;
    let out = '';
    let hi = -1;
    while (this.p < this.end) {
      const c = this.b[this.p++];
      if (c === 0x3e) {
        if (hi >= 0) out += String.fromCharCode(hi << 4);
        return { t: 'str', v: out };
      }
      if (isWs(c)) continue;
      const v = parseInt(String.fromCharCode(c), 16);
      if (Number.isNaN(v)) no('a hex string has a character that is not hex');
      if (hi < 0) hi = v;
      else {
        out += String.fromCharCode((hi << 4) | v);
        hi = -1;
      }
    }
    return no('a hex string ended early');
  }
}

type Obj = {
  readonly n: number;
  readonly g: number;
  readonly at: number;
  readonly value: Val;
  readonly stream: boolean;
  /** A stream's bytes, as written (still encoded): where they start and how many. */
  readonly data?: readonly [number, number];
};

/**
 * `n g obj <value> [stream … endstream] endobj` at `at`. A stream's /Length is written out, or,
 * when `lengthOf` is given, a reference it resolves to a number.
 */
const readObject = (
  b: Uint8Array,
  at: number,
  end: number,
  lengthOf?: (r: Ref) => number | undefined,
): { obj: Obj; next: number } => {
  const r = new Reader(b, at, end);
  const n = r.uint();
  const g = r.uint();
  r.keyword('obj');
  const value = r.value();
  r.ws();
  let stream = false;
  let data: readonly [number, number] | undefined;
  if (r.peekWord() === 'stream') {
    if (value.t !== 'dict') no('a stream without a dictionary');
    const lv = (value as { v: ReadonlyMap<string, Val> }).v.get('Length');
    const len = lv?.t === 'num' ? lv.v : lv?.t === 'ref' && lengthOf ? lengthOf(lv) : undefined;
    if (len === undefined || !Number.isInteger(len) || len < 0) no('a stream whose length is not known');
    r.p += 6;
    if (b[r.p] === 0x0d && b[r.p + 1] === 0x0a) r.p += 2;
    else if (b[r.p] === 0x0a) r.p += 1;
    else no('stream not followed by an end of line');
    data = [r.p, len as number];
    r.p += len as number;
    if (r.p > end) no('a stream runs past the end');
    r.keyword('endstream');
    stream = true;
  }
  r.keyword('endobj');
  return { obj: { n, g, at, value, stream, ...(data ? { data } : {}) }, next: r.p };
};

/** What the versions so far refer to, and the lowest number no table lists or /Size allows. */
type Known = { readonly mentioned: Set<number>; floor: number };

// ---- cross-reference sections --------------------------------------------------------------------

type Section = {
  /** Where `xref` starts. */
  readonly at: number;
  /** In-use entries: object number -> [offset, generation]. */
  readonly used: ReadonlyMap<number, readonly [number, number]>;
  /** Free entries' object numbers. */
  readonly free: ReadonlySet<number>;
  readonly trailer: ReadonlyMap<string, Val>;
  /** Where the `trailer` keyword is. */
  readonly trailerAt: number;
  /** Where the trailer dictionary ends. */
  readonly end: number;
};

/** A classic `xref` table and its trailer at `at`; anything else (a cross-reference stream) is refused. */
const readSection = (b: Uint8Array, at: number, end: number, budget: { left: number }): Section => {
  const r = new Reader(b, at, end);
  if (r.word() !== 'xref') no('not a classic cross-reference table');
  const used = new Map<number, readonly [number, number]>();
  const free = new Set<number>();
  for (;;) {
    r.ws();
    if (r.peekWord() === 'trailer') break;
    const first = r.uint();
    const count = r.uint();
    if (count > 100_000) no('too many entries');
    for (let i = 0; i < count; i++) {
      const off = r.uint();
      const gen = r.uint();
      r.ws();
      const kind = r.word();
      if (--budget.left < 0) no('too many table entries');
      const num = first + i;
      if (used.has(num) || free.has(num)) no('an object listed twice');
      if (kind === 'n') used.set(num, [off, gen]);
      else if (kind === 'f') free.add(num);
      else no('an entry that is neither n nor f');
    }
  }
  r.ws();
  const trailerAt = r.p;
  r.keyword('trailer');
  const t = r.value();
  if (t.t !== 'dict') no('a trailer that is not a dictionary');
  return { at, used, free, trailer: (t as { v: ReadonlyMap<string, Val> }).v, trailerAt, end: r.p };
};

/** The offset `startxref` gives at the end of `b[0..end)`, which must end with %%EOF. */
const lastStartxref = (b: Uint8Array, end: number): number => {
  const tail = String.fromCharCode(...b.subarray(Math.max(0, end - 64), end));
  const m = /startxref\s+(\d{1,12})\s+%%EOF[\r\n]*$/.exec(tail);
  if (!m) return no('the signed part does not end with startxref and %%EOF');
  return Number(m[1]);
};

/** Sections already read, by where they start, and how many more table entries may be read. */
type Tables = { readonly byAt: Map<number, Section>; readonly budget: { left: number } };
const newTables = (): Tables => ({ byAt: new Map(), budget: { left: MAX_ENTRIES } });

/** The file as it was: object lookups through its chain of classic sections. */
class Revision {
  readonly sections: Section[] = [];
  readonly trailer: ReadonlyMap<string, Val>;
  constructor(
    readonly b: Uint8Array,
    readonly end: number,
    readonly xrefAt: number,
    tables: Tables = newTables(),
  ) {
    let at: number | undefined = xrefAt;
    const seen = new Set<number>();
    while (at !== undefined) {
      if (seen.has(at) || seen.size > 64 || at >= end) no('a broken chain of sections');
      seen.add(at);
      let s = tables.byAt.get(at);
      if (!s) {
        s = readSection(b, at, end, tables.budget);
        tables.byAt.set(at, s);
      }
      if (s.end > end) no('a section runs past the end');
      if (s.trailer.has('XRefStm') || s.trailer.has('Encrypt')) no('a hybrid or encrypted file');
      this.sections.push(s);
      const prev = s.trailer.get('Prev');
      at = prev === undefined ? undefined : prev.t === 'num' ? prev.v : no('a /Prev that is not a number');
    }
    this.trailer = this.sections[0].trailer;
  }

  /** One more than the highest object number any of its tables lists, used or free. */
  get listedFloor(): number {
    let m = 0;
    for (const s of this.sections) for (const n of [...s.used.keys(), ...s.free]) m = Math.max(m, n + 1);
    return m;
  }

  get size(): number {
    const s = this.trailer.get('Size');
    return s?.t === 'num' ? s.v : no('no /Size');
  }

  /** Object `n` as this revision has it, or undefined when it is free or not there. */
  get(n: number): Obj | undefined {
    for (const s of this.sections) {
      if (s.free.has(n)) return undefined;
      const e = s.used.get(n);
      if (!e) continue;
      return this.at(n, e);
    }
    return undefined;
  }

  /** The object a table entry points at, which must be that object. */
  private at(n: number, e: readonly [number, number]): Obj {
    const { obj } = readObject(this.b, e[0], this.end, (r) => this.lengthOf(r));
    if (obj.n !== n || obj.g !== e[1]) no('a table entry that points at another object');
    return obj;
  }

  /** An indirect /Length: an object holding just a number. */
  private lengthOf(r: Ref): number | undefined {
    for (const s of this.sections) {
      if (s.free.has(r.n)) return undefined;
      const e = s.used.get(r.n);
      if (!e) continue;
      const { obj } = readObject(this.b, e[0], this.end);
      if (obj.n !== r.n || obj.g !== e[1] || obj.g !== r.g || obj.stream || obj.value.t !== 'num') return undefined;
      return obj.value.v;
    }
    return undefined;
  }

  /**
   * Every object number this revision refers to: the references in every object every one of its
   * tables lists (old versions too) and in every trailer, each object read in full. Refused when
   * any listed object can't be read exactly, or is an object or cross-reference stream.
   */
  references(into: Set<number>): void {
    // Every entry is read, even where offsets repeat: two numbers at one offset is refused (a
    // viewer that finds the wrong object there rebuilds the table by scanning the file).
    const byOffset = new Map<number, number>();
    for (const s of this.sections) {
      for (const x of refsIn({ t: 'dict', v: s.trailer })) into.add(x.n);
      for (const [n, e] of s.used) {
        if (n === 0) no('object 0 is listed as in use');
        const other = byOffset.get(e[0]);
        if (other !== undefined && other !== n) no(`objects ${other} and ${n} are listed at one offset`);
        byOffset.set(e[0], n);
        const o = this.at(n, e);
        const type = o.value.t === 'dict' ? o.value.v.get('Type') : undefined;
        if (type?.t === 'name' && (type.v === 'ObjStm' || type.v === 'XRef'))
          no(`object ${n} is an object or cross-reference stream`);
        for (const x of refsIn(o.value)) into.add(x.n);
      }
    }
  }

  resolve(v: Val | undefined): Val | undefined {
    return v?.t === 'ref' ? this.get(v.n)?.value : v;
  }

  /** The numbers in use, each as its newest table has it. */
  inUse(): Set<number> {
    const seen = new Set<number>();
    const out = new Set<number>();
    for (const s of this.sections) {
      for (const n of s.free) seen.add(n);
      for (const n of s.used.keys()) {
        if (!seen.has(n)) out.add(n);
        seen.add(n);
      }
    }
    return out;
  }

  /** Each object in use, as this revision has it. */
  *current(): Generator<Obj> {
    for (const n of this.inUse()) {
      const o = this.get(n);
      if (o) yield o;
    }
  }
}

// ---- comparing ----------------------------------------------------------------------------------

const same = (a: Val | undefined, b: Val | undefined): boolean => {
  if (!a || !b) return a === b;
  if (a.t !== b.t) return false;
  switch (a.t) {
    case 'null':
      return true;
    case 'ref':
      return a.n === (b as Ref).n && a.g === (b as Ref).g;
    case 'arr': {
      const bv = (b as { v: readonly Val[] }).v;
      return a.v.length === bv.length && a.v.every((x, i) => same(x, bv[i]));
    }
    case 'dict': {
      const bv = (b as { v: ReadonlyMap<string, Val> }).v;
      return a.v.size === bv.size && [...a.v].every(([k, x]) => same(x, bv.get(k)));
    }
    default:
      return a.v === (b as { v: unknown }).v;
  }
};

const dictOf = (v: Val | undefined, what: string): ReadonlyMap<string, Val> =>
  v?.t === 'dict' ? v.v : no(`${what} is not a dictionary`);
const name = (v: Val | undefined) => (v?.t === 'name' ? v.v : undefined);
const refsIn = (v: Val): Ref[] =>
  v.t === 'ref' ? [v] : v.t === 'arr' ? v.v.flatMap(refsIn) : v.t === 'dict' ? [...v.v.values()].flatMap(refsIn) : [];

/** Every key but `except` the same in both, and no key in `now` that isn't in `before` or `may`. */
const sameBut = (
  before: ReadonlyMap<string, Val>,
  now: ReadonlyMap<string, Val>,
  except: readonly string[],
  what: string,
) => {
  for (const [k, v] of before) if (!except.includes(k) && !same(v, now.get(k))) no(`${what} /${k} changed`);
  for (const k of now.keys()) if (!before.has(k) && !except.includes(k)) no(`${what} gained /${k}`);
};

/** `now` is `before` with refs added at the end; the added refs. */
const appended = (before: Val | undefined, now: Val, what: string): Ref[] => {
  if (now.t !== 'arr') return no(`${what} is not an array`);
  const old = before === undefined ? [] : before.t === 'arr' ? before.v : no(`${what} was not an array`);
  if (now.v.length < old.length || !old.every((x, i) => same(x, now.v[i]))) no(`${what} lost or changed entries`);
  return now.v.slice(old.length).map((x) => (x.t === 'ref' ? x : no(`${what} gained something not a reference`)));
};

// ---- one update ------------------------------------------------------------------------------------

type Role = 'widget' | 'sig' | 'appearance' | 'appearance-part' | 'dss' | 'vri' | 'vri-entry' | 'data' | 'acroform';

const SIG_KEYS = new Set([
  'Type',
  'Filter',
  'SubFilter',
  'ByteRange',
  'Contents',
  'M',
  'Name',
  'Reason',
  'Location',
  'ContactInfo',
  'Prop_Build',
  'Prop_AuthTime',
  'Prop_AuthType',
  'Cert',
  'V',
]);
const WIDGET_KEYS = new Set(['Type', 'Subtype', 'FT', 'T', 'TU', 'TM', 'V', 'Rect', 'F', 'P', 'AP', 'Ff']);
const DATA_KEYS = new Set(['Length', 'Filter', 'DecodeParms']);
/** What an unseen appearance may pull in (allow lists), and keys that make something more than that. */
const PART_TYPES = new Set(['Font', 'FontDescriptor', 'Encoding', 'ExtGState', 'XObject', 'Pattern', 'Group', 'Mask']);
const PART_SUBTYPES = new Set([
  'Form',
  'Image',
  'Type1',
  'Type1C',
  'MMType1',
  'TrueType',
  'Type0',
  'Type3',
  'CIDFontType0',
  'CIDFontType2',
  'CIDFontType0C',
  'OpenType',
]);
const PART_DENY = ['Rect', 'FT', 'Parent', 'Kids', 'P', 'AP', 'Annots', 'V', 'Contents', 'QuadPoints'];

/** Checks one update (one classic section and the objects before it) against the revision before it. */
/** What an update can be proved to add. */
export type Added = 'signature' | 'timestamp' | 'validation';

const checkUpdate = (
  prev: Revision,
  known: Known,
  objs: ReadonlyMap<number, Obj>,
  section: Section,
  added: Set<Added>,
): void => {
  const prevSize = prev.size;
  const t = section.trailer;
  for (const k of t.keys()) if (!['Size', 'Root', 'Prev', 'Info', 'ID'].includes(k)) no(`the trailer has /${k}`);
  const prevAt = t.get('Prev');
  if (prevAt?.t !== 'num' || prevAt.v !== prev.xrefAt) no('/Prev is not the section before');
  if (!same(t.get('Root'), prev.trailer.get('Root'))) no('/Root changed');
  if (!same(t.get('Info'), prev.trailer.get('Info'))) no('/Info changed');
  const size = t.get('Size');
  if (size?.t !== 'num' || size.v < prevSize) no('/Size went down');

  // The table lists exactly the objects written, at their offsets; only object 0 may be free.
  if ([...section.free].some((n) => n !== 0)) no('an object freed');
  if (section.used.size !== objs.size) no('the table and the objects written differ');
  for (const [n, o] of objs) {
    const e = section.used.get(n);
    if (!e || e[0] !== o.at || e[1] !== o.g) no(`object ${n} is not where the table says`);
    if (n >= (size as { v: number }).v) no(`object ${n} is past /Size`);
  }

  // New: above every number an earlier table lists or /Size allows, and never mentioned before.
  const floor = Math.max(prevSize, known.floor);
  const isNew = (n: number) => n >= floor && !known.mentioned.has(n);
  const root = t.get('Root');
  if (root?.t !== 'ref') return no('/Root is not a reference');
  const oldCatalog = dictOf(prev.get(root.n)?.value, 'the catalog');
  const oldAcroRef = oldCatalog.get('AcroForm');
  const oldAcro = prev.resolve(oldAcroRef);
  const oldFieldsRef = oldAcro?.t === 'dict' ? oldAcro.v.get('Fields') : undefined;
  const oldDssRef = oldCatalog.get('DSS');
  const oldDss = prev.resolve(oldDssRef);
  const oldVriRef = oldDss?.t === 'dict' ? oldDss.v.get('VRI') : undefined;
  const sameRef = (a: Val | undefined, n: number) => a?.t === 'ref' && a.n === n;

  const done = new Set<string>();
  const handled = new Set<number>();
  /** The new value of `ref` in this update, or undefined when it isn't written here. */
  const here = (r: Ref): Obj | undefined => {
    const o = objs.get(r.n);
    if (o && o.g !== r.g) no('a reference to another generation');
    return o;
  };

  const visit = (r: Ref, role: Role): void => {
    const key = `${r.n}:${role}`;
    if (done.has(key)) return;
    done.add(key);
    const o = here(r);
    if (!o) {
      // Not written here: an object of the file before, unchanged. Only some roles may point back.
      if (role === 'widget' || role === 'sig') no(`a new ${role} that is not in the update`);
      if (role === 'dss' && !sameRef(oldDssRef, r.n)) no('/DSS points at an old object');
      if (role === 'vri' && !sameRef(oldVriRef, r.n)) no('/VRI points at an old object');
      if (role === 'acroform' && !sameRef(oldAcroRef, r.n)) no('/AcroForm points at an old object');
      return;
    }
    handled.add(r.n);
    if (!isNew(r.n)) {
      // Written again: only the /DSS, its /VRI and the form may be, and only as themselves.
      const ok =
        (role === 'dss' && sameRef(oldDssRef, r.n)) ||
        (role === 'vri' && sameRef(oldVriRef, r.n)) ||
        (role === 'acroform' && sameRef(oldAcroRef, r.n));
      if (!ok) no(`object ${r.n}, from before, written again as ${role}`);
    }
    check(o, role, r);
  };

  const fieldsOf = (before: Val | undefined, now: Val | undefined) => {
    if (now === undefined) {
      if (before !== undefined) no('/Fields removed');
      return;
    }
    if (now.t === 'ref') {
      if (!same(before, now)) {
        // A new array of fields, written here.
        const o = here(now);
        if (!o || !isNew(now.n)) no('/Fields points at an old object');
        handled.add(now.n);
        for (const w of appended(undefined, (o as Obj).value, '/Fields')) visit(w, 'widget');
      }
      return;
    }
    if (before?.t === 'ref') no('/Fields changed from a reference');
    for (const w of appended(before, now, '/Fields')) visit(w, 'widget');
  };

  const acroForm = (before: ReadonlyMap<string, Val> | undefined, now: ReadonlyMap<string, Val>) => {
    sameBut(before ?? new Map(), now, ['Fields', 'SigFlags'], '/AcroForm');
    const flags = now.get('SigFlags');
    if (flags !== undefined && (flags.t !== 'num' || !Number.isInteger(flags.v))) no('/SigFlags is not a number');
    fieldsOf(before?.get('Fields'), now.get('Fields'));
  };

  const check = (o: Obj, role: Role, r: Ref): void => {
    const v = o.value;
    if (o.stream && role !== 'data' && role !== 'appearance' && role !== 'appearance-part') no(`a stream as ${role}`);
    switch (role) {
      case 'acroform': {
        const before = sameRef(oldAcroRef, r.n) && oldAcro?.t === 'dict' ? oldAcro.v : undefined;
        acroForm(before, dictOf(v, '/AcroForm'));
        return;
      }
      case 'widget': {
        const d = dictOf(v, 'a new field');
        for (const k of d.keys()) if (!WIDGET_KEYS.has(k)) no(`a new field has /${k}`);
        if (name(d.get('FT')) !== 'Sig') no('a new field that is not a signature field');
        if (name(d.get('Subtype')) !== 'Widget') no('a new field that is not a widget');
        if (d.has('Type') && name(d.get('Type')) !== 'Annot') no('a new field whose /Type is not /Annot');
        const rect = d.get('Rect');
        const nums =
          rect?.t === 'arr' && rect.v.length === 4 && rect.v.every((x) => x.t === 'num')
            ? rect.v.map((x) => (x as { v: number }).v)
            : no('a new field without a /Rect');
        const flags = d.get('F');
        const f = flags === undefined ? 0 : flags.t === 'num' ? flags.v : no('/F is not a number');
        if (!Number.isInteger(f) || f < 0) no('/F is not a set of flags');
        // Neither shown nor printed: no area, or Hidden (bit 2). NoView (bit 6) still prints with
        // Print and shows with ToggleNoView; Invisible (bit 1) never applies to a widget.
        const unseen = nums[0] === nums[2] || nums[1] === nums[3] || (f & 2) !== 0;
        if (!unseen) no('a new signature field that can be seen or printed');
        for (const k of ['T', 'TU', 'TM']) if (d.has(k) && d.get(k)?.t !== 'str') no(`/${k} is not a string`);
        if (d.has('Ff') && d.get('Ff')?.t !== 'num') no('/Ff is not a number');
        const p = d.get('P');
        if (p !== undefined && p.t !== 'ref') no('/P is not a reference');
        const value = d.get('V');
        if (value !== undefined) visit(value.t === 'ref' ? value : no('/V is not a reference'), 'sig');
        const ap = d.get('AP');
        if (ap !== undefined) {
          // /N, /R, /D: each an appearance stream, or a dictionary of them by state (12.5.5).
          for (const [k, x] of dictOf(ap, '/AP')) {
            if (k !== 'N' && k !== 'R' && k !== 'D') no(`/AP has /${k}`);
            const streams = x.t === 'ref' ? [x] : [...dictOf(x, `/AP /${k}`).values()];
            for (const s of streams) visit(s.t === 'ref' ? s : no('an appearance that is not a stream'), 'appearance');
          }
        }
        return;
      }
      case 'sig': {
        const d = dictOf(v, 'a signature');
        const type = name(d.get('Type'));
        if (type !== 'Sig' && type !== 'DocTimeStamp') no('a signature value that is not /Sig or /DocTimeStamp');
        added.add(type === 'Sig' ? 'signature' : 'timestamp');
        // A certified document (/Perms, DocMDP) may forbid further signatures; time stamps and
        // revocation data are always allowed (ETSI EN 319 142-1 5.4). Not read: refused.
        if (type === 'Sig' && oldCatalog.has('Perms')) no('a signature added to a certified document');
        for (const [k, x] of d) {
          if (!SIG_KEYS.has(k)) no(`a signature has /${k}`);
          if (refsIn(x).length) no(`a signature's /${k} points at another object`);
        }
        return;
      }
      case 'appearance': {
        // The appearance of a field nobody can see: what it draws can't be seen either. It must be
        // a form XObject; anything it points at that is written here must be new, and is checked
        // as part of it.
        if (!isNew(r.n)) no('an appearance written over an old object');
        const d = dictOf(v, 'an appearance');
        if (!o.stream || name(d.get('Subtype')) !== 'Form' || (d.has('Type') && name(d.get('Type')) !== 'XObject'))
          no('an appearance that is not a form XObject');
        for (const x of refsIn(v)) if (here(x)) visit(x, 'appearance-part');
        return;
      }
      case 'appearance-part': {
        // Only what an appearance draws with: a font and its descriptor, encoding and font file,
        // graphics state, a form or image XObject, a pattern, shading or colour space, a
        // resources dictionary, plain data. Never anything that could be an annotation, page or
        // field (anything with /Rect, /FT, /Parent, /Kids, /P, /AP or an annotation /Subtype).
        if (!isNew(r.n)) no('part of an appearance written over an old object');
        if (v.t === 'dict') {
          const d = v.v;
          for (const k of PART_DENY) if (d.has(k)) no(`part of an appearance has /${k}`);
          const type = d.get('Type');
          if (type !== undefined && !PART_TYPES.has(name(type) ?? ''))
            no('part of an appearance has a /Type not allowed');
          const sub = d.get('Subtype');
          if (sub !== undefined && !PART_SUBTYPES.has(name(sub) ?? ''))
            no('part of an appearance has a /Subtype not allowed');
        } else if (v.t !== 'arr' && v.t !== 'num' && v.t !== 'name' && v.t !== 'str')
          no('part of an appearance is not a dictionary, stream, array, number, name or string');
        for (const x of refsIn(v)) if (here(x)) visit(x, 'appearance-part');
        return;
      }
      case 'dss': {
        const d = dictOf(v, '/DSS');
        added.add('validation');
        // Revocation data is only added: whatever the /DSS before held stays, entries first.
        if (oldDss?.t === 'dict') {
          for (const k of ['Certs', 'CRLs', 'OCSPs']) {
            const was = oldDss.v.get(k);
            if (was === undefined) continue;
            const now = d.get(k);
            if (now === undefined) no(`/DSS /${k} removed`);
            appended(was, now as Val, `/DSS /${k}`);
          }
          const oldVri = prev.resolve(oldDss.v.get('VRI'));
          if (oldVri?.t === 'dict') {
            const nv = d.get('VRI');
            const now = nv?.t === 'ref' ? (here(nv)?.value ?? prev.get(nv.n)?.value) : nv;
            if (now?.t !== 'dict') no('/DSS /VRI removed');
            for (const [k, x] of oldVri.v)
              if (!same(x, (now as { v: ReadonlyMap<string, Val> }).v.get(k))) no(`/VRI lost or changed /${k}`);
          }
        }
        for (const [k, x] of d) {
          if (k === 'Type') {
            if (name(x) !== 'DSS') no('/DSS has another /Type');
          } else if (k === 'Certs' || k === 'CRLs' || k === 'OCSPs') {
            if (x.t !== 'arr') no(`/DSS /${k} is not an array`);
            for (const e of (x as { v: readonly Val[] }).v)
              visit(e.t === 'ref' ? e : no(`/DSS /${k} holds a value`), 'data');
          } else if (k === 'VRI') {
            if (x.t === 'ref') visit(x, 'vri');
            else vri(dictOf(x, '/VRI'));
          } else no(`/DSS has /${k}`);
        }
        return;
      }
      case 'vri':
        vri(dictOf(v, '/VRI'));
        return;
      case 'vri-entry':
        vriEntry(dictOf(v, 'a /VRI entry'));
        return;
      case 'data': {
        // A certificate, CRL or OCSP answer: plain bytes, never a content stream or form (no
        // /Type or /Subtype is allowed), and new, so nothing from before draws it.
        if (!o.stream) no('revocation data that is not a stream');
        if (!isNew(r.n)) no('revocation data written over an old object');
        for (const [k, x] of dictOf(v, 'revocation data')) {
          if (!DATA_KEYS.has(k)) no(`revocation data has /${k}`);
          if (refsIn(x).length) no('revocation data points at another object');
        }
        return;
      }
    }
  };

  const vri = (d: ReadonlyMap<string, Val>) => {
    for (const [k, x] of d) {
      if (k === 'Type') {
        if (name(x) !== 'VRI') no('/VRI has another /Type');
      } else if (!/^[0-9A-Fa-f]{40,128}$/.test(k)) no('/VRI has a key that is not a hash');
      else if (x.t === 'ref') visit(x, 'vri-entry');
      else vriEntry(dictOf(x, 'a /VRI entry'));
    }
  };

  const vriEntry = (d: ReadonlyMap<string, Val>) => {
    for (const [k, x] of d) {
      if (k === 'Type') {
        if (name(x) !== 'VRI') no('a /VRI entry has another /Type');
      } else if (k === 'Cert' || k === 'CRL' || k === 'OCSP') {
        if (x.t !== 'arr') no(`a /VRI entry's /${k} is not an array`);
        for (const e of (x as { v: readonly Val[] }).v)
          visit(e.t === 'ref' ? e : no(`a /VRI entry's /${k} holds a value`), 'data');
      } else if (k === 'TS') {
        visit(x.t === 'ref' ? x : no('/TS is not a reference'), 'data');
      } else if (k === 'TU') {
        if (x.t !== 'str') no('/TU is not a date');
      } else no(`a /VRI entry has /${k}`);
    }
  };

  // The catalog, if written again.
  const newCatalogObj = objs.get(root.n);
  if (newCatalogObj) {
    handled.add(root.n);
    if (newCatalogObj.g !== root.g) no('the catalog changed generation');
    const now = dictOf(newCatalogObj.value, 'the catalog');
    sameBut(oldCatalog, now, ['DSS', 'AcroForm', 'Extensions'], 'the catalog');
    const dss = now.get('DSS');
    if (dss !== undefined) visit(dss.t === 'ref' ? dss : no('/DSS is not a reference'), 'dss');
    const acro = now.get('AcroForm');
    if (acro === undefined) {
      if (oldAcroRef !== undefined) no('/AcroForm removed');
    } else if (acro.t === 'ref') {
      // A form that was there stays the same object: a new one could drop its fields or settings.
      if (oldAcroRef !== undefined && !same(oldAcroRef, acro)) no('/AcroForm replaced');
      visit(acro, 'acroform');
    } else {
      if (oldAcroRef?.t === 'ref') no('/AcroForm changed from a reference');
      acroForm(oldAcroRef === undefined ? undefined : dictOf(oldAcroRef, '/AcroForm'), dictOf(acro, '/AcroForm'));
    }
    const ext = now.get('Extensions');
    if (ext !== undefined && !same(ext, oldCatalog.get('Extensions'))) {
      dictOf(ext, '/Extensions');
      if (refsIn(ext).length) no('/Extensions points at another object');
    }
  } else {
    // The catalog as it was: its /DSS, /VRI and form, if written again, are checked as themselves.
    if (oldDssRef?.t === 'ref' && objs.has(oldDssRef.n)) visit(oldDssRef, 'dss');
    if (oldAcroRef?.t === 'ref' && objs.has(oldAcroRef.n)) visit(oldAcroRef, 'acroform');
  }
  if (oldVriRef?.t === 'ref' && objs.has(oldVriRef.n)) visit(oldVriRef, 'vri');

  // Pages and arrays written again.
  for (const [n, o] of objs) {
    if (handled.has(n) || isNew(n)) continue;
    const before = prev.get(n);
    if (!before) return no(`object ${n} was listed or referred to before it was written`);
    if (before.stream || o.stream) no(`object ${n}, from before, written again (a stream)`);
    const b = before.value;
    if (b.t === 'dict' && name(b.v.get('Type')) === 'Page') {
      handled.add(n);
      const now = dictOf(o.value, 'a page');
      sameBut(b.v, now, ['Annots'], 'a page');
      const was = b.v.get('Annots');
      const annots = now.get('Annots');
      if (annots === undefined) {
        if (was !== undefined) no('/Annots removed');
      } else if (annots.t === 'ref') {
        if (!same(was, annots)) no('/Annots changed to another array');
      } else {
        if (was?.t === 'ref') no('/Annots changed from a reference');
        for (const w of appended(was, annots, '/Annots')) visit(w, 'widget');
      }
    } else if (b.t === 'arr') {
      // An /Annots or /Fields array written again: the form's /Fields, or a page's /Annots, said by
      // each new field's /P, a page whose /Annots is this very array.
      handled.add(n);
      const added = appended(b, o.value, `array ${n}`);
      const isFields = sameRef(oldFieldsRef, n);
      for (const w of added) {
        if (!isFields) {
          const wo = here(w);
          const p = wo?.value.t === 'dict' ? wo.value.v.get('P') : undefined;
          const page = p?.t === 'ref' ? (here(p)?.value ?? prev.get(p.n)?.value) : undefined;
          if (page?.t !== 'dict' || name(page.v.get('Type')) !== 'Page' || !sameRef(page.v.get('Annots'), n))
            no(`array ${n} is not a page's /Annots`);
        }
        visit(w, 'widget');
      }
    } else no(`object ${n}, from before, written again`);
  }
  for (const n of objs.keys()) if (!handled.has(n)) no(`object ${n} is not part of a signature or revocation data`);
};

/** The objects, table and trailer of one update starting at `p`, up to and including its %%EOF. */
const readUpdate = (
  b: Uint8Array,
  p: number,
  budget: { left: number },
): { objs: Map<number, Obj>; section: Section; next: number } => {
  const objs = new Map<number, Obj>();
  const r = new Reader(b, p);
  for (;;) {
    r.ws();
    if (r.p >= b.length) no('an update without a table');
    const w = r.peekWord();
    if (w === 'xref') break;
    if (!isDigit(b[r.p])) no('something that is not an object in an update');
    const { obj, next } = readObject(b, r.p, b.length);
    if (objs.has(obj.n)) no(`object ${obj.n} twice in one update`);
    objs.set(obj.n, obj);
    r.p = next;
    if (objs.size > 10_000) no('too many objects');
  }
  const section = readSection(b, r.p, b.length, budget);
  const r2 = new Reader(b, section.end);
  r2.keyword('startxref');
  if (r2.uint() !== section.at) no('startxref does not point at the table');
  // %%EOF is a comment to the reader: look for it by hand.
  while (r2.p < b.length && isWs(b[r2.p])) r2.p++;
  if (String.fromCharCode(...b.subarray(r2.p, r2.p + 5)) !== '%%EOF') no('no %%EOF');
  r2.p += 5;
  return { objs, section, next: r2.p };
};

type Analysis = {
  readonly why?: string;
  readonly added: Set<Added>;
  /** The version that was signed, and the file as it ends: set when the proof went through. */
  readonly signed?: Revision;
  readonly final?: Revision;
};

const analyse = (pdf: Uint8Array, signedEnd: number): Analysis => {
  const added = new Set<Added>();
  try {
    if (signedEnd >= pdf.length) return { why: 'nothing was added', added };
    const tables = newTables();
    const signed = new Revision(pdf, signedEnd, lastStartxref(pdf, signedEnd), tables);
    let prev = signed;
    const known: Known = { mentioned: new Set(), floor: prev.listedFloor };
    prev.references(known.mentioned);
    let p = signedEnd;
    let updates = 0;
    for (;;) {
      while (p < pdf.length && isWs(pdf[p])) p++;
      if (p >= pdf.length)
        return updates > 0 ? { added, signed, final: prev } : { why: 'only blank space was added', added };
      if (++updates > 32) return { why: 'too many updates', added };
      const u = readUpdate(pdf, p, tables.budget);
      checkUpdate(prev, known, u.objs, u.section, added);
      // What this update refers to counts for the next: its objects (all read in full) and trailer.
      for (const o of u.objs.values()) for (const x of refsIn(o.value)) known.mentioned.add(x.n);
      for (const x of refsIn({ t: 'dict', v: u.section.trailer })) known.mentioned.add(x.n);
      for (const n of [...u.section.used.keys(), ...u.section.free]) known.floor = Math.max(known.floor, n + 1);
      tables.byAt.set(u.section.at, u.section);
      p = u.next;
      prev = new Revision(pdf, p, u.section.at, tables);
    }
  } catch (e) {
    return { why: e instanceof Error ? e.message : String(e), added };
  }
};

/**
 * Why what follows `signedEnd` (the end of a signature's signed bytes) is not only incremental
 * updates that add signatures, document timestamps or revocation data; undefined when it is.
 * The proof alone: `laterAdditions` adds the safety nets.
 */
export const whyNotOnlyLater = (pdf: Uint8Array, signedEnd: number): string | undefined => analyse(pdf, signedEnd).why;

// ---- safety nets: each can only keep the warning ------------------------------------------------

/** The most content-stream bytes read, once decoded, across the file. */
const MAX_CONTENT = 64 * 1024 * 1024;

/** A stream's bytes: unencoded or FlateDecode with no parameters, else refused. */
const contentBytes = (pdf: Uint8Array, o: Obj, budget: { left: number }): Uint8Array => {
  if (!o.data || o.value.t !== 'dict') return no(`object ${o.n} is not a stream`);
  const d = o.value.v;
  const raw = pdf.subarray(o.data[0], o.data[0] + o.data[1]);
  const f = d.get('Filter');
  const filters = f === undefined ? [] : f.t === 'name' ? [f.v] : f.t === 'arr' ? f.v.map(name) : [undefined];
  if (filters.length === 0) {
    if ((budget.left -= raw.length) < 0) no('too much content to read');
    return raw;
  }
  if (filters.length !== 1 || filters[0] !== 'FlateDecode' || d.has('DecodeParms'))
    return no(`content stream ${o.n} is encoded in a way this check doesn't read`);
  const parts: Uint8Array[] = [];
  let size = 0;
  const u = new Unzlib((chunk) => {
    size += chunk.length;
    if ((budget.left -= chunk.length) < 0) no('too much content to read');
    parts.push(chunk);
  });
  if (raw.length === 0) u.push(raw, true);
  for (let i = 0; i < raw.length; i += 65536) u.push(raw.subarray(i, i + 65536), i + 65536 >= raw.length);
  const out = new Uint8Array(size);
  let at = 0;
  for (const x of parts) {
    out.set(x, at);
    at += x.length;
  }
  return out;
};

/**
 * Every "n g R" in a content stream (ISO 32000-1 7.8.2): operators never take one, but an inline
 * image's dictionary can (a colour space by reference), and lenient viewers read it. Any R that
 * isn't plainly two integers and R ("0R", a lone R) is refused. Inline image data is skipped.
 */
const contentRefs = (b: Uint8Array, into: Set<number>): void => {
  const last: string[] = [];
  const push = (t: string) => {
    last.push(t);
    if (last.length > 2) last.shift();
  };
  let i = 0;
  while (i < b.length) {
    const c = b[i];
    if (isWs(c)) {
      i++;
    } else if (c === 0x25) {
      while (i < b.length && b[i] !== 0x0a && b[i] !== 0x0d) i++;
    } else if (c === 0x28) {
      let depth = 0;
      for (; i < b.length; i++) {
        if (b[i] === 0x5c) i++;
        else if (b[i] === 0x28) depth++;
        else if (b[i] === 0x29 && --depth === 0) break;
      }
      i++;
      push('()');
    } else if (c === 0x3c && b[i + 1] !== 0x3c) {
      while (i < b.length && b[i] !== 0x3e) i++;
      i++;
      push('<>');
    } else if (isDelim(c)) {
      i += (c === 0x3c || c === 0x3e) && b[i + 1] === c ? 2 : 1;
      if (c === 0x2f) while (i < b.length && !isWs(b[i]) && !isDelim(b[i])) i++;
      push(String.fromCharCode(c));
    } else {
      const start = i;
      while (i < b.length && !isWs(b[i]) && !isDelim(b[i])) i++;
      if (i - start > MAX_TOKEN) no('a content stream has a token too long');
      const w = String.fromCharCode(...b.subarray(start, i));
      if (w === 'R') {
        if (last.length < 2 || !last.every((x) => /^[+-]?\d{1,20}$/.test(x))) no('a stray R in a content stream');
        into.add(Number(last[0]));
      } else if (/\dR$/.test(w)) no(`"${w}" in a content stream`);
      if (w === 'ID') {
        // Inline image data, to the EI that ends it (white space before, a delimiter after).
        i++;
        while (i < b.length && !(b[i] === 0x45 && b[i + 1] === 0x49 && isWs(b[i - 1]) && !isRegular(b[i + 2]))) i++;
        i += 2;
      }
      push(w);
    }
  }
};
const isRegular = (c: number | undefined) => c !== undefined && !isWs(c) && !isDelim(c);

/**
 * Every reference in a revision (its objects, old versions too, its trailers and its content
 * streams) must lead to an object it has in use. A reference to nothing makes a viewer repair
 * the file, by scanning it for objects, and then what it shows isn't what the tables say.
 */
const allResolve = (pdf: Uint8Array, rev: Revision, budget: { left: number }): void => {
  const refs = new Set<number>();
  rev.references(refs);
  // Content streams: a page's /Contents, appearances, form XObjects, tiling patterns, Type 3 glyphs.
  const content = new Set<number>();
  const refsOf = (v: Val | undefined) => (v ? refsIn(v).map((x) => x.n) : []);
  for (const o of rev.current()) {
    if (o.value.t !== 'dict') continue;
    const d = o.value.v;
    if (name(d.get('Type')) === 'Page') for (const n of refsOf(d.get('Contents'))) content.add(n);
    const ap = rev.resolve(d.get('AP'));
    if (ap?.t === 'dict')
      for (const k of ['N', 'R', 'D']) {
        const x = ap.v.get(k);
        // A stream, or a dictionary of streams by state (written here, or by reference).
        const states = x?.t === 'ref' ? rev.get(x.n) : undefined;
        const v = states && !states.stream && states.value.t === 'dict' ? states.value : x;
        for (const n of refsOf(v?.t === 'dict' ? { t: 'arr', v: [...v.v.values()] } : v)) content.add(n);
      }
    const procs = rev.resolve(d.get('CharProcs'));
    if (procs?.t === 'dict') for (const n of refsOf({ t: 'arr', v: [...procs.v.values()] })) content.add(n);
    if (o.stream && (name(d.get('Subtype')) === 'Form' || d.get('PatternType')?.t === 'num')) content.add(o.n);
  }
  for (const n of content) {
    const o = rev.get(n);
    if (o?.stream) contentRefs(contentBytes(pdf, o, budget), refs);
  }
  const inUse = rev.inUse();
  for (const n of refs) if (!inUse.has(n)) no(`a reference to object ${n}, which isn't there`);
};

/**
 * Anything in the bytes that a viewer rebuilding the table would take for structure ("n g obj",
 * xref, trailer, startxref), anywhere, even inside stream data or a string, must be where the
 * tables say: an object an entry points at, a table, its trailer, a startxref that points at a
 * table and ends the file's version with %%EOF.
 */
const layoutMatches = (pdf: Uint8Array, rev: Revision): void => {
  const starts = new Set<number>();
  const tables = new Set<number>();
  const trailers = new Set<number>();
  for (const s of rev.sections) {
    tables.add(s.at);
    trailers.add(s.trailerAt);
    for (const e of s.used.values()) {
      const r = new Reader(pdf, e[0]);
      r.ws();
      starts.add(r.p);
    }
  }
  const at = (i: number, w: string) => {
    for (let k = 0; k < w.length; k++) if (pdf[i + k] !== w.charCodeAt(k)) return false;
    return true;
  };
  const back = (q: number, test: (c: number) => boolean) => {
    while (q > 0 && test(pdf[q - 1])) q--;
    return q;
  };
  for (let i = 0; i < pdf.length; i++) {
    const c = pdf[i];
    if (c === 0x6f && at(i, 'obj') && !isRegular(pdf[i + 3])) {
      // "n g obj", as a scanning viewer reads it (no comments, any run of digits).
      const w1 = back(i, isWs);
      if (w1 === i) continue;
      const g = back(w1, isDigit);
      if (g === w1) continue;
      const w2 = back(g, isWs);
      if (w2 === g) continue;
      const n = back(w2, isDigit);
      if (n === w2 || isRegular(pdf[n - 1])) continue;
      if (!starts.has(n)) no(`an object at byte ${n} that no table lists`);
    } else if (c === 0x78 && at(i, 'xref') && !isRegular(pdf[i + 4])) {
      if (i >= 5 && at(i - 5, 'start')) {
        // startxref: must point at a table and be followed by %%EOF.
        if (isRegular(pdf[i - 6])) continue;
        const r = new Reader(pdf, i + 4);
        r.ws();
        const d = r.peekWord();
        if (!/^\d{1,12}$/.test(d) || !tables.has(Number(d))) no(`a startxref at byte ${i - 5} that points at no table`);
      } else if (!isRegular(pdf[i - 1]) && !tables.has(i)) no(`a cross-reference table at byte ${i} that isn't one`);
    } else if (c === 0x74 && at(i, 'trailer') && !isRegular(pdf[i - 1]) && !isRegular(pdf[i + 7])) {
      if (!trailers.has(i)) no(`a trailer at byte ${i} that isn't one`);
    }
  }
};

/**
 * What was added after a signature that ends at `signedEnd`, and whether it is proved to be only
 * other signatures, time stamps or revocation data: the proof (`whyNotOnlyLater`) and every
 * safety net (references that lead nowhere, in objects or in content streams; structure in the
 * bytes that isn't where the tables say). `proved` only ever softens how the addition reads; the
 * check of the signature is of the version that was signed, whatever this says.
 */
export const laterAdditions = (
  pdf: Uint8Array,
  signedEnd: number,
): { readonly proved: boolean; readonly why?: string; readonly added: readonly Added[] } => {
  const a = analyse(pdf, signedEnd);
  if (a.why || !a.signed || !a.final) return { proved: false, why: a.why ?? 'not read', added: [] };
  try {
    const budget = { left: MAX_CONTENT };
    allResolve(pdf, a.signed, budget);
    allResolve(pdf, a.final, budget);
    layoutMatches(pdf, a.final);
  } catch (e) {
    return { proved: false, why: e instanceof Error ? e.message : String(e), added: [] };
  }
  const order: Added[] = ['signature', 'timestamp', 'validation'];
  return { proved: true, added: order.filter((k) => a.added.has(k)) };
};

/** The version a signature signed: the file up to the end of its signed bytes, exactly. */
export const signedVersion = (pdf: Uint8Array, signedEnd: number): Uint8Array => pdf.slice(0, signedEnd);

// ---- the revocation data a /DSS carries ---------------------------------------------------------

/** The most a /DSS stream may hold once decoded; a list or answer is far smaller. */
const MAX_DATA = 4 * 1024 * 1024;
/** The most all the /DSS's lists may hold together once decoded, and how many are read. */
const MAX_TOTAL = 16 * 1024 * 1024;
const MAX_ITEMS = 64;

/** A FlateDecode stream decoded, or undefined when it can't be or is too big. */
const inflate = async (b: Uint8Array, limit: number): Promise<Uint8Array | undefined> => {
  try {
    const reader = new Blob([b as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        return undefined;
      }
      parts.push(value);
    }
    const out = new Uint8Array(size);
    let at = 0;
    for (const p of parts) {
      out.set(p, at);
      at += p.length;
    }
    return out;
  } catch {
    return undefined;
  }
};

/** A /DSS data stream's bytes: unencoded or FlateDecode with no parameters; anything else is skipped. */
const decoded = async (pdf: Uint8Array, o: Obj | undefined, limit: number): Promise<Uint8Array | undefined> => {
  if (!o?.stream || !o.data || o.value.t !== 'dict') return undefined;
  const d = o.value.v;
  if (d.has('DecodeParms')) return undefined;
  const raw = pdf.subarray(o.data[0], o.data[0] + o.data[1]);
  const f = d.get('Filter');
  const filters = f === undefined ? [] : f.t === 'name' ? [f.v] : f.t === 'arr' ? f.v.map(name) : [undefined];
  if (filters.length === 0) return raw.length <= limit ? raw : undefined;
  if (filters.length === 1 && filters[0] === 'FlateDecode') return inflate(raw, limit);
  return undefined;
};

/**
 * The revocation lists (DER) and how many OCSP answers the file's /DSS carries, as the file ends:
 * the /DSS's /CRLs and /OCSPs and each /VRI entry's /CRL and /OCSP. Only a file whose every
 * section is a classic table is read; anything else gives none. What a list says is not trusted
 * here: the caller checks each list's signature against the certifier, as for a list in the
 * signature itself.
 */
export const dssRevocationData = async (pdf: Uint8Array): Promise<{ crls: Uint8Array[]; ocsp: number }> => {
  const none = { crls: [], ocsp: 0 };
  try {
    const rev = new Revision(pdf, pdf.length, lastStartxref(pdf, pdf.length));
    const root = rev.trailer.get('Root');
    if (root?.t !== 'ref') return none;
    const catalog = rev.get(root.n)?.value;
    const dss = catalog?.t === 'dict' ? rev.resolve(catalog.v.get('DSS')) : undefined;
    if (dss?.t !== 'dict') return none;
    const crlRefs = new Map<number, Ref>();
    const ocspRefs = new Set<number>();
    const take = (v: Val | undefined, into: (r: Ref) => void) => {
      const a = rev.resolve(v);
      if (a?.t === 'arr') for (const x of a.v) if (x.t === 'ref') into(x);
    };
    take(dss.v.get('CRLs'), (r) => crlRefs.set(r.n, r));
    take(dss.v.get('OCSPs'), (r) => ocspRefs.add(r.n));
    const vri = rev.resolve(dss.v.get('VRI'));
    if (vri?.t === 'dict')
      for (const [k, e] of vri.v) {
        if (k === 'Type') continue;
        const entry = rev.resolve(e);
        if (entry?.t !== 'dict') continue;
        take(entry.v.get('CRL'), (r) => crlRefs.set(r.n, r));
        take(entry.v.get('OCSP'), (r) => ocspRefs.add(r.n));
      }
    const crls: Uint8Array[] = [];
    let left = MAX_TOTAL;
    for (const r of [...crlRefs.values()].slice(0, MAX_ITEMS)) {
      if (left <= 0) break;
      try {
        const b = await decoded(pdf, rev.get(r.n), Math.min(MAX_DATA, left));
        if (b) {
          crls.push(b);
          left -= b.length;
        }
      } catch {
        // One list this reader can't follow is skipped, as a list in the signature would be.
      }
    }
    return { crls, ocsp: ocspRefs.size };
  } catch {
    return none;
  }
};
