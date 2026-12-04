// Slow networks (mobile-data review, 3 Dec 2026): a tap on "Make a record" sat 6 to 7 s on slow 4G
// with nothing on screen moving. The landing page now fetches the app's code when the phone is
// idle (never when the browser asks to save data), and a bar across the top shows at once while
// a page's files are still coming.
// SPDX-License-Identifier: Apache-2.0
import { expect, test, type Page } from '@playwright/test';
import { expectNoErrors, isolate, json, watch } from './helpers';

const registry = {
  'GET /api/records': (route: Parameters<typeof json>[0]) => json(route, 200, []),
  'GET /api/licenses': (route: Parameters<typeof json>[0]) => json(route, 200, []),
  'GET /transfers/sent': (route: Parameters<typeof json>[0]) => json(route, 200, { transfers: [] }),
};

/** The browser says to save data (Chrome's Data Saver / Lite mode). */
const saveData = (page: Page) =>
  page.addInitScript(() =>
    Object.defineProperty(navigator, 'connection', { value: { saveData: true, effectiveType: '4g' } }),
  );

const logFlowChunk = (url: string) => /\/assets\/LogFlow-[^/]+\.js$/.test(new URL(url).pathname);

test('the landing page fetches the app’s code when idle, so "Make a record" opens without waiting', async ({
  page,
}) => {
  const errors = watch(page);
  await isolate(page, registry);
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  await page.goto('/');
  await expect.poll(() => asked.some(logFlowChunk), { timeout: 15_000 }).toBe(true);
  // Nothing is asked of the registry from the landing page by this.
  expect(asked.filter((u) => u.includes('registry.e2e.invalid'))).toEqual([]);
  expectNoErrors(errors);
});

test('with Save-Data on, nothing is fetched ahead', async ({ page }) => {
  await isolate(page, registry);
  await saveData(page);
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  await page.goto('/');
  await page.waitForTimeout(5000);
  expect(asked.filter(logFlowChunk)).toEqual([]);
});

test('a tap shows a bar at once while the next page’s files are still coming, and it goes when the page is there', async ({
  page,
}) => {
  const errors = watch(page);
  await isolate(page, registry);
  await saveData(page); // so the page's code is not already here
  await page.route(logFlowChunk, async (route) => {
    await new Promise((r) => setTimeout(r, 3000));
    await route.continue();
  });
  await page.goto('/');
  await page.locator('a.k-btn[href="/new"]:visible').first().click();
  // Well before the page's code arrives.
  await expect(page.locator('[data-nav-progress]')).toBeVisible({ timeout: 1000 });
  await expect(page.getByRole('heading', { name: 'What do you want to prove?' })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-nav-progress]')).toHaveCount(0);
  expectNoErrors(errors);
});
