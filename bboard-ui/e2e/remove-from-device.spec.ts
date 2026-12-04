// "Remove VeilCore from this device" and Start over (security review B2, S9), in a real browser:
// the question says what is lost and wants a checked backup or a ticked choice; Remove clears
// local and session storage, IndexedDB and Cache Storage and lands on a plain done screen;
// Start over leaves nothing of the old set but the language, and downloads no key file.
// (The offline worker is blocked in these tests, playwright.config.ts; its unregistering is
// covered by device-wipe.test.ts.)
// SPDX-License-Identifier: Apache-2.0
import { expect, test, type Page, type Route } from '@playwright/test';
import { createHash, randomBytes } from 'node:crypto';
import { canonicalise } from 'veilcore-records';
import { expectNoErrors, isolate, json, newVaultKey, sealedRecordRow, watch } from './helpers';

const holderOf = (route: Route) => route.request().headers()['x-holder-key'] ?? '';

/** One sealed plant record under `vault`, for `holder` only: a new holder key sees none. */
const aRecord = (holder: string, vault: string) => {
  const id = `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`;
  const committed = {
    breedingMethod: '',
    bredBy: 'Test Breeder (test data)',
    dateCreated: '2026-10-01',
    loggedAt: Date.UTC(2026, 9, 2, 10),
    nonce: randomBytes(16).toString('hex'),
    notes: 'Practice record (test data)',
    parents: [],
    photoFingerprints: [],
    refId: '',
    strainName: 'Blue Window',
  };
  const recordFingerprint = createHash('sha256').update(canonicalise(committed)).digest('hex');
  const rows = [sealedRecordRow({ id, ...committed, recordFingerprint }, vault)];
  return {
    id,
    handlers: {
      'GET /api/records': (route: Route) => json(route, 200, holderOf(route) === holder ? rows : []),
      'PUT /api/records': (route: Route) => json(route, 200, { ok: true }),
      'GET /api/licenses': (route: Route) => json(route, 200, []),
      'GET /api/disclosures': (route: Route) => json(route, 200, []),
      'GET /transfers/sent': (route: Route) => json(route, 200, { transfers: [] }),
    },
  };
};

/**
 * What a used browser holds, put there once (not an init script: those would put it back after
 * the wipe's reload): keys, a sponsor ticket, a queued save, session entries, both of VeilCore's
 * main databases and a cache.
 */
const seed = async (page: Page, o: { holder: string; vault: string; backedUp: boolean; unsent?: boolean }) => {
  await page.goto('/help');
  await page.evaluate(async (o) => {
    const now = Date.now();
    localStorage.setItem('veilcore.holder.v1', o.holder);
    localStorage.setItem(
      'veilcore.vault.v1',
      JSON.stringify({ key: o.vault, createdAt: now, sealedAt: now, ...(o.backedUp ? { backedUpAt: now } : {}) }),
    );
    localStorage.setItem('veilcore.role.v1', 'breeder');
    localStorage.setItem('veilcore.lang', 'en');
    localStorage.setItem('veilcore.sponsor-ticket.v1', 'old-sponsor-ticket');
    if (o.unsent)
      localStorage.setItem(
        'veilcore.outbox.v1',
        JSON.stringify({ [o.holder]: { 'VEIL-UNSENT': { id: 'VEIL-UNSENT', strainName: 'Queued (test data)' } } }),
      );
    sessionStorage.setItem('veilcore:backup-return', '/record/VEIL-X');
    for (const name of ['veilcore-offline', 'veilcore.account.v1'])
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open(name, 1);
        req.onupgradeneeded = () => req.result.createObjectStore('s');
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('s', 'readwrite');
          tx.objectStore('s').put({ holder: o.holder }, 'k');
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
        req.onerror = () => reject(new Error(String(req.error)));
      });
    await (await caches.open('veilcore-shell-test')).put('/test-file', new Response('site code (test data)'));
  }, o);
};

/** Everything this origin keeps, as the page sees it. */
const stored = (page: Page) =>
  page.evaluate(async () => {
    const local: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      local[k] = localStorage.getItem(k) ?? '';
    }
    const databases = (await indexedDB.databases()).map((d) => d.name ?? '');
    // What each database holds, as text: a page may open an empty one again on load.
    const contents: string[] = [];
    for (const name of databases)
      await new Promise<void>((resolve) => {
        const req = indexedDB.open(name);
        req.onerror = () => resolve();
        req.onsuccess = () => {
          const db = req.result;
          const stores = [...db.objectStoreNames];
          if (stores.length === 0) {
            db.close();
            return resolve();
          }
          const tx = db.transaction(stores, 'readonly');
          for (const st of stores) {
            const all = tx.objectStore(st).getAll();
            all.onsuccess = () => contents.push(JSON.stringify(all.result));
          }
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      });
    return { local, session: sessionStorage.length, databases, contents, caches: await caches.keys() };
  });

test.describe('remove VeilCore from this device', () => {
  test('Settings has it; it warns, wants a backup or a ticked choice, deletes everything, and says what stays', async ({
    page,
  }) => {
    const errors = watch(page);
    const holder = randomBytes(32).toString('hex');
    const vault = newVaultKey();
    await isolate(page, aRecord(holder, vault).handlers);
    await seed(page, { holder, vault, backedUp: false, unsent: true });
    expect((await stored(page)).databases.sort()).toEqual(['veilcore-offline', 'veilcore.account.v1']);

    // The way in: Home's More, then Settings, then the card at the bottom.
    await page.goto('/records');
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.locator('[data-settings-link]').click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole('heading', { name: 'Remove VeilCore from this device' })).toBeVisible();
    await page.locator('[data-settings-remove-button]').click();

    const dialog = page.locator('[data-wipe-dialog="remove"]');
    await expect(dialog).toBeVisible();
    // What is lost, said first: the change not sent yet, and no checked backup.
    await expect(dialog.locator('[data-wipe-lost]')).toContainText(
      /changes? (hasn’t|haven’t) been sent to VeilCore yet/,
    );
    await expect(dialog.locator('[data-wipe-backup="none"]')).toBeVisible();
    const confirm = dialog.locator('[data-wipe-confirm]');
    await expect(confirm).toBeDisabled();
    // The safety copy offered is the normal backup, with its password on by default.
    await dialog.locator('[data-wipe-save-backup]').click();
    await expect(page).toHaveURL(/\/backup$/);
    await expect(page.locator('[data-backup-password] input[type="checkbox"]').first()).toBeChecked();

    // Back, and go on without one, ticked.
    await page.goto('/settings');
    await page.locator('[data-settings-remove-button]').click();
    await dialog.locator('[data-wipe-go-on] input').check();
    await expect(confirm).toBeEnabled();
    let downloaded = false;
    page.on('download', () => (downloaded = true));
    await confirm.click();

    await page.waitForURL(/\/removed\?lang=en$/);
    await expect(page.getByRole('heading', { name: 'VeilCore was removed from this device' })).toBeVisible();
    await expect(page.locator('[data-removed="all"]')).toBeVisible();
    await expect(page.getByText(/Still kept elsewhere: your locked records on VeilCore/)).toBeVisible();
    const after = await stored(page);
    expect(after).toEqual({ local: {}, session: 0, databases: [], contents: [], caches: [] });
    expect(downloaded).toBe(false);

    // Opened again, or by a link: nothing to say, and nothing deleted. It goes home.
    await page.goto('/removed');
    await expect(page).toHaveURL(/\/$/);
    expectNoErrors(errors);
  });
});

test.describe('start over', () => {
  test('with a checked backup: no key file, and nothing of the old set is left but the language', async ({ page }) => {
    const errors = watch(page);
    const holder = randomBytes(32).toString('hex');
    const vault = newVaultKey();
    await isolate(page, aRecord(holder, vault).handlers);
    await seed(page, { holder, vault, backedUp: true });

    await page.goto('/records');
    await expect(page.getByText('Blue Window').first()).toBeVisible();
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('button', { name: 'Start over', exact: true }).click();

    const dialog = page.locator('[data-wipe-dialog="start-over"]');
    await expect(dialog.getByRole('heading', { name: 'Start over with a new, empty set?' })).toBeVisible();
    await expect(dialog.locator('[data-wipe-backup="checked"]')).toHaveText('A checked backup holds your keys.');
    let downloaded = false;
    page.on('download', () => (downloaded = true));
    await dialog.locator('[data-wipe-confirm]').click();

    await expect(page.getByText('Started over with a new, empty set.')).toBeVisible();
    await expect(page).toHaveURL(/\/records$/);
    await expect(page.getByText('Blue Window')).toHaveCount(0);
    expect(downloaded).toBe(false);

    const after = await stored(page);
    expect(Object.keys(after.local)).toEqual(['veilcore.lang']);
    const everything = JSON.stringify(after.local);
    for (const old of [holder, vault, 'old-sponsor-ticket']) expect(everything).not.toContain(old);
    expect(after.session).toBe(0);
    // The old databases went. The new set's Home may open its own again, empty of the old set.
    for (const old of [holder, vault]) expect(after.contents.join('\n')).not.toContain(old);
    // The site's own code (the offline copy) isn't the person's: Start over keeps it.
    expect(after.caches).toEqual(['veilcore-shell-test']);
    expectNoErrors(errors);
  });
});
