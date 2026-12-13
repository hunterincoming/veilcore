// When dating on Midnight is paused (the plan for losing the current provider:
// docs/ops/own-midnight-endpoints.md, part 2). Nothing is lost: records are saved, and their dates
// are added when dating resumes. The site says so, calmly, with no raw error and without saying
// whose the pause is or promising any date, and sends nothing to Midnight meanwhile.
//
// Here the fee service answers as it does when it has heard nothing from Midnight for half an
// hour (sponsor/src/wallet.ts syncStalled), and the indexer answers as VeilCore's relay does when
// its upstream fails (502, sponsor/src/indexer-relay.ts). The e2e build reads Preview's public
// indexer and names a stand-in fee service (package.json e2e:build).
// SPDX-License-Identifier: Apache-2.0
import { expect, test, type Page, type Route } from '@playwright/test';
import { REAL_REGISTRY, expectNoErrors, holdVaultKey, isolate, json, newVaultKey, startPlant, watch } from './helpers';
import { seededRecord } from './seeded-record';

test.skip(REAL_REGISTRY, 'these use the stand-in registry and fee service');

const INDEXER = 'https://indexer.preview.midnight.network/**';
const SPONSOR = 'http://sponsor.e2e.invalid/**';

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
      'Dating on Midnight is paused right now. Your record is saved and nothing is lost; its dates are added when dating resumes.',
    action:
      'Dating on Midnight is paused right now, so this is paused too. Nothing was sent and nothing is lost; you can do this once dating resumes.',
    relay:
      'Sending to Midnight from this page is paused right now. Nothing was sent and nothing is lost; you can try again shortly.',
    statusLine: 'Dating on Midnight is paused right now',
    statusNote: 'Records are still saved and nothing is lost; their dates are added when dating resumes.',
    name: 'Plant or line name',
    bredBy: 'Bred by',
    next: 'Next: check it',
    seal: 'Seal it',
    go: 'Next',
  },
  es: {
    record:
      'El fechado en Midnight está en pausa en este momento. Su registro está guardado y no se pierde nada; sus fechas se agregarán cuando se reanude el fechado.',
    action:
      'El fechado en Midnight está en pausa en este momento, así que esto también. No se envió nada y no se pierde nada; podrá hacerlo cuando se reanude el fechado.',
    relay:
      'El envío a Midnight desde esta página está en pausa en este momento. No se envió nada y no se pierde nada; podrá volver a intentarlo en breve.',
    statusLine: 'El fechado en Midnight está en pausa en este momento',
    statusNote:
      'Los registros se siguen guardando y no se pierde nada; sus fechas se agregarán cuando se reanude el fechado.',
    name: 'Nombre de la planta o línea',
    bredBy: 'Obtentor',
    next: 'Siguiente: revisarlo',
    seal: 'Sellarlo',
    go: 'Siguiente',
  },
} as const;

/**
 * Whose word paused it. 'fee': the fee service says it is stalled. 'relay': only the read relay
 * says its upstream is down, and the fee service is in step. The e2e build reads Preview's public
 * indexer, not a relay, so the relay's word is the one this site's tabs share
 * (veilcore/chain/midnight-reach.ts REACH_SHARED_KEY), as another tab would have left it.
 */
type By = 'fee' | 'relay';
const pausedBy = async (page: Page, by: By, onSponsor?: (path: string) => void) => {
  await page.route(SPONSOR, (route) => {
    onSponsor?.(new URL(route.request().url()).pathname);
    return by === 'fee' ? sponsorStalled(route) : json(route, 200, { synced: true, syncStalled: false });
  });
  if (by === 'relay')
    await page.addInitScript(() => {
      const now = Date.now();
      localStorage.setItem(
        'veilcore.midnight-reach.v1',
        JSON.stringify({
          at: now,
          sponsor: { reach: 'ok', definiteAt: now },
          relay: { reach: 'unreachable', definiteAt: now },
        }),
      );
    });
};

const inLanguage = (page: Page, lang: string) =>
  page.addInitScript((l) => localStorage.setItem('veilcore.lang', l), lang);

/**
 * No raw error from the relay, the fee service or the browser anywhere on the page, nothing that
 * says whose the pause is, and no Bitcoin or timestamp date promised meanwhile.
 */
const noRawError = async (page: Page) => {
  const text = await page.locator('body').innerText();
  expect(text).not.toMatch(
    /Received status code|status code 5\d\d|Response not successful|Failed to fetch|Blockfrost|can.t be reached|no se puede conectar|still gets its Bitcoin|sigue recibiendo sus fechas/i,
  );
};

/** A screenshot beside the test's results, and in E2E_SHOTS when set. */
const shot = async (page: Page, name: string) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true });
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}.png`, fullPage: true });
};

for (const [lang, by] of [
  ['en', 'fee'],
  ['es', 'fee'],
  ['en', 'relay'],
  ['es', 'relay'],
] as const) {
  const w = WORDS[lang];
  const tag = by === 'fee' ? 'paused' : 'relay-paused';

  test.describe(`${by === 'fee' ? 'dating on Midnight paused' : 'the relay alone paused'} (${lang})`, () => {
    test('the status page follows the fee service: paused only on its word, and nothing is lost', async ({ page }) => {
      const errors = watch(page);
      await inLanguage(page, lang);
      await isolate(page);
      await pausedBy(page, by);
      await page.goto('/status');
      if (by === 'relay') {
        // The fee service is in step and still dating: /status says so, not "paused".
        await expect(page.locator('[data-status-line]')).toHaveAttribute('data-status-line', 'running');
        await expect(page.locator('[data-status-paused]')).toHaveCount(0);
        await shot(page, `${tag}-status-${lang}`);
        expectNoErrors(errors);
        return;
      }
      await expect(page.locator('[data-status-line]')).toHaveAttribute('data-status-line', 'paused');
      await expect(page.locator('[data-status-line]')).toHaveText(w.statusLine);
      await expect(page.locator('[data-status-paused]')).toHaveText(w.statusNote);
      // Never "the last batches failed": they wait for Midnight, they didn't fail.
      await expect(page.locator('body')).not.toContainText(/last batches failed|últimos lotes fallaron/);
      await noRawError(page);
      await shot(page, `${tag}-status-${lang}`);
      expectNoErrors(errors);
    });

    test('sealing: saved, nothing lost, and nothing is sent to Midnight', async ({ page }) => {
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
      await pausedBy(page, by, (path) => toSponsor.push(path));
      await page.goto('/new');
      await startPlant(page);
      await page.getByLabel(w.name).fill(`Out of reach (practice) ${Date.now()}`);
      await page.getByRole('textbox', { name: w.bredBy }).fill('E2E');
      await page.getByRole('button', { name: w.next }).click();
      await page.getByRole('button', { name: w.seal }).click();
      // The fee service's word: the record's words. The relay alone: only sending waits.
      const notice = page.locator(`[data-dating-paused="${by === 'fee' ? 'midnight' : 'relay'}"]`);
      await expect(notice).toHaveText(by === 'fee' ? w.record : w.relay);
      await expect(page.getByRole('button', { name: w.go, exact: true })).toBeEnabled();
      await expect(page.locator('[data-error]')).toHaveCount(0);
      // Only the fee service's public status was read: no date stamp was tried.
      expect(toSponsor.every((p) => p === '/sponsor/status')).toBe(true);
      expect(toMidnight).toEqual([]);
      await noRawError(page);
      await shot(page, `${tag}-sealed-${lang}`);
      expectNoErrors(errors);
    });

    test('a record waiting for its date says it is saved and nothing is lost, beside the dates it has', async ({
      page,
    }) => {
      const errors = watch(page);
      await inLanguage(page, lang);
      // A real record of this browser's, not yet in a batch (the registry has no proof for it yet).
      const rec = seededRecord();
      await rec.hold(page);
      await isolate(page, rec.handlers);
      await page.route(INDEXER, relayDown);
      await pausedBy(page, by);
      await page.goto(`/record/${rec.id}`);
      const row = page.locator('[data-status-row="Record dated"]');
      if (by === 'fee') await expect(row).toContainText(w.record);
      else {
        // The fee service still dates the record: its date row says nothing about a pause.
        await expect(row).toBeVisible();
        await page.waitForTimeout(1500);
        await expect(row).not.toContainText(w.record);
        await expect(page.locator('body')).not.toContainText(w.relay);
      }
      await expect(row).toHaveAttribute('data-mark', 'wait');
      // A record that matches its proof code: no warning, only the pause.
      await expect(page.locator('body')).not.toContainText(/doesn’t match its proof code|no coincide con su código/);
      await noRawError(page);
      await shot(page, `${tag}-record-${lang}`);
      expectNoErrors(errors);
    });

    test('proving a number: the notice, and the button off; nothing is sent', async ({ page }) => {
      test.setTimeout(150_000);
      const errors = watch(page);
      await inLanguage(page, lang);
      let rows: { id: string }[] = [];
      await isolate(page, {
        'GET /api/records': (route) => json(route, 200, rows),
        'PUT /api/records/dating': (route, _u, body) => {
          for (const r of body as { id: string }[]) if (!rows.some((x) => x.id === r.id)) rows.push(r);
          return json(route, 200, { ok: true, dated: (body as { id: string }[]).map((r) => r.id) });
        },
        'PUT /api/records': (route, _u, body) => {
          const b = body as { id: string }[];
          const ids = new Set(b.map((r) => r.id));
          rows = [...b, ...rows.filter((r) => !ids.has(r.id))];
          return json(route, 200, { ok: true, count: ids.size, integrityCheckedBy: 'holder' });
        },
        'GET /api/licenses': (route) => json(route, 200, []),
        'GET /api/disclosures': (route) => json(route, 200, []),
        'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
      });
      await holdVaultKey(page, newVaultKey());
      // Midnight stood in for (veilcore/chain/e2e-chain.ts): the panel is ready to send, so only
      // the pause keeps its button off. A call that got through would count here.
      await page.addInitScript(() => {
        (window as unknown as { __proved: number }).__proved = 0;
        (window as unknown as { __veilcoreE2EChain: unknown }).__veilcoreE2EChain = {
          prove: () => {
            (window as unknown as { __proved: number }).__proved++;
            return { contract: 'c1'.repeat(32), txId: '01'.repeat(32), blockHeight: 3600001 };
          },
        };
      });
      await page.route(INDEXER, relayDown);
      await pausedBy(page, by);
      // A certificate with numbers, sealed in English (the form's own labels), then read in `lang`.
      await page.addInitScript(() => localStorage.setItem('veilcore.lang', 'en'));
      await page.goto('/documents/new');
      await page
        .locator('input[type=file]')
        .first()
        .setInputFiles({
          name: 'paused-coa.pdf',
          mimeType: 'application/pdf',
          buffer: Buffer.from('coa (test data)\n'),
        });
      await page.getByLabel('Type').click();
      await page.getByRole('option', { name: 'Certificate of analysis (COA)' }).click();
      await page.getByLabel('Which numbers').click();
      await page.getByRole('option', { name: 'Cannabinoid potency' }).click();
      await page.getByLabel('Total THC').fill('0.21');
      await page.getByLabel('Total CBD').fill('11.4');
      await page.getByLabel('Held by').fill('E2E grower (test data)');
      await page.getByRole('button', { name: 'Seal it' }).click();
      await expect(page.locator('[data-document-page]')).toBeVisible();
      const url = page.url();
      await page.addInitScript((l) => localStorage.setItem('veilcore.lang', l), lang);
      await page.goto(url);
      const panel = page.locator('[data-prove-number]');
      await expect(panel.locator(`[data-dating-paused="${by === 'fee' ? 'midnight' : 'relay'}"]`)).toHaveText(
        by === 'fee' ? w.action : w.relay,
      );
      await expect(panel.locator('[data-prove-go]')).toBeDisabled();
      expect(await page.evaluate(() => (window as unknown as { __proved: number }).__proved)).toBe(0);
      await noRawError(page);
      await panel.scrollIntoViewIfNeeded();
      await shot(page, `${tag}-prove-number-${lang}`);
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
