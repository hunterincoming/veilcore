// A license the issuer revoked is never issued again from its browser (our own check, 1 Dec 2026, gap 4): the
// contract keeps no record of a revocation, so the same license, answered again through a new
// link, would work again. On the REAL license page (/license/:id: RealLicensePanel), the licensor
// revokes a live license; a second agreement then gets an answer naming that same license. The
// page refuses it in plain words, offers no Issue button, and "Start a fresh license" goes back
// to a new link. The revocation is kept in this browser (veilcore.issuer-revoked.v1) and nothing
// about it goes to the registry. Midnight's two steps (reading a license's state, revoking) are
// stood in for in the e2e build only (src/veilcore/chain/e2e-chain.ts), as in
// royalty-revoke.spec.ts. A screenshot to E2E_SHOTS (when set) as revoked-before.png. All practice data.
// SPDX-License-Identifier: Apache-2.0
import { expect, test, type Page } from '@playwright/test';
import { ed25519 } from '@noble/curves/ed25519.js';
import { API, expectNoErrors, holdVaultKey, isolate, json, newVaultKey, sealedLicenseRow, watch } from './helpers';

const RECORD = `VEIL-${'E3'.repeat(16)}`;
const HOLDER = 'ac'.repeat(32);
const ISSUER_SECRET = '1a'.repeat(32);
const LICENSEE_SECRET = '2b'.repeat(32);
const COMMITMENT = '3c'.repeat(32);
const ISSUER_RECORD = '4d'.repeat(32);
const IDENTITY = '5e'.repeat(32);
const DAY = 86_400_000;
const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');
const publicOf = (secret: string) => hex(ed25519.getPublicKey(Buffer.from(secret, 'hex')));

test.use({ viewport: { width: 360, height: 780 } });

type State = { licenseRows: Record<string, unknown>[]; registryBodies: string[] };

/** The stand-in registry: records and sealed licenses, and every other call to it noted. */
const standIn = async (page: Page, state: State) => {
  await isolate(page, {
    'GET /api/records': (route) => json(route, 200, []),
    'PUT /api/records': (route) => json(route, 200, { ok: true }),
    'GET /api/licenses': (route) => json(route, 200, state.licenseRows),
    'PUT /api/licenses': (route, _u, body) => {
      // A save sends the rows it changed: each replaces the row with its id.
      const saved = body as Record<string, unknown>[];
      const ids = new Set(saved.map((r) => r.id));
      state.licenseRows = [...state.licenseRows.filter((r) => !ids.has(r.id)), ...saved];
      return json(route, 200, { ok: true });
    },
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
  });
  await page.route(`${API}/**`, async (route) => {
    state.registryBodies.push(route.request().postData() ?? '');
    if (route.request().method() === 'POST') return json(route, 200, { ok: true });
    return route.fallback();
  });
};

test('a license revoked before is refused when it comes back through a new link', async ({ browser }) => {
  test.setTimeout(240_000);
  const state: State = { licenseRows: [], registryBodies: [] };
  const vault = newVaultKey();

  // The terms the royalty fixture seals (src/e2e-fixtures/RoyaltyPayFixture.tsx).
  const fixture = await browser.newPage();
  await fixture.addInitScript((h) => {
    localStorage.setItem('veilcore.holder.v1', h);
    localStorage.setItem('veilcore.lang', 'en');
  }, '2c'.repeat(32));
  await standIn(fixture, state);
  await fixture.goto('/e2e/royalty-pay?side=licensee&scenario=overdue');
  await expect
    .poll(() => fixture.evaluate(() => (window as unknown as { __e2eTerms?: unknown }).__e2eTerms), {
      timeout: 60_000,
    })
    .toBeTruthy();
  const terms = await fixture.evaluate(() => (window as unknown as { __e2eTerms: unknown }).__e2eTerms);
  await fixture.close();

  const t0 = Date.now() - 200 * DAY;
  const base = {
    type: 'license',
    recordId: RECORD,
    recordFingerprint: '3f'.repeat(32),
    terms,
    agreementFingerprint: '5a'.repeat(32),
    agreementSalt: '6b'.repeat(16),
    createdAt: t0,
    royaltyLog: [],
  };
  const answered = {
    acceptToken: 'e2e-accept',
    issuerToken: 'e2e-issuer',
    identity: IDENTITY,
    label: 'Practice Grower',
    invitedAt: t0,
    issuerNonce: publicOf(ISSUER_SECRET),
    partySecret: ISSUER_SECRET,
    commitment: COMMITMENT,
    issuerRecord: ISSUER_RECORD,
    licenseeNonce: publicOf(LICENSEE_SECRET),
  };
  state.licenseRows = [
    // Live: issued and activated.
    sealedLicenseRow(
      {
        ...base,
        id: 'LIC-LIVE1',
        state: 'active',
        onChain: {
          ...answered,
          inviteId: 'e2e-invite-1',
          issueTx: 'e2e-issue',
          issuedAt: t0,
          activateTx: 'e2e-activate',
          activatedAt: t0,
        },
      },
      vault,
    ),
  ];

  const page = await browser.newPage();
  const errors = watch(page);
  await page.addInitScript(
    ([holder, record, keys]) => {
      localStorage.setItem('veilcore.holder.v1', holder);
      localStorage.setItem('veilcore.lang', 'en');
      localStorage.setItem('veilcore.role.v1', 'breeder');
      if (!localStorage.getItem('veilcore.record-keys.v1'))
        localStorage.setItem('veilcore.record-keys.v1', JSON.stringify({ [record]: JSON.parse(keys) as unknown }));
      // Midnight stood in for: the license is live until revoked, across page loads.
      const now = () => (sessionStorage.getItem('e2e.chain') === 'none' ? 'none' : 'ACTIVE');
      (window as unknown as { __veilcoreE2EChain: unknown }).__veilcoreE2EChain = {
        status: now,
        revoke: () => {
          sessionStorage.setItem('e2e.chain', 'none');
          return { txId: `e2e-revoke-${Date.now()}`, blockTime: Date.now() };
        },
      };
    },
    [
      HOLDER,
      RECORD,
      JSON.stringify({
        recordId: RECORD,
        recordSecret: '7e'.repeat(32),
        recoverySecret: '8f'.repeat(32),
        createdAt: t0,
        backedUpAt: t0,
        anchor: {
          identity: IDENTITY,
          network: 'preview',
          contractAddress: '00'.repeat(32),
          txId: 'e2e-anchor',
          txHash: 'e2e-anchor',
          blockHeight: 1,
          anchoredAt: t0,
        },
      }),
    ] as const,
  );
  await holdVaultKey(page, vault);
  await standIn(page, state);

  // Revoke the live license.
  await page.goto('/license/LIC-LIVE1');
  await expect(page.locator('[data-license-live]')).toBeVisible({ timeout: 90_000 });
  await page.getByRole('button', { name: 'Revoke on chain' }).click();
  await page.locator('[data-confirm-inline] input').fill('Ending the deal');
  await page.locator('[data-confirm-inline] button').first().click();
  await expect(page.locator('[data-license-gone=""]')).toBeVisible({ timeout: 60_000 });
  // Kept in this browser; never sent to the registry in the clear.
  expect(await page.evaluate(() => localStorage.getItem('veilcore.issuer-revoked.v1'))).toBe(
    JSON.stringify([COMMITMENT]),
  );
  expect(state.registryBodies.filter((b) => b.includes(COMMITMENT))).toEqual([]);

  // A new agreement, made after the revocation, whose link was answered with the same license.
  state.licenseRows = [
    ...state.licenseRows,
    sealedLicenseRow(
      { ...base, id: 'LIC-AGAIN', state: 'draft', onChain: { ...answered, inviteId: 'e2e-invite-2' } },
      vault,
    ),
  ];

  // The same license, answered again through the new agreement's link: refused, nothing to issue.
  await page.goto('/license/LIC-AGAIN');
  const refused = page.locator('[data-license-revoked-before]');
  await expect(refused).toBeVisible({ timeout: 60_000 });
  await expect(refused).toContainText('You revoked this license before. Nothing was sent. Issue a new one instead.');
  await expect(page.getByRole('button', { name: 'Issue it' })).toHaveCount(0);
  await expect(page.locator('[data-license-code]')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  if (process.env.E2E_SHOTS)
    await page.screenshot({ path: `${process.env.E2E_SHOTS}/revoked-before.png`, fullPage: true });

  // The way forward: a fresh start, back to making a new link.
  await refused.getByRole('button', { name: 'Start a fresh license' }).click();
  await expect(refused).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Make a link for them' })).toBeVisible();
  await expect(page.getByLabel('Who is it for? (they’ll see this)')).toBeVisible();
  expectNoErrors(errors);
});
