// A passkey user who removes a record's keys from this browser (veilcore/way-back.ts), against the
// stand-in registry: the no-keys state names both ways back ("with a passkey, or the backup file
// you saved"), keeps the file button, and has a visible link to the passkey restore at /restore;
// "Download the backup again" is never said to someone who never downloaded a file. Someone whose
// backup is a file sees exactly what they saw before. All records and files are test data.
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

/** Seal a document, open its technical details, and remove its keys from this browser. */
const sealAndRemoveKeys = async (page: Page) => {
  await page.goto('/documents/new');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'coa.txt', mimeType: 'text/plain', buffer: Buffer.from(`COA (test data) ${Date.now()}\n`) });
  await page.getByLabel('Title').fill('Test COA (test data)');
  await page.getByLabel('Held by').fill('Test Holder (made up)');
  await page.getByRole('button', { name: 'Seal it' }).click();
  await expect(page).toHaveURL(/\/record\/VEIL-[0-9A-F]+$/);
  const tech = page.locator('[data-document-technical]');
  await tech.getByRole('button', { name: 'Technical details' }).click();
  // Nobody here ever downloaded a file of these keys: never "again".
  await expect(tech.getByRole('button', { name: 'Download the backup again' })).toHaveCount(0);
  page.once('dialog', (d) => void d.accept());
  await tech.getByRole('button', { name: 'Remove from this browser' }).click();
  await expect(tech.locator('[data-record-keys-not-held]')).toBeVisible();
  return tech;
};

test('a passkey user without the keys here: both ways back, the file button, and a visible link to the passkey restore', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  await standIn(page, 'copy');
  const tech = await sealAndRemoveKeys(page);
  await expect(tech.locator('[data-record-keys-not-held]')).toHaveAttribute('data-record-keys-not-held', 'passkey');
  await expect(tech.locator('[data-record-keys-not-held]')).toHaveText(
    'This browser does not hold this record’s keys. If you made them elsewhere, get them back with a passkey, or restore them from the backup file you saved.',
  );
  // The key date stamp's line says the same two ways.
  await expect(tech).toContainText(
    'This record’s key isn’t in this browser. Get it back with a passkey, or from the backup file you saved: a new key wouldn’t match the sealed record.',
  );
  await expect(tech.getByRole('button', { name: 'Restore keys from a backup file' })).toBeVisible();
  const link = tech.locator('[data-record-keys-passkey-restore]');
  await expect(link).toBeVisible();
  await expect(link).toHaveText('Get them back with a passkey');
  await link.click();
  await expect(page).toHaveURL(/\/restore$/);
  expectNoErrors(errors);
});

test('someone whose backup is a file sees the same no-keys state as before', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  await standIn(page, 'file');
  const tech = await sealAndRemoveKeys(page);
  await expect(tech.locator('[data-record-keys-not-held]')).toHaveAttribute('data-record-keys-not-held', 'file');
  await expect(tech.locator('[data-record-keys-not-held]')).toHaveText(
    'This browser does not hold this record’s keys. If you made them elsewhere, restore them from your backup file.',
  );
  await expect(tech).toContainText(
    'This record’s key isn’t in this browser. Get it back from your backup file: a new key wouldn’t match the sealed record.',
  );
  await expect(tech.getByRole('button', { name: 'Restore keys from a backup file' })).toBeVisible();
  await expect(tech.locator('[data-record-keys-passkey-restore]')).toHaveCount(0);
  expectNoErrors(errors);
});
