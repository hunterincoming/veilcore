// The fourth security review of #329: signature wrapping (Mladenov et al., CCS 2019). The signed
// bytes are kept, but the gap's hex (/Contents) is moved somewhere inside them and a new
// /ByteRange describing that rearrangement is written where nothing is signed. The digest still
// matches; the file shown, and the "signed version" saved from it, would not be what was signed.
// This also reached the plain whole-file green line, live since #325. Each wrapped file must give
// no signature at all, so nothing is green and nothing can be saved from it.
// SPDX-License-Identifier: Apache-2.0
import { beforeAll, describe, expect, it } from 'vitest';
import { checkPdfWith, type FirmaResult, type Trust } from './verify';
import { findSignatures } from './pdf';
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

beforeAll(async () => {
  pki = await testPki();
  trust = { roots: [{ name: 'TEST ROOT', der: pki.root.cert }], helpers: [], listed: { '30000000007': 'TEST AC' } };
});
const sign = (pdf: Uint8Array) =>
  signSlot(pdf, personCms(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] }));
const base = () =>
  sign(
    classicPdf({
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> >>',
      2: '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      3: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Annots [5 0 R] ${FONT} >>`,
      4: streamObj(NEG),
      5: '<< /Type /Annot /Subtype /Widget /FT /Sig /T (Firma1) /Rect [0 0 0 0] /F 132 /P 3 0 R /V 6 0 R >>',
      6: `<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached ${SIG_SLOT} /M (D:20261130140211Z) >>`,
    }),
  );

/** The signed bytes S, with the gap moved to `at` in S, and a /ByteRange [0 at at+gap rest] after it. */
const wrapped = (o: Uint8Array, at: number) => {
  const [sig] = findSignatures(o);
  const [[, b], [c, d]] = sig.ranges;
  const s = cat(o.subarray(0, b), o.subarray(c, c + d));
  const gap = o.subarray(b, c);
  const f = cat(s.subarray(0, at), gap, s.subarray(at));
  return cat(f, latin1Bytes(`\n%\n<< /ByteRange [0 ${at} ${at + gap.length} ${s.length - at}] >>\n`));
};

/** No signature is read from the wrapped file: nothing green, nothing to save. */
const noSignature = async (f: Uint8Array) => {
  expect(findSignatures(f)).toEqual([]);
  const r = await check(f);
  expect(r).toEqual([]);
  expect(tones(r)).not.toContain('digital');
};

describe('signature wrapping: a /ByteRange that isn’t the signed dictionary’s own', () => {
  it('the control: the signed file is one whole signature, green, and its signed version is itself', async () => {
    const o = await base();
    const r = await check(o);
    expect(tones(r)).toEqual(['digital']);
    expect(signedVersion(o, r[0].signedEnd!)).toEqual(o);
    expect(findSignatures(o)[0].subFilter).toBe('ETSI.CAdES.detached');
  });

  it('SWA-1: the hex moved into the page content, after (Resultado: NEGATIVO); the whole-file path', async () => {
    const o = await base();
    const at = txt(o).indexOf('(Resultado: NEGATIVO)') + '(Resultado: NEGATIVO)'.length + 1;
    await noSignature(wrapped(o, at));
  });

  it('SWA-2: the hex as the page’s /Contents', async () => {
    const o = await base();
    await noSignature(wrapped(o, txt(o).indexOf('/Contents 4 0 R') + '/Contents '.length));
  });

  it('SWA-3: the hex moved before the table, a fake /ByteRange inside a later /DSS stream', async () => {
    const o = await base();
    const [sig] = findSignatures(o);
    const [[, b], [c, d]] = sig.ranges;
    const s = cat(o.subarray(0, b), o.subarray(c, c + d));
    const gap = o.subarray(b, c);
    const at = txt(s).lastIndexOf('xref\n0 1');
    const f = appendUpdate(cat(s.subarray(0, at), gap, s.subarray(at)), {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 7 0 R >>',
      7: '<< /Certs [8 0 R] >>',
      8: streamObj(`/ByteRange [0 ${at} ${at + gap.length} ${s.length - at}]`),
    });
    await noSignature(f);
  });

  it('a /ByteRange inside the signed bytes but in another dictionary than the gap’s /Contents', async () => {
    const o = await base();
    const [sig] = findSignatures(o);
    const [[, b], [c, d]] = sig.ranges;
    const s = cat(o.subarray(0, b), o.subarray(c, c + d));
    const gap = o.subarray(b, c);
    // The gap after a /Contents key, but a separate dictionary holds the /ByteRange.
    const at = txt(s).indexOf('/Contents 4 0 R') + '/Contents '.length;
    const f = cat(s.subarray(0, at), gap, s.subarray(at));
    const br = `<< /ByteRange [0 ${at} ${at + gap.length} ${s.length - at}] >>`;
    expect(findSignatures(cat(f, latin1Bytes(`\n${br}\n`)))).toEqual([]);
  });

  it('trailing bytes of any kind after a signed file: never green', async () => {
    const o = await base();
    for (const t of ['\n', ' ', '\r\n', '%%EOF\n', '\0', '% hi\n'])
      expect(tones(await check(cat(o, latin1Bytes(t))))).not.toContain('digital');
  });

  it('a /ByteRange past the end, overlapping, or not starting at 0: no signature', () => {
    const pad = txt(new Uint8Array(1000).fill(0x20));
    const mk = (br: string) => latin1Bytes(`%PDF-1.7\n/ByteRange ${br} <${'00'.repeat(20)}>` + pad);
    expect(findSignatures(mk('[0 30 10 5]'))).toEqual([]);
    expect(findSignatures(mk('[1 30 72 5]'))).toEqual([]);
    expect(findSignatures(mk('[0 30 72 99999]'))).toEqual([]);
  });

  it('two signers: each still found, each signed version its own revision', async () => {
    const o = await base();
    const two = await signSlot(
      appendUpdate(o, {
        1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R 7 0 R] /SigFlags 3 >> >>',
        3: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Contents 4 0 R /Annots [5 0 R 7 0 R] ${FONT} >>`,
        7: '<< /Type /Annot /Subtype /Widget /FT /Sig /T (Firma2) /Rect [0 0 0 0] /F 132 /P 3 0 R /V 8 0 R >>',
        8: `<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /ETSI.CAdES.detached ${SIG_SLOT} /M (D:20261201140211Z) >>`,
      }),
      personCms(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] }),
    );
    const r = await check(two);
    expect(r.map((x) => x.signedEnd)).toEqual([o.length, two.length]);
    expect(signedVersion(two, r[0].signedEnd!)).toEqual(o);
    expect(tones(r)).toEqual(['digital-later', 'digital']);
  });
});
