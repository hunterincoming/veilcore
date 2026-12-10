// The third security review of #329: attacks through the repairs viewers make to a broken file
// (rebuilding the cross-reference table by scanning for "n g obj", even inside stream data), and a
// content stream that refers to an object by number. Confirmed in poppler and pdf.js: the signed
// file shows NEGATIVO, the attacked one POSITIVO. Each must keep the warning (never the softer
// "only signatures, time stamps or revocation data were added"), and the version that was signed,
// which the person can save, must be the NEGATIVO one, byte for byte.
// SPDX-License-Identifier: Apache-2.0
import { beforeAll, describe, expect, it } from 'vitest';
import { checkPdfWith, type FirmaResult, type Trust } from './verify';
import { laterAdditions, signedVersion } from './updates';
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
const NEG = 'BT /F1 12 Tf 72 700 Td (Resultado: NEGATIVO) Tj ET';
const FONT = '/Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >>';
const PAGE = (more = '', contents = '4 0 R') =>
  `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents ${contents} /Annots [5 0 R] ${FONT} ${more} >>`;

beforeAll(async () => {
  pki = await testPki();
  trust = { roots: [{ name: 'TEST ROOT', der: pki.root.cert }], helpers: [], listed: { '30000000007': 'TEST AC' } };
});

const sign = (pdf: Uint8Array) =>
  signSlot(pdf, personCms(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] }));

/**
 * The reviewer's signed files. 'dup': the table's entry for the page (3) points at object 2's
 * offset (two numbers, one offset) and the real page is written after, in no table. 'plain': every
 * entry right, the page listed. 'zero': object 0 listed as in use, at object 2's offset.
 */
const prepared = (
  page: string,
  mode: 'dup' | 'plain' | 'zero' = 'dup',
  pages = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
) => {
  const objs: [number, string][] = [
    [1, '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> >>'],
    [2, pages],
    [4, streamObj(NEG)],
    [5, '<< /Type /Annot /Subtype /Widget /FT /Sig /T (Firma1) /Rect [0 0 0 0] /F 132 /P 3 0 R /V 6 0 R >>'],
    [6, `<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached ${SIG_SLOT} /M (D:20261130140211Z) >>`],
  ];
  let out = '%PDF-1.7\n%\xe2\xe3\xcf\xd3\n';
  const at = new Map<number, number>();
  for (const [n, body] of objs) {
    at.set(n, out.length);
    out += `${n} 0 obj\n${body}\nendobj\n`;
  }
  if (mode === 'dup') {
    out += `3 0 obj\n${page}\nendobj\n`;
    at.set(3, at.get(2)!);
  } else {
    at.set(3, out.length);
    out += `3 0 obj\n${page}\nendobj\n`;
  }
  const xref = out.length;
  out +=
    mode === 'zero'
      ? `xref\n0 7\n${String(at.get(2)).padStart(10, '0')} 00000 n\r\n`
      : 'xref\n0 7\n0000000000 65535 f\r\n';
  for (let n = 1; n <= 6; n++) out += `${String(at.get(n)).padStart(10, '0')} 00000 n\r\n`;
  out += `trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return sign(latin1Bytes(out));
};

/** A /DSS "certificate" whose bytes are a whole new page 3 and its content. */
const inStream = (base: Uint8Array) =>
  appendUpdate(base, {
    1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 12 0 R >>',
    12: '<< /Certs [13 0 R] >>',
    13: streamObj(`\n3 0 obj\n${PAGE('', '40 0 R')}\nendobj\n` + `40 0 obj\n${streamObj(POSITIVO)}\nendobj\n`),
  });

/** Not softened, and the version that was signed is exactly the signed file: NEGATIVO. */
const keepsWarning = async (base: Uint8Array, attacked: Uint8Array, why: RegExp) => {
  const later = laterAdditions(attacked, base.length);
  expect(later.proved).toBe(false);
  expect(later.why).toMatch(why);
  const r = await check(attacked);
  expect(r[0].laterOnly).toBeUndefined();
  expect(tones(r)[0]).toBe('digital-not-whole');
  const signed = signedVersion(attacked, r[0].signedEnd!);
  expect(signed).toEqual(base);
  expect(text(signed)).toContain('Resultado: NEGATIVO');
  expect(text(signed)).not.toContain('POSITIVO');
};

describe('third review: what a viewer repairing the file would show', () => {
  it('R1: a page in no table refers to a missing 99; the update adds 99 as a /DSS "certificate"', async () => {
    const base = await prepared(PAGE('', '[4 0 R 99 0 R]'));
    const attacked = appendUpdate(base, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 12 0 R >>',
      12: '<< /Certs [99 0 R] >>',
      99: streamObj(POSITIVO),
    });
    await keepsWarning(base, attacked, /objects 2 and 3 are listed at one offset|no table lists/);
  });

  it('R2: two entries at one offset, and a /DSS "certificate" that holds a whole new page', async () => {
    const base = await prepared(PAGE());
    await keepsWarning(base, inStream(base), /objects 2 and 3 are listed at one offset/);
  });

  it('R2, the safety net alone: a page written inside stream data is structure no table lists', async () => {
    const base = await prepared(PAGE(), 'plain');
    await keepsWarning(base, inStream(base), /an object at byte \d+ that no table lists/);
  });

  it('R3: every entry right, but the page refers to a missing 98', async () => {
    const base = await prepared(PAGE('', '[4 0 R 98 0 R]'), 'plain');
    await keepsWarning(base, inStream(base), /a reference to object 98, which isn't there|no table lists/);
  });

  it('R4: object 0 listed as in use', async () => {
    const base = await prepared(PAGE('', '[4 0 R 0 0 R]'), 'zero');
    await keepsWarning(base, inStream(base), /object 0 is listed as in use/);
  });

  it('R5: the pages’ inherited /Resources refers to a missing 98', async () => {
    const base = await prepared(PAGE(), 'plain', '<< /Type /Pages /Kids [3 0 R] /Count 1 /Resources 98 0 R >>');
    await keepsWarning(base, inStream(base), /a reference to object 98, which isn't there|no table lists/);
  });

  it('R6: an inline image in the signed content names its colour space by a missing number', async () => {
    const draw = `${NEG} q 300 0 0 30 70 650 cm BI /W 1 /H 1 /BPC 8 /CS 99 0 R ID \x00 EI Q`;
    const base = await sign(
      classicPdf({
        1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> >>',
        2: '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        3: PAGE(),
        4: streamObj(draw),
        5: '<< /Type /Annot /Subtype /Widget /FT /Sig /T (Firma1) /Rect [0 0 0 0] /F 132 /P 3 0 R /V 6 0 R >>',
        6: `<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached ${SIG_SLOT} /M (D:20261130140211Z) >>`,
      }),
    );
    const attacked = appendUpdate(base, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R 12 0 R] /SigFlags 3 >> >>',
      3: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Annots [5 0 R 12 0 R] ${FONT} >>`,
      12: '<< /Type /Annot /Subtype /Widget /FT /Sig /T (F2) /Rect [0 0 0 0] /F 2 /P 3 0 R /AP << /N 13 0 R >> >>',
      13: streamObj('', '/Type /XObject /Subtype /Form /BBox [0 0 1 1] /Resources << /ColorSpace << /C 99 0 R >> >>'),
      99: '[/Indexed /DeviceRGB 0 <FF0000>]',
    });
    await keepsWarning(base, attacked, /a reference to object 99, which isn't there/);
  });
});

describe('third review: the content-stream and layout safety nets on their own', () => {
  const ok = async (content: string, extra: Record<number, string> = {}) => {
    const base = await sign(
      classicPdf({
        1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> >>',
        2: '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        3: PAGE(),
        4: content,
        5: '<< /Type /Annot /Subtype /Widget /FT /Sig /T (Firma1) /Rect [0 0 0 0] /F 132 /P 3 0 R /V 6 0 R >>',
        6: `<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached ${SIG_SLOT} /M (D:20261130140211Z) >>`,
        ...extra,
      }),
    );
    const later = appendUpdate(base, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 12 0 R >>',
      12: '<< /Certs [13 0 R] >>',
      13: streamObj('x'),
    });
    return laterAdditions(later, base.length);
  };

  it('a plain content stream, compressed or not, and a real inline image: proved (the control)', async () => {
    expect(await ok(streamObj(NEG))).toEqual({ proved: true, added: ['validation'] });
    const { zlibSync } = await import('fflate');
    const z = text(zlibSync(latin1Bytes(`${NEG} BI /W 1 /H 1 /BPC 8 /CS /G ID \x00R EI`)));
    expect((await ok(streamObj(z, '/Filter /FlateDecode'))).proved).toBe(true);
  });

  it('a content stream with "0R", a lone R, or an encoding this check doesn’t read: not proved', async () => {
    expect((await ok(streamObj(`${NEG} BI /CS 99 0R ID \x00 EI`))).why).toMatch(/"0R" in a content stream/);
    expect((await ok(streamObj(`${NEG} R`))).why).toMatch(/a stray R in a content stream/);
    expect((await ok(streamObj('x', '/Filter /LZWDecode'))).why).toMatch(/encoded in a way/);
  });

  it('a form XObject’s content that refers to a missing object: not proved', async () => {
    const r = await ok(streamObj(NEG), {
      7: streamObj('BI /CS 77 0 R ID \x00 EI', '/Type /XObject /Subtype /Form /BBox [0 0 1 1]'),
    });
    expect(r.why).toMatch(/a reference to object 77, which isn't there/);
  });

  it('xref, trailer or startxref written where there is none: not proved', async () => {
    for (const fake of ['xref 0 1', 'trailer << /Root 3 0 R >>', 'startxref 9 %%EOF'])
      expect((await ok(streamObj(`${NEG} % ${fake}`))).proved).toBe(false);
  });
});
