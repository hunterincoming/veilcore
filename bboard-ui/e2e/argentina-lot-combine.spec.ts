// Harvest lots combined from other lots, and a part of a split lot, the way an Argentine hemp
// licensee records them (ARICCAME Res. 69/2026, Anexo I, arts. 82 and 83; Anexo V, arts. 8 and 9), in
// Spanish on a phone, against the stand-in registry (docs/document-chain.md, "Combined and split
// lots"):
//   - the choice is under the lot form's fold, which names it; with too few lots of origin picked
//     under "Sobre qué es" the form says what is missing and doesn't seal;
//   - a combined lot seals its lots of origin's IDs on one line, shown on its page and on its lot sheet;
//   - a part of a split lot is offered its lot's ID with the next free suffix (-A), and shows
//     "Fracción del lote …" on its page, on a check page opened from its link, and on its lot sheet.
// The records are kept on this device only: no lot ID reaches the registry. All data is test data.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { API, REAL_REGISTRY, expectNoErrors, holdVaultKey, isolate, json, newVaultKey, watch } from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');
test.use({ viewport: { width: 390, height: 844 } });

type Rec = Record<string, unknown> & { id: string };
const HOLDER = randomBytes(32).toString('hex');
const LOT_A = 'LCH-000123-2026-0010';
const LOT_B = 'LCH-000123-2026-0011';
const LOT_NEW = 'LCH-000123-2026-0012';
const HELD_BY = 'Titular E2E (datos de prueba)';
const SHOTS = process.env.AR_LOT_SHOTS;

const handlers = {
  'GET /api/records': (route) => json(route, 200, []),
  'PUT /api/records': (route) => json(route, 200, { ok: true }),
  'PUT /api/records/dating': (route, _url, body) =>
    json(route, 200, { ok: true, dated: (body as Rec[]).map((r) => r.id) }),
  'GET /api/licenses': (route) => json(route, 200, []),
  'PUT /api/licenses': (route) => json(route, 200, { ok: true }),
  'GET /api/disclosures': (route) => json(route, 200, []),
  'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
} satisfies Parameters<typeof isolate>[1];

const keptIds = (page: Page) =>
  page.evaluate((holder) => {
    const kept = JSON.parse(localStorage.getItem('veilcore.device-only.v1') ?? '{}') as Record<string, object>;
    return Object.keys(kept[holder] ?? {});
  }, HOLDER);

/** Seal the lot on screen, kept on this device only, and give its id. */
const sealOnDevice = async (page: Page): Promise<string> => {
  const before = await keptIds(page);
  await page.getByLabel('En poder de').fill(HELD_BY);
  const keep = page.getByLabel('Guardar este registro solo en este dispositivo y en mi copia de seguridad');
  if (!(await keep.isChecked())) await keep.check();
  await expect(page.locator('[data-document-needs]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Sellarlo' }).click();
  await expect(page.locator('[data-device-only-backup-step]')).toBeVisible();
  const id = (await keptIds(page)).find((x) => !before.includes(x)) ?? '';
  expect(id).toMatch(/^VEIL-[0-9A-F]+$/);
  return id;
};

const startLot = async (page: Page, file: string) => {
  await page.goto('/documents/new?lang=es');
  await page.locator('[data-chain-start-kind="harvest-lot"]').click();
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: file, mimeType: 'text/plain', buffer: Buffer.from(`${file} ${Date.now()}\n`) });
  await page.locator('[data-chain-numbers] input[data-slot="0"]').fill('50');
  // Kept here first: a record kept on this device only can be picked only for one kept here too.
  await page.getByLabel('Guardar este registro solo en este dispositivo y en mi copia de seguridad').check();
};

const pickAbout = async (page: Page, names: string[]) => {
  // A lot names its grow batch, or, combined or split, the lots it came from.
  await page.getByRole('combobox', { name: /(Del lote de cultivo|Lotes de origen) \(opcional\)/ }).click();
  for (const n of names) await page.getByRole('option', { name: new RegExp(`Lote de cosecha ${n}`) }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
};

const formedAs = async (page: Page, option: string) => {
  await page.getByRole('combobox', { name: 'Integración o fraccionamiento' }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
};

test('a lot combined from two lots and a part of a split lot, each naming its lots of origin', async ({
  page,
  context,
  browser,
}) => {
  test.setTimeout(300_000);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const errors = watch(page);
  const seen: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).origin === new URL(API).origin) seen.push(`${r.url()}\n${r.postData() ?? ''}`);
  });
  await page.addInitScript((h) => {
    localStorage.setItem('veilcore.holder.v1', h);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, HOLDER);
  await holdVaultKey(page, newVaultKey());
  await isolate(page, handlers);
  const shot = async (name: string) => {
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
  };

  // Two lots straight from a harvest.
  for (const id of [LOT_A, LOT_B]) {
    await startLot(page, `ficha ${id}.txt`);
    await page.locator('input[data-chain-reference]').fill(id);
    await sealOnDevice(page);
  }

  // 1. A combined lot: the choice is under the fold, and the fold names it.
  await startLot(page, `ficha ${LOT_NEW}.txt`);
  await page.locator('input[data-chain-reference]').fill(LOT_NEW);
  await expect(page.locator('[data-chain-more-toggle]')).toHaveText(
    'Fecha de cosecha, forma del producto, número de licencia, integración o fraccionamiento (opcional)',
  );
  await expect(page.locator('[data-chain-formed]')).toHaveCount(0);
  await page.locator('[data-chain-more-toggle]').click();
  await formedAs(page, 'Integrado a partir de otros lotes');
  const formField = page.locator('.MuiFormControl-root', { has: page.locator('input[data-chain-formed]') });
  await expect(formField).toContainText('Anexo I, art. 83; Anexo V, art. 9');
  await expect(formField).toContainText('Si tiene licencia de cáñamo');
  await expect(formField).toContainText('Las normas del REPROCANN no fijan un procedimiento');
  // Nothing picked yet: what is missing is said, and sealing waits.
  await expect(page.locator('[data-chain-formed-line="missing"]')).toContainText('al menos dos lotes de origen');
  await expect(page.locator('[data-document-needs]')).toContainText('al menos dos lotes de origen');
  await pickAbout(page, [LOT_A]);
  await expect(page.locator('[data-chain-formed-line="missing"]')).toBeVisible();
  await pickAbout(page, [LOT_B]);
  await expect(page.locator('[data-chain-formed-line="ok"]')).toHaveText(
    `Se sella en las notas como: integrado a partir de los lotes ${LOT_A}, ${LOT_B}.`,
  );
  await shot('1-combined-form');
  if (SHOTS) await page.locator('[data-chain-more]').screenshot({ path: `${SHOTS}/1b-combined-fold.png` });
  const combinedId = await sealOnDevice(page);
  await page.goto(`/record/${combinedId}?lang=es`);
  await expect(page.locator('[data-chain-fact="combinedFrom"]')).toHaveText(
    `Integrado a partir de los lotes${LOT_A}, ${LOT_B}`,
  );
  await expect(page.locator('[data-document-facts]')).not.toContainText('Combined from lots:');
  await shot('2-combined-page');
  if (SHOTS) await page.locator('[data-document-facts]').screenshot({ path: `${SHOTS}/2b-combined-facts.png` });

  // Its lot sheet: item 12.7 names both, and both lots are listed with their links.
  await page.goto(`/record/${combinedId}/lot-sheet?lang=es`);
  await page.locator('[data-lot-sheet-make]').click();
  const sheet = page.locator(`[data-lot-sheet="${combinedId}"]`);
  await expect(sheet.locator('[data-sheet-item="12.7"]')).toContainText(
    `Integrado a partir de los lotes ${LOT_A}, ${LOT_B}`,
  );
  // No bare Anexo citation on the line: the sheet's rule line says whom the hemp rules bind.
  await expect(sheet.locator('[data-sheet-item="12.7"]')).not.toContainText('Anexo');
  await expect(sheet.locator('[data-role="origin-lot"]')).toHaveCount(2);
  await expect(sheet.locator('[data-role="origin-lot"]').first()).toContainText('Lote de origen');

  // 2. A part of a split lot: its lot's ID with the next free suffix, offered in one tap.
  await startLot(page, `ficha ${LOT_A}-A.txt`);
  await page.locator('[data-chain-more-toggle]').click();
  await formedAs(page, 'Fracción de un lote dividido');
  await expect(page.locator('[data-document-needs]')).toContainText('el lote del que proviene');
  await pickAbout(page, [LOT_A]);
  const useId = page.locator(`[data-chain-split-id="${LOT_A}-A"]`);
  await expect(useId).toHaveText(`Usar ${LOT_A}-A como identificador de este lote`);
  await useId.click();
  await expect(page.locator('input[data-chain-reference]')).toHaveValue(`${LOT_A}-A`);
  await expect(useId).toHaveCount(0);
  await expect(page.locator('[data-lot-id-reused]')).toHaveCount(0);
  await expect(page.locator('[data-chain-formed-line="ok"]')).toHaveText(
    `Se sella en las notas como: fracción del lote ${LOT_A}.`,
  );
  await shot('3-split-form');
  if (SHOTS) await page.locator('[data-chain-more]').screenshot({ path: `${SHOTS}/3b-split-fold.png` });
  const partId = await sealOnDevice(page);
  await page.goto(`/record/${partId}?lang=es`);
  await expect(page.locator('[data-chain-fact="splitFrom"]')).toHaveText(`Fracción del lote${LOT_A}`);
  await page
    .locator('[data-document-share]')
    .getByRole('button', { name: 'Copiar enlace: demuestra que tenía este archivo' })
    .click();
  await expect(page.locator('[data-document-share]').getByText('Copiado.')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/\/check-document\?lang=es#d=/);

  // A stranger's check page, from the link alone: the lot it is a part of, as the holder's statement.
  const other = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const stranger = await other.newPage();
  await isolate(stranger, {
    'GET /verify/:record': (route) => json(route, 404, { found: false }),
  });
  await stranger.goto(link.replace(/^https?:\/\/[^/]+/, ''));
  await expect(stranger.getByRole('heading', { name: 'Comprobar un documento' })).toBeVisible();
  await expect(stranger.locator('[data-chain-fact="splitFrom"]')).toHaveText(`Fracción del lote${LOT_A}`);
  if (SHOTS) await stranger.screenshot({ path: `${SHOTS}/4-split-check.png`, fullPage: true });
  await other.close();

  // Its lot sheet: item 12.7 says which lot it is a part of.
  await page.goto(`/record/${partId}/lot-sheet?lang=es`);
  await page.locator('[data-lot-sheet-make]').click();
  await expect(page.locator(`[data-lot-sheet="${partId}"] [data-sheet-item="12.7"]`)).toContainText(
    `Fracción del lote ${LOT_A}`,
  );
  await shot('5-split-sheet');
  // Kept on this device only: no lot ID reached the registry.
  for (const t of [LOT_A, LOT_B, LOT_NEW, HELD_BY]) for (const s of seen) expect(s).not.toContain(t);
  expectNoErrors(errors);
});
