// Where it came from goes with the material, against a REAL registry (E2E_API_BASE, see
// e2e/README.md): a landrace logged with its SMTA, IRCC, country and community is sent to a
// second holder, who sends it on to a third. Each received record is sealed with the lines, and
// the third holder's page still shows them, two hand-offs later (summit 5b.4). With
// E2E_REGISTRY_DB, none of the lines is in the registry's database file: they go sealed.
// Skipped without a real registry.
// SPDX-License-Identifier: Apache-2.0
import fs from 'node:fs';
import { expect, test, devices, type Browser, type Page } from '@playwright/test';
import {
  REAL_REGISTRY,
  backupAfterLogging,
  expectNoErrors,
  isolate,
  receiveWithBackupFirst,
  startPlant,
  watch,
} from './helpers';

// iPhone 14's touch and user agent, at 390px, in the Chromium every other browser test uses.
const { userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 14'];
const PHONE = { userAgent, deviceScaleFactor, isMobile, hasTouch, viewport: { width: 390, height: 844 } };

test.skip(!REAL_REGISTRY, 'needs a real registry: set E2E_API_BASE and build with it');
test.use({ ...PHONE });

const DB = process.env.E2E_REGISTRY_DB ?? '';
const shot = async (page: Page, name: string) => {
  const dir = process.env.NEW_SHOTS;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
};

const u = Date.now().toString(36).toUpperCase();
const LINES = {
  from: `Sierra Mazateca seed fair ${u}`,
  collection: `Banco Comunitario ${u}`,
  smta: `SMTA-${u}`,
  ircc: `ABSCH-IRCC-MX-${u}`,
};

const holder = async (browser: Browser) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errors = watch(page);
  await isolate(page);
  return { ctx, page, errors };
};

/** Make a code for the record open on `page`, and give it back. */
const makeCode = async (page: Page, name: string) => {
  await page.getByText('Send it to a lab or breeder', { exact: true }).click();
  const block = page.locator('[data-origin-travels]');
  await expect(block).toHaveAttribute('data-origin-travels', 'send');
  await expect(block).toContainText(`SMTA: ${LINES.smta}`);
  await expect(block).toContainText(`IRCC: ${LINES.ircc}`);
  await shot(page, `${name}-send`);
  await page.getByLabel(/Who are you sending it to/).fill(`next@${name}`);
  await page.getByRole('button', { name: /Make a code/ }).click();
  const codeEl = page.getByText(/^TR-[0-9A-F]{8}\./);
  await expect(codeEl).toBeVisible();
  const code = (await codeEl.innerText()).trim();
  await page.getByRole('button', { name: /^Done$/ }).click();
  return code;
};

/** Receive `code` on a fresh holder's page and open the received record's technical details. */
const receive = async (page: Page, code: string) => {
  await page.goto('/records');
  await receiveWithBackupFirst(page, code);
  await expect(page).toHaveURL(/\/record\/VEIL-/, { timeout: 60_000 });
  const id = new URL(page.url()).pathname.split('/').pop() ?? '';
  await page.getByRole('button', { name: 'Technical details' }).click();
  const sent = page.locator('[data-origin-sent-with]');
  await expect(sent).toBeVisible();
  return { id, sent };
};

test('a landrace’s origin lines go with it to a second holder and on to a third', async ({ browser }) => {
  test.setTimeout(420_000);
  const A = await holder(browser);
  await A.page.goto('/records');
  await A.page.locator('main').getByRole('link', { name: 'Make a record', exact: true }).click();
  await startPlant(A.page);
  const name = `E2E Origin ${u}`;
  await A.page.getByLabel(/Plant or line name/).fill(name);
  await A.page.getByRole('radio', { name: 'A landrace or heirloom kept by a community' }).check();
  await A.page.getByRole('button', { name: /Next: check it/ }).click();
  const step = A.page.locator('[data-origin-step]');
  await step.getByLabel('Where it came from').fill(LINES.from);
  await step.getByLabel('Collection or community name').fill(LINES.collection);
  await step.getByLabel('Country of origin').fill('MEX');
  await step.getByLabel('Date you received it').fill('2019-03-04');
  await step.getByLabel('SMTA number').fill(LINES.smta);
  await step.getByLabel('IRCC number').fill(LINES.ircc);
  await step.getByRole('button', { name: /Next: check it/ }).click();
  await A.page.getByRole('button', { name: /Seal it/ }).click();
  await A.page.getByRole('button', { name: /Go on without waiting/ }).click({ timeout: 90_000 });
  const recordId = await A.page.evaluate(
    () => Object.keys(JSON.parse(localStorage.getItem('veilcore.record-keys.v1') ?? '{}') as object)[0],
  );
  await backupAfterLogging(A.page, recordId);
  await A.page.goto(`/record/${recordId}`);
  const code1 = await makeCode(A.page, 'origin-hop1');

  // The second holder: the received record is sealed with the lines, "as the sender gave it".
  const B = await holder(browser);
  const atB = await receive(B.page, code1);
  await expect(atB.sent).toContainText(`SMTA: ${LINES.smta}`);
  await expect(atB.sent).toContainText(`IRCC: ${LINES.ircc}`);
  await expect(atB.sent).toContainText('Country of origin: MEX');
  await expect(atB.sent).toContainText(`Collection or community: ${LINES.collection}`);
  await expect(atB.sent).toContainText('Nobody checked it.');
  // B's own receipt date, never A's.
  await expect(atB.sent).not.toContainText('2019-03-04');
  await shot(B.page, 'origin-hop1-received');

  // On to a third holder: still there. The code box opened the lab's view; B is a grower
  // passing material on, so B switches to the breeder's view first.
  await B.page.evaluate(() => localStorage.setItem('veilcore.role.v1', 'breeder'));
  await B.page.reload();
  const code2 = await makeCode(B.page, 'origin-hop2');
  const C = await holder(browser);
  const atC = await receive(C.page, code2);
  await expect(atC.sent).toContainText(`SMTA: ${LINES.smta}`);
  await expect(atC.sent).toContainText(`IRCC: ${LINES.ircc}`);
  await expect(atC.sent).toContainText(`From: ${LINES.from}`);
  await shot(C.page, 'origin-hop2-received');
  expect(atC.id).not.toBe(atB.id);

  if (DB) {
    const bytes = Buffer.concat(
      [DB, `${DB}-wal`, `${DB}-journal`].filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f)),
    );
    for (const v of Object.values(LINES))
      expect(bytes.includes(Buffer.from(v, 'utf8')), `${v} in the registry’s database file`).toBe(false);
  }
  for (const h of [A, B, C]) expectNoErrors(h.errors);
  for (const h of [A, B, C]) await h.ctx.close();
});
