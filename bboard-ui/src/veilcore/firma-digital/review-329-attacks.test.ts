// The security review of #329: updates after a signature that change what is seen or printed,
// yet passed updates.ts as "only signatures, time stamps or revocation data". Each must keep the
// warning (firmaTone 'digital-not-whole'), never green. Cases A-E are the reviewer's; the rest
// are the same classes tried other ways (shadow hide-and-replace, Mainka et al., NDSS 2021).
// SPDX-License-Identifier: Apache-2.0
import zlib from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { checkPdfWith, type FirmaResult, type Trust } from './verify';
import { dssRevocationData, whyNotOnlyLater } from './updates';
import { firmaTone, viewOfResult } from '../../components/document/FirmaParts';
import {
  SIG_SLOT,
  appendUpdate,
  classicPdf,
  latin1Bytes,
  personCms,
  signSlot,
  streamObj,
  testPki,
} from '../fixtures/firma-test-pki';

let pki: Awaited<ReturnType<typeof testPki>>;
let trust: Trust;
const NOW = '2026-12-03T12:00:00Z';
const SIGNED = new Date('2026-11-30T14:02:11Z');
const tones = (r: readonly FirmaResult[]) =>
  r.map((x) => (x.status === 'digital' || x.status === 'electronic' ? firmaTone(viewOfResult(x)) : x.status));
const check = async (pdf: Uint8Array) => (await checkPdfWith(pdf, trust, NOW)).signatures;
const text = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join('');
const POSITIVO = '1 1 1 rg 70 690 300 30 re f 0 0 0 rg BT /F1 12 Tf 72 700 Td (Resultado: POSITIVO) Tj ET';
const FORM = '/Type /XObject /Subtype /Form /BBox [0 0 330 30]';

beforeAll(async () => {
  pki = await testPki();
  trust = { roots: [{ name: 'TEST ROOT', der: pki.root.cert }], helpers: [], listed: { '30000000007': 'TEST AC' } };
});

const sign = (pdf: Uint8Array) =>
  signSlot(pdf, personCms(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] }));

/** A one-page file the attacker prepares and the victim signs. `extra` adds or replaces objects. */
const prepared = (page: string, extra: Record<number, string> = {}, size?: number) => {
  let pdf = classicPdf({
    1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> >>',
    2: '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    3: page,
    4: streamObj('BT /F1 12 Tf 72 700 Td (Resultado: NEGATIVO) Tj ET'),
    5: '<< /Type /Annot /Subtype /Widget /FT /Sig /T (Firma1) /Rect [0 0 0 0] /F 132 /P 3 0 R /V 6 0 R >>',
    6: `<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached ${SIG_SLOT} /M (D:20261130140211Z) >>`,
    ...extra,
  });
  if (size !== undefined)
    pdf = latin1Bytes(text(pdf).replace(/\/Size \d+/, (m) => `/Size ${size}`.padEnd(m.length, ' ')));
  return sign(pdf);
};
const PAGE = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Annots [5 0 R] >>';

/** The update must be refused for `why`, and the first signature must keep the warning. */
const stillWarns = async (base: Uint8Array, attacked: Uint8Array, why: RegExp) => {
  expect(tones(await check(base))).toEqual(['digital']);
  expect(whyNotOnlyLater(attacked, base.length)).toMatch(why);
  const r = await check(attacked);
  expect(r[0]).toMatchObject({ status: 'digital', whole: false });
  expect(r[0].laterOnly).toBeUndefined();
  expect(tones(r)).toEqual(['digital-not-whole']);
};

/** A new signature field (12) on the page, with flags `f`, area `rect` and appearance 13 drawing `draw`. */
const newField = (base: Uint8Array, f: number, rect: string, draw = POSITIVO, ap = FORM) =>
  appendUpdate(base, {
    1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R 12 0 R] /SigFlags 3 >> >>',
    3: '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Annots [5 0 R 12 0 R] >>',
    12: `<< /Type /Annot /Subtype /Widget /FT /Sig /T (F2) /Rect ${rect} /F ${f} /P 3 0 R /AP << /N 13 0 R >> >>`,
    13: streamObj(draw, ap),
  });

describe('shadow attacks: an object the signed version already refers to, filled in later', () => {
  it('A: the page draws a missing object; the update adds it as a /DSS "certificate"', async () => {
    const base = await prepared(
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents [4 0 R 99 0 R] /Annots [5 0 R] >>',
    );
    const attacked = appendUpdate(base, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 12 0 R >>',
      12: '<< /Certs [99 0 R] >>',
      99: streamObj(POSITIVO),
    });
    await stillWarns(base, attacked, /object 99, from before, written again as data/);
  });

  it('B: a missing /Annots entry filled by a FreeText, reached as a hidden widget’s appearance', async () => {
    const base = await prepared(
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Annots [5 0 R 99 0 R] >>',
    );
    const attacked = appendUpdate(base, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R 12 0 R] /SigFlags 3 >> >>',
      12: '<< /Type /Annot /Subtype /Widget /FT /Sig /T (F2) /Rect [0 0 0 0] /F 2 /AP << /N 99 0 R >> >>',
      99: '<< /Type /Annot /Subtype /FreeText /Rect [72 690 400 720] /Contents (Resultado: POSITIVO) /DA (/Helv 12 Tf) >>',
    });
    await stillWarns(base, attacked, /object 99, from before, written again as appearance/);
  });

  it('C: an object the signed table lists above /Size, written again as "new" revocation data', async () => {
    const base = await prepared(
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 99 0 R /Annots [5 0 R] >>',
      { 4: '<< >>', 99: streamObj('BT /F1 12 Tf 72 700 Td (Resultado: NEGATIVO) Tj ET') },
      7,
    );
    const attacked = appendUpdate(base, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 120 0 R >>',
      120: '<< /Certs [99 0 R] >>',
      99: streamObj('BT /F1 12 Tf 72 700 Td (Resultado: POSITIVO) Tj ET'),
    });
    await stillWarns(base, attacked, /object 99, from before, written again/);
  });

  it('a number the signed table lists, though nothing refers to it, is not new either', async () => {
    const listed = await prepared(PAGE, { 98: '<< >>' });
    const attacked = appendUpdate(listed, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 120 0 R >>',
      120: '<< /Certs [98 0 R] >>',
      98: streamObj('x'),
    });
    await stillWarns(listed, attacked, /object 98, from before, written again/);
  });

  it('a dangling reference anywhere in the signed bytes counts, not only in a page', async () => {
    // The catalog names 99 under a key nothing reads today; filling it later is still refused.
    const base = await prepared(PAGE, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /PieceInfo << /X 99 0 R >> >>',
    });
    const attacked = appendUpdate(base, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /PieceInfo << /X 99 0 R >> /DSS 12 0 R >>',
      12: '<< /Certs [99 0 R] >>',
      99: streamObj('x'),
    });
    await stillWarns(base, attacked, /object 99, from before, written again/);
  });

  it('a reference left dangling by an earlier update after the signature counts too', async () => {
    const base = await prepared(PAGE);
    // Update 1, a /DSS whose list names 30, which isn't written: nothing draws it, so it passes.
    const one = appendUpdate(base, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 12 0 R >>',
      12: '<< /Certs [13 0 R] /CRLs [30 0 R] >>',
      13: streamObj('x'),
    });
    expect(whyNotOnlyLater(one, base.length)).toBeUndefined();
    // Update 2 fills 30 in: it was mentioned before, so it isn't new.
    const two = appendUpdate(one, {
      12: '<< /Certs [13 0 R] /CRLs [30 0 R] >>',
      30: streamObj('y'),
    });
    expect(whyNotOnlyLater(two, base.length)).toMatch(/object 30, from before, written again/);
  });
});

describe('a new signature field must be neither shown nor printed (ISO 32000-1 12.5.3)', () => {
  it('D: NoView with Print and an area: it prints over the text', async () => {
    const base = await prepared(PAGE);
    await stillWarns(base, newField(base, 36, '[70 690 400 720]'), /can be seen or printed/);
  });

  it('NoView with ToggleNoView, Invisible, Print or no flags at all: the warning stays', async () => {
    const base = await prepared(PAGE);
    for (const f of [32, 32 + 256, 1, 1 + 4, 4, 0, 128])
      await stillWarns(base, newField(base, f, '[70 690 400 720]'), /can be seen or printed/);
  });

  it('Hidden, or a /Rect with no area: green (the control)', async () => {
    const base = await prepared(PAGE);
    for (const [f, rect] of [
      [2, '[70 690 400 720]'],
      [2 + 4 + 32, '[70 690 400 720]'],
      [132, '[0 0 0 0]'],
      [4, '[70 690 70 720]'],
    ] as const) {
      const pdf = newField(base, f, rect);
      expect(whyNotOnlyLater(pdf, base.length)).toBeUndefined();
      expect(tones(await check(pdf))).toEqual(['digital']);
    }
  });

  it('an appearance that is not a form XObject, or /AP with something else in it', async () => {
    const base = await prepared(PAGE);
    await stillWarns(base, newField(base, 2, '[0 0 0 0]', POSITIVO, ''), /not a form XObject/);
    await stillWarns(base, newField(base, 2, '[0 0 0 0]', POSITIVO, '/Type /XObject /Subtype /Image'), /not a form/);
    const notStream = appendUpdate(base, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R 12 0 R] /SigFlags 3 >> >>',
      3: '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Annots [5 0 R 12 0 R] >>',
      12: '<< /Type /Annot /Subtype /Widget /FT /Sig /T (F2) /Rect [0 0 0 0] /F 2 /P 3 0 R /AP << /N 13 0 R /X 13 0 R >> >>',
      13: streamObj('', FORM),
    });
    await stillWarns(base, notStream, /\/AP has \/X/);
  });

  it('an appearance that pulls in an annotation, or revocation data that is a form', async () => {
    const base = await prepared(PAGE);
    const annotInside = appendUpdate(base, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R 12 0 R] /SigFlags 3 >> >>',
      3: '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Annots [5 0 R 12 0 R] >>',
      12: '<< /Type /Annot /Subtype /Widget /FT /Sig /T (F2) /Rect [0 0 0 0] /F 2 /P 3 0 R /AP << /N 13 0 R >> >>',
      13: streamObj('', `${FORM} /Resources << /X 14 0 R >>`),
      14: '<< /Type /Annot /Subtype /FreeText /Rect [72 690 400 720] /Contents (POSITIVO) >>',
    });
    await stillWarns(base, annotInside, /part of an appearance is a \/Annot/);
    const formAsData = appendUpdate(base, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 12 0 R >>',
      12: '<< /Certs [13 0 R] >>',
      13: streamObj(POSITIVO, FORM),
    });
    await stillWarns(base, formAsData, /revocation data has \/Type/);
  });
});

describe('the reader stays fast and bounded', () => {
  it('E: a very long number is refused at once, not read with a slow pattern', () => {
    const head = latin1Bytes(
      '%PDF-1.7\nxref\n0 1\n0000000000 65535 f\r\ntrailer\n<< /Size 1 >>\nstartxref\n9\n%%EOF\n',
    );
    for (const n of [20_000, 100_000]) {
      const upd = latin1Bytes(`1 0 obj\n${'1'.repeat(n)}x\nendobj\n`);
      const pdf = new Uint8Array(head.length + upd.length);
      pdf.set(head);
      pdf.set(upd, head.length);
      const t = performance.now();
      expect(whyNotOnlyLater(pdf, head.length)).toBe('a token too long');
      expect(performance.now() - t).toBeLessThan(250);
    }
  });

  it('the /DSS lists are read up to 16 MB in all, however many there are', async () => {
    const big = zlib.deflateSync(Buffer.alloc(3_900_000));
    const bin = Array.from(big, (c) => String.fromCharCode(c)).join('');
    const objs: Record<number, string> = {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 7 0 R >>',
      7: `<< /CRLs [${[10, 11, 12, 13, 14, 15].map((n) => `${n} 0 R`).join(' ')}] >>`,
    };
    for (let n = 10; n <= 15; n++) objs[n] = streamObj(bin, '/Filter /FlateDecode');
    const pdf = appendUpdate(await prepared(PAGE), objs);
    const d = await dssRevocationData(pdf);
    expect(d.crls.length).toBe(4);
    expect(d.crls.reduce((a, c) => a + c.length, 0)).toBeLessThanOrEqual(16 * 1024 * 1024);
  });
});
