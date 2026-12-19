// Before sealing, for Argentine users (Argentina audit, 17 Dec 2026), in the browser against the
// stand-in registry:
//   - the line under the seal button: sealing is consent to processing in the United States, with a
//     link to the privacy policy's Argentina section; shown to everyone, nothing to tick;
//   - the cannabis caution (Ley 23.737) on the review screen too, in Spanish, and in English on a
//     device set to an Argentine time zone; not in English elsewhere;
//   - "Step 2 of 4" is in the page's text once (the band draws it from data-step).
// All data is test data.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { REAL_REGISTRY, expectNoErrors, holdVaultKey, isolate, json, newVaultKey, startPlant, watch } from './helpers';
import { seededRecord } from './seeded-record';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

type Rec = Record<string, unknown> & { id: string };

const standIn = async (page: Page) => {
  let rows: Rec[] = [];
  await page.addInitScript((h) => {
    localStorage.setItem('veilcore.holder.v1', h);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, randomBytes(32).toString('hex'));
  await holdVaultKey(page, newVaultKey());
  await isolate(page, {
    'GET /api/records': (route) => json(route, 200, rows),
    'PUT /api/records': (route, _url, body) => {
      const ids = new Set((body as Rec[]).map((r) => r.id));
      rows = [...(body as Rec[]), ...rows.filter((r) => !ids.has(r.id))];
      return json(route, 200, { ok: true });
    },
    'PUT /api/records/dating': (route, _url, body) =>
      json(route, 200, { ok: true, dated: (body as Rec[]).map((r) => r.id) }),
    'GET /api/licenses': (route) => json(route, 200, []),
    'PUT /api/licenses': (route) => json(route, 200, { ok: true }),
    'GET /api/disclosures': (route) => json(route, 200, []),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
  });
};

const toReview = async (
  page: Page,
  w: { name: RegExp; bredBy: RegExp; more: string; species: RegExp; next: string },
  species: string,
) => {
  await startPlant(page);
  await page.getByRole('textbox', { name: w.name }).fill('Prueba AR (test data)');
  await page.getByRole('textbox', { name: w.bredBy }).fill('E2E');
  await page.getByRole('button', { name: w.more }).click();
  await page.getByRole('textbox', { name: w.species }).fill(species);
};

const ES = {
  name: /^Nombre de la planta o línea/,
  bredBy: /^Obtentor/,
  more: '+ Agregar progenitores, especie, fotos o notas',
  species: /^Especie/,
  next: 'Siguiente: revisarlo',
};
const EN = {
  name: /^Plant or line name/,
  bredBy: /^Bred by/,
  more: '+ Add parents, species, photos or notes',
  species: /^Species/,
  next: 'Next: check it',
};

test.describe('in Spanish (es-AR)', () => {
  test.use({ locale: 'es-AR', timezoneId: 'UTC' });

  test('the review says the consent line under the button, and the cannabis caution', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watch(page);
    await standIn(page);
    await page.goto('/new?lang=es');
    await toReview(page, ES, 'Cannabis sativa');
    await expect(page.locator('[data-ar-cannabis]')).toHaveCount(1);
    await page.getByRole('button', { name: ES.next }).click();
    const seal = page.getByRole('button', { name: 'Sellarlo' });
    await expect(seal).toBeVisible();
    // The caution, word for word, before the button.
    const caution = page.locator('[data-ar-cannabis]');
    await expect(caution).toHaveCount(1);
    await expect(caution.locator('[data-ar-cannabis-text]')).toHaveText(
      'En la Argentina, cultivar cannabis o guardar sus semillas sin autorización es delito (Ley 23.737), salvo dentro del REPROCANN o con una licencia. Un registro fechado es evidencia de que usted hizo este registro a más tardar en esa fecha. En un proceso penal podría usarse para demostrar cuándo tuvo la planta o las semillas. Selle solo lo que tenga autorizado.',
    );
    // The consent line, right under the button, read with it, linking to the policy's section.
    const consent = page.locator('[data-seal-consent]');
    await expect(consent).toHaveText(
      'Al sellar, acepta que sus datos se traten en los Estados Unidos, como explica la política de privacidad.',
    );
    await expect(consent.getByRole('link', { name: 'política de privacidad' })).toHaveAttribute(
      'href',
      '/privacy#argentina',
    );
    await expect(seal).toHaveAttribute('aria-describedby', /seal-consent/);
    const [b, c] = [await seal.boundingBox(), await consent.boundingBox()];
    expect(c!.y).toBeGreaterThan(b!.y + b!.height - 1);
    // Nothing to tick: the button is the one thing to tap.
    await expect(page.locator('main input[type="checkbox"]')).toHaveCount(0);
    // "Paso 2 de 4" once in the page's text.
    const text = await page.locator('main').innerText();
    expect(text.match(/Paso 2 de 4/g)?.length).toBe(1);
    await expect(page.locator('[data-step="Paso 2 de 4"]')).toBeVisible();
    await page.screenshot({ path: 'test-results/ar-review-es.png', fullPage: true });
    expectNoErrors(errors);
  });
});

test.describe('in English on a device set to Argentina', () => {
  test.use({ locale: 'en-US', timezoneId: 'America/Argentina/Cordoba' });

  test('the cannabis caution shows, in English, on the form and the review', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watch(page);
    await standIn(page);
    await page.goto('/new?lang=en');
    await toReview(page, EN, 'Cannabis sativa');
    await expect(page.locator('[data-ar-cannabis]')).toContainText('Cannabis in Argentina: read before sealing');
    await page.getByRole('button', { name: EN.next }).click();
    await expect(page.getByRole('button', { name: 'Seal it' })).toBeVisible();
    await expect(page.locator('[data-ar-cannabis] [data-ar-cannabis-text]')).toContainText('Ley 23.737');
    await expect(page.locator('[data-seal-consent]')).toHaveText(
      'By sealing, you agree that your data is processed in the United States, as the privacy policy explains.',
    );
    expectNoErrors(errors);
  });
});

test.describe('in English elsewhere', () => {
  test.use({ locale: 'en-US', timezoneId: 'Europe/Berlin' });

  test('no cannabis caution, and the consent line still shows', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watch(page);
    await standIn(page);
    await page.goto('/new?lang=en');
    await toReview(page, EN, 'Cannabis sativa');
    await expect(page.locator('[data-ar-cannabis]')).toHaveCount(0);
    await page.getByRole('button', { name: EN.next }).click();
    await expect(page.getByRole('button', { name: 'Seal it' })).toBeVisible();
    await expect(page.locator('[data-ar-cannabis]')).toHaveCount(0);
    await expect(page.locator('[data-seal-consent] a')).toHaveAttribute('href', '/privacy#argentina');
    expectNoErrors(errors);
  });
});

// "Import records" (Home, under More) puts the file's records on VeilCore's server: the consent line
// is right by it (second review of #415).
test.describe('importing records, in Spanish', () => {
  test.use({ locale: 'es-AR', timezoneId: 'UTC' });

  test('"Importar registros" has the consent line by it', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watch(page);
    const rec = seededRecord();
    await rec.hold(page);
    await isolate(page, rec.handlers);
    await page.goto('/records?lang=es');
    await page.getByRole('button', { name: 'Más', exact: true }).click();
    const box = page.locator('[data-import-records]');
    await expect(box.getByRole('button', { name: 'Importar registros' })).toBeVisible();
    await expect(box.locator('[data-seal-consent]')).toHaveText(
      'Al importar, acepta que estos registros se traten en los Estados Unidos, como explica la política de privacidad.',
    );
    await expect(box.getByRole('button', { name: 'Importar registros' })).toHaveAttribute(
      'aria-describedby',
      'seal-consent-import',
    );
    expectNoErrors(errors);
  });
});
