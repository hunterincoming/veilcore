// Keeping this browser's data (records.ts keepDataIfFirst): Chrome usually says no on a first
// visit, so a later record, on a later page load, asks again where the browser decides without
// asking the person; never in Firefox, which asks the person; never when the data is kept already.
// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRegistry } from './fixtures/fake-registry';
import { browser, installStorage, type Browser } from './fixtures/browsers';
import { stubWebLocks } from './fixtures/web-locks';

const persist = vi.fn(() => Promise.resolve(false));
const persisted = vi.fn(() => Promise.resolve(false));
const CHROME = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
let ua = CHROME;

beforeEach(() => {
  vi.unstubAllGlobals();
  installStorage();
  vi.stubGlobal('fetch', fakeRegistry().fetch);
  stubWebLocks();
  ua = CHROME;
  persist.mockClear();
  persisted.mockClear();
  persisted.mockImplementation(() => Promise.resolve(false));
  vi.stubGlobal('navigator', {
    storage: { persist, persisted },
    get userAgent() {
      return ua;
    },
  });
});

const make = (b: Browser, name: string) =>
  b.run(async () => {
    b.m.holder.holderKey();
    if (!b.m.vault.vaultKeyIfAny()) b.m.vault.mintVault();
    b.m.vault.markVaultBackedUp();
    const f = {
      nonce: b.m.commitment.newNonce(),
      strainName: name,
      bredBy: 'x',
      dateCreated: '2026-10-01',
      notes: '',
      loggedAt: Date.now(),
    };
    await b.m.records.createRecordSaved({ ...f, recordFingerprint: await b.m.commitment.fingerprintRecord(f) });
  });
const flush = () => new Promise((r) => setTimeout(r, 20));

describe('asking the browser to keep this site’s data', () => {
  it('asks with the first record; on a later visit, asks again with the next record if the answer was no', async () => {
    const A = await browser('a');
    await make(A, 'First');
    await make(A, 'Second'); // the same page load: not again
    await flush();
    expect(persist).toHaveBeenCalledTimes(1);
    const A2 = await browser('a2', {}, 'a'); // the page loaded again
    await A2.run(() => A2.m.records.hydrate());
    await make(A2, 'Third');
    await flush();
    expect(persisted).toHaveBeenCalled();
    expect(persist).toHaveBeenCalledTimes(2);
  });

  it('not again once the data is kept', async () => {
    const A = await browser('a');
    await make(A, 'First');
    persisted.mockImplementation(() => Promise.resolve(true));
    const A2 = await browser('a2', {}, 'a');
    await A2.run(() => A2.m.records.hydrate());
    await make(A2, 'Second');
    await flush();
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('Firefox asks the person, so it is asked only with the first record', async () => {
    ua = 'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0';
    const A = await browser('a');
    await make(A, 'First');
    const A2 = await browser('a2', {}, 'a');
    await A2.run(() => A2.m.records.hydrate());
    await make(A2, 'Second');
    await flush();
    expect(persist).toHaveBeenCalledTimes(1);
  });
});
