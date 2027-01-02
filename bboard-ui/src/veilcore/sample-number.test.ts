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
  asSentNumber,
  deliveryNumbersOf,
  digitsOnly,
  isNumberOnly,
  isOwnFormKey,
  openOwnFormSamples,
  ownFormDoneKey,
  ownFormKey,
  ownFormSamplesOf,
  isSampleNumber,
  newSampleNumber,
  NOT_GIVEN,
  sampleNumberName,
  sampleNumbersOf,
} from './sample-number';
import { offerFieldsOf, shareableRecord } from './records';
import { offerPlaintext } from './transfers';
import { custodyDifferences, isUnconfirmed } from './custody';
import { lab as enLab } from '../i18n/app/en/lab';
import { lab as deLab } from '../i18n/app/de/lab';
import { lab as esLab } from '../i18n/app/es/lab';
import { lab as frLab } from '../i18n/app/fr/lab';
import { lab as jaLab } from '../i18n/app/ja/lab';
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

/**
 * Every value here names the record or its holder; none may reach a lab by default. The marker is
 * long because the checks read random keys too, and "ZZ" alone turned up in one.
 */
const NAMES = {
  strainName: 'ZZMARKNAME Harbour Mist',
  bredBy: 'ZZMARKBREEDER Hollis Farm',
  dateCreated: '2019-04-03',
  refId: 'ZZMARKREF 840-1',
  breedingMethod: 'ZZMARKMETHOD',
  parents: [{ name: 'ZZMARKPARENT' }],
  notes: originNotes({ smta: 'ZZMARKSMTA', country: 'ZZMARKX', collection: 'ZZMARKCOMMUNITY' }, 'ZZMARKNOTES'),
};
const KINDS = {
  plant: { taxon: 'Cannabis sativa' },
  animal: {
    taxon: 'Bos taurus',
    profile: ANIMAL_PROFILE,
    notes: '',
    breedingMethod: '',
    parents: [],
    animal: { breed: 'ZZMARKBREED', idScheme: 'ZZMARKSCHEME', sex: 'female', herd: 'ZZMARKHERD' },
  },
  strain: {
    taxon: 'Pleurotus ostreatus',
    profile: STRAIN_PROFILE,
    notes: '',
    parents: [],
    strain: { group: 'filamentous-fungus', deposits: ['ZZMARKDEPOSIT 123'], generation: 'ZZMARKGEN' },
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

describe('the sent number, as a lab may type it', () => {
  const SENT = '60916-61196';
  it.each([
    '60916-61196',
    '6091661196',
    '60916 61196',
    ' 60916 - 61196 ',
    '60916–61196',
    '60916 — 61196',
    '60916−61196',
    '60916\u201161196',
    '60916ー61196',
    '60916－61196',
    '６０９１６－６１１９６',
    '６０９１６　６１１９６',
    'Sample 60916-61196',
    'SAMPLE: 6091661196',
    'Sample number 60916 61196',
    'Sample no. 60916-61196',
    'Sample ID 60916-61196',
    'Probe 60916-61196',
    'Probennummer 60916-61196',
    'Proben-ID: 60916-61196',
    'Probe Nr. 60916-61196',
    'Muestra 60916-61196',
    'Número de muestra 60916-61196',
    'Muestra n.º 60916-61196',
    'ID de muestra 60916-61196',
    'Échantillon 60916-61196',
    'Echantillon n° 60916-61196',
    'Numéro d’échantillon 60916-61196',
    "Identifiant d'échantillon : 60916-61196",
    'サンプル 60916-61196',
    'サンプル番号　６０９１６ー６１１９６',
    'サンプルID：60916-61196',
    '検体番号：６０９１６－６１１９６',
    '検体 60916-61196',
    'ｻﾝﾌﾟﾙ60916-61196',
    'Sample-60916-61196',
    '#60916-61196',
    'No. 60916-61196',
    '№ 60916-61196',
    'Nr. 60916 61196',
    'N.º 60916-61196',
    'número 60916-61196',
    'n° 60916-61196',
    '番号：６０９１６－６１１９６',
  ])('%s is that number, with no difference to sign', (typed) => {
    expect(asSentNumber(typed, SENT)).toBe(SENT);
    expect(custodyDifferences({ sampleId: SENT }, { sampleId: asSentNumber(typed, SENT) })).toEqual([]);
  });

  it('every way the app itself writes it is among them, in all five languages', () => {
    for (const lab of [enLab, deLab, esLab, frLab, jaLab]) {
      for (const k of ['app.lab.custody.sample', 'app.lab.send.number'] as const) {
        const shown = lab[k].replace(/<\/?b>/g, '').replace(/\{(v|number)\}/, SENT);
        expect(asSentNumber(shown, SENT), shown).toBe(SENT);
      }
      expect(asSentNumber(`${lab['app.lab.field.sampleId']} ${SENT}`, SENT)).toBe(SENT);
    }
  });

  it.each([
    '60916-61197',
    '6091661197',
    'Sample 60916 61197',
    '61196-60916',
    '60916-6119',
    '60916-611960',
    '160916-61196',
    '60916-61196-B',
    'BLU 60916-61196',
    'No. 60916-61197',
    '検体番号 60916-61197',
    '#1 60916-61196',
    '60916/61196 2',
    'Sample',
    '-',
  ])('%s is something else: kept as typed, and it differs', (typed) => {
    expect(asSentNumber(typed, SENT)).toBe(typed);
    expect(custodyDifferences({ sampleId: SENT }, { sampleId: typed })).toEqual([
      `Sample ID differs: sent ${SENT}, received ${typed}`,
    ]);
  });

  it('a label a person typed is compared as before', () => {
    expect(asSentNumber('BLU07', 'BLU-07')).toBe('BLU07');
    expect(asSentNumber('Sample BLU-07', 'BLU-07')).toBe('Sample BLU-07');
    expect(asSentNumber('1234 5678', '1234-5678')).toBe('1234 5678');
    expect(asSentNumber('6091661196', undefined)).toBe('6091661196');
  });

  it('an empty box is not confirmed, which is not a difference', () => {
    expect(custodyDifferences({ sampleId: SENT, sealNumber: '1' }, { sealNumber: '2' }).map(isUnconfirmed)).toEqual([
      true,
      false,
    ]);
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
    const plain = offerPlaintext(r, { sampleNumber: '12345-67890', from: 'ZZMARKFROM' });
    expect(JSON.stringify(plain)).not.toMatch(/ZZMARK|2019-04-03|female/);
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
        from: 'ZZMARKFROM',
      });
    expect(at('plant')).toEqual({
      strainName: NAMES.strainName,
      bredBy: NAMES.bredBy,
      dateCreated: NAMES.dateCreated,
      taxon: 'Cannabis sativa',
      from: 'ZZMARKFROM',
      agreementsLeftOut: true,
    });
    expect(at('animal')).toMatchObject({
      refId: NAMES.refId,
      animal: { breed: 'ZZMARKBREED', idScheme: 'ZZMARKSCHEME', sex: 'female' },
    });
    expect(at('strain')).toMatchObject({
      refId: NAMES.refId,
      strain: { group: 'filamentous-fungus', deposits: ['ZZMARKDEPOSIT 123'], generation: 'ZZMARKGEN' },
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
    const left = offerPlaintext(r({ smta: 'ZZMARKSMTA', permit: 'ZZMARKPERMIT' }), { origin: no });
    expect(left.agreementsLeftOut).toBe(true);
    expect(JSON.stringify(left)).not.toMatch(/ZZMARK/);
    expect(offerPlaintext(r({ smta: 'ZZMARKSMTA' }), { origin: { ...no, agreements: true } })).not.toHaveProperty(
      'agreementsLeftOut',
    );
    // A country, a DOI, a status or a registration (granted or pending) isn't asked about, but its absence is said.
    for (const k of ['country', 'doi', 'sampStat', 'registration', 'registrationPending'] as const) {
      const o = offerPlaintext(r({ [k]: 'ZZMARK1' }), { origin: no });
      expect(o.agreementsLeftOut, k).toBe(true);
      expect(JSON.stringify(o), k).not.toMatch(/ZZMARK1/);
    }
    // A community or place line left out isn't hinted at to the receiver.
    expect(offerPlaintext(r({ collection: 'ZZMARKBANK' }), { origin: no })).not.toHaveProperty('agreementsLeftOut');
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
      expect(JSON.stringify([record, ...L.storage.values()])).not.toMatch(/ZZMARK/);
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
    expect(record.notes).toContain('SMTA: ZZMARKSMTA');
    expect(isNumberOnly(record)).toBe(false);
    expect(labCardLine(record)).toMatch(/^ZZMARKBREEDER Hollis Farm/);
  });

  it('a site from before this reads a number-only offer: the same fields, nothing it would refuse', () => {
    const r = { id: 'VEIL-S', recordFingerprint: 'ab'.repeat(32), ...fieldsOf('animal') } as never;
    const plain = offerPlaintext(r, { sampleNumber: '12345-67890' });
    expect(offerFieldsOf(plain)).toEqual(plain);
  });
});

describe('a number for a lab’s own form', () => {
  it('its keys say when it was made, are never a transfer id, and an answer is an entry added', () => {
    const key = ownFormKey(Date.UTC(2026, 11, 27));
    expect(key).toMatch(/^OWN-[0-9A-Z]+-[0-9A-F]{8}$/);
    expect(isOwnFormKey(key)).toBe(true);
    expect(isOwnFormKey('TR-0A1B2C3D')).toBe(false);
    expect(isOwnFormKey('OWN-x')).toBe(false);
    const r = {
      sampleNumbers: { [key]: '48271-95306', 'TR-0A1B2C3D': '60916-61196', 'OWN-1-BAD': '11111-11111' },
      sentTo: { [key]: ' Leaf Lab ' },
    };
    expect(ownFormSamplesOf(r)).toEqual([
      { key, number: '48271-95306', madeAt: Date.UTC(2026, 11, 27), lab: 'Leaf Lab' },
    ]);
    expect(deliveryNumbersOf(r)).toEqual([
      ['TR-0A1B2C3D', '60916-61196'],
      ['OWN-1-BAD', '11111-11111'],
    ]);
    const answered = {
      ...r,
      sampleNumbers: { ...r.sampleNumbers, [ownFormDoneKey(key, Date.UTC(2027, 0, 9))]: '48271-95306' },
    };
    expect(ownFormSamplesOf(answered)[0].reportSavedAt).toBe(Date.UTC(2027, 0, 9));
    expect(openOwnFormSamples(answered)).toEqual([]);
    expect(openOwnFormSamples(r)).toHaveLength(1);
    expect(digitsOnly('48271-95306')).toBe('4827195306');
  });

  it('is kept locked with the record, sends nothing, comes back with a restore, and is answered by a report', async () => {
    const { A, id } = await logged('own-A', 'plant');
    const before = reg.transfers.size;
    const made = await A.run(() => A.m.records.makeOwnFormSample(id, 'Leaf Lab'));
    if ('error' in made) throw new Error(made.error);
    expect(isSampleNumber(made.number)).toBe(true);
    expect(reg.transfers.size).toBe(before);
    // Neither the number nor the lab's name is anywhere the registry can read.
    expect(JSON.stringify(reg)).not.toContain(made.number);
    expect(JSON.stringify(reg)).not.toContain('Leaf Lab');
    const mine = await A.run(() => A.m.records.getRecord(id)!);
    expect(mine.sampleNumbers).toEqual({ [made.key]: made.number });
    expect(mine.sentTo).toEqual({ [made.key]: 'Leaf Lab' });
    expect(shareableRecord(mine)).not.toHaveProperty('sampleNumbers');
    expect(shareableRecord(mine)).not.toHaveProperty('sentTo');
    expect(matchesQuery(mine, made.number)).toBe(true);
    // Never given twice: a delivery's next number is another one.
    expect(await A.run(() => A.m.records.sampleNumbersUsed())).toContain(made.number);

    const [holder, vault] = await A.run(() => [A.m.holder.holderKey(), A.m.vault.vaultKeyIfAny()!]);
    const B = await browser('own-B');
    await B.run(async () => {
      B.m.holder.setHolderKey(holder);
      await B.m.backup.restoreAny({
        text: () =>
          Promise.resolve(
            JSON.stringify({ format: 'veilcore-backup', version: 3, holderKey: holder, vaultKey: vault, records: [] }),
          ),
      } as never);
      await B.m.records.hydrate();
      const back = B.m.records.getRecord(id)!;
      expect(openOwnFormSamples(back).map((s) => [s.number, s.lab])).toEqual([[made.number, 'Leaf Lab']]);
      // The report saved for it: answered, here and after a reload.
      B.m.records.markOwnFormAnswered(id, made.key);
      expect(openOwnFormSamples(B.m.records.getRecord(id)!)).toEqual([]);
      await new Promise((r) => setTimeout(r, 200));
      await B.m.records.hydrate();
      expect(openOwnFormSamples(B.m.records.getRecord(id)!)).toEqual([]);
      expect(ownFormSamplesOf(B.m.records.getRecord(id)!)[0].reportSavedAt).toBeGreaterThan(0);
    });
  });

  it('one never sent is removed with its lab’s name; the others stay', async () => {
    const { A, id } = await logged('own-rm-A', 'plant');
    const one = await A.run(() => A.m.records.makeOwnFormSample(id, 'Leaf Lab'));
    const two = await A.run(() => A.m.records.makeOwnFormSample(id));
    if ('error' in one || 'error' in two) throw new Error('not made');
    expect(one.number).not.toBe(two.number);
    await A.run(async () => {
      A.m.records.removeOwnFormSample(id, one.key);
      await new Promise((r) => setTimeout(r, 200));
      const r = A.m.records.getRecord(id)!;
      expect(r.sampleNumbers).toEqual({ [two.key]: two.number });
      expect(r.sentTo ?? {}).toEqual({});
    });
  });

  it('with no signal it waits in this browser to go, as any change does, and goes when it can', async () => {
    const { A, id } = await logged('own-off-A', 'plant');
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
    const res = await A.run(() => A.m.records.makeOwnFormSample(id, 'Leaf Lab'));
    vi.stubGlobal('fetch', reg.fetch);
    if ('error' in res) {
      // Where this browser couldn't keep it to send again, nothing shows it.
      expect(await A.run(() => A.m.records.getRecord(id)!.sampleNumbers)).toBeUndefined();
      return;
    }
    expect(await A.run(() => A.m.outbox.outboxRecords()[id]?.sampleNumbers)).toEqual({ [res.key]: res.number });
  });
});
