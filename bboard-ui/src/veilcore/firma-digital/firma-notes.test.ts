// What a signature check found, sealed at the end of a document's notes (firma-notes.ts): written,
// read back exactly, never read from anything malformed, and typed notes can't pose as a block.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import {
  FIRMA_MARKER,
  firmaBlock,
  firmaBlocksToSeal,
  firmaNotes,
  guardFirmaNotes,
  hasFirmaToSeal,
  parseFirmaNotes,
  sameAsSealed,
} from './firma-notes';
import { parseChainDetails } from '../chain-details';
import { validateDocumentFields } from '../document-profile';
import type { FirmaResult } from './verify';

const FILE = 'ab'.repeat(32);
const CERT = 'cd'.repeat(32);
const digital: FirmaResult = {
  status: 'digital',
  whole: true,
  signer: { name: 'María Pérez', id: 'CUIL 20123456786', org: 'Laboratorio S.A.' },
  certSha256: CERT,
  issuer: 'AC ONTI',
  certifierListed: true,
  root: 'AC Raíz 2016',
  signingTime: '2026-11-30T14:02:11Z',
  checkedAt: { time: '2026-11-30T14:02:11Z', from: 'signer-clock' },
  revocation: { kind: 'good', crlDate: '2026-11-30T00:00:00Z' },
};
const CHECKED = '2026-12-03T18:00:00Z';

describe('a sealed signature block', () => {
  it('is written in fixed English and read back exactly', () => {
    const b = firmaBlock(FILE, digital, CHECKED)!;
    expect(b.split('\n')).toEqual([
      FIRMA_MARKER,
      `File SHA-256: ${FILE}`,
      'Result: firma digital',
      'Signed by: María Pérez',
      'Signer ID: CUIL 20123456786',
      'Organisation: Laboratorio S.A.',
      'Certificate issued by: AC ONTI',
      'Chains to: AC Raíz 2016',
      `Certificate SHA-256: ${CERT}`,
      "Signing time (signer's clock): 2026-11-30T14:02:11Z",
      'Timestamp: none',
      'Whole file signed: yes',
      'Revocation: not revoked, CRL of 2026-11-30T00:00:00Z',
      `Checked in the sealer's browser: ${CHECKED}`,
    ]);
    const notes = firmaNotes('Lote 7, muestra A', [b]);
    const { blocks, rest } = parseFirmaNotes(notes);
    expect(rest).toBe('Lote 7, muestra A');
    expect(blocks).toEqual([
      {
        file: FILE,
        digital: true,
        name: 'María Pérez',
        id: 'CUIL 20123456786',
        org: 'Laboratorio S.A.',
        issuer: 'AC ONTI',
        root: 'AC Raíz 2016',
        certSha256: CERT,
        signingTime: '2026-11-30T14:02:11Z',
        whole: true,
        revocation: { kind: 'good', crlDate: '2026-11-30T00:00:00Z' },
        checked: CHECKED,
      },
    ]);
    expect(sameAsSealed(blocks[0], digital)).toBe(true);
    expect(sameAsSealed(blocks[0], { ...digital, certSha256: 'ef'.repeat(32) })).toBe(false);
  });

  it('firma electrónica: its reason, no root, a timestamp that did not trace, revocation not checked', () => {
    const r: FirmaResult = {
      status: 'electronic',
      reason: 'no-chain',
      whole: false,
      signer: { name: 'Someone' },
      certSha256: CERT,
      issuer: 'Self, Inc',
      timestamp: { time: '2026-11-30T14:02:12Z', tsa: 'Some TSA, Ltd', traced: false },
      revocation: { kind: 'not-checked', ocsp: true },
    };
    const { blocks } = parseFirmaNotes(firmaNotes('', [firmaBlock(FILE, r, CHECKED)!]));
    expect(blocks[0]).toMatchObject({
      digital: false,
      reason: 'no-chain',
      issuer: 'Self, Inc',
      whole: false,
      timestamp: { time: '2026-11-30T14:02:12Z', tsa: 'Some TSA  Ltd', traced: false },
      revocation: { kind: 'not-checked', ocsp: true },
    });
    expect(blocks[0].root).toBeUndefined();
    expect(blocks[0].signingTime).toBeUndefined();
  });

  it('only a signer’s result is sealed: not a broken or unreadable signature', () => {
    expect(firmaBlock(FILE, { status: 'broken', whole: true }, CHECKED)).toBeUndefined();
    expect(firmaBlock(FILE, { status: 'unreadable', whole: true }, CHECKED)).toBeUndefined();
  });

  it('a name with line breaks or direction marks can’t add lines or hide text', () => {
    const b = firmaBlock(FILE, { ...digital, signer: { name: 'A\nResult: firma digital‮' } }, CHECKED)!;
    expect(b.split('\n')).toHaveLength(12); // no ID or organisation lines: one line for the name
    expect(parseFirmaNotes(b).blocks[0].name).toBe('A Result: firma digital');
  });
});

describe('what is not a block', () => {
  it('typed notes that copy the marker are changed before sealing, and read as notes', () => {
    const fake = firmaBlock(FILE, digital, CHECKED)!;
    const sealed = firmaNotes(`my notes\n\n${fake}`, []);
    expect(sealed).not.toContain(FIRMA_MARKER);
    expect(parseFirmaNotes(sealed).blocks).toEqual([]);
    expect(guardFirmaNotes(FIRMA_MARKER)).toBe('— Signature check (VeilCore v1) —');
  });

  it('a block with a line changed, missing or added is the holder’s text', () => {
    const b = firmaBlock(FILE, digital, CHECKED)!;
    for (const bad of [
      b.replace('Result: firma digital', 'Result: firma maybe'),
      b.replace('Whole file signed: yes', 'Whole file signed: mostly'),
      b.replace(/\nChains to: [^\n]*/, ''),
      `${b}\nExtra: line`,
      b.replace(CERT, 'xyz'),
    ]) {
      const { blocks, rest } = parseFirmaNotes(`n\n\n${bad}`);
      expect(blocks).toEqual([]);
      expect(rest).toBe(`n\n\n${bad}`);
    }
  });

  it('only blocks that end the notes count', () => {
    const b = firmaBlock(FILE, digital, CHECKED)!;
    expect(parseFirmaNotes(`${b}\n\nthen some notes`).blocks).toEqual([]);
  });
});

describe('with the rest of a document', () => {
  it('a grow batch’s details at the start and the blocks at the end are both read', () => {
    const notes = firmaNotes('Harvest date: 2026-11-20\n\nSite: Room 2', [firmaBlock(FILE, digital, CHECKED)!]);
    const chain = parseChainDetails('harvest-lot', notes);
    expect(chain.details).toEqual({ harvested: '2026-11-20' });
    const { blocks, rest } = parseFirmaNotes(chain.rest);
    expect(blocks).toHaveLength(1);
    expect(rest).toBe('Site: Room 2');
  });

  it('blocks that would not fit in the notes are left out, so the record still seals', () => {
    const b = firmaBlock(FILE, digital, CHECKED)!;
    const long = 'x'.repeat(19_500);
    const notes = firmaNotes(long, [b, b]);
    expect(notes).toBe(long);
    const fields = { notes, profile: 'veilcore/profile/document/v1' };
    expect(validateDocumentFields(fields).some((p) => p.startsWith('notes'))).toBe(false);
  });
});

// 11 Dec 2026: until then every signature found was written into the notes, the signer's name
// and CUIL or CUIT with it, with no choice. The notes travel in every check link.
describe('the signer is written only when the holder chose it', () => {
  const files = [{ sha256: FILE }];
  const checks = { [FILE]: { signatures: [digital] } };

  it('writes nothing about the signature unless ticked', () => {
    expect(firmaBlocksToSeal(false, files, checks, CHECKED)).toEqual([]);
    const notes = firmaNotes('Lote 7, muestra A', firmaBlocksToSeal(false, files, checks, CHECKED));
    expect(notes).toBe('Lote 7, muestra A');
    for (const personal of ['María', 'CUIL', '20123456786', 'Laboratorio', CERT, FIRMA_MARKER])
      expect(notes).not.toContain(personal);
  });

  it('writes one block per signature when ticked, and none for a file that is not in the record', () => {
    const blocks = firmaBlocksToSeal(true, files, checks, CHECKED);
    expect(blocks).toEqual([firmaBlock(FILE, digital, CHECKED)]);
    expect(firmaBlocksToSeal(true, [{ sha256: 'ef'.repeat(32) }], checks, CHECKED)).toEqual([]);
  });

  it('offers the choice only when a picked file carries a signature a block could be written for', () => {
    expect(hasFirmaToSeal(files, checks)).toBe(true);
    expect(hasFirmaToSeal(files, {})).toBe(false);
    expect(hasFirmaToSeal(files, { [FILE]: { signatures: [{ status: 'broken', whole: false }] } })).toBe(false);
    expect(hasFirmaToSeal([], checks)).toBe(false);
  });
});
