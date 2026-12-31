// Two tabs of one browser, each adding something different to a record VeilCore hasn't taken yet.
// Whatever happens to the saves in between (taken, refused, offline, storage full), one more save
// and a reload later both additions are there, in this browser and at VeilCore.
// SPDX-License-Identifier: Apache-2.0

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRegistry, type FakeRegistry } from './fixtures/fake-registry';
import { browser, installStorage, settle, stores, type Browser } from './fixtures/browsers';
import { stubWebLocks } from './fixtures/web-locks';

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;
let reg: FakeRegistry;
let net: { down: boolean; gate?: { until: Promise<void>; then: 'answer' | 'offline'; held: boolean } };

beforeEach(() => {
  vi.unstubAllGlobals();
  installStorage();
  reg = fakeRegistry();
  net = { down: false };
  const real = reg.fetch as Fetch;
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (net.down) throw new TypeError('offline');
    const g = net.gate;
    if (g && !g.held && init?.method === 'PUT' && String(url).endsWith('/api/records')) {
      g.held = true;
      if (g.then === 'offline') {
        await g.until;
        throw new TypeError('offline');
      }
      const out = await real(url, init);
      await g.until;
      return out;
    }
    return real(url, init);
  });
  stubWebLocks();
});

/** The next save of records waits at VeilCore until released, then is answered, or never was. */
const holdNextSave = (then: 'answer' | 'offline') => {
  let release = () => undefined as void;
  const until = new Promise<void>((r) => (release = r));
  net.gate = { until, then, held: false };
  return () => {
    expect(net.gate?.held).toBe(true);
    release();
  };
};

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
const claim = (n: number) =>
  ({
    kind: 'value',
    contract: 'c'.repeat(64),
    txId: String(n).repeat(64),
    record: 'd'.repeat(64),
    schema: 's',
    slot: n,
    value: '1',
  }) as const;
const slots = (r?: Record<string, unknown>) => ((r?.claims ?? []) as { slot: number }[]).map((c) => c.slot).sort();

const start = async () => {
  const b = await browser('A');
  await b.run(() => {
    b.m.holder.holderKey();
    b.m.vault.mintVault();
    b.m.vault.markVaultBackedUp();
  });
  return b;
};
const make = async (b: Browser, name: string, refused = false) => {
  const sealed = await b.run(() => b.m.seal.sealRecord({ ...PLANT, strainName: name }));
  if (refused) reg.misbehave.rejectIds.add(sealed.id);
  await b.run(async () => {
    b.m.records.createRecord(sealed);
    await settle(120);
  });
  return sealed.id;
};
const reload = (b: Browser) =>
  b.run(async () => {
    await b.m.records.hydrate();
    await settle(150);
  });
const tab = async (name: string) => {
  const b = await browser(name, {}, 'A');
  await reload(b);
  return b;
};
const report = (b: Browser, id: string, name = 'report.vcf', dna = 'ab'.repeat(32)) =>
  b.run(async () => {
    b.m.records.pairDna(id, dna, name);
    await settle(120);
  });
const addClaim = (b: Browser, id: string, n: number) =>
  b.run(async () => {
    b.m.records.addClaim(id, claim(n));
    await settle(120);
  });
const queued = (b: Browser, id: string) => b.run(() => b.m.outbox.outboxRecords()[id]);

/** One more save in each tab, everything taken, then a new tab: what is there for good. */
const inTheEnd = async (id: string, ...tabs: Browser[]) => {
  net = { down: false };
  reg.misbehave.rejectIds.clear();
  for (const [i, t] of tabs.entries()) await make(t, `One more ${String(i)}`);
  for (const t of tabs) await reload(t);
  for (const t of tabs) await reload(t);
  const again = await tab('again');
  await reload(again);
  expect(await queued(again, id)).toBeUndefined();
  return again.m.records.getRecord(id) as unknown as Record<string, unknown>;
};

describe('two tabs add to the same waiting record', () => {
  for (const order of ['the tab that saved first', 'the other tab'])
    it(`one tab’s save is on its way with a claim, the other adds a report, VeilCore takes the save; ${order} goes on`, async () => {
      const one = await start();
      const id = await make(one, 'Waiting', true);
      const two = await tab('two');
      reg.misbehave.rejectIds.clear();
      const release = holdNextSave('answer');
      await addClaim(one, id, 1);
      reg.misbehave.rejectIds.add(id);
      await report(two, id);
      release();
      await one.run(() => settle(200));
      reg.misbehave.rejectIds.clear();
      if (order === 'the tab that saved first') await reload(one); // before anything else is saved
      const end = await inTheEnd(id, ...(order === 'the other tab' ? [two] : [one]));
      expect(end.dnaFileName).toBe('report.vcf');
      expect(slots(end)).toEqual([1]);
    });

  it('VeilCore takes the first save, and the other tab’s save arrives older: joined and sent again', async () => {
    const one = await start();
    const id = await make(one, 'Waiting', true);
    const two = await tab('two');
    reg.misbehave.rejectIds.clear();
    const release = holdNextSave('answer');
    await addClaim(one, id, 1);
    await report(two, id); // the registry holds the first save by now
    release();
    await one.run(() => settle(200));
    const end = await inTheEnd(id, two, one);
    expect(end.dnaFileName).toBe('report.vcf');
    expect(slots(end)).toEqual([1]);
  });

  it('one tab’s save ends with no connection, the other added a report meanwhile', async () => {
    const one = await start();
    const id = await make(one, 'Waiting', true);
    const two = await tab('two');
    const release = holdNextSave('offline');
    await addClaim(one, id, 1);
    await report(two, id);
    net.down = true;
    release();
    await one.run(() => settle(200));
    await make(one, 'Next, still offline');
    expect((await queued(one, id))?.dnaFileName).toBe('report.vcf');
    expect(slots(await queued(one, id))).toEqual([1]);
    const end = await inTheEnd(id, one, two);
    expect(end.dnaFileName).toBe('report.vcf');
    expect(slots(end)).toEqual([1]);
  });

  it('both tabs opened with no connection', async () => {
    const first = await start();
    net.down = true;
    const id = await make(first, 'Waiting');
    const one = await tab('one');
    const two = await tab('two');
    await report(two, id);
    await addClaim(two, id, 2);
    await addClaim(one, id, 1);
    expect((await queued(one, id))?.dnaFileName).toBe('report.vcf');
    expect(slots(await queued(one, id))).toEqual([1, 2]);
    const end = await inTheEnd(id, one, two);
    expect(end.dnaFileName).toBe('report.vcf');
    expect(slots(end)).toEqual([1, 2]);
  });

  it('both tabs opened with no connection, and one replaces what a choice was', async () => {
    const first = await start();
    net.down = true;
    const id = await make(first, 'Waiting');
    await report(first, id, 'old.vcf');
    const one = await tab('one');
    const two = await tab('two');
    await report(two, id, 'new.vcf', 'cd'.repeat(32));
    await addClaim(one, id, 1);
    const end = await inTheEnd(id, one, two);
    expect(end.dnaFileName).toBe('new.vcf');
    expect(end.dnaFingerprint).toBe('cd'.repeat(32));
    expect(slots(end)).toEqual([1]);
  });

  it('storage was full in one tab, there is room again, and the other tab’s newer report stays', async () => {
    const one = await start();
    const id = await make(one, 'Waiting', true);
    const two = await tab('two');
    stores.get('A')!.throwOnSet = true;
    await report(one, id, 'old.vcf');
    await addClaim(one, id, 1);
    stores.get('A')!.throwOnSet = false;
    await reload(two);
    await report(two, id, 'new.vcf', 'cd'.repeat(32));
    await addClaim(two, id, 2);
    await make(one, 'Another');
    expect((await queued(one, id))?.dnaFileName).toBe('new.vcf');
    expect(slots(await queued(one, id))).toEqual([1, 2]);
    const end = await inTheEnd(id, one, two);
    expect(end.dnaFileName).toBe('new.vcf');
    expect(slots(end)).toEqual([1, 2]);
  });
});
