// When Midnight can't be reached (the plan for losing the current provider:
// docs/ops/own-midnight-endpoints.md, part 2). Nothing is lost: records are saved and still get
// their Bitcoin and timestamp dates, and the Midnight date is added later. The site says so,
// calmly, with no raw error, and sends nothing to Midnight meanwhile.
//
// Here the fee service answers as it does when it has heard nothing from Midnight for half an
// hour (sponsor/src/wallet.ts syncStalled), and the indexer answers as VeilCore's relay does when
// its upstream fails (502, sponsor/src/indexer-relay.ts). The e2e build reads Preview's public
// indexer and names a stand-in fee service (package.json e2e:build).
// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { expect, test, type Page, type Route } from '@playwright/test';
import { REAL_REGISTRY, expectNoErrors, isolate, json, startPlant, watch } from './helpers';

test.skip(REAL_REGISTRY, 'these use the stand-in registry and fee service');

const fixture = JSON.parse(
  readFileSync(new URL('../src/veilcore/chain/fixtures/anchor-indexer.json', import.meta.url), 'utf8'),
) as { fingerprint: string; proof: Record<string, unknown> };

const INDEXER = 'https://indexer.preview.midnight.network/**';
const SPONSOR = 'http://sponsor.e2e.invalid/**';
const RECORD = `VEIL-${'4D'.repeat(16)}`;

const cors = { 'access-control-allow-origin': '*' };
/** The relay when its upstream fails: 502 with its own words (indexer-relay.ts UPSTREAM_FAILED). */
const relayDown = (route: Route) =>
  route.fulfill({
    status: 502,
    contentType: 'application/json',
    headers: cors,
    body: JSON.stringify({ errors: [{ message: 'The network indexer could not answer that.' }] }),
  });
/** The fee service when it has heard nothing from Midnight for half an hour. */
const sponsorStalled = (route: Route) =>
  route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: cors,
    body: JSON.stringify({
      synced: false,
      accepting: false,
      queueDepth: 0,
      syncStalled: true,
      anchorer: { enabled: true, everyMinutes: 5, lastRunAt: '2026-12-13T09:00:00.000Z', alert: true },
    }),
  });

const WORDS = {
  en: {
    record:
      'Midnight can’t be reached right now. Your record is saved and still gets its Bitcoin and timestamp dates; its Midnight date will be added when the connection is back.',
    statusLine: 'Paused: Midnight can’t be reached right now',
    statusNote:
      'Records are still saved and still get their Bitcoin and timestamp dates; their Midnight dates will be added when the connection is back. Nothing is lost.',
    name: 'Plant or line name',
    bredBy: 'Bred by',
    next: 'Next: check it',
    seal: 'Seal it',
    go: 'Next',
  },
  es: {
    record:
      'No se puede conectar con Midnight en este momento. Su registro está guardado y sigue recibiendo sus fechas de Bitcoin y del servicio de sellado de tiempo; su fecha en Midnight se agregará cuando vuelva la conexión.',
    statusLine: 'En pausa: no se puede conectar con Midnight en este momento',
    statusNote:
      'Los registros se siguen guardando y siguen recibiendo sus fechas de Bitcoin y del servicio de sellado de tiempo; sus fechas en Midnight se agregarán cuando vuelva la conexión. No se pierde nada.',
    name: 'Nombre de la planta o línea',
    bredBy: 'Obtentor',
    next: 'Siguiente: revisarlo',
    seal: 'Sellarlo',
    go: 'Siguiente',
  },
} as const;

const inLanguage = (page: Page, lang: string) =>
  page.addInitScript((l) => localStorage.setItem('veilcore.lang', l), lang);

/** No raw error from the relay, the fee service or the browser anywhere on the page. */
const noRawError = async (page: Page) => {
  const text = await page.locator('body').innerText();
  expect(text).not.toMatch(
    /Received status code|status code 5\d\d|Response not successful|Failed to fetch|Blockfrost/i,
  );
};

for (const lang of ['en', 'es'] as const) {
  const w = WORDS[lang];

  test.describe(`Midnight can’t be reached (${lang})`, () => {
    test('the status page says dating on Midnight is paused, and that nothing is lost', async ({ page }) => {
      const errors = watch(page);
      await inLanguage(page, lang);
      await isolate(page);
      await page.route(SPONSOR, sponsorStalled);
      await page.goto('/status');
      await expect(page.locator('[data-status-line]')).toHaveAttribute('data-status-line', 'paused');
      await expect(page.locator('[data-status-line]')).toHaveText(w.statusLine);
      await expect(page.locator('[data-status-paused]')).toHaveText(w.statusNote);
      // Never "the last batches failed": they wait for Midnight, they didn't fail.
      await expect(page.locator('body')).not.toContainText(/last batches failed|últimos lotes fallaron/);
      await noRawError(page);
      await page.screenshot({ path: test.info().outputPath(`status-${lang}.png`), fullPage: true });
      expectNoErrors(errors);
    });

    test('sealing: saved, the record still gets its other dates, and nothing is sent to Midnight', async ({ page }) => {
      test.setTimeout(150_000);
      const errors = watch(page);
      await inLanguage(page, lang);
      await page.addInitScript(() => localStorage.setItem('veilcore.role.v1', 'breeder'));
      const rows: unknown[] = [];
      await isolate(page, {
        'GET /api/records': (route) => json(route, 200, rows),
        'PUT /api/records/dating': (route) => json(route, 200, { ok: true, dated: [] }),
        'GET /api/licenses': (route) => json(route, 200, []),
      });
      const toMidnight: string[] = [];
      await page.route(INDEXER, (route) => {
        toMidnight.push(route.request().url());
        return relayDown(route);
      });
      const toSponsor: string[] = [];
      await page.route(SPONSOR, (route) => {
        toSponsor.push(new URL(route.request().url()).pathname);
        return sponsorStalled(route);
      });
      await page.goto('/new');
      await startPlant(page);
      await page.getByLabel(w.name).fill(`Out of reach (practice) ${Date.now()}`);
      await page.getByRole('textbox', { name: w.bredBy }).fill('E2E');
      await page.getByRole('button', { name: w.next }).click();
      await page.getByRole('button', { name: w.seal }).click();
      const notice = page.locator('[data-dating-paused="midnight"]');
      await expect(notice).toHaveText(w.record);
      await expect(page.getByRole('button', { name: w.go, exact: true })).toBeEnabled();
      await expect(page.locator('[data-error]')).toHaveCount(0);
      // Only the fee service's public status was read: no date stamp was tried.
      expect(toSponsor.every((p) => p === '/sponsor/status')).toBe(true);
      expect(toMidnight).toEqual([]);
      await noRawError(page);
      await page.screenshot({ path: test.info().outputPath(`sealed-${lang}.png`), fullPage: true });
      expectNoErrors(errors);
    });

    test('a record waiting for its Midnight date says it is saved and still gets its other dates', async ({ page }) => {
      const errors = watch(page);
      await inLanguage(page, lang);
      await page.addInitScript(() => {
        localStorage.setItem('veilcore.holder.v1', 'cd'.repeat(32));
        localStorage.setItem('veilcore.role.v1', 'breeder');
      });
      await isolate(page, {
        'GET /api/records': (route) =>
          json(route, 200, [
            {
              id: RECORD,
              strainName: 'E2E Waiting Plant',
              bredBy: 'E2E',
              dateCreated: '2026-10-01',
              notes: 'Practice data.',
              loggedAt: Date.UTC(2026, 9, 10),
              licenseIds: [],
              nonce: '11'.repeat(32),
              recordFingerprint: fixture.fingerprint,
            },
          ]),
        // In a batch, its Bitcoin stamp pending, no Midnight date yet.
        [`GET /proof/${fixture.fingerprint}`]: (route) =>
          json(route, 200, { ...fixture.proof, anchors: [{ kind: 'opentimestamps', status: 'pending' }] }),
      });
      await page.route(INDEXER, relayDown);
      await page.route(SPONSOR, sponsorStalled);
      await page.goto(`/record/${RECORD}`);
      const row = page.locator('[data-status-row="Record dated"]');
      await expect(row).toContainText(w.record);
      await expect(row).toHaveAttribute('data-mark', 'wait');
      await noRawError(page);
      await page.screenshot({ path: test.info().outputPath(`record-${lang}.png`), fullPage: true });
      expectNoErrors(errors);
    });
  });
}

test('the fee service in step: none of these words, and the date stamp is tried as before', async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(() => localStorage.setItem('veilcore.role.v1', 'breeder'));
  const rows: unknown[] = [];
  await isolate(page, {
    'GET /api/records': (route) => json(route, 200, rows),
    'PUT /api/records/dating': (route) => json(route, 200, { ok: true, dated: [] }),
    'GET /api/licenses': (route) => json(route, 200, []),
  });
  // The relay fails on this one call only; the fee service says it is in step with Midnight.
  await page.route(INDEXER, relayDown);
  await page.route(SPONSOR, (route) =>
    route.request().url().endsWith('/sponsor/status')
      ? json(route, 200, { synced: true, syncStalled: false, accepting: true })
      : route.abort(),
  );
  await page.goto('/new');
  await startPlant(page);
  await page.getByLabel('Plant or line name').fill(`In reach (practice) ${Date.now()}`);
  await page.getByLabel('Bred by').fill('E2E');
  await page.getByRole('button', { name: 'Next: check it' }).click();
  await page.getByRole('button', { name: 'Seal it' }).click();
  const failed = page.locator('[data-error]');
  await expect(failed).toBeVisible({ timeout: 120_000 });
  await expect(page.locator('[data-dating-paused]')).toHaveCount(0);
  // The relay's 502 is said in plain words, never as the indexer client's own.
  expect(await failed.getAttribute('data-error')).toBe(
    'Could not reach the Midnight network or the sponsor. Nothing was sent. Try again in a few minutes.',
  );
  await expect(failed).toContainText("The key date stamp didn't go through yet. It keeps trying by itself.");
  await noRawError(page);
});
