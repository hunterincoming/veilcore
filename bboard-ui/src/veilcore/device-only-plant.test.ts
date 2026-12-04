// A plant kept on this device only (docs/device-only-records.md, "Plants kept on this device
// only"): sealed through the plant's own path (seal-record.ts sealRecord), its proof code is
// dated exactly as a document's is, and nothing typed leaves the browser: not the name, not "Bred
// by" (here an INASE application number, as the breeder who asked for this types it), not the
// reference, the species, the parents or the notes. What needs VeilCore's copy is refused below
// the page; the backup carries it and a restore keeps it here; its evidence bundle checks offline.
//
// Every test asserts on what the registry was actually sent (fixtures/fake-registry.ts keeps
// every request), in browsers with their own modules and storage (fixtures/browsers.ts). All
// names and numbers are test data.
// SPDX-License-Identifier: Apache-2.0

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InclusionProof } from 'veilcore-records';
import { fakeRegistry, type FakeRegistry } from './fixtures/fake-registry';
import { browser, fileOf, installStorage, settle, type Browser } from './fixtures/browsers';
import { stubWebLocks } from './fixtures/web-locks';
import { loadPageVerifier, practiceBatch, practiceRecord } from './evidence/test-records';
import { ANIMAL_PROFILE } from './animal-profile';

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

const DEVICE_ONLY_STORE = 'veilcore.device-only.v1';
const OUTBOX_STORE = 'veilcore.outbox.v1';
/** Something typed into every field a plant has: none of it may be in any request. */
const MARKERS = [
  'Variedad Marcador Local',
  'INASE EX-2026-00000000-APN-TEST',
  'LOTE-LOCAL-0099',
  'Cannabis sativa marcador',
  'Una nota que se queda en este equipo',
];

const pathOf = (url: string) => new URL(url).pathname;
const datingPuts = () => reg.sent.filter((r) => r.method === 'PUT' && pathOf(r.url) === '/api/records/dating');
const recordPuts = () => reg.sent.filter((r) => r.method === 'PUT' && pathOf(r.url) === '/api/records');
const writes = () => reg.sent.filter((r) => r.method !== 'GET');

const until = async (check: () => boolean | Promise<boolean>, ms = 5000) => {
  const end = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > end) throw new Error('still not true');
    await settle(20);
  }
};

/** Of this record, the registry was sent its dating row and nothing else, and nothing typed at all. */
const expectNothingLeft = (record: { id: string }, extra: readonly string[] = []) => {
  for (const r of reg.sent) {
    const all = `${r.url}\n${r.body}`;
    for (const m of [...MARKERS, ...extra]) expect(all, `${r.method} ${r.url}`).not.toContain(m);
    expect(all, `${r.method} ${r.url}`).not.toContain('deviceOnly');
  }
  for (const p of recordPuts()) expect(p.body).not.toContain(record.id);
  for (const w of writes().filter((x) => `${x.url}\n${x.body}`.includes(record.id))) {
    expect(pathOf(w.url)).toBe('/api/records/dating');
    for (const row of JSON.parse(w.body) as Record<string, unknown>[])
      expect(Object.keys(row).every((k) => ['id', 'recordFingerprint', 'keyBinding'].includes(k))).toBe(true);
  }
};

/** A plant as "Log your plant" seals it (LogFlow.tsx Review, log-flow-state.ts sealInputOf). */
const sealPlant = (b: Browser, parents: { name: string; recordId?: string }[] = [], name = MARKERS[0]) =>
  b.run(async () => {
    const { sealRecord } = await import('./seal-record');
    return sealRecord({
      strainName: name,
      bredBy: MARKERS[1],
      dateCreated: '2026-11-20',
      notes: MARKERS[4],
      parents,
      breedingMethod: '',
      photoFingerprints: [],
      refId: MARKERS[2],
      taxon: MARKERS[3],
    });
  });

const keepPlant = async (b: Browser, parents: { name: string; recordId?: string }[] = [], name?: string) => {
  const sealed = await sealPlant(b, parents, name);
  return b.run(async () => {
    const r = b.m.records.createRecord({ ...sealed, deviceOnly: true });
    await until(() => datingPuts().some((p) => p.body.includes(r.id)));
    await settle(100);
    return r;
  });
};

const backupText = (b: Browser) =>
  b.run(async () => JSON.stringify(await b.m.backup.withRecordsAndProofs(b.m.backup.backupContents())));
const backUp = async (b: Browser) => {
  const text = await backupText(b);
  const out = await b.run(() => b.m.backup.checkBackup(fileOf(text)));
  return { text, out };
};

describe('a plant kept on this device only', () => {
  it('is dated like a document: only its ID, proof code and key binding are sent', async () => {
    const A = await browser('plant');
    const record = await keepPlant(A);
    expect(record.deviceOnly).toBe(true);
    expect(record.profile).toBe('veilcore/profile/plant-variety/v1');
    const rows = datingPuts().flatMap((p) => JSON.parse(p.body) as Record<string, unknown>[]);
    expect(rows).toEqual([
      { id: record.id, recordFingerprint: record.recordFingerprint, keyBinding: record.keyBinding },
    ]);
    expect(writes().map((w) => pathOf(w.url))).toEqual(['/api/records/dating']);
    expectNothingLeft(record);
    const H = (await A.run(() => A.m.holder.holderKeyIfAny())) as string;
    expect(reg.rowsOf(H)).toEqual([
      expect.objectContaining({ id: record.id, recordFingerprint: record.recordFingerprint, bodyPending: true }),
    ]);
    await A.run(async () => {
      expect(A.m.records.isKeptOnDeviceOnly(A.m.records.getRecord(record.id))).toBe(true);
      expect(A.m.records.proofCodeSent(record.id)).toBe(true);
      expect(A.m.records.unsavedReason(record.id)).toBeUndefined();
      expect(await A.m.records.checkIntegrity(A.m.records.getRecord(record.id)!)).toBe('match');
    });
    expect(A.storage.get(DEVICE_ONLY_STORE)).toContain(record.id);
    expect(A.storage.get(OUTBOX_STORE) ?? '').not.toContain(record.id);
  });

  it('through a backup, a reload, a change and the saves held for the backup, nothing typed is sent', async () => {
    const A = await browser('plant-held');
    const record = await keepPlant(A);
    // An ordinary plant beside it, held for the backup as always, then sent.
    const plain = await sealPlant(A, [], 'An ordinary plant (test data)');
    const other = await A.run(async () => {
      const r = A.m.records.createRecord(plain);
      await settle(150);
      return r;
    });
    expect((await backUp(A)).out.ok).toBe(true);
    await settle(300);
    const sent = recordPuts().flatMap((p) => JSON.parse(p.body) as Record<string, unknown>[]);
    expect(sent.map((r) => r.id)).toEqual([other.id]);
    // A change made here (a name salt, a claim's note: anything outside the proof code) stays here.
    await A.run(async () => {
      A.m.records.addClaim(record.id, { contract: 'PLANT-LOCAL-CHANGE' } as never);
      await settle(200);
    });
    const B = await browser('plant-held-reload', {}, 'plant-held');
    await B.run(async () => {
      for (let i = 0; i < 2; i++) {
        await B.m.records.hydrate();
        await settle(120);
      }
      const shown = B.m.records.getRecord(record.id);
      expect(shown?.strainName).toBe(MARKERS[0]);
      expect(shown?.bredBy).toBe(MARKERS[1]);
      expect(shown?.claims?.[0]?.contract).toBe('PLANT-LOCAL-CHANGE');
      expect(shown?.deviceOnly).toBe(true);
    });
    expect(
      recordPuts()
        .flatMap((p) => JSON.parse(p.body) as { id: string }[])
        .map((r) => r.id),
    ).not.toContain(record.id);
    expectNothingLeft(record, ['PLANT-LOCAL-CHANGE']);
  });

  it('sharing, a lab hand-over, a correction, a licence and the batch paths are refused, and nothing is sent', async () => {
    const A = await browser('plant-refuse');
    const record = await keepPlant(A);
    expect((await backUp(A)).out.ok).toBe(true);
    await settle(150);
    const sealed = await sealPlant(A, [], 'Batch plant (test data)');
    await A.run(async () => {
      const now = A.m.records.getRecord(record.id)!;
      const shared = await A.m.disclosure.saveGrant(now, A.m.disclosure.disclosureFrom(['existence', 'name']));
      expect('error' in shared ? shared.error : 'shared').toMatch(/kept on this device only/);
      const offer = await A.m.transfers.offerTransfer(now, 'A Lab');
      expect('error' in offer ? offer.error : 'sent').toMatch(/kept on this device only/);
      await expect(A.m.records.issueCorrection(record.id, { notes: 'changed' }, 'typo')).rejects.toThrow(
        /kept on this device only/,
      );
      expect(() =>
        A.m.licenses.createLicense({
          type: 'license',
          recordId: record.id,
          recordFingerprint: record.recordFingerprint ?? '',
          terms: {},
          agreementFingerprint: '00'.repeat(32),
        } as never),
      ).toThrow(/kept on this device only/);
      // Clones, several at once (createRecords) and an awaited save never take the mark.
      await expect(A.m.records.createRecords([{ ...sealed, deviceOnly: true }])).rejects.toThrow(
        /kept on this device only/,
      );
      await expect(A.m.records.createRecordSaved({ ...sealed, deviceOnly: true })).rejects.toThrow(
        /kept on this device only/,
      );
      await settle(200);
    });
    expect(writes().every((w) => pathOf(w.url) === '/api/records/dating')).toBe(true);
    expectNothingLeft(record);
  });

  it('an ordinary plant can’t name it as a parent; a plant kept here can, and its next generation stays here', async () => {
    const A = await browser('plant-parents');
    const parent = await keepPlant(A);
    expect((await backUp(A)).out.ok).toBe(true);
    await settle(150);
    const asParent = [{ name: MARKERS[0], recordId: parent.id }];
    const ordinary = await sealPlant(A, asParent, 'Ordinary child (test data)');
    await A.run(async () => {
      expect(() => A.m.records.createRecord(ordinary)).toThrow(/kept on this device only/);
      expect(A.m.records.getRecord(ordinary.id)).toBeUndefined();
      await expect(A.m.records.createRecords([ordinary])).rejects.toThrow(/kept on this device only/);
    });
    const child = await keepPlant(A, asParent, 'Local child (test data)');
    expect(child.parents).toEqual(asParent);
    await A.run(() => expect(A.m.records.isKeptOnDeviceOnly(A.m.records.getRecord(child.id))).toBe(true));
    expect(recordPuts()).toEqual([]);
    expectNothingLeft(parent);
    expectNothingLeft(child, ['Local child (test data)', 'Ordinary child (test data)']);
  });

  it('its next generation stays here even when the parent chip is taken off, and never enters the send queue', async () => {
    const A = await browser('plant-next');
    const parent = await keepPlant(A);
    expect((await backUp(A)).out.ok).toBe(true);
    await settle(150);
    const child = await A.run(async () => {
      const { nextStageDraft, sealInputOf } = await import('../components/flow/log-flow-state');
      const { plantKeptHere, stageOfKeptHere } = await import('../components/flow/device-only-plant');
      const { sealRecord } = await import('./seal-record');
      const draft = nextStageDraft(A.m.records.getRecord(parent.id)!);
      expect(draft.deviceOnly).toBe(true);
      // The holder takes the parent off (the chip's x): the draft keeps its own mark.
      const noParent = { ...draft, parents: [], strainName: 'Child without its chip (test data)' };
      expect(plantKeptHere(noParent)).toBe(true);
      // Unticking it would ask first (DeviceOnlyPlantChoice.tsx app.dplant.untickConfirm).
      expect(stageOfKeptHere(noParent)).toBe(true);
      // Sealed as the review screen seals it (LogFlow.tsx Review).
      const sealed = await sealRecord(sealInputOf(noParent));
      const r = A.m.records.createRecord(plantKeptHere(noParent) ? { ...sealed, deviceOnly: true } : sealed);
      await until(() => datingPuts().some((p) => p.body.includes(r.id)));
      await settle(150);
      expect(A.m.records.isKeptOnDeviceOnly(A.m.records.getRecord(r.id))).toBe(true);
      expect(A.m.outbox.inOutbox(r.id)).toBe(false);
      return r;
    });
    expect(A.storage.get(OUTBOX_STORE) ?? '').not.toContain(child.id);
    expect(recordPuts()).toEqual([]);
    expectNothingLeft(child, ['Child without its chip (test data)']);
  });

  it('a backup whose row for it doesn’t hold its sealed fields doesn’t count as holding it', async () => {
    const A = await browser('plant-held-fields');
    const record = await keepPlant(A);
    const text = await backupText(A);
    const file = JSON.parse(text) as { recordData: Record<string, unknown>[] };
    const row = file.recordData.find((r) => r.id === record.id)!;
    const changed = JSON.stringify({ ...file, recordData: [{ ...row, strainName: 'Another name' }] });
    const emptied = JSON.stringify({
      ...file,
      recordData: [{ id: row.id, recordFingerprint: row.recordFingerprint, nonce: row.nonce, deviceOnly: true }],
    });
    await A.run(async () => {
      for (const t of [changed, emptied]) expect((await A.m.backup.checkBackup(fileOf(t))).ok).toBe(false);
      expect((await A.m.backup.checkBackup(fileOf(text))).ok).toBe(true);
    });
  });

  it('the backup carries it whole with the mark, and a restore in an empty browser keeps it here', async () => {
    const A = await browser('plant-backup');
    const record = await keepPlant(A);
    const { text, out } = await backUp(A);
    expect(out.ok).toBe(true);
    await settle(150);
    const file = JSON.parse(text) as { recordData: Record<string, unknown>[] };
    expect(file.recordData[0]).toEqual(
      expect.objectContaining({
        id: record.id,
        deviceOnly: true,
        strainName: MARKERS[0],
        bredBy: MARKERS[1],
        refId: MARKERS[2],
        taxon: MARKERS[3],
        notes: MARKERS[4],
        nonce: record.nonce,
        keyBinding: record.keyBinding,
        recordFingerprint: record.recordFingerprint,
      }),
    );
    const sentBefore = reg.sent.length;
    const C = await browser('plant-fresh');
    await C.run(async () => {
      const restored = await C.m.backup.restoreAny(fileOf(text));
      expect(restored.fromFile).toEqual(expect.objectContaining({ added: 1 }));
      await settle(300);
      await C.m.records.hydrate();
      await settle(200);
      const back = C.m.records.getRecord(record.id);
      expect(back?.deviceOnly).toBe(true);
      expect(back?.bredBy).toBe(MARKERS[1]);
      expect(await C.m.records.checkIntegrity(back!)).toBe('match');
      expect(C.m.records.proofCodeSent(record.id)).toBe(true);
      // Its keys came back from the file too: the key's date stamp and "Prove you hold it" work here.
      expect(C.m.keys.keysFor(record.id)?.recordSecret).toBeTruthy();
    });
    expect(C.storage.get(DEVICE_ONLY_STORE)).toContain(record.id);
    expect(C.storage.get(OUTBOX_STORE) ?? '').not.toContain(record.id);
    expect(reg.sent.slice(sentBefore).filter((r) => r.method !== 'GET')).toEqual([]);
    expectNothingLeft(record);
  });

  it('an animal still can’t be kept this way, sealed or restored', async () => {
    const A = await browser('plant-animal');
    const sealed = await sealPlant(A);
    await A.run(async () => {
      expect(() => A.m.records.createRecord({ ...sealed, profile: ANIMAL_PROFILE, deviceOnly: true })).toThrow(
        /only a document or a plant record/,
      );
      // Received material and a correction are not the holder's own plant either.
      expect(A.m.records.canKeepOnDeviceOnly({ receivedFrom: 'VEIL-X' })).toBe(false);
      expect(A.m.records.canKeepOnDeviceOnly({ supersedes: {} as never })).toBe(false);
      expect(A.m.records.canKeepOnDeviceOnly({})).toBe(true);
      await expect(
        A.m.records.importRecordRows([{ ...sealed, profile: ANIMAL_PROFILE, deviceOnly: true }]),
      ).rejects.toThrow(/only a document or a plant record can be kept on this device only\. Nothing was imported/);
    });
    expect(writes()).toEqual([]);
  });

  it('its evidence bundle carries what was sealed, and verify.html works its proof code out offline', async () => {
    const A = await browser('plant-bundle');
    const record = await keepPlant(A);
    const batch = await practiceBatch([record, await practiceRecord(3)]);
    const proof = {
      ...batch.proofs[record.recordFingerprint],
      anchor: {
        chain: 'midnight',
        network: 'mainnet',
        contractAddress: '7a'.repeat(32),
        txHash: 'c3'.repeat(32),
        blockHeight: 7,
      },
    } as unknown as InclusionProof;
    const ev = await A.run(async () => {
      const { reconcile, buildEvidence } = A.m.bundle;
      const g = await reconcile(record.recordFingerprint, {
        source: 'evidence-route',
        registryFirstSeen: '2026-12-03T10:30:00.000Z',
        proof,
        batch: {
          batchId: batch.batchId,
          root: batch.root,
          sealedAt: '2026-12-03T11:00:00.000Z',
          recordCount: 2,
          anchor: proof.anchor,
          earlierAnchors: null,
          opentimestamps: { available: false, status: 'none', calendars: [] },
        },
        ots: null,
        attestations: [],
      } as never);
      return buildEvidence(A.m.records.getRecord(record.id)!, g, {
        includeKey: false,
        now: new Date('2026-12-03T12:00:00Z'),
      });
    });
    const fields = ev.record.sealedFields;
    expect(fields.strainName).toBe(MARKERS[0]);
    expect(fields.bredBy).toBe(MARKERS[1]);
    expect(fields).not.toHaveProperty('deviceOnly');
    type Page = { checkAll: (ev: unknown) => Promise<{ fingerprint: { ok: boolean } }> };
    const V = loadPageVerifier<Page>();
    expect((await V.checkAll(JSON.parse(JSON.stringify(ev)))).fingerprint.ok).toBe(true);
    const changed = JSON.parse(JSON.stringify(ev)) as { record: { sealedFields: Record<string, unknown> } };
    changed.record.sealedFields.bredBy = 'Someone else';
    expect((await V.checkAll(changed)).fingerprint.ok).toBe(false);
    // Building it sent nothing about the record.
    expectNothingLeft(record);
  });
});
