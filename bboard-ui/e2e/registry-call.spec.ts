// A registry with POST /call (veilcore-api via-body.js): the check page asks it through /call,
// so no request address names the record, and a refusal from /call is never re-sent by address
// (bboard-ui/src/veilcore/registry-via-body.ts).
// SPDX-License-Identifier: Apache-2.0
import { expect, test, type Route } from '@playwright/test';
import { API, expectNoErrors, isolate, json, watch } from './helpers';

const RECORD = 'VEIL-00000000000000000000000000000E2E';
const MARK = { 'X-VeilCore-Via-Body': '1', 'Access-Control-Expose-Headers': 'X-VeilCore-Via-Body' };

/** The registry's /call: the method and path from the body, answered marked. */
const callHandler = (answer: (method: string, path: string) => { status: number; body: unknown }) => (route: Route) => {
  const { method = 'GET', path = '' } = JSON.parse(route.request().postData() ?? '{}') as {
    method?: string;
    path?: string;
  };
  const a = answer(method.toUpperCase(), path);
  return route.fulfill({
    status: a.status,
    contentType: 'application/json',
    headers: MARK,
    body: JSON.stringify(a.body),
  });
};

const registryAddresses = (page: import('@playwright/test').Page) => {
  const seen: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.origin === new URL(API).origin) seen.push(`${r.method()} ${url.pathname}`);
  });
  return seen;
};

test.skip(!!process.env.E2E_API_BASE, 'answers come from the stand-in registry');

test('the check page asks a registry with /call through /call: no address names the record', async ({ page }) => {
  const errors = watch(page);
  const seen = registryAddresses(page);
  const asked: string[] = [];
  await isolate(page, {
    'POST /call': callHandler((method, path) => {
      asked.push(`${method} ${path}`);
      return path.startsWith('/verify/')
        ? { status: 200, body: { found: false } }
        : { status: 404, body: { error: 'not found' } };
    }),
    // Were the page to send the old way, this would answer it: the test fails on the address below.
    'GET /verify/:record': (route) => json(route, 200, { found: false }),
  });
  await page.goto(`/verify/${RECORD}`);
  await expect(page.locator('[data-verify-not-found]')).toBeVisible();
  expect(asked.some((a) => a.startsWith(`GET /verify/${RECORD}`))).toBe(true);
  expect(seen.filter((s) => s.includes(RECORD))).toEqual([]);
  expect(seen.filter((s) => s !== 'POST /call')).toEqual([]);
  expectNoErrors(errors);
});

test('a 429 from /call is shown as a failed check, never re-sent by address', async ({ page }) => {
  const seen = registryAddresses(page);
  await isolate(page, {
    'POST /call': callHandler(() => ({ status: 429, body: { error: 'too many requests; try again in a minute' } })),
    'GET /verify/:record': (route) => json(route, 200, { found: false }),
  });
  await page.goto(`/verify/${RECORD}`);
  await expect(page.locator('[data-verify-not-found]')).toHaveCount(0);
  await expect(page.getByText('Couldn’t check this record right now')).toBeVisible();
  expect(seen.filter((s) => s.includes(RECORD))).toEqual([]);
});
