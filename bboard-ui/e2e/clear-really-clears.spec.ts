// What "Remove VeilCore from this device" and "Delete from this device" say is gone, searched for
// in a real browser, in every place a page can keep anything: localStorage, sessionStorage, every
// IndexedDB database and store, and every Cache Storage entry (names, addresses and contents).
// Then the page is reloaded and searched again, so nothing the app writes on start puts it back.
// The records are made through the app itself, against the stand-in registry, so what is searched
// for is what the app really keeps. (The offline worker is blocked in these tests,
// playwright.config.ts; its unregistering is covered by device-wipe.test.ts.) The unit tests of the
// same actions, and the others that say something goes, are in src/veilcore/clear-really-clears.test.ts.
// All records and files are test data.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import {
  REAL_REGISTRY,
  expectNoErrors,
  isolate,
  json,
  plainRowRefusal,
  startPlant,
  watch,
  type Handler,
} from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

type Rec = Record<string, unknown> & { id: string };

/** A new set: no keys yet. The stand-in registry keeps what it is sent. */
const standIn = async (page: Page) => {
  const held: { records: Rec[] } = { records: [] };
  const handlers: Record<string, Handler> = {
    'GET /api/records': (route) => json(route, 200, held.records),
    'PUT /api/records': (route, _url, body) => {
      const refusal = plainRowRefusal(body);
      if (refusal) return json(route, 400, { error: refusal });
      const sent = body as Rec[];
      const ids = new Set(sent.map((r) => r.id));
      held.records = [...sent, ...held.records.filter((r) => !ids.has(r.id))];
      return json(route, 200, { ok: true });
    },
    'PUT /api/records/dating': (route, _url, body) =>
      json(route, 200, { ok: true, dated: (body as Rec[]).map((r) => r.id) }),
    'GET /api/licenses': (route) => json(route, 200, []),
    'PUT /api/licenses': (route) => json(route, 200, { ok: true }),
    'GET /api/disclosures': (route) => json(route, 200, []),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
  };
  await isolate(page, handlers);
};

/** Everything this origin keeps, as one lower-case text: every storage area a page can reach. */
const everythingStored = (page: Page): Promise<string> =>
  page.evaluate(async () => {
    const out: string[] = [];
    for (const [area, s] of [
      ['local', localStorage],
      ['session', sessionStorage],
    ] as const)
      for (let i = 0; i < s.length; i++) {
        const k = s.key(i) ?? '';
        out.push(`${area} ${k}=${s.getItem(k)}`);
      }
    const ask = <T>(r: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error ?? new Error('IndexedDB'));
      });
    for (const d of await indexedDB.databases()) {
      if (!d.name) continue;
      const db = await ask(indexedDB.open(d.name));
      for (const name of Array.from(db.objectStoreNames)) {
        const store = db.transaction(name).objectStore(name);
        out.push(
          `idb ${d.name}/${name}=${JSON.stringify(await ask(store.getAllKeys()))}${JSON.stringify(await ask(store.getAll()))}`,
        );
      }
      db.close();
    }
    for (const name of await caches.keys()) {
      const c = await caches.open(name);
      for (const req of await c.keys())
        out.push(`cache ${name} ${req.url}=${(await (await c.match(req))?.text()) ?? ''}`);
    }
    return out.join('\n').toLowerCase();
  });

/** The secrets this browser holds now: the holder key, the vault key and every record's two secrets. */
const secretsHeld = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const out: string[] = [];
    const holder = localStorage.getItem('veilcore.holder.v1');
    if (holder) out.push(holder);
    const vault = JSON.parse(localStorage.getItem('veilcore.vault.v1') ?? 'null') as { key?: string } | null;
    if (vault?.key) out.push(vault.key);
    const walk = (v: unknown) => {
      if (typeof v !== 'object' || v === null) return;
      const o = v as Record<string, unknown>;
      for (const k of ['recordSecret', 'recoverySecret'])
        if (typeof o[k] === 'string' && o[k].length >= 32) out.push(o[k]);
      Object.values(o).forEach(walk);
    };
    walk(JSON.parse(localStorage.getItem('veilcore.record-keys.v1') ?? '{}'));
    return out.map((s) => s.toLowerCase());
  });

const found = (all: string, needles: readonly string[]) => needles.filter((n) => all.includes(n.toLowerCase()));

/** A document sealed through the app; `here` keeps it on this device only. */
const sealDocument = async (page: Page, title: string, here: boolean) => {
  await page.goto('/documents/new?lang=en');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'coa.txt', mimeType: 'text/plain', buffer: Buffer.from(`${title} ${Date.now()}\n`) });
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Held by').fill('Test Holder (made up)');
  if (here)
    await page
      .locator('[data-device-only-choice]')
      .getByLabel('Keep this record on this device and in my backup only')
      .check();
  await page.getByRole('button', { name: 'Seal it' }).click();
  await expect(page.locator(here ? '[data-device-only-backup-step]' : '[data-document-backup-step]')).toBeVisible();
};

const idOfDeviceOnly = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const kept = JSON.parse(localStorage.getItem('veilcore.device-only.v1') ?? '{}') as Record<string, object>;
    return Object.keys(Object.values(kept)[0] ?? {})[0] ?? '';
  });

test('"Remove VeilCore from this device": no key, record or draft is left in any storage, before or after a reload', async ({
  page,
}) => {
  const errors = watch(page);
  await standIn(page);
  await sealDocument(page, 'Removal test COA (test data)', false);
  await sealDocument(page, 'Removal test kept here (test data)', true);
  // A plant half-logged: its draft is kept in this browser.
  await page.goto('/new?lang=en');
  const draftName = `Draft plant ${randomBytes(4).toString('hex')} (test data)`;
  await startPlant(page);
  await page.getByLabel(/Plant or line name/).fill(draftName);
  await expect.poll(async () => (await everythingStored(page)).includes(draftName.toLowerCase())).toBe(true);

  const secrets = await secretsHeld(page);
  // The holder key, the vault key, and two secrets for each of the two records.
  expect(secrets.length).toBeGreaterThanOrEqual(6);
  const gone = [...secrets, 'Removal test COA (test data)', 'Removal test kept here (test data)', draftName];
  expect(found(await everythingStored(page), gone)).toEqual(gone);

  await page.goto('/settings?lang=en');
  await page.locator('[data-settings-remove-button]').click();
  const dialog = page.locator('[data-wipe-dialog="remove"]');
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-wipe-go-on] input').check();
  await dialog.locator('[data-wipe-confirm]').click();
  await page.waitForURL(/\/removed\?lang=en$/);
  await expect(page.locator('[data-removed="all"]')).toBeVisible();
  expect(found(await everythingStored(page), gone)).toEqual([]);

  // Reloaded, and opened again at the home page and the records list: nothing comes back.
  await page.reload();
  expect(found(await everythingStored(page), gone)).toEqual([]);
  await page.goto('/records?lang=en');
  await page.waitForLoadState('networkidle');
  expect(found(await everythingStored(page), gone)).toEqual([]);
  expectNoErrors(errors);
});

test('"Delete from this device": the record’s secrets and contents are in no storage, before or after a reload', async ({
  page,
}) => {
  const errors = watch(page);
  await standIn(page);
  const title = `Delete test kept here ${randomBytes(4).toString('hex')} (test data)`;
  await sealDocument(page, title, true);
  const id = await idOfDeviceOnly(page);
  expect(id).toMatch(/^VEIL-[0-9A-F]+$/);
  const recordSecrets = (await secretsHeld(page)).slice(2);
  expect(recordSecrets).toHaveLength(2);
  const gone = [...recordSecrets, title];
  expect(found(await everythingStored(page), gone)).toEqual(gone);

  await page.goto(`/record/${id}?lang=en`);
  page.once('dialog', (d) => void d.accept());
  await page.locator('[data-device-only-delete]').click();
  await expect(page).toHaveURL(/\/records/);
  await expect.poll(async () => found(await everythingStored(page), gone)).toEqual([]);
  await page.reload();
  await page.waitForLoadState('networkidle');
  expect(found(await everythingStored(page), gone)).toEqual([]);
  expectNoErrors(errors);
});
