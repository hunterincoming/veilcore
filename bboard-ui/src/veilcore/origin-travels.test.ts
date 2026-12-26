// Where it came from goes with the material (summit 5b.4 / A2, origin-travels.ts), in two kinds
// the sender chooses on every send (review of #254, F1): each goes only when ticked (agreements
// too since 23 Dec 2026: they can say who the sender is, sample-number.ts), and a later holder
// sends them on only if that holder ticks them too. The received record is sealed with exactly the lines sent,
// nothing worked out for the receiver (F2). Only from a sealed offer, never from a plain one the
// registry gave; only for plants, on both sides.
// SPDX-License-Identifier: Apache-2.0

import { randomBytes } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRegistry, type FakeRegistry } from './fixtures/fake-registry';
import { browser, installStorage, type Browser } from './fixtures/browsers';
import { stubWebLocks } from './fixtures/web-locks';
import { originNotes, parseOriginBlock, ORIGIN_MAX, emptyOrigin } from './origin-notes';
import {
  AGREEMENT_FIELDS,
  COMMUNITY_FIELDS,
  DEFAULT_ORIGIN_CHOICE,
  originFromOffer,
  originGroupsOf,
  originToSend,
  receivedOrigin,
  sentOriginOf,
  type OriginChoice,
} from './origin-travels';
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
const AGREEMENTS = {
  country: 'MEX',
  permit: SENDER_ORIGIN.permit,
  smta: '00AB12',
  ircc: SENDER_ORIGIN.ircc,
  doi: SENDER_ORIGIN.doi,
  mlsStat: SENDER_ORIGIN.mlsStat,
  sampStat: SENDER_ORIGIN.sampStat,
  collSrc: SENDER_ORIGIN.collSrc,
  registration: 'SNICS 999',
};
const COMMUNITY = {
  from: SENDER_ORIGIN.from,
  collection: SENDER_ORIGIN.collection,
  collSite: 'Huautla',
  ancest: 'Local population',
};
const BOTH: OriginChoice = { agreements: true, community: true };
const AGREED: OriginChoice = { agreements: true, community: false };
const NEITHER: OriginChoice = { agreements: false, community: false };

describe('the two kinds of line', () => {
  it('every line an offer may carry is one kind or the other; the sender’s own receipt is neither', () => {
    expect(new Set([...AGREEMENT_FIELDS, ...COMMUNITY_FIELDS]).size).toBe(
      AGREEMENT_FIELDS.length + COMMUNITY_FIELDS.length,
    );
    for (const k of ['received', 'donor', 'instCode'] as const) {
      expect(AGREEMENT_FIELDS).not.toContain(k);
      expect(COMMUNITY_FIELDS).not.toContain(k);
    }
    // Everything else the origin block can hold is in one of them.
    const all = Object.keys(emptyOrigin()).filter((k) => !['received', 'donor', 'instCode'].includes(k));
    expect([...AGREEMENT_FIELDS, ...COMMUNITY_FIELDS].sort()).toEqual(all.sort());
  });

  it('a record’s lines in their two kinds', () => {
    expect(originGroupsOf({ notes: NOTES })).toEqual({ agreements: AGREEMENTS, community: COMMUNITY });
    expect(originGroupsOf({ notes: originNotes({ smta: 'X' }, '') })).toEqual({
      agreements: { smta: 'X' },
      community: undefined,
    });
  });
});

describe('what the sender sends', () => {
  it('by default: neither kind', () => {
    expect(DEFAULT_ORIGIN_CHOICE).toEqual({ agreements: false, community: false });
    expect(originToSend({ notes: NOTES })).toBeUndefined();
  });

  it('agreements ticked: those only; never a community or place line, the sender’s receipt or notes', () => {
    const sent = originToSend({ notes: NOTES }, AGREED);
    expect(sent).toEqual(AGREEMENTS);
    const json = JSON.stringify(sent);
    for (const v of [...Object.values(COMMUNITY), 'private', '2019-03-04', 'Someone the sender got it from', 'MEX001'])
      expect(json).not.toContain(v);
  });

  it('community and place lines only when ticked; each tick on its own', () => {
    expect(originToSend({ notes: NOTES }, BOTH)).toEqual({ ...AGREEMENTS, ...COMMUNITY });
    expect(originToSend({ notes: NOTES }, { agreements: false, community: true })).toEqual(COMMUNITY);
    expect(originToSend({ notes: NOTES }, NEITHER)).toBeUndefined();
    // Only community lines, not ticked: nothing goes.
    expect(originToSend({ notes: originNotes(COMMUNITY, '') })).toBeUndefined();
  });

  it('nothing for a plant with no origin lines, or an animal, a strain or a document', () => {
    expect(originToSend({ notes: 'just my notes' }, BOTH)).toBeUndefined();
    expect(originToSend({ notes: '' }, BOTH)).toBeUndefined();
    expect(originToSend({ notes: originNotes({ received: '2020-01-01', donor: 'X', instCode: 'Y' }, '') }, BOTH)).toBe(
      undefined,
    );
    for (const profile of [
      'veilcore/profile/animal-individual/v1',
      'veilcore/profile/strain/v1',
      'veilcore/profile/document/v1',
    ]) {
      expect(originToSend({ notes: NOTES, profile }, BOTH), profile).toBeUndefined();
      expect(originGroupsOf({ notes: NOTES, profile }), profile).toEqual({});
    }
  });

  it('the offer carries what was chosen, and the default when nothing was', async () => {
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
    expect(offerPlaintext(record)).not.toHaveProperty('origin');
    expect(offerPlaintext(record, { origin: AGREED }).origin).toEqual(AGREEMENTS);
    expect(offerPlaintext(record, { origin: BOTH }).origin).toEqual({ ...AGREEMENTS, ...COMMUNITY });
    expect(offerPlaintext(record, { origin: NEITHER })).not.toHaveProperty('origin');
    expect(offerPlaintext({ ...record, notes: 'plain' }, { origin: BOTH })).not.toHaveProperty('origin');
  });
});

describe('what an offer’s origin may be', () => {
  it('only the lines an offer carries, strings only, one line each, capped', () => {
    expect(
      originFromOffer({
        smta: 'A\nSMTA: forged\u2028IRCC: forged',
        country: 7,
        donor: 'a donor the offer has no business sending',
        instCode: 'an institute the offer has no business sending',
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
    const o = receivedOrigin(originFromOffer({ smta: '1\n\nNotes: not mine', from: 'A\r\nDOI or PUID: x' }))!;
    const back = parseOriginBlock(originNotes(o, ''));
    expect(back.rest).toBe('');
    expect(back.origin.smta).toBe('1 Notes: not mine');
    expect(back.origin.doi).toBeUndefined();
  });
});

describe('the receiver’s block (F2)', () => {
  it('exactly the lines sent: no received date, no donor, no institute worked out', () => {
    const got = receivedOrigin(originToSend({ notes: NOTES }, BOTH))!;
    expect(got).toEqual({ ...emptyOrigin(), ...AGREEMENTS, ...COMMUNITY });
    expect(got.received).toBe('');
    expect(got.donor).toBe('');
    expect(got.instCode).toBe('');
    expect(receivedOrigin({ instCode: 'MEX001', donor: 'X', received: '2020-01-01' })).toBeUndefined();
    expect(receivedOrigin(undefined)).toBeUndefined();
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

const logged = async (name: string, notes = NOTES) => {
  const A = await browser(name);
  const rec = await plant(A, notes);
  await A.run(async () => {
    ready(A);
    await A.m.records.createRecordSaved(rec as never);
  });
  return { A, rec };
};

/** Send `recordId` from `from`, and receive it in `to`: the received record. */
const pass = async (from: Browser, recordId: string, to: Browser, origin?: OriginChoice) => {
  const code = await from.run(async () => {
    const o = await from.m.transfers.offerTransfer(from.m.records.getRecord(recordId)!, 'Next holder', {
      names: true,
      from: 'Hilltop Seeds',
      ...(origin ? { origin } : {}),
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
  it('ticked on each send, the agreements reach the third holder, and no community line ever does', async () => {
    const { A, rec } = await logged('origin-A');
    const B = await browser('origin-B');
    const atB = await pass(A, rec.id, B, AGREED);
    const b = sentOriginOf(atB.notes)!;
    expect(b.rest).toBe('');
    expect(b.origin).toEqual(AGREEMENTS);
    // The sender's own notes, stage, receipt and institute stay with the sender.
    for (const v of [
      'private',
      'Stage:',
      '2019-03-04',
      'Someone the sender got it from',
      'MEX001',
      'Received on:',
      'Donor:',
    ])
      expect(atB.notes).not.toContain(v);
    // The lines are in what B's fingerprint covers.
    expect(await B.run(() => B.m.commitment.fingerprintRecord(atB as never))).toBe(atB.recordFingerprint);
    expect(await B.run(() => B.m.commitment.fingerprintRecord({ ...atB, notes: '' } as never))).not.toBe(
      atB.recordFingerprint,
    );
    // B's next stage starts from them, to check and change.
    expect(inheritedOrigin(atB.notes)?.smta).toBe('00AB12');

    const C = await browser('origin-C');
    const atC = await pass(B, atB.id, C, AGREED);
    expect(sentOriginOf(atC.notes)?.origin).toEqual(AGREEMENTS);
    expect(atC.receivedFrom).toBe(atB.id);
  });

  it('community lines A ticked reach B, but B sends them on only if B ticks them too', async () => {
    const { A, rec } = await logged('origin-A3');
    const B = await browser('origin-B3');
    const atB = await pass(A, rec.id, B, BOTH);
    expect(sentOriginOf(atB.notes)?.origin).toEqual({ ...AGREEMENTS, ...COMMUNITY });
    // B, by default: the consent A gave doesn't carry over.
    const C = await browser('origin-C3');
    const atC = await pass(B, atB.id, C);
    expect(sentOriginOf(atC.notes)).toBeUndefined();
    for (const v of Object.values(COMMUNITY)) expect(atC.notes).not.toContain(v);
    // B ticks them: then they go.
    const D = await browser('origin-D3');
    const atD = await pass(B, atB.id, D, BOTH);
    expect(sentOriginOf(atD.notes)?.origin).toEqual({ ...AGREEMENTS, ...COMMUNITY });
  });

  it('neither ticked: the received record is sealed with empty notes', async () => {
    const { A, rec } = await logged('origin-A2');
    const B = await browser('origin-B2');
    const atB = await pass(A, rec.id, B, NEITHER);
    expect(atB.notes).toBe('');
    expect(sentOriginOf(atB.notes)).toBeUndefined();
  });

  it('a plain offer the registry gives is never sealed as the sender’s origin', async () => {
    const { A: S, rec } = await logged('origin-S', '');
    const L = await browser('origin-L');
    const code = await S.run(async () => {
      const o = await S.m.transfers.offerTransfer(S.m.records.getRecord(rec.id)!, 'Lab');
      if ('error' in o) throw new Error(o.error);
      // A code from before offers were sealed: no offer key.
      return S.m.transfers.shareCodeFor(o.transferId, o.claimCode);
    });
    const out = await L.run(async () => {
      ready(L);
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
  });

  it('a sealed offer for an animal carrying origin lines: not sealed into the animal (receiver’s plants-only check)', async () => {
    const { A, rec } = await logged('origin-AN');
    const code = await A.run(async () => {
      const o = await A.m.transfers.offerTransfer(A.m.records.getRecord(rec.id)!, 'Next');
      if ('error' in o) throw new Error(o.error);
      const { sealOffer } = await import('./vault');
      reg.transfers.get(o.transferId)!.body.sealedOffer = await sealOffer(o.offerKey, rec.id, rec.recordFingerprint, {
        strainName: 'cow',
        bredBy: 'Farm',
        dateCreated: '2020-01-01',
        profile: 'veilcore/profile/animal-individual/v1',
        taxon: 'Bos taurus',
        refId: 'X1',
        animal: { breed: 'b', idScheme: 'x', sex: 'female' },
        origin: { smta: 'ANIMAL-SMTA' },
      });
      return A.m.transfers.shareCodeFor(o.transferId, o.claimCode, undefined, o.offerKey);
    });
    const B = await browser('origin-BN');
    const out = await B.run(async () => {
      ready(B);
      const p = B.m.transfers.parseShareCode(code);
      const claim = await B.m.transfers.claimTransfer(p.transferId, p.claimCode);
      if ('error' in claim) throw new Error(claim.error);
      await B.m.records.hydrate();
      return B.m.receive.finishReceiving(claim.recordId, code, claim);
    });
    if ('error' in out) throw new Error(out.error);
    expect(out.record.profile).toBe('veilcore/profile/animal-individual/v1');
    expect(out.record.notes ?? '').not.toContain('ANIMAL-SMTA');
  });
});

describe('the offer still fits', () => {
  it('the largest plant offer, every origin line at its longest and costliest, is under the registry’s limit', async () => {
    const { offerPlaintext, OFFER_MAX_BYTES, OFFER_NOTE_MAX, OFFER_QUANTITY_MAX, OFFER_FROM_MAX } =
      await import('./transfers');
    const { newOfferKey, sealOffer } = await import('./vault');
    const WORST = '\u0001';
    const full = Object.fromEntries(Object.keys(emptyOrigin()).map((k) => [k, 'é'.repeat(ORIGIN_MAX)]));
    const record = {
      id: 'VEIL-BIG',
      strainName: WORST.repeat(500),
      bredBy: WORST.repeat(1000),
      dateCreated: '2026-01-01',
      notes: originNotes(full, ''),
      loggedAt: 1,
      recordFingerprint: 'ab'.repeat(32),
      taxon: WORST.repeat(1000),
    };
    const plain = offerPlaintext(record, {
      names: true,
      quantity: WORST.repeat(OFFER_QUANTITY_MAX),
      note: WORST.repeat(OFFER_NOTE_MAX),
      from: WORST.repeat(OFFER_FROM_MAX),
      resultLock: `age1${'q'.repeat(58)}`,
      origin: BOTH,
    });
    expect(Object.keys(plain.origin as object)).toHaveLength(14);
    const box = await sealOffer(newOfferKey(), record.id, record.recordFingerprint, plain);
    expect(JSON.stringify(box).length).toBeLessThan(OFFER_MAX_BYTES);
  });
});
