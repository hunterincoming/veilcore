// TEST ONLY. A made-up certificate chain, revocation lists, timestamps and signed PDFs, built in
// memory with WebCrypto for the firma digital tests (firma-digital/*.test.ts). Nothing here is a
// real certificate, nothing is written to disk, and no file outside tests may import this one
// (firma-digital/verify.test.ts checks). The site trusts only the two pinned AC Raíz
// certificates (ac-raiz.ts); this chain's root is passed to the tests' own checks and never
// reaches a production build.
// SPDX-License-Identifier: Apache-2.0

const subtle = globalThis.crypto.subtle;
const enc = new TextEncoder();

// ---- DER writing ------------------------------------------------------------------------------

const cat = (...parts: readonly Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};
const lenBytes = (n: number): number[] =>
  n < 0x80
    ? [n]
    : n < 0x100
      ? [0x81, n]
      : n < 0x10000
        ? [0x82, n >> 8, n & 255]
        : [0x83, n >> 16, (n >> 8) & 255, n & 255];
export const tlv = (tag: number, ...content: readonly Uint8Array[]): Uint8Array => {
  const c = cat(...content);
  return cat(Uint8Array.from([tag, ...lenBytes(c.length)]), c);
};
/** BER: the same value with an indefinite length. */
export const tlvIndefinite = (tag: number, ...content: readonly Uint8Array[]): Uint8Array =>
  cat(Uint8Array.from([tag, 0x80]), ...content, Uint8Array.from([0, 0]));
export const seq = (...c: readonly Uint8Array[]) => tlv(0x30, ...c);
const set = (...c: readonly Uint8Array[]) => tlv(0x31, ...c);
const numBytes = (n: number): Uint8Array => {
  const out: number[] = [];
  do {
    out.unshift(n & 255);
    n = Math.floor(n / 256);
  } while (n > 0);
  return Uint8Array.from(out);
};
const int = (n: number | Uint8Array): Uint8Array => {
  let b = typeof n === 'number' ? numBytes(n) : n;
  if (b[0] & 0x80) b = cat(Uint8Array.of(0), b);
  return tlv(0x02, b);
};
const oid = (s: string): Uint8Array => {
  const a = s.split('.').map(Number);
  const out = [a[0] * 40 + a[1]];
  for (const x of a.slice(2)) {
    const bytes = [x & 0x7f];
    for (let v = Math.floor(x / 128); v > 0; v = Math.floor(v / 128)) bytes.unshift((v & 0x7f) | 0x80);
    out.push(...bytes);
  }
  return tlv(0x06, Uint8Array.from(out));
};
const utf8 = (s: string) => tlv(0x0c, enc.encode(s));
const printable = (s: string) => tlv(0x13, enc.encode(s));
const octets = (b: Uint8Array) => tlv(0x04, b);
const bits = (b: Uint8Array) => tlv(0x03, Uint8Array.of(0), b);
const NULL = Uint8Array.of(0x05, 0x00);
const bool = (v: boolean) => Uint8Array.of(0x01, 0x01, v ? 0xff : 0);
const ctx = (n: number, ...c: readonly Uint8Array[]) => tlv(0xa0 + n, ...c);
const two = (n: number) => String(n).padStart(2, '0');
const utc = (d: Date) =>
  tlv(
    0x17,
    enc.encode(
      `${two(d.getUTCFullYear() % 100)}${two(d.getUTCMonth() + 1)}${two(d.getUTCDate())}${two(d.getUTCHours())}${two(d.getUTCMinutes())}${two(d.getUTCSeconds())}Z`,
    ),
  );
const gen = (d: Date) =>
  tlv(
    0x18,
    enc.encode(
      `${d.getUTCFullYear()}${two(d.getUTCMonth() + 1)}${two(d.getUTCDate())}${two(d.getUTCHours())}${two(d.getUTCMinutes())}${two(d.getUTCSeconds())}Z`,
    ),
  );

const O = {
  rsa: '1.2.840.113549.1.1.1',
  sha256Rsa: '1.2.840.113549.1.1.11',
  sha1Rsa: '1.2.840.113549.1.1.5',
  ecdsaSha256: '1.2.840.10045.4.3.2',
  sha256: '2.16.840.1.101.3.4.2.1',
  sha1: '1.3.14.3.2.26',
  data: '1.2.840.113549.1.7.1',
  signedData: '1.2.840.113549.1.7.2',
  tstInfo: '1.2.840.113549.1.9.16.1.4',
  contentType: '1.2.840.113549.1.9.3',
  messageDigest: '1.2.840.113549.1.9.4',
  signingTime: '1.2.840.113549.1.9.5',
  tsToken: '1.2.840.113549.1.9.16.2.14',
  adbeRev: '1.2.840.113583.1.1.8',
  cn: '2.5.4.3',
  serialNumber: '2.5.4.5',
  c: '2.5.4.6',
  o: '2.5.4.10',
  bc: '2.5.29.19',
  ku: '2.5.29.15',
  eku: '2.5.29.37',
  timeStamping: '1.3.6.1.5.5.7.3.8',
};

const alg = (id: string, params = true) => seq(oid(id), ...(params ? [NULL] : []));

export type Name = readonly (readonly [string, string])[];
const name = (n: Name) =>
  seq(
    ...n.map(([type, value]) =>
      set(seq(oid(type), type === O.c || type === O.serialNumber ? printable(value) : utf8(value))),
    ),
  );

// ---- keys and certificates --------------------------------------------------------------------

export type Party = {
  readonly key: CryptoKeyPair;
  readonly ec: boolean;
  readonly name: Name;
  readonly cert: Uint8Array;
  readonly serial: number;
};

export const rsaKey = () =>
  subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: Uint8Array.of(1, 0, 1), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
const ecKey = () => subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);

const rawEcToDer = (raw: Uint8Array): Uint8Array => {
  const h = raw.length / 2;
  const strip = (b: Uint8Array) => {
    let x = b;
    while (x.length > 1 && x[0] === 0 && !(x[1] & 0x80)) x = x.subarray(1);
    return x;
  };
  return seq(int(strip(raw.subarray(0, h))), int(strip(raw.subarray(h))));
};

/** Sign `data` as `by` would: RSA PKCS#1 v1.5 or ECDSA, SHA-256 (SHA-1 only when asked). */
export const signAs = async (by: { key: CryptoKeyPair; ec: boolean }, data: Uint8Array, hash = 'SHA-256') => {
  if (by.ec)
    return rawEcToDer(
      new Uint8Array(await subtle.sign({ name: 'ECDSA', hash }, by.key.privateKey, data as BufferSource)),
    );
  const k =
    hash === 'SHA-256'
      ? by.key.privateKey
      : await subtle.importKey(
          'pkcs8',
          await subtle.exportKey('pkcs8', by.key.privateKey),
          { name: 'RSASSA-PKCS1-v1_5', hash },
          false,
          ['sign'],
        );
  return new Uint8Array(await subtle.sign('RSASSA-PKCS1-v1_5', k, data as BufferSource));
};
const sigAlgOf = (by: { ec: boolean }) => (by.ec ? alg(O.ecdsaSha256, false) : alg(O.sha256Rsa));

let serials = 1000;

export type CertOpts = {
  readonly ca?: boolean;
  readonly notBefore?: Date;
  readonly notAfter?: Date;
  readonly ec?: boolean;
  readonly keyUsage?: number;
  readonly timeStamping?: boolean;
};

const kuBits = (v: number) => {
  // bit 0 is the top bit of the first byte
  let b0 = 0;
  for (let i = 0; i < 8; i++) if (v & (1 << i)) b0 |= 1 << (7 - i);
  return tlv(0x03, Uint8Array.of(0, b0));
};

/** A certificate for `subject`, signed by `issuer` (itself when there is none: a root). */
export const makeParty = async (subject: Name, issuer?: Party, o: CertOpts = {}): Promise<Party> => {
  const key = o.ec ? await ecKey() : await rsaKey();
  const spki = new Uint8Array(await subtle.exportKey('spki', key.publicKey));
  const serial = serials++;
  const self = { key, ec: !!o.ec, name: subject, serial };
  const signer = issuer ?? self;
  const exts = [
    ...(o.ca ? [seq(oid(O.bc), bool(true), octets(seq(bool(true))))] : []),
    seq(oid(O.ku), bool(true), octets(kuBits(o.keyUsage ?? (o.ca ? (1 << 5) | (1 << 6) : 0b11)))),
    ...(o.timeStamping ? [seq(oid(O.eku), bool(true), octets(seq(oid(O.timeStamping))))] : []),
  ];
  const tbs = seq(
    ctx(0, int(2)),
    int(serial),
    sigAlgOf(signer),
    name(signer.name),
    seq(utc(o.notBefore ?? new Date('2025-01-01T00:00:00Z')), utc(o.notAfter ?? new Date('2030-01-01T00:00:00Z'))),
    name(subject),
    spki,
    ctx(3, seq(...exts)),
  );
  const cert = seq(tbs, sigAlgOf(signer), bits(await signAs(signer, tbs)));
  return { ...self, cert };
};

/** A CRL from `ca` listing `revoked` (serial, when). */
export const makeCrl = async (ca: Party, thisUpdate: Date, revoked: readonly (readonly [number, Date])[] = []) => {
  const tbs = seq(
    int(1),
    sigAlgOf(ca),
    name(ca.name),
    utc(thisUpdate),
    utc(new Date(thisUpdate.getTime() + 7 * 86400_000)),
    ...(revoked.length ? [seq(...revoked.map(([s, d]) => seq(int(s), utc(d))))] : []),
  );
  return seq(tbs, sigAlgOf(ca), bits(await signAs(ca, tbs)));
};

const sha = async (h: string, b: Uint8Array) => new Uint8Array(await subtle.digest(h, b as BufferSource));

export type CmsOpts = {
  readonly signingTime?: Date;
  /** Certificates the CMS carries (default: the signer's and its issuers given in `chain`). */
  readonly certs?: readonly Uint8Array[];
  readonly crls?: readonly Uint8Array[];
  /** CRLs in Adobe's revocation archive signed attribute instead. */
  readonly adbeCrls?: readonly Uint8Array[];
  readonly tsa?: { readonly party: Party; readonly time: Date };
  readonly digest?: 'SHA-256' | 'SHA-1';
  readonly ber?: boolean;
  readonly noSignedAttrs?: boolean;
};

export const signedDataOf = async (
  signer: Party,
  content: Uint8Array,
  eContentType: string,
  o: CmsOpts & { encapsulate?: boolean } = {},
): Promise<{ der: Uint8Array; signature: Uint8Array }> => {
  const digest = o.digest ?? 'SHA-256';
  const dOid = digest === 'SHA-1' ? O.sha1 : O.sha256;
  const attrs = [
    seq(oid(O.contentType), set(oid(eContentType))),
    ...(o.signingTime ? [seq(oid(O.signingTime), set(utc(o.signingTime)))] : []),
    seq(oid(O.messageDigest), set(octets(await sha(digest, content)))),
    ...(o.adbeCrls?.length ? [seq(oid(O.adbeRev), set(seq(ctx(0, seq(...o.adbeCrls)))))] : []),
  ];
  const signedAttrs = set(...attrs);
  const signature = o.noSignedAttrs ? await signAs(signer, content, digest) : await signAs(signer, signedAttrs, digest);
  let unsigned: Uint8Array[] = [];
  if (o.tsa) {
    const tst = seq(
      int(1),
      oid('1.2.3.4.5'),
      seq(alg(O.sha256), octets(await sha('SHA-256', signature))),
      int(serials++),
      gen(o.tsa.time),
    );
    const token = await signedDataOf(o.tsa.party, tst, O.tstInfo, { encapsulate: true, certs: [o.tsa.party.cert] });
    unsigned = [ctx(1, seq(oid(O.tsToken), set(token.der)))];
  }
  const signerInfo = seq(
    int(1),
    seq(name(signerIssuerName.get(signer) ?? signer.name), int(signer.serial)),
    alg(dOid),
    ...(o.noSignedAttrs ? [] : [ctx(0, ...attrs)]),
    signer.ec ? alg(O.ecdsaSha256, false) : alg(O.rsa),
    octets(signature),
    ...unsigned,
  );
  const S = o.ber ? (...c: Uint8Array[]) => tlvIndefinite(0x30, ...c) : seq;
  const C0 = o.ber ? (...c: Uint8Array[]) => tlvIndefinite(0xa0, ...c) : (...c: Uint8Array[]) => ctx(0, ...c);
  const sd = S(
    int(1),
    set(alg(dOid)),
    seq(oid(eContentType), ...(o.encapsulate ? [ctx(0, octets(content))] : [])),
    ctx(0, ...(o.certs ?? [signer.cert])),
    ...(o.crls?.length ? [ctx(1, ...o.crls)] : []),
    set(signerInfo),
  );
  return { der: S(oid(O.signedData), C0(sd)), signature };
};

/** Who issued each party's certificate: the signer identifier names the issuer. */
const signerIssuerName = new WeakMap<Party, Name>();
export const issuedBy = (p: Party, issuer: Party | Name) => {
  signerIssuerName.set(p, 'name' in issuer ? issuer.name : issuer);
  return p;
};

// ---- PDFs ---------------------------------------------------------------------------------------

const CONTENTS_HEX = 16384;

/** A small PDF signed by `signer`. */
export const signedPdf = async (signer: Party, o: CmsOpts & { body?: string; subFilter?: string } = {}) => {
  const head =
    '%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\n' +
    `3 0 obj\n<< /Length 30 >>\nstream\n${o.body ?? 'Informe de laboratorio: OK. '}\nendstream\nendobj\n` +
    `4 0 obj\n<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /${o.subFilter ?? 'ETSI.CAdES.detached'} /ByteRange [0 ********** ********** **********] /Contents <`;
  const tail = '>\n/M (D:20261130140211Z) >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n';
  const b = head.length - 1; // the '<'
  const c = b + 2 + CONTENTS_HEX;
  const total = head.length + CONTENTS_HEX + tail.length;
  const pad = (n: number) => String(n).padEnd(10, ' ');
  const headFixed = head.replace('********** ********** **********', `${pad(b)} ${pad(c)} ${pad(total - c)}`);
  const pdf = enc.encode(headFixed + '0'.repeat(CONTENTS_HEX) + tail);
  const signed = cat(pdf.subarray(0, b), pdf.subarray(c));
  const { der } = await signedDataOf(signer, signed, O.data, o);
  const hexCms = Array.from(der, (x) => x.toString(16).padStart(2, '0')).join('');
  if (hexCms.length > CONTENTS_HEX) throw new Error('CMS too large for the test PDF');
  pdf.set(enc.encode(hexCms), b + 1);
  return pdf;
};

// ---- PDFs with cross-reference tables and incremental updates -----------------------------------

/** Text as bytes one for one (binary stream data written with String.fromCharCode). */
export const latin1Bytes = (s: string): Uint8Array => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);
const latin1Text = (b: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return s;
};

/** Where a signature goes, in a signature dictionary: filled in by `signSlot`. */
export const SIG_SLOT = `/ByteRange [0 ********** ********** **********] /Contents <${'0'.repeat(CONTENTS_HEX)}>`;

/** A stream object's body, its /Length written out. */
export const streamObj = (data: string, dict = '') =>
  `<< /Length ${data.length}${dict ? ' ' + dict : ''} >>\nstream\n${data}\nendstream`;

const xrefOf = (entries: readonly (readonly [number, number])[], withZero: boolean) => {
  const rows = [...entries].sort((a, b) => a[0] - b[0]);
  let out = 'xref\n';
  if (withZero) out += '0 1\n0000000000 65535 f\r\n';
  for (const [n, off] of rows) out += `${n} 1\n${String(off).padStart(10, '0')} 00000 n\r\n`;
  return out;
};

/** Objects by number, written as a PDF with a classic cross-reference table; the catalog is object 1. */
export const classicPdf = (objs: Readonly<Record<number, string>>): Uint8Array => {
  let out = '%PDF-1.7\n%\xe2\xe3\xcf\xd3\n';
  const at: [number, number][] = [];
  for (const [k, body] of Object.entries(objs)) {
    at.push([Number(k), out.length]);
    out += `${k} 0 obj\n${body}\nendobj\n`;
  }
  const xref = out.length;
  const size = Math.max(...at.map((x) => x[0])) + 1;
  out += `${xrefOf(at, true)}trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return latin1Bytes(out);
};

/** The previous /Size and table offset at the end of a PDF. */
const tailOf = (pdf: Uint8Array) => {
  const s = latin1Text(pdf);
  const xref = Number(/startxref\s+(\d+)\s+%%EOF\s*$/.exec(s)![1]);
  const sizes = [...s.matchAll(/\/Size (\d+)/g)];
  return { xref, size: Number(sizes[sizes.length - 1][1]) };
};

/**
 * An incremental update: `objs` appended, with their own table and a trailer whose /Prev is the
 * table before. `trailer` adds to (or, with /Prev, overrides) the trailer's entries.
 */
export const appendUpdate = (
  base: Uint8Array,
  objs: Readonly<Record<number, string>>,
  o: { trailer?: string; prev?: number } = {},
): Uint8Array => {
  const t = tailOf(base);
  let out = '';
  const at: [number, number][] = [];
  for (const [k, body] of Object.entries(objs)) {
    at.push([Number(k), base.length + out.length]);
    out += `${k} 0 obj\n${body}\nendobj\n`;
  }
  const xref = base.length + out.length;
  const size = Math.max(t.size, ...at.map((x) => x[0] + 1));
  out += `${xrefOf(at, false)}trailer\n<< /Size ${size} /Root 1 0 R /Prev ${o.prev ?? t.xref}${o.trailer ? ' ' + o.trailer : ''} >>\nstartxref\n${xref}\n%%EOF\n`;
  return cat(base, latin1Bytes(out));
};

/** Signs the last SIG_SLOT in `pdf`: its /ByteRange covers the whole file but the signature. */
export const signSlot = async (pdf: Uint8Array, make: (signed: Uint8Array) => Promise<Uint8Array>) => {
  const s = latin1Text(pdf);
  const br = s.lastIndexOf('/ByteRange [0 **********');
  const b = s.indexOf('<', br);
  const c = b + 2 + CONTENTS_HEX;
  const pad = (n: number) => String(n).padEnd(10, ' ');
  const out = new Uint8Array(pdf);
  out.set(latin1Bytes(`/ByteRange [0 ${pad(b)} ${pad(c)} ${pad(pdf.length - c)}]`), br);
  const der = await make(cat(out.subarray(0, b), out.subarray(c)));
  const hex = Array.from(der, (x) => x.toString(16).padStart(2, '0')).join('');
  if (hex.length > CONTENTS_HEX) throw new Error('CMS too large for the test PDF');
  out.set(latin1Bytes(hex), b + 1);
  return out;
};

/** A person's detached CMS over `signed`, as `signedPdf` makes it. */
export const personCms =
  (signer: Party, o: CmsOpts = {}) =>
  async (signed: Uint8Array) =>
    (await signedDataOf(signer, signed, O.data, o)).der;

/**
 * A one-page PDF with a classic table, signed by `signer` in an invisible field (5), whose value
 * is the signature (6). The page (3) shows `body`; the form is in the catalog (1).
 */
export const signedClassicPdf = async (signer: Party, o: CmsOpts & { body?: string } = {}) =>
  signSlot(
    classicPdf({
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> >>',
      2: '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      3: '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Annots [5 0 R] >>',
      4: streamObj(`BT /F1 12 Tf 72 700 Td (${o.body ?? 'Resultado: NEGATIVO'}) Tj ET`),
      5: '<< /Type /Annot /Subtype /Widget /FT /Sig /T (Firma1) /Rect [0 0 0 0] /F 132 /P 3 0 R /V 6 0 R >>',
      6: `<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached ${SIG_SLOT} /M (D:20261130140211Z) >>`,
    }),
    personCms(signer, o),
  );

export const NAMES = {
  root: [
    [O.c, 'AR'],
    [O.o, 'TEST ONLY - not a real certifier'],
    [O.cn, 'VeilCore TEST Root - never trusted'],
  ] as Name,
  ca: [
    [O.c, 'AR'],
    [O.o, 'TEST ONLY Certifier'],
    [O.serialNumber, 'CUIT 30000000007'],
    [O.cn, 'TEST AC'],
  ] as Name,
  person: [
    [O.c, 'AR'],
    [O.serialNumber, 'CUIL 20123456786'],
    [O.cn, 'María Test Pérez'],
  ] as Name,
  employee: [
    [O.c, 'AR'],
    [O.o, 'Laboratorio de Prueba S.A.'],
    [O.serialNumber, 'CUIL 27123456780'],
    [O.cn, 'Juan Test Gómez'],
  ] as Name,
  tsa: [
    [O.c, 'AR'],
    [O.cn, 'TEST TSA'],
  ] as Name,
};

/** A whole test chain: root, certifier, a person, an employee with an organisation, and a TSA. */
export const testPki = async () => {
  const root = await makeParty(NAMES.root, undefined, {
    ca: true,
    notBefore: new Date('2020-01-01T00:00:00Z'),
    notAfter: new Date('2040-01-01T00:00:00Z'),
  });
  issuedBy(root, root);
  const ca = issuedBy(await makeParty(NAMES.ca, root, { ca: true }), root);
  const person = issuedBy(await makeParty(NAMES.person, ca), ca);
  const employee = issuedBy(await makeParty(NAMES.employee, ca, { ec: true }), ca);
  const tsa = issuedBy(await makeParty(NAMES.tsa, ca, { timeStamping: true }), ca);
  return { root, ca, person, employee, tsa };
};

export { O as TEST_OIDS };
