// What this browser keeps for a record VeilCore hasn't taken is never dropped without saying:
// not by an addition that makes it too large, by another tab holding an older copy, or by a
// browser with full storage.
// SPDX-License-Identifier: Apache-2.0

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appDe } from '../i18n/app/de';
import { appEn } from '../i18n/app/en';
import { appEs } from '../i18n/app/es';
import { appFr } from '../i18n/app/fr';
import { appJa } from '../i18n/app/ja';
import { fakeRegistry, type FakeRegistry } from './fixtures/fake-registry';
import { browser, installStorage, settle, stores, type Browser } from './fixtures/browsers';
import { stubWebLocks } from './fixtures/web-locks';

let reg: FakeRegistry;

beforeEach(() => {
  vi.unstubAllGlobals();
  installStorage();
  reg = fakeRegistry();
  vi.stubGlobal('fetch', reg.fetch);
  stubWebLocks();
});

const PLANT = {
  strainName: 'Harbour Pippin',
  bredBy: 'Test Breeder',
  dateCreated: '2026-12-01',
  notes: '',
  parents: [],
  photoFingerprints: [],
  refId: '',
  taxon: '',
  breedingMethod: '',
};
const DNA = 'ab'.repeat(32);

const start = async () => {
  const b = await browser('A');
  await b.run(() => {
    b.m.holder.holderKey();
    b.m.vault.mintVault();
    b.m.vault.markVaultBackedUp();
  });
  return b;
};
/** VeilCore refuses this id by row, though its proof code goes. */
const refuse = (id: string) => reg.misbehave.rejectIds.add(id);
const add = async (b: Browser, over: Partial<typeof PLANT> = {}) => {
  const sealed = await b.run(() => b.m.seal.sealRecord({ ...PLANT, ...over }));
  refuse(sealed.id);
  await b.run(async () => {
    b.m.records.createRecord(sealed);
    await settle(100);
  });
  return sealed.id;
};
const reload = (b: Browser) =>
  b.run(async () => {
    await b.m.records.hydrate();
    await settle(150);
  });
const kept = (b: Browser, id: string) => b.run(() => b.m.outbox.outboxRecords()[id]);

describe('a DNA report on a waiting record that is nearly full', () => {
  it('is refused before it is added, and nothing changes', async () => {
    const b = await start();
    const probe = await b.run(() => b.m.seal.sealRecord(PLANT));
    let lo = 0;
    let hi = 263_000;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (b.m.records.tooLargeToSave({ ...probe, notes: 'x'.repeat(mid), licenseIds: [] })) hi = mid - 1;
      else lo = mid;
    }
    const id = await add(b, { notes: 'x'.repeat(lo - 100) });
    const before = await kept(b, id);
    expect(before).toBeDefined();
    await b.run(() =>
      expect(() => b.m.records.pairDna(id, DNA, 'report.vcf', { fileSha256: 'cd'.repeat(32) })).toThrow(
        appEn['app.sealed.tooLargeForReport'],
      ),
    );
    expect(b.m.records.getRecord(id)?.dnaFingerprint).toBeUndefined();
    expect(await kept(b, id)).toEqual(before);
  });
});

describe('two tabs', () => {
  const twoTabs = async () => {
    const one = await start();
    const id = await add(one);
    const two = await browser('two', {}, 'A');
    await reload(two);
    await two.run(async () => {
      two.m.records.pairDna(id, DNA, 'report.vcf');
      await settle(100);
    });
    expect((await kept(two, id))?.dnaFingerprint).toBe(DNA);
    return { one, two, id };
  };

  it('a tab holding the older copy saves something else: the newer waiting copy stays', async () => {
    const { one, id } = await twoTabs();
    await add(one, { strainName: 'Another' });
    expect((await kept(one, id))?.dnaFingerprint).toBe(DNA);
    expect(one.m.records.getRecord(id)?.dnaFingerprint).toBe(DNA);
  });

  it('and when VeilCore takes it then, it takes the newer copy', async () => {
    const { one, id } = await twoTabs();
    reg.misbehave.rejectIds.clear();
    const other = await one.run(() => one.m.seal.sealRecord({ ...PLANT, strainName: 'Another' }));
    await one.run(async () => {
      one.m.records.createRecord(other);
      await settle(150);
    });
    const again = await browser('again', {}, 'A');
    await reload(again);
    expect(again.m.records.getRecord(id)?.dnaFingerprint).toBe(DNA);
  });

  it('a save already on its way when the other tab adds to the record drops nothing', async () => {
    const one = await start();
    const id = await add(one);
    const two = await browser('two', {}, 'A');
    await reload(two);
    reg.misbehave.rejectIds.clear();
    let release = () => undefined as void;
    const gate = new Promise<void>((r) => (release = r));
    let held = false;
    const real = reg.fetch;
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      const out = await real(url, init);
      if (!held && init?.method === 'PUT' && String(url).endsWith('/api/records')) {
        held = true;
        await gate;
      }
      return out;
    });
    const first = one.run(() => one.m.records.hydrate());
    await settle(100);
    refuse(id);
    await two.run(async () => {
      two.m.records.pairDna(id, DNA, 'report.vcf');
      await settle(100);
    });
    release();
    await first;
    await one.run(() => settle(100));
    expect((await kept(one, id))?.dnaFingerprint).toBe(DNA);
  });

  it('each tab adds something different: both are kept', async () => {
    const { one, id } = await twoTabs();
    await one.run(async () => {
      one.m.records.noteSentTo(id, 't1', 'Lab one');
      await settle(100);
    });
    await add(one, { strainName: 'Another' });
    const now = await kept(one, id);
    expect(now?.dnaFingerprint).toBe(DNA);
  });
});

describe('a browser whose storage is full', () => {
  it('a record made when storage is already full is kept too, with its key', async () => {
    const b = await start();
    await add(b, { strainName: 'Already waiting' });
    stores.get('A')!.throwOnSet = true;
    const id = await add(b);
    await reload(b);
    await reload(b);
    expect(b.m.records.getRecord(id)).toBeDefined();
    expect(await b.run(() => b.m.keys.keysFor(id))).toBeDefined();
    expect(await b.run(() => b.m.records.unsavedReason(id))).toBe('memory');
    expect(await b.run(() => b.m.outbox.onlyOnPage(id))).toBe(true);
    const refused = b.m.saveStatus.saveProblemNow()!.refused;
    expect(await b.run(() => b.m.records.refusedOnlyOnPage(refused))).toBe(true);
    expect((await b.run(() => b.m.records.recordsForBackup())).map((r) => r.id)).toContain(id);
    // Room again: written down, and no longer only on the page.
    stores.get('A')!.throwOnSet = false;
    await reload(b);
    expect(await b.run(() => b.m.records.unsavedReason(id))).toBe('retry');
    expect(await b.run(() => b.m.outbox.onlyOnPage(id))).toBe(false);
  });
});

describe('what is said', () => {
  it('the save bar and the record page both say to make a new record', () => {
    for (const [words, neu] of [
      [appEn, /new one with shorter notes/],
      [appDe, /neuen/],
      [appEs, /uno nuevo/],
      [appFr, /nouveau/],
      [appJa, /新し/],
    ] as const) {
      expect(words['app.sealed.refuse.tooLarge']).toMatch(neu);
      expect(words['app.sealed.unsaved.tooLarge']).toMatch(neu);
    }
  });
});
