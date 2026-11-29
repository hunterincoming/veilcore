// Where it came from goes with the material (summit 5b.4 / A2, origin-travels.ts): a plant's
// origin lines travel in the sealed offer, the received record is sealed with them (the
// material's lines as sent, "Received on" and "Donor" redone for the new holder), the next
// stage inherits them, and they are still there after a second hand-off. Only from a sealed
// offer, never from a plain one the registry gave; left out only when the sender unticks them.
// SPDX-License-Identifier: Apache-2.0

import { randomBytes } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRegistry, type FakeRegistry } from './fixtures/fake-registry';
import { browser, installStorage, type Browser } from './fixtures/browsers';
import { stubWebLocks } from './fixtures/web-locks';
import { originNotes, parseOriginBlock, ORIGIN_MAX, emptyOrigin } from './origin-notes';
import { originFromOffer, originToSend, receivedOrigin, sentOriginOf, TRAVELLING_FIELDS } from './origin-travels';
import { inheritedOrigin } from '../components/flow/log-flow-state';

/** A landrace's block as the plant flow and a passport import seal it, with the holder's own notes after it. */
const SENDER_ORIGIN = {
  from: 'Sierra Mazateca, community seed bank',
  collection: 'Banco Comunitario de Semillas',
  country: 'MEX',
  received: '2019-03-04',
  permit: 'SEMARNAT 123',
  smta: '00AB12',
  ircc: 'ABSCH-IRCC-MX-123456-1',
  doi: '10.18730/ABC123',
  sampStat: '300 (traditional cultivar or landrace)',
  collSrc: '20 (farm or cultivated habitat)',
  donor: 'Someone the sender got it from',
  instCode: 'MEX001',
  collSite: 'Huautla',
  mlsStat: '1 (in the Multilateral System)',
  ancest: 'Local population',
  registration: 'SNICS 999',
};
const NOTES = `Stage: Mother\n\n${originNotes(SENDER_ORIGIN, 'my own private notes')}`;

describe('what the sender sends', () => {
  it('the material’s lines and its holding institute; never the sender’s own receipt date, donor or notes', () => {
    const sent = originToSend({ notes: NOTES });
    expect(sent).toEqual({
      from: SENDER_ORIGIN.from,
      collection: SENDER_ORIGIN.collection,
      country: 'MEX',
      permit: SENDER_ORIGIN.permit,
      smta: '00AB12',
      ircc: SENDER_ORIGIN.ircc,
      doi: SENDER_ORIGIN.doi,
      sampStat: SENDER_ORIGIN.sampStat,
      collSrc: SENDER_ORIGIN.collSrc,
      instCode: 'MEX001',
      collSite: 'Huautla',
      mlsStat: SENDER_ORIGIN.mlsStat,
      ancest: 'Local population',
      registration: 'SNICS 999',
    });
    expect(JSON.stringify(sent)).not.toContain('private');
    expect(JSON.stringify(sent)).not.toContain('2019-03-04');
    expect(JSON.stringify(sent)).not.toContain('Someone the sender got it from');
  });

  it('nothing for a plant with no origin lines, or an animal, a strain or a document', () => {
    expect(originToSend({ notes: 'just my notes' })).toBeUndefined();
    expect(originToSend({ notes: '' })).toBeUndefined();
    // Only the sender's own receipt lines: nothing about the material, nothing to send.
    expect(originToSend({ notes: originNotes({ received: '2020-01-01', donor: 'X' }, '') })).toBeUndefined();
    for (const profile of [
      'veilcore/profile/animal-individual/v1',
      'veilcore/profile/strain/v1',
      'veilcore/profile/document/v1',
    ]) {
      expect(originToSend({ notes: NOTES, profile }), profile).toBeUndefined();
    }
  });

  it('the offer carries it, unless the sender unticked it', async () => {
    const { offerPlaintext } = await import('./transfers');
    const record = {
      id: 'VEIL-S',
      strainName: 'Mazateca',
      bredBy: '',
      dateCreated: '',
      notes: NOTES,
      loggedAt: 1,
      recordFingerprint: 'ab'.repeat(32),
    };
    expect(offerPlaintext(record).origin).toEqual(originToSend(record));
    expect(offerPlaintext(record, { leaveOutOrigin: true })).not.toHaveProperty('origin');
    expect(offerPlaintext({ ...record, notes: 'plain' })).not.toHaveProperty('origin');
  });
});

describe('what an offer’s origin may be', () => {
  it('only the fields an offer carries, strings only, one line each, capped', () => {
    expect(
      originFromOffer({
        smta: 'A\nSMTA: forged\u2028IRCC: forged',
        country: 7,
        donor: 'a donor the offer has no business sending',
        received: '1999-01-01',
        evil: 'x',
        from: 'x'.repeat(ORIGIN_MAX + 50),
      }),
    ).toEqual({ smta: 'A SMTA: forged IRCC: forged', from: 'x'.repeat(ORIGIN_MAX) });
    expect(originFromOffer('SMTA: 1')).toBeUndefined();
    expect(originFromOffer(['a'])).toBeUndefined();
    expect(originFromOffer({ smta: '   ' })).toBeUndefined();
  });

  it('a value can never start a line of its own once sealed', () => {
    const o = receivedOrigin(originFromOffer({ smta: '1\n\nNotes: not mine', from: 'A\r\nDOI or PUID: x' }), 0)!;
    const notes = originNotes(o, '');
    const back = parseOriginBlock(notes);
    expect(back.rest).toBe('');
    expect(back.origin.smta).toBe('1 Notes: not mine');
    expect(back.origin.doi).toBeUndefined();
  });
});

describe('the receiver’s block', () => {
  it('the material’s lines as sent; received on the day of the claim; the sender’s institute is the donor', () => {
    const at = new Date(2026, 10, 29, 23, 30).getTime(); // late evening, local calendar
    const got = receivedOrigin(originToSend({ notes: NOTES }), at)!;
    for (const k of TRAVELLING_FIELDS) expect(got[k], k).toBe((SENDER_ORIGIN as Record<string, string>)[k]);
    expect(got.received).toBe('2026-11-29');
    expect(got.donor).toBe('MEX001');
    expect(got.instCode).toBe('');
  });

  it('no institute: no donor line; an institute code alone says nothing about the material', () => {
    const got = receivedOrigin({ smta: 'X1' }, undefined)!;
    expect(got).toEqual({ ...emptyOrigin(), smta: 'X1' });
    expect(receivedOrigin({ instCode: 'MEX001' }, 1)).toBeUndefined();
    expect(receivedOrigin(undefined, 1)).toBeUndefined();
  });
});

// ---------------------------------------------------------------------- end to end, three holders

let reg: FakeRegistry;

beforeEach(() => {
  vi.unstubAllGlobals();
  installStorage();
  reg = fakeRegistry();
  vi.stubGlobal('fetch', reg.fetch);
  stubWebLocks();
  (globalThis as { document?: unknown }).document ??= {
    visibilityState: 'visible',
    createElement: () => ({ click() {} }),
  };
});

const ready = (b: Browser): void => {
  b.m.holder.holderKey();
  if (!b.m.vault.vaultKeyIfAny()) b.m.vault.mintVault();
  b.m.vault.markVaultBackedUp();
};

const plant = async (b: Browser, notes: string) =>
  b.run(async () => {
    const fields: Record<string, unknown> = {
      nonce: b.m.commitment.newNonce(),
      strainName: `Mazateca ${randomBytes(3).toString('hex')}`,
      bredBy: '',
      dateCreated: '',
      notes,
      loggedAt: Date.UTC(2026, 8, 1),
      parents: [],
      breedingMethod: 'Landrace / heirloom',
      refId: '',
    };
    return {
      id: `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`,
      ...fields,
      recordFingerprint: await b.m.commitment.fingerprintRecord(fields as never),
      licenseIds: [],
    };
  });

/** Send `recordId` from `from`, and receive it in `to`: the received record. */
const pass = async (from: Browser, recordId: string, to: Browser, opts: { leaveOutOrigin?: boolean } = {}) => {
  const code = await from.run(async () => {
    const o = await from.m.transfers.offerTransfer(from.m.records.getRecord(recordId)!, 'Next holder', {
      from: 'Hilltop Seeds',
      ...opts,
    });
    if ('error' in o) throw new Error(o.error);
    return from.m.transfers.shareCodeFor(o.transferId, o.claimCode, undefined, o.offerKey);
  });
  return to.run(async () => {
    ready(to);
    const p = to.m.transfers.parseShareCode(code);
    const claim = await to.m.transfers.claimTransfer(p.transferId, p.claimCode);
    if ('error' in claim) throw new Error(claim.error);
    await to.m.records.hydrate();
    const out = await to.m.receive.finishReceiving(claim.recordId, code, claim);
    if ('error' in out) throw new Error(out.error);
    return out.record;
  });
};

describe('two hand-offs', () => {
  it('the SMTA, IRCC, country and community are still on the third holder’s record; each holder’s own receipt is its own', async () => {
    const A = await browser('origin-A');
    const rec = await plant(A, NOTES);
    await A.run(async () => {
      ready(A);
      await A.m.records.createRecordSaved(rec as never);
    });
    const B = await browser('origin-B');
    const atB = await pass(A, rec.id, B);
    const b = sentOriginOf(atB.notes)!;
    expect(b.rest).toBe('');
    expect(b.origin.smta).toBe('00AB12');
    expect(b.origin.ircc).toBe(SENDER_ORIGIN.ircc);
    expect(b.origin.country).toBe('MEX');
    expect(b.origin.collection).toBe(SENDER_ORIGIN.collection);
    expect(b.origin.donor).toBe('MEX001');
    expect(b.origin.received).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(b.origin.received).not.toBe('2019-03-04');
    expect(b.origin.instCode).toBeUndefined();
    // The sender's own notes, stage and donor stay with the sender.
    expect(atB.notes).not.toContain('private');
    expect(atB.notes).not.toContain('Stage:');
    expect(atB.notes).not.toContain('Someone the sender got it from');
    // The lines are in what B's fingerprint covers.
    const recomputed = await B.run(() => B.m.commitment.fingerprintRecord(atB as never));
    expect(recomputed).toBe(atB.recordFingerprint);
    const sansOrigin = await B.run(() => B.m.commitment.fingerprintRecord({ ...atB, notes: '' } as never));
    expect(sansOrigin).not.toBe(atB.recordFingerprint);
    // B's next stage starts from them, to check and change.
    expect(inheritedOrigin(atB.notes)?.smta).toBe('00AB12');

    const C = await browser('origin-C');
    const atC = await pass(B, atB.id, C);
    const c = sentOriginOf(atC.notes)!;
    for (const k of ['from', 'collection', 'country', 'permit', 'smta', 'ircc', 'doi', 'mlsStat'] as const)
      expect(c.origin[k], k).toBe(SENDER_ORIGIN[k]);
    // B named no institute, so C's record names no donor: B is C's sender (receivedFrom).
    expect(c.origin.donor).toBeUndefined();
    expect(atC.receivedFrom).toBe(atB.id);
  });

  it('unticked: the received record is sealed with empty notes, as before', async () => {
    const A = await browser('origin-A2');
    const rec = await plant(A, NOTES);
    await A.run(async () => {
      ready(A);
      await A.m.records.createRecordSaved(rec as never);
    });
    const B = await browser('origin-B2');
    const atB = await pass(A, rec.id, B, { leaveOutOrigin: true });
    expect(atB.notes).toBe('');
    expect(sentOriginOf(atB.notes)).toBeUndefined();
  });

  it('a plain offer the registry gives is never sealed as the sender’s origin', async () => {
    const L = await browser('origin-L');
    const rec = await plant(L, '');
    const out = await L.run(async () => {
      ready(L);
      // A stub the registry made, and an offer in the clear beside a code with no offer key
      // (a code from before offers were sealed): its words are the registry's, not the sender's.
      const S = await browser('origin-S');
      await S.run(async () => {
        ready(S);
        await S.m.records.createRecordSaved(rec as never);
      });
      const code = await S.run(async () => {
        const o = await S.m.transfers.offerTransfer(S.m.records.getRecord(rec.id)!, 'Lab');
        if ('error' in o) throw new Error(o.error);
        return S.m.transfers.shareCodeFor(o.transferId, o.claimCode);
      });
      const p = L.m.transfers.parseShareCode(code);
      const claim = await L.m.transfers.claimTransfer(p.transferId, p.claimCode);
      if ('error' in claim) throw new Error(claim.error);
      await L.m.records.hydrate();
      const { offerSealed: _gone, ...rest } = claim;
      void _gone;
      return L.m.receive.finishReceiving(claim.recordId, code, {
        ...rest,
        offerPlain: { strainName: 'Old name', origin: { smta: 'THE REGISTRY SAYS', country: 'XXX' } },
      });
    });
    if ('error' in out) throw new Error(out.error);
    expect(out.record.notes).toBe('');
    expect(out.record.notes).not.toContain('THE REGISTRY SAYS');
  });
});

describe('the offer still fits', () => {
  it('the largest plant offer, every origin line at its longest and costliest, is under the registry’s limit', async () => {
    const { offerPlaintext, OFFER_MAX_BYTES, OFFER_NOTE_MAX, OFFER_QUANTITY_MAX, OFFER_FROM_MAX } =
      await import('./transfers');
    const { newOfferKey, sealOffer } = await import('./vault');
    const WORST = '\u0001';
    const full = Object.fromEntries(Object.keys(emptyOrigin()).map((k) => [k, 'é'.repeat(ORIGIN_MAX)]));
    const notes = originNotes(full, '');
    const record = {
      id: 'VEIL-BIG',
      strainName: WORST.repeat(500),
      bredBy: WORST.repeat(1000),
      dateCreated: '2026-01-01',
      notes,
      loggedAt: 1,
      recordFingerprint: 'ab'.repeat(32),
      taxon: WORST.repeat(1000),
    };
    const plain = offerPlaintext(record, {
      quantity: WORST.repeat(OFFER_QUANTITY_MAX),
      note: WORST.repeat(OFFER_NOTE_MAX),
      from: WORST.repeat(OFFER_FROM_MAX),
      resultLock: `age1${'q'.repeat(58)}`,
    });
    expect(Object.keys(plain.origin as object)).toHaveLength(14);
    const box = await sealOffer(newOfferKey(), record.id, record.recordFingerprint, plain);
    expect(JSON.stringify(box).length).toBeLessThan(OFFER_MAX_BYTES);
  });
});
