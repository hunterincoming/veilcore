// The first five minutes (Dec 2026 walk of the live and test site): a freshly sealed record leads
// with "Show someone" (the key date stamp is a row under "More you can do"), the check page of a
// record that is sealed but not yet in a batch says it is recorded and the date is coming, and
// /check and /app land on the pages people meant.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { REAL_REGISTRY, holdVaultKey, isolate, json, newVaultKey, plainRowRefusal, startPlant } from './helpers';

const HOLDER = randomBytes(32).toString('hex');
const VAULT = newVaultKey();
test.skip(REAL_REGISTRY, 'this uses the stand-in registry');
/** E2E_SHOTS=<dir> saves a picture of each screen, for review. */
const shot = async (page: Page, name: string) => {
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}.png`, fullPage: true });
};
test.use({ deviceScaleFactor: 1 });
const FP = 'e1'.repeat(32);
const ID = `VEIL-${'E1'.repeat(16)}`;

test('a freshly sealed record leads with Show someone; the key date stamp is under More', async ({ page }) => {
  const held = { records: [] as { id: string }[] };
  await page.addInitScript((h) => {
    localStorage.setItem('veilcore.holder.v1', h);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, HOLDER);
  await holdVaultKey(page, VAULT);
  await isolate(page, {
    'GET /api/records': (r) => json(r, 200, held.records),
    'PUT /api/records': (r, _u, body) => {
      if (plainRowRefusal(body)) return json(r, 400, { error: 'x' });
      const sent = body as { id: string }[];
      const ids = new Set(sent.map((x) => x.id));
      held.records = [...sent, ...held.records.filter((x) => !ids.has(x.id))];
      return json(r, 200, { ok: true });
    },
    'GET /api/licenses': (r) => json(r, 200, []),
    'PUT /api/licenses': (r) => json(r, 200, { ok: true }),
    'GET /transfers/sent': (r) => json(r, 200, { transfers: [] }),
  });
  await page.goto('/new');
  await startPlant(page);
  await page.getByLabel(/Plant or line name/).fill('Blue Dream (test data)');
  await page.getByLabel(/Bred by/).fill('E2E');
  await page.getByRole('button', { name: /Next: check it/ }).click();
  await page.getByRole('button', { name: /Seal it/ }).click();
  await page.getByRole('button', { name: /Go on without waiting/ }).click({ timeout: 90_000 });
  await page.getByRole('button', { name: /No report yet: skip/ }).click();
  await expect(page.getByRole('button', { name: /Save backup file/ })).toBeVisible();
  const id = await page.evaluate(() => {
    const all = JSON.parse(localStorage.getItem('veilcore.record-keys.v1') ?? '{}') as Record<string, object>;
    const k = Object.keys(all)[0];
    all[k] = { ...all[k], backedUpAt: Date.now() };
    localStorage.setItem('veilcore.record-keys.v1', JSON.stringify(all));
    return k;
  });
  await page.goto(`/record/${id}`);
  await expect(page.locator('[data-next-step]')).toBeVisible();
  const next = page.locator('[data-next-step]');
  await expect(next.getByRole('heading', { name: 'Send someone the link to this record' })).toBeVisible();
  await expect(next.getByRole('button', { name: 'Show someone' })).toBeVisible();
  await expect(next).not.toContainText('key date stamp');
  // The stamp is still one tap away, in the list under "More you can do", with its reason.
  const more = page.getByRole('button', { name: /Add the key date stamp/ });
  await expect(more).toHaveCount(1);
  await expect(more).toContainText('To prove later that you hold it');
  // Show someone is said once: as the next step, not again in the list.
  await expect(page.getByRole('button', { name: /^Show someone/ })).toHaveCount(1);
  await page.waitForTimeout(1500);
  await shot(page, 'first-five-record');
  await next.getByRole('button', { name: 'Show someone' }).click();
  await expect(page.getByRole('button', { name: /Get the link/ })).toBeVisible();
  await page.goBack().catch(() => undefined);
  await page.goto(`/record/${id}`);
  await page.getByRole('button', { name: /Add the key date stamp/ }).click();
  await expect(page.locator('[data-key-stamp-button]')).toBeVisible();
});

test('a record not yet in a batch says it is recorded and the date is coming', async ({ page }) => {
  await isolate(page, {
    'GET /verify/:record': (r) => json(r, 200, { found: true, id: ID, recordFingerprint: FP, disclosed: [] }),
    [`GET /proof/${FP}`]: (r) => json(r, 404, { error: 'not found' }),
  });
  await page.goto(`/verify/${ID}?fp=${FP}`);
  await expect(page.locator('[data-verdict]')).toHaveAttribute('data-verdict', /.+/, { timeout: 30_000 });
  const verdict = page.locator('[data-verdict]');
  await expect(verdict).toHaveText(
    'Recorded. Its public date is added with the next group of records, usually within the hour. Check back then.',
  );
  await expect(verdict).toHaveAttribute('data-verdict', 'wait');
  await expect(page.locator('main')).not.toContainText('Not dated yet');
  await expect(page.locator('main')).not.toContainText(/ownership|own it/i);
  await shot(page, 'first-five-check');
  await page.goto(`/verify/${ID}?fp=${FP}&lang=de`);
  await expect(page.locator('[data-verdict]')).toContainText(
    'Erfasst. Das öffentliche Datum kommt mit der nächsten Gruppe',
  );
});

test('/check and /app land on the pages people meant, and anything else is still not found', async ({ page }) => {
  await isolate(page, {
    'GET /api/records': (r) => json(r, 200, []),
    'GET /api/licenses': (r) => json(r, 200, []),
    'GET /transfers/sent': (r) => json(r, 200, { transfers: [] }),
  });
  await page.goto('/check?lang=de');
  await expect(page).toHaveURL(/\/verify\?lang=de$/);
  await page.goto('/app');
  await expect(page).toHaveURL(/\/records$/);
  await page.goto('/nothing-here');
  await expect(page).toHaveURL(/\/nothing-here$/);
  await expect(page.locator('main h1')).toContainText(/not found/i);
});
