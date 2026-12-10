// The follow-up to #325's review: a messageDigest with more than one value, a certificate revoked
// on any list its certifier signed, the time stamp authority's own certificate, and files signed
// again or given long-term validation data after a signature (updates.ts), which must not read as
// "something was added after signing" when only signatures and revocation data were.
// SPDX-License-Identifier: Apache-2.0
import zlib from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { checkPdfWith, type FirmaResult, type Trust } from './verify';
import { whyNotOnlyLater } from './updates';
import { firmaTone, viewOfResult } from '../../components/document/FirmaParts';
import {
  NAMES,
  SIG_SLOT,
  TEST_OIDS,
  appendUpdate,
  issuedBy,
  makeCrl,
  makeParty,
  personCms,
  rsaKey,
  seq,
  signAs,
  signSlot,
  signedClassicPdf,
  signedDataOf,
  signedPdf,
  streamObj,
  testPki,
  tlv,
  type Name,
  type Party,
} from '../fixtures/firma-test-pki';

const enc = new TextEncoder();
const oid = (s: string) => {
  const a = s.split('.').map(Number);
  const out = [a[0] * 40 + a[1]];
  for (const x of a.slice(2)) {
    const b = [x & 0x7f];
    for (let v = Math.floor(x / 128); v > 0; v = Math.floor(v / 128)) b.unshift((v & 0x7f) | 0x80);
    out.push(...b);
  }
  return tlv(6, Uint8Array.from(out));
};
const set = (...c: Uint8Array[]) => tlv(0x31, ...c);
const int = (n: number) => {
  const b: number[] = [];
  do {
    b.unshift(n & 255);
    n = Math.floor(n / 256);
  } while (n > 0);
  if (b[0] & 0x80) b.unshift(0);
  return tlv(2, Uint8Array.from(b));
};
const name = (n: Name) =>
  seq(...n.map(([t, v]) => set(seq(oid(t), tlv(t === '2.5.4.6' || t === '2.5.4.5' ? 0x13 : 0x0c, enc.encode(v))))));
const two = (n: number) => String(n).padStart(2, '0');
const utc = (d: Date) =>
  tlv(
    0x17,
    enc.encode(
      `${two(d.getUTCFullYear() % 100)}${two(d.getUTCMonth() + 1)}${two(d.getUTCDate())}${two(d.getUTCHours())}${two(d.getUTCMinutes())}${two(d.getUTCSeconds())}Z`,
    ),
  );
const bool = (v: boolean) => Uint8Array.of(1, 1, v ? 0xff : 0);
const oct = (b: Uint8Array) => tlv(4, b);
const ctx = (n: number, ...c: Uint8Array[]) => tlv(0xa0 + n, ...c);
const NULL = Uint8Array.of(5, 0);
const SHA256RSA = () => seq(oid('1.2.840.113549.1.1.11'), NULL);
const kuBits = (v: number) => {
  let b0 = 0;
  for (let i = 0; i < 8; i++) if (v & (1 << i)) b0 |= 1 << (7 - i);
  return tlv(3, Uint8Array.of(0, b0));
};
const KU = (v: number) => seq(oid('2.5.29.15'), bool(true), oct(kuBits(v)));
const EKU_TS = seq(oid('2.5.29.37'), bool(true), oct(seq(oid('1.3.6.1.5.5.7.3.8'))));
const CRIT = (id: string) => seq(oid(id), bool(true), oct(NULL));
const sha256 = async (b: Uint8Array) => new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource));
const hexOf = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const bin = (b: Uint8Array) => String.fromCharCode(...b);

let serial = 97000;
/** A certificate with exactly the extensions given, issued by `issuer`. */
const custom = async (subject: Name, issuer: Party, exts: Uint8Array[]): Promise<Party> => {
  const key = await rsaKey();
  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', key.publicKey));
  const s = serial++;
  const tbs = seq(
    ctx(0, int(2)),
    int(s),
    SHA256RSA(),
    name(issuer.name),
    seq(utc(new Date('2025-01-01Z')), utc(new Date('2030-01-01Z'))),
    name(subject),
    spki,
    ctx(3, seq(...exts)),
  );
  const cert = seq(tbs, SHA256RSA(), tlv(3, Uint8Array.of(0), await signAs(issuer, tbs)));
  return issuedBy({ key, ec: false, name: subject, cert, serial: s }, issuer);
};

/** A CRL with list extensions, signed by `by`, naming `issuerName`. */
const crlWith = async (
  by: Party,
  issuerName: Name,
  thisUpdate: Date,
  revoked: [number, Date][],
  exts: Uint8Array[],
) => {
  const tbs = seq(
    int(1),
    SHA256RSA(),
    name(issuerName),
    utc(thisUpdate),
    utc(new Date(thisUpdate.getTime() + 7 * 86400_000)),
    ...(revoked.length ? [seq(...revoked.map(([s, d]) => seq(int(s), utc(d))))] : []),
    ctx(0, seq(...exts)),
  );
  return seq(tbs, SHA256RSA(), tlv(3, Uint8Array.of(0), await signAs(by, tbs)));
};
const DELTA = seq(oid('2.5.29.27'), bool(true), oct(int(1)));
const PARTIAL = seq(oid('2.5.29.28'), bool(true), oct(seq(tlv(0x83, Uint8Array.of(7, 0x80)))));

let pki: Awaited<ReturnType<typeof testPki>>;
let trust: Trust;
const NOW = '2026-12-03T12:00:00Z';
const SIGNED = new Date('2026-11-30T14:02:11Z');
const check = async (pdf: Uint8Array) => (await checkPdfWith(pdf, trust, NOW)).signatures;
const tones = (r: readonly FirmaResult[]) =>
  r.map((x) => (x.status === 'digital' || x.status === 'electronic' ? firmaTone(viewOfResult(x)) : x.status));

beforeAll(async () => {
  pki = await testPki();
  trust = { roots: [{ name: 'TEST ROOT', der: pki.root.cert }], helpers: [], listed: { '30000000007': 'TEST AC' } };
});

describe('messageDigest must have exactly one value', () => {
  /** A PDF whose signed attributes carry `digests` as the messageDigest values. */
  const withDigests = (digests: (signed: Uint8Array) => Promise<Uint8Array[]>) =>
    signSlot(enc.encode(`%PDF-1.7\n1 0 obj\n<< /Type /Sig ${SIG_SLOT} >>\nendobj\n%%EOF\n`), async (signed) => {
      const attrs = [
        seq(oid('1.2.840.113549.1.9.3'), set(oid('1.2.840.113549.1.7.1'))),
        seq(oid('1.2.840.113549.1.9.5'), set(utc(SIGNED))),
        seq(oid('1.2.840.113549.1.9.4'), set(...(await digests(signed)).map(oct))),
      ];
      const signature = await signAs(pki.person, set(...attrs));
      const si = seq(
        int(1),
        seq(name(pki.ca.name), int(pki.person.serial)),
        seq(oid('2.16.840.1.101.3.4.2.1'), NULL),
        ctx(0, ...attrs),
        seq(oid('1.2.840.113549.1.1.1'), NULL),
        oct(signature),
      );
      const sd = seq(
        int(1),
        set(seq(oid('2.16.840.1.101.3.4.2.1'), NULL)),
        seq(oid('1.2.840.113549.1.7.1')),
        ctx(0, pki.person.cert, pki.ca.cert),
        set(si),
      );
      return seq(oid('1.2.840.113549.1.7.2'), ctx(0, sd));
    });

  it('one right value: firma digital (the control)', async () => {
    expect(tones(await check(await withDigests(async (s) => [await sha256(s)])))).toEqual(['digital']);
  });

  it('a right value then a wrong one, or a wrong one then a right one: not read as a signature', async () => {
    const other = await sha256(enc.encode('something else'));
    for (const make of [
      async (s: Uint8Array) => [await sha256(s), other],
      async (s: Uint8Array) => [other, await sha256(s)],
    ]) {
      const r = await check(await withDigests(make));
      expect(r[0].status).toBe('unreadable');
      expect(r[0].problem).toMatch(/exactly one value/);
    }
  });
});

describe('any list the certifier signed that has the certificate revoked counts', () => {
  const REV = (p: Party): [number, Date][] => [[p.serial, new Date('2026-06-01Z')]];
  const signedWith = async (p: Party, crls: Uint8Array[]) =>
    check(await signedPdf(p, { signingTime: SIGNED, certs: [p.cert, pki.ca.cert], crls }));

  it('a delta list or a partial list that lists it revoked: firma electrónica, revoked', async () => {
    for (const ext of [DELTA, PARTIAL]) {
      const p = issuedBy(await makeParty(NAMES.person, pki.ca), pki.ca);
      const r = await signedWith(p, [await crlWith(pki.ca, pki.ca.name, new Date('2026-12-01Z'), REV(p), [ext])]);
      expect(r[0].status).toBe('electronic');
      expect(r[0].reason).toBe('revoked');
      expect(r[0].revocation).toEqual({ kind: 'revoked', at: '2026-06-01T00:00:00Z', crlDate: '2026-12-01T00:00:00Z' });
    }
  });

  it('an older whole list that has it revoked is not outweighed by a newer one that leaves it out', async () => {
    const p = issuedBy(await makeParty(NAMES.person, pki.ca), pki.ca);
    const r = await signedWith(p, [
      await makeCrl(pki.ca, new Date('2026-11-01Z'), REV(p)),
      await makeCrl(pki.ca, new Date('2026-12-01Z')),
    ]);
    expect(r[0].reason).toBe('revoked');
    // And a newer delta saying nothing doesn't undo an older whole list either.
    const r2 = await signedWith(p, [
      await makeCrl(pki.ca, new Date('2026-11-01Z'), REV(p)),
      await crlWith(pki.ca, pki.ca.name, new Date('2026-12-01Z'), [], [DELTA]),
    ]);
    expect(r2[0].reason).toBe('revoked');
  });

  it('a certifier whose key usage leaves out list signing still revokes with a list it signed', async () => {
    const noCrlSign = await custom(
      [
        ['2.5.4.3', 'CA sin cRLSign'],
        ['2.5.4.5', 'CUIT 30000000007'],
      ],
      pki.root,
      [seq(oid('2.5.29.19'), bool(true), oct(seq(bool(true), int(0)))), KU(1 << 5)],
    );
    const p = await custom(NAMES.person, noCrlSign, [KU(0b11)]);
    const crl = await crlWith(noCrlSign, noCrlSign.name, new Date('2026-12-01Z'), REV(p), [
      seq(oid('2.5.29.20'), oct(int(1))),
    ]);
    const r = await check(await signedPdf(p, { signingTime: SIGNED, certs: [p.cert, noCrlSign.cert], crls: [crl] }));
    expect(r[0].reason).toBe('revoked');
  });

  it('a list someone else signed, naming the certifier, revokes nothing', async () => {
    const p = issuedBy(await makeParty(NAMES.person, pki.ca), pki.ca);
    const alike = { ...pki.ca, key: await rsaKey() } as Party;
    const r = await signedWith(p, [await crlWith(alike, pki.ca.name, new Date('2026-12-01Z'), REV(p), [DELTA])]);
    expect(r[0].status).toBe('digital');
    expect(r[0].revocation?.kind).toBe('not-checked');
  });
});

describe('the time stamp authority’s own certificate', () => {
  // An expired person's certificate: only a trusted time stamp could make it firma digital.
  const expiredSigner = async () =>
    issuedBy(
      await makeParty(NAMES.person, pki.ca, { notBefore: new Date('2025-01-01Z'), notAfter: new Date('2025-06-01Z') }),
      pki.ca,
    );
  const WHEN = new Date('2025-03-01Z');
  const stamped = async (tsa: Party, crls: Uint8Array[] = []) => {
    const p = await expiredSigner();
    return check(
      await signedPdf(p, {
        signingTime: WHEN,
        certs: [p.cert, pki.ca.cert, tsa.cert],
        tsa: { party: tsa, time: WHEN },
        crls,
      }),
    );
  };

  it('a good one dates the signature (the control)', async () => {
    const r = await stamped(pki.tsa);
    expect(r[0].timestamp?.traced).toBe(true);
    expect(tones(r)).toEqual(['digital']);
  });

  it('an unknown critical extension, or a key usage that leaves out signing: not used', async () => {
    const crit = await custom([['2.5.4.3', 'TSA crit']], pki.ca, [KU(0b11), EKU_TS, CRIT('1.2.3.4.99')]);
    const certOnly = await custom([['2.5.4.3', 'TSA keyCertSign']], pki.ca, [KU(1 << 5), EKU_TS]);
    for (const tsa of [crit, certOnly]) {
      const r = await stamped(tsa);
      expect(r[0].timestamp).toBeUndefined();
      expect(r[0].checkedAt?.from).toBe('signer-clock');
      expect(tones(r)).toEqual(['electronic']);
    }
  });

  it('revoked on a list its certifier signed, at any date: not used, and said', async () => {
    for (const at of [new Date('2025-02-01Z'), new Date('2026-06-01Z')]) {
      const tsa = issuedBy(await makeParty(NAMES.tsa, pki.ca, { timeStamping: true }), pki.ca);
      const r = await stamped(tsa, [await makeCrl(pki.ca, new Date('2026-12-01Z'), [[tsa.serial, at]])]);
      expect(r[0].timestamp).toMatchObject({ traced: false, revoked: true });
      expect(r[0].checkedAt?.from).toBe('signer-clock');
      expect(tones(r)).toEqual(['electronic']);
    }
  });
});

// ---- signatures and revocation data added after a signature ------------------------------------

/** A stream of binary data (a certificate or list) as an object body. */
const dataObj = (b: Uint8Array) => streamObj(bin(b));

/** A document time stamp (ETSI.RFC3161): a CMS whose content is a TSTInfo. */
const docTimestamp = async (signed: Uint8Array) => {
  const tst = seq(
    int(1),
    oid('1.2.3.4.5'),
    seq(seq(oid('2.16.840.1.101.3.4.2.1'), NULL), oct(await sha256(signed))),
    int(serial++),
    tlv(0x18, enc.encode('20261201120000Z')),
  );
  return (
    await signedDataOf(pki.tsa, tst, TEST_OIDS.tstInfo, { encapsulate: true, certs: [pki.tsa.cert, pki.ca.cert] })
  ).der;
};

/** Long-term validation as Acrobat or pyHanko writes it: a /DSS with /VRI, then a document time stamp. */
const ltv = async (base: Uint8Array) => {
  const crl = await makeCrl(pki.ca, new Date('2026-12-01Z'));
  const vriKey = hexOf(await sha256(enc.encode('signature value'))).toUpperCase();
  const withDss = appendUpdate(base, {
    1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 7 0 R /Extensions << /ESIC << /BaseVersion /1.7 /ExtensionLevel 5 >> >> >>',
    7: '<< /Type /DSS /Certs [8 0 R 9 0 R] /CRLs [10 0 R] /VRI 11 0 R >>',
    8: dataObj(pki.person.cert),
    9: dataObj(pki.ca.cert),
    10: dataObj(crl),
    11: `<< /${vriKey} << /Type /VRI /Cert [8 0 R] /CRL [10 0 R] /TU (D:20261201120000Z) >> >>`,
  });
  return signSlot(
    appendUpdate(withDss, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R 12 0 R] /SigFlags 3 >> /DSS 7 0 R /Extensions << /ESIC << /BaseVersion /1.7 /ExtensionLevel 5 >> >> >>',
      3: '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Annots [5 0 R 12 0 R] >>',
      12: '<< /Type /Annot /Subtype /Widget /FT /Sig /T (Signature2) /Rect [0 0 0 0] /F 132 /P 3 0 R /V 13 0 R /AP << /N 14 0 R >> >>',
      13: `<< /Type /DocTimeStamp /Filter /Adobe.PPKLite /SubFilter /ETSI.RFC3161 ${SIG_SLOT} >>`,
      14: streamObj('', '/Type /XObject /Subtype /Form /BBox [0 0 0 0]'),
    }),
    docTimestamp,
  );
};

/** A second person signs in a new invisible field (12), its value 13. `widget` replaces its dictionary. */
const secondSigner = async (base: Uint8Array, signer: Party, widget?: string) =>
  signSlot(
    appendUpdate(base, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R 12 0 R] /SigFlags 3 >> >>',
      3: '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Annots [5 0 R 12 0 R] >>',
      12:
        widget ?? '<< /Type /Annot /Subtype /Widget /FT /Sig /T (Firma2) /Rect [0 0 0 0] /F 132 /P 3 0 R /V 13 0 R >>',
      13: `<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached ${SIG_SLOT} /M (D:20261201120000Z) >>`,
    }),
    personCms(signer, { signingTime: SIGNED, certs: [signer.cert, pki.ca.cert] }),
  );

describe('signatures, time stamps and revocation data added after a signature', () => {
  let base: Uint8Array;
  /** Where the first signature's signed bytes end: the end of the file it signed. */
  const signedEnd = () => base.length;
  beforeAll(async () => {
    base = await signedClassicPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] });
  });

  it('the signed file alone is whole and green (the control)', async () => {
    const r = await check(base);
    expect(r[0].whole).toBe(true);
    expect(tones(r)).toEqual(['digital']);
  });

  it('long-term validation (a /DSS with /VRI, then a document time stamp) is not "something added"', async () => {
    const pdf = await ltv(base);
    expect(whyNotOnlyLater(pdf, signedEnd())).toBeUndefined();
    const r = await check(pdf);
    expect(r.map((x) => x.status)).toEqual(['digital', 'doc-timestamp']);
    expect(r[0]).toMatchObject({ whole: false, laterOnly: true });
    expect(tones(r)).toEqual(['digital-later', 'doc-timestamp']);
  });

  it('a second signer with a certificate from the test certifier: both green, each named', async () => {
    const juan = issuedBy(await makeParty(NAMES.employee, pki.ca), pki.ca);
    const pdf = await secondSigner(base, juan);
    const r = await check(pdf);
    expect(tones(r)).toEqual(['digital-later', 'digital']);
    expect(r.map((x) => x.signer?.name)).toEqual(['María Test Pérez', 'Juan Test Gómez']);
    expect(r[0].laterOnly).toBe(true);
    expect(r[1].whole).toBe(true);
    // ...and long-term validation after both.
    const later = await check(ltvAfter(pdf));
    expect(tones(later)).toEqual(['digital-later', 'digital-later']);
    expect(later.map((x) => x.laterOnly)).toEqual([true, true]);
  });

  /** A /DSS added after a file that already has a second signature (field 12, value 13). */
  const ltvAfter = (pdf: Uint8Array) =>
    appendUpdate(pdf, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R 12 0 R] /SigFlags 3 >> /DSS 20 0 R >>',
      20: '<< /Certs [21 0 R] >>',
      21: dataObj(pki.ca.cert),
    });

  const stillWarns = async (pdf: Uint8Array, why: RegExp) => {
    expect(whyNotOnlyLater(pdf, signedEnd())).toMatch(why);
    const r = await check(pdf);
    expect(r[0]).toMatchObject({ status: 'digital', whole: false });
    expect(r[0].laterOnly).toBeUndefined();
    expect(tones(r)[0]).toBe('digital-not-whole');
  };

  it('a second signature on a certified document (/Perms) keeps the warning; a document time stamp doesn’t', async () => {
    const certified = appendUpdate(base, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /Perms << /DocMDP 6 0 R >> >>',
    });
    const juan = issuedBy(await makeParty(NAMES.employee, pki.ca), pki.ca);
    const signed = await signSlot(
      appendUpdate(certified, {
        1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R 12 0 R] /SigFlags 3 >> /Perms << /DocMDP 6 0 R >> >>',
        12: '<< /Type /Annot /Subtype /Widget /FT /Sig /T (Firma2) /Rect [0 0 0 0] /F 132 /P 3 0 R /V 13 0 R >>',
        13: `<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached ${SIG_SLOT} >>`,
      }),
      personCms(juan, { signingTime: SIGNED, certs: [juan.cert, pki.ca.cert] }),
    );
    expect(whyNotOnlyLater(signed, certified.length)).toMatch(/certified document/);
    const stamped = await signSlot(
      appendUpdate(certified, {
        1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R 12 0 R] /SigFlags 3 >> /Perms << /DocMDP 6 0 R >> >>',
        12: '<< /Type /Annot /Subtype /Widget /FT /Sig /T (Sello) /Rect [0 0 0 0] /F 132 /P 3 0 R /V 13 0 R >>',
        13: `<< /Type /DocTimeStamp /Filter /Adobe.PPKLite /SubFilter /ETSI.RFC3161 ${SIG_SLOT} >>`,
      }),
      docTimestamp,
    );
    expect(whyNotOnlyLater(stamped, certified.length)).toBeUndefined();
  });

  it('a second signature that can be seen keeps the warning: its appearance could draw anything', async () => {
    const juan = issuedBy(await makeParty(NAMES.employee, pki.ca), pki.ca);
    await stillWarns(
      await secondSigner(
        base,
        juan,
        '<< /Type /Annot /Subtype /Widget /FT /Sig /T (Firma2) /Rect [72 650 400 720] /P 3 0 R /V 13 0 R /AP << /N 14 0 R >> >>',
      ),
      /can be seen/,
    );
  });

  it('a note over the text, a replaced page content, a changed form value: the warning stays', async () => {
    // An annotation added to the page.
    await stillWarns(
      appendUpdate(base, {
        3: '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Annots [5 0 R 12 0 R] >>',
        12: '<< /Type /Annot /Subtype /FreeText /Rect [72 690 400 720] /Contents (Resultado: POSITIVO) /DA (/Helv 12 Tf) >>',
      }),
      /not a signature field|has \/Contents|has \/DA/,
    );
    // The page's content replaced.
    await stillWarns(
      appendUpdate(base, { 4: streamObj('BT /F1 12 Tf 72 700 Td (Resultado: POSITIVO) Tj ET') }),
      /written again/,
    );
    // The page pointed at new content.
    await stillWarns(
      appendUpdate(base, {
        3: '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 12 0 R /Annots [5 0 R] >>',
        12: streamObj('BT (POSITIVO) Tj ET'),
      }),
      /\/Contents changed/,
    );
    // The first signature's own field given a picture.
    await stillWarns(
      appendUpdate(base, {
        5: '<< /Type /Annot /Subtype /Widget /FT /Sig /T (Firma1) /Rect [72 650 400 720] /P 3 0 R /V 6 0 R /AP << /N 12 0 R >> >>',
        12: streamObj('BT (APROBADO) Tj ET', '/Type /XObject /Subtype /Form /BBox [0 0 328 70]'),
      }),
      /written again/,
    );
    // Something that runs when the file opens.
    await stillWarns(
      appendUpdate(base, {
        1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /OpenAction 12 0 R >>',
        12: '<< /S /JavaScript /JS (app.alert(1)) >>',
      }),
      /gained \/OpenAction/,
    );
    // The form's appearance settings changed with the new field.
    await stillWarns(
      appendUpdate(base, {
        1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 /NeedAppearances true >> >>',
      }),
      /\/AcroForm gained \/NeedAppearances/,
    );
  });

  it('revocation data that is also drawn, or a /DSS that points at the page: the warning stays', async () => {
    // A /DSS "certificate" that is the page's content stream, rewritten.
    await stillWarns(
      appendUpdate(base, {
        1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 12 0 R >>',
        4: streamObj('BT (POSITIVO) Tj ET'),
        12: '<< /Certs [4 0 R] >>',
      }),
      /object 4, from before, written again as data/,
    );
    // A /DSS with something that isn't revocation data in it.
    await stillWarns(
      appendUpdate(base, {
        1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 12 0 R >>',
        12: '<< /Certs [13 0 R] /Annots [14 0 R] >>',
        13: dataObj(pki.ca.cert),
        14: '<< /Type /Annot /Subtype /FreeText /Rect [72 690 400 720] /Contents (POSITIVO) >>',
      }),
      /\/DSS has \/Annots/,
    );
  });

  it('an update that is not a well-formed incremental save keeps the warning', async () => {
    const good = appendUpdate(base, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 12 0 R >>',
      12: '<< /Certs [13 0 R] >>',
      13: dataObj(pki.ca.cert),
    });
    expect(whyNotOnlyLater(good, base.length)).toBeUndefined();
    // Bytes after it.
    await stillWarns(cat(good, enc.encode('% x\n4 0 obj\n(POSITIVO)\nendobj\n')), /./);
    // A /Prev that points elsewhere.
    await stillWarns(
      appendUpdate(
        base,
        { 1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 12 0 R >>', 12: '<< >>' },
        { prev: 9 },
      ),
      /\/Prev/,
    );
    // An object the table doesn't list.
    const s = bin(good);
    const extra = s.replace(
      '12 0 obj',
      '15 0 obj\n<< /Type /Annot /Subtype /FreeText /Contents (POSITIVO) >>\nendobj\n12 0 obj',
    );
    await stillWarns(
      Uint8Array.from(extra, (c) => c.charCodeAt(0)),
      /./,
    );
    // Only blank space, or a single stray byte.
    await stillWarns(cat(base, enc.encode('\n')), /blank/);
    await stillWarns(cat(base, enc.encode('x')), /./);
  });

  it('files without a cross-reference table (as most tests build them) keep the warning', async () => {
    const plain = await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] });
    const juan = issuedBy(await makeParty(NAMES.employee, pki.ca), pki.ca);
    const twice = await signSlot(
      cat(plain, enc.encode(`9 0 obj\n<< /Type /Sig ${SIG_SLOT} >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n`)),
      personCms(juan, { signingTime: SIGNED, certs: [juan.cert, pki.ca.cert] }),
    );
    expect(tones(await check(twice))).toEqual(['digital-not-whole', 'digital']);
  });
});

describe('revocation data in the file’s /DSS (long-term validation) counts like a list in the signature', () => {
  const REV = (p: Party): [number, Date][] => [[p.serial, new Date('2026-06-01Z')]];
  const person = async () => issuedBy(await makeParty(NAMES.person, pki.ca), pki.ca);
  const signedBy = (p: Party) => signedClassicPdf(p, { signingTime: SIGNED, certs: [p.cert, pki.ca.cert] });
  /** A /DSS added after the signature, holding `crls` (stream bodies) and `ocsps` in a /VRI entry. */
  const withDss = (base: Uint8Array, crls: string[], ocsps: string[] = []) => {
    const objs: Record<number, string> = {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 7 0 R >>',
    };
    const crlRefs = crls.map((body, i) => {
      objs[10 + i] = body;
      return `${10 + i} 0 R`;
    });
    const ocspRefs = ocsps.map((body, i) => {
      objs[30 + i] = body;
      return `${30 + i} 0 R`;
    });
    objs[7] = `<< /Type /DSS /CRLs [${crlRefs.join(' ')}] /VRI 8 0 R >>`;
    objs[8] = `<< /${'AB'.repeat(20)} << /CRL [${crlRefs.join(' ')}] /OCSP [${ocspRefs.join(' ')}] >> >>`;
    return appendUpdate(base, objs);
  };

  it('a list in the /DSS that has the signer revoked: firma electrónica, revoked', async () => {
    const p = await person();
    const pdf = withDss(await signedBy(p), [dataObj(await makeCrl(pki.ca, new Date('2026-12-01Z'), REV(p)))]);
    const r = await check(pdf);
    expect(r[0]).toMatchObject({ laterOnly: true, status: 'electronic', reason: 'revoked' });
    expect(r[0].revocation).toEqual({ kind: 'revoked', at: '2026-06-01T00:00:00Z', crlDate: '2026-12-01T00:00:00Z' });
  });

  it('compressed (FlateDecode), as Acrobat and most signing tools write it: read the same', async () => {
    const p = await person();
    const crl = await makeCrl(pki.ca, new Date('2026-12-01Z'), REV(p));
    const pdf = withDss(await signedBy(p), [streamObj(bin(zlib.deflateSync(crl)), '/Filter /FlateDecode')]);
    expect((await check(pdf))[0]).toMatchObject({ status: 'electronic', reason: 'revoked' });
  });

  it('a whole list in the /DSS, from after signing, that leaves it out: not revoked, and green', async () => {
    const p = await person();
    const r = await check(withDss(await signedBy(p), [dataObj(await makeCrl(pki.ca, new Date('2026-12-01Z')))]));
    expect(r[0]).toMatchObject({ status: 'digital', laterOnly: true });
    expect(r[0].revocation).toEqual({ kind: 'good', crlDate: '2026-12-01T00:00:00Z' });
    expect(tones(r)).toEqual(['digital-later']);
  });

  it('a /DSS list not signed by the certifier, or one this reader can’t decode, is not used', async () => {
    const p = await person();
    const other = issuedBy(await makeParty(NAMES.ca, pki.root, { ca: true }), pki.root);
    const forged = await crlWith(other, pki.ca.name, new Date('2026-12-01Z'), REV(p), []);
    const odd = streamObj('xx', '/Filter /LZWDecode');
    const r = await check(withDss(await signedBy(p), [dataObj(forged), odd]));
    expect(r[0]).toMatchObject({ status: 'digital', revocation: { kind: 'not-checked', ocsp: false } });
  });

  it('an OCSP answer in the /DSS is noted, not read', async () => {
    const p = await person();
    const r = await check(withDss(await signedBy(p), [], [dataObj(Uint8Array.of(0x30, 0))]));
    expect(r[0].revocation).toEqual({ kind: 'not-checked', ocsp: true });
  });

  it('the time stamp authority revoked on a /DSS list: its time stamp is not used', async () => {
    const tsa = issuedBy(await makeParty(NAMES.tsa, pki.ca, { timeStamping: true }), pki.ca);
    const p = await person();
    const base = await signedClassicPdf(p, {
      signingTime: SIGNED,
      certs: [p.cert, pki.ca.cert],
      tsa: { party: tsa, time: new Date('2026-11-30T14:05:00Z') },
    });
    expect((await check(base))[0].timestamp).toMatchObject({ traced: true });
    const r = await check(withDss(base, [dataObj(await makeCrl(pki.ca, new Date('2026-12-01Z'), REV(tsa)))]));
    expect(r[0].timestamp).toMatchObject({ traced: false, revoked: true });
  });
});

const cat = (...p: Uint8Array[]) => {
  const o = new Uint8Array(p.reduce((a, x) => a + x.length, 0));
  let i = 0;
  for (const x of p) {
    o.set(x, i);
    i += x.length;
  }
  return o;
};
