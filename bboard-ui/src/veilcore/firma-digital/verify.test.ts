// Checking a firma digital in a PDF: with a made-up test chain (fixtures/firma-test-pki.ts, test
// only), and against the real pinned AC Raíz certificates. The site's own trust is the two
// pinned roots and nothing else; the test root is passed to checkPdfWith here and never reaches
// a production build.
// SPDX-License-Identifier: Apache-2.0
import { beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { acRaizTrust, checkPdf, checkPdfWith, signerResults, type Trust } from './verify';
import { findSignatures } from './pdf';
import { makeCrl, makeParty, issuedBy, signedPdf, testPki, NAMES } from '../fixtures/firma-test-pki';

type Pki = Awaited<ReturnType<typeof testPki>>;
let pki: Pki;
let trust: Trust;
const at = (s: string) => new Date(s);
const SIGNED = at('2026-11-30T14:02:11Z');

beforeAll(async () => {
  pki = await testPki();
  trust = { roots: [{ name: 'TEST ROOT', der: pki.root.cert }], helpers: [] };
});

const one = async (pdf: Uint8Array, t: Trust = trust) => {
  const c = await checkPdfWith(pdf, t, '2026-12-03T12:00:00Z');
  expect(c.pdf).toBe(true);
  expect(c.signatures).toHaveLength(1);
  return c.signatures[0];
};

describe('a PDF signed under a chain the check trusts', () => {
  it('is firma digital: the signer, their CUIL, who issued it, the root, and the signer’s own clock', async () => {
    const pdf = await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] });
    const r = await one(pdf);
    expect(r.status).toBe('digital');
    expect(r.signer).toEqual({ name: 'María Test Pérez', id: 'CUIL 20123456786' });
    expect(r.issuer).toBe('TEST AC');
    expect(r.certifierListed).toBe(false);
    expect(r.root).toBe('TEST ROOT');
    expect(r.signingTime).toBe('2026-11-30T14:02:11Z');
    expect(r.checkedAt).toEqual({ time: '2026-11-30T14:02:11Z', from: 'signer-clock' });
    expect(r.whole).toBe(true);
    expect(r.revocation).toEqual({ kind: 'not-checked', ocsp: false });
  });

  it('names the organisation when the certificate has one (ECDSA key)', async () => {
    const pdf = await signedPdf(pki.employee, { signingTime: SIGNED, certs: [pki.employee.cert, pki.ca.cert] });
    const r = await one(pdf);
    expect(r.status).toBe('digital');
    expect(r.signer).toEqual({ name: 'Juan Test Gómez', id: 'CUIL 27123456780', org: 'Laboratorio de Prueba S.A.' });
  });

  it('finds the certifier among the helper certificates when the PDF leaves it out', async () => {
    const pdf = await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert] });
    expect((await one(pdf)).status).toBe('electronic');
    expect((await one(pdf, { ...trust, helpers: [pki.ca.cert] })).status).toBe('digital');
  });

  it('reads a BER signature (indefinite lengths, as Java signing tools write)', async () => {
    const pdf = await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert], ber: true });
    expect((await one(pdf)).status).toBe('digital');
  });

  it('checks an older signature with no signed attributes', async () => {
    const pdf = await signedPdf(pki.person, {
      certs: [pki.person.cert, pki.ca.cert],
      noSignedAttrs: true,
      subFilter: 'adbe.pkcs7.detached',
    });
    const r = await one(pdf);
    expect(r.status).toBe('digital');
    // No signing time in the signature: validity is judged at the time of the check, and said so.
    expect(r.checkedAt).toEqual({ time: '2026-12-03T12:00:00Z', from: 'now' });
  });
});

describe('what the check refuses or marks down', () => {
  it('a changed byte in the signed part: the signature no longer matches', async () => {
    const pdf = await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] });
    const i = new TextDecoder().decode(pdf).indexOf('OK.');
    pdf[i] = 'N'.charCodeAt(0);
    expect((await one(pdf)).status).toBe('broken');
  });

  it('bytes added after signing: still the signature, but not the whole file', async () => {
    const pdf = await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert] });
    const more = new Uint8Array([...pdf, ...new TextEncoder().encode('% added later\n')]);
    const r = await one(more);
    expect(r.status).toBe('digital');
    expect(r.whole).toBe(false);
  });

  it('a certificate that does not chain to the trusted root is firma electrónica', async () => {
    const rogueRoot = await makeParty(NAMES.root, undefined, { ca: true });
    issuedBy(rogueRoot, rogueRoot);
    const rogueCa = issuedBy(await makeParty(NAMES.ca, rogueRoot, { ca: true }), rogueRoot);
    const signer = issuedBy(await makeParty(NAMES.person, rogueCa), rogueCa);
    const pdf = await signedPdf(signer, { signingTime: SIGNED, certs: [signer.cert, rogueCa.cert, rogueRoot.cert] });
    const r = await one(pdf);
    expect(r.status).toBe('electronic');
    expect(r.reason).toBe('no-chain');
    expect(r.signer?.name).toBe('María Test Pérez');
    expect(r.root).toBeUndefined();
  });

  it('a self-signed certificate is firma electrónica', async () => {
    const self = await makeParty(NAMES.person);
    issuedBy(self, self);
    const r = await one(await signedPdf(self, { signingTime: SIGNED }));
    expect(r.status).toBe('electronic');
    expect(r.reason).toBe('no-chain');
  });

  it('a certificate not valid at the signing time is not firma digital', async () => {
    const old = issuedBy(
      await makeParty(NAMES.person, pki.ca, {
        notBefore: at('2025-01-01T00:00:00Z'),
        notAfter: at('2026-01-01T00:00:00Z'),
      }),
      pki.ca,
    );
    const r = await one(await signedPdf(old, { signingTime: SIGNED, certs: [old.cert, pki.ca.cert] }));
    expect(r.status).toBe('electronic');
    expect(r.reason).toBe('not-valid-then');
  });

  it('a certificate meant for certifiers only can’t sign as a person', async () => {
    const wrong = issuedBy(await makeParty(NAMES.person, pki.ca, { keyUsage: 1 << 5 }), pki.ca);
    const r = await one(await signedPdf(wrong, { signingTime: SIGNED, certs: [wrong.cert, pki.ca.cert] }));
    expect(r.status).toBe('electronic');
    expect(r.reason).toBe('key-usage');
  });

  it('SHA-1 is refused', async () => {
    const pdf = await signedPdf(pki.person, {
      signingTime: SIGNED,
      certs: [pki.person.cert, pki.ca.cert],
      digest: 'SHA-1',
    });
    expect((await one(pdf)).status).toBe('unsupported');
  });

  it('a signature without its signer’s certificate can’t be read', async () => {
    const pdf = await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.ca.cert] });
    expect((await one(pdf)).status).toBe('unreadable');
  });

  it('a file that is not a PDF, or a PDF with no signature', async () => {
    expect(await checkPdfWith(new TextEncoder().encode('hello'), trust)).toEqual({ pdf: false, signatures: [] });
    expect(await checkPdfWith(new TextEncoder().encode('%PDF-1.7\n%%EOF\n'), trust)).toEqual({
      pdf: true,
      signatures: [],
    });
  });
});

describe('revocation: only from a list the file carries', () => {
  it('a CRL from the certifier that doesn’t list the certificate', async () => {
    const crl = await makeCrl(pki.ca, at('2026-12-01T00:00:00Z'));
    const r = await one(
      await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert], crls: [crl] }),
    );
    expect(r.status).toBe('digital');
    expect(r.revocation).toEqual({ kind: 'good', crlDate: '2026-12-01T00:00:00Z' });
  });

  it('revoked before the signing time: not firma digital (Adobe’s revocation archive)', async () => {
    const crl = await makeCrl(pki.ca, at('2026-11-30T00:00:00Z'), [[pki.person.serial, at('2026-11-01T00:00:00Z')]]);
    const r = await one(
      await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert], adbeCrls: [crl] }),
    );
    expect(r.status).toBe('electronic');
    expect(r.reason).toBe('revoked');
    expect(r.revocation).toEqual({ kind: 'revoked', at: '2026-11-01T00:00:00Z', crlDate: '2026-11-30T00:00:00Z' });
  });

  it('revoked after a trusted signing time: still firma digital, and the revocation is reported', async () => {
    const crl = await makeCrl(pki.ca, at('2026-12-02T00:00:00Z'), [[pki.person.serial, at('2026-12-01T00:00:00Z')]]);
    const r = await one(
      await signedPdf(pki.person, {
        signingTime: SIGNED,
        certs: [pki.person.cert, pki.ca.cert],
        crls: [crl],
        tsa: { party: pki.tsa, time: SIGNED },
      }),
    );
    expect(r.checkedAt?.from).toBe('timestamp');
    expect(r.status).toBe('digital');
    expect(r.revocation?.kind).toBe('revoked');
  });

  it('revoked, with only the signer’s clock to date it: not firma digital, whatever date it gives', async () => {
    const crl = await makeCrl(pki.ca, at('2026-12-02T00:00:00Z'), [[pki.person.serial, at('2026-12-01T00:00:00Z')]]);
    const r = await one(
      await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert], crls: [crl] }),
    );
    expect([r.status, r.reason]).toEqual(['electronic', 'revoked']);
  });

  it('a CRL signed by someone else is ignored', async () => {
    const other = await makeParty(NAMES.ca, undefined, { ca: true });
    const forged = await makeCrl({ ...other, name: NAMES.ca }, at('2026-11-30T00:00:00Z'), [
      [pki.person.serial, at('2026-11-01T00:00:00Z')],
    ]);
    const r = await one(
      await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert, pki.ca.cert], crls: [forged] }),
    );
    expect(r.status).toBe('digital');
    expect(r.revocation).toEqual({ kind: 'not-checked', ocsp: false });
  });
});

describe('a timestamp in the signature', () => {
  it('from a TSA under the trusted root: its time is the signing time used, not the signer’s clock', async () => {
    const pdf = await signedPdf(pki.person, {
      signingTime: at('2020-01-01T00:00:00Z'), // a wrong clock: outside the certificate's validity
      certs: [pki.person.cert, pki.ca.cert],
      tsa: { party: pki.tsa, time: SIGNED },
    });
    const r = await one(pdf);
    expect(r.timestamp).toEqual({ time: '2026-11-30T14:02:11Z', tsa: 'TEST TSA', traced: true });
    expect(r.checkedAt).toEqual({ time: '2026-11-30T14:02:11Z', from: 'timestamp' });
    expect(r.status).toBe('digital');
  });

  it('from a TSA that doesn’t chain: reported, not used', async () => {
    const tsa = await makeParty(NAMES.tsa, undefined, { timeStamping: true });
    issuedBy(tsa, tsa);
    const r = await one(
      await signedPdf(pki.person, {
        signingTime: SIGNED,
        certs: [pki.person.cert, pki.ca.cert],
        tsa: { party: tsa, time: SIGNED },
      }),
    );
    expect(r.timestamp?.traced).toBe(false);
    expect(r.checkedAt?.from).toBe('signer-clock');
  });
});

describe('the site’s own trust: AC Raíz 2007 and 2016, nothing else', () => {
  it('a PDF signed under the test chain is never firma digital on the site', async () => {
    const pdf = await signedPdf(pki.person, {
      signingTime: SIGNED,
      certs: [pki.person.cert, pki.ca.cert, pki.root.cert],
    });
    const c = await checkPdf(pdf);
    expect(c.signatures[0].status).toBe('electronic');
    expect(c.signatures[0].reason).toBe('no-chain');
    expect(signerResults(c)).toHaveLength(1);
  });

  it('the trust is exactly the two pinned roots', async () => {
    const t = await acRaizTrust();
    expect(t.roots.map((r) => r.name)).toEqual(['AC Raíz 2007', 'AC Raíz 2016']);
    expect(t.helpers.length).toBe(11);
  });

  it('no file the site ships imports the test chain', () => {
    const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
    const offenders: string[] = [];
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) && !p.endsWith('firma-test-pki.ts'))
          if (fs.readFileSync(p, 'utf8').includes('firma-test-pki')) offenders.push(p);
      }
    };
    walk(src);
    expect(offenders).toEqual([]);
  });

  it('finds one signature per signature dictionary', async () => {
    const pdf = await signedPdf(pki.person, { signingTime: SIGNED, certs: [pki.person.cert] });
    expect(findSignatures(pdf)).toHaveLength(1);
  });
});
