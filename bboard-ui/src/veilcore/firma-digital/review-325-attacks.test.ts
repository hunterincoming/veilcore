// The reviewer's first-round attacks on #325, kept as regression tests: each one asserts what
// the review found the code must do.
// SPDX-License-Identifier: Apache-2.0
// The review logged what each case found; kept as a no-op so the cases read as they were run.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const log = (..._a: unknown[]) => undefined;
import { beforeAll, describe, expect, it } from 'vitest';
import { checkPdfWith, type Trust } from './verify';
import { parseFirmaNotes } from './firma-notes';
import { findSignatures } from './pdf';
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
const bool = (v: boolean) => Uint8Array.of(1, 1, v ? 0xff : 0);
const oct = (b: Uint8Array) => tlv(4, b);
const ku = (v: number) => {
  let b0 = 0;
  for (let i = 0; i < 8; i++) if (v & (1 << i)) b0 |= 1 << (7 - i);
  return tlv(3, Uint8Array.of(0, b0));
};
let serial = 90000;
const custom = async (subject: Name, issuer: Party, exts: Uint8Array[]): Promise<Party> => {
  const key = await rsaKey();
  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', key.publicKey));
  const s = serial++;
  const sa = seq(oid('1.2.840.113549.1.1.11'), Uint8Array.of(5, 0));
  const tbs = seq(
    tlv(0xa0, int(2)),
    int(s),
    sa,
    name(issuer.name),
    seq(utc(new Date('2025-01-01Z')), utc(new Date('2030-01-01Z'))),
    name(subject),
    spki,
    tlv(0xa3, seq(...exts)),
  );
  const cert = seq(tbs, sa, tlv(3, Uint8Array.of(0), await signAs(issuer, tbs)));
  return issuedBy({ key, ec: false, name: subject, cert, serial: s }, issuer);
};
const BC = (ca: boolean, pathLen?: number) =>
  seq(
    oid('2.5.29.19'),
    bool(true),
    oct(seq(...(ca ? [bool(true)] : []), ...(pathLen !== undefined ? [int(pathLen)] : []))),
  );
const KU = (v: number) => seq(oid('2.5.29.15'), bool(true), oct(ku(v)));

let pki: Awaited<ReturnType<typeof testPki>>;
let trust: Trust;
const SIGNED = new Date('2026-11-30T14:02:11Z');
const one = async (pdf: Uint8Array) => (await checkPdfWith(pdf, trust, '2026-12-03T12:00:00Z')).signatures;

beforeAll(async () => {
  pki = await testPki();
  trust = { roots: [{ name: 'TEST ROOT', der: pki.root.cert }], helpers: [] };
});

describe('attacks', () => {
  it('A1 incremental save (shadow / ISA): content appended after signing still reads firma digital', async () => {
    const pdf = await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] });
    const upd = enc.encode(
      '3 0 obj\n<< /Length 40 >>\nstream\nInforme: FALSO, cambiado despues\nendstream\nendobj\nxref\ntrailer\n<< /Root 1 0 R /Prev 0 >>\n%%EOF\n',
    );
    const r = await one(cat(pdf, upd));
    log('A1', r[0].status, 'whole', r[0].whole);
    expect(r[0].status).toBe('digital');
    expect(r[0].whole).toBe(false);
  });

  it('A2 forged sealed block in notes (any client can write notes) parses as firma digital', () => {
    const notes = [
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
    const p = parseFirmaNotes(notes);
    log('A2', JSON.stringify(p.blocks[0]));
    expect(p.blocks[0].digital).toBe(true);
  });

  it('A3 leaf that is a CA / TSA-only EKU used as a document signer', async () => {
    const tsaPdf = await signedPdf(pki.tsa, { signingTime: SIGNED, certs: [pki.tsa.cert, pki.ca.cert] });
    const caPdf = await signedPdf(pki.ca, { signingTime: SIGNED, certs: [pki.ca.cert] });
    const a = await one(tsaPdf),
      b = await one(caPdf);
    log('A3 tsa-only EKU leaf:', a[0].status, '| CA cert as leaf:', b[0].status, b[0].signer);
    expect([a[0].status, b[0].status]).toEqual(['electronic', 'electronic']);
  });

  it('A4 unknown critical extension in a file-brought intermediate', async () => {
    const sub = await custom([['2.5.4.3', 'SUB CA crit']], pki.ca, [
      BC(true),
      KU((1 << 5) | (1 << 6)),
      seq(oid('1.2.3.4.99'), bool(true), oct(Uint8Array.of(5, 0))),
    ]);
    const leaf = await custom([['2.5.4.3', 'Leaf under crit']], sub, [KU(3)]);
    const r = await one(await signedPdf(leaf, { signingTime: SIGNED, certs: [leaf.cert, sub.cert, pki.ca.cert] }));
    log('A4 unknown critical ext on intermediate:', r[0].status);
    expect(r[0].status).toBe('electronic');
  });

  it('A5 pathLen 0 violated', async () => {
    const ca0 = await custom([['2.5.4.3', 'CA pathlen0']], pki.root, [BC(true, 0), KU((1 << 5) | (1 << 6))]);
    const sub = await custom([['2.5.4.3', 'SUB under pathlen0']], ca0, [BC(true), KU((1 << 5) | (1 << 6))]);
    const leaf = await custom([['2.5.4.3', 'Leaf deep']], sub, [KU(3)]);
    const r = await one(await signedPdf(leaf, { signingTime: SIGNED, certs: [leaf.cert, sub.cert, ca0.cert] }));
    log('A5 pathLen 0 violated:', r[0].status, r[0].issuer);
    expect(r[0].status).toBe('electronic');
  });

  it('A6 expired cert, signer backdates signingTime', async () => {
    const old = issuedBy(
      await makeParty(NAMES.person, pki.ca, { notBefore: new Date('2025-01-01Z'), notAfter: new Date('2025-06-01Z') }),
      pki.ca,
    );
    const r = await one(await signedPdf(old, { signingTime: new Date('2025-03-01Z'), certs: [old.cert, pki.ca.cert] }));
    log('A6 expired cert backdated:', r[0].status, r[0].checkedAt);
    expect(r[0].status).toBe('electronic');
  });

  it('A7 revoked (key compromise), signer backdates before revocation; or omits CRL', async () => {
    const p = issuedBy(await makeParty(NAMES.person, pki.ca), pki.ca);
    const crl = await makeCrl(pki.ca, new Date('2026-12-01Z'), [[p.serial, new Date('2026-06-01Z')]]);
    const r = await one(
      await signedPdf(p, { signingTime: new Date('2026-05-01Z'), certs: [p.cert, pki.ca.cert], crls: [crl] }),
    );
    const r2 = await one(await signedPdf(p, { signingTime: new Date('2026-11-30Z'), certs: [p.cert, pki.ca.cert] }));
    log(
      'A7 backdated before revocation:',
      r[0].status,
      JSON.stringify(r[0].revocation),
      '| CRL omitted:',
      r2[0].status,
    );
    expect(r[0].reason).toBe('revoked');
    // Without a list in the file, revocation is said to be not checked (never "not revoked").
    expect(r2[0].revocation?.kind).toBe('not-checked');
  });

  it('A8 stale CRL long before signing reads "good"', async () => {
    const p = issuedBy(await makeParty(NAMES.person, pki.ca), pki.ca);
    const crl = await makeCrl(pki.ca, new Date('2025-02-01Z'));
    const r = await one(await signedPdf(p, { signingTime: SIGNED, certs: [p.cert, pki.ca.cert], crls: [crl] }));
    log('A8 stale CRL:', r[0].status, JSON.stringify(r[0].revocation));
    expect(r[0].revocation?.kind).toBe('stale');
  });

  it('A9 ByteRange tricks: non-zero start, gap with junk, short second range', async () => {
    const pdf = await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] });
    const s = new TextDecoder('latin1').decode(pdf);
    const m = /\/ByteRange \[0 (\d+)\s+(\d+)\s+(\d+)\s*\]/.exec(s)!;
    log('A9 sigs found (orig):', findSignatures(pdf).length, m[0]);
    // A second fake ByteRange appended that re-uses the same ranges: deduped.
    const dup = cat(pdf, enc.encode(`\n5 0 obj << /ByteRange [0 ${m[1]} ${m[2]} ${m[3]}] >> endobj\n`));
    log(
      'A9 duplicate ByteRange count:',
      findSignatures(dup).length,
      (await one(dup)).map((x) => x.status + '/' + x.whole),
    );
    expect(findSignatures(dup).length).toBe(1);
    expect((await one(dup))[0].whole).toBe(false);
  });

  it('A10 signature wrapping: attacker appends a fake sig dict with own ByteRange covering everything', async () => {
    const pdf = await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] });
    // Fake: claims ranges [0 b' c' d'] where gap is the original's hex: whole-file claim
    const s = new TextDecoder('latin1').decode(pdf);
    const m = /\/ByteRange \[0 (\d+)\s+(\d+)\s+(\d+)\s*\]/.exec(s)!;
    const b = Number(m[1]),
      c = Number(m[2]);
    const tail = enc.encode(`\n6 0 obj << /ByteRange [0 ${b} ${c} XXXXXXXXXX] >> endobj\n`);
    const total = pdf.length + tail.length;
    const t2 = enc.encode(new TextDecoder().decode(tail).replace('XXXXXXXXXX', String(total - c).padEnd(10, ' ')));
    const forged = cat(pdf, t2);
    const r = await one(forged);
    log(
      'A10 wrap:',
      r.map((x) => x.status + '/whole=' + x.whole),
    );
    expect(r.map((x) => [x.status, x.whole])).toEqual([['digital', false]]);
    // A /ByteRange whose dictionary's /Contents isn't its gap is no signature (#329): not read.
    expect(r[0].laterOnly).toBeUndefined();
  });
});
