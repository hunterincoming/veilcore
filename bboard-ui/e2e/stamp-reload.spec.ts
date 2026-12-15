// A key date stamp that stopped because this page's proving files don't match the contract on
// Midnight (a page left open across a release): the box offers "Reload and try again", which lifts
// the stop and loads the record's page afresh, where the stamp is tried once more (review of #390).
// A plain reload would not do: the stop is kept, and nothing tries a stopped stamp again.
// The test build can't reach Midnight, so the prover's module is stood in for: on the first page
// it refuses as a mismatched page does; after the reload it fails as an unreachable network does,
// which is tried again by itself, so the stamp is no longer stopped.
// SPDX-License-Identifier: Apache-2.0
import { expect, test, type Page } from '@playwright/test';
import { expectNoErrors, isolate, json, watch } from './helpers';
import { log as logEn } from '../src/i18n/app/en/log';
import { log as logJa } from '../src/i18n/app/ja/log';

const MISMATCH = 'This site’s proving files are not the ones the contract on the network uses. Nothing was sent.';
const UNREACHABLE =
  'Could not reach the Midnight network or the sponsor. Nothing was sent. Try again in a few minutes.';
const STAMPS = 'veilcore.key-stamp-retry.v1';
const starting = (s: string) => new RegExp(`^${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);

/** The prover's module with anchorOnChain refusing with `error()`, counting its calls on the page. */
const standIn = async (page: Page, error: () => string) => {
  await page.route(/\/assets\/actions-[^/?]+\.js(\?.*)?$/, async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.has('real')) return route.continue();
    const name = url.pathname.split('/').pop();
    await route.fulfill({
      status: 200,
      contentType: 'text/javascript',
      body: [
        `export * from './${name}?real';`,
        `export const anchorOnChain = async () => {`,
        `  globalThis.__anchorCalls = (globalThis.__anchorCalls ?? 0) + 1;`,
        `  void fetch('/__e2e-anchor-call?from=' + encodeURIComponent(location.pathname)).catch(() => {});`,
        `  throw new Error(${JSON.stringify(error())});`,
        `};`,
      ].join('\n'),
    });
  });
};

type Entry = { tries: number; stopped?: string; nextAt?: number; lastError: string };
const entries = (page: Page) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}') as Record<string, Entry>, STAMPS);

const scenario = async (page: Page, lang: string, words: Record<string, string>, delayRecordMs = 0, stay = false) => {
  const errors = watch(page);
  await isolate(page, {
    'GET /api/records': (route) => json(route, 200, []),
    'GET /api/licenses': (route) => json(route, 200, []),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
  });
  let reloaded = false;
  await standIn(page, () => (reloaded ? UNREACHABLE : MISMATCH));
  // Every anchor call, by the page it was made from.
  const calls: string[] = [];
  await page.route('**/__e2e-anchor-call?*', (route) => {
    calls.push(new URL(route.request().url()).searchParams.get('from') ?? '');
    return route.fulfill({ status: 204 });
  });
  // A slow record page (review of #390): the old page stays open meanwhile, and must not try it.
  if (delayRecordMs)
    await page.route(/\/record\/VEIL-[^/?]+$/, async (route) => {
      if (route.request().resourceType() === 'document') await new Promise((r) => setTimeout(r, delayRecordMs));
      return route.continue();
    });
  if (lang !== 'en') await page.addInitScript((l) => localStorage.setItem('veilcore.lang', l), lang);

  await page.goto('/new');
  await page.locator('[data-screen-heading]').first().waitFor();
  if (await page.locator('[data-start-choice]').isVisible()) await page.locator('[data-start="plant"]').click();
  await page.getByRole('textbox', { name: starting(words['app.log.nameLabel']) }).fill('Reload plant (test data)');
  await page.getByRole('textbox', { name: starting(words['app.log.bredBy']) }).fill('E2E');
  await page.getByRole('button', { name: words['app.log.nextCheck'] }).click();
  await page.getByRole('button', { name: words['app.log.seal'] }).click();

  // Stopped: the reason, what to do, and the button. No "Try again now", no repeated "Details".
  const button = page.locator('[data-stamp-reload-button]');
  await expect(button).toBeVisible({ timeout: 90_000 });
  await expect(button).toHaveText(words['app.log.stampReloadButton']);
  await expect(page.locator('[data-stamp-reload]')).toHaveText(words['app.log.stampReload']);
  await expect(page.locator('[data-stamp-detail]')).toHaveCount(0);
  const [id] = Object.keys(await entries(page));
  expect(id).toMatch(/^VEIL-/);
  expect((await entries(page))[id]).toMatchObject({ tries: 1, stopped: 'cannot', lastError: MISMATCH });
  if (process.env.E2E_SHOTS)
    await page.screenshot({ path: `${process.env.E2E_SHOTS}/stamp-reload-button-${lang}.png`, fullPage: true });

  if (stay) {
    // A "Leave this page?" prompt is up (as mark-files.ts asks while a file isn't downloaded), and
    // the person picks Stay: the page isn't left, so after the wait it stamps again by itself.
    await page.evaluate(() =>
      window.addEventListener('beforeunload', (e) => {
        e.preventDefault();
        e.returnValue = '';
      }),
    );
    const asked: string[] = [];
    page.on('dialog', (d) => {
      asked.push(d.type());
      void d.dismiss();
    });
    const pressedAt = Date.now();
    await button.click();
    await expect.poll(() => asked, { timeout: 10_000 }).toEqual(['beforeunload']);
    await expect(page).toHaveURL(/\/new$/);
    // Meanwhile nothing is tried here (it would stop it again before the record page could try).
    await page.waitForTimeout(5_000);
    expect(calls.filter((c) => c === '/new')).toHaveLength(1);
    // About 10 s on, still here: no longer leaving, and the due stamp runs again on this page.
    await expect.poll(() => calls.filter((c) => c === '/new').length, { timeout: 30_000 }).toBe(2);
    expect(Date.now() - pressedAt).toBeGreaterThanOrEqual(9_000);
    await expect.poll(async () => (await entries(page))[id]?.tries, { timeout: 30_000 }).toBe(2);
    // This page's files still don't match, so it stops again and the button is offered again.
    expect((await entries(page))[id]).toMatchObject({ stopped: 'cannot', lastError: MISMATCH });
    await expect(button).toBeVisible();
    expectNoErrors(errors);
    return;
  }

  // Pressed: a full page load of the record's page (a new document), the stop lifted.
  reloaded = true;
  await page.evaluate(() => ((window as unknown as { __before: boolean }).__before = true));
  await button.click();
  await expect(page).toHaveURL(new RegExp(`/record/${id}$`), { timeout: 30_000 + delayRecordMs });
  expect(await page.evaluate(() => (window as unknown as { __before?: boolean }).__before)).toBeUndefined();
  // Tried again on the new page, with its files: this time it fails the ordinary way, which is
  // tried again by itself, so it is no longer stopped.
  await expect
    .poll(() => page.evaluate(() => (globalThis as { __anchorCalls?: number }).__anchorCalls ?? 0), {
      timeout: 60_000,
    })
    .toBeGreaterThan(0);
  await expect.poll(async () => (await entries(page))[id]?.lastError, { timeout: 30_000 }).toBe(UNREACHABLE);
  const after = (await entries(page))[id];
  expect(after.stopped).toBeUndefined();
  // Each anchor call is one try: none lost, none counted twice.
  expect(after.tries).toBe(calls.length);
  // /new made its one try, before the press, and none after it: only the record page tried again.
  // (A record page slower than the old page's 10 s wait may let the old page try once more and
  // stop it again; the record page then lifts that stop itself: takeStampReloadHandoff.)
  if (delayRecordMs <= 5_000) expect(calls.filter((c) => c === '/new')).toHaveLength(1);
  // Slower than the wait: the old page did try once more (so this test really covers the race).
  if (delayRecordMs > 10_000) expect(calls.filter((c) => c === '/new')).toHaveLength(2);
  expect(calls.filter((c) => c.startsWith('/record/')).length).toBeGreaterThan(0);
  expectNoErrors(errors);
};

for (const { lang, words } of [
  { lang: 'en', words: logEn as Record<string, string> },
  { lang: 'ja', words: logJa as Record<string, string> },
])
  test(`a stamp stopped on mismatched files: "Reload and try again" opens the record and tries it again (${lang})`, ({
    page,
  }) => scenario(page, lang, words));

test('the same with a slow record page: the old page tries nothing meanwhile, and the record page’s try isn’t stopped', ({
  page,
}) => scenario(page, 'en', logEn, 1500));

test('Stay on a “Leave this page?” prompt: this page isn’t left, and stamps again by itself about 10 s on', ({
  page,
}) => scenario(page, 'en', logEn, 0, true));

test('a record page slower than the 10 s wait: the record page still tries it, and it ends not stopped', ({ page }) => {
  test.setTimeout(240_000);
  return scenario(page, 'en', logEn, 14_000);
});
