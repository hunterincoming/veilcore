// X.509 certificates and CRLs, read for one purpose: checking a firma digital chain to a pinned
// AC Raíz certificate with WebCrypto, in the browser. Only what that needs is read.
// SPDX-License-Identifier: Apache-2.0

import {
  DerError,
  T,
  expect,
  hex,
  inner,
  intBytes,
  kids,
  smallInt,
  oid,
  text,
  time,
  top,
  unsignedBytes,
  val,
  whole,
  wrapped,
  type Node,
} from './der';

export class Unsupported extends Error {}

/** A name's attributes, by OID, in order. */
export type NameAttr = { readonly type: string; readonly value: string };

export type Certificate = {
  readonly der: Uint8Array;
  /** The signed body, exactly as signed. */
  readonly tbs: Uint8Array;
  readonly sigAlg: AlgId;
  readonly signature: Uint8Array;
  readonly serial: Uint8Array;
  /** The issuer and subject names' exact bytes, compared byte for byte to link a chain. */
  readonly issuerDer: Uint8Array;
  readonly subjectDer: Uint8Array;
  readonly subject: readonly NameAttr[];
  readonly issuer: readonly NameAttr[];
  readonly notBefore: string;
  readonly notAfter: string;
  readonly spki: Uint8Array;
  readonly keyAlg: string;
  readonly curve?: string;
  /** basicConstraints cA, when the extension is there. */
  readonly ca?: boolean;
  /** keyUsage bits, when the extension is there: bit 0 digitalSignature, 1 nonRepudiation, 5 keyCertSign, 6 cRLSign. */
  readonly keyUsage?: number;
  readonly eku?: readonly string[];
  readonly ski?: Uint8Array;
  readonly aki?: Uint8Array;
  /** basicConstraints pathLenConstraint: how many certifier certificates may follow it. */
  readonly pathLen?: number;
  /** A critical extension this code doesn't understand: the certificate is never used (RFC 5280 4.2). */
  readonly unknownCritical?: string;
};

export type AlgId = { readonly id: string; readonly params?: Node };

export const OIDS = {
  rsa: '1.2.840.113549.1.1.1',
  rsaPss: '1.2.840.113549.1.1.10',
  ec: '1.2.840.10045.2.1',
  p256: '1.2.840.10045.3.1.7',
  p384: '1.3.132.0.34',
  basicConstraints: '2.5.29.19',
  keyUsage: '2.5.29.15',
  eku: '2.5.29.37',
  ski: '2.5.29.14',
  aki: '2.5.29.35',
  cn: '2.5.4.3',
  serialNumber: '2.5.4.5',
  c: '2.5.4.6',
  o: '2.5.4.10',
  ou: '2.5.4.11',
  title: '2.5.4.12',
  timeStamping: '1.3.6.1.5.5.7.3.8',
  certificatePolicies: '2.5.29.32',
  subjectAltName: '2.5.29.17',
  qcStatements: '1.3.6.1.5.5.7.1.3',
  deltaCrl: '2.5.29.27',
  issuingDistributionPoint: '2.5.29.28',
  crlNumber: '2.5.29.20',
} as const;

/**
 * The extensions a certificate may mark critical and still be used: the ones read here
 * (basic constraints, key usage, extended key usage) and the ones that only add to what the
 * certificate says and limit nothing this check relies on (policies, other names, QC statements).
 * Anything else critical (name or policy constraints, say) makes the certificate unusable.
 */
const CRITICAL_OK = new Set<string>([
  OIDS.basicConstraints,
  OIDS.keyUsage,
  OIDS.eku,
  OIDS.certificatePolicies,
  OIDS.subjectAltName,
  OIDS.qcStatements,
]);

/** Whether an extension (its SEQUENCE's children) is marked critical. */
const isCritical = (e: readonly Node[]): boolean => e.length === 3 && e[1].tag === T.BOOL && val(e[1])[0] !== 0;

export const HASHES: Readonly<Record<string, string>> = {
  '1.3.14.3.2.26': 'SHA-1',
  '2.16.840.1.101.3.4.2.1': 'SHA-256',
  '2.16.840.1.101.3.4.2.2': 'SHA-384',
  '2.16.840.1.101.3.4.2.3': 'SHA-512',
};
const RSA_SIGS: Readonly<Record<string, string>> = {
  '1.2.840.113549.1.1.5': 'SHA-1',
  '1.2.840.113549.1.1.11': 'SHA-256',
  '1.2.840.113549.1.1.12': 'SHA-384',
  '1.2.840.113549.1.1.13': 'SHA-512',
};
const ECDSA_SIGS: Readonly<Record<string, string>> = {
  '1.2.840.10045.4.3.2': 'SHA-256',
  '1.2.840.10045.4.3.3': 'SHA-384',
  '1.2.840.10045.4.3.4': 'SHA-512',
};
const CURVES: Readonly<Record<string, { name: string; size: number }>> = {
  [OIDS.p256]: { name: 'P-256', size: 32 },
  [OIDS.p384]: { name: 'P-384', size: 48 },
};

export const algId = (n: Node | undefined, what: string): AlgId => {
  const [id, params, extra] = kids(expect(n, T.SEQ, what), what);
  if (extra) throw new DerError(`${what} has unexpected fields`);
  return { id: oid(id, what), params };
};

export const hashName = (n: Node | undefined, what: string): string => {
  const { id } = algId(n, what);
  const name = HASHES[id];
  if (!name) throw new Unsupported(`${what} ${id} is not a hash this site reads`);
  return name;
};

const nameAttrs = (n: Node): NameAttr[] => {
  const out: NameAttr[] = [];
  for (const rdn of kids(expect(n, T.SEQ, 'name'), 'name'))
    for (const atv of kids(expect(rdn, T.SET, 'name component'), 'name component')) {
      const [type, value] = kids(expect(atv, T.SEQ, 'name attribute'), 'name attribute');
      if (!value) throw new DerError('name attribute has no value');
      out.push({ type: oid(type, 'name attribute type'), value: text(value) });
    }
  return out;
};

/** The first value of an attribute in a name, or undefined. */
export const attr = (name: readonly NameAttr[], type: string): string | undefined =>
  name.find((a) => a.type === type)?.value || undefined;

export const parseCertNode = (n: Node): Certificate => {
  const [tbsNode, sigAlgNode, sigNode] = kids(expect(n, T.SEQ, 'certificate'), 'certificate');
  const f = kids(expect(tbsNode, T.SEQ, 'certificate body'), 'certificate body');
  let i = 0;
  if (f[i]?.tag === 0xa0) i++;
  const serial = intBytes(f[i++], 'certificate serial number');
  expect(f[i++], T.SEQ, 'certificate signature algorithm');
  const issuer = expect(f[i++], T.SEQ, 'certificate issuer');
  const validity = kids(expect(f[i++], T.SEQ, 'certificate validity'), 'certificate validity');
  if (validity.length !== 2) throw new DerError('certificate validity is malformed');
  const subject = expect(f[i++], T.SEQ, 'certificate subject');
  const spkiNode = expect(f[i++], T.SEQ, 'certificate public key');
  const [keyAlgNode] = kids(spkiNode, 'certificate public key');
  const keyAlg = algId(keyAlgNode, 'public key algorithm');
  const bits = val(expect(sigNode, T.BITS, 'certificate signature'));
  if (bits[0] !== 0) throw new DerError('certificate signature has unused bits');
  const out: {
    -readonly [K in keyof Certificate]: Certificate[K];
  } = {
    der: whole(n),
    tbs: whole(tbsNode),
    sigAlg: algId(sigAlgNode, 'certificate signature algorithm'),
    signature: bits.subarray(1),
    serial,
    issuerDer: whole(issuer),
    subjectDer: whole(subject),
    issuer: nameAttrs(issuer),
    subject: nameAttrs(subject),
    notBefore: time(validity[0], 'certificate validity'),
    notAfter: time(validity[1], 'certificate validity'),
    spki: whole(spkiNode),
    keyAlg: keyAlg.id,
    curve: keyAlg.id === OIDS.ec && keyAlg.params?.tag === T.OID ? oid(keyAlg.params, 'curve') : undefined,
  };
  for (; i < f.length; i++) {
    if (f[i].tag !== 0xa3) continue;
    const seen = new Set<string>();
    for (const ext of kids(expect(inner(f[i], 'extensions'), T.SEQ, 'extensions'), 'extensions')) {
      const e = kids(expect(ext, T.SEQ, 'extension'), 'extension');
      const id = oid(e[0], 'extension id');
      if (seen.has(id)) throw new DerError(`extension ${id} appears twice`);
      seen.add(id);
      const value = e[e.length - 1];
      if (isCritical(e) && !CRITICAL_OK.has(id) && !out.unknownCritical) out.unknownCritical = id;
      if (id === OIDS.basicConstraints) {
        const bc = kids(expect(wrapped(value, 'basic constraints'), T.SEQ, 'basic constraints'), 'basic constraints');
        out.ca = bc[0]?.tag === T.BOOL ? val(bc[0])[0] !== 0 : false;
        const len = bc.find((x) => x.tag === T.INT);
        if (len) out.pathLen = smallInt(len, 'path length');
      } else if (id === OIDS.keyUsage) {
        const b = val(expect(wrapped(value, 'key usage'), T.BITS, 'key usage'));
        // Bits are numbered from the top of the first byte: reverse each byte.
        const rev = (x: number) => {
          let r = 0;
          for (let k = 0; k < 8; k++) if (x & (1 << k)) r |= 1 << (7 - k);
          return r;
        };
        out.keyUsage = rev(b[1] ?? 0) | (rev(b[2] ?? 0) << 8);
      } else if (id === OIDS.eku) {
        out.eku = kids(expect(wrapped(value, 'key purposes'), T.SEQ, 'key purposes'), 'key purposes').map((k) =>
          oid(k, 'key purpose'),
        );
      } else if (id === OIDS.ski) {
        out.ski = val(expect(wrapped(value, 'subject key id'), T.OCTETS, 'subject key id'));
      } else if (id === OIDS.aki) {
        const k = kids(expect(wrapped(value, 'authority key id'), T.SEQ, 'authority key id'), 'authority key id');
        const id0 = k.find((x) => x.tag === 0x80);
        if (id0) out.aki = val(id0);
      }
    }
  }
  return out;
};

export const parseCert = (der: Uint8Array): Certificate => parseCertNode(top(der));

export const KU = { digitalSignature: 1 << 0, nonRepudiation: 1 << 1, keyCertSign: 1 << 5, cRLSign: 1 << 6 } as const;

// ---- CRLs ---------------------------------------------------------------------------------

export type Crl = {
  readonly tbs: Uint8Array;
  readonly sigAlg: AlgId;
  readonly signature: Uint8Array;
  readonly issuerDer: Uint8Array;
  readonly thisUpdate: string;
  readonly nextUpdate?: string;
  /** Revoked serial numbers (hex of the INTEGER's bytes) and when each was revoked. */
  readonly revoked: ReadonlyMap<string, string>;
  /**
   * Why this list can't be relied on for a certificate's status, if it can't: a delta list, a
   * partial one (an issuing distribution point limited to some reasons or some certificates, or
   * an indirect one), or a critical extension this code doesn't know.
   */
  readonly unusable?: string;
};

export const parseCrlNode = (n: Node): Crl => {
  const [tbsNode, sigAlgNode, sigNode] = kids(expect(n, T.SEQ, 'revocation list'), 'revocation list');
  const f = kids(expect(tbsNode, T.SEQ, 'revocation list body'), 'revocation list body');
  let i = 0;
  if (f[i]?.tag === T.INT) i++;
  expect(f[i++], T.SEQ, 'revocation list signature algorithm');
  const issuer = expect(f[i++], T.SEQ, 'revocation list issuer');
  const thisUpdate = time(f[i++], 'revocation list date');
  let nextUpdate: string | undefined;
  if (f[i] && (f[i].tag === T.UTCTIME || f[i].tag === T.GENTIME)) nextUpdate = time(f[i++], 'next revocation list');
  const revoked = new Map<string, string>();
  if (f[i]?.tag === T.SEQ) {
    for (const r of kids(f[i], 'revoked certificates')) {
      const [serial, when] = kids(expect(r, T.SEQ, 'revoked certificate'), 'revoked certificate');
      revoked.set(hex(intBytes(serial, 'revoked serial')), time(when, 'revocation date'));
    }
    i++;
  }
  let unusable: string | undefined;
  if (f[i]?.tag === 0xa0) {
    for (const ext of kids(expect(inner(f[i], 'list extensions'), T.SEQ, 'list extensions'), 'list extensions')) {
      const e = kids(expect(ext, T.SEQ, 'list extension'), 'list extension');
      const id = oid(e[0], 'list extension id');
      if (id === OIDS.deltaCrl) unusable ??= 'a delta list';
      else if (id === OIDS.issuingDistributionPoint) {
        // [0] distributionPoint and [1] onlyContainsUserCerts keep the list whole for a person's
        // certificate; [2] onlyCACerts, [3] onlySomeReasons, [4] indirectCRL, [5] onlyAttributeCerts don't.
        const idp = kids(
          expect(wrapped(e[e.length - 1], 'distribution point'), T.SEQ, 'distribution point'),
          'distribution point',
        );
        if (idp.some((x) => x.tag !== 0xa0 && x.tag !== 0x81)) unusable ??= 'a partial list';
      } else if (isCritical(e) && id !== OIDS.crlNumber) unusable ??= `an unknown critical extension ${id}`;
    }
  }
  const bits = val(expect(sigNode, T.BITS, 'revocation list signature'));
  if (bits[0] !== 0) throw new DerError('revocation list signature has unused bits');
  return {
    tbs: whole(tbsNode),
    sigAlg: algId(sigAlgNode, 'revocation list signature algorithm'),
    signature: bits.subarray(1),
    issuerDer: whole(issuer),
    thisUpdate,
    nextUpdate,
    revoked,
    ...(unusable ? { unusable } : {}),
  };
};

// ---- signatures -----------------------------------------------------------------------------

const subtle = (): SubtleCrypto => globalThis.crypto.subtle;

/** ECDSA-Sig-Value (DER) to the r||s WebCrypto wants. */
const ecdsaRaw = (sig: Uint8Array, size: number): Uint8Array => {
  const [r, s] = kids(expect(top(sig), T.SEQ, 'ECDSA signature'), 'ECDSA signature');
  const out = new Uint8Array(size * 2);
  [unsignedBytes(r, 'ECDSA r'), unsignedBytes(s, 'ECDSA s')].forEach((v, idx) => {
    if (v.length > size) throw new DerError('the ECDSA value is too long for the curve');
    out.set(v, idx * size + (size - v.length));
  });
  return out;
};

const pssParams = (params: Node | undefined): { hash: string; salt: number } => {
  if (!params) throw new Unsupported('RSA-PSS without parameters (SHA-1) is not accepted');
  let hash = 'SHA-1';
  let salt = 20;
  for (const p of kids(expect(params, T.SEQ, 'RSA-PSS parameters'), 'RSA-PSS parameters')) {
    if (p.tag === 0xa0) hash = hashName(inner(p, 'PSS hash'), 'PSS hash');
    else if (p.tag === 0xa2) {
      const v = val(expect(inner(p, 'PSS salt'), T.INT, 'PSS salt'));
      salt = v.reduce((a, b) => a * 256 + b, 0);
    }
  }
  return { hash, salt };
};

/**
 * Verify `signature` over `data` with the key in `spki`. The algorithm is the signature's
 * (`sigAlg`); for CMS, rsaEncryption names the key only, and `digest` gives the hash.
 * Refused (Unsupported): RSA under 2048 bits, and SHA-1 unless `allowSha1`.
 */
export const verifyWith = async (
  key: { readonly spki: Uint8Array; readonly keyAlg: string; readonly curve?: string },
  sigAlg: AlgId,
  signature: Uint8Array,
  data: Uint8Array,
  { digest, allowSha1 = false }: { digest?: string; allowSha1?: boolean } = {},
): Promise<boolean> => {
  let hash: string;
  let importAlg: RsaHashedImportParams | EcKeyImportParams;
  let alg: AlgorithmIdentifier | RsaPssParams | EcdsaParams;
  let sig = signature;
  if (sigAlg.id === OIDS.rsa || RSA_SIGS[sigAlg.id]) {
    if (key.keyAlg !== OIDS.rsa) throw new Unsupported('RSA signature, but the key is not RSA');
    hash = RSA_SIGS[sigAlg.id] ?? digest ?? '';
    if (!hash) throw new Unsupported('no hash for the RSA signature');
    importAlg = { name: 'RSASSA-PKCS1-v1_5', hash };
    alg = { name: 'RSASSA-PKCS1-v1_5' };
  } else if (sigAlg.id === OIDS.rsaPss) {
    if (key.keyAlg !== OIDS.rsa && key.keyAlg !== OIDS.rsaPss) throw new Unsupported('RSA-PSS, but the key is not RSA');
    const p = pssParams(sigAlg.params);
    hash = p.hash;
    importAlg = { name: 'RSA-PSS', hash };
    alg = { name: 'RSA-PSS', saltLength: p.salt };
  } else if (ECDSA_SIGS[sigAlg.id]) {
    const curve = key.keyAlg === OIDS.ec && key.curve ? CURVES[key.curve] : undefined;
    if (!curve) throw new Unsupported('ECDSA key not on P-256 or P-384');
    hash = ECDSA_SIGS[sigAlg.id];
    importAlg = { name: 'ECDSA', namedCurve: curve.name };
    alg = { name: 'ECDSA', hash };
    sig = ecdsaRaw(signature, curve.size);
  } else throw new Unsupported(`signature algorithm ${sigAlg.id} is not one this site reads`);
  if (hash === 'SHA-1' && !allowSha1) throw new Unsupported('SHA-1 is not accepted');
  if (digest && hash !== digest) throw new Unsupported('the signature hash differs from the digest algorithm');
  // An RSA-PSS key (id-RSASSA-PSS) imports as plain RSA: WebCrypto wants rsaEncryption.
  const spki = key.keyAlg === OIDS.rsaPss ? rsaSpkiFromPss(key.spki) : key.spki;
  const k = await subtle().importKey('spki', spki as BufferSource, importAlg, false, ['verify']);
  const bits = (k.algorithm as RsaHashedKeyAlgorithm).modulusLength;
  if (importAlg.name !== 'ECDSA' && (typeof bits !== 'number' || bits < 2048))
    throw new Unsupported('RSA key under 2048 bits');
  return subtle().verify(alg, k, sig as BufferSource, data as BufferSource);
};

const RSA_ALG_DER = Uint8Array.from([
  0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00,
]);
const rsaSpkiFromPss = (spki: Uint8Array): Uint8Array => {
  const [, bits] = kids(top(spki), 'public key');
  const b = whole(bits);
  const body = new Uint8Array([...RSA_ALG_DER, ...b]);
  const len = body.length;
  const hdr = len < 0x80 ? [0x30, len] : len < 0x100 ? [0x30, 0x81, len] : [0x30, 0x82, len >> 8, len & 0xff];
  return new Uint8Array([...hdr, ...body]);
};

/** SHA-256 of bytes, hex. */
export const sha256Hex = async (b: Uint8Array): Promise<string> =>
  hex(new Uint8Array(await subtle().digest('SHA-256', b as BufferSource)));

export const digestOf = async (alg: string, parts: readonly Uint8Array[]): Promise<Uint8Array> => {
  const total = parts.reduce((a, p) => a + p.length, 0);
  const all = parts.length === 1 ? parts[0] : new Uint8Array(total);
  if (parts.length !== 1) {
    let o = 0;
    for (const p of parts) {
      all.set(p, o);
      o += p.length;
    }
  }
  return new Uint8Array(await subtle().digest(alg, all as BufferSource));
};
