// The fifth security review of #329: the binding of /ByteRange to its signature dictionary
// (pdf.ts). Real signers' layouts still read; odd ones give no signature; wrapping and appended
// copies are never green; and a crafted file can't make the search slow (a scan budget).
// SPDX-License-Identifier: Apache-2.0
import { beforeAll, describe, expect, it } from 'vitest';
import { checkPdfWith, type FirmaResult, type Trust } from './verify';
import { findSignatures, signaturesWithin } from './pdf';
import { signedVersion } from './updates';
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
const txt = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join('');
const cat = (...p: Uint8Array[]) => {
  const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0));
  let i = 0;
  for (const x of p) {
    o.set(x, i);
    i += x.length;
  }
  return o;
};
const FONT = '/Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >>';
const NEG = 'BT /F1 12 Tf 72 700 Td (Resultado: NEGATIVO) Tj ET';
const HEX = 16384;
const BRP = '[0 ********** ********** **********]';
const GAP = `<${'0'.repeat(HEX)}>`;

beforeAll(async () => {
  pki = await testPki();
  trust = { roots: [{ name: 'TEST ROOT', der: pki.root.cert }], helpers: [], listed: { '30000000007': 'TEST AC' } };
});
const mk = () => personCms(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] });

/** Signs a PDF whose last BRP placeholder and last GAP are anywhere (any order). */
const signAny = async (pdf: Uint8Array, brIdx?: number) => {
  const s = txt(pdf);
  const br = brIdx ?? s.lastIndexOf(BRP);
  const b = s.lastIndexOf(GAP);
  const c = b + GAP.length;
  const pad = (n: number) => String(n).padEnd(10, ' ');
  const out = new Uint8Array(pdf);
  out.set(latin1Bytes(`[0 ${pad(b)} ${pad(c)} ${pad(pdf.length - c)}]`), br);
  const der = await mk()(cat(out.subarray(0, b), out.subarray(c)));
  out.set(latin1Bytes(Array.from(der, (x) => x.toString(16).padStart(2, '0')).join('')), b + 1);
  return out;
};
const doc = (sig: string, extra: Record<number, string> = {}) =>
  classicPdf({
    1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> >>',
    2: '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    3: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Annots [5 0 R] ${FONT} >>`,
    4: streamObj(NEG),
    5: '<< /Type /Annot /Subtype /Widget /FT /Sig /T (Firma1) /Rect [0 0 0 0] /F 132 /P 3 0 R /V 6 0 R >>',
    6: sig,
    ...extra,
  });
const base = () =>
  signSlot(
    doc(`<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached ${SIG_SLOT} /M (D:20261130140211Z) >>`),
    mk(),
  );

describe('legitimate dictionary layouts still read', () => {
  const ok: Record<string, string> = {
    'Contents before ByteRange (PDFBox order)': `<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /adbe.pkcs7.detached /Contents ${GAP} /ByteRange ${BRP} /M (D:20261130140211Z) >>`,
    'compact, no spaces': `<</Type/Sig/Filter/Adobe.PPKLite/SubFilter/ETSI.CAdES.detached/ByteRange${BRP}/Contents${GAP}/M(D:20261130140211Z)>>`,
    'Prop_Build nested dicts before': `<< /Type /Sig /Prop_Build << /Filter << /Name /Adobe.PPKLite /R 131104 >> /App << /Name /Acrobat /R 1 >> >> /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached /ByteRange ${BRP} /Contents ${GAP} >>`,
    'Reason with escaped parens, << >> and % in strings': `<< /Type /Sig /Reason (a \\) << b >> \\( % c) /Name (x\\\\) /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached /ByteRange ${BRP} /Contents ${GAP} >>`,
    'Reference array with dict after Contents': `<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached /ByteRange ${BRP} /Contents ${GAP} /Reference [<< /Type /SigRef /TransformMethod /DocMDP /TransformParams << /P 2 /V /1.2 >> >>] >>`,
    'comment inside the dictionary': `<< /Type /Sig %c >> (\n /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached /ByteRange ${BRP} /Contents ${GAP} >>`,
  };
  for (const [name, sig] of Object.entries(ok))
    it(name, async () => {
      const f = await signAny(doc(sig));
      expect(findSignatures(f).length).toBe(1);
      expect(tones(await check(f))).toEqual(['digital']);
    });
});

describe('signer-side oddities in the dictionary: no signature (or no crash)', () => {
  const bad: Record<string, string> = {
    'two /ByteRange keys': `<< /Type /Sig /SubFilter /ETSI.CAdES.detached /ByteRange ${BRP} /ByteRange [0 1 2 3] /Contents ${GAP} >>`,
    '/ByteRange only in nested dict': `<< /Type /Sig /SubFilter /ETSI.CAdES.detached /X << /ByteRange ${BRP} >> /Contents ${GAP} >>`,
    '/ByteRange in an array': `<< /Type /Sig /SubFilter /ETSI.CAdES.detached /X [ /ByteRange ${BRP} ] /Contents ${GAP} >>`,
    '/ByteRange in a string': `<< /Type /Sig /SubFilter /ETSI.CAdES.detached /X (/ByteRange ${BRP}) /Contents ${GAP} >>`,
    '/Contents twice': `<< /Type /Sig /SubFilter /ETSI.CAdES.detached /ByteRange ${BRP} /Contents <00> /Contents ${GAP} >>`,
    '/Contents in nested dict': `<< /Type /Sig /SubFilter /ETSI.CAdES.detached /ByteRange ${BRP} /X << /Contents ${GAP} >> >>`,
    'gap in a comment-ended dict': `<< /Type /Sig /SubFilter /ETSI.CAdES.detached /ByteRange ${BRP} >> /Contents ${GAP} >>`,
  };
  for (const [name, sig] of Object.entries(bad))
    it(name, async () => {
      const d = doc(sig);
      const brIdx = txt(d).indexOf(BRP);
      const f = await signAny(d, brIdx);
      expect(findSignatures(f)).toEqual([]);
    });

  it('USF: /Contents empty, null, wrong type; /ByteRange null, floats, negatives, 5 numbers', async () => {
    const variants = [
      `<< /Type /Sig /ByteRange [0 10 12 5] /Contents <> >>`,
      `<< /Type /Sig /ByteRange [0 10 12 5] /Contents null >>`,
      `<< /Type /Sig /ByteRange [0 10 12 5] /Contents (abc) >>`,
      `<< /Type /Sig /ByteRange null /Contents <00> >>`,
      `<< /Type /Sig /ByteRange [0.0 10 12 5] /Contents <00> >>`,
      `<< /Type /Sig /ByteRange [0 -10 12 5] /Contents <00> >>`,
      `<< /Type /Sig /ByteRange [0 10 12 5 7] /Contents <00> >>`,
      `<< /Type /Sig /ByteRange [] /Contents <00> >>`,
    ];
    for (const v of variants) {
      const f = doc(v);
      expect(findSignatures(f)).toEqual([]);
      expect(await check(f)).toEqual([]);
    }
  });
});

describe('wrapping and ISA against the binding', () => {
  it('leading zeros in the signed /ByteRange are harmless (they are signed)', async () => {
    const f = await base();
    expect(findSignatures(f).length).toBe(1);
  });

  it('wrap sig 2 of two: sig 1 never green, and if blue its signed version is revision 1', async () => {
    const o = await base();
    const two = await signSlot(
      appendUpdate(o, {
        1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R 7 0 R] /SigFlags 3 >> >>',
        7: '<< /Type /Annot /Subtype /Widget /FT /Sig /T (Firma2) /Rect [0 0 0 0] /F 132 /P 3 0 R /V 8 0 R >>',
        8: `<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached ${SIG_SLOT} >>`,
      }),
      mk(),
    );
    const [, s2] = findSignatures(two);
    const [[, b], [c, d]] = s2.ranges;
    const s = cat(two.subarray(0, b), two.subarray(c, c + d));
    const gap = two.subarray(b, c);
    for (const at of [o.length + 5, txt(s).lastIndexOf('xref'), s.length - 10]) {
      const f = cat(
        cat(s.subarray(0, at), gap, s.subarray(at)),
        latin1Bytes(`\n<< /ByteRange [0 ${at} ${at + gap.length} ${s.length - at}] >>\n`),
      );
      expect(findSignatures(f).length).toBe(1);
      const r = await check(f);
      const t = tones(r);
      expect(t).not.toContain('digital');
      if (t[0] === 'digital-later') expect(signedVersion(f, r[0].signedEnd!)).toEqual(o);
    }
  });

  it('append after %%EOF a copy of the signature dictionary with the same numbers: one signature, not green', async () => {
    const o = await base();
    const s = txt(o);
    const i = s.indexOf('6 0 obj');
    const j = s.indexOf('endobj', i);
    const f = cat(o, latin1Bytes('\n' + s.slice(i, j + 6) + '\n%%EOF\n'));
    expect(findSignatures(f).length).toBe(1);
    expect(tones(await check(f))).not.toContain('digital');
  });

  it('second %%EOF and trailing bytes: never green', async () => {
    const o = await base();
    for (const t of ['%%EOF\n', '\n%%EOF', 'x', '\r'])
      expect(tones(await check(cat(o, latin1Bytes(t))))).not.toContain('digital');
  });

  /** 64 "<<(" openers (strings never closed), then n /ByteRange texts, 4 MB of filler, a gap. */
  const dos = (n: number) => {
    const filler = 'a'.repeat(4 * 1024 * 1024);
    const head = '%PDF-1.7\n' + '<<( '.repeat(64);
    const gapHex = `<${'11'.repeat(32)}>`;
    const tail = '\n%%EOF\n';
    const brLen = `/ByteRange [0 ${'0'.repeat(9)} ${'0'.repeat(9)} ${'0'.repeat(9)}] `.length;
    const b = head.length + n * brLen + filler.length;
    const c = b + gapHex.length;
    const br = `/ByteRange [0 ${String(b).padStart(9, '0')} ${String(c).padStart(9, '0')} ${String(tail.length).padStart(9, '0')}] `;
    return latin1Bytes(head + br.repeat(n) + filler + gapHex + tail);
  };

  it('DoS: many signed /ByteRange texts with unclosed strings before them stay fast', () => {
    for (const n of [20, 1000]) {
      const f = dos(n);
      const t0 = performance.now();
      expect(findSignatures(f)).toEqual([]);
      expect(performance.now() - t0).toBeLessThan(2000);
    }
  });

  it('DoS: one 2 MB hex gap, then 3,000 /ByteRange texts far after it: each gap read once, within budget', () => {
    const gapHex = `<${'11'.repeat(1024 * 1024)}>`;
    const head = '%PDF-1.7\n';
    const b = head.length;
    const c = b + gapHex.length;
    const pad = ' '.repeat(70_000);
    const n = 3000;
    const brLen = `/ByteRange [0 ${'0'.repeat(9)} ${'0'.repeat(9)} ${'0'.repeat(9)}] `.length;
    const d = pad.length + n * brLen + 7;
    const br = `/ByteRange [0 ${String(b).padStart(9, '0')} ${String(c).padStart(9, '0')} ${String(d).padStart(9, '0')}] `;
    const f = latin1Bytes(head + gapHex + pad + br.repeat(n) + '\n%%EOF\n');
    const t0 = performance.now();
    expect(findSignatures(f)).toEqual([]);
    expect(performance.now() - t0).toBeLessThan(2000);
  });

  /** The budget findSignatures gives a file of `size` bytes (pdf.ts scanBudget). */
  const budgetFor = (size: number) => Math.min(32 * 1024 * 1024, 4 * size + 1024 * 1024);
  const timed = (f: Uint8Array, ms = 2000) => {
    const t0 = performance.now();
    expect(findSignatures(f)).toEqual([]);
    expect(performance.now() - t0).toBeLessThan(ms);
  };
  const brFor = (b: number, c: number, d: number) =>
    `/ByteRange [0 ${String(b).padStart(9, '0')} ${String(c).padStart(9, '0')} ${String(d).padStart(9, '0')}] `;

  it('white space is charged: a dictionary search through 120 KB of it runs out of a 1 MB budget', () => {
    // 64 openers, 60 KB of white space, one /ByteRange, the gap, 60 KB of white space. Each of the
    // 64 tries reads ~120 KB, nearly all white space (~7.7 MB in all); everything else is ~20 KB.
    const gapHex = `<${'11'.repeat(32)}>`;
    const ws = ' '.repeat(60_000);
    const head = '%PDF-1.7\n' + '<< '.repeat(64) + ws;
    const b = head.length + brFor(0, 0, 0).length;
    const c = b + gapHex.length;
    const tail = ws + '\n%%EOF\n';
    const f = latin1Bytes(head + brFor(b, c, tail.length) + gapHex + tail);
    expect(signaturesWithin(f, 1_000_000)).toEqual({ out: true });
    timed(f);
  });

  it('names cost what they read: a run of bare "/" or "/a" around the gap in an 8.5 MB file', () => {
    for (const unit of ['/', '/a']) {
      const gapHex = `<${'11'.repeat(32)}>`;
      const names = unit.repeat(Math.floor(60_000 / unit.length));
      const head = '%PDF-1.7\n' + '<< '.repeat(64) + names;
      const b = head.length + brFor(0, 0, 0).length;
      const c = b + gapHex.length;
      const tail = names + 'a'.repeat(8 * 1024 * 1024) + '\n%%EOF\n';
      // Names made into strings took ~0.8 s here (3.1 s for the reviewer); compared as bytes ~0.08 s.
      timed(latin1Bytes(head + brFor(b, c, tail.length) + gapHex + tail), 500);
    }
  });

  it('every /ByteRange text found is charged: 50 MB of bare /ByteRange runs out of budget at once', () => {
    const unit = latin1Bytes('/ByteRange');
    const f = new Uint8Array(50 * 1000 * 1000);
    f.set(latin1Bytes('%PDF-1.7\n'));
    for (let p = 9; p + unit.length <= f.length; p += unit.length) f.set(unit, p);
    expect(signaturesWithin(f, budgetFor(f.length))).toEqual({ out: true });
    timed(f);
    // And far-away /ByteRange texts with ranges that can't be theirs, 20 MB of them.
    const br = latin1Bytes(brFor(10, 20, 5));
    const g = new Uint8Array(20 * 1000 * 1000);
    g.set(latin1Bytes('%PDF-1.7\n'));
    for (let p = 9; p + br.length <= g.length; p += br.length) g.set(br, p);
    expect(signaturesWithin(g, budgetFor(g.length))).toEqual({ out: true });
    timed(g);
  });

  it('DoS: the same, with the /ByteRange texts right before the gap: the budget runs out, no signature', () => {
    // Each /ByteRange is near the gap, so its dictionary is searched for in full every time.
    const n = 2000;
    const gapHex = `<${'11'.repeat(32)}>`;
    const tail = '\n%%EOF\n';
    const head = '%PDF-1.7\n' + '<<( '.repeat(64) + 'a'.repeat(60_000);
    const brLen = `/ByteRange [0 ${'0'.repeat(9)} ${'0'.repeat(9)} ${'0'.repeat(9)}] `.length;
    const b = head.length + n * brLen;
    const c = b + gapHex.length;
    const br = `/ByteRange [0 ${String(b).padStart(9, '0')} ${String(c).padStart(9, '0')} ${String(tail.length).padStart(9, '0')}] `;
    const f = latin1Bytes(head + br.repeat(n) + gapHex + tail);
    const t0 = performance.now();
    expect(findSignatures(f)).toEqual([]);
    expect(performance.now() - t0).toBeLessThan(2000);
  });
});
