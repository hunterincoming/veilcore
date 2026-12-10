// A plant kept on this device only (docs/device-only-records.md, "Plants kept on this device
// only"), in the browser against the stand-in registry: the box is the last thing under the plant
// form's "More", off until ticked, and says what it means once ticked; the review says so and that
// sealing doesn't date-stamp the key; the backup step comes straight after sealing; the plant's
// page says what works and what isn't offered and why; its check link carries no name and opens in
// an empty browser. The registry is sent the dating row and nothing typed. All data is test data.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import { expect, test, type Page, type Route } from '@playwright/test';
import {
  asRegistryRequest,
  API,
  REAL_REGISTRY,
  expectNoErrors,
  holdVaultKey,
  isolate,
  json,
  newVaultKey,
  saveAndCheckBackup,
  startPlant,
  watch,
  type Handler,
} from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

type Row = Record<string, unknown> & { id: string };
const HOLDER = randomBytes(32).toString('hex');
const VAULT = newVaultKey();
const NAME = 'Variedad local E2E';
const EXPEDIENTE = 'INASE EX-2026-00000001-APN-E2E';
const REF = 'LOTE-E2E-0042';
const NOTE = 'Nota que se queda en este equipo (test data)';
const TYPED = [NAME, EXPEDIENTE, REF, NOTE];

type Seen = { method: string; path: string; text: string };

const standIn = async (page: Page, shared?: { rows: (Row & { holder: string })[] }) => {
  const rows = shared?.rows ?? [];
  const seen: Seen[] = [];
  const uploads: Row[] = [];
  const dating: Row[] = [];
  const holderOf = (route: Route) => route.request().headers()['x-holder-key'] ?? '';
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.origin !== new URL(API).origin) return;
    seen.push({ ...asRegistryRequest(r), text: `${r.url()}\n${r.postData() ?? ''}` });
  });
  const handlers: Record<string, Handler> = {
    'GET /api/records': (route: Route) =>
      json(
        route,
        200,
        rows.filter((r) => r.holder === holderOf(route)).map(({ holder: _h, ...r }) => r),
      ),
    'PUT /api/records/dating': (route: Route, _url: URL, body: unknown) => {
      const dated: string[] = [];
      for (const r of body as Row[]) {
        dating.push(r);
        if (!rows.find((x) => x.id === r.id)) rows.push({ ...r, bodyPending: true, holder: holderOf(route) });
        dated.push(r.id);
      }
      return json(route, 200, { ok: true, dated });
    },
    'PUT /api/records': (route: Route, _url: URL, body: unknown) => {
      uploads.push(...(body as Row[]));
      return json(route, 200, { ok: true });
    },
    'GET /api/licenses': (route: Route) => json(route, 200, []),
    'PUT /api/licenses': (route: Route) => json(route, 200, { ok: true }),
    'GET /api/disclosures': (route: Route) => json(route, 200, []),
    'GET /transfers/sent': (route: Route) => json(route, 200, { transfers: [] }),
    // A stranger's check page: the registry holds the proof code only, so that is all it answers.
    'GET /verify/:record': (route: Route, url: URL) => {
      const r = rows.find((x) => x.id === decodeURIComponent(url.pathname.split('/').pop() ?? ''));
      if (!r) return json(route, 404, { found: false });
      return json(route, 200, {
        found: true,
        id: r.id,
        recordFingerprint: r.recordFingerprint,
        registryFirstSeen: new Date().toISOString(),
        supersededBy: null,
        supersedes: null,
        keyBound: true,
        signedAttestation: false,
        attestedByVettedLab: false,
        attested: false,
        anchored: false,
        disclosed: [],
      });
    },
  };
  await isolate(page, handlers);
  return { rows, seen, uploads, dating };
};

test('a plant kept on this device only: the registry gets its dating row and nothing typed, and its page says what works', async ({
  page,
  context,
  browser,
}) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  await page.addInitScript((holder) => {
    localStorage.setItem('veilcore.holder.v1', holder);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, HOLDER);
  // The vault key is already in a checked backup: nothing holds a locked copy back but the choice.
  await holdVaultKey(page, VAULT);
  const reg = await standIn(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);

  // 1. The box is under "More", last, off; ticked, it says what it means.
  await page.goto('/new?lang=en');
  await startPlant(page);
  await page.getByLabel(/Plant or line name/).fill(NAME);
  await page.getByLabel(/Bred by/).fill(EXPEDIENTE);
  const choice = page.locator('[data-device-only-choice]');
  await expect(choice).toBeHidden();
  await page.getByRole('button', { name: '+ Add parents, species, photos or notes' }).click();
  await page.getByLabel('Your own lot or reference number').fill(REF);
  await page.getByLabel('Notes').fill(NOTE);
  const box = choice.getByLabel('Keep this record on this device and in my backup only');
  await expect(box).not.toBeChecked();
  await expect(choice.getByText('Its check link shows when it was dated', { exact: false })).toBeHidden();
  await box.check();
  await expect(choice).toHaveAttribute('data-device-only-plant', 'on');
  await expect(
    choice.getByText('Nothing you type here is sent to VeilCore, locked or not.', { exact: false }),
  ).toBeVisible();
  await expect(choice).toContainText('Its check link shows when it was dated, not its name or details.');
  await expect(choice).toContainText('Not offered for it: sending it to a lab, licences, corrections');

  // 2. The review says so, and that sealing doesn't date-stamp the key.
  await page.getByRole('button', { name: /Next: check it/ }).click();
  await expect(page.locator('[data-device-only-review]')).toContainText(
    'Kept on this device only. Sealing sends VeilCore its ID, proof code and key binding',
  );
  await expect(page.locator('[data-stamps-key]')).toHaveCount(0);
  await page.getByRole('button', { name: /Seal it/ }).click();

  // 3. Straight to the backup step: no key date stamp, no lab report screen.
  await expect(page.locator('[data-device-only-backup-step]')).toContainText(
    'Sealed. Now save a backup and check it: until you do, this browser holds the only copy of this record.',
  );
  const recordId = await page.evaluate((holder) => {
    const kept = JSON.parse(localStorage.getItem('veilcore.device-only.v1') ?? '{}') as Record<string, object>;
    return Object.keys(kept[holder] ?? {})[0] ?? '';
  }, HOLDER);
  expect(recordId).toMatch(/^VEIL-[0-9A-F]+$/);
  await saveAndCheckBackup(page);

  // 4. Its page: kept here and in a backup, what left, what works, what isn't offered and why.
  await page.goto(`/record/${recordId}`);
  await expect(page.locator('[data-device-only-plant-page]')).toBeVisible();
  await expect(page.getByRole('heading', { name: NAME })).toBeVisible();
  await expect(page.locator('[data-device-only]')).toHaveAttribute('data-device-only', 'in-backup');
  await expect(page.locator('[data-device-only-sent]')).toContainText(
    'the record’s ID, its proof code and its key binding, sent to VeilCore to date it',
  );
  await expect(page.locator('[data-device-only-facts]')).toContainText(EXPEDIENTE);
  const off = page.locator('[data-device-only-not-offered] li');
  await expect(off).toHaveCount(6);
  await expect(page.locator('[data-not-offered="lab"]')).toContainText('the hand-over goes through VeilCore');
  await expect(page.locator('[data-device-only-stamp]')).toContainText('nothing starts it but the button below');
  // None of the ordinary plant page's ways out that need VeilCore's copy.
  for (const gone of ['Send it to a lab or breeder', 'License it', 'Fix a mistake'])
    await expect(page.getByRole('button', { name: gone })).toHaveCount(0);

  // 5. Home lists it as kept here.
  await page.goto('/records');
  await expect(page.locator(`[data-home-device-only="${recordId}"]`)).toHaveText('On this device only');

  // 6. The check link: the ID and the proof code, no name. A stranger's browser finds the record.
  await page.goto(`/record/${recordId}`);
  await page.getByRole('button', { name: 'Copy check link' }).click();
  await expect(page.getByText('Copied.')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(new RegExp(`/verify/${recordId}\\?`));
  for (const t of TYPED) expect(decodeURIComponent(link)).not.toContain(t);
  expect(link).not.toContain('#');
  const other = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const stranger = await other.newPage();
  const strangerErrors = watch(stranger);
  await standIn(stranger, { rows: reg.rows });
  await stranger.goto(link.replace(/^https?:\/\/[^/]+/, ''));
  const proofCode = reg.dating[0]?.recordFingerprint as string;
  await expect(stranger.locator('body')).toContainText(proofCode.slice(0, 12));
  await expect(stranger.locator('body')).not.toContainText('doesn’t match any record');
  for (const t of TYPED) await expect(stranger.locator('body')).not.toContainText(t);
  expectNoErrors(strangerErrors);
  await other.close();

  // 7. Everything the holder's browser sent: the dating row, and nothing typed anywhere.
  expect(reg.dating).toHaveLength(1);
  expect(Object.keys(reg.dating[0]).sort()).toEqual(['id', 'keyBinding', 'recordFingerprint']);
  expect(reg.uploads).toEqual([]);
  for (const r of reg.seen) {
    for (const t of TYPED) expect(r.text, `${r.method} ${r.path}`).not.toContain(t);
    expect(r.text, `${r.method} ${r.path}`).not.toContain('deviceOnly');
  }
  for (const r of reg.seen.filter((x) => x.method !== 'GET' && x.text.includes(recordId)))
    expect(r.path).toBe('/api/records/dating');
  expectNoErrors(errors);
});
