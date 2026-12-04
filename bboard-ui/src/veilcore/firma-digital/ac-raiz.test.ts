// The pinned AC Raíz certificates (ac-raiz.ts): each pin matches its bytes, the two roots are
// what they say, and every licensed certifier's certificate kept here chains to one of them
// with this site's own checks (real RSA signatures: SHA-1 under AC Raíz 2007, SHA-512 under
// AC Raíz 2016).
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { AC_RAIZ_ROOTS, LICENSED_CERTIFIERS, LICENSED_INTERMEDIATES } from './ac-raiz';
import { acRaizTrust, certifierOf, chainRootOf } from './verify';
import { OIDS, attr, parseCert } from './x509';

const der = (b64: string) => Uint8Array.from(Buffer.from(b64, 'base64'));

describe('the pinned roots', () => {
  it('each pin is the SHA-256 of its certificate', () => {
    for (const p of [...AC_RAIZ_ROOTS, ...LICENSED_INTERMEDIATES])
      expect(createHash('sha256').update(der(p.der)).digest('hex'), p.name).toBe(p.sha256);
  });

  it('are AC Raíz 2007 and AC Raíz 2016, by their official fingerprints', () => {
    expect(AC_RAIZ_ROOTS.map((r) => [r.name, r.sha256])).toEqual([
      ['AC Raíz 2007', 'cc85ed4934c07c6b34c3429ab37ff3883ea988eca5daf117bd4d5f185b3bd463'],
      ['AC Raíz 2016', '975c663546ed8923d132256f2f3300838e3fe01e04e37739e954ff931e9f8ba4'],
    ]);
    const [r07, r16] = AC_RAIZ_ROOTS.map((r) => parseCert(der(r.der)));
    expect(attr(r07.subject, OIDS.cn)).toBe('AC Raíz');
    expect(attr(r07.subject, OIDS.o)).toBe('Infraestructura de Firma Digital');
    expect(r07.notAfter).toBe('2027-11-17T13:25:39Z');
    expect(attr(r16.subject, OIDS.cn)).toBe('AC Raíz de la República Argentina');
    expect(r16.notAfter).toBe('2036-06-30T15:07:57Z');
    for (const r of [r07, r16]) expect(r.ca).toBe(true);
  });

  it('every licensed certifier’s certificate chains to a pinned root with this site’s checks', async () => {
    const trust = await acRaizTrust();
    const roots: string[] = [];
    for (const p of LICENSED_INTERMEDIATES) {
      const root = await chainRootOf(der(p.der), { roots: trust.roots, helpers: [] });
      expect(root, p.name).toBeDefined();
      roots.push(root!);
      const c = parseCert(der(p.der));
      expect(certifierOf(c), p.name).toEqual({ name: p.name, listed: true });
      expect(c.ca).toBe(true);
    }
    expect(new Set(roots)).toEqual(new Set(['AC Raíz 2007', 'AC Raíz 2016']));
  });

  it('a certifier’s certificate with one byte changed chains to nothing', async () => {
    const trust = await acRaizTrust();
    const b = der(LICENSED_INTERMEDIATES[4].der);
    b[b.length - 10] ^= 1;
    expect(await chainRootOf(b, { roots: trust.roots, helpers: [] })).toBeUndefined();
  });

  it('lists the six licensed certifiers of 3 Dec 2026', () => {
    expect(Object.values(LICENSED_CERTIFIERS)).toEqual([
      'AC ONTI',
      'AC MODERNIZACIÓN-PFDR',
      'AC ENCODE',
      'AC LAKAUT',
      'AC BOX CUSTODIA DE ARCHIVOS',
      'AC DIGILOGIX',
    ]);
  });
});
