// What an outsider's walk of veilcore.org found on 30 November 2026, kept as tests: each page
// names itself in the browser tab in the visitor's language, the home page included; each page
// gives its own address as the canonical one; an unknown address, under /docs too, gets the
// not-found page; "Check it" with nothing typed says so; and a check page opened with no link
// asks for one calmly instead of opening on an error; an address in another case is the page's own;
// and something that cannot be a record ID is never sent to the registry.
// SPDX-License-Identifier: Apache-2.0
import { expect, test } from '@playwright/test';
import { expectNoErrors, isolate, json, watch } from './helpers';
import { readFileSync } from 'node:fs';

// The words as the language files have them, read as text: those files can't be loaded here
// (they read the build's settings).
const words = (lang: 'en' | 'ja', key: string): string => {
  const src = readFileSync(new URL(`../src/i18n/${lang}.ts`, import.meta.url), 'utf8');
  const m = new RegExp(`^  '${key.replace(/\./g, '\\.')}':\\s*'((?:[^'\\\\]|\\\\.)*)',$`, 'm').exec(src);
  if (!m) throw new Error(`${lang}: no ${key}`);
  return m[1].replace(/\\'/g, "'");
};
const en = (key: string) => words('en', key);
const ja = (key: string) => words('ja', key);

test('the home page has its own title and description in the language shown, and a canonical address', async ({
  page,
}) => {
  const errors = watch(page);
  await isolate(page);
  await page.goto('/?lang=en');
  await expect(page).toHaveTitle(en('title.home'));
  const canonical = page.locator('head link[rel="canonical"]');
  await expect(canonical).toHaveCount(1);
  // The path only, on the site's own origin (here the test server's; veilcore.org on its build).
  expect(await canonical.getAttribute('href')).toBe(`${new URL(page.url()).origin}/`);
  const english = await page.locator('head meta[name="description"]').getAttribute('content');
  expect(english).toMatch(/^An open record format for plant, animal and microbial genetics\./);

  await page.goto('/?lang=ja');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  await expect(page).toHaveTitle(ja('title.home'));
  await expect(page.locator('head meta[name="description"]')).toHaveAttribute('content', ja('m.hiw.lede'));

  // Another page: its own title, and its own address without the ?lang=.
  await page.goto('/help?lang=ja');
  await expect(page).toHaveTitle(`${ja('title.help')} · VeilCore`);
  expect(await canonical.getAttribute('href')).toBe(`${new URL(page.url()).origin}/help`);
  expectNoErrors(errors);
});

test('the pages people are sent to by a link name themselves in the tab', async ({ page }) => {
  await isolate(page);
  for (const [path, key] of [
    ['/check-document', 'title.checkDocument'],
    ['/check-claim', 'title.checkClaim'],
    ['/check-lab-result', 'title.checkLabResult'],
    ['/lender', 'title.lender'],
    ['/claim', 'title.claim'],
  ] as const) {
    await page.goto(`${path}?lang=en`);
    await expect(page, path).toHaveTitle(`${en(key)} · VeilCore`);
    await expect(page.locator('h1').first(), path).toBeVisible();
  }
});

test('an unknown address gets the not-found page, under /docs too', async ({ page }) => {
  const errors = watch(page);
  await isolate(page);
  for (const path of ['/no-such-page', '/docs/nope']) {
    await page.goto(`${path}?lang=en`);
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found.' }), path).toBeVisible();
    await expect(page, path).toHaveTitle('Page not found. · VeilCore');
    await expect(page.locator('head meta[name="robots"][content="noindex"]').first(), path).toBeAttached();
    await expect(page.locator('head link[rel="canonical"]'), path).toHaveCount(0);
    // One header and one footer: the not-found page is not drawn inside the app's frame.
    await expect(page.locator('[data-site-header]'), path).toHaveCount(1);
    await expect(page.locator('footer'), path).toHaveCount(1);
  }
  // A real document still opens.
  await page.goto('/docs/integrate?lang=en');
  await expect(page).toHaveTitle('Integrating VeilCore · VeilCore');
  await expect(page.getByText('Page not found.')).toHaveCount(0);
  expectNoErrors(errors);
});

test('"Check it" with nothing typed says what to do and puts the cursor in the box', async ({ page }) => {
  const errors = watch(page);
  await isolate(page);
  await page.goto('/verify?lang=en');
  await expect(page.locator('#vid-help')).toHaveCount(0);
  await page.getByRole('button', { name: 'Check it' }).click();
  await expect(page.locator('#vid-help')).toHaveText('Enter a record identifier to check.');
  await expect(page.locator('#vid')).toBeFocused();
  await expect(page.locator('#vid')).toHaveAttribute('aria-invalid', 'true');
  await expect(page).toHaveURL(/\/verify\?lang=en$/);
  // Typing clears it.
  await page.locator('#vid').fill('V');
  await expect(page.locator('#vid-help')).toHaveCount(0);
  expectNoErrors(errors);
});

for (const path of ['/check-claim', '/check-document']) {
  test(`${path} opened with no link asks for one, with no error`, async ({ page }) => {
    const errors = watch(page);
    await isolate(page);
    await page.goto(`${path}?lang=en`);
    const ask = page.locator('[data-no-link]');
    await expect(ask).toContainText('There is no link here to check. Open the link you were sent, or paste it below.');
    await expect(page.locator('[data-verdict]')).toHaveCount(0);
    await expect(page.locator('.MuiAlert-colorError')).toHaveCount(0);
    await expect(page.getByText(/can’t be read/)).toHaveCount(0);
    // Nothing has been checked, so no date: no "a date like this for your own records", and no
    // line about what a date shows.
    await expect(page.locator('[data-make-your-own]')).toHaveCount(0);
    await expect(page.locator('[data-dated-not-origin]')).toHaveCount(0);
    // Something that isn't a check link opens nothing.
    await ask.locator('input').fill('hello');
    await ask.getByRole('button', { name: 'Check' }).click();
    await expect(ask).toContainText('That isn’t a record ID or a check link.');
    // A link that is there and can't be read is still an error.
    await page.goto(`${path}?lang=en#c=not-a-link&d=not-a-link`);
    await expect(page.locator('[data-no-link]')).toHaveCount(0);
    await expect(page.locator('.MuiAlert-colorError').first()).toBeVisible();
    expectNoErrors(errors);
  });
}

test('an address in another case is moved to the page’s own, and named and made canonical by it', async ({ page }) => {
  const errors = watch(page);
  await isolate(page);
  for (const [typed, own, key] of [
    ['/Help', '/help', 'title.help'],
    ['/HOW-IT-WORKS', '/how-it-works', 'title.how'],
    ['/Check-Claim', '/check-claim', 'title.checkClaim'],
  ] as const) {
    await page.goto(`${typed}?lang=en`);
    await expect(page, typed).toHaveURL(new RegExp(`${own}\\?lang=en$`));
    await expect(page, typed).toHaveTitle(`${en(key)} · VeilCore`);
    expect(await page.locator('head link[rel="canonical"]').getAttribute('href'), typed).toBe(
      `${new URL(page.url()).origin}${own}`,
    );
  }
  // A record ID in the address keeps its own case; only the route's fixed part moves.
  const id = `VEIL-${'ab'.repeat(16)}`;
  await page.goto(`/Verify/${id}?lang=en`);
  await expect(page).toHaveURL(new RegExp(`/verify/${id}\\?lang=en$`));
  // An address no page has is still not found, whatever its case.
  await page.goto('/No-Such-Page?lang=en');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found.' })).toBeVisible();
  await expect(page).toHaveURL(/\/No-Such-Page\?lang=en$/);
  expectNoErrors(errors);
});

test('something that can’t be a record ID is “no record” at once, and never sent to the registry', async ({ page }) => {
  const errors = watch(page);
  const asked: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.hostname !== '127.0.0.1' && u.pathname.includes('/verify/')) asked.push(u.pathname);
  });
  await isolate(page, { 'GET /verify/:record': (route) => json(route, 200, { found: false }) });
  // Typed in the box.
  await page.goto('/verify?lang=en');
  await page.locator('#vid').fill('abc');
  await page.getByRole('button', { name: 'Check it' }).click();
  await expect(page).toHaveURL(/\/verify\/abc$/);
  const card = page.locator('[data-verify-not-found]');
  await expect(card).toContainText('No record found for this ID');
  await expect(card).toContainText('If you typed it, check it for typos.');
  // Nothing to read a date against, so no line about what a date shows, and no invitation.
  await expect(page.locator('[data-dated-not-origin]')).toHaveCount(0);
  await expect(page.locator('[data-make-your-own]')).toHaveCount(0);
  // In the address, too, including what only looks like an ID.
  for (const odd of ['CALL-1-800-SCAM', 'VEIL-', 'VEIL-%20x']) {
    await page.goto(`/verify/${odd}?lang=en`);
    await expect(page.locator('[data-verify-not-found]'), odd).toContainText('No record found for this ID');
  }
  expect(asked).toEqual([]);
  // A record ID, today's form or an older short one, is still looked up.
  for (const id of [`VEIL-${'AB'.repeat(16)}`, 'VEIL-3F9A2C']) {
    await page.goto(`/verify/${id}?lang=en`);
    await expect(page.locator('[data-verify-not-found]'), id).toBeVisible();
  }
  expect(asked).toEqual([`/verify/VEIL-${'AB'.repeat(16)}`, '/verify/VEIL-3F9A2C']);
  // The example's own name opens the example.
  await page.goto('/verify?lang=en');
  await page.locator('#vid').fill('VEIL-EXAMPLE');
  await page.getByRole('button', { name: 'Check it' }).click();
  await expect(page).toHaveURL(/\/verify\/example$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Harbour Pippin (example)');
  expectNoErrors(errors);
});
