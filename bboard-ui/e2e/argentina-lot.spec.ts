// A harvest lot the way an Argentine hemp licensee keeps one (ARICCAME Res. 69/2026), in Spanish
// on a phone, against the stand-in registry (docs/document-chain.md, "License number, lot IDs used
// twice, and transfer documents"):
//   - the lot ID box shows the shape Anexo V art. 5 recommends, and the license number (arts. 6
//     and 12) is sealed under the fold and read back on the lot's page;
//   - a second lot typed with the same ID (spaces and case aside) brings a warning naming the
//     first one; a different ID, or a part of a split lot (-A), does not; sealing is never stopped;
//   - from the lot's page, "Sellar un documento de traslado o venta de este lote" opens the
//     document form about the lot, typed as transport, with the Anexo I art. 53 note; the document sealed
//     shows in the lot's chain.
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
const LOT_ID = 'LCH-000123-2026-0008';
const LICENCE = 'LCH-000123 (prueba)';
const HELD_BY = 'Titular E2E (datos de prueba)';
const SHOTS = process.env.AR_LOT_SHOTS;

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

/** The records this browser keeps on this device only, by id. */
const keptIds = (page: Page) =>
  page.evaluate((holder) => {
    const kept = JSON.parse(localStorage.getItem('veilcore.device-only.v1') ?? '{}') as Record<string, object>;
    return Object.keys(kept[holder] ?? {});
  }, HOLDER);

/** Seal the document on screen, kept on this device only, and give its id. */
const sealOnDevice = async (page: Page): Promise<string> => {
  const before = await keptIds(page);
  await page.getByRole('button', { name: 'Sellarlo' }).click();
  await expect(page.locator('[data-device-only-backup-step]')).toBeVisible();
  const id = (await keptIds(page)).find((x) => !before.includes(x)) ?? '';
  expect(id).toMatch(/^VEIL-[0-9A-F]+$/);
  return id;
};

const keepHere = (page: Page) =>
  page.getByLabel('Guardar este registro solo en este dispositivo y en mi copia de seguridad').check();

/** Start a harvest lot with a file and one number, and type its ID. */
const startLot = async (page: Page, id: string, file: string) => {
  await page.goto('/documents/new?lang=es');
  await expect(page.getByRole('heading', { name: 'Sellar un documento' })).toBeVisible();
  await page.locator('[data-chain-start-kind="harvest-lot"]').click();
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: file, mimeType: 'text/plain', buffer: Buffer.from(`${file} ${Date.now()}\n`) });
  await page.locator('[data-chain-numbers] input[data-slot="0"]').fill('118');
  await page.locator('input[data-chain-reference]').fill(id);
};

test('a lot with its license number, a lot ID used twice, and a transfer document for the lot', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  const seen = await standIn(page);
  const shot = async (name: string) => {
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
  };

  // 1. The first lot: the ID box says what shape Argentina recommends; the license goes under the fold.
  await startLot(page, LOT_ID, 'ficha lote 0008.txt');
  const idBox = page.locator('[data-document-new] .MuiFormControl-root', {
    has: page.locator('input[data-chain-reference]'),
  });
  await expect(idBox).toContainText('El mismo identificador que en su sistema de trazabilidad.');
  // The hemp rules are not every grower's: under Details, one tap away, right under the ID.
  const rules = page.locator('[data-lot-id-rules]');
  await expect(rules.getByText('Si tiene licencia de cáñamo, la Res. ARICCAME 69/2026')).toBeHidden();
  await expect(rules.locator('[data-details-toggle="lot-id"]')).toHaveText(
    'Reglas del identificador de lote (Argentina)',
  );
  await rules.locator('[data-details-toggle="lot-id"]').click();
  await expect(rules).toContainText('Si tiene licencia de cáñamo, la Res. ARICCAME 69/2026 (Anexo V, art. 5)');
  await expect(rules).toContainText('Las normas del REPROCANN no fijan un formato');
  await expect(rules).toContainText('LCH-000123-2026-0008');
  await expect(rules.getByText('LCH-000123-2026-0008')).toBeVisible();
  await expect(page.locator('[data-lot-id-reused]')).toHaveCount(0);
  await expect(page.locator('input[data-chain-license]')).toHaveCount(0);
  await expect(page.locator('[data-chain-more-toggle]')).toHaveText(
    'Fecha de cosecha, forma del producto, número de licencia, integración o fraccionamiento (opcional)',
  );
  await page.locator('[data-chain-more-toggle]').click();
  await page.locator('input[data-chain-license]').fill(LICENCE);
  await page.getByLabel('En poder de').fill(HELD_BY);
  await keepHere(page);
  await shot('1-lot-form');
  const lotId = await sealOnDevice(page);

  await page.goto(`/record/${lotId}?lang=es`);
  await expect(page.getByRole('heading', { name: `Lote de cosecha ${LOT_ID}` })).toBeVisible();
  await expect(page.locator('[data-chain-fact="license"]')).toHaveText(`Número de licencia${LICENCE}`);
  await expect(page.locator('[data-document-facts]')).not.toContainText('License number:');
  await shot('2-lot-page');

  // 2. A second lot typed with the same ID: a warning that names the first; never a refusal.
  await startLot(page, ` ${LOT_ID.toLowerCase()} `, 'ficha lote 0008 bis.txt');
  const reused = page.locator('[data-lot-id-reused]');
  await expect(reused).toBeVisible();
  await expect(reused).toContainText(`Este identificador de lote ya figura en Lote de cosecha ${LOT_ID}`);
  await expect(reused).toContainText('Anexo V, art. 5');
  await expect(reused).toContainText('igual puede sellarlo');
  await shot('3-id-reused');
  // A part of a split lot keeps the lot's ID with a suffix (Anexo V art. 8): a different ID.
  await page.locator('input[data-chain-reference]').fill(`${LOT_ID}-A`);
  await expect(reused).toHaveCount(0);
  // The same ID back: the warning is not in the list of what is still needed, so it can be sealed.
  await page.locator('input[data-chain-reference]').fill(LOT_ID);
  await expect(reused).toBeVisible();
  await page.getByLabel('En poder de').fill(HELD_BY);
  await keepHere(page);
  await expect(page.locator('[data-document-needs]')).toHaveCount(0);
  const twinId = await sealOnDevice(page);
  expect(twinId).not.toBe(lotId);

  // 3. From the lot's page: a transfer document for the lot.
  await page.goto(`/record/${lotId}?lang=es`);
  const transfer = page.locator('[data-chain-transfer]');
  await expect(transfer).toHaveText('Sellar un documento de traslado o venta de este lote');
  await shot('4-lot-next');
  await transfer.click();
  await expect(page).toHaveURL(new RegExp(`/documents/new\\?for=transfer&about=${lotId}`));
  const guide = page.locator('[data-transfer-guide]');
  await expect(guide).toContainText(`Documento de traslado o venta del lote ${LOT_ID}`);
  await expect(guide).toContainText(`Revise que el documento mismo indique el identificador del lote ${LOT_ID}`);
  await expect(guide).toContainText('Si tiene licencia de cáñamo, la documentación');
  await expect(guide).toContainText('Res. ARICCAME 69/2026, Anexo I, art. 53');
  await expect(guide).toContainText('Carta de Porte por TAD');
  await expect(guide).toContainText('No reemplaza la guía de traslado');
  await expect(guide).not.toContainText('tiempo real');
  // Typed as a transport document, about the lot, and kept here like the lot it names.
  await expect(page.getByRole('combobox', { name: 'Tipo' })).toHaveText('Documento de transporte o envío');
  await expect(page.getByRole('combobox', { name: 'Sobre qué es (opcional)' })).toContainText(
    `Lote de cosecha ${LOT_ID}`,
  );
  await expect(
    page.getByLabel('Guardar este registro solo en este dispositivo y en mi copia de seguridad'),
  ).toBeChecked();
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'remito 0001-00000042.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from(`%PDF-1.4 remito de prueba ${Date.now()}\n`),
    });
  await page.getByLabel('En poder de').fill(HELD_BY);
  await shot('5-transfer-form');
  const transferId = await sealOnDevice(page);

  // The lot's chain on this device now lists it, typed as transport.
  await page.goto(`/record/${lotId}?lang=es`);
  const down = page.locator(`[data-chain-view] [data-chain-step="${transferId}"]`);
  await expect(down).toContainText('remito 0001-00000042');
  await expect(down).toContainText('Documento de transporte o envío');
  await shot('6-lot-chain');

  // 4. A plain document form, not from a lot, shows no transfer note.
  await page.goto(`/documents/new?for=transfer&about=${transferId}&lang=es`);
  await expect(page.getByRole('heading', { name: 'Sellar un documento' })).toBeVisible();
  await expect(page.locator('[data-transfer-guide]')).toHaveCount(0);

  // Nothing typed reached the registry: the records are kept on this device only.
  for (const t of [LICENCE, LOT_ID, HELD_BY, 'remito']) for (const s of seen) expect(s).not.toContain(t);
  expectNoErrors(errors);
});
