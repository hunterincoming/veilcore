// A lot sheet (ficha de lote) for a harvest lot, the way an Argentine hemp licensee prints one
// (ARICCAME Res. 69/2026, Anexo V art. 12), in Spanish on a phone, against the stand-in registry
// (docs/document-chain.md, "A lot sheet"):
//   - a grow batch with what it was planted from and its license number, a harvest lot about it
//     a transfer document and a discard of 12 plants about the lot, and one of 3 plants about the
//     batch, all kept on this device only;
//   - the lot's page offers "Imprimir la ficha de este lote"; the sheet lists, item by item, what
//     was recorded (the license and planting origin from the batch, said as the batch's), a line
//     to fill in by hand for what wasn't, and each record's ID, proof code, check link and QR code;
//   - it says it dates the holder's own statements and replaces no document of the authorities;
//   - what is typed for the top (company, technical manager) is in no request.
// Set AR_LOT_SHOTS to a folder to keep screenshots, the printed page and an A4 PDF.
// All data is test data.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import { expect, test, type Page, type Route } from '@playwright/test';
import { buildBatch } from 'veilcore-records';
import { API, REAL_REGISTRY, expectNoErrors, holdVaultKey, isolate, json, newVaultKey, watch } from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');
test.use({ viewport: { width: 390, height: 844 } });

type Rec = Record<string, unknown> & { id: string };
const HOLDER = randomBytes(32).toString('hex');
const BATCH_ID = 'LC-2026-03';
const LOT_ID = 'LCH-000123-2026-0009';
const LICENSE = 'LCH-000123 (prueba)';
const SITE = 'Campo Norte, sector 2 (prueba)';
const VARIETY = 'Línea 7 (prueba)';
const FROM = 'Plantas madre propias (prueba)';
const MATERIAL_LOT = 'M-07 (prueba)';
const HELD_BY = 'Titular E2E (datos de prueba)';
const COMPANY = 'Cáñamo Prueba SRL (datos de prueba)';
const TECHNICAL = 'Ing. Agr. Prueba (datos de prueba)';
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
  // Every proof code is in a batch the registry reports on a Midnight test network. Midnight
  // itself is out of reach, so the sheet must say the date is the registry's report.
  await page.route('**/proof/*', async (route: Route) => {
    const fp = decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop() ?? '');
    const batch = await buildBatch([fp], 'B-20261210-LOTS');
    const anchor = {
      chain: 'midnight',
      network: 'preview',
      contractAddress: '7a'.repeat(32),
      txHash: 'c3'.repeat(32),
      blockHeight: 4243,
      anchoredAt: '2026-12-10T15:00:00.000Z',
    };
    return json(route, 200, { ...batch.proofs[fp], anchor, anchors: [{ kind: 'ledger', ...anchor }] });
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
  await page.getByLabel('En poder de').fill(HELD_BY);
  const keep = page.getByLabel('Guardar este registro solo en este dispositivo y en mi copia de seguridad');
  if (!(await keep.isChecked())) await keep.check();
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

test('a lot sheet in Spanish: what was recorded, item by item, and each record’s check link', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = watch(page);
  const seen = await standIn(page);
  const shot = async (name: string) => {
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
  };

  // 1. A grow batch: its site, variety, what it was planted from and its license number.
  await page.goto('/documents/new?lang=es');
  await page.locator('[data-chain-start-kind="grow-batch"]').click();
  await addFile(page, 'plan lote de cultivo.txt');
  await page.locator('[data-chain-numbers] input[data-slot="0"]').fill('120');
  await page.locator('input[data-chain-reference]').fill(BATCH_ID);
  await page.locator('input[data-chain-site]').fill(SITE);
  await page.locator('input[data-chain-variety]').fill(VARIETY);
  await page.locator('[data-chain-more-toggle]').click();
  await page.locator('input[data-chain-planted]').fill('2026-06-01');
  await page.getByRole('combobox', { name: 'Material de propagación' }).click();
  await page.getByRole('option', { name: 'Esquejes', exact: true }).click();
  await page.locator('input[data-chain-material-from]').fill(FROM);
  await page.locator('input[data-chain-material-lot]').fill(MATERIAL_LOT);
  await page.locator('input[data-chain-license]').fill(LICENSE);
  const batchId = await sealOnDevice(page);

  // 2. A harvest lot about the batch: its numbers, harvest date and product form.
  await page.goto(`/documents/new?kind=harvest-lot&about=${batchId}&lang=es`);
  await expect(page.locator('input[data-chain-reference]')).toBeVisible();
  await addFile(page, 'ficha lote 0009.txt');
  const numbers = page.locator('[data-chain-numbers]');
  await numbers.locator('input[data-slot="0"]').fill('118');
  // As an Argentine writes it: the dot groups thousands.
  await numbers.locator('input[data-slot="1"]').fill('51.200');
  await numbers.locator('input[data-slot="2"]').fill('12.500');
  await page.locator('input[data-chain-reference]').fill(LOT_ID);
  await page.locator('[data-chain-more-toggle]').click();
  await page.locator('input[data-chain-harvested]').fill('2026-09-08');
  await page.getByRole('combobox', { name: 'Forma del producto' }).click();
  await page.getByRole('option', { name: 'Flor seca', exact: true }).click();
  const lotId = await sealOnDevice(page);

  // 3. A transfer document about the lot (from the lot's page, #354).
  await page.goto(`/documents/new?for=transfer&about=${lotId}&lang=es`);
  await expect(page.locator('[data-transfer-guide]')).toBeVisible();
  await addFile(page, 'remito 0001-00000077.txt');
  const transferId = await sealOnDevice(page);

  // 3b. Plants discarded from the lot (from the lot's page, #369): the sheet adds them up (12.15).
  await page.goto(`/documents/new?for=discard&about=${lotId}&lang=es`);
  await expect(page.locator('[data-discard-guide]')).toBeVisible();
  await addFile(page, 'acta de inutilizacion 0009.txt');
  await page.locator('[data-discard-numbers] input[data-slot="0"]').fill('12');
  await page.locator('[data-discard-numbers] input[data-slot="1"]').fill('3.400');
  await page.locator('input[data-discard-date]').fill('2026-09-20');
  await page.locator('input[data-discard-reason]').fill('Hongos (prueba)');
  const discardId = await sealOnDevice(page);
  // And 3 plants discarded while growing, against the grow batch: a subtotal of its own (12.15).
  await page.goto(`/documents/new?for=discard&about=${batchId}&lang=es`);
  await expect(page.locator('[data-discard-guide]')).toBeVisible();
  await addFile(page, 'acta de inutilizacion LC-2026-03.txt');
  await page.locator('[data-discard-numbers] input[data-slot="0"]').fill('3');
  await page.locator('input[data-discard-date]').fill('2026-07-01');
  await page.locator('input[data-discard-reason]').fill('Plantas macho (prueba)');
  const batchDiscardId = await sealOnDevice(page);

  // 4. From the lot's page: the way in, under the transfer document's.
  await page.goto(`/record/${lotId}?lang=es`);
  const open = page.locator('[data-chain-lot-sheet]');
  await expect(open).toHaveText('Imprimir la ficha de este lote');
  if (SHOTS) await page.locator('[data-chain-view]').screenshot({ path: `${SHOTS}/1-lot-chain.png` });
  await open.click();
  await expect(page).toHaveURL(new RegExp(`/record/${lotId}/lot-sheet`));
  await expect(page.getByRole('heading', { name: 'Ficha de lote', level: 1 })).toBeVisible();
  await expect(page.locator('[data-lot-sheet-form]')).toContainText('no se guarda ni se envía');
  await page.getByLabel('Razón social').fill(COMPANY);
  await page.getByLabel('Responsable Técnico').fill(TECHNICAL);
  await shot('2-sheet-form');
  await page.locator('[data-lot-sheet-make]').click();
  const sheet = page.locator(`[data-lot-sheet="${lotId}"]`);
  await expect(sheet).toBeVisible({ timeout: 30_000 });

  // 5. Item by item, after Anexo V art. 12.
  const item = (n: number) => sheet.locator(`[data-sheet-item="12.${n}"]`);
  await expect(sheet.locator('[data-lot-sheet-lot]')).toHaveText(`Lote ${LOT_ID}`);
  // The model is the hemp licensees'; for an association the sheet is supporting material.
  await expect(sheet.locator('[data-lot-sheet-rule]')).toContainText(
    'Para quien tiene licencia de cáñamo (Res. ARICCAME 69/2026): armada según la ficha de lote orientativa del Anexo V, art. 12',
  );
  await expect(sheet.locator('[data-lot-sheet-rule]')).toContainText('Para una asociación del REPROCANN');
  await expect(sheet.locator('[data-lot-sheet-statement]')).toContainText('nadie comprobó lo que dice');
  await expect(item(1)).toContainText(COMPANY);
  await expect(item(4)).toContainText(TECHNICAL);
  await expect(item(2)).toHaveAttribute('data-sheet-empty', '');
  await expect(item(6)).toContainText(`${LICENSE} (según Lote de cultivo ${BATCH_ID})`);
  await expect(item(7)).toContainText(LOT_ID);
  await expect(item(8)).toContainText(`${SITE} (según Lote de cultivo ${BATCH_ID})`);
  await expect(item(10)).toContainText(`${VARIETY} (según Lote de cultivo ${BATCH_ID})`);
  await expect(item(11)).toContainText('Material de propagación: Esquejes');
  await expect(item(11)).toContainText(`Origen del material de propagación: ${FROM}`);
  await expect(item(11)).toContainText(`Lote o estampilla del material de propagación: ${MATERIAL_LOT}`);
  await expect(item(12)).toContainText('01/06/2026');
  await expect(item(13)).toContainText('08/09/2026');
  await expect(item(14)).toContainText('118');
  await expect(item(16)).toContainText('51.200 g');
  await expect(item(16)).toContainText('12.500 g');
  await expect(item(15)).toContainText('De los registros de descarte de este lote: 12');
  await expect(item(15)).toContainText(`(ID VeilCore ${discardId})`);
  await expect(item(15)).toContainText(`De los registros de descarte de su lote de cultivo ${BATCH_ID}: 3`);
  await expect(item(15)).toContainText(`(ID VeilCore ${batchDiscardId}) (según Lote de cultivo ${BATCH_ID})`);
  await expect(item(19)).toContainText(`(ID VeilCore ${transferId})`);
  await expect(item(21)).toContainText('Forma del producto: Flor seca');
  for (const n of [9, 17, 18, 20]) await expect(item(n)).toHaveAttribute('data-sheet-empty', '');

  // 6. Each record: the lot, its batch, the transfer document and the discard, with ID, proof code, link and QR.
  for (const id of [lotId, batchId, transferId, discardId, batchDiscardId]) {
    const block = sheet.locator(`[data-pack-item="${id}"]`);
    await expect(block).toContainText(`ID VeilCore ${id}`);
    await expect(block).toContainText('Se guarda solo en el dispositivo de quien lo selló.');
    await expect(block.locator('[data-check-link]')).toHaveAttribute(
      'href',
      new RegExp(`/verify/${id}\\?lang=es&fp=[0-9a-f]{64}$`),
    );
    await expect(block.locator('[data-pack-qr]')).toHaveCount(1);
    // Midnight is out of reach here: the registry's report, never "checked".
    await expect(block).toContainText('según informa el servidor de registros de VeilCore');
  }
  await expect(sheet.locator(`[data-pack-item="${lotId}"]`)).toContainText('Este lote');
  await expect(sheet.locator(`[data-pack-item="${transferId}"]`)).toContainText('Documento de traslado o venta');
  await expect(sheet.locator(`[data-pack-item="${discardId}"]`)).toContainText('Plantas o material descartado');
  await expect(sheet.locator('[data-lot-sheet-not]')).toContainText(
    'No reemplaza los registros del lote, las guías de traslado',
  );
  await expect(sheet).not.toContainText('tiempo real');
  // An association is named only where the sheet says what applies to one (the rule line and the
  // top heading), never in the pack's own wording.
  await expect(sheet.locator('[data-lot-sheet-section="who"] h2')).toHaveText('Licenciataria o asociación');
  for (const part of ['[data-lot-sheet-section="lot"]', '[data-lot-sheet-section="records"]', '[data-lot-sheet-not]'])
    await expect(sheet.locator(part)).not.toContainText('asociación');
  await shot('3-sheet-screen');

  // 7. On paper: the hand-fill lines, not the on-screen notes; nothing of the app around it.
  await page.emulateMedia({ media: 'print' });
  await expect(item(17).locator('[data-by-hand]')).toBeHidden();
  await expect(item(17).locator('.print-only')).toBeVisible();
  await expect(page.locator('[data-lot-sheet-form]')).toBeHidden();
  if (SHOTS) {
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.screenshot({ path: `${SHOTS}/4-sheet-print-794.png`, fullPage: true });
    await page.pdf({ path: `${SHOTS}/ficha-de-lote.pdf`, format: 'A4', printBackground: true });
    await page.setViewportSize({ width: 390, height: 844 });
  }
  await page.emulateMedia({ media: 'screen' });

  // Nothing typed reached the registry: the records are kept here, and the sheet's top is never sent.
  for (const t of [COMPANY, TECHNICAL, LICENSE, LOT_ID, SITE, FROM, HELD_BY])
    for (const s of seen) expect(s).not.toContain(t);
  expectNoErrors(errors);
});

// A lot replaced by a correction, its sheet opened by the old address (a bookmark, a link kept from
// before): no sheet is made of the replaced version, which would read as current; the page says
// so and points to the latest version's sheet. With the correction not in this browser, it says
// that and makes no sheet. The correction is marked straight in this browser's store, as a
// correction made on another device and restored here would leave it.
test('a replaced lot’s sheet, by its old address: a notice and the latest version’s sheet', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = watch(page);
  await standIn(page);
  const seal = async (ref: string, kind = 'harvest-lot') => {
    await page.goto(`/documents/new?kind=${kind}&lang=es`);
    await expect(page.locator('input[data-chain-reference]')).toBeVisible();
    await addFile(page, `ficha ${ref}.txt`);
    await page.locator('[data-chain-numbers] input[data-slot="0"]').fill('40');
    await page.locator('input[data-chain-reference]').fill(ref);
    return sealOnDevice(page);
  };
  const oldId = await seal('LCH-000123-2026-0020');
  const newId = await seal('LCH-000123-2026-0020 (corregido)');
  const replace = (by: string, id = oldId) =>
    page.evaluate(
      ([holder, id, by]) => {
        const kept = JSON.parse(localStorage.getItem('veilcore.device-only.v1') ?? '{}') as Record<
          string,
          Record<string, object>
        >;
        kept[holder][id] = { ...kept[holder][id], supersededBy: by };
        localStorage.setItem('veilcore.device-only.v1', JSON.stringify(kept));
      },
      [HOLDER, id, by],
    );
  await replace(newId);

  for (const lang of ['es', 'en'] as const) {
    await page.goto(`/record/${oldId}/lot-sheet?lang=${lang}`);
    const notice = page.locator(`[data-lot-sheet-replaced="${newId}"]`);
    await expect(notice).toContainText(
      lang === 'es'
        ? 'Este lote fue reemplazado por una corrección. La ficha se hace solo con la última versión de un lote'
        : 'This lot was replaced by a correction. A sheet is made only from a lot’s latest version',
    );
    await expect(page.locator('[data-lot-sheet-make]')).toHaveCount(0);
    await expect(page.locator('[data-lot-sheet-none]')).toHaveCount(0);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/6-replaced-${lang}.png`, fullPage: true });
  }
  await page.locator('[data-lot-sheet-latest]').click();
  await expect(page).toHaveURL(new RegExp(`/record/${newId}/lot-sheet`));
  await expect(page.locator('[data-lot-sheet-replaced]')).toHaveCount(0);
  await page.locator('[data-lot-sheet-make]').click();
  await expect(page.locator(`[data-lot-sheet="${newId}"] [data-sheet-item="12.7"]`)).toContainText('(corregido)');

  // The correction not in this browser: no sheet of the replaced version, and no link to follow.
  await replace('VEIL-0000000000000000');
  await page.goto(`/record/${oldId}/lot-sheet?lang=es`);
  await expect(page.locator('[data-lot-sheet-replaced=""]')).toContainText(
    'Este lote fue reemplazado por una corrección, y su última versión no se encuentra en este navegador, así que no se hace su ficha.',
  );
  await expect(page.locator('[data-lot-sheet-latest]')).toHaveCount(0);
  await expect(page.locator('[data-lot-sheet-make]')).toHaveCount(0);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/7-replaced-not-here-es.png`, fullPage: true });

  // A replaced record that isn't a harvest lot: the page's usual "not a harvest lot" notice.
  const batchId = await seal('LC-2026-20', 'grow-batch');
  await replace(newId, batchId);
  await page.goto(`/record/${batchId}/lot-sheet?lang=es`);
  await expect(page.locator('[data-lot-sheet-none]')).toBeVisible();
  await expect(page.locator('[data-lot-sheet-replaced]')).toHaveCount(0);
  expectNoErrors(errors);
});
