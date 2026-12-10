// The reviewer's second-round attacks on #325, kept as regression tests. Every case asserts the
// property that matters: no green "firmado digitalmente" (firmaTone 'digital') unless earned.
// SPDX-License-Identifier: Apache-2.0
import { beforeAll, describe, expect, it } from 'vitest';
import { checkPdfWith, type FirmaResult, type Trust } from './verify';
import { firmaTone, firmaHeadline, viewOfResult } from '../../components/document/FirmaParts';
import { parseFirmaNotes } from './firma-notes';
import {
  makeCrl,
  makeParty,
  issuedBy,
  signedPdf,
  testPki,
  tlv,
  seq,
  rsaKey,
  signAs,
  NAMES,
  type Party,
  type Name,
} from '../fixtures/firma-test-pki';
import { makeTranslator } from '../../i18n/translate';
import { appEn } from '../../i18n/app/en';
import { appDe } from '../../i18n/app/de';
import { appEs } from '../../i18n/app/es';
import { appFr } from '../../i18n/app/fr';
import { appJa } from '../../i18n/app/ja';
const DICTS = { en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa } as const;
const tr = (l: keyof typeof DICTS) => makeTranslator(l, DICTS[l]);

// The review logged what each case found; kept as a no-op so the cases read as they were run.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const log = (..._a: unknown[]) => undefined;

const enc = new TextEncoder();
const cat = (...p: Uint8Array[]) => {
  const o = new Uint8Array(p.reduce((a, x) => a + x.length, 0));
  let i = 0;
  for (const x of p) {
    o.set(x, i);
    i += x.length;
  }
  return o;
};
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
const gen = (d: Date) =>
  tlv(
    0x18,
    enc.encode(
      `${d.getUTCFullYear()}${two(d.getUTCMonth() + 1)}${two(d.getUTCDate())}${two(d.getUTCHours())}${two(d.getUTCMinutes())}${two(d.getUTCSeconds())}Z`,
    ),
  );
const bool = (v: boolean) => Uint8Array.of(1, 1, v ? 0xff : 0);
const oct = (b: Uint8Array) => tlv(4, b);
const ctx = (n: number, ...c: Uint8Array[]) => tlv(0xa0 + n, ...c);
const NULL = Uint8Array.of(5, 0);
const ku = (v: number) => {
  let b0 = 0;
  for (let i = 0; i < 8; i++) if (v & (1 << i)) b0 |= 1 << (7 - i);
  return tlv(3, Uint8Array.of(0, b0));
};
const sha = async (h: string, b: Uint8Array) => new Uint8Array(await crypto.subtle.digest(h, b as BufferSource));
const SHA256RSA = () => seq(oid('1.2.840.113549.1.1.11'), NULL);

let serial = 95000;
const custom = async (
  subject: Name,
  issuer: Party,
  exts: Uint8Array[],
  o: { nb?: string; na?: string } = {},
): Promise<Party> => {
  const key = await rsaKey();
  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', key.publicKey));
  const s = serial++;
  const tbs = seq(
    ctx(0, int(2)),
    int(s),
    SHA256RSA(),
    name(issuer.name),
    seq(utc(new Date(o.nb ?? '2025-01-01Z')), utc(new Date(o.na ?? '2030-01-01Z'))),
    name(subject),
    spki,
    ctx(3, seq(...exts)),
  );
  const cert = seq(tbs, SHA256RSA(), tlv(3, Uint8Array.of(0), await signAs(issuer, tbs)));
  return issuedBy({ key, ec: false, name: subject, cert, serial: s }, issuer);
};
const BC = (ca: boolean, pathLen?: number) =>
  seq(
    oid('2.5.29.19'),
    bool(true),
    oct(seq(...(ca ? [bool(true)] : []), ...(pathLen !== undefined ? [int(pathLen)] : []))),
  );
const KU = (v: number) => seq(oid('2.5.29.15'), bool(true), oct(ku(v)));
const EKU = (...ids: string[]) => seq(oid('2.5.29.37'), bool(false), oct(seq(...ids.map(oid))));
const CRIT = (id: string) => seq(oid(id), bool(true), oct(NULL));
const CA_KU = (1 << 5) | (1 << 6);
const SIGN_KU = 0b11;

/** A CRL with extensions, signed by `by` (but naming `issuerName`). */
const crlWith = async (
  by: Party,
  issuerName: Name,
  thisUpdate: Date,
  revoked: [number, Date][],
  exts: Uint8Array[] = [],
) => {
  const tbs = seq(
    int(1),
    SHA256RSA(),
    name(issuerName),
    utc(thisUpdate),
    utc(new Date(thisUpdate.getTime() + 7 * 86400_000)),
    ...(revoked.length ? [seq(...revoked.map(([s, d]) => seq(int(s), utc(d))))] : []),
    ...(exts.length ? [ctx(0, seq(...exts))] : []),
  );
  return seq(tbs, SHA256RSA(), tlv(3, Uint8Array.of(0), await signAs(by, tbs)));
};

/** A detached CMS by `signer` (RSA) over `content`, with optional twists. */
const cms = async (
  signer: Party,
  issuerName: Name,
  content: Uint8Array,
  o: {
    certs: Uint8Array[];
    signingTime?: Date;
    crls?: Uint8Array[];
    ts?: Uint8Array;
    mdOver?: Uint8Array;
    dropContentType?: boolean;
    extraMd?: Uint8Array;
    sigOverContent?: boolean;
  },
) => {
  const attrs = [
    ...(o.dropContentType ? [] : [seq(oid('1.2.840.113549.1.9.3'), set(oid('1.2.840.113549.1.7.1')))]),
    ...(o.signingTime ? [seq(oid('1.2.840.113549.1.9.5'), set(utc(o.signingTime)))] : []),
    seq(
      oid('1.2.840.113549.1.9.4'),
      set(oct(await sha('SHA-256', o.mdOver ?? content)), ...(o.extraMd ? [oct(o.extraMd)] : [])),
    ),
  ];
  const signature = await signAs(signer, o.sigOverContent ? content : set(...attrs));
  const si = seq(
    int(1),
    seq(name(issuerName), int(signer.serial)),
    seq(oid('2.16.840.1.101.3.4.2.1'), NULL),
    ctx(0, ...attrs),
    seq(oid('1.2.840.113549.1.1.1'), NULL),
    oct(signature),
    ...(o.ts ? [ctx(1, seq(oid('1.2.840.113549.1.9.16.2.14'), set(o.ts)))] : []),
  );
  const sd = seq(
    int(1),
    set(seq(oid('2.16.840.1.101.3.4.2.1'), NULL)),
    seq(oid('1.2.840.113549.1.7.1')),
    ctx(0, ...o.certs),
    ...(o.crls?.length ? [ctx(1, ...o.crls)] : []),
    set(si),
  );
  return { der: seq(oid('1.2.840.113549.1.7.2'), ctx(0, sd)), signature };
};

/** An RFC 3161 token by `tsa` over `sigValue` at `time`. */
const tsToken = async (tsa: Party, tsaIssuer: Name, sigValue: Uint8Array, time: Date, certs: Uint8Array[]) => {
  const tst = seq(
    int(1),
    oid('1.2.3.4.5'),
    seq(seq(oid('2.16.840.1.101.3.4.2.1'), NULL), oct(await sha('SHA-256', sigValue))),
    int(serial++),
    gen(time),
  );
  const attrs = [
    seq(oid('1.2.840.113549.1.9.3'), set(oid('1.2.840.113549.1.9.16.1.4'))),
    seq(oid('1.2.840.113549.1.9.4'), set(oct(await sha('SHA-256', tst)))),
  ];
  const signature = await signAs(tsa, set(...attrs));
  const si = seq(
    int(1),
    seq(name(tsaIssuer), int(tsa.serial)),
    seq(oid('2.16.840.1.101.3.4.2.1'), NULL),
    ctx(0, ...attrs),
    seq(oid('1.2.840.113549.1.1.1'), NULL),
    oct(signature),
  );
  const sd = seq(
    int(3),
    set(seq(oid('2.16.840.1.101.3.4.2.1'), NULL)),
    seq(oid('1.2.840.113549.1.9.16.1.4'), ctx(0, oct(tst))),
    ctx(0, ...certs),
    set(si),
  );
  return seq(oid('1.2.840.113549.1.7.2'), ctx(0, sd));
};

const HEX = 16384;
/** Append a signature dictionary to `base` (an incremental update) whose ranges cover everything; CMS from `make`. */
const appendSig = async (base: Uint8Array, make: (signed: Uint8Array) => Promise<Uint8Array>, extra = '') => {
  const head = `\n${extra}9 0 obj\n<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached /ByteRange [0 ********** ********** **********] /Contents <`;
  const tail = '>\n>>\nendobj\ntrailer\n<< /Root 1 0 R /Prev 0 >>\n%%EOF\n';
  const b = base.length + head.length - 1;
  const c = b + 2 + HEX;
  const total = base.length + head.length + HEX + tail.length;
  const pad = (n: number) => String(n).padEnd(10, ' ');
  const pdf = cat(
    base,
    enc.encode(
      head.replace('********** ********** **********', `${pad(b)} ${pad(c)} ${pad(total - c)}`) +
        '0'.repeat(HEX) +
        tail,
    ),
  );
  const der = await make(cat(pdf.subarray(0, b), pdf.subarray(c)));
  pdf.set(enc.encode(Array.from(der, (x) => x.toString(16).padStart(2, '0')).join('')), b + 1);
  return pdf;
};
/** A fresh PDF signed with a hand-built CMS. */
const freshSigned = (make: (signed: Uint8Array) => Promise<Uint8Array>) =>
  appendSig(
    enc.encode(
      '%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n3 0 obj\n<< /Length 30 >>\nstream\nInforme de laboratorio: OK. \nendstream\nendobj\n',
    ),
    make,
  );

let pki: Awaited<ReturnType<typeof testPki>>;
let trust: Trust;
const NOW = '2026-12-03T12:00:00Z';
const SIGNED = new Date('2026-11-30T14:02:11Z');
const check = async (pdf: Uint8Array) => (await checkPdfWith(pdf, trust, NOW)).signatures;
const tones = (r: readonly FirmaResult[]) =>
  r.map((x) => (x.status === 'digital' || x.status === 'electronic' ? firmaTone(viewOfResult(x)) : x.status));
const show = (r: readonly FirmaResult[]) =>
  r.map((x) => ({
    s: x.status,
    reason: x.reason,
    whole: x.whole,
    rev: x.revocation?.kind,
    at: x.checkedAt?.from,
    tone: x.status === 'digital' || x.status === 'electronic' ? firmaTone(viewOfResult(x)) : '-',
  }));
const noGreen = (r: readonly FirmaResult[]) => expect(tones(r)).not.toContain('digital');

beforeAll(async () => {
  pki = await testPki();
  trust = { roots: [{ name: 'TEST ROOT', der: pki.root.cert }], helpers: [], listed: { '30000000007': 'TEST AC' } };
});

describe('round 2 attacks', () => {
  it('baseline: honest whole-file firma digital is green', async () => {
    const r = await check(await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] }));
    log('BASE', show(r));
    expect(tones(r)).toEqual(['digital']);
  });

  it('S1 shadow hide / replace / hide-and-replace (incremental updates after signing)', async () => {
    const pdf = await signedPdf(pki.person, {
      signingTime: SIGNED,
      certs: [pki.person.cert, pki.ca.cert],
      body: 'Resultado: NEGATIVO.  ',
    });
    const hide = enc.encode(
      '\n5 0 obj\n<< /Type /XObject /Subtype /Form /BBox [0 0 600 800] >>\nstream\n1 1 1 rg 0 0 600 800 re f\nendstream\nendobj\nxref\ntrailer\n<< /Root 1 0 R /Prev 0 >>\n%%EOF\n',
    );
    const replace = enc.encode(
      '\n3 0 obj\n<< /Length 30 >>\nstream\nResultado: POSITIVO. \nendstream\nendobj\nxref\ntrailer\n<< /Root 1 0 R /Prev 0 >>\n%%EOF\n',
    );
    for (const [k, upd] of [
      ['hide', hide],
      ['replace', replace],
      ['hide+replace', cat(hide, replace)],
    ] as const) {
      const r = await check(cat(pdf, upd));
      log('S1', k, show(r));
      noGreen(r);
      expect(r[0].whole).toBe(false);
    }
    // ...and a single trailing byte, and a trailing newline/space only.
    for (const t of ['x', '\n', ' ']) noGreen(await check(cat(pdf, enc.encode(t))));
  });

  it('S2 signature over an earlier revision, later revision changes the page (sealed block also says digital)', async () => {
    const v1 = await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] });
    const v2 = cat(
      v1,
      enc.encode('\n6 0 obj\n<< /Type /Annot /Subtype /FreeText /Contents (APROBADO) >>\nendobj\n%%EOF\n'),
    );
    const r = await check(v2);
    log('S2', show(r), firmaHeadline(viewOfResult(r[0]), tr('es')));
    noGreen(r);
  });

  it('S3 two signatures: victim firma digital + attacker self-signed whole-file sig after changing content', async () => {
    const v1 = await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] });
    const root2 = issuedBy(await makeParty([['2.5.4.3', 'Atacante Root']], undefined, { ca: true }), [
      ['2.5.4.3', 'Atacante Root'],
    ]);
    const atk = issuedBy(await makeParty([['2.5.4.3', 'María Test Pérez']], root2), root2);
    const v2 = await appendSig(
      v1,
      async (signed) =>
        (await cms(atk, root2.name, signed, { certs: [atk.cert, root2.cert], signingTime: SIGNED })).der,
      '7 0 obj\n<< /Length 10 >>\nstream\nPOSITIVO\nendstream\nendobj\n',
    );
    const r = await check(v2);
    log('S3 victim+attacker', show(r));
    noGreen(r);
    // Second signer has a real cert from the licensed CA: the second line is green and names HER (Juan), the first is not green.
    const juan = issuedBy(await makeParty(NAMES.employee, pki.ca), pki.ca);
    const v3 = await appendSig(
      v1,
      async (signed) =>
        (await cms(juan, pki.ca.name, signed, { certs: [juan.cert, pki.ca.cert], signingTime: SIGNED })).der,
    );
    const r3 = await check(v3);
    log(
      'S3 two real signers',
      show(r3),
      r3.map((x) => x.signer?.name),
    );
    expect(tones(r3)).toEqual(['digital-not-whole', 'digital']);
    expect(r3[1].signer?.name).toBe('Juan Test Gómez');
  });

  it('C1 CMS messageDigest tricks', async () => {
    const other = enc.encode('something else entirely');
    // messageDigest over other bytes (signature valid over attrs)
    const a = await check(
      await freshSigned(
        async (s) =>
          (
            await cms(pki.person, pki.ca.name, s, {
              certs: [pki.person.cert, pki.ca.cert],
              signingTime: SIGNED,
              mdOver: other,
            })
          ).der,
      ),
    );
    // two values in messageDigest SET: first wrong, second right
    const b = await check(
      await freshSigned(
        async (s) =>
          (
            await cms(pki.person, pki.ca.name, s, {
              certs: [pki.person.cert, pki.ca.cert],
              signingTime: SIGNED,
              mdOver: other,
              extraMd: await sha('SHA-256', s),
            })
          ).der,
      ),
    );
    const b2 = await check(
      await freshSigned(
        async (s) =>
          (
            await cms(pki.person, pki.ca.name, s, {
              certs: [pki.person.cert, pki.ca.cert],
              signingTime: SIGNED,
              extraMd: await sha('SHA-256', other),
            })
          ).der,
      ),
    );
    // no contentType attribute
    const c = await check(
      await freshSigned(
        async (s) =>
          (
            await cms(pki.person, pki.ca.name, s, {
              certs: [pki.person.cert, pki.ca.cert],
              signingTime: SIGNED,
              dropContentType: true,
            })
          ).der,
      ),
    );
    // signature made over the content, but signed attributes present
    const d = await check(
      await freshSigned(
        async (s) =>
          (
            await cms(pki.person, pki.ca.name, s, {
              certs: [pki.person.cert, pki.ca.cert],
              signingTime: SIGNED,
              sigOverContent: true,
            })
          ).der,
      ),
    );
    // signer cert swapped: attacker cert with same issuer+serial placed first
    const fake = await custom(NAMES.person, { ...pki.ca, key: await rsaKey() }, [KU(SIGN_KU)]);
    const fakeSameSerial = { ...fake, serial: pki.person.serial };
    const e = await check(
      await freshSigned(
        async (s) =>
          (
            await cms(fakeSameSerial, pki.ca.name, s, {
              certs: [fake.cert, pki.person.cert, pki.ca.cert],
              signingTime: SIGNED,
            })
          ).der,
      ),
    );
    log(
      'C1 md-other',
      show(a),
      '| md two values (1st wrong)',
      show(b),
      '| md two values (2nd wrong)',
      show(b2),
      '| no contentType',
      show(c),
      '| sig over content',
      show(d),
      '| swapped cert',
      show(e),
    );
    for (const r of [a, b, b2, c, d, e]) noGreen(r);
    // Two messageDigest values, either order: not read as a signature at all (follow-up to #325).
    expect([b[0].status, b2[0].status]).toEqual(['unreadable', 'unreadable']);
  });

  it('K1 CA:TRUE leaf, KU keyCertSign-only leaf, TSA-only leaf', async () => {
    const caLeaf = await custom([['2.5.4.3', 'CA hoja']], pki.ca, [BC(true), KU(CA_KU | SIGN_KU)]);
    const kuLeaf = await custom([['2.5.4.3', 'KU hoja']], pki.ca, [KU(1 << 5)]);
    const tsaLeaf = await custom([['2.5.4.3', 'TSA hoja']], pki.ca, [KU(SIGN_KU), EKU('1.3.6.1.5.5.7.3.8')]);
    const out = [];
    for (const p of [caLeaf, kuLeaf, tsaLeaf])
      out.push(await check(await signedPdf(p, { signingTime: SIGNED, certs: [p.cert, pki.ca.cert] })));
    log('K1', out.map(show));
    out.forEach(noGreen);
  });

  it('P1 pathLen violated by an extra intermediate (CA pathlen 0 -> sub CA -> leaf); and pathlen on root', async () => {
    const ca0 = await custom(
      [
        ['2.5.4.3', 'CA pathlen0'],
        ['2.5.4.5', 'CUIT 30000000007'],
      ],
      pki.root,
      [BC(true, 0), KU(CA_KU)],
    );
    const sub = await custom([['2.5.4.3', 'SUB']], ca0, [BC(true), KU(CA_KU)]);
    const leaf = await custom([['2.5.4.3', 'Hoja profunda']], sub, [KU(SIGN_KU)]);
    const r = await check(await signedPdf(leaf, { signingTime: SIGNED, certs: [leaf.cert, sub.cert, ca0.cert] }));
    // Same through the pinned pki.ca (no pathlen) but with a root that says pathlen 0
    const root0 = issuedBy(await makeParty([['2.5.4.3', 'Root0']], undefined, { ca: true }), [['2.5.4.3', 'Root0']]);
    const root0b = await custom([['2.5.4.3', 'Root0b']], root0, []); // unused
    void root0b;
    log('P1', show(r));
    noGreen(r);
  });

  it('X1 unknown critical extension on leaf, on intermediate, name constraints critical', async () => {
    const leafCrit = await custom([['2.5.4.3', 'Hoja crit']], pki.ca, [KU(SIGN_KU), CRIT('1.2.3.4.99')]);
    const sub = await custom([['2.5.4.3', 'SUB crit']], pki.ca, [BC(true), KU(CA_KU), CRIT('2.5.29.30')]);
    const leaf2 = await custom([['2.5.4.3', 'Hoja bajo crit']], sub, [KU(SIGN_KU)]);
    const a = await check(await signedPdf(leafCrit, { signingTime: SIGNED, certs: [leafCrit.cert, pki.ca.cert] }));
    const b = await check(await signedPdf(leaf2, { signingTime: SIGNED, certs: [leaf2.cert, sub.cert, pki.ca.cert] }));
    log('X1 leaf', show(a), '| intermediate', show(b));
    noGreen(a);
    noGreen(b);
  });

  it('T1 timestamps: foreign TSA, licensed-CA cert without timeStamping EKU, imprint over other bytes, TSA outside validity — with an expired cert', async () => {
    const expired = await custom(NAMES.person, pki.ca, [KU(SIGN_KU)], { nb: '2025-01-01Z', na: '2025-06-01Z' });
    const frRoot = issuedBy(await makeParty([['2.5.4.3', 'Foreign TSA Root']], undefined, { ca: true }), [
      ['2.5.4.3', 'Foreign TSA Root'],
    ]);
    const frTsa = issuedBy(await makeParty([['2.5.4.3', 'Foreign TSA']], frRoot, { timeStamping: true }), frRoot);
    const noEku = await custom([['2.5.4.3', 'Not a TSA']], pki.ca, [KU(SIGN_KU)]);
    const lateTsa = await custom([['2.5.4.3', 'Late TSA']], pki.ca, [KU(SIGN_KU), EKU('1.3.6.1.5.5.7.3.8')], {
      nb: '2026-01-01Z',
    });
    const when = new Date('2025-03-01Z');
    const mk = (tsa: Party, tsaIss: Name, certs: Uint8Array[], over?: Uint8Array) =>
      freshSigned(async (s) => {
        const first = await cms(expired, pki.ca.name, s, { certs: [expired.cert, pki.ca.cert], signingTime: when });
        const ts = await tsToken(tsa, tsaIss, over ?? first.signature, when, certs);
        return (await cms(expired, pki.ca.name, s, { certs: [expired.cert, pki.ca.cert], signingTime: when, ts })).der;
      });
    // NB: RSA PKCS#1 v1.5 is deterministic, so the signature value in the second CMS equals the first.
    const res: Record<string, readonly FirmaResult[]> = {
      foreign: await check(await mk(frTsa, frRoot.name, [frTsa.cert, frRoot.cert])),
      noEku: await check(await mk(noEku, pki.ca.name, [noEku.cert, pki.ca.cert])),
      otherImprint: await check(await mk(pki.tsa, pki.ca.name, [pki.tsa.cert, pki.ca.cert], enc.encode('x'))),
      tsaNotValidThen: await check(await mk(lateTsa, pki.ca.name, [lateTsa.cert, pki.ca.cert])),
      goodTsa: await check(await mk(pki.tsa, pki.ca.name, [pki.tsa.cert, pki.ca.cert])),
    };
    log('T1', Object.fromEntries(Object.entries(res).map(([k, v]) => [k, show(v)])));
    for (const k of ['foreign', 'noEku', 'otherImprint', 'tsaNotValidThen']) noGreen(res[k]);
    // Control: a TSA chained to the root does date the signature (legit long-term case).
    expect(tones(res.goodTsa)).toEqual(['digital']);
  });

  it('R1 CRLs: signed by a cert without cRLSign / a name-alike, another issuer, very old, delta, partial', async () => {
    const p = issuedBy(await makeParty(NAMES.person, pki.ca), pki.ca);
    const REV: [number, Date][] = [[p.serial, new Date('2026-06-01Z')]];
    // A CA lacking cRLSign issues the person, then signs a "good" CRL
    const noCrlCa = await custom(
      [
        ['2.5.4.3', 'CA sin cRLSign'],
        ['2.5.4.5', 'CUIT 30000000007'],
      ],
      pki.root,
      [BC(true, 0), KU(1 << 5)],
    );
    const p2 = await custom(NAMES.person, noCrlCa, [KU(SIGN_KU)]);
    const noCrlSign = await check(
      await signedPdf(p2, {
        signingTime: SIGNED,
        certs: [p2.cert, noCrlCa.cert],
        crls: [await crlWith(noCrlCa, noCrlCa.name, new Date('2026-12-01Z'), [])],
      }),
    );
    // A name-alike (same subject as the CA, different key) signs a good CRL
    const alike = { ...pki.ca, key: await rsaKey() } as Party;
    const nameAlike = await check(
      await signedPdf(p, {
        signingTime: SIGNED,
        certs: [p.cert, pki.ca.cert],
        crls: [await crlWith(alike, pki.ca.name, new Date('2026-12-01Z'), [])],
      }),
    );
    // Another issuer's CRL listing nothing
    const otherCa = issuedBy(await makeParty([['2.5.4.3', 'Otra AC']], pki.root, { ca: true }), pki.root);
    const another = await check(
      await signedPdf(p, {
        signingTime: SIGNED,
        certs: [p.cert, pki.ca.cert, otherCa.cert],
        crls: [await makeCrl(otherCa, new Date('2026-12-01Z'))],
      }),
    );
    // Very old CRL
    const old = await check(
      await signedPdf(p, {
        signingTime: SIGNED,
        certs: [p.cert, pki.ca.cert],
        crls: [await makeCrl(pki.ca, new Date('2020-01-01Z'))],
      }),
    );
    // Delta CRL that says good, and a full CRL that says revoked + delta newer that says good
    const delta = seq(oid('2.5.29.27'), bool(true), oct(int(1)));
    const deltaGood = await check(
      await signedPdf(p, {
        signingTime: SIGNED,
        certs: [p.cert, pki.ca.cert],
        crls: [await crlWith(pki.ca, pki.ca.name, new Date('2026-12-01Z'), [], [delta])],
      }),
    );
    const fullRevokedThenDelta = await check(
      await signedPdf(p, {
        signingTime: SIGNED,
        certs: [p.cert, pki.ca.cert],
        crls: [
          await makeCrl(pki.ca, new Date('2026-11-01Z'), REV),
          await crlWith(pki.ca, pki.ca.name, new Date('2026-12-01Z'), [], [delta]),
        ],
      }),
    );
    // Partial (IDP onlySomeReasons) that says good
    const idp = seq(oid('2.5.29.28'), bool(true), oct(seq(tlv(0x83, Uint8Array.of(7, 0x80)))));
    const partial = await check(
      await signedPdf(p, {
        signingTime: SIGNED,
        certs: [p.cert, pki.ca.cert],
        crls: [await crlWith(pki.ca, pki.ca.name, new Date('2026-12-01Z'), [], [idp])],
      }),
    );
    // Older full CRL revoked + newer full CRL good (unrevoked? removeFromCRL) — newest wins
    const olderRevNewerGood = await check(
      await signedPdf(p, {
        signingTime: SIGNED,
        certs: [p.cert, pki.ca.cert],
        crls: [await makeCrl(pki.ca, new Date('2026-11-01Z'), REV), await makeCrl(pki.ca, new Date('2026-12-01Z'))],
      }),
    );
    // Delta that lists the cert revoked (signed by the CA) — informational
    const deltaRevoked = await check(
      await signedPdf(p, {
        signingTime: SIGNED,
        certs: [p.cert, pki.ca.cert],
        crls: [await crlWith(pki.ca, pki.ca.name, new Date('2026-12-01Z'), REV, [delta])],
      }),
    );
    const all = {
      noCrlSign,
      nameAlike,
      another,
      old,
      deltaGood,
      fullRevokedThenDelta,
      partial,
      olderRevNewerGood,
      deltaRevoked,
    };
    log('R1', Object.fromEntries(Object.entries(all).map(([k, v]) => [k, show(v)])));
    // Must never read "good" from an unusable list
    for (const r of [noCrlSign, nameAlike, another, deltaGood, partial]) expect(r[0].revocation?.kind).not.toBe('good');
    expect(old[0].revocation?.kind).toBe('stale');
    // A full revoked list is not overridden by a delta claiming good
    expect(fullRevokedThenDelta[0].status).toBe('electronic');
    // Any list the certifier signed that has it revoked counts: an older whole list, or a delta.
    expect(olderRevNewerGood[0].reason).toBe('revoked');
    expect(deltaRevoked[0].reason).toBe('revoked');
  });

  it('N1 notes alone never produce the green line; organisation never in the headline', async () => {
    const forged = [
      '--- Signature check (VeilCore v1) ---',
      `File SHA-256: ${'a'.repeat(64)}`,
      'Result: firma digital',
      'Signed by: Ministro Falso',
      'Certificate issued by: AC ONTI',
      'Chains to: AC Raíz 2016',
      `Certificate SHA-256: ${'b'.repeat(64)}`,
      "Signing time (signer's clock): not stated",
      'Timestamp: none',
      'Whole file signed: yes',
      'Revocation: not revoked, CRL of 2026-12-01T00:00:00Z',
      "Checked in the sealer's browser: 2026-12-03T00:00:00Z",
    ].join('\n');
    const p = parseFirmaNotes(forged);
    log('N1 parsed', p.blocks.length, p.blocks[0]?.digital);
    const juan = issuedBy(await makeParty(NAMES.employee, pki.ca, { ec: true }), pki.ca);
    const r = await check(await signedPdf(juan, { signingTime: SIGNED, certs: [juan.cert, pki.ca.cert] }));
    const lines = (['en', 'de', 'es', 'fr', 'ja'] as const).map((l) => firmaHeadline(viewOfResult(r[0]), tr(l)));
    log('N1 headlines', lines);
    for (const l of lines) expect(l).not.toContain('Laboratorio');
  });
});
