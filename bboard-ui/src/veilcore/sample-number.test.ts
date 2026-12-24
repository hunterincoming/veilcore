// Sending a sample by number (sample-number.ts): by default a lab is told a random number and the
// species, and nothing that names the record or its holder. The number is kept with the record, locked,
// comes back with a restore, and never goes out in a file the holder hands on. What still works
// with a number: animals and strains (their profiles refuse an empty breeder), codes made before,
// and sending the names when the sender chooses to.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRegistry, type FakeRegistry } from './fixtures/fake-registry';
import { browser, installStorage, type Browser } from './fixtures/browsers';
import { stubWebLocks } from './fixtures/web-locks';
import { ANIMAL_PROFILE } from './animal-profile';
import { STRAIN_PROFILE } from './strain-profile';
import { originNotes } from './origin-notes';
import { hasPermitOrAgreement } from './origin-travels';
import {
  isNumberOnly,
  isSampleNumber,
  newSampleNumber,
  NOT_GIVEN,
  sampleNumberName,
  sampleNumbersOf,
} from './sample-number';
import { offerFieldsOf, shareableRecord } from './records';
import { offerPlaintext } from './transfers';
import { matchesQuery } from '../components/RecordFinder';
import { labCardLine } from '../components/flow/LabResults';
import { arrivalStart, receiptWords } from '../components/ClaimTransfer';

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

/** Every value here names the record or its holder; none may reach a lab by default. */
const NAMES = {
  strainName: 'ZZNAME Harbour Mist',
  bredBy: 'ZZBREEDER Hollis Farm',
  dateCreated: '2019-04-03',
  refId: 'ZZREF 840-1',
  breedingMethod: 'ZZMETHOD',
  parents: [{ name: 'ZZPARENT' }],
  notes: originNotes({ smta: 'ZZSMTA', country: 'ZZX', collection: 'ZZCOMMUNITY' }, 'ZZNOTES'),
};
const KINDS = {
  plant: { taxon: 'Cannabis sativa' },
  animal: {
    taxon: 'Bos taurus',
    profile: ANIMAL_PROFILE,
    notes: '',
    breedingMethod: '',
    parents: [],
    animal: { breed: 'ZZBREED', idScheme: 'ZZSCHEME', sex: 'female', herd: 'ZZHERD' },
  },
  strain: {
    taxon: 'Pleurotus ostreatus',
    profile: STRAIN_PROFILE,
    notes: '',
    parents: [],
    strain: { group: 'filamentous-fungus', deposits: ['ZZDEPOSIT 123'], generation: 'ZZGEN' },
  },
} as const;
type Kind = keyof typeof KINDS;

const fieldsOf = (kind: Kind) => ({ ...NAMES, loggedAt: Date.UTC(2026, 10, 1), ...KINDS[kind] });

describe('a sample number', () => {
  it('is ten random digits, never one already used, and says nothing about the record', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const n = newSampleNumber(seen);
      expect(isSampleNumber(n)).toBe(true);
      expect(seen.has(n)).toBe(false);
      seen.add(n);
    }
    // A number already used is not given again.
    const bytes = vi.spyOn(crypto, 'getRandomValues');
    let call = 0;
    bytes.mockImplementation((a) => {
      (a as Uint8Array).fill(call++ === 0 ? 1 : 2);
      return a;
    });
    expect(newSampleNumber(['11111-11111'])).toBe('22222-22222');
    bytes.mockRestore();
  });

  it('only a number in its form is read back', () => {
    expect(sampleNumbersOf({ sampleNumbers: { A: '12345-67890', B: 'Harbour', C: 7 } })).toEqual([
      ['A', '12345-67890'],
    ]);
    expect(sampleNumbersOf({ sampleNumbers: 'x' })).toEqual([]);
    expect(sampleNumbersOf({})).toEqual([]);
  });
});

describe('what a lab signs about a sample sent by number', () => {
  it('the number is never filled in as what arrived, whether or not names went; a typed label is', () => {
    expect(arrivalStart({ sampleId: '12345-67890', sealNumber: '4471' }, {})).toMatchObject({
      sampleId: '',
      sealNumber: '4471',
    });
    expect(arrivalStart({ sampleId: 'BLU-07' }, {}).sampleId).toBe('BLU-07');
    // What the lab wrote itself comes back.
    expect(arrivalStart({ sampleId: '12345-67890' }, { sampleId: '12345-67890' }).sampleId).toBe('12345-67890');
  });

  it('the receipt says what it was sent as, not that a label said so', () => {
    const at = (cultivar: string) => receiptWords({ cultivar } as never);
    expect(at('Sample 12345-67890')).toBe('A sample sent as “Sample 12345-67890” arrived.');
    expect(at('Harbour Mist')).toBe('A sample labelled “Harbour Mist” arrived.');
  });
});

describe('what the offer says', () => {
  it.each(['plant', 'animal', 'strain'] as const)('%s: by default a number and the species, nothing else', (kind) => {
    const r = { id: 'VEIL-S', recordFingerprint: 'ab'.repeat(32), ...fieldsOf(kind) } as never;
    const plain = offerPlaintext(r, { sampleNumber: '12345-67890', from: 'ZZFROM' });
    expect(JSON.stringify(plain)).not.toMatch(/ZZ|2019-04-03|female/);
    expect(plain).toEqual({
      strainName: 'Sample 12345-67890',
      bredBy: kind === 'plant' ? '' : NOT_GIVEN,
      dateCreated: '',
      taxon: KINDS[kind].taxon,
      ...(kind === 'plant' ? {} : { profile: KINDS[kind].profile, refId: '' }),
      ...(kind === 'animal' ? { animal: { breed: '', idScheme: '', sex: 'unknown' } } : {}),
      ...(kind === 'strain' ? { strain: { group: 'filamentous-fungus', deposits: [], generation: '' } } : {}),
      // Only that something was left out: this plant's notes hold an SMTA.
      ...(kind === 'plant' ? { agreementsLeftOut: true } : {}),
    });
  });

  it('with names, everything a lab got before, and who it is from', () => {
    const at = (kind: Kind) =>
      offerPlaintext({ id: 'VEIL-S', recordFingerprint: 'ab'.repeat(32), ...fieldsOf(kind) } as never, {
        names: true,
        from: 'ZZFROM',
      });
    expect(at('plant')).toEqual({
      strainName: NAMES.strainName,
      bredBy: NAMES.bredBy,
      dateCreated: NAMES.dateCreated,
      taxon: 'Cannabis sativa',
      from: 'ZZFROM',
      agreementsLeftOut: true,
    });
    expect(at('animal')).toMatchObject({
      refId: NAMES.refId,
      animal: { breed: 'ZZBREED', idScheme: 'ZZSCHEME', sex: 'female' },
    });
    expect(at('strain')).toMatchObject({
      refId: NAMES.refId,
      strain: { group: 'filamentous-fungus', deposits: ['ZZDEPOSIT 123'], generation: 'ZZGEN' },
    });
  });
});

describe('permits and agreements', () => {
  const at = (o: Parameters<typeof originNotes>[0]) => ({ notes: originNotes(o, 'mine') });
  it('only a permit or a material agreement is asked about: a country, a status or a DOI is neither', () => {
    for (const k of ['permit', 'smta', 'ircc', 'mlsStat'] as const)
      expect(hasPermitOrAgreement(at({ [k]: 'X' })), k).toBe(true);
    for (const k of ['country', 'doi', 'sampStat', 'collSrc', 'registration', 'from', 'collection', 'donor'] as const)
      expect(hasPermitOrAgreement(at({ [k]: 'X' })), k).toBe(false);
    expect(hasPermitOrAgreement({ notes: 'plain' })).toBe(false);
    expect(hasPermitOrAgreement({ ...at({ smta: 'X' }), profile: ANIMAL_PROFILE })).toBe(false);
  });

  it('the receiver learns only that something was left out, and only when it was', () => {
    const r = (o: Parameters<typeof originNotes>[0]) =>
      ({ id: 'VEIL-S', recordFingerprint: 'ab'.repeat(32), ...fieldsOf('plant'), ...at(o) }) as never;
    const no = { agreements: false, community: false };
    const left = offerPlaintext(r({ smta: 'ZZSMTA', permit: 'ZZPERMIT' }), { origin: no });
    expect(left.agreementsLeftOut).toBe(true);
    expect(JSON.stringify(left)).not.toMatch(/ZZ/);
    expect(offerPlaintext(r({ smta: 'ZZSMTA' }), { origin: { ...no, agreements: true } })).not.toHaveProperty(
      'agreementsLeftOut',
    );
    // A country, a DOI, a status or a registration (granted or pending) isn't asked about, but its absence is said.
    for (const k of ['country', 'doi', 'sampStat', 'registration', 'registrationPending'] as const) {
      const o = offerPlaintext(r({ [k]: 'ZZ1' }), { origin: no });
      expect(o.agreementsLeftOut, k).toBe(true);
      expect(JSON.stringify(o), k).not.toMatch(/ZZ1/);
    }
    // A community or place line left out isn't hinted at to the receiver.
    expect(offerPlaintext(r({ collection: 'ZZBANK' }), { origin: no })).not.toHaveProperty('agreementsLeftOut');
    // Anything but a plain true is not taken from an offer.
    expect(offerFieldsOf({ agreementsLeftOut: 'SMTA 1' })).toEqual({});
  });
});

const ready = (b: Browser): void => {
  b.m.holder.holderKey();
  if (!b.m.vault.vaultKeyIfAny()) b.m.vault.mintVault();
  b.m.vault.markVaultBackedUp();
};

const logged = async (name: string, kind: Kind) => {
  const A = await browser(name);
  const id = `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`;
  await A.run(async () => {
    ready(A);
    const f = { nonce: A.m.commitment.newNonce(), photoFingerprints: [], ...fieldsOf(kind) };
    const recordFingerprint = await A.m.commitment.fingerprintRecord(f as never);
    await A.m.records.createRecordSaved({ id, ...f, recordFingerprint, licenseIds: [] } as never);
  });
  return { A, id };
};

const receive = async (code: string, to: Browser) =>
  to.run(async () => {
    ready(to);
    const claim = await to.m.receive.claimWithCode(code);
    if ('error' in claim) throw new Error(claim.error);
    await to.m.records.hydrate();
    const out = await to.m.receive.finishReceiving(claim.recordId, code, claim);
    if ('error' in out) throw new Error(out.error);
    return out;
  });

const send = (A: Browser, id: string, opts: Parameters<Browser['m']['transfers']['offerTransfer']>[2] = {}) =>
  A.run(async () => {
    const o = await A.m.transfers.offerTransfer(A.m.records.getRecord(id)!, 'Leaf Lab', opts);
    if ('error' in o) throw new Error(o.error);
    return { ...o, code: A.m.transfers.shareCodeFor(o.transferId, o.claimCode, undefined, o.offerKey) };
  });

describe('sent, received, kept', () => {
  it.each(['plant', 'animal', 'strain'] as const)(
    '%s: the lab seals its record from a number alone, and holds no name',
    async (kind) => {
      const { A, id } = await logged(`num-${kind}-A`, kind);
      const L = await browser(`num-${kind}-L`);
      const o = await send(A, id);
      const { record, offer } = await receive(o.code, L);
      expect(offer).toBe('opened');
      expect(record.strainName).toBe(sampleNumberName(o.sampleNumber));
      expect(record.taxon).toBe(KINDS[kind].taxon);
      expect(isNumberOnly(record)).toBe(true);
      expect(record.recordFingerprint).toMatch(/^[0-9a-f]{64}$/);
      expect(record.agreementsLeftOut).toBe(kind === 'plant' ? true : undefined);
      expect(shareableRecord(record)).not.toHaveProperty('agreementsLeftOut');
      // Nothing in the lab's whole browser names it.
      expect(JSON.stringify([record, ...L.storage.values()])).not.toMatch(/ZZ/);
      expect(labCardLine(record)).toMatch(/^Breeder not given/);
      // Not even the lab holder finds it by the breeder's name; the breeder finds it by the number.
      const mine = await A.run(() => A.m.records.getRecord(id)!);
      expect(matchesQuery(mine, o.sampleNumber)).toBe(true);
      expect(matchesQuery(mine, `sample ${o.sampleNumber}`)).toBe(true);
    },
  );

  it('two sends of one record get two numbers, both kept with it, locked, and back in a restored browser', async () => {
    const { A, id } = await logged('num-two-A', 'plant');
    const one = await send(A, id);
    const two = await send(A, id);
    expect(one.sampleNumber).not.toBe(two.sampleNumber);
    const want = { [one.transferId]: one.sampleNumber, [two.transferId]: two.sampleNumber };
    const mine = await A.run(async () => {
      await new Promise((r) => setTimeout(r, 200));
      return A.m.records.getRecord(id)!;
    });
    expect(mine.sampleNumbers).toEqual(want);
    // The registry holds neither number, and a file the holder hands on has none.
    expect(JSON.stringify([...reg.transfers.values()])).not.toContain(one.sampleNumber);
    expect(JSON.stringify(reg)).not.toContain(one.sampleNumber);
    expect(shareableRecord(mine)).not.toHaveProperty('sampleNumbers');
    // A new browser with only the holder key and vault key (what a restore gives back).
    const [holder, vault] = await A.run(() => [A.m.holder.holderKey(), A.m.vault.vaultKeyIfAny()!]);
    const B = await browser('num-two-B');
    await B.run(async () => {
      B.m.holder.setHolderKey(holder);
      await B.m.backup.restoreAny({
        text: () =>
          Promise.resolve(
            JSON.stringify({
              format: 'veilcore-backup',
              version: 3,
              holderKey: holder,
              vaultKey: vault,
              records: [],
            }),
          ),
      } as never);
      await B.m.records.hydrate();
      expect(B.m.records.getRecord(id)?.sampleNumbers).toEqual(want);
    });
  });

  it('a code made before this, with the names in it, is received as before', async () => {
    const { A, id } = await logged('num-old-A', 'plant');
    const L = await browser('num-old-L');
    const o = await send(A, id);
    // What the app sealed until 23 Dec 2026: the same fields as `names` gives, the agreements too.
    const rec = await A.run(() => A.m.records.getRecord(id)!);
    const { sealOffer } = await import('./vault');
    const old = offerPlaintext(rec, {
      names: true,
      from: 'Hollis',
      origin: { agreements: true, community: false },
    });
    reg.transfers.get(o.transferId)!.body.sealedOffer = await sealOffer(o.offerKey, id, rec.recordFingerprint, old);
    const { record } = await receive(o.code, L);
    expect(record).toMatchObject({ strainName: NAMES.strainName, bredBy: NAMES.bredBy, senderName: 'Hollis' });
    expect(record.notes).toContain('SMTA: ZZSMTA');
    expect(isNumberOnly(record)).toBe(false);
    expect(labCardLine(record)).toMatch(/^ZZBREEDER Hollis Farm/);
  });

  it('a site from before this reads a number-only offer: the same fields, nothing it would refuse', () => {
    const r = { id: 'VEIL-S', recordFingerprint: 'ab'.repeat(32), ...fieldsOf('animal') } as never;
    const plain = offerPlaintext(r, { sampleNumber: '12345-67890' });
    expect(offerFieldsOf(plain)).toEqual(plain);
  });
});
