// What really happens after "Remove from this browser" (RecordKeysPanel.tsx), so the words on that
// screen can say exactly that (fix A on #413). The registry, the passkey and the account copy are
// stand-ins (fixtures/fake-registry.ts, fixtures/account-registry.ts); the keys, the sealing, the
// copy, the restores and the record's locked copy are the real code.
//
//   - This browser never takes the keys back by itself: not from the passkey copy (it drops them
//     at its next save, and "Bring them anyway" has nothing to bring), and not from the record's
//     locked copy (record-keys.ts wasForgotten). Only a file that holds them brings them back here.
//   - Another device (a new browser) gets them back from the record's locked copy, whether the
//     vault key comes from the passkey or from a backup file made after the removal.
//   - A record kept on this device only has no locked copy: once removed, it stays gone.
// All records and keys are test data.
// SPDX-License-Identifier: Apache-2.0

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRegistry, type FakeRegistry } from './fixtures/fake-registry';
import { browser, fileOf, installStorage, settle, type Browser } from './fixtures/browsers';
import { stubWebLocks } from './fixtures/web-locks';
import { accountRegistry, fakePasskey } from './fixtures/account-registry';
import { backUp, sealDoc, sealOnDevice } from './fixtures/device-only-doc';

let reg: FakeRegistry;

beforeEach(() => {
  vi.unstubAllGlobals();
  installStorage();
  reg = fakeRegistry();
  // The registry's /account-copy routes in front of the records registry, and a synced passkey.
  vi.stubGlobal('fetch', accountRegistry(reg.fetch).fetch);
  stubWebLocks();
  // After the locks, as device-only-backup.test.ts does: this navigator has the passkey.
  vi.stubGlobal('navigator', { credentials: fakePasskey().credentials, userAgent: 'test' });
  (globalThis as { document?: unknown }).document ??= {
    visibilityState: 'visible',
    createElement: () => ({ click() {} }),
  };
});

const copyOf = () => import('./account-copy');

/** A document with a locked copy at the registry, saved once a backup is checked. */
const sealOrdinary = async (b: Browser, title: string) => {
  const sealed = await sealDoc(b, title);
  return b.run(async () => {
    const r = b.m.records.createRecord(sealed);
    await settle(150);
    return r;
  });
};

/** A passkey user's browser: the passkey copy set up and counted; the record's locked copy saved. */
const passkeyUser = async (name: string, deviceOnly = false) => {
  const A = await browser(name);
  const record = deviceOnly ? await sealOnDevice(reg, A) : await sealOrdinary(A, 'Removed-keys test (test data)');
  const made = await A.run(async () => (await copyOf()).setUpAccount());
  expect(made.ok).toBe(true);
  expect(made.counted).toBe(true);
  await A.run(() => settle(400));
  const original = await A.run(() => A.m.keys.keysFor(record.id)!.recordSecret);
  return { A, id: record.id, original };
};

/** "Remove from this browser", then the passkey copy saves, as it does by itself. */
const removeAndSave = (b: Browser, id: string) =>
  b.run(async () => {
    b.m.keys.forgetKeys(id);
    const ac = await copyOf();
    const out = await ac.syncNow({ force: true });
    expect(out?.ok).toBe(true);
  });

/** The passkey restore at /restore: find the copy, restore from it (or "Bring them anyway"), load the records. */
const passkeyRestore = (b: Browser, anyway = false) =>
  b.run(async () => {
    const ac = await copyOf();
    const found = await ac.findAccountCopy();
    await b.m.backup.restoreAny(found.file, undefined, anyway ? found.restoreAll : found.restore);
    await ac.adoptFound();
    await b.m.records.hydrate();
    await settle(300);
    return found;
  });

const secretIn = (b: Browser, id: string) => b.run(() => b.m.keys.keysFor(id)?.recordSecret);

describe('after "Remove from this browser", for a passkey user', () => {
  it('this browser does not take them back from the passkey restore, with or without "Bring them anyway"', async () => {
    const { A, id } = await passkeyUser('pk-same');
    await removeAndSave(A, id);
    const found = await passkeyRestore(A);
    // The copy saved after the removal doesn't hold them, so nothing is left out to bring anyway.
    const inCopy = (JSON.parse(await found.file.text()) as { records: { recordId: string }[] }).records;
    expect(inCopy.map((r) => r.recordId)).not.toContain(id);
    expect(found.deleted).toEqual([]);
    expect(await secretIn(A, id)).toBeUndefined();
    await passkeyRestore(A, true);
    expect(await secretIn(A, id)).toBeUndefined();
  });

  it('another device gets them back with the passkey, from the record’s locked copy', async () => {
    const { A, id, original } = await passkeyUser('pk-other');
    await removeAndSave(A, id);
    const N = await browser('pk-new-device');
    await passkeyRestore(N);
    expect(await secretIn(N, id)).toBe(original);
    // This browser still doesn't.
    await A.run(async () => {
      await A.m.records.hydrate();
      await settle(200);
    });
    expect(await secretIn(A, id)).toBeUndefined();
  });

  it('a second device that still holds them puts them back in the copy, and "Bring them anyway" brings them', async () => {
    const { A, id, original } = await passkeyUser('pk-a');
    // Device B joins with the passkey and holds the keys.
    const B = await browser('pk-b');
    await passkeyRestore(B);
    expect(await secretIn(B, id)).toBe(original);
    // A removes them; B saves after, still holding them.
    await removeAndSave(A, id);
    await B.run(async () => {
      const ac = await copyOf();
      await ac.checkAccount();
      await ac.syncNow({ force: true });
    });
    // A third browser: left out unless asked, then brought with "Bring them anyway".
    const N = await browser('pk-n');
    const found = await N.run(async () => (await copyOf()).findAccountCopy());
    expect(found.deleted).toEqual([id]);
    await N.run(() => N.m.backup.restoreAny(found.file, undefined, found.restoreAll));
    expect(await secretIn(N, id)).toBe(original);
  });

  it('a record kept on this device only stays gone: nothing brings it back, here or on a new device', async () => {
    const { A, id } = await passkeyUser('pk-device-only', true);
    await removeAndSave(A, id);
    await passkeyRestore(A, true);
    expect(await secretIn(A, id)).toBeUndefined();
    const N = await browser('pk-device-only-new');
    await passkeyRestore(N, true);
    expect(await secretIn(N, id)).toBeUndefined();
  });
});

describe('after "Remove from this browser", for someone whose backup is a file', () => {
  const fileUser = async (name: string) => {
    const A = await browser(name);
    const record = await sealOrdinary(A, 'Removed-keys file test (test data)');
    expect((await backUp(A)).out.ok).toBe(true);
    await A.run(() => settle(400));
    const original = await A.run(() => A.m.keys.keysFor(record.id)!.recordSecret);
    return { A, id: record.id, original };
  };

  it('a backup file that holds them brings them back in this browser; one saved after the removal does not', async () => {
    const { A, id, original } = await fileUser('file-same');
    const before = await backUp(A);
    await A.run(() => A.m.keys.forgetKeys(id));
    const after = await backUp(A);
    // The file saved after: it holds the vault key but not these keys, and the locked copy isn't
    // taken back here.
    await A.run(async () => {
      await A.m.backup.restoreAny(fileOf(after.text));
      await A.m.records.hydrate();
      await settle(200);
    });
    expect(await secretIn(A, id)).toBeUndefined();
    // The file saved before holds them: they come back.
    await A.run(() => A.m.backup.restoreAny(fileOf(before.text)));
    expect(await secretIn(A, id)).toBe(original);
  });

  it('a new device gets them back from the record’s locked copy, even with a backup file saved after the removal', async () => {
    const { A, id, original } = await fileUser('file-other');
    await A.run(() => A.m.keys.forgetKeys(id));
    const after = await backUp(A);
    expect(after.text).not.toContain(original);
    const N = await browser('file-new-device');
    await N.run(async () => {
      await N.m.backup.restoreAny(fileOf(after.text));
      await N.m.records.hydrate();
      await settle(300);
    });
    expect(await secretIn(N, id)).toBe(original);
  });
});

// ---- after removal, the secret is in no stored value -------------------------------------------
//
// Not only the key store: every value this browser stores. In these tests that is all of
// localStorage (the browser's storage map); there is no IndexedDB here (`indexedDB` is undefined,
// so nothing is written to one: account-key-store.ts keeps its keys in memory, the offline mirror
// is off). e2e/passkey-way-back.spec.ts searches localStorage, sessionStorage and every IndexedDB
// store in a real browser.

/** Every stored key whose value holds `secret` (case-insensitive: hex may be stored either way). */
const storedWith = (b: Browser, secret: string): string[] =>
  [...b.storage.entries()].filter(([, v]) => v.toLowerCase().includes(secret.toLowerCase())).map(([k]) => k);

describe('after "Remove from this browser", the record’s secret is in no stored value', () => {
  it.each([
    ['an ordinary record', false],
    ['a record kept on this device only', true],
  ])('%s', async (_what, deviceOnly) => {
    expect(typeof indexedDB).toBe('undefined');
    const { A, id, original } = await passkeyUser(deviceOnly ? 'scan-device-only' : 'scan-ordinary', deviceOnly);
    expect(storedWith(A, original).length).toBeGreaterThan(0);
    await removeAndSave(A, id);
    // A reload and a load of the records too: nothing puts it back.
    await A.run(async () => {
      await A.m.records.hydrate();
      await settle(300);
    });
    expect(storedWith(A, original)).toEqual([]);
    // The record itself is still here, without them.
    expect(await A.run(() => A.m.records.getRecord(id)?.id)).toBe(id);
  });

  it('a record not saved at the registry yet (no backup checked, so it waits in this browser)', async () => {
    const A = await browser('scan-waiting');
    const record = await sealOrdinary(A, 'Waiting record (test data)');
    await A.run(() => settle(300));
    const original = await A.run(() => A.m.keys.keysFor(record.id)!.recordSecret);
    // It waits here, with its secrets in it.
    expect(storedWith(A, original)).toContain('veilcore.outbox.v1');
    await A.run(() => A.m.keys.forgetKeys(record.id));
    await A.run(() => settle(300));
    expect(storedWith(A, original)).toEqual([]);
    // Still waiting to be saved, without them.
    expect(await A.run(() => A.m.outbox.inOutbox(record.id))).toBe(true);
    expect(await A.run(() => A.m.records.getRecord(record.id)?.secrets)).toBeUndefined();
  });
});
