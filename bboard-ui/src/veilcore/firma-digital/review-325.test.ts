// The review of #325's attacks, kept as regression tests: each once gave a green "firmado
// digitalmente" it must not. Test chain only (fixtures/firma-test-pki.ts).
// SPDX-License-Identifier: Apache-2.0
import { beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { firmaTone, viewOfResult } from '../../components/document/FirmaParts';
const HERE = path.dirname(fileURLToPath(import.meta.url));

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

describe('the review of #325: none of these is a green firma digital', () => {
  it('A1 content added after signing (incremental save): said, and not a whole-file signature', async () => {
    const pdf = await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] });
    const upd = enc.encode(
      '3 0 obj\n<< /Length 40 >>\nstream\nInforme: FALSO, cambiado despues\nendstream\nendobj\nxref\ntrailer\n<< /Root 1 0 R /Prev 0 >>\n%%EOF\n',
    );
    const r = await one(cat(pdf, upd));
    expect(r[0].whole).toBe(false);
    // The page's line for it is never the green one (firma-parts.test.ts checks the words).
    expect(firmaTone(viewOfResult(r[0]))).toBe('digital-not-whole');
  });

  it('A2 a block written into notes by hand still parses, so no page may draw a signature from it', () => {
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
    expect(parseFirmaNotes(notes).blocks[0].digital).toBe(true);
    // DocumentParts.tsx draws blocks only as "the sealer says …": the firma digital line and its
    // green come from FirmaLine, which takes a check of the file and nothing else.
    const parts = fs.readFileSync(path.join(HERE, '../../components/document/DocumentParts.tsx'), 'utf8');
    const sealedLines = parts.slice(parts.indexOf('const SealedFirmaLines'), parts.indexOf('const FirmaAgain'));
    expect(sealedLines).not.toMatch(/<FirmaLine\b|firmaHeadline|'app\.doc\.firma\.digital/);
    expect(sealedLines).toContain('app.doc.firma.sealedSays');
  });

  it('A3 a time-stamping certificate, or a certifier’s, can’t sign as a person', async () => {
    const a = await one(await signedPdf(pki.tsa, { signingTime: SIGNED, certs: [pki.tsa.cert, pki.ca.cert] }));
    const b = await one(await signedPdf(pki.ca, { signingTime: SIGNED, certs: [pki.ca.cert] }));
    expect([a[0].status, a[0].reason]).toEqual(['electronic', 'key-usage']);
    expect([b[0].status, b[0].reason]).toEqual(['electronic', 'key-usage']);
  });

  it('A4 an unknown critical extension on a certifier the file brings: no chain', async () => {
    const sub = await custom([['2.5.4.3', 'SUB CA crit']], pki.ca, [
      BC(true),
      KU((1 << 5) | (1 << 6)),
      seq(oid('1.2.3.4.99'), bool(true), oct(Uint8Array.of(5, 0))),
    ]);
    const leaf = await custom([['2.5.4.3', 'Leaf under crit']], sub, [KU(3)]);
    const r = await one(await signedPdf(leaf, { signingTime: SIGNED, certs: [leaf.cert, sub.cert, pki.ca.cert] }));
    expect([r[0].status, r[0].reason]).toEqual(['electronic', 'no-chain']);
  });

  it('A4b an unknown critical extension on the signer’s own certificate', async () => {
    const leaf = await custom([['2.5.4.3', 'Leaf crit']], pki.ca, [
      KU(3),
      seq(oid('1.2.3.4.99'), bool(true), oct(Uint8Array.of(5, 0))),
    ]);
    const r = await one(await signedPdf(leaf, { signingTime: SIGNED, certs: [leaf.cert, pki.ca.cert] }));
    expect([r[0].status, r[0].reason]).toEqual(['electronic', 'restricted']);
  });

  it('A5 a certifier with path length 0 can’t have a certifier under it', async () => {
    const ca0 = await custom([['2.5.4.3', 'CA pathlen0']], pki.root, [BC(true, 0), KU((1 << 5) | (1 << 6))]);
    const sub = await custom([['2.5.4.3', 'SUB under pathlen0']], ca0, [BC(true), KU((1 << 5) | (1 << 6))]);
    const leaf = await custom([['2.5.4.3', 'Leaf deep']], sub, [KU(3)]);
    const r = await one(await signedPdf(leaf, { signingTime: SIGNED, certs: [leaf.cert, sub.cert, ca0.cert] }));
    expect([r[0].status, r[0].reason]).toEqual(['electronic', 'no-chain']);
    // Directly under it is fine.
    const ok = await custom([['2.5.4.3', 'Leaf ok']], ca0, [KU(3)]);
    expect((await one(await signedPdf(ok, { signingTime: SIGNED, certs: [ok.cert, ca0.cert] })))[0].status).toBe(
      'digital',
    );
  });

  it('A6 an expired certificate, its signer’s clock set back: not firma digital without a trusted time', async () => {
    const old = issuedBy(
      await makeParty(NAMES.person, pki.ca, { notBefore: new Date('2025-01-01Z'), notAfter: new Date('2025-06-01Z') }),
      pki.ca,
    );
    const r = await one(await signedPdf(old, { signingTime: new Date('2025-03-01Z'), certs: [old.cert, pki.ca.cert] }));
    expect([r[0].status, r[0].reason]).toEqual(['electronic', 'expired-untimed']);
  });

  it('A7 revoked, its signer’s clock set before the revocation: not firma digital', async () => {
    const p = issuedBy(await makeParty(NAMES.person, pki.ca), pki.ca);
    const crl = await makeCrl(pki.ca, new Date('2026-12-01Z'), [[p.serial, new Date('2026-06-01Z')]]);
    const r = await one(
      await signedPdf(p, { signingTime: new Date('2026-05-01Z'), certs: [p.cert, pki.ca.cert], crls: [crl] }),
    );
    expect([r[0].status, r[0].reason]).toEqual(['electronic', 'revoked']);
    // With the list left out, revocation is not checked, and says so.
    const r2 = await one(await signedPdf(p, { signingTime: new Date('2026-11-30Z'), certs: [p.cert, pki.ca.cert] }));
    expect(r2[0].revocation).toEqual({ kind: 'not-checked', ocsp: false });
  });

  it('A8 a list from before the signing time is not "not revoked"', async () => {
    const p = issuedBy(await makeParty(NAMES.person, pki.ca), pki.ca);
    const crl = await makeCrl(pki.ca, new Date('2025-02-01Z'));
    const r = await one(await signedPdf(p, { signingTime: SIGNED, certs: [p.cert, pki.ca.cert], crls: [crl] }));
    expect(r[0].revocation).toEqual({ kind: 'stale', crlDate: '2025-02-01T00:00:00Z' });
  });

  it('A9 a repeated /ByteRange is one signature, and not the whole file', async () => {
    const pdf = await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] });
    const s = new TextDecoder('latin1').decode(pdf);
    const m = /\/ByteRange \[0 (\d+)\s+(\d+)\s+(\d+)\s*\]/.exec(s)!;
    const dup = cat(pdf, enc.encode(`\n5 0 obj << /ByteRange [0 ${m[1]} ${m[2]} ${m[3]}] >> endobj\n`));
    expect(findSignatures(dup)).toHaveLength(1);
    expect((await one(dup)).map((x) => [x.status, x.whole])).toEqual([['digital', false]]);
  });

  it('A10 a fake signature dictionary claiming the whole file is broken; the real one is not whole', async () => {
    const pdf = await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] });
    const s = new TextDecoder('latin1').decode(pdf);
    const m = /\/ByteRange \[0 (\d+)\s+(\d+)\s+(\d+)\s*\]/.exec(s)!;
    const b = Number(m[1]);
    const c = Number(m[2]);
    const tail = `\n6 0 obj << /ByteRange [0 ${b} ${c} XXXXXXXXXX] >> endobj\n`;
    const total = pdf.length + tail.length;
    const forged = cat(pdf, enc.encode(tail.replace('XXXXXXXXXX', String(total - c).padEnd(10, ' '))));
    const r = await one(forged);
    expect(r.map((x) => [x.status, x.whole])).toEqual([['digital', false]]);
    // A /ByteRange whose dictionary's /Contents isn't its gap is no signature (#329): not read.
  });

  it('a CRL from a certifier not allowed to sign lists never says "not revoked", but its "revoked" counts', async () => {
    const noCrlSign = await custom([['2.5.4.3', 'CA no crl']], pki.root, [BC(true), KU(1 << 5)]);
    const leaf = await custom([['2.5.4.3', 'Leaf nc']], noCrlSign, [KU(3)]);
    const good = await makeCrl({ ...noCrlSign }, new Date('2026-12-01Z'));
    const r = await one(
      await signedPdf(leaf, { signingTime: SIGNED, certs: [leaf.cert, noCrlSign.cert], crls: [good] }),
    );
    expect(r[0].revocation).toEqual({ kind: 'not-checked', ocsp: false });
    expect(r[0].status).toBe('digital');
    // The certifier's own signed word that it is revoked is not set aside (follow-up to #325).
    const revoked = await makeCrl({ ...noCrlSign }, new Date('2026-12-01Z'), [[leaf.serial, new Date('2026-06-01Z')]]);
    const r2 = await one(
      await signedPdf(leaf, { signingTime: SIGNED, certs: [leaf.cert, noCrlSign.cert], crls: [revoked] }),
    );
    expect(r2[0]).toMatchObject({ status: 'electronic', reason: 'revoked' });
  });
});
