// Removing a record's keys from this browser (RecordKeysPanel.tsx), against the stand-in registry:
// the question says what is true after it (removed-keys.test.ts) and offers the download first;
// the no-keys state says this browser won't take them back but from a file that holds them, and
// where they do come back. No link to the passkey restore, which can't help in this browser.
// "Download the backup again" is never said to someone who never downloaded a file. All records
// and files are test data.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import {
  REAL_REGISTRY,
  expectNoErrors,
  isolate,
  json,
  newVaultKey,
  plainRowRefusal,
  vaultStorageValue,
  watch,
  type Handler,
} from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

type Rec = Record<string, unknown> & { id: string };

/** A browser whose vault key is backed up: by the passkey copy, or by a checked file. */
const standIn = async (page: Page, via: 'copy' | 'file') => {
  const held: { records: Rec[] } = { records: [] };
  const key = newVaultKey();
  const vault =
    via === 'copy'
      ? JSON.stringify({ ...(JSON.parse(vaultStorageValue(key)) as object), backedUpVia: 'copy' })
      : vaultStorageValue(key);
  await page.addInitScript(
    ({ holder, vault }) => {
      localStorage.setItem('veilcore.holder.v1', holder);
      localStorage.setItem('veilcore.role.v1', 'breeder');
      if (!localStorage.getItem('veilcore.vault.v1')) localStorage.setItem('veilcore.vault.v1', vault);
    },
    { holder: randomBytes(32).toString('hex'), vault },
  );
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

const REMOVE_LOCKED_PASSKEY =
  'Remove these keys from this browser? It won’t take them back, except from a backup file that holds them. On another device, a passkey or your backup file brings them back from the record’s locked copy.';
const REMOVE_LOCKED_FILE =
  'Remove these keys from this browser? It won’t take them back, except from a backup file that holds them. On another device, your backup file brings them back from the record’s locked copy.';
const REMOVE_GONE =
  'Remove these keys from this browser? Once removed, they’re gone: only a backup file downloaded beforehand brings them back.';

/**
 * Seal a document, open its technical details, and ask to remove its keys from this browser: the
 * question says `asks`, offers the download first, and Cancel keeps the keys. Then remove them.
 */
const sealAndRemoveKeys = async (page: Page, asks: string, deviceOnly = false) => {
  await page.goto('/documents/new');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'coa.txt', mimeType: 'text/plain', buffer: Buffer.from(`COA (test data) ${Date.now()}\n`) });
  await page.getByLabel('Title').fill('Test COA (test data)');
  await page.getByLabel('Held by').fill('Test Holder (made up)');
  if (deviceOnly)
    await page
      .locator('[data-device-only-choice]')
      .getByLabel('Keep this record on this device and in my backup only')
      .check();
  await page.getByRole('button', { name: 'Seal it' }).click();
  if (deviceOnly) {
    // Its backup step comes first (device-only-document.spec.ts); left without saving, the
    // record's own page is opened.
    await expect(page.locator('[data-device-only-backup-step]')).toBeVisible();
    const id = await page.evaluate(() => {
      const kept = JSON.parse(localStorage.getItem('veilcore.device-only.v1') ?? '{}') as Record<string, object>;
      return Object.keys(Object.values(kept)[0] ?? {})[0] ?? '';
    });
    expect(id).toMatch(/^VEIL-[0-9A-F]+$/);
    await page.goto(`/record/${id}`);
  }
  await expect(page).toHaveURL(/\/record\/VEIL-[0-9A-F]+$/);
  const tech = page.locator('[data-document-technical]');
  await tech.getByRole('button', { name: 'Technical details' }).click();
  // Nobody here ever downloaded a file of these keys: never "again".
  await expect(tech.getByRole('button', { name: 'Download the backup again' })).toHaveCount(0);
  // The record's locked copy is saved (or, kept on this device only, there is none) before asking.
  if (!deviceOnly) await expect(tech.locator('[data-record-keys-covered]')).toBeVisible({ timeout: 30_000 });
  page.on('dialog', () => {
    throw new Error('no browser dialog: the question is the page’s own');
  });
  const ask = page.getByRole('dialog');
  // The section is drawn again when the record's save lands; ask until the question is up.
  const askToRemove = () =>
    expect(async () => {
      if (!(await ask.isVisible())) await tech.getByRole('button', { name: 'Remove from this browser' }).click();
      await expect(ask).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 30_000 });
  await askToRemove();
  await expect(ask).toContainText(asks);
  await expect(ask.getByRole('button', { name: 'Download the backup (secret)' })).toBeVisible();
  // Cancel keeps them.
  await ask.getByRole('button', { name: 'Cancel' }).click();
  await expect(ask).toBeHidden();
  await expect(tech.locator('[data-record-keys-not-held]')).toHaveCount(0);
  await askToRemove();
  await ask.getByRole('button', { name: 'Remove from this browser' }).click();
  await expect(tech.locator('[data-record-keys-not-held]')).toBeVisible();
  return tech;
};

test('a passkey user removes a record’s keys: told this browser won’t take them back and another device will; no /restore link', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  await standIn(page, 'copy');
  const tech = await sealAndRemoveKeys(page, REMOVE_LOCKED_PASSKEY);
  await expect(tech.locator('[data-record-keys-not-held]')).toHaveAttribute('data-record-keys-not-held', 'passkey');
  await expect(tech.locator('[data-record-keys-removed-here]')).toHaveText(
    'You removed this record’s keys from this browser. It won’t take them back, except from a backup file that holds them. On another device, a passkey or your backup file brings them back.',
  );
  // The key date stamp's line names the file only: the passkey doesn't bring them back here.
  await expect(tech).toContainText(
    'This record’s key isn’t in this browser. Get it back from your backup file: a new key wouldn’t match the sealed record.',
  );
  await expect(tech.getByRole('button', { name: 'Restore keys from a backup file' })).toBeVisible();
  await expect(tech.locator('[data-record-keys-passkey-restore]')).toHaveCount(0);
  expectNoErrors(errors);
});

test('a passkey user’s record kept on this device only: removing says they’re gone, and the no-keys state names only a file', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  await standIn(page, 'copy');
  const tech = await sealAndRemoveKeys(page, REMOVE_GONE, true);
  await expect(tech.locator('[data-record-keys-removed-here]')).toHaveText(
    'You removed this record’s keys from this browser. Only a backup file that holds them brings them back.',
  );
  await expect(tech.locator('[data-record-keys-passkey-restore]')).toHaveCount(0);
  expectNoErrors(errors);
});

test('someone whose backup is a file: told the file brings them back here and on another device; no passkey link', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  await standIn(page, 'file');
  const tech = await sealAndRemoveKeys(page, REMOVE_LOCKED_FILE);
  await expect(tech.locator('[data-record-keys-not-held]')).toHaveAttribute('data-record-keys-not-held', 'file');
  await expect(tech.locator('[data-record-keys-removed-here]')).toHaveText(
    'You removed this record’s keys from this browser. It won’t take them back, except from a backup file that holds them. On another device, your backup file brings them back.',
  );
  await expect(tech).toContainText(
    'This record’s key isn’t in this browser. Get it back from your backup file: a new key wouldn’t match the sealed record.',
  );
  await expect(tech.getByRole('button', { name: 'Restore keys from a backup file' })).toBeVisible();
  await expect(tech.locator('[data-record-keys-passkey-restore]')).toHaveCount(0);
  expectNoErrors(errors);
});
