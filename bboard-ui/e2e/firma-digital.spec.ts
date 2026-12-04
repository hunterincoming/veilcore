// A signed PDF sealed as a document (docs/firma-digital.md), in the browser against the stand-in
// registry. The PDF is signed in the test by a made-up chain (src/veilcore/fixtures/firma-test-pki.ts,
// test only): the site trusts only AC Raíz, so it must say "firma electrónica, not firma digital",
// seal that with the record, show it on the record's page and on the check page as found when
// sealed, and check it again from the file there. A PDF changed after signing is said to be.
// No request carries the PDF. All files and records are test data.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  REAL_REGISTRY,
  expectNoErrors,
  holdVaultKey,
  isolate,
  json,
  newVaultKey,
  plainRowRefusal,
  watch,
} from './helpers';
import { signedPdf, testPki } from '../src/veilcore/fixtures/firma-test-pki';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

type Rec = Record<string, unknown> & { id: string };
const HOLDER = randomBytes(32).toString('hex');
const VAULT = newVaultKey();

const standIn = async (page: Page) => {
  const held: { records: Rec[]; bodies: string[] } = { records: [], bodies: [] };
  await page.addInitScript((holder) => {
    localStorage.setItem('veilcore.holder.v1', holder);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, HOLDER);
  await holdVaultKey(page, VAULT);
  page.on('request', (r) => {
    const b = r.postData();
    if (b) held.bodies.push(b);
  });
  await isolate(page, {
    'GET /api/records': (route) => json(route, 200, held.records),
    'PUT /api/records': (route, _url, body) => {
      const refusal = plainRowRefusal(body);
      if (refusal) return json(route, 400, { error: refusal });
      const sent = body as Rec[];
      const ids = new Set(sent.map((r) => r.id));
      held.records = [...sent, ...held.records.filter((r) => !ids.has(r.id))];
      return json(route, 200, { ok: true });
    },
    'GET /api/licenses': (route) => json(route, 200, []),
    'PUT /api/licenses': (route) => json(route, 200, { ok: true }),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
  });
  return held;
};

test('a signed lab report: checked when picked, sealed with the record, checked again on the check page', async ({
  page,
  context,
}) => {
  const errors = watch(page);
  const held = await standIn(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const pki = await testPki();
  const signedAt = new Date('2026-11-30T14:02:11Z');
  const report = Buffer.from(
    await signedPdf(pki.employee, {
      signingTime: signedAt,
      certs: [pki.employee.cert, pki.ca.cert],
      body: 'Informe de prueba. ',
    }),
  );
  const changed = Buffer.from(report);
  changed[changed.indexOf('prueba')] = 'P'.charCodeAt(0);

  // 1. Picked to seal: checked here. The test chain is not AC Raíz, so firma electrónica.
  await page.goto('/documents/new');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles([
      { name: 'informe.pdf', mimeType: 'application/pdf', buffer: report },
      { name: 'informe-cambiado.pdf', mimeType: 'application/pdf', buffer: changed },
    ]);
  await expect(page.locator('[data-picked-file]')).toHaveCount(2);
  const line = page.locator('[data-firma-picked] [data-firma="electronic"]');
  await expect(line).toContainText(
    'Firma electrónica, not firma digital: signed by Juan Test Gómez, Laboratorio de Prueba S.A.',
  );
  await expect(line).toContainText('doesn’t lead to AC Raíz');
  await expect(page.locator('[data-firma="broken"]')).toContainText(
    'informe-cambiado.pdf has a signature that doesn’t match it',
  );
  // What was and wasn't checked, one tap away.
  await line.locator('[data-details-toggle="firma"]').click();
  await expect(line.locator('[data-firma-details]')).toContainText(
    'Signer’s number in the certificate: CUIL 27123456780.',
  );
  await expect(line.locator('[data-firma-details]')).toContainText('the file carries no list of revoked certificates');
  await expect(line.locator('[data-firma-details]')).toContainText(
    'Whether this person may sign for the lab or company',
  );
  if (process.env.E2E_SHOTS)
    await page.screenshot({ path: path.join(process.env.E2E_SHOTS, 'firma-picked-en.png'), fullPage: true });

  await page.getByLabel('Type').click();
  await page.getByRole('option', { name: /^Lab report/ }).click();
  await page.getByLabel('Title').fill('Informe 7 (test data)');
  await page.getByLabel('Held by').fill('E2E association (test data)');
  await page.getByRole('button', { name: 'Seal it' }).click();

  // 2. The record's page: what was found when sealed, under the files.
  await expect(page).toHaveURL(/\/record\/VEIL-[0-9A-F]+$/);
  const sealed = page.locator('[data-firma-sealed]');
  await expect(sealed).toHaveCount(1);
  await expect(sealed).toContainText('Found when it was sealed, in the sealer’s browser:');
  await expect(sealed.locator('[data-firma-tone="recorded"]')).toContainText('signed by Juan Test Gómez');
  // The block is not shown as notes.
  await expect(page.locator('[data-document-facts]')).not.toContainText('--- Signature check');

  // 3. The check page, as a stranger: found when sealed, then checked again from the file.
  await page.getByRole('button', { name: 'Copy link: proves you had this file' }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await page.goto(link.replace(/^https?:\/\/[^/]+/, ''));
  const check = page.locator('[data-document-check]');
  await expect(check.locator('[data-firma-sealed]')).toContainText('Pick the file above to check it here yourself.');
  await check
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'sent.pdf', mimeType: 'application/pdf', buffer: report });
  await expect(page.locator('[data-compare="match"]')).toBeVisible();
  const again = page.locator('[data-firma-again]');
  await expect(again).toHaveAttribute('data-firma-again', 'same');
  await expect(again).toContainText('The same as what was found when it was sealed.');

  // 4. In Spanish, the same page.
  await page.goto(`/check-document?lang=es${link.slice(link.indexOf('#'))}`);
  await expect(page.locator('[data-firma-sealed]')).toContainText(
    'Firma electrónica, no firma digital: firmado por Juan Test Gómez',
  );
  if (process.env.E2E_SHOTS)
    await page.screenshot({ path: path.join(process.env.E2E_SHOTS, 'firma-check-es-390.png'), fullPage: true });

  // Nothing sent carried the PDF's signature (its hex is in the file, never in a request).
  const cmsHex = report.toString('latin1').match(/\/Contents <([0-9a-f]{64})/)![1];
  expect(held.bodies.some((b) => b.includes(cmsHex))).toBe(false);
  expectNoErrors(errors);
});
