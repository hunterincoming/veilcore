// A record's key is never deleted while its record is kept. Dating a DNA report used to do it
// (24 Dec 2026): when VeilCore refused the save, the new record's key was forgotten, but the record
// itself stays in this browser and goes again with the next save. VeilCore then held a record
// naming a key nobody has, for good.
// SPDX-License-Identifier: Apache-2.0

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appDe } from '../i18n/app/de';
import { appEn } from '../i18n/app/en';
import { appEs } from '../i18n/app/es';
import { appFr } from '../i18n/app/fr';
import { appJa } from '../i18n/app/ja';
import { fakeRegistry, type FakeRegistry } from './fixtures/fake-registry';
import { browser, installStorage, settle, type Browser } from './fixtures/browsers';
import { stubWebLocks } from './fixtures/web-locks';

let reg: FakeRegistry;
let holder = '';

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
const SHA = '3f'.repeat(32);
const answer = (status: number) =>
  new Response(JSON.stringify({ error: `answered ${String(status)}` }), {
    status,
    headers: { 'content-type': 'application/json' },
  });
/** The next save is stored, and the answer is a gateway's error all the same. */
const storedButError = () => {
  reg.misbehave.fault = (m, p, body) => {
    if (!isSave(m, p)) return undefined;
    reg.misbehave.fault = null;
    void reg.fetch('https://registry.test/api/records', {
      method: 'PUT',
      headers: { 'x-holder-key': holder },
      body,
    });
    return answer(502);
  };
};
const isSave = (method: string, path: string) => method === 'PUT' && path === '/api/records';

/** A browser with its backup checked and one plant saved, and the page's own way to date a report. */
const withPlant = async (name = 'A') => {
  const b = await browser(name);
  const { dateLabReportWith, localMarks } = await import('../components/stage/lab-report-date');
  const plant = await b.run(async () => {
    holder = b.m.holder.holderKey();
    b.m.vault.mintVault();
    b.m.vault.markVaultBackedUp();
    const sealed = await b.m.seal.sealRecord(PLANT);
    return (await b.m.records.createRecordSaved(sealed)).record;
  });
  const deps = {
    all: b.m.records.allRecords,
    refresh: b.m.records.hydrate,
    lock: <T>(_n: string, fn: () => Promise<T>) => fn(),
    seal: b.m.seal.sealRecord,
    // DateLabReport.tsx createAndSave
    create: async (sealed: Parameters<Browser['m']['records']['createRecordSaved']>[0]) => {
      const { record, result } = await b.m.records.createRecordSaved(sealed);
      const refused = result.refused.find((r) => r.id === record.id || r.id === '*');
      if (refused) throw new Error(refused.reason);
      return record;
    },
    forget: b.m.keys.forgetUnusedKeys, // as DateLabReport.tsx does
    hasKeys: (id: string) => !!b.m.keys.keysFor(id),
    marks: localMarks,
    now: Date.now,
    today: () => '2026-12-24',
  };
  const date = () => b.run(() => dateLabReportWith(deps, plant, { sha: SHA }));
  return { b, plant, date };
};

/** The record dating the report, as this browser has it. */
const datingOf = (b: Browser, plantId: string) =>
  b.run(() => b.m.records.allRecords().find((r) => r.parents?.some((p) => p.recordId === plantId)));

describe('dating a DNA report when the save fails: the record kept here keeps its key', () => {
  const failures: Record<string, () => void> = {
    'refused whole (400)': () => {
      reg.misbehave.fault = (m, p) => (isSave(m, p) ? answer(400) : undefined);
    },
    'too many requests (429)': () => {
      reg.misbehave.fault = (m, p) => (isSave(m, p) ? answer(429) : undefined);
    },
    'every write refused, the proof code too (400)': () => {
      reg.misbehave.fault = (m) => (m === 'PUT' ? answer(400) : undefined);
    },
    'an error answer from a gateway (502)': () => {
      reg.misbehave.fault = (m, p) => (isSave(m, p) ? answer(502) : undefined);
    },
    'stored, but answered with an error (502)': () => storedButError(),
    'the answer lost': () => {
      reg.misbehave.fault = (m, p) => (isSave(m, p) ? 'lose' : undefined);
    },
    'the connection gone for everything': () => {
      reg.misbehave.fault = () => 'fail';
    },
    'only this row refused': () => {
      reg.misbehave.fault = (m, p, body) => {
        if (isSave(m, p))
          for (const r of JSON.parse(body) as { id: string }[])
            if (!reg.records.has(r.id)) reg.misbehave.rejectIds.add(r.id);
        return undefined;
      };
    },
  };

  for (const [what, fail] of Object.entries(failures))
    it(what, async () => {
      const { b, plant, date } = await withPlant();
      fail();
      await date().catch(() => undefined);
      const kept = await datingOf(b, plant.id);
      expect(kept).toBeDefined();
      const key = await b.run(() => b.m.keys.keysFor(kept!.id));
      expect(key).toBeDefined();
      expect(b.m.keys.keysFitRecord(key!, kept!)).toBe(true);

      // Sent again by itself, with its key inside its locked copy: a restore brings it back.
      reg.misbehave.fault = null;
      reg.misbehave.rejectIds.clear();
      await b.run(async () => {
        await b.m.records.hydrate();
        await settle(150);
        await b.m.records.hydrate();
        await settle(50);
      });
      expect(reg.records.get(kept!.id)?.sealed).toBeTruthy();
      const there = await datingOf(b, plant.id);
      expect(there!.id).toBe(kept!.id);
      expect(there!.secrets?.recordSecret).toBe(key!.recordSecret);
      // Asked again: the same record, never a second one.
      expect((await date()).id).toBe(kept!.id);
    });

  it('the page closed after the refusal, and another tab open: both still hold the key', async () => {
    const { b, plant, date } = await withPlant();
    const tab = await browser('second tab', {}, 'A');
    await tab.run(() => tab.m.records.hydrate());
    failures['refused whole (400)']();
    await expect(date()).rejects.toThrow('answered 400');
    const kept = (await datingOf(b, plant.id))!;
    reg.misbehave.fault = null;
    // The other tab sends it; then the first page is opened again.
    await tab.run(async () => {
      await tab.m.records.hydrate();
      await settle(150);
    });
    expect(reg.records.get(kept.id)?.sealed).toBeTruthy();
    const again = await browser('opened again', {}, 'A');
    await again.run(() => again.m.records.hydrate());
    const key = await again.run(() => again.m.keys.keysFor(kept.id));
    expect(again.m.keys.keysFitRecord(key!, kept)).toBe(true);
    expect((await datingOf(again, plant.id))?.secrets?.recordSecret).toBe(key!.recordSecret);
  });

  it('what is said then is true: kept, and in no batch while its proof code was refused too', async () => {
    const { b, plant, date } = await withPlant();
    failures['every write refused, the proof code too (400)']();
    await expect(date()).rejects.toThrow('answered 400');
    const kept = (await datingOf(b, plant.id))!;
    const refused = b.m.saveStatus.saveProblemNow()!.refused;
    expect(await b.run(() => b.m.records.refusedStillKept(refused))).toBe(true);
    expect(await b.run(() => b.m.records.notSentToDate(kept.id))).toBe(true);
    // The locked copy alone refused: the proof code goes by itself, and waits for a batch.
    failures['refused whole (400)']();
    await b.run(async () => {
      await b.m.records.hydrate();
      await settle(100);
    });
    expect(await b.run(() => b.m.records.notSentToDate(kept.id))).toBe(false);
    // Saved at last: nothing kept, nothing refused.
    reg.misbehave.fault = null;
    await b.run(async () => {
      await b.m.records.hydrate();
      await settle(100);
    });
    expect(b.m.saveStatus.saveProblemNow()).toBeNull();
    for (const app of [appEn, appDe, appEs, appFr, appJa])
      expect(app['app.home.saveProblem.kept']).not.toBe(app['app.home.saveProblem.text']);
    expect(appEn['app.home.saveProblem.kept']).not.toMatch(/put back/);
  });
});

describe('undoing keys (record-keys.ts forgetUnusedKeys)', () => {
  it('a key made for nothing goes; one whose record is kept anywhere stays', async () => {
    const { b } = await withPlant();
    await b.run(async () => {
      const { keys, records, seal } = b.m;
      keys.ensureKeys('VEIL-NOTHING');
      keys.forgetUnusedKeys('VEIL-NOTHING');
      expect(keys.keysFor('VEIL-NOTHING')).toBeUndefined();

      // Kept on this device only, as a proof request is (RequestProof.tsx): a step after it fails.
      const doc = await seal.sealDocumentRecord({
        deviceOnly: true,
        title: 'Request',
        type: 'other',
        issuer: '',
        reference: '',
        issued: '',
        files: [{ name: 'request.txt', sha256: SHA, size: 1 }],
        about: [],
        holder: 'Test Breeder',
        notes: '',
      });
      records.createRecord({ ...doc, deviceOnly: true });
      keys.forgetUnusedKeys(doc.id);
      expect(keys.keysFor(doc.id)).toBeDefined();

      // The holder's own "Remove from this browser" still removes it.
      keys.forgetKeys(doc.id);
      expect(keys.keysFor(doc.id)).toBeUndefined();
      await settle(100);
    });
  });

  it('a correction VeilCore stored, though the answer was an error: its key stays', async () => {
    const { b, plant } = await withPlant();
    storedButError();
    const fixed = await b.run(() => b.m.records.issueCorrection(plant.id, { refId: 'T4' }, 'ID added'));
    expect(fixed?.refId).toBe('T4');
    const key = await b.run(() => b.m.keys.keysFor(fixed!.id));
    expect(key).toBeDefined();
    expect(b.m.keys.keysFitRecord(key!, fixed!)).toBe(true);
  });

  it('a correction refused outright: nothing is kept, and its key goes', async () => {
    const { b, plant } = await withPlant();
    reg.misbehave.fault = (m, p) => (isSave(m, p) ? answer(400) : undefined);
    const before = await b.run(() => b.m.keys.allKeys().length);
    await expect(b.run(() => b.m.records.issueCorrection(plant.id, { refId: 'T4' }, 'ID added'))).rejects.toThrow(
      'answered 400',
    );
    expect(await b.run(() => b.m.keys.allKeys().length)).toBe(before);
  });

  it('only a deletion or the holder’s own choice removes keys outright', () => {
    // The bare name, not a call: the first bug handed it over (`forget: forgetKeys`). Comments may name it.
    const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
    const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
    const users = (fs.readdirSync(src, { recursive: true }) as string[])
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
      .filter((f) => /\bforgetKeys\b/.test(code(fs.readFileSync(path.join(src, f), 'utf8'))))
      .map((f) => f.replace(/\\/g, '/'))
      .sort();
    expect(users).toEqual(['components/chain/RecordKeysPanel.tsx', 'veilcore/record-keys.ts', 'veilcore/records.ts']);
  });
});

describe('a new record VeilCore refuses by row, again and again, is still here', () => {
  /** Refuse these rows until told otherwise; the proof code alone still goes. */
  const refuseNew = () => {
    reg.misbehave.fault = (m, p, body) => {
      if (isSave(m, p))
        for (const r of JSON.parse(body) as { id: string }[])
          if (!reg.records.get(r.id)?.sealed) reg.misbehave.rejectIds.add(r.id);
      return undefined;
    };
  };
  const again = (b: Browser) =>
    b.run(async () => {
      await b.m.records.hydrate();
      await settle(120);
    });

  it('a plain new plant, refused four times and reopened: same record, nonce and key, then saved', async () => {
    const { b } = await withPlant();
    refuseNew();
    const sealed = await b.run(() => b.m.seal.sealRecord({ ...PLANT, strainName: 'Second' }));
    await b.run(async () => {
      b.m.records.createRecord(sealed);
      await settle(120);
    });
    // The proof code went by itself: VeilCore holds that and nothing else.
    for (let i = 0; i < 3; i++) await again(b);
    expect(await b.run(() => b.m.api.rowStateOf('veilcore.records.v1', sealed.id))).toBe('dating');
    expect(b.m.records.getRecord(sealed.id)?.nonce).toBe(sealed.nonce);
    expect(await b.run(() => b.m.outbox.inOutbox(sealed.id))).toBe(true);
    expect(await b.run(() => b.m.records.unsavedReason(sealed.id))).toBe('retry');

    const c = await browser('reopened', {}, 'A');
    await again(c);
    await again(c);
    expect(c.m.records.getRecord(sealed.id)?.nonce).toBe(sealed.nonce);
    const key = await c.run(() => c.m.keys.keysFor(sealed.id));
    expect(c.m.keys.keysFitRecord(key!, sealed)).toBe(true);
    reg.misbehave.fault = null;
    reg.misbehave.rejectIds.clear();
    await again(c);
    await again(c);
    expect(reg.records.get(sealed.id)?.sealed).toBeTruthy();
    expect(c.m.records.getRecord(sealed.id)?.nonce).toBe(sealed.nonce);
    expect(await c.run(() => c.m.records.unsavedReason(sealed.id))).toBeUndefined();
  });

  it('a DNA report saved to it while it is refused stays with it, and goes when it is taken', async () => {
    const { b } = await withPlant();
    refuseNew();
    const sealed = await b.run(() => b.m.seal.sealRecord({ ...PLANT, strainName: 'Second' }));
    await b.run(async () => {
      b.m.records.createRecord(sealed);
      await settle(150);
      b.m.records.pairDna(sealed.id, 'ab'.repeat(32), 'report.txt');
      await settle(150);
    });
    await again(b);
    expect(b.m.records.getRecord(sealed.id)?.dnaFingerprint).toBe('ab'.repeat(32));
    // A report that would make it too large to go is refused, and the one saved stays.
    await b.run(() =>
      expect(() => b.m.records.pairDna(sealed.id, 'cd'.repeat(32), 'x'.repeat(270_000))).toThrow(/too full/),
    );
    await again(b);
    expect(b.m.records.getRecord(sealed.id)?.dnaFingerprint).toBe('ab'.repeat(32));
    reg.misbehave.fault = null;
    reg.misbehave.rejectIds.clear();
    await again(b);
    await again(b);
    expect(await b.run(() => b.m.records.unsavedReason(sealed.id))).toBeUndefined();
    expect(b.m.records.getRecord(sealed.id)?.dnaFingerprint).toBe('ab'.repeat(32));
  });

  it('the record dating a report, refused twice', async () => {
    const { b, plant, date } = await withPlant();
    refuseNew();
    await expect(date()).rejects.toThrow('refused for this test');
    const kept = (await datingOf(b, plant.id))!;
    await again(b);
    await again(b);
    expect((await datingOf(b, plant.id))?.nonce).toBe(kept.nonce);
    expect(await b.run(() => b.m.keys.keysFor(kept.id))).toBeDefined();
  });

  it('a change to a record VeilCore has, refused: its copy there is shown, nothing is kept to send', async () => {
    const { b, plant } = await withPlant();
    reg.misbehave.rejectIds.add(plant.id);
    await b.run(async () => {
      b.m.records.pairDna(plant.id, 'ab'.repeat(32), 'r.txt');
      await settle(120);
    });
    expect(await b.run(() => b.m.outbox.inOutbox(plant.id))).toBe(false);
    expect(b.m.records.getRecord(plant.id)).toBeDefined();
  });

  it('a browser with another vault key: kept, and said as the missing key, not as sent again', async () => {
    const { b, plant } = await withPlant();
    const other = await browser('other key');
    const sealed = await other.run(async () => {
      other.m.holder.setHolderKey(holder);
      other.m.vault.mintVault();
      other.m.vault.markVaultBackedUp();
      await other.m.records.hydrate();
      const s = await other.m.seal.sealRecord({ ...PLANT, strainName: 'Made elsewhere' });
      other.m.records.createRecord(s);
      await settle(120);
      return s;
    });
    await again(other);
    await again(other);
    expect(other.m.records.getRecord(sealed.id)?.nonce).toBe(sealed.nonce);
    expect(await other.run(() => other.m.records.unsavedReason(sealed.id))).toBe('key');
    expect(other.m.saveStatus.saveProblemNow()?.refused.map((r) => r.id)).toContain(sealed.id);
    expect(b.m.records.getRecord(plant.id)).toBeDefined();
  });

  it('too large once its keys are in it: refused before it is made; one already kept stays, and is said so', async () => {
    const { b } = await withPlant();
    const big = await b.run(() => b.m.seal.sealRecord({ ...PLANT, strainName: 'Long', notes: 'x'.repeat(261_789) }));
    const { nameSalt: _s, ...bare } = big;
    void _s;
    expect(b.m.records.tooLargeToSave(bare)).toBe(true);
    await b.run(() => expect(() => b.m.records.createRecord(big)).toThrow(/too large to save/));
    await b.run(() => expect(b.m.records.createRecordSaved(big)).rejects.toThrow(/too large to save/));
    expect(b.m.records.getRecord(big.id)).toBeUndefined();
    // One an earlier version of the site let through.
    await b.run(() => b.m.outbox.putInOutbox([{ ...big, licenseIds: [] }]));
    for (let i = 0; i < 3; i++) await again(b);
    expect(b.m.records.getRecord(big.id)?.nonce).toBe(big.nonce);
    expect(await b.run(() => b.m.records.unsavedReason(big.id))).toBe('tooLarge');
  });

  it('the notice promises only what holds for every one of them', () => {
    expect(appEn['app.home.saveProblem.kept']).toMatch(/New ones stay in this browser: \{list\}$/);
  });
});
