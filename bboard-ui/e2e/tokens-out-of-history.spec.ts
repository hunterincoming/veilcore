// A link's token is taken out of the address once the page has read it (veilcore/link-token.ts):
// licence invites (with and without a hand-on's &h=), prove requests and licence prove requests.
// After opening one: the address and this tab's history entry hold no token (Back, then Forward,
// lands on the entry without it), the token is kept in this tab's sessionStorage, a reload still
// works, and the address copied into a fresh browser says the link is missing its last part.
// All ids and tokens are test data.
// SPDX-License-Identifier: Apache-2.0
import { expect, test, type Page } from '@playwright/test';
import { REAL_REGISTRY, expectNoErrors, isolate, json, watch, type Handler } from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

// Made, not written out: a token-shaped literal reads as a leaked secret to the scanner.
const TOKEN = 'T'.repeat(11) + 'k'.repeat(11);
const INVITE = `LI-${'A1'.repeat(16)}`;
const ISSUER_RECORD = '1f'.repeat(32);
const PROVE = `PR-${'B2'.repeat(16)}`;
const now = Date.now();

const invite = {
  id: INVITE,
  identity: 'ab'.repeat(32),
  label: 'Test licensee (test data)',
  createdAt: now,
  expiresAt: now + 7 * 86_400_000,
  commitHash: null,
  acceptedAt: null,
  issuerNonce: null,
  commitment: null,
  issuerRecord: null,
  licenseeNonce: null,
  issueTx: null,
  issuedAt: null,
  activateTx: null,
  activatedAt: null,
};
const proveRequest = {
  id: PROVE,
  identity: 'cd'.repeat(32),
  challenge: 'ef'.repeat(32),
  asker: 'Test asker (test data)',
  createdAt: now,
  expiresAt: now + 86_400_000,
  answers: [],
};

const handlers: Record<string, Handler> = {
  [`GET /license-invites/${INVITE}`]: (route) => json(route, 200, invite),
  'GET /prove-requests/:id': (route) => json(route, 200, proveRequest),
  'GET /api/records': (route) => json(route, 200, []),
  'GET /api/licenses': (route) => json(route, 200, []),
  'GET /api/disclosures': (route) => json(route, 200, []),
  'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
};

const CASES = [
  {
    what: 'a licence invite',
    path: `/license-invite/${INVITE}`,
    fragment: `#t=${TOKEN}`,
    shows: 'You’ve been offered a license',
    partial: 'This link is missing its last part',
  },
  {
    what: 'a hand-on invite',
    path: `/license-invite/${INVITE}`,
    fragment: `#t=${TOKEN}&h=${ISSUER_RECORD}`,
    shows: 'A license is being handed on to you',
    partial: 'This link is missing its last part',
  },
  {
    what: 'a licence prove request',
    path: `/prove-license/${PROVE}`,
    fragment: `#t=${TOKEN}`,
    shows: 'Someone wants to check your license',
    partial: 'This link is missing its last part',
  },
  {
    what: 'a prove request',
    path: `/prove/${PROVE}`,
    fragment: `#t=${TOKEN}`,
    shows: 'Someone wants you to prove you hold a record',
    partial: undefined,
  },
] as const;

/** The address as the page sees it, and its history entry's state, as text. */
const addressAndEntry = (page: Page) =>
  page.evaluate(() => `${window.location.href}\n${JSON.stringify(window.history.state)}`);

const kept = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) out.push(sessionStorage.getItem(sessionStorage.key(i)!) ?? '');
    return out.join('\n');
  });

for (const c of CASES)
  test(`${c.what}: the token leaves the address and the history entry, and the page still works`, async ({
    page,
    browser,
  }) => {
    const errors = watch(page);
    await isolate(page, handlers);
    await page.goto('/help?lang=en');
    await page.goto(`${c.path}?lang=en${c.fragment}`);
    await expect(page.getByText(c.shows).first()).toBeVisible();
    // Out of the address and its history entry; kept for this tab.
    await expect.poll(() => addressAndEntry(page)).not.toContain(TOKEN);
    expect(new URL(page.url()).pathname).toBe(c.path);
    expect(new URL(page.url()).hash).toBe('');
    expect(await kept(page)).toContain(c.fragment.slice(1));

    // Back, then Forward: the entry it comes back to has no token, and the page still works.
    await page.goBack();
    await expect(page).toHaveURL(/\/help/);
    await page.goForward();
    await expect(page.getByText(c.shows).first()).toBeVisible();
    expect(await addressAndEntry(page)).not.toContain(TOKEN);

    // A reload: the same page, from the kept token.
    await page.reload();
    await expect(page.getByText(c.shows).first()).toBeVisible();
    expect(await addressAndEntry(page)).not.toContain(TOKEN);
    expectNoErrors(errors);

    // The address copied and opened elsewhere: no token there, said plainly.
    if (c.partial) {
      const other = await browser.newContext();
      const fresh = await other.newPage();
      await isolate(fresh, handlers);
      await fresh.goto(page.url());
      await expect(fresh.getByText(c.partial)).toBeVisible();
      await other.close();
    }
  });
