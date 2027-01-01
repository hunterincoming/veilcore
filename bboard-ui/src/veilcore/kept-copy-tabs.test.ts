// Two tabs of one browser, each adding something different to a record VeilCore hasn't taken yet.
// Whatever happens to the saves in between (taken, refused, offline, storage full), one more save
// and a reload later both additions are there, in this browser and at VeilCore.
// SPDX-License-Identifier: Apache-2.0

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRegistry, type FakeRegistry } from './fixtures/fake-registry';
import { browser, installStorage, settle, stores, type Browser } from './fixtures/browsers';
import { stubWebLocks } from './fixtures/web-locks';
import { joinCopies, joinOnto } from './kept-copy';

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

  it('both tabs opened with no connection, and one replaces the report', async () => {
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

  it('one tab’s save landed; the other, still showing the older copy, adds to it', async () => {
    const one = await start();
    const id = await make(one, 'Waiting', true);
    const two = await tab('two');
    reg.misbehave.rejectIds.clear();
    await addClaim(one, id, 1);
    expect(await queued(one, id)).toBeUndefined(); // VeilCore has it, with the claim
    await addClaim(two, id, 2);
    await report(two, id);
    const end = await inTheEnd(id, two, one);
    expect(slots(end)).toEqual([1, 2]);
    expect(end.dnaFileName).toBe('report.vcf');
  });

  it('one tab’s save landed; the other saves something else and doesn’t put the older copy back', async () => {
    const one = await start();
    const id = await make(one, 'Waiting', true);
    const two = await tab('two');
    reg.misbehave.rejectIds.clear();
    await addClaim(one, id, 1);
    const rev = (reg.records.get(id) as { rev?: number }).rev;
    await make(two, 'Something else');
    expect((reg.records.get(id) as { rev?: number }).rev).toBe(rev);
    await two.run(() => two.m.records.hydrate());
    expect(slots(two.m.records.getRecord(id) as never)).toEqual([1]);
    expect(slots(await inTheEnd(id, two))).toEqual([1]);
  });

  it('storage was full in one tab, and the other tab’s newer copy reached VeilCore', async () => {
    const one = await start();
    const id = await make(one, 'Waiting', true);
    const two = await tab('two');
    stores.get('A')!.throwOnSet = true;
    await addClaim(one, id, 1);
    stores.get('A')!.throwOnSet = false;
    reg.misbehave.rejectIds.clear();
    await report(two, id);
    expect(reg.records.get(id)?.sealed).toBeTruthy();
    const end = await inTheEnd(id, one, two);
    expect(slots(end)).toEqual([1]);
    expect(end.dnaFileName).toBe('report.vcf');
  });
});

const share = (b: Browser, id: string, keys: string[]) =>
  b.run(async () => {
    const { saveGrant, disclosureFrom } = b.m.disclosure;
    const out = await saveGrant(b.m.records.getRecord(id)!, disclosureFrom(keys));
    await settle(120);
    return 'error' in out ? out.error : 'ok';
  });
const said = (b: Browser) =>
  b.run(() => (b.m.saveStatus.saveProblemNow()?.refused ?? []).map((r) => [r.id, r.words ?? r.reason]));

describe('a copy built on an older one never replaces a newer one', () => {
  for (const tries of [1, 4])
    it(`${String(tries)} tries with no signal in one tab, the other saved a claim and a report meanwhile`, async () => {
      const one = await start();
      const id = await make(one, 'Saved');
      const two = await tab('two');
      await addClaim(one, id, 1);
      await report(one, id);
      net.down = true;
      await addClaim(two, id, 2);
      for (let i = 1; i < tries; i++) await make(two, `Offline ${String(i)}`);
      net.down = false;
      await make(two, 'Back'); // saved before anything is read
      expect(await said(two)).toEqual([]);
      const end = await inTheEnd(id, two, one);
      expect(slots(end)).toEqual([1, 2]);
      expect(end.dnaFileName).toBe('report.vcf');
    });

  it('the number a save takes goes up only when one was taken', async () => {
    const one = await start();
    const id = await make(one, 'Saved');
    const rev = () => (reg.records.get(id) as { rev?: number }).rev;
    expect(rev()).toBe(1);
    net.down = true;
    for (let i = 1; i < 5; i++) await addClaim(one, id, i);
    net.down = false;
    await make(one, 'Back');
    expect(rev()).toBe(2);
  });

  it('a saved record: both tabs add claims, all are there; both save a report, the saved one stays and it is said', async () => {
    const one = await start();
    const id = await make(one, 'Saved');
    const two = await tab('two');
    await addClaim(one, id, 1);
    await addClaim(two, id, 2);
    expect(await said(two)).toEqual([]);
    await report(one, id, 'one.vcf');
    await report(two, id, 'two.vcf', 'cd'.repeat(32));
    expect(await said(two)).toEqual([[id, 'app.sealed.refuse.olderCopy']]);
    const end = await inTheEnd(id, one, two);
    expect(slots(end)).toEqual([1, 2]);
    expect(end.dnaFileName).toBe('one.vcf');
  });
});

describe('a change VeilCore turned down is said until it is dealt with', () => {
  it('another record saved a moment later doesn’t clear it; the record saved does', async () => {
    const one = await start();
    const id = await make(one, 'Saved');
    reg.misbehave.rejectIds.add(id);
    await addClaim(one, id, 1);
    expect(await said(one)).toEqual([[id, 'refused for this test']]);
    await make(one, 'Something else');
    await reload(one);
    expect(await said(one)).toEqual([[id, 'refused for this test']]);
    reg.misbehave.rejectIds.clear();
    await addClaim(one, id, 2);
    expect(await said(one)).toEqual([]);
  });

  it('two changes at once, the first older than another tab’s, the second turned down: said, not lost quietly', async () => {
    const one = await start();
    const id = await make(one, 'Saved');
    const two = await tab('two');
    await addClaim(two, id, 1);
    const release = holdNextSave('answer');
    const adding = one.run(async () => {
      one.m.records.addClaim(id, claim(2));
      await settle(60);
      reg.misbehave.rejectIds.add(id);
      one.m.records.addClaim(id, claim(3));
      await settle(20);
      release();
      await settle(300);
    });
    await adding;
    const end = await one.run(() => one.m.records.getRecord(id));
    const missing = [1, 2, 3].filter((n) => !slots(end as never).includes(n));
    if (missing.length) expect((await said(one)).map((r) => r[0])).toContain(id);
  });
});

describe('sharing stopped in one place is never started again from another', () => {
  it('an older tab adds a claim with no signal, and is reloaded', async () => {
    const one = await start();
    const id = await make(one, 'Saved');
    expect(await share(one, id, ['name'])).toBe('ok');
    const two = await tab('two');
    expect(await share(one, id, [])).toBe('ok');
    net.down = true;
    await addClaim(two, id, 1);
    net.down = false;
    const end = await inTheEnd(id, await tab('two again'));
    expect(end.grant).toEqual([]);
    expect(slots(end)).toEqual([1]);
  });

  it('started again afterwards, it stays started', async () => {
    const one = await start();
    const id = await make(one, 'Saved');
    await share(one, id, ['name']);
    await share(one, id, []);
    const two = await tab('two');
    expect(await share(one, id, ['name'])).toBe('ok');
    net.down = true;
    await addClaim(two, id, 1);
    net.down = false;
    const end = await inTheEnd(id, await tab('two again'), one);
    expect(end.grant).toEqual(['name']);
    expect(slots(end)).toEqual([1]);
  });

  it('a choice that couldn’t be stored is said, and not sent later', async () => {
    const one = await start();
    const id = await make(one, 'Saved');
    net.down = true;
    expect(await share(one, id, ['name'])).toBe('could not reach the registry');
    const end = await inTheEnd(id, one);
    expect(end.grant ?? []).toEqual([]);
  });
});

describe('what storage or the holder let go of', () => {
  it('storage refused to take a sent copy out; what another tab added to it since stays', async () => {
    const one = await start();
    const id = await make(one, 'Waiting', true);
    const two = await tab('two');
    reg.misbehave.rejectIds.clear();
    stores.get('A')!.throwOnSet = true;
    await make(one, 'While full'); // VeilCore takes both; the queue can't be written
    stores.get('A')!.throwOnSet = false;
    net.down = true;
    await addClaim(two, id, 2);
    await make(one, 'Room again');
    expect(slots(await queued(two, id))).toEqual([2]);
    expect(slots(await inTheEnd(id, two, one))).toEqual([2]);
  });

  it('discarded in one tab: gone for good, as was said; the other tab says so, and no copy comes back without its key', async () => {
    net.down = true;
    const one = await start();
    const id = await make(one, 'Let go');
    const two = await tab('two');
    net.down = false;
    const put = globalThis.fetch as Fetch;
    vi.stubGlobal('fetch', (u: string, i?: RequestInit) =>
      i?.method === 'PUT' ? Promise.reject(new TypeError('offline')) : put(u, i),
    );
    await reload(one);
    expect(await one.run(() => one.m.records.discardUnsaved(id, 'discard'))).toBe('ok');
    vi.stubGlobal('fetch', put);
    await two.run(async () => {
      two.m.records.addClaim(id, claim(1));
      await settle(150);
    });
    expect(two.m.records.getRecord(id)).toBeUndefined();
    expect(two.m.records.removedAsDeletedCount()).toBe(1);
    await make(two, 'Another');
    expect(reg.records.get(id)).toBeUndefined();
    const again = await tab('again');
    expect(again.m.records.getRecord(id)).toBeUndefined();
  });
});

describe('joining two copies', () => {
  const r = (over: object = {}) => ({ id: 'VEIL-1', recordFingerprint: 'f', nonce: 'n', ...over });

  it('a copy without an addition never takes it off, whatever this page last held', () => {
    const full = r({
      claims: [claim(1)],
      dnaFingerprint: 'a',
      dnaPairedAt: 1,
      labSignature: { key: 'k' },
      labOnChain: { txId: 't' },
      sentTo: { d1: 'Lab' },
      copy: true,
    });
    for (const base of [undefined, r(), full]) {
      expect(joinCopies(base, r(), full)).toEqual(full);
      expect(joinCopies(base, full, r())).toEqual(full);
    }
  });

  it('onto VeilCore’s copy with no base (the page was opened since): the later report, or VeilCore’s, and it is said', () => {
    const r = (name: string, at: number) => ({
      id: 'VEIL-1',
      recordFingerprint: 'f',
      dnaFingerprint: name,
      dnaPairedAt: at,
    });
    expect(joinOnto(undefined, r('new', 2), r('old', 1))).toMatchObject({
      joined: { dnaFingerprint: 'new' },
      clash: false,
    });
    expect(joinOnto(undefined, r('old', 1), r('new', 2))).toMatchObject({
      joined: { dnaFingerprint: 'new' },
      clash: true,
    });
    // Known to have changed in both: VeilCore's.
    expect(joinOnto(r('was', 0), r('mine', 2), r('theirs', 1))).toMatchObject({
      joined: { dnaFingerprint: 'theirs' },
      clash: true,
    });
  });

  it('what stopped being shared stays so, whichever tab did it', () => {
    const was = r({ grant: ['name'], sharedAttestations: ['s'] });
    const stopped = r({ grant: [] });
    expect(joinCopies(was, was, stopped)).toEqual(stopped);
    expect(joinCopies(was, stopped, was)).toEqual(stopped);
  });

  it('two reports: the later one whole; the same claim under both names of its transaction: once', () => {
    const a = r({
      dnaFingerprint: 'a',
      dnaPairedAt: 1,
      dnaResultId: 'from-lab',
      claims: [{ slot: 1, txId: 'x'.repeat(66) }],
    });
    const b = r({ dnaFingerprint: 'b', dnaPairedAt: 2, claims: [{ slot: 1, txId: 'y'.repeat(64) }] });
    expect(joinCopies(undefined, a, b)).toMatchObject({ dnaFingerprint: 'b', dnaPairedAt: 2 });
    expect(joinCopies(undefined, a, b)).not.toHaveProperty('dnaResultId');
    expect(joinCopies(undefined, b, a)).toEqual(b);
  });

  it('two records that aren’t the same one are never mixed', () => {
    const other = r({ recordFingerprint: 'g', claims: [claim(1)] });
    expect(joinCopies(undefined, r(), other)).toEqual(r());
  });
});
