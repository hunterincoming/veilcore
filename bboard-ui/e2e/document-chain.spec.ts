// A production chain as document records (docs/document-chain.md), in the browser against the
// stand-in registry: a source record, a grow batch about it (kept on this device only, with a
// sheet made in the browser as its file), a harvest lot about the batch, and a lab report about
// the lot. Then the lab report's link with its chain, opened as a stranger would: each record's
// page is reached from the one before, and each shows its own date. The batch's page offers
// "Prove a fact" only after its holder turns it on. A record that names one kept on this
// device only must be kept here too (its "About" would otherwise go to the registry in its
// locked copy), so the lot and the lab report are kept here as well, and the registry is sent
// nothing typed for any of the three. All files and records are test data.
// SPDX-License-Identifier: Apache-2.0
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { expect, test, type Page, type Route } from '@playwright/test';
import { buildBatch, canonicalise } from 'veilcore-records';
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
  sealedRecordRow,
  watch,
  type Handler,
  seeChecks,
} from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

type Row = Record<string, unknown> & { id: string };
const HOLDER = randomBytes(32).toString('hex');
const VAULT = newVaultKey();
const SOURCE_ID = `VEIL-${randomBytes(8).toString('hex').toUpperCase()}`;
const SOURCE_NAME = 'Clone line 7 (chain test)';
const HELD_BY = 'E2E grower (chain test)';
const SITE_LABEL = 'Room 2 (chain test)';
const VARIETY = 'Line 7 selection (chain test)';
const PLAN = 'Plan 2026-A v3 (chain test)';
// What the batch was planted from (Res. ARICCAME 69/2026 Anexo I art. 78; Anexo V arts. 4, 6, 12).
const PLANTED = '2026-08-01';
const MATERIAL_FROM = 'Own mother plants, room 1 (chain test)';
const MATERIAL_LOT = 'M-07 (chain test)';
const HARVESTED = '2026-11-14';
const FORM_OTHER = 'Rosin (chain test)';
const LOT_FILE = Buffer.from(`Harvest lot sheet (test data) ${Date.now()}\n`);
const COA_FILE = Buffer.from(`Certificate of analysis (test data) ${Date.now()}\n`);
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const BATCH = 'B-20261116-C4A1';

/** The source record: a plant record this holder already has, as the registry keeps it (locked). */
const sourceRow = (): Row & { holder: string } => {
  const committed = {
    breedingMethod: '',
    bredBy: HELD_BY,
    dateCreated: '2026-01-01',
    loggedAt: Date.now() - 86_400_000,
    nonce: randomBytes(16).toString('hex'),
    notes: '',
    parents: [],
    photoFingerprints: [],
    refId: '',
    strainName: SOURCE_NAME,
  };
  const recordFingerprint = createHash('sha256').update(canonicalise(committed)).digest('hex');
  return {
    ...(sealedRecordRow({ id: SOURCE_ID, ...committed, recordFingerprint }, VAULT) as Row),
    holder: HOLDER,
  };
};

type Seen = { method: string; path: string; text: string };

/** The stand-in registry: it keeps the rows it is sent and every request, to be read back at the end. */
const standIn = async (
  page: Page,
  shared?: { rows: (Row & { holder: string })[]; handlers: Record<string, Handler> },
) => {
  const rows = shared?.rows ?? [sourceRow()];
  const seen: Seen[] = [];
  const dating: Row[] = [];
  const holderOf = (route: Route) => route.request().headers()['x-holder-key'] ?? '';
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.origin !== new URL(API).origin) return;
    seen.push({ ...asRegistryRequest(r), text: `${r.url()}\n${r.postData() ?? ''}` });
  });
  const handlers: Record<string, Handler> = { ...(shared?.handlers ?? {}) };
  Object.assign(handlers, {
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
    // The locked copy of an ordinary record takes the place of its dating row.
    'PUT /api/records': (route: Route, _url: URL, body: unknown) => {
      for (const r of body as Row[]) {
        const at = rows.findIndex((x) => x.id === r.id);
        const row = { ...r, holder: holderOf(route) };
        if (at >= 0) rows[at] = { recordFingerprint: rows[at].recordFingerprint, ...row };
        else rows.push(row);
      }
      return json(route, 200, { ok: true });
    },
    'GET /api/licenses': (route: Route) => json(route, 200, []),
    'PUT /api/licenses': (route: Route) => json(route, 200, { ok: true }),
    'GET /api/disclosures': (route: Route) => json(route, 200, []),
    'GET /transfers/sent': (route: Route) => json(route, 200, { transfers: [] }),
    // The public check page for a record ID: the registry says which proof code it holds for it.
    'GET /verify/:record': (route: Route, url: URL) => {
      const id = decodeURIComponent(url.pathname.split('/')[2] ?? '');
      const r = rows.find((x) => x.id === id);
      if (!r) return json(route, 404, { found: false });
      return json(route, 200, {
        found: true,
        id,
        recordFingerprint: r.recordFingerprint,
        keyBound: false,
        disclosed: [],
      });
    },
  } satisfies Record<string, Handler>);
  await isolate(page, handlers);
  return {
    rows,
    seen,
    dating,
    handlers,
    /** The anchoring job's run: every proof code held goes into one batch, and its anchor is recorded. */
    sealAndAnchor: async () => {
      const batch = await buildBatch(
        rows.map((r) => r.recordFingerprint as string),
        BATCH,
      );
      for (const [commitment, proof] of Object.entries(batch.proofs)) {
        const anchored = {
          ...(proof as object),
          anchor: {
            chain: 'midnight',
            network: 'preview',
            contractAddress: '7a'.repeat(32),
            txHash: 'ab'.repeat(32),
            blockHeight: 4242,
            anchoredAt: new Date().toISOString(),
          },
        };
        handlers[`GET /proof/${commitment}`] = (route) => json(route, 200, anchored);
      }
    },
  };
};

/** The records this browser keeps on this device only, by id. */
const keptIds = (page: Page) =>
  page.evaluate((holder) => {
    const kept = JSON.parse(localStorage.getItem('veilcore.device-only.v1') ?? '{}') as Record<string, object>;
    return Object.keys(kept[holder] ?? {});
  }, HOLDER);

/** Seal the document on screen as one kept on this device only, and give its id. */
const sealOnDevice = async (page: Page): Promise<string> => {
  const before = await keptIds(page);
  await page.getByRole('button', { name: 'Seal it' }).click();
  await expect(page.locator('[data-device-only-backup-step]')).toBeVisible();
  const id = (await keptIds(page)).find((x) => !before.includes(x)) ?? '';
  expect(id).toMatch(/^VEIL-[0-9A-F]+$/);
  return id;
};

/** Pick one record in "What it’s about" (a batch's "Grown from", a lot's "From grow batch") on the sealing screen. */
const pickAbout = async (page: Page, name: RegExp) => {
  await page.getByLabel(/(What it’s about|Grown from|From grow batch|Lots it came from) \(optional\)/).click();
  await page.getByRole('option', { name }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
};

test('a chain of records: source, grow batch, harvest lot, lab report, followed from the lab report’s link', async ({
  page,
  context,
  browser,
}) => {
  test.setTimeout(300_000);
  const errors = watch(page);
  await page.addInitScript((holder) => {
    localStorage.setItem('veilcore.holder.v1', holder);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, HOLDER);
  await holdVaultKey(page, VAULT);
  const reg = await standIn(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);

  // 0. The source record is this holder's already.
  await page.goto('/records');
  await expect(page.getByText(SOURCE_NAME).first()).toBeVisible({ timeout: 30_000 });

  // 1. A grow batch about it, kept on this device only, with a sheet made here as its file.
  await page.goto('/documents/new');
  await expect(page.getByRole('heading', { name: 'Seal a document' })).toBeVisible();
  await expect(page.locator('[data-chain-start]')).toHaveAttribute('data-chain-start', 'plain');
  await page.locator('[data-chain-start-kind="grow-batch"]').click();
  await expect(page.locator('[data-chain-start]')).toHaveAttribute('data-chain-start', 'grow-batch');
  // Its numbers: the form is chosen, and says once who sees them and that nobody checks them.
  const numbers = page.locator('[data-chain-numbers]');
  await expect(numbers).toContainText('Only you can see these.');
  await expect(numbers).toContainText('Everything else on this form is shown to anyone you share the record with.');
  await numbers.locator('input[data-slot="0"]').fill('120');
  await numbers.locator('input[data-slot="1"]').fill('80');
  // The area, typed in m² on a page that starts in square feet (US English): the unit typed wins.
  await numbers.locator('input[data-slot="2"]').fill('12.50 m²');
  await expect(numbers.locator('[data-quantity-slot="2"]')).toContainText('Sealed as 12.50 m²');
  await page.getByLabel('Batch ID').fill('B-0042');
  await page.locator('input[type=date]').fill('2026-11-10');
  await page.locator('input[data-chain-site]').fill(SITE_LABEL);
  await page.locator('input[data-chain-variety]').fill(VARIETY);
  // The cultivation plan version: optional, folded under a button that names it, and only a batch's.
  await expect(page.locator('input[data-chain-plan]')).toHaveCount(0);
  await page.locator('[data-chain-more-toggle]').click();
  await expect(page.locator('[data-chain-more-toggle]')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('input[data-chain-harvested]')).toHaveCount(0);
  await page.locator('input[data-chain-plan]').fill(PLAN);
  // What it was planted from, and when: a planting date after today is refused, like a harvest date.
  const plantedBox = page.locator('input[data-chain-planted]');
  const soon = new Date(Date.now() + 3 * 86_400_000);
  await plantedBox.fill(
    `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, '0')}-${String(soon.getDate()).padStart(2, '0')}`,
  );
  await expect(page.locator('[data-document-needs]')).toContainText(
    'The planting date can’t be after today, the day this record is sealed.',
  );
  await expect(plantedBox).toHaveAttribute('aria-invalid', 'true');
  await plantedBox.fill(PLANTED);
  await expect(page.locator('[data-document-needs]')).not.toContainText('The planting date');
  await page.getByRole('combobox', { name: 'Planted from' }).click();
  await expect(page.getByRole('option')).toHaveText(['Not given', 'Seeds', 'Cuttings', 'Seedlings', 'Other']);
  await page.getByRole('option', { name: 'Cuttings', exact: true }).click();
  await page.locator('input[data-chain-material-from]').fill(MATERIAL_FROM);
  await page.locator('input[data-chain-material-lot]').fill(MATERIAL_LOT);
  await pickAbout(page, /Clone line 7/);
  await page.getByLabel('Held by').fill(HELD_BY);
  // A file is still needed: nothing is sealed without one.
  await page.getByRole('button', { name: 'Seal it' }).click();
  await expect(page.locator('[data-document-missing]')).toContainText('Add the file: “Add a file”, at the top.');
  // No batch sheet of their own: one is made from what was typed, saved, and added as the file.
  const sheetDownload = page.waitForEvent('download');
  await page.locator('[data-chain-sheet-make]').click();
  const sheetPath = await (await sheetDownload).path();
  const SHEET = fs.readFileSync(sheetPath);
  expect(SHEET.toString('utf8')).toBe(
    [
      'VeilCore batch sheet, version 1',
      'Made in the browser from what the holder typed. It holds no counts and no weights.',
      'Kind: grow-batch',
      'ID: B-0042',
      'Date: 2026-11-10',
      `Site: ${SITE_LABEL}`,
      `Variety: ${VARIETY}`,
      `Held by: ${HELD_BY}`,
      `About: ${SOURCE_NAME}`,
      '',
    ].join('\n'),
  );
  await expect(page.locator('[data-chain-sheet-made]')).toContainText('Keep that file');
  await expect(page.locator('[data-picked-file]')).toHaveCount(1);
  await page.getByLabel('Keep this record on this device and in my backup only').check();
  const batchId = await sealOnDevice(page);
  await page.goto(`/record/${batchId}`);
  await expect(page.getByRole('heading', { name: 'Grow batch B-0042' })).toBeVisible();
  await page.locator('[data-device-only]').getByRole('link', { name: 'Save a backup' }).click();
  await expect(page).toHaveURL(/\/backup$/);
  await saveAndCheckBackup(page);

  // Its page: what kind it is comes from the sealed form, and "About" links to the source's check page.
  await page.goto(`/record/${batchId}`);
  await expect(page.locator('[data-document-chip]')).toHaveText('Document · Grow batch');
  await expect(page.locator('[data-document-kind="grow-batch"]')).toHaveText('Grow batch');
  await expect(page.locator('[data-document-facts]')).toContainText(`Site: ${SITE_LABEL}`);
  // The plan version is read back from the start of the notes, as its own line, and not repeated in the notes.
  await expect(page.locator('[data-chain-fact="planVersion"]')).toHaveText(`Cultivation plan version${PLAN}`);
  await expect(page.locator('[data-document-facts]')).not.toContainText('Cultivation plan version:');
  await expect(page.locator('[data-chain-fact="planted"]')).toContainText(`Planting date${PLANTED}Your own statement.`);
  await expect(page.locator('[data-chain-fact="material"]')).toHaveText('Planted fromCuttings');
  await expect(page.locator('[data-chain-fact="materialFrom"]')).toHaveText(`Planting material from${MATERIAL_FROM}`);
  await expect(page.locator('[data-chain-fact="materialLot"]')).toHaveText(
    `Planting material lot or label${MATERIAL_LOT}`,
  );
  await expect(page.locator('[data-document-facts]')).not.toContainText('Propagation material');
  await expect(page.locator('[data-document-about] [data-about-link="record"]')).toHaveText(SOURCE_NAME);
  await expect(page.locator('[data-about-note]')).toContainText(
    'Neither VeilCore nor Midnight checks it against the record it names.',
  );
  // "Prove a fact" is the holder's choice here: nothing proves until it is turned on.
  const choice = page.locator('[data-device-only-prove]');
  await expect(choice).toHaveAttribute('data-device-only-prove', 'off');
  await expect(choice).toContainText('Off unless you turn it on here.');
  await expect(page.locator('[data-prove-number]')).toHaveCount(0);
  await choice.getByLabel('Show “Prove a fact” for this record').check();
  await expect(choice).toHaveAttribute('data-device-only-prove', 'on');
  await expect(page.locator('[data-prove-number]')).toBeVisible();

  // 2. A harvest lot about the batch, with the holder's own file. The batch is kept on this
  //    device only, so it can be named only by a record that is kept here too: until the box is
  //    ticked it can't be picked, and the screen says why.
  await page.goto('/documents/new');
  await page.locator('[data-chain-start-kind="harvest-lot"]').click();
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'lot L-0007.txt', mimeType: 'text/plain', buffer: LOT_FILE });
  const lotNumbers = page.locator('[data-chain-numbers]');
  await lotNumbers.locator('input[data-slot="0"]').fill('118');
  await lotNumbers.locator('input[data-slot="1"]').fill('51200 g');
  await lotNumbers.locator('input[data-slot="2"]').fill('10400 g');
  await page.getByLabel('Lot ID').fill('L-0007');
  // The harvest date and product form, under the fold. A harvest date after today is refused,
  // since the record's own date is the day it is sealed.
  await page.locator('[data-chain-more-toggle]').click();
  await expect(page.locator('input[data-chain-plan]')).toHaveCount(0);
  const harvested = page.locator('input[data-chain-harvested]');
  const later = new Date(Date.now() + 3 * 86_400_000);
  const LATER = `${later.getFullYear()}-${String(later.getMonth() + 1).padStart(2, '0')}-${String(later.getDate()).padStart(2, '0')}`;
  await harvested.fill(LATER);
  await expect(page.locator('[data-document-needs]')).toContainText(
    'The harvest date can’t be after today, the day this record is sealed.',
  );
  await expect(harvested).toHaveAttribute('aria-invalid', 'true');
  await harvested.fill(HARVESTED);
  await expect(page.locator('[data-document-needs]')).not.toContainText('The harvest date');
  await page.getByRole('combobox', { name: 'Product form' }).click();
  await page.getByRole('option', { name: 'Other', exact: true }).click();
  await page.locator('input[data-chain-form-other]').fill(FORM_OTHER);
  // What to do is in view; why is one tap away under "Details and limits", right under it.
  const localOnly = page.locator('[data-about-local-only]');
  await expect(localOnly).toContainText('keep this one on this device only too (the box below)');
  const why = localOnly.getByText(/the linked record’s name and ID would leave this device/);
  await expect(why).toBeHidden();
  await localOnly.locator('[data-details-toggle="about-local-only"]').click();
  await expect(why).toBeVisible();
  await page.getByLabel('From grow batch (optional)').click();
  await expect(page.getByRole('option', { name: /Grow batch B-0042/ })).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await page.getByLabel('Keep this record on this device and in my backup only').check();
  await expect(page.locator('[data-about-local-only]')).toHaveCount(0);
  await pickAbout(page, /Grow batch B-0042/);
  await page.getByLabel('Held by').fill(HELD_BY);
  const lotId = await sealOnDevice(page);
  await page.goto(`/record/${lotId}`);
  await expect(page.getByRole('heading', { name: 'Harvest lot L-0007' })).toBeVisible();
  await expect(page.locator('[data-document-kind="harvest-lot"]')).toHaveText('Harvest lot');
  await expect(page.locator('[data-chain-fact="harvested"]')).toContainText(`Harvest date${HARVESTED}`);
  await expect(page.locator('[data-chain-fact="harvested"]')).toContainText(
    'Your own statement. The record’s own date is the day it was sealed, not this one.',
  );
  await expect(page.locator('[data-chain-fact="productForm"]')).toHaveText(`Product formOther: ${FORM_OTHER}`);

  // 3. The lab report about the lot: an ordinary kind of document, kept here too since the lot is.
  await page.goto('/documents/new');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'coa lot L-0007.pdf', mimeType: 'application/pdf', buffer: COA_FILE });
  await page.getByLabel('Title').fill('COA for lot L-0007');
  await page.getByLabel('Type').click();
  await page.getByRole('option', { name: 'Lab report' }).click();
  await page.getByLabel('Keep this record on this device and in my backup only').check();
  await pickAbout(page, /Harvest lot L-0007/);
  await page.getByLabel('Held by').fill(HELD_BY);
  const reportId = await sealOnDevice(page);
  expect(reportId).not.toBe(lotId);
  await page.goto(`/record/${reportId}`);
  await expect(page.getByRole('heading', { name: 'COA for lot L-0007' })).toBeVisible();

  // 4. The chain view, on this device: up from the lab report to the source, the batch included.
  const view = page.locator('[data-chain-view]');
  await expect(view).toContainText('Its chain, on this device');
  await expect(view.locator('[data-chain-up] [data-chain-step]')).toHaveCount(3);
  await expect(view.locator(`[data-chain-step="${lotId}"]`)).toContainText('Harvest lot L-0007');
  await expect(view.locator(`[data-chain-step="${batchId}"]`)).toContainText('On this device only');
  await expect(view.locator(`[data-chain-step="${SOURCE_ID}"]`)).toContainText(SOURCE_NAME);
  await page.goto(`/record/${batchId}`);
  await expect(page.locator('[data-chain-view] [data-chain-down] [data-chain-step]')).toHaveCount(2);
  await expect(page.locator('[data-chain-view] [data-chain-up] [data-chain-step]')).toHaveCount(1);

  // 5. All four proof codes are with the registry; the batch is sealed and dated.
  for (const id of [batchId, lotId, reportId])
    await expect.poll(() => reg.dating.some((r) => r.id === id), { timeout: 60_000 }).toBe(true);
  await expect
    .poll(() => reg.rows.filter((r) => typeof r.recordFingerprint === 'string').length, { timeout: 60_000 })
    .toBe(4);
  await reg.sealAndAnchor();

  // 6. The lab report's link with its chain: the holder's own button, with what it shows said first.
  await page.goto(`/record/${reportId}`);
  const share = page.locator('[data-document-chain-share]');
  await expect(share).toContainText('Whoever has this link sees everything in each of those document records too');
  // The records kept on this device only are marked, and what copying the link hands over is said.
  await expect(share).toContainText('Harvest lot L-0007 (On this device only)');
  await expect(share.locator('[data-chain-share-local]')).toContainText('to whoever receives it');
  await share.getByRole('button', { name: 'Copy link with its chain' }).click();
  await expect(share.getByText('Copied.')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/\/check-document#d=[A-Za-z0-9_-]+$/);

  // 7. A stranger's browser: no holder key, nothing kept. Each page is reached from the one before.
  const other = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const stranger = await other.newPage();
  const strangerErrors = watch(stranger);
  const theirs = await standIn(stranger, { rows: reg.rows, handlers: reg.handlers });
  const check = stranger.locator('[data-document-check]');
  const dated = stranger.locator('[data-document-date="reported"]');

  // The lab report.
  await stranger.goto(link.replace(/^https?:\/\/[^/]+/, ''));
  await expect(stranger.getByRole('heading', { name: 'Check a document' })).toBeVisible();
  await expect(stranger.getByRole('heading', { name: 'COA for lot L-0007' })).toBeVisible();
  await expect(dated).toBeVisible({ timeout: 30_000 });
  await expect(dated).toContainText('(VeilCore’s registry’s report)');
  await expect(stranger.locator('[data-document-named-as]')).toHaveCount(0);
  await expect(stranger.locator('[data-about-note]')).toContainText(
    'A chain of records is only as strong as each record’s own date and proof code.',
  );
  await check
    .locator('input[type=file]')
    .setInputFiles({ name: 'sent.pdf', mimeType: 'application/pdf', buffer: COA_FILE });
  await expect(stranger.locator('[data-compare="match"]')).toContainText('is byte for byte coa lot L-0007.pdf');

  // Up one: the harvest lot, opened from the link alone.
  await stranger.locator(`[data-about-link="document"][data-about-id="${lotId}"]`).click();
  await expect(stranger.locator('[data-document-named-as]')).toHaveAttribute('data-document-named-as', lotId);
  await expect(stranger.getByRole('heading', { name: 'Harvest lot L-0007' })).toBeVisible();
  await expect(stranger.locator('[data-document-kind="harvest-lot"]')).toHaveText('Harvest lot');
  // Its harvest date and form are in the fields the holder put in the link, so they show here, as the holder's statement.
  await expect(stranger.locator('[data-chain-fact="harvested"]')).toContainText(
    `${HARVESTED}The holder’s own statement. The record’s own date is the day it was sealed, not this one.`,
  );
  await expect(stranger.locator('[data-chain-fact="productForm"]')).toHaveText(`Product formOther: ${FORM_OTHER}`);
  await expect(check).toContainText(`SHA-256 ${sha(LOT_FILE)}`);
  await expect(dated).toBeVisible({ timeout: 30_000 });

  // Up two: the grow batch, which the registry never held. Its sheet matches byte for byte.
  await stranger.locator(`[data-about-link="document"][data-about-id="${batchId}"]`).click();
  await expect(stranger.locator('[data-document-named-as]')).toHaveAttribute('data-document-named-as', batchId);
  await expect(stranger.getByRole('heading', { name: 'Grow batch B-0042' })).toBeVisible();
  await expect(stranger.locator('[data-document-kind="grow-batch"]')).toHaveText('Grow batch');
  await expect(stranger.locator('[data-chain-fact="planVersion"]')).toHaveText(`Cultivation plan version${PLAN}`);
  await expect(stranger.locator('[data-chain-fact="materialFrom"]')).toHaveText(
    `Planting material from${MATERIAL_FROM}`,
  );
  await expect(stranger.locator('[data-chain-fact="planted"]')).toContainText(`${PLANTED}The holder’s own statement.`);
  await expect(check).toContainText(`SHA-256 ${sha(SHEET)}`);
  await expect(dated).toBeVisible({ timeout: 30_000 });
  await check.locator('input[type=file]').setInputFiles({ name: 'sheet.txt', mimeType: 'text/plain', buffer: SHEET });
  await expect(stranger.locator('[data-compare="match"]')).toContainText('is byte for byte grow-batch-B-0042.txt');

  // Until here the stranger's browser only read from the registry: the dates, by proof code.
  expect(theirs.seen.filter((r) => r.method !== 'GET')).toEqual([]);
  expect(theirs.seen.filter((r) => r.path.startsWith('/verify/'))).toEqual([]);
  expect(theirs.seen.filter((r) => r.path.startsWith('/proof/')).length).toBeGreaterThanOrEqual(3);
  expectNoErrors(strangerErrors);

  // The top: the source record's public check page, by its ID, checked against the proof code in the link.
  await stranger.locator(`[data-about-link="record"][data-about-id="${SOURCE_ID}"]`).click();
  await expect(stranger).toHaveURL(new RegExp(`/verify/${SOURCE_ID}\\?fp=[0-9a-f]{64}`));
  // The checks behind the page's one-line answer are folded under "See the checks".
  await seeChecks(stranger);
  await expect(stranger.getByText(new RegExp(`is in batch ${BATCH}`)).first()).toBeVisible({ timeout: 30_000 });
  // Nothing the holder typed was in any request the stranger's browser made.
  for (const r of theirs.seen)
    for (const t of [
      SOURCE_NAME,
      HELD_BY,
      SITE_LABEL,
      VARIETY,
      PLAN,
      MATERIAL_FROM,
      MATERIAL_LOT,
      FORM_OTHER,
      'B-0042',
      'L-0007',
      'COA for lot',
    ])
      expect(decodeURIComponent(r.text), `${r.method} ${r.path}`).not.toContain(t);
  await other.close();

  // 8. Everything the holder's browser sent the registry about the three records kept on this
  //    device: each one's dating row, and nothing typed, no file fingerprint and no mark in any
  //    address or body. No locked copy of any record was saved by this browser at all.
  for (const r of reg.seen) {
    for (const t of [
      SITE_LABEL,
      VARIETY,
      PLAN,
      MATERIAL_FROM,
      MATERIAL_LOT,
      FORM_OTHER,
      sha(SHEET),
      sha(LOT_FILE),
      sha(COA_FILE),
      'grow-batch-B-0042',
      'COA for lot',
    ])
      expect(r.text, `${r.method} ${r.path}`).not.toContain(t);
    expect(r.text, `${r.method} ${r.path}`).not.toContain('deviceOnly');
  }
  for (const id of [batchId, lotId, reportId]) {
    for (const r of reg.seen.filter((x) => x.method !== 'GET' && x.text.includes(id)))
      expect(r.path).toBe('/api/records/dating');
    const row = reg.rows.find((r) => r.id === id);
    expect(row?.bodyPending).toBe(true);
    expect(row?.sealed).toBeUndefined();
  }
  expectNoErrors(errors);
});

test('weights and area in the grower’s own units: each box its own unit, whole grams sealed', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watch(page);
  await page.addInitScript((holder) => {
    localStorage.setItem('veilcore.holder.v1', holder);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, HOLDER);
  await holdVaultKey(page, VAULT);
  await standIn(page);

  // A grow batch: this browser is set to US English, so the area starts in square feet.
  await page.goto('/documents/new');
  await page.locator('[data-chain-start-kind="grow-batch"]').click();
  const batch = page.locator('[data-chain-numbers]');
  await expect(batch.locator('[data-unit-picker="2"] [role=combobox]')).toHaveText('sq ft');
  await batch.locator('input[data-slot="2"]').fill('10000');
  await expect(batch.locator('[data-quantity-slot="2"]')).toContainText('Sealed as 929.03 m²');
  await expect(batch.locator('[data-quantity-slot="2"]')).toHaveAttribute('data-sealed-value', '92903');

  // A harvest lot: pounds to start with. Typed as a scale or a copy gives it, the unit after the
  // number is the one used; converted on this device and said under the box before anything is sealed.
  await page.locator('[data-chain-start-kind="harvest-lot"]').click();
  const lot = page.locator('[data-chain-numbers]');
  const wet = lot.locator('[data-quantity-slot="1"]');
  const dry = lot.locator('[data-quantity-slot="2"]');
  const picker = (slot: number) => lot.locator(`[data-unit-picker="${slot}"] [role=combobox]`);
  const pick = async (slot: number, unit: string) => {
    await picker(slot).click();
    await page.locator(`[data-unit-option="${unit}"]`).click();
    await expect(page.getByRole('listbox')).toHaveCount(0);
  };
  await expect(picker(1)).toHaveText('lb');
  await expect(picker(2)).toHaveText('lb');
  await lot.locator('input[data-slot="0"]').fill('95');
  await lot.locator('input[data-slot="1"]').fill('12.5 lb');
  await expect(wet).toContainText('Sealed as 5,670 g');
  await expect(wet).toHaveAttribute('data-sealed-value', '5670');
  await lot.locator('input[data-slot="1"]').fill('200');
  await expect(wet).toHaveAttribute('data-sealed-value', '90718');
  // Each box has its own unit: setting the dry weight's never changes the wet weight's.
  await pick(2, 'g');
  await expect(picker(2)).toHaveText('g');
  await expect(picker(1)).toHaveText('lb');
  await expect(wet).toHaveAttribute('data-sealed-value', '90718');
  await pick(2, 'lb');
  // "2.5 kg" typed with the picker on lb: the picker says kg at once, and when the box is left the
  // unit moves from the text to the picker, so the picker always says what will be sealed.
  const dryBox = lot.locator('input[data-slot="2"]');
  await dryBox.fill('2.5 kg');
  await expect(picker(2)).toHaveText('kg');
  await expect(dry).toHaveAttribute('data-sealed-value', '2500');
  await dryBox.blur();
  await expect(dryBox).toHaveValue('2.5');
  await expect(picker(2)).toHaveText('kg');
  await expect(dry).toContainText('Sealed as 2,500 g');
  await expect(picker(1)).toHaveText('lb');
  // A number that could be read two ways is refused, with both readings; nothing is guessed.
  await lot.locator('input[data-slot="1"]').fill('1,234');
  await page.getByLabel('Lot ID').fill('L-UNITS-1');
  await page.getByLabel('Held by').fill(HELD_BY);
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'lot units.txt', mimeType: 'text/plain', buffer: Buffer.from(`units ${Date.now()}\n`) });
  await page.getByRole('button', { name: 'Seal it' }).click();
  await expect(wet).toContainText('“1,234” could be 1234 or 1.234. Type 1234 or 1.234 instead.');
  await expect(page.locator('[data-document-missing]')).toContainText('Wet weight at harvest');
  // Under the smallest step the form seals: refused, never sealed as 0.
  await lot.locator('input[data-slot="1"]').fill('0.4 g');
  await expect(wet).toContainText('Too small to seal: under 1 g.');
  await lot.locator('input[data-slot="1"]').fill('200');
  await expect(page.locator('[data-document-missing]')).toHaveCount(0);
  await page.getByLabel('Keep this record on this device and in my backup only').check();
  const lotId = await sealOnDevice(page);
  // Remembered in this browser only, as where a new box starts: the last unit picked of each kind.
  expect(await page.evaluate(() => localStorage.getItem('veilcore.units.v1'))).toBe('{"area":"sqft","weight":"kg"}');

  // The record holds whole grams: 200 lb is 90718 g, 2.5 kg is 2500 g.
  await page.goto(`/record/${lotId}`);
  const held = page.locator('[data-held-numbers]');
  await expect(held.locator('[data-held-slot="0"]')).toContainText('95');
  await expect(held.locator('[data-held-slot="1"]')).toHaveText('Wet weight at harvest: 90718 g');
  await expect(held.locator('[data-held-slot="2"]')).toHaveText('Dry weight, as packaged or stored: 2500 g');
  expectNoErrors(errors);
});

// "Fill from a file": a made-up export with Metrc's own column names (Plants > Harvested), read on
// this device. Every value in it is invented test data.
const METRC_HEADERS = [
  'Harvest Batch',
  'Strain',
  'Location',
  'Plants',
  'Wet Wgt.',
  'Waste',
  "Total Pkg'd",
  "Pkg's",
  'Weight',
  'Restored',
  'Lab Testing',
  'A.H.',
  'Date',
];
const metrcCsv = () => {
  const q = (v: string) => (/[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const rows = Array.from({ length: 10 }, (_, i) => {
    const n = String(i + 1).padStart(3, '0');
    const wet = i === 6 ? '27,951.7 g' : `${(1000 + i * 111).toLocaleString('en-US')}.5 g`;
    return [
      `TEST-HB-${n}`,
      'Test Strain (test data)',
      'Dry Room 1',
      i === 6 ? '95' : String(10 + i),
      wet,
      '1,200 g',
      '0 g',
      '0',
      '26,751.7 g',
      '0 g',
      'NotSubmitted',
      '',
      '11/14/2026',
    ];
  });
  // A cell that would be a formula in a spreadsheet: shown as text, never run.
  rows[2][1] = '=HYPERLINK("http://example.invalid","x")';
  return Buffer.from([METRC_HEADERS, ...rows].map((r) => r.map(q).join(',')).join('\r\n') + '\r\n');
};

test('fill from a file: a Metrc-style export fills the lot’s boxes with their units, read on this device', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = watch(page);
  await page.addInitScript((holder) => {
    localStorage.setItem('veilcore.holder.v1', holder);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, HOLDER);
  await holdVaultKey(page, VAULT);
  const reg = await standIn(page);
  await page.goto('/documents/new');
  await page.locator('[data-chain-start-kind="harvest-lot"]').click();
  const lot = page.locator('[data-chain-numbers]');
  // Every request any page in this browser makes while the file is open, to show nothing of it is sent.
  const whileOpen: { url: string; method: string; body: string }[] = [];
  let listening = false;
  page.context().on('request', (r) => {
    if (listening) whileOpen.push({ url: r.url(), method: r.method(), body: r.postData() ?? '' });
  });
  // One small link beside the numbers, not a primary button.
  const link = lot.locator('[data-fill-link]');
  await expect(link).toHaveText('Fill from a file');
  await expect(link).not.toHaveClass(/MuiButton-contained/);
  listening = true;
  await lot
    .locator('[data-fill-input]')
    .setInputFiles({ name: 'harvested-test.csv', mimeType: 'text/csv', buffer: metrcCsv() });

  // The columns: Metrc's names are recognised; the dry weight is asked, and "Weight" is said plainly.
  const dialog = page.locator('[data-fill-dialog]');
  await expect(dialog.locator('[data-fill-step="columns"]')).toBeVisible();
  await expect(dialog).toContainText('read on this device only. Nothing is sent.');
  await expect(dialog.locator('[data-fill-question="batch"] [role=combobox]')).toContainText('Harvest Batch');
  await expect(dialog.locator('[data-fill-question="plantsHarvested"] [role=combobox]')).toContainText('Plants');
  await expect(dialog.locator('[data-fill-question="wet"] [role=combobox]')).toContainText('Wet Wgt.');
  await expect(dialog.locator('[data-fill-weight-left]')).toContainText('“Weight” is not always the dry weight.');
  await expect(dialog.locator('[data-fill-next]')).toBeDisabled();
  await dialog.locator('[data-fill-question="dry"] [role=combobox]').click();
  await page.locator('[role=listbox] [data-fill-option="none"]').click();
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await dialog.locator('[data-fill-next]').click();

  // The row: ten lots, so a search box.
  await expect(dialog.locator('[data-fill-step="rows"]')).toBeVisible();
  await expect(dialog.locator('[data-fill-entry]')).toHaveCount(10);
  await dialog.locator('[data-fill-search]').fill('hb-007');
  await expect(dialog.locator('[data-fill-entry]')).toHaveCount(1);
  await dialog.locator('[data-fill-entry="TEST-HB-007"]').click();

  // The check: what will be sealed, before anything is filled. Adding the file is off unless ticked.
  await expect(dialog.locator('[data-fill-value="plantsHarvested"]')).toContainText('95');
  await expect(dialog.locator('[data-fill-value="wet"]')).toContainText('27,952 g');
  await expect(dialog.locator('[data-fill-value="wet"]')).toContainText('“27,951.7 g” in the file');
  await expect(dialog.locator('[data-fill-value="dry"]')).toContainText('No column for it');
  const addFile = dialog.locator('[data-fill-add-file] input[type=checkbox]');
  await expect(addFile).not.toBeChecked();
  await expect(dialog.locator('[data-fill-add-file]')).toContainText('sees every row in it');
  await addFile.check();
  await dialog.locator('[data-fill-go]').click();
  await expect(dialog).toHaveCount(0);
  listening = false;
  // From picking the file to filling the boxes, nothing was sent: no request carries a body, and
  // none names a lot, a strain or a weight from the file.
  for (const q of whileOpen) {
    expect(q.body, q.url).toBe('');
    expect(q.method, q.url).toBe('GET');
    for (const v of ['TEST-HB', 'Test Strain', 'Test%20Strain', '27,951', '27951', 'harvested-test'])
      expect(q.url).not.toContain(v);
  }

  // The boxes: the plants, and the wet weight with its unit picker set to grams (this page starts in lb).
  await expect(lot.locator('input[data-slot="0"]')).toHaveValue('95');
  const wet = lot.locator('[data-quantity-slot="1"]');
  await expect(wet).toHaveAttribute('data-sealed-value', '27952');
  await expect(wet).toHaveAttribute('data-sealed-unit', 'g');
  await expect(wet).toContainText('Sealed as 27,952 g');
  await expect(lot.locator('[data-fill-filled]')).toHaveText(
    'Filled from harvested-test.csv. Check each number before you seal.',
  );
  // The file was added because it was ticked.
  await expect(page.locator('[data-picked-file]')).toContainText('harvested-test.csv');
  // Everything stays editable: the dry weight typed by hand.
  await lot.locator('input[data-slot="2"]').fill('6.2 kg');
  await expect(lot.locator('[data-quantity-slot="2"]')).toHaveAttribute('data-sealed-value', '6200');
  await page.getByLabel('Lot ID').fill('TEST-HB-007');
  await page.getByLabel('Held by').fill(HELD_BY);
  await page.getByLabel('Keep this record on this device and in my backup only').check();
  const lotId = await sealOnDevice(page);

  // Only the column names are remembered, nothing from the rows; nothing of the file was sent.
  const kept = (await page.evaluate(() => localStorage.getItem('veilcore.fill-layouts.v1'))) ?? '';
  expect(kept).toContain('harvest batch');
  expect(kept).not.toContain('TEST-HB');
  expect(kept).not.toContain('harvested-test');
  for (const s of reg.seen) {
    expect(s.text).not.toContain('Test Strain');
    expect(s.text).not.toContain('27,951.7');
  }

  // The record holds whole grams.
  await page.goto(`/record/${lotId}`);
  const held = page.locator('[data-held-numbers]');
  await expect(held.locator('[data-held-slot="0"]')).toContainText('95');
  await expect(held.locator('[data-held-slot="1"]')).toHaveText('Wet weight at harvest: 27952 g');
  await expect(held.locator('[data-held-slot="2"]')).toHaveText('Dry weight, as packaged or stored: 6200 g');
  expectNoErrors(errors);
});

test('fill from a file: a spreadsheet with its own column names asks which column is which, once', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watch(page);
  await page.addInitScript((holder) => {
    localStorage.setItem('veilcore.holder.v1', holder);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, HOLDER);
  await holdVaultKey(page, VAULT);
  await standIn(page);
  // A grower's own sheet, written the European way: semicolons, decimal commas, no units in the cells.
  const own = Buffer.from(
    ['Grow room code;Heads cut;Fresh kilos;Cured kilos', 'GR-1;12;40,5;9,25', 'GR-2;30;101,75;22,4', 'GR-3;;20;'].join(
      '\n',
    ),
  );
  await page.goto('/documents/new');
  await page.locator('[data-chain-start-kind="harvest-lot"]').click();
  const lot = page.locator('[data-chain-numbers]');
  await lot.locator('[data-fill-input]').setInputFiles({ name: 'my lots.csv', mimeType: 'text/csv', buffer: own });

  const dialog = page.locator('[data-fill-dialog]');
  const answer = async (question: string, option: string) => {
    await dialog.locator(`[data-fill-question="${question}"] [role=combobox]`).click();
    await page.locator(`[role=listbox] [data-fill-option="${option}"]`).click();
    await expect(page.getByRole('listbox')).toHaveCount(0);
  };
  await expect(dialog.locator('[data-fill-step="columns"]')).toBeVisible();
  // Nothing recognised: one plain question per box, each with "None of these".
  await expect(dialog.getByLabel('Which column names the lot?')).toBeVisible();
  await expect(dialog.getByLabel('Which column is the number of plants harvested?')).toBeVisible();
  await expect(dialog.getByLabel('Which column is the wet weight at harvest?')).toBeVisible();
  await expect(dialog.getByLabel('Which column is the dry weight?')).toBeVisible();
  await expect(dialog.locator('[data-fill-question="unit"]')).toHaveCount(0);
  await answer('batch', 'Grow room code');
  await answer('plantsHarvested', 'Heads cut');
  await answer('wet', 'Fresh kilos');
  await answer('dry', 'Cured kilos');
  // The weights carry no unit: asked once for the file, never guessed.
  await expect(dialog.locator('[data-fill-question="unit"]')).toBeVisible();
  await expect(dialog.locator('[data-fill-next]')).toBeDisabled();
  await answer('unit', 'kg');
  await dialog.locator('[data-fill-next]').click();
  await dialog.locator('[data-fill-entry="GR-2"]').click();
  await expect(dialog.locator('[data-fill-value="wet"]')).toContainText('101,750 g');
  await expect(dialog.locator('[data-fill-value="dry"]')).toContainText('22,400 g');
  await dialog.locator('[data-fill-go]').click();

  await expect(lot.locator('input[data-slot="0"]')).toHaveValue('30');
  await expect(lot.locator('input[data-slot="1"]')).toHaveValue('101.75');
  await expect(lot.locator('[data-unit-picker="1"] [role=combobox]')).toHaveText('kg');
  await expect(lot.locator('[data-quantity-slot="1"]')).toHaveAttribute('data-sealed-value', '101750');
  await expect(lot.locator('[data-quantity-slot="2"]')).toHaveAttribute('data-sealed-value', '22400');
  // Not added to the record's files: that was not ticked.
  await expect(page.locator('[data-picked-file]')).toHaveCount(0);

  // The plants changed by hand after the fill.
  await lot.locator('input[data-slot="0"]').fill('31');

  // The same columns again: remembered on this device, straight to the rows. Cancel leaves the boxes.
  await lot.locator('[data-fill-input]').setInputFiles({ name: 'my lots.csv', mimeType: 'text/csv', buffer: own });
  await expect(dialog.locator('[data-fill-step="rows"]')).toBeVisible();
  await expect(dialog.locator('[data-fill-remembered]')).toBeVisible();
  await dialog.locator('[data-fill-cancel]').click();
  await expect(dialog).toHaveCount(0);
  await expect(lot.locator('[data-quantity-slot="2"]')).toHaveAttribute('data-sealed-value', '22400');

  // A second fill, from a lot with no plants or dry weight in the file: GR-2's dry weight, left as
  // the first fill set it, is cleared, never left behind; the plants typed by hand stay.
  await lot.locator('[data-fill-input]').setInputFiles({ name: 'my lots.csv', mimeType: 'text/csv', buffer: own });
  await dialog.locator('[data-fill-entry="GR-3"]').click();
  await expect(dialog.locator('[data-fill-value="dry"]')).toContainText('Empty in the file');
  await dialog.locator('[data-fill-go]').click();
  await expect(dialog).toHaveCount(0);
  await expect(lot.locator('input[data-slot="0"]')).toHaveValue('31');
  await expect(lot.locator('input[data-slot="1"]')).toHaveValue('20');
  await expect(lot.locator('[data-quantity-slot="1"]')).toHaveAttribute('data-sealed-value', '20000');
  await expect(lot.locator('input[data-slot="2"]')).toHaveValue('');

  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'lot sheet.txt', mimeType: 'text/plain', buffer: Buffer.from(`own sheet ${Date.now()}\n`) });
  await page.getByLabel('Lot ID').fill('GR-3');
  await page.getByLabel('Held by').fill(HELD_BY);
  await page.getByLabel('Keep this record on this device and in my backup only').check();
  const lotId = await sealOnDevice(page);
  await page.goto(`/record/${lotId}`);
  const held = page.locator('[data-held-numbers]');
  await expect(held.locator('[data-held-slot="0"]')).toContainText('31');
  await expect(held.locator('[data-held-slot="1"]')).toHaveText('Wet weight at harvest: 20000 g');
  await expect(held.locator('[data-held-slot="2"]')).toHaveCount(0);
  expectNoErrors(errors);
});

test('fill from a file: whole-gram weights that read two ways ask how the file writes numbers', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watch(page);
  await page.addInitScript((holder) => {
    localStorage.setItem('veilcore.holder.v1', holder);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, HOLDER);
  await holdVaultKey(page, VAULT);
  await standIn(page);
  // Whole grams, as a Metrc export writes them: no cell shows which mark is the decimal. Made-up data.
  const whole = Buffer.from(
    ['Harvest Batch,Plants,Wet Wgt.', 'TEST-HB-101,95,"27,952 g"', 'TEST-HB-102,40,"1,200 g"'].join('\n'),
  );
  const dialog = page.locator('[data-fill-dialog]');
  const answer = async (question: string, option: string) => {
    await dialog.locator(`[data-fill-question="${question}"] [role=combobox]`).click();
    await page.locator(`[role=listbox] [data-fill-option="${option}"]`).click();
    await expect(page.getByRole('listbox')).toHaveCount(0);
  };
  await page.goto('/documents/new');
  await page.locator('[data-chain-start-kind="harvest-lot"]').click();
  const lot = page.locator('[data-chain-numbers]');
  await lot
    .locator('[data-fill-input]')
    .setInputFiles({ name: 'whole-grams.csv', mimeType: 'text/csv', buffer: whole });
  await expect(dialog.locator('[data-fill-question="style"]')).toBeVisible();
  await expect(dialog.locator('[data-fill-style-why]')).toContainText('“27,952 g” in this file can be read two ways');
  await answer('dry', 'none');
  // Not answered yet: nothing can be filled.
  await expect(dialog.locator('[data-fill-next]')).toBeDisabled();
  await answer('style', 'en');
  await dialog.locator('[data-fill-next]').click();
  await dialog.locator('[data-fill-entry="TEST-HB-101"]').click();
  await expect(dialog.locator('[data-fill-style-used="en"]')).toContainText('Numbers read as 1,234.5');
  await expect(dialog.locator('[data-fill-value="wet"]')).toContainText('27,952 g');
  await dialog.locator('[data-fill-go]').click();
  await expect(lot.locator('[data-quantity-slot="1"]')).toHaveAttribute('data-sealed-value', '27952');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'lot 101.txt', mimeType: 'text/plain', buffer: Buffer.from(`lot 101 ${Date.now()}\n`) });
  await page.getByLabel('Lot ID').fill('TEST-HB-101');
  await page.getByLabel('Held by').fill(HELD_BY);
  await page.getByLabel('Keep this record on this device and in my backup only').check();
  const lotId = await sealOnDevice(page);
  expect(await page.evaluate(() => localStorage.getItem('veilcore.fill-layouts.v1'))).toContain('"style":"en"');
  await page.goto(`/record/${lotId}`);
  await expect(page.locator('[data-held-numbers] [data-held-slot="1"]')).toHaveText('Wet weight at harvest: 27952 g');

  // The same columns again: the remembered answer is said on the check screen and can be changed.
  // Read the other way, 27,952 g is 27.952 g: 28 g.
  await page.goto('/documents/new');
  await page.locator('[data-chain-start-kind="harvest-lot"]').click();
  await lot
    .locator('[data-fill-input]')
    .setInputFiles({ name: 'whole-grams.csv', mimeType: 'text/csv', buffer: whole });
  await expect(dialog.locator('[data-fill-step="rows"]')).toBeVisible();
  await dialog.locator('[data-fill-entry="TEST-HB-101"]').click();
  await expect(dialog.locator('[data-fill-style-used="en"]')).toBeVisible();
  await dialog.locator('[data-fill-style-change]').click();
  await expect(dialog.locator('[data-fill-step="columns"]')).toBeVisible();
  await answer('style', 'de');
  await dialog.locator('[data-fill-next]').click();
  await dialog.locator('[data-fill-entry="TEST-HB-101"]').click();
  await expect(dialog.locator('[data-fill-style-used="de"]')).toContainText('Numbers read as 1.234,5');
  await expect(dialog.locator('[data-fill-value="wet"]')).toContainText('28 g');
  await dialog.locator('[data-fill-go]').click();
  await expect(lot.locator('[data-quantity-slot="1"]')).toHaveAttribute('data-sealed-value', '28');
  expectNoErrors(errors);
});
