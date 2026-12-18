// Every action that says it removes, deletes, discards or clears something: after it, and again
// after a reload, no stored value holds what it said was gone. Not only the store the action
// works on: every value this browser keeps (localStorage and sessionStorage here; there is no
// IndexedDB in these tests, e2e/clear-really-clears.spec.ts searches it in a real browser).
//
// Found this way (Dec 2026): "Remove from this browser" left a record's secret in the store of
// records waiting on a correction's answer (veilcore.unsure.v1) until VeilCore could next be read.
// Same kind of bug as the one #413 fixed for the outbox and the device-only store.
// All records and keys are test data.
// SPDX-License-Identifier: Apache-2.0

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRegistry, type FakeRegistry } from './fixtures/fake-registry';
import { browser, fileOf, installStorage, settle, type Browser } from './fixtures/browsers';
import { stubWebLocks } from './fixtures/web-locks';
import { accountRegistry, fakePasskey } from './fixtures/account-registry';
import { MARKERS, backUp, sealDoc, sealOnDevice } from './fixtures/device-only-doc';

let reg: FakeRegistry;
const session = new Map<string, string>();

beforeEach(() => {
  vi.unstubAllGlobals();
  installStorage();
  session.clear();
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => session.get(k) ?? null,
    setItem: (k: string, v: string) => void session.set(k, v),
    removeItem: (k: string) => void session.delete(k),
    key: (i: number) => [...session.keys()][i] ?? null,
    get length() {
      return session.size;
    },
  });
  reg = fakeRegistry();
  vi.stubGlobal('fetch', accountRegistry(reg.fetch).fetch);
  stubWebLocks();
  vi.stubGlobal('navigator', { credentials: fakePasskey().credentials, userAgent: 'test' });
  (globalThis as { document?: unknown }).document ??= {
    visibilityState: 'visible',
    createElement: () => ({ click() {} }),
  };
});

/** Every stored value (local and session) that holds any of `needles`, as "key: needle". */
const leftIn = (b: Browser, needles: readonly string[]): string[] =>
  [
    ...[...b.storage.entries()].map(([k, v]) => [`local ${k}`, v] as const),
    ...[...session].map(([k, v]) => [`session ${k}`, v] as const),
  ].flatMap(([k, v]) => needles.filter((n) => v.toLowerCase().includes(n.toLowerCase())).map((n) => `${k}: ${n}`));

/** The same storage, opened again (a reload): fresh modules, the records read from VeilCore. */
const reload = async (b: Browser, name: string): Promise<Browser> => {
  const again = await browser(name, {}, b.name);
  await again.run(async () => {
    await again.m.records.hydrate();
    await settle(300);
  });
  return again;
};

/** A document whose locked copy VeilCore holds (a checked backup, so nothing waits here). */
const savedRecord = async (b: Browser) => {
  const sealed = await sealDoc(b);
  const r = await b.run(async () => {
    const r = b.m.records.createRecord(sealed);
    await settle(150);
    return r;
  });
  expect((await backUp(b)).out.ok).toBe(true);
  await b.run(() => settle(400));
  return r;
};

/** What must be gone once a record is: its two secrets, and everything typed into it. */
const secretsOf = async (b: Browser, id: string): Promise<string[]> => {
  const k = await b.run(() => b.m.keys.keysFor(id));
  expect(k).toBeDefined();
  return [k!.recordSecret, k!.recoverySecret];
};

describe('deleting a record leaves nothing of it readable in this browser', () => {
  it('"Delete this record", for a record VeilCore holds', async () => {
    const A = await browser('del-saved');
    const r = await savedRecord(A);
    const gone = [...(await secretsOf(A, r.id)), ...MARKERS];
    expect(leftIn(A, gone).length).toBeGreaterThan(0);
    expect(await A.run(() => A.m.records.deleteRecord(r.id))).toEqual({ ok: true });
    await A.run(() => settle(300));
    expect(leftIn(A, gone)).toEqual([]);
    expect(leftIn(await reload(A, 'del-saved-2'), gone)).toEqual([]);
  });

  it('"Delete this record", for a record still waiting in this browser to be saved', async () => {
    const A = await browser('del-waiting');
    const sealed = await sealDoc(A);
    const r = await A.run(async () => {
      const r = A.m.records.createRecord(sealed);
      await settle(300);
      return r;
    });
    const gone = [...(await secretsOf(A, r.id)), ...MARKERS];
    expect(leftIn(A, gone)).toContain(`local veilcore.outbox.v1: ${MARKERS[1]}`);
    expect(await A.run(() => A.m.records.deleteRecord(r.id))).toEqual({ ok: true });
    await A.run(() => settle(300));
    expect(leftIn(A, gone)).toEqual([]);
    expect(leftIn(await reload(A, 'del-waiting-2'), gone)).toEqual([]);
  });

  it('"Delete from this device", for a record kept on this device only', async () => {
    const A = await browser('del-device-only');
    const r = await sealOnDevice(reg, A);
    const gone = [...(await secretsOf(A, r.id)), ...MARKERS];
    expect(leftIn(A, gone)).toContain(`local veilcore.device-only.v1: ${MARKERS[0]}`);
    expect(await A.run(() => A.m.records.deleteDeviceOnly(r.id))).toBe(true);
    await A.run(() => settle(300));
    expect(leftIn(A, gone)).toEqual([]);
    expect(leftIn(await reload(A, 'del-device-only-2'), gone)).toEqual([]);
  });

  it('"Delete it", for a new record whose proof code never left this browser', async () => {
    const A = await browser('discard-new');
    // Nothing reaches VeilCore: not the record, not its proof code. Reads still answer.
    reg.misbehave.fault = (method, path) => (method === 'PUT' && path.startsWith('/api/records') ? 'fail' : undefined);
    const sealed = await sealDoc(A);
    const r = await A.run(async () => {
      const r = A.m.records.createRecord(sealed);
      await settle(300);
      await A.m.records.hydrate();
      return r;
    });
    const gone = [...(await secretsOf(A, r.id)), ...MARKERS];
    expect(await A.run(() => A.m.records.letGoNow(r.id))).toBe('discard');
    expect(await A.run(() => A.m.records.discardUnsaved(r.id, 'discard'))).toBe('ok');
    await A.run(() => settle(300));
    expect(leftIn(A, gone)).toEqual([]);
    expect(leftIn(await reload(A, 'discard-new-2'), gone)).toEqual([]);
  });
});

describe('"Remove from this browser" leaves the record’s secrets in no stored value', () => {
  it('for a record waiting on a correction’s answer, while VeilCore can’t be reached, and after a change to it', async () => {
    const A = await browser('unsure');
    const r = await savedRecord(A);
    const [recordSecret] = await secretsOf(A, r.id);
    // The correction's save lands and its answer is lost; then nothing more can be saved.
    let once = true;
    reg.misbehave.fault = (method, path) =>
      method === 'PUT' && path === '/api/records' ? (once ? ((once = false), 'lose') : 'fail') : undefined;
    await A.run(async () => {
      await expect(A.m.records.issueCorrection(r.id, { notes: 'typo fixed' }, 'typo')).rejects.toThrow();
    });
    expect(leftIn(A, [recordSecret])).toContain(`local veilcore.unsure.v1: ${recordSecret}`);

    await A.run(() => A.m.keys.forgetKeys(r.id));
    await A.run(() => settle(300));
    expect(leftIn(A, [recordSecret])).toEqual([]);
    // A change made afterwards is kept here too (the record is still unsure): still without them.
    await A.run(async () => {
      A.m.records.pairDna(r.id, 'cd'.repeat(32), 'report.txt');
      await settle(300);
    });
    expect(leftIn(A, [recordSecret])).toEqual([]);
    // A reload while VeilCore still can't take saves.
    expect(leftIn(await reload(A, 'unsure-2'), [recordSecret])).toEqual([]);
  });
});

describe('"Remove from this browser", then a change that can’t be sent yet', () => {
  it('for a record VeilCore holds: the change waits here without the secrets', async () => {
    const A = await browser('forget-then-change');
    const r = await savedRecord(A);
    const [recordSecret] = await secretsOf(A, r.id);
    await A.run(() => A.m.keys.forgetKeys(r.id));
    reg.misbehave.fault = (method, path) => (method === 'PUT' && path === '/api/records' ? 'fail' : undefined);
    await A.run(async () => {
      A.m.records.pairDna(r.id, 'cd'.repeat(32), 'report.txt');
      await settle(300);
    });
    expect(await A.run(() => A.m.outbox.inOutbox(r.id))).toBe(true);
    expect(leftIn(A, [recordSecret])).toEqual([]);
    expect(leftIn(await reload(A, 'forget-then-change-2'), [recordSecret])).toEqual([]);
    // Once VeilCore takes the change, its locked copy still holds them: a new device gets them back.
    reg.misbehave.fault = null;
    const B = await reload(A, 'forget-then-change-3');
    await B.run(() => settle(300));
    expect(await B.run(() => B.m.outbox.inOutbox(r.id))).toBe(false);
    expect(await B.run(() => B.m.records.getRecord(r.id)?.dnaFingerprint)).toBe('cd'.repeat(32));
    const file = (await backUp(B)).text;
    const N = await browser('forget-then-change-new-device');
    await N.run(async () => {
      await N.m.backup.restoreAny(fileOf(file));
      await N.m.records.hydrate();
      await settle(300);
    });
    expect(await N.run(() => N.m.keys.keysFor(r.id)?.recordSecret)).toBe(recordSecret);
  });
});

describe('the other things that say they go', () => {
  it('"Stop saving with VeilCore": the copy’s keys go from this browser; the records stay', async () => {
    const A = await browser('stop-saving');
    const r = await savedRecord(A);
    await A.run(async () => {
      const ac = await import('./account-copy');
      expect((await ac.setUpAccount()).ok).toBe(true);
      await settle(300);
    });
    expect(await A.run(async () => (await import('./account-key-store')).heldAccountKeys())).toBeDefined();
    await A.run(async () => {
      await (await import('./account-copy')).deleteAccountCopy();
      await settle(300);
    });
    expect(await A.run(async () => (await import('./account-key-store')).heldAccountKeys())).toBeUndefined();
    // Nothing of the copy is kept but the passkey's id, so setting up again reuses it (no secret).
    const accountEntries = [...A.storage.keys()].filter((k) => k.startsWith('veilcore.account'));
    expect(accountEntries.filter((k) => k !== 'veilcore.account.last-passkey.v1')).toEqual(
      accountEntries.filter((k) => k === 'veilcore.account.device.v1'),
    );
    // "This device keeps them."
    expect(await A.run(() => A.m.records.getRecord(r.id)?.id)).toBe(r.id);
  });

  it('"Stop changing the locks": the new keys go', async () => {
    const A = await browser('stop-locks');
    await savedRecord(A);
    const p = await A.run(async () => (await import('./hand-over')).beginHandOver());
    expect(leftIn(A, [p.to, p.vault]).length).toBeGreaterThan(0);
    expect(await A.run(async () => (await import('./hand-over')).stopHandOver(p))).toBe(true);
    expect(leftIn(A, [p.to, p.vault])).toEqual([]);
    expect(leftIn(await reload(A, 'stop-locks-2'), [p.to, p.vault])).toEqual([]);
  });

  it('"Remove VeilCore from this device": every key, record and draft goes', async () => {
    const A = await browser('remove');
    const r = await savedRecord(A);
    const waiting = await A.run(async () => {
      reg.misbehave.fault = (method, path) => (method === 'PUT' && path === '/api/records' ? 'fail' : undefined);
      const w = A.m.records.createRecord(await sealDoc(A, 'Waiting title (test data)'));
      await settle(300);
      return w;
    });
    const holder = await A.run(() => A.m.holder.holderKeyIfAny()!);
    const vault = await A.run(() => A.m.vault.vaultKeyIfAny()!);
    const gone = [
      holder,
      vault,
      ...(await secretsOf(A, r.id)),
      ...(await secretsOf(A, waiting.id)),
      ...MARKERS,
      'Waiting title (test data)',
    ];
    expect(leftIn(A, gone).length).toBeGreaterThan(0);
    session.set('veilcore:backup-return', `/record/${r.id}`);
    const { wipeDevice } = await import('./device-wipe');
    const out = await A.run(() => wipeDevice('remove', { local: localStorage, session: sessionStorage }));
    expect(out).toEqual({ complete: true, left: [] });
    expect([...A.storage.keys()]).toEqual([]);
    expect(session.size).toBe(0);
    // Opened again: it reads nothing of the old set, and stores none of it.
    const again = await browser('remove-2', {}, 'remove');
    await again.run(() => settle(200));
    expect(leftIn(again, gone)).toEqual([]);
  });
});
