// CMS SignedData (RFC 5652), as a PDF signature carries it (PAdES, ETSI EN 319 142-1, and the
// older adbe.pkcs7.detached). Read only: what was signed, by whom, and what came with it.
// SPDX-License-Identifier: Apache-2.0

import { DerError, T, expect, inner, intBytes, kids, oid, smallInt, time, top, val, whole, type Node } from './der';
import { algId, hashName, parseCertNode, parseCrlNode, type AlgId, type Certificate, type Crl } from './x509';

export const CMS_OIDS = {
  signedData: '1.2.840.113549.1.7.2',
  data: '1.2.840.113549.1.7.1',
  tstInfo: '1.2.840.113549.1.9.16.1.4',
  contentType: '1.2.840.113549.1.9.3',
  messageDigest: '1.2.840.113549.1.9.4',
  signingTime: '1.2.840.113549.1.9.5',
  /** An RFC 3161 token over the signature value (unsigned attribute; CAdES-T / PAdES-B-T). */
  signatureTimeStamp: '1.2.840.113549.1.9.16.2.14',
  /** Adobe's revocation archive (signed attribute): CRLs and OCSP answers at signing. */
  adbeRevocation: '1.2.840.113583.1.1.8',
} as const;

export type SignerId = { readonly issuerDer: Uint8Array; readonly serial: Uint8Array } | { readonly ski: Uint8Array };

export type SignedData = {
  /** The encapsulated content's type, and its bytes when not detached. */
  readonly eContentType: string;
  readonly eContent?: Uint8Array;
  readonly certs: readonly Certificate[];
  readonly crls: readonly Crl[];
  /** How many OCSP answers were carried (not read: see verify.ts). */
  readonly ocspCount: number;
  readonly signer: {
    readonly sid: SignerId;
    readonly digest: string;
    /** The signed attributes as signed (a SET OF), or undefined when there are none. */
    readonly signedAttrs?: Uint8Array;
    readonly contentType?: string;
    readonly messageDigest?: Uint8Array;
    readonly signingTime?: string;
    readonly sigAlg: AlgId;
    readonly signature: Uint8Array;
    /** RFC 3161 tokens over the signature value, DER. */
    readonly timestamps: readonly Uint8Array[];
  };
  /** How many signers there were (a PDF signature has one; the first is read). */
  readonly signerCount: number;
};

const certsOf = (n: Node): Certificate[] =>
  kids(n, 'certificates')
    .filter((c) => c.tag === T.SEQ)
    .map(parseCertNode);

/** CRLs anywhere this reader can't parse are skipped, never fatal: revocation then reads as not checked. */
const crlsOf = (nodes: readonly Node[]): Crl[] =>
  nodes.flatMap((c) => {
    try {
      return c.tag === T.SEQ ? [parseCrlNode(c)] : [];
    } catch {
      return [];
    }
  });

export const parseSignedData = (bytes: Uint8Array, { padded = false } = {}): SignedData => {
  const ci = kids(expect(top(bytes, { padded }), T.SEQ, 'signature'), 'signature');
  if (oid(ci[0], 'content type') !== CMS_OIDS.signedData) throw new DerError('not CMS SignedData');
  const sd = expect(inner(expect(ci[1], 0xa0, 'signed data'), 'signed data'), T.SEQ, 'signed data');
  const f = kids(sd, 'signed data');
  let i = 0;
  smallInt(f[i++], 'version');
  expect(f[i++], T.SET, 'digest algorithms');
  const encap = kids(expect(f[i++], T.SEQ, 'encapsulated content'), 'encapsulated content');
  const eContentType = oid(encap[0], 'encapsulated content type');
  let eContent: Uint8Array | undefined;
  if (encap[1]) {
    const c = inner(expect(encap[1], 0xa0, 'content'), 'content');
    // BER may split an OCTET STRING into pieces (constructed, tag 0x24).
    eContent =
      c.tag === T.OCTETS
        ? val(c)
        : c.tag === 0x24
          ? new Uint8Array(kids(c, 'content').flatMap((p) => [...val(expect(p, T.OCTETS, 'content piece'))]))
          : undefined;
    if (!eContent) throw new DerError('content is not an OCTET STRING');
  }
  const certs: Certificate[] = [];
  const crls: Crl[] = [];
  let ocspCount = 0;
  if (f[i]?.tag === 0xa0) certs.push(...certsOf(f[i++]));
  if (f[i]?.tag === 0xa1) {
    const items = kids(f[i++], 'revocation info');
    crls.push(...crlsOf(items));
    ocspCount += items.filter((x) => x.tag === 0xa1).length;
  }
  const signers = kids(expect(f[i++], T.SET, 'signer infos'), 'signer infos');
  if (!signers.length) throw new DerError('no signer');
  const s = kids(expect(signers[0], T.SEQ, 'signer info'), 'signer info');
  let k = 0;
  const version = smallInt(s[k++], 'signer version');
  const sidNode = s[k++];
  let sid: SignerId;
  if (version === 1 && sidNode?.tag === T.SEQ) {
    const [iss, ser] = kids(sidNode, 'signer identifier');
    sid = { issuerDer: whole(expect(iss, T.SEQ, 'signer issuer')), serial: intBytes(ser, 'signer serial') };
  } else if (version === 3 && sidNode?.tag === 0x80) sid = { ski: val(sidNode) };
  else throw new DerError('signer identifier does not match its version');
  const digest = hashName(s[k++], 'digest algorithm');
  let signedAttrs: Uint8Array | undefined;
  let contentType: string | undefined;
  let messageDigest: Uint8Array | undefined;
  let signingTime: string | undefined;
  if (s[k]?.tag === 0xa0) {
    const attrsNode = s[k++];
    const seen = new Set<string>();
    for (const a of kids(attrsNode, 'signed attributes')) {
      const [typeNode, values] = kids(expect(a, T.SEQ, 'attribute'), 'attribute');
      const type = oid(typeNode, 'attribute type');
      if (seen.has(type)) throw new DerError(`signed attribute ${type} appears twice`);
      seen.add(type);
      const vs = kids(expect(values, T.SET, 'attribute values'), 'attribute values');
      // RFC 5652 11.1-11.3: content type, message digest and signing time each carry exactly one
      // value. With two digests, which one was meant is a guess: the signature isn't read.
      const single = type === CMS_OIDS.contentType || type === CMS_OIDS.messageDigest || type === CMS_OIDS.signingTime;
      if (single && vs.length !== 1) throw new DerError(`signed attribute ${type} must have exactly one value`);
      if (type === CMS_OIDS.contentType) contentType = oid(vs[0], 'content type attribute');
      else if (type === CMS_OIDS.messageDigest) messageDigest = val(expect(vs[0], T.OCTETS, 'message digest'));
      else if (type === CMS_OIDS.signingTime) signingTime = time(vs[0], 'signing time');
      else if (type === CMS_OIDS.adbeRevocation && vs[0]) {
        // RevocationInfoArchival ::= SEQUENCE { crl [0] EXPLICIT SEQUENCE OF CRL, ocsp [1] ..., other [2] ... }
        try {
          for (const part of kids(expect(vs[0], T.SEQ, 'revocation archive'), 'revocation archive')) {
            const items = kids(inner(part, 'revocation archive part'), 'revocation archive part');
            if (part.tag === 0xa0) crls.push(...crlsOf(items));
            else if (part.tag === 0xa1) ocspCount += items.length;
          }
        } catch {
          // An archive this reader can't parse leaves revocation not checked.
        }
      }
    }
    // Signed as a SET OF, not as the [0] they are stored under (RFC 5652 5.4).
    const sa = new Uint8Array(whole(attrsNode));
    sa[0] = T.SET;
    signedAttrs = sa;
  }
  const sigAlg = algId(s[k++], 'signature algorithm');
  const signature = val(expect(s[k++], T.OCTETS, 'signature'));
  const timestamps: Uint8Array[] = [];
  if (s[k]?.tag === 0xa1) {
    for (const a of kids(s[k++], 'unsigned attributes')) {
      const [typeNode, values] = kids(expect(a, T.SEQ, 'attribute'), 'attribute');
      if (oid(typeNode, 'attribute type') === CMS_OIDS.signatureTimeStamp)
        for (const v of kids(expect(values, T.SET, 'attribute values'), 'attribute values'))
          timestamps.push(new Uint8Array(whole(v)));
    }
  }
  return {
    eContentType,
    ...(eContent ? { eContent } : {}),
    certs,
    crls,
    ocspCount,
    signer: {
      sid,
      digest,
      ...(signedAttrs ? { signedAttrs } : {}),
      ...(contentType ? { contentType } : {}),
      ...(messageDigest ? { messageDigest } : {}),
      ...(signingTime ? { signingTime } : {}),
      sigAlg,
      signature,
      timestamps,
    },
    signerCount: signers.length,
  };
};

/** The TSTInfo's time and imprint in a timestamp token's content. */
export const readTstInfo = (content: Uint8Array): { genTime: string; hash: string; imprint: Uint8Array } => {
  const t = kids(expect(top(content), T.SEQ, 'TSTInfo'), 'TSTInfo');
  const imprint = kids(expect(t[2], T.SEQ, 'message imprint'), 'message imprint');
  return {
    hash: hashName(imprint[0], 'imprint hash'),
    imprint: val(expect(imprint[1], T.OCTETS, 'imprint')),
    genTime: time(t[4], 'genTime'),
  };
};
