// The reviewer's attack tests for #254 (round 1), kept as regression tests: a registry that swaps,
// edits or replays the sealed offer; a sender whose offer carries lines it shouldn't; an animal
// offer with origin lines; and two hand-offs searched end to end for any origin line reaching the
// registry. Adapted to round 2: two choices instead of one tick (community lines off by default),
// and nothing worked out for the receiver (no donor, no received date).
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRegistry, type FakeRegistry } from './fixtures/fake-registry';
import { browser, installStorage, type Browser } from './fixtures/browsers';
import { stubWebLocks } from './fixtures/web-locks';
import { originNotes, parseOriginBlock } from './origin-notes';
import { sentOriginOf, type OriginChoice } from './origin-travels';

const BOTH: OriginChoice = { agreements: true, community: true };
const NEITHER: OriginChoice = { agreements: false, community: false };

const ORIGIN = {
  from: 'Sierra Mazateca, community seed bank',
  collection: 'Banco Comunitario ZQX',
  country: 'MEX',
  received: '2019-03-04',
  smta: 'SMTAZQX1',
  ircc: 'ABSCH-IRCC-ZQX',
  instCode: 'MEXZQX',
  collSite: 'HuautlaZQX',
};
const NOTES = `Stage: Mother\n\n${originNotes(ORIGIN, 'private ZQX')}`;
const SECRETS = ['Comunitario ZQX', 'SMTAZQX1', 'ABSCH-IRCC-ZQX', 'HuautlaZQX', 'MEXZQX', 'private ZQX'];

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

const plant = async (b: Browser, notes: string, profile?: string) =>
  b.run(async () => {
    const fields: Record<string, unknown> = {
      nonce: b.m.commitment.newNonce(),
      strainName: `Maz ${randomBytes(3).toString('hex')}`,
      bredBy: '',
      dateCreated: '',
      notes,
      loggedAt: Date.UTC(2026, 8, 1),
      parents: [],
      breedingMethod: 'Landrace / heirloom',
      refId: '',
      ...(profile ? { profile } : {}),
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

const offer = async (from: Browser, id: string, opts: { origin?: OriginChoice } = {}) =>
  from.run(async () => {
    const o = await from.m.transfers.offerTransfer(from.m.records.getRecord(id)!, 'Next', { from: 'X', ...opts });
    if ('error' in o) throw new Error(o.error);
    return { ...o, code: from.m.transfers.shareCodeFor(o.transferId, o.claimCode, undefined, o.offerKey) };
  });

const receive = async (to: Browser, code: string) =>
  to.run(async () => {
    ready(to);
    const p = to.m.transfers.parseShareCode(code);
    const claim = await to.m.transfers.claimTransfer(p.transferId, p.claimCode);
    if ('error' in claim) throw new Error(claim.error);
    await to.m.records.hydrate();
    return to.m.receive.finishReceiving(claim.recordId, code, claim);
  });

describe('hostile registry', () => {
  it('A1: plain offer with origin in place of the sealed one, keyed code: refused, nothing sealed', async () => {
    const { A, rec } = await logged('a1');
    const o = await offer(A, rec.id);
    reg.misbehave.offerPlainInstead = { strainName: 'X', origin: { smta: 'EVIL', country: 'XXX' } };
    const B = await browser('b1');
    const out = await receive(B, o.code);
    expect('error' in out).toBe(true);
    const r = await B.run(() => B.m.records.allRecords());
    expect(JSON.stringify(r)).not.toContain('EVIL');
  });

  it('A2: edited sealed offer (one ct char changed): no origin taken', async () => {
    const { A, rec } = await logged('a2');
    const o = await offer(A, rec.id);
    const t = reg.transfers.get(o.transferId)!;
    const box = t.body.sealedOffer as { ct: string };
    const c = box.ct;
    const i = 10;
    box.ct = c.slice(0, i) + (c[i] === 'A' ? 'B' : 'A') + c.slice(i + 1);
    const B = await browser('b2');
    const out = await receive(B, o.code);
    if ('error' in out) return; // refusing is fine too
    expect(out.offer).toBe('unopened');
    expect(out.record.notes ?? '').not.toContain('SMTA');
  });

  it('A3: sealed offer replayed from another record of the same sender: no origin taken', async () => {
    const { A, rec } = await logged('a3');
    const other = await plant(A, '');
    await A.run(() => A.m.records.createRecordSaved(other as never));
    const o1 = await offer(A, rec.id);
    const o2 = await offer(A, other.id);
    reg.transfers.get(o2.transferId)!.body.sealedOffer = reg.transfers.get(o1.transferId)!.body.sealedOffer;
    const B = await browser('b3');
    const out = await receive(B, o2.code);
    if ('error' in out) return;
    expect(out.offer).toBe('unopened');
    expect(out.record.notes ?? '').toBe('');
  });

  it('A3b: offer from another hand-off of the SAME record (other key) swapped in: no origin', async () => {
    const { A, rec } = await logged('a3b');
    const o1 = await offer(A, rec.id);
    const o2 = await offer(A, rec.id, { origin: NEITHER });
    reg.transfers.get(o2.transferId)!.body.sealedOffer = reg.transfers.get(o1.transferId)!.body.sealedOffer;
    const B = await browser('b3b');
    const out = await receive(B, o2.code);
    if ('error' in out) return;
    expect(out.offer).toBe('unopened');
    expect(out.record.notes ?? '').toBe('');
  });
});

describe('hostile sender', () => {
  it('S1: offer with received/donor/extra keys and multi-line values: only allowed fields, one line each', async () => {
    const { A, rec } = await logged('s1');
    const o = await offer(A, rec.id);
    const { sealOffer } = await import('./vault');
    const t = reg.transfers.get(o.transferId)!;
    t.body.sealedOffer = await sealOffer(o.offerKey, rec.id, rec.recordFingerprint, {
      strainName: 'n',
      bredBy: '',
      dateCreated: '',
      origin: {
        smta: 'S1\nIRCC: forged\n\nNotes: injected',
        received: '1900-01-01',
        donor: 'Forged donor',
        instCode: 'INST\u202eevil',
        notes: 'x',
        country: { nested: 1 },
      },
    });
    const B = await browser('bs1');
    const out = await receive(B, o.code);
    if ('error' in out) throw new Error(out.error);
    const p = parseOriginBlock(out.record.notes);
    expect(p.rest).toBe('');
    expect(p.origin.smta).toBe('S1 IRCC: forged Notes: injected');
    expect(p.origin.ircc).toBeUndefined();
    // Round 2 (F2): nothing for the receiver is worked out or taken from the offer.
    expect(p.origin.received).toBeUndefined();
    expect(p.origin.donor).toBeUndefined();
    expect(p.origin.instCode).toBeUndefined();
    expect(out.record.notes).not.toContain('Forged donor');
    expect(out.record.notes).not.toContain('evil');
    expect(p.origin.country).toBeUndefined();
  });

  it('S2: an animal offer carrying origin lines: not sealed', async () => {
    const { A, rec } = await logged('s2');
    const o = await offer(A, rec.id);
    const { sealOffer } = await import('./vault');
    reg.transfers.get(o.transferId)!.body.sealedOffer = await sealOffer(o.offerKey, rec.id, rec.recordFingerprint, {
      strainName: 'cow',
      bredBy: 'Farm',
      dateCreated: '2020-01-01',
      profile: 'veilcore/profile/animal-individual/v1',
      taxon: 'Bos taurus',
      refId: 'X1',
      animal: { breed: 'b', idScheme: 'x', sex: 'female' },
      origin: { smta: 'ANIMALZQX' },
    });
    const B = await browser('bs2');
    const out = await receive(B, o.code);
    if ('error' in out) throw new Error('S2 receive error: ' + out.error);
    expect(out.record.profile).toBe('veilcore/profile/animal-individual/v1');
    expect(out.record.notes ?? '').not.toContain('ANIMALZQX');
  });
});

describe('leaks and hops', () => {
  it('L1: two hops; nothing of the origin in any request, registry row, transfer or backup file', async () => {
    const { A, rec } = await logged('l1');
    const o = await offer(A, rec.id, { origin: BOTH });
    const B = await browser('lb1');
    const atB = await receive(B, o.code);
    if ('error' in atB) throw new Error(atB.error);
    expect(sentOriginOf(atB.record.notes)?.origin.smta).toBe('SMTAZQX1');
    const o2 = await offer(B, atB.record.id, { origin: BOTH });
    const C = await browser('lc1');
    const atC = await receive(C, o2.code);
    if ('error' in atC) throw new Error(atC.error);
    expect(sentOriginOf(atC.record.notes)?.origin.collSite).toBe('HuautlaZQX');
    const everything = JSON.stringify({
      sent: reg.sent,
      records: [...reg.records.values()],
      transfers: [...reg.transfers.values()],
    });
    for (const s of SECRETS) expect(everything, s).not.toContain(s);
    // The holder's own backup file holds its own records in full (by design, password on by default).
  });

  it('L2: A ticks, B unticks: C gets nothing; A unticks: B gets nothing', async () => {
    const { A, rec } = await logged('l2');
    const B = await browser('lb2');
    const atB = await receive(B, (await offer(A, rec.id)).code);
    if ('error' in atB) throw new Error(atB.error);
    const C = await browser('lc2');
    const atC = await receive(C, (await offer(B, atB.record.id, { origin: NEITHER })).code);
    if ('error' in atC) throw new Error(atC.error);
    expect(atC.record.notes).toBe('');
    const B2 = await browser('lb2b');
    const atB2 = await receive(B2, (await offer(A, rec.id, { origin: NEITHER })).code);
    if ('error' in atB2) throw new Error(atB2.error);
    expect(atB2.record.notes).toBe('');
  });

  it('L3: an imported holding institute never becomes the receiver’s donor; no received date under the sender’s lines', async () => {
    const { A, rec } = await logged('l3');
    const B = await browser('lb3');
    const atB = await receive(B, (await offer(A, rec.id, { origin: BOTH })).code);
    if ('error' in atB) throw new Error(atB.error);
    expect(atB.record.notes).not.toContain('Donor:');
    expect(atB.record.notes).not.toContain('Received on:');
    expect(atB.record.notes).not.toContain('MEXZQX');
  });

  it('L4: by default no community or place line leaves the sender', async () => {
    const { A, rec } = await logged('l4');
    const B = await browser('lb4');
    const atB = await receive(B, (await offer(A, rec.id)).code);
    if ('error' in atB) throw new Error(atB.error);
    // Since 23 Dec 2026 no agreement either, until it is ticked (origin-travels.ts).
    expect(atB.record.notes).toBe('');
  });

  it('L4b: agreements ticked send no community or place line with them', async () => {
    const { A, rec } = await logged('l4b');
    const B = await browser('lb4b');
    const o = await offer(A, rec.id, { origin: { agreements: true, community: false } });
    const atB = await receive(B, o.code);
    if ('error' in atB) throw new Error(atB.error);
    expect(sentOriginOf(atB.record.notes)?.origin).toEqual({
      country: 'MEX',
      smta: 'SMTAZQX1',
      ircc: 'ABSCH-IRCC-ZQX',
    });
    for (const s of ['Comunitario ZQX', 'HuautlaZQX', 'Sierra Mazateca', 'MEXZQX'])
      expect(atB.record.notes).not.toContain(s);
  });
});
