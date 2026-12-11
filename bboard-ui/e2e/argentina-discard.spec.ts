// Plants or material discarded from a harvest lot (docs/document-chain.md, "Discarded plants or
// material"; Res. ARICCAME 69/2026 Anexo V arts. 4 and 12, Anexo VI), in Spanish on a phone,
// against the stand-in registry:
//   - the lot's page offers "Registrar plantas o material descartado" under "Next in its chain";
//   - it opens the document form about the lot, with the Anexo VI note (nothing is reported), the
//     count and weight boxes, the date and the reason; no type or issuer boxes;
//   - nothing is sealed without a number, the date and the reason, and a date after today is refused;
//   - the discard shows in the lot's chain and, on its own page, each detail on its own line;
//   - a grow batch's page offers it too; the form opened from anything else shows no discard boxes.
// The records are kept on this device only, so the registry gets dating rows and nothing typed.
// All data is test data.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { API, REAL_REGISTRY, expectNoErrors, holdVaultKey, isolate, json, newVaultKey, watch } from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');
test.use({ viewport: { width: 390, height: 844 } });

type Rec = Record<string, unknown> & { id: string };
const HOLDER = randomBytes(32).toString('hex');
const LOT_ID = 'LCH-000123-2026-0009';
const HELD_BY = 'Titular E2E (datos de prueba)';
const REASON = 'Botrytis en la sala 2 (prueba)';
const METHOD = 'Triturado y compostado (prueba)';
const SHOTS = process.env.AR_DISCARD_SHOTS;

const standIn = async (page: Page) => {
  const seen: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).origin === new URL(API).origin) seen.push(`${r.url()}\n${r.postData() ?? ''}`);
  });
  await page.addInitScript((h) => {
    localStorage.setItem('veilcore.holder.v1', h);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, HOLDER);
  await holdVaultKey(page, newVaultKey());
  await isolate(page, {
    'GET /api/records': (route) => json(route, 200, []),
    'PUT /api/records': (route) => json(route, 200, { ok: true }),
    'PUT /api/records/dating': (route, _url, body) =>
      json(route, 200, { ok: true, dated: (body as Rec[]).map((r) => r.id) }),
    'GET /api/licenses': (route) => json(route, 200, []),
    'PUT /api/licenses': (route) => json(route, 200, { ok: true }),
    'GET /api/disclosures': (route) => json(route, 200, []),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
  });
  return seen;
};

const keptIds = (page: Page) =>
  page.evaluate((holder) => {
    const kept = JSON.parse(localStorage.getItem('veilcore.device-only.v1') ?? '{}') as Record<string, object>;
    return Object.keys(kept[holder] ?? {});
  }, HOLDER);

const sealOnDevice = async (page: Page): Promise<string> => {
  const before = await keptIds(page);
  await page.getByRole('button', { name: 'Sellarlo' }).click();
  await expect(page.locator('[data-device-only-backup-step]')).toBeVisible();
  const id = (await keptIds(page)).find((x) => !before.includes(x)) ?? '';
  expect(id).toMatch(/^VEIL-[0-9A-F]+$/);
  return id;
};

const addFile = (page: Page, name: string) =>
  page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(`${name} ${Date.now()}\n`) });

/** A grow batch or a harvest lot, kept on this device only. */
const sealKind = async (page: Page, kind: 'grow-batch' | 'harvest-lot', id: string): Promise<string> => {
  await page.goto('/documents/new?lang=es');
  await page.locator(`[data-chain-start-kind="${kind}"]`).click();
  await addFile(page, `ficha ${id}.txt`);
  await page.locator('[data-chain-numbers] input[data-slot="0"]').fill('118');
  await page.locator('input[data-chain-reference]').fill(id);
  await page.getByLabel('En poder de').fill(HELD_BY);
  await page.getByLabel('Guardar este registro solo en este dispositivo y en mi copia de seguridad').check();
  return sealOnDevice(page);
};

const pick = async (page: Page, box: string, option: string) => {
  await page.locator(box).getByRole('combobox').click();
  await page.getByRole('option', { name: option, exact: true }).click();
};

test('plants discarded from a lot: recorded from the lot’s page, shown in its chain', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  const seen = await standIn(page);
  const shot = async (name: string) => {
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
  };

  const lotId = await sealKind(page, 'harvest-lot', LOT_ID);

  // 1. The way in: on the lot's page, under "Next in its chain".
  await page.goto(`/record/${lotId}?lang=es`);
  const way = page.locator('[data-chain-discard]');
  await expect(way).toHaveText('Registrar plantas o material descartado');
  await shot('1-lot-next');
  await way.click();
  await expect(page).toHaveURL(new RegExp(`/documents/new\\?for=discard&about=${lotId}`));

  // 2. The form: the note, about the lot, kept here like the lot; no type or issuer boxes.
  const guide = page.locator('[data-discard-guide]');
  await expect(guide).toContainText(`Descartado del lote ${LOT_ID}`);
  await expect(guide).toContainText('acta de inutilización');
  await expect(guide).toContainText('No avisa ni informa nada a nadie');
  await expect(guide).toContainText('Res. ARICCAME 69/2026, Anexo VI');
  await expect(guide).not.toContainText('tiempo real');
  await expect(page.getByRole('combobox', { name: 'Tipo' })).toHaveCount(0);
  await expect(page.locator('[data-discard-numbers] input[data-slot="0"]')).toBeVisible();
  await expect(page.locator('[data-discard-numbers] input[data-slot="1"]')).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Sobre qué es (opcional)' })).toContainText(
    `Lote de cosecha ${LOT_ID}`,
  );
  await expect(
    page.getByLabel('Guardar este registro solo en este dispositivo y en mi copia de seguridad'),
  ).toBeChecked();
  await shot('2-discard-form-empty');

  // 3. Nothing is sealed without a number, the date and the reason; a date after today is refused.
  await addFile(page, 'acta de inutilizacion 0009.txt');
  await page.getByLabel('En poder de').fill(HELD_BY);
  const needs = page.locator('[data-document-needs]');
  await expect(needs).toContainText('Escriba al menos un número.');
  await expect(needs).toContainText('Indique la fecha del descarte');
  await expect(needs).toContainText('Indique el motivo del descarte');
  await page.getByRole('button', { name: 'Sellarlo' }).click();
  await expect(page.locator('[data-document-missing]')).toBeVisible();
  expect(await keptIds(page)).toHaveLength(1);

  await page.locator('[data-discard-numbers] input[data-slot="0"]').fill('12');
  await page.locator('[data-discard-numbers] input[data-slot="1"]').fill('3400');
  const tomorrow = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
  await page.locator('input[data-discard-date]').fill(tomorrow);
  await expect(needs).toContainText('Indique la fecha del descarte');
  await page.locator('input[data-discard-date]').fill('2026-12-01');
  await page.locator('input[data-discard-reason]').fill(REASON);
  await pick(page, '[data-discard-material]', 'Plantas enteras');
  await pick(page, '[data-discard-weight-how]', 'Pesado');
  await page.locator('input[data-discard-method]').fill(METHOD);
  await expect(needs).toHaveCount(0);
  await shot('3-discard-form-filled');
  const discardId = await sealOnDevice(page);

  // 4. Its own page: the kind, each detail on its own line, the numbers.
  await page.goto(`/record/${discardId}?lang=es`);
  await expect(page.getByRole('heading', { name: `Descartado de ${LOT_ID}` })).toBeVisible();
  await expect(page.locator('[data-document-kind="discard"]')).toHaveText('Plantas o material descartado');
  await expect(page.locator('[data-discard-fact="discarded"]')).toContainText('2026-12-01');
  await expect(page.locator('[data-discard-fact="reason"]')).toContainText(REASON);
  await expect(page.locator('[data-discard-fact="material"]')).toContainText('Plantas enteras');
  await expect(page.locator('[data-discard-fact="weightHow"]')).toContainText('Pesado');
  await expect(page.locator('[data-discard-fact="method"]')).toContainText(METHOD);
  await expect(page.locator('[data-document-facts]')).not.toContainText('Discard date:');
  await expect(page.locator('body')).toContainText('Peso descartado, en gramos: 3.400 g');
  await shot('4-discard-page');

  // 5. The lot's chain lists it, named as a discard.
  await page.goto(`/record/${lotId}?lang=es`);
  const down = page.locator(`[data-chain-view] [data-chain-step="${discardId}"]`);
  await expect(down).toContainText(`Descartado de ${LOT_ID}`);
  await expect(down).toContainText('Plantas o material descartado');
  await shot('5-lot-chain');

  // 6. A grow batch offers it too; the discard's own page does not, and nor does a form opened from it.
  const batchId = await sealKind(page, 'grow-batch', 'TC-2026-07');
  await page.goto(`/record/${batchId}?lang=es`);
  await expect(page.locator('[data-chain-discard]')).toBeVisible();
  await page.goto(`/record/${discardId}?lang=es`);
  await expect(page.locator('[data-chain-discard]')).toHaveCount(0);
  await page.goto(`/documents/new?for=discard&about=${discardId}&lang=es`);
  await expect(page.getByRole('heading', { name: 'Sellar un documento' })).toBeVisible();
  await expect(page.locator('[data-discard-guide]')).toHaveCount(0);
  await expect(page.locator('[data-discard-fields]')).toHaveCount(0);

  // Nothing typed reached the registry.
  for (const t of [LOT_ID, HELD_BY, REASON, METHOD, 'acta']) for (const s of seen) expect(s).not.toContain(t);
  expectNoErrors(errors);
});

test('the discard form in English', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watch(page);
  await standIn(page);
  const lotId = await sealKind(page, 'harvest-lot', 'L-EN-1');
  await page.goto(`/documents/new?for=discard&about=${lotId}&lang=en`);
  const guide = page.locator('[data-discard-guide]');
  await expect(guide).toContainText('Discarded from lot L-EN-1');
  await expect(guide).toContainText('It doesn’t notify or report anything to anyone.');
  await expect(page.getByLabel('Plants discarded', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Weight discarded, in grams', { exact: true })).toBeVisible();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/6-discard-form-en.png`, fullPage: true });
  expectNoErrors(errors);
});
