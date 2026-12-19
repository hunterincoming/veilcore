// What Argentine users need, in the browser against the stand-in registry (Argentina review,
// 3 Dec 2026):
//   - a plant whose variety registration is applied for, not granted: the INASE file number is
//     sealed under "Variety registration pending", never as a registration number, and the form
//     says so even when the holder forgets to tick it;
//   - a person's details typed before sealing (a patient, a DNI) bring a plain warning that
//     doesn't stop the seal;
//   - in Spanish, a cannabis species brings the Argentina caution under "More";
//   - a grow batch typed the Argentine way in Spanish: "1.379" plants read as 1379, "12.345" m²
//     refused with both readings and the field named, "12,5" accepted and shown back as "12,50".
// All data is test data.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import {
  REAL_REGISTRY,
  expectNoErrors,
  holdVaultKey,
  isolate,
  json,
  newVaultKey,
  openRecordRows,
  plainRowRefusal,
  saveAndCheckBackup,
  startPlant,
  watch,
} from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

type Rec = Record<string, unknown> & { id: string };
const FILE = 'EX-2026-01234567-APN-DRV#INASE';

const standIn = async (page: Page) => {
  const held: { records: Rec[] } = { records: [] };
  const holder = randomBytes(32).toString('hex');
  const vault = newVaultKey();
  await page.addInitScript((h) => {
    localStorage.setItem('veilcore.holder.v1', h);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, holder);
  await holdVaultKey(page, vault);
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
    'PUT /api/records/dating': (route, _url, body) =>
      json(route, 200, { ok: true, dated: (body as Rec[]).map((r) => r.id) }),
    'GET /api/licenses': (route) => json(route, 200, []),
    'PUT /api/licenses': (route) => json(route, 200, { ok: true }),
    'GET /api/disclosures': (route) => json(route, 200, []),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
  });
  return { held, vault };
};

test('a pending registration is sealed as pending, and a patient’s DNI brings a warning', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  const { held, vault } = await standIn(page);

  await page.goto('/new?lang=en');
  await startPlant(page);
  await page.getByLabel(/Plant or line name/).fill('Madre 7 (test)');
  await page.getByLabel(/Bred by/).fill('E2E breeder');
  await page.getByRole('button', { name: /Add parents, species, photos or notes/ }).click();
  // The file number typed as a registration number: the form says it will be sealed as pending.
  const number = page.locator('input[data-registration]');
  await number.fill(FILE);
  await expect(
    page.getByText('This says the registration is pending or names an application’s file number'),
  ).toBeVisible();
  // Ticked: the box is the file number's, and says it is never a registration number.
  await page.locator('[data-registration-pending-tick]').check();
  await expect(page.locator('input[data-registration]')).toHaveCount(0);
  await expect(page.locator('input[data-registration-pending]')).toHaveValue(FILE);
  await expect(page.getByLabel('File number of the pending application')).toBeVisible();
  await expect(page.getByText('never as a registration number')).toBeVisible();
  await page.getByLabel('Notes').fill('Para paciente Juan P., DNI 30.123.456');
  await page.getByRole('button', { name: /Next: check it/ }).click();

  await expect(page.getByText('Is this right?')).toBeVisible();
  await expect(page.getByText(`Variety registration pending: ${FILE}`)).toBeVisible();
  await expect(page.getByText(/Variety registration: /)).toHaveCount(0);
  // Not a cannabis species: no Argentina cannabis caution.
  await expect(page.locator('[data-ar-cannabis]')).toHaveCount(0);
  const warn = page.locator('[data-personal-data]');
  await expect(warn).toHaveAttribute('data-personal-data', 'id patient');
  await expect(warn).toContainText('This looks like a person’s details');
  // A warning, not a refusal: the seal goes ahead.
  await page.getByRole('button', { name: /Seal it/ }).click();
  await page.getByRole('button', { name: /Go on without waiting/ }).click({ timeout: 90_000 });
  await page.getByRole('button', { name: /No report yet: skip/ }).click();
  await saveAndCheckBackup(page);
  await page.getByRole('button', { name: /Finish/ }).click();
  await expect(page.getByRole('heading', { name: 'Madre 7 (test)' })).toBeVisible();
  await expect.poll(() => held.records.length, { timeout: 30_000 }).toBe(1);
  const [plant] = openRecordRows(held.records, vault);
  expect(plant.notes).toBe(`Variety registration pending: ${FILE}\n\nPara paciente Juan P., DNI 30.123.456`);
  expectNoErrors(errors);
});

test('a grow batch typed the Argentine way, in Spanish', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watch(page);
  await standIn(page);

  await page.goto('/documents/new?lang=es');
  await page.locator('[data-chain-start-kind="grow-batch"]').click();
  await expect(page.locator('[data-chain-start]')).toHaveAttribute('data-chain-start', 'grow-batch');
  const numbers = page.locator('[data-chain-numbers]');
  const plants = numbers.locator('input[data-slot="0"]');
  const area = numbers.locator('input[data-slot="2"]');
  await plants.fill('1.379');
  await numbers.locator('input[data-slot="1"]').fill('1.200');
  await area.fill('12.345');
  await page.getByLabel('Identificador del lote').fill('B-AR-1');
  await page.getByLabel('En poder de').fill('Asociación de prueba (E2E)');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'planilla.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(`planilla de prueba ${Date.now()}\n`),
    });
  await expect(page.locator('[data-picked-file]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Sellarlo' }).click();
  // "12.345" m² could be 12345 or 12,345: refused, both readings said, and the field named.
  await expect(page.locator('[data-document-missing]')).toContainText('no cabe en este formulario');
  await expect(page.locator('[data-document-missing]')).toContainText('Superficie');
  await expect(page.getByText('«12.345» puede ser 12345 o 12,345. Escriba 12345 o 12,345.')).toBeVisible();
  // The dot-grouped counts were read as thousands: no error under them.
  await expect(plants).not.toHaveAttribute('aria-invalid', 'true');
  await area.fill('12,5');
  await expect(page.locator('[data-document-missing]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Sellarlo' }).click();

  await expect(page.locator('[data-document-page]')).toBeVisible({ timeout: 60_000 });
  const held = page.locator('[data-held-numbers]');
  await expect(held.locator('[data-held-slot="0"]')).toContainText('1.379');
  await expect(held.locator('[data-held-slot="1"]')).toContainText('1.200');
  await expect(held.locator('[data-held-slot="2"]')).toContainText('12,50');
  expectNoErrors(errors);
});

test('in Spanish, a cannabis species brings the Argentina caution under "More", word for word', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  await standIn(page);
  await page.goto('/new?lang=es');
  await startPlant(page);
  await page.getByRole('button', { name: '+ Agregar progenitores, especie, fotos o notas' }).click();
  const caution = page.locator('[data-ar-cannabis]');
  await page.getByLabel(/^Especie/).fill('Tomate');
  await expect(caution).toHaveCount(0);
  await page.getByLabel(/^Especie/).fill('Cannabis sativa');
  await expect(caution).toContainText('Cannabis en la Argentina: lea antes de sellar');
  await expect(caution.locator('[data-ar-cannabis-text]')).toHaveText(
    'En la Argentina, cultivar cannabis o guardar sus semillas sin autorización es delito (Ley 23.737), salvo dentro del REPROCANN o con una licencia. Un registro fechado es evidencia de que usted hizo este registro a más tardar en esa fecha. En un proceso penal podría usarse para demostrar cuándo tuvo la planta o las semillas. Selle solo lo que tenga autorizado.',
  );
  // A file number anywhere means pending, said under the box; words that aren't a number in the
  // granted shape are said to be shown as written.
  const box = page.locator('input[data-registration]');
  await box.fill(`INASE RNC 1234 (expte ${FILE})`);
  await expect(page.getByText('Esto indica una inscripción en trámite o menciona un n.º de expediente')).toBeVisible();
  await box.fill('Gorilla #4');
  await expect(page.getByText('No está escrito como un n.º de inscripción')).toBeVisible();
  await box.fill('INASE RNC n.º 1234');
  await expect(page.getByText('Tal como figura en la constancia')).toBeVisible();
  expectNoErrors(errors);
});
