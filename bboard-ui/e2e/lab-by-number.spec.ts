// Sending a sample to a lab by number (veilcore/sample-number.ts).
//
// Against the stand-in registry, on a phone (390px) in all five languages: the send dialog opens
// with a sample number and nothing ticked; what it seals names nothing; "Include names and
// details" shows what goes and sends it; a record whose name is already public says so; the
// record keeps its numbers under Technical details; a lab's record of a number-only sample says
// the sender gave no name. NEW_SHOTS=<dir> saves each screen.
//
// Against a real registry (E2E_API_BASE): the whole trip with a number only. The breeder sends,
// the lab receives, checks the seal, signs its receipt, signs a result and sends its report, the
// breeder opens and saves the report and shows a buyer the lab's signatures. The breeder's and
// the plant's names are on none of the lab's screens, nor anything its browser keeps, and with
// E2E_REGISTRY_DB not in the registry's database file, nor is the number.
// SPDX-License-Identifier: Apache-2.0
import fs from 'node:fs';
import { createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { expect, test, devices, type Page } from '@playwright/test';
import { canonicalise } from 'veilcore-records';
import {
  REAL_REGISTRY,
  type Handler,
  backupAfterLogging,
  expectNoErrors,
  holdVaultKey,
  isolate,
  json,
  newVaultKey,
  receiveWithBackupFirst,
  sealedRecordRow,
  startPlant,
  untilSaved,
  watch,
} from './helpers';
import { origin as enO } from '../src/i18n/app/en/origin';
import { origin as deO } from '../src/i18n/app/de/origin';
import { origin as esO } from '../src/i18n/app/es/origin';
import { origin as frO } from '../src/i18n/app/fr/origin';
import { origin as jaO } from '../src/i18n/app/ja/origin';
import { plant as enP } from '../src/i18n/app/en/plant';
import { plant as deP } from '../src/i18n/app/de/plant';
import { plant as esP } from '../src/i18n/app/es/plant';
import { plant as frP } from '../src/i18n/app/fr/plant';
import { plant as jaP } from '../src/i18n/app/ja/plant';
import { lab as enL } from '../src/i18n/app/en/lab';
import { lab as deL } from '../src/i18n/app/de/lab';
import { lab as esL } from '../src/i18n/app/es/lab';
import { lab as frL } from '../src/i18n/app/fr/lab';
import { lab as jaL } from '../src/i18n/app/ja/lab';

// iPhone 14's touch and user agent, at 390px, in the Chromium every other browser test uses.
const { userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 14'];
const PHONE = { userAgent, deviceScaleFactor, isMobile, hasTouch, viewport: { width: 390, height: 844 } };

const LANGS = [
  { lang: 'en', locale: 'en-US', o: enO, p: enP, l: enL },
  { lang: 'de', locale: 'de-DE', o: { ...enO, ...deO }, p: { ...enP, ...deP }, l: { ...enL, ...deL } },
  { lang: 'es', locale: 'es-AR', o: { ...enO, ...esO }, p: { ...enP, ...esP }, l: { ...enL, ...esL } },
  { lang: 'fr', locale: 'fr-FR', o: { ...enO, ...frO }, p: { ...enP, ...frP }, l: { ...enL, ...frL } },
  { lang: 'ja', locale: 'ja-JP', o: { ...enO, ...jaO }, p: { ...enP, ...jaP }, l: { ...enL, ...jaL } },
] as const;

const NUMBER = /\d{5}-\d{5}/;
const shot = async (page: Page, name: string) => {
  const dir = process.env.NEW_SHOTS;
  if (!dir) return;
  const path = `${dir}/${name}.png`;
  // A dialog scrolls inside itself: a tall screen shows all of it.
  if (await page.getByRole('dialog').count()) {
    await page.setViewportSize({ width: 390, height: 2400 });
    await page.getByRole('dialog').screenshot({ path });
    await page.setViewportSize({ width: 390, height: 844 });
  } else await page.screenshot({ path, fullPage: true });
};

/** Open a sealed offer with the key in its delivery code, as the receiver's browser does (vault.ts openOffer). */
const openOffer = (code: string, recordId: string, fingerprint: string, box: { iv: string; ct: string }) => {
  const part = code.split('.').find((p) => /^o1[A-Za-z0-9_-]{43}$/.test(p)) ?? '';
  const raw = Buffer.from(box.ct, 'base64url');
  const d = createDecipheriv('aes-256-gcm', Buffer.from(part.slice(2), 'base64url'), Buffer.from(box.iv, 'base64url'), {
    authTagLength: 16,
  });
  d.setAAD(Buffer.from(`veilcore:offer:v1\0${recordId}\0${fingerprint}`, 'utf8'));
  d.setAuthTag(raw.subarray(raw.length - 16));
  const pt = Buffer.concat([d.update(raw.subarray(0, raw.length - 16)), d.final()]).toString('utf8');
  return JSON.parse(pt) as Record<string, unknown>;
};

const row = (vault: string, over: Record<string, unknown>, extra: Record<string, unknown> = {}) => {
  const id = `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`;
  const committed = {
    breedingMethod: '',
    bredBy: '',
    dateCreated: '',
    loggedAt: Date.UTC(2026, 11, 1, 10),
    nonce: randomBytes(16).toString('hex'),
    notes: '',
    parents: [],
    photoFingerprints: [],
    refId: '',
    strainName: 'Harbour Mist',
    ...over,
  };
  const recordFingerprint = createHash('sha256').update(canonicalise(committed)).digest('hex');
  return { id, recordFingerprint, sealed: sealedRecordRow({ id, ...committed, recordFingerprint, ...extra }, vault) };
};

const standIn = async (page: Page, role: 'breeder' | 'lab') => {
  const vault = newVaultKey();
  await page.addInitScript(
    ([h, r]) => {
      localStorage.setItem('veilcore.holder.v1', h);
      localStorage.setItem('veilcore.role.v1', r);
    },
    [randomBytes(32).toString('hex'), role] as const,
  );
  await holdVaultKey(page, vault);
  return vault;
};

/** The stand-in's records, kept as the page saves them. */
const recordsHandlers = (start: Record<string, unknown>[]): Record<string, Handler> => {
  let rows = start;
  return {
    'GET /api/records': (route) => json(route, 200, rows),
    'PUT /api/records': (route, _url, body) => {
      const sent = body as { id: string }[];
      const ids = new Set(sent.map((r) => r.id));
      rows = [...sent, ...rows.filter((r) => !ids.has(r.id as string))];
      return json(route, 200, { ok: true });
    },
    'GET /api/licenses': (route) => json(route, 200, []),
    'GET /api/disclosures': (route) => json(route, 200, []),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
  };
};

for (const { lang, locale, o, p, l } of LANGS) {
  test.describe(`by number, in ${lang}`, () => {
    test.skip(REAL_REGISTRY, 'this part uses the stand-in registry');
    test.use({ ...PHONE, locale });

    test(`the send dialog sends a number, and names only when ticked (${lang})`, async ({ page }) => {
      test.setTimeout(180_000);
      const errors = watch(page);
      const vault = await standIn(page, 'breeder');
      const r = row(vault, {
        strainName: 'Harbour Mist',
        bredBy: 'Hollis Farm',
        dateCreated: '2024-05-06',
        notes: 'SMTA: 00AB12\nCollection or community: Banco Comunitario\n\nmy notes',
      });
      const taxon = 'Cannabis sativa';
      const withTaxon = row(vault, { strainName: 'Harbour Mist', bredBy: 'Hollis Farm', taxon });
      const offers: { iv: string; ct: string }[] = [];
      let shown: string[] = [];
      const handlers = recordsHandlers([r.sealed, withTaxon.sealed]);
      handlers['GET /api/records/:record/disclosure'] = (route) => json(route, 200, { show: shown });
      handlers['POST /transfers'] = (route, _url, body) => {
        offers.push((body as { sealedOffer: { iv: string; ct: string } }).sealedOffer);
        return json(route, 200, { transferId: `TR-0A1B2C3${offers.length}`, claimCode: 'ab'.repeat(16) });
      };
      for (let i = 1; i <= 4; i++)
        handlers[`POST /transfers/TR-0A1B2C3${i}/custody`] = (route, _url, body) =>
          json(route, 200, { transferId: `TR-0A1B2C3${i}`, sample: (body as { sample: unknown }).sample });
      await isolate(page, handlers);

      const open = async (id: string) => {
        await page.goto(`/record/${id}`);
        await page.getByText(p['app.plant.action.sendToLab'], { exact: true }).click();
        const see = page.locator('[data-they-see]');
        await expect(see).toBeVisible();
        const number = NUMBER.exec(await see.innerText())?.[0] ?? '';
        expect(number).toMatch(NUMBER);
        return { see, number };
      };
      const make = async (x: { id: string; recordFingerprint: string }) => {
        await page.getByLabel(l['app.lab.send.who']).fill('lab@e2e');
        await page.getByRole('button', { name: l['app.lab.send.make'] }).click();
        const codeEl = page.getByText(/^TR-[0-9A-F]{8}\./);
        await expect(codeEl).toBeVisible();
        return openOffer((await codeEl.innerText()).trim(), x.id, x.recordFingerprint, offers[offers.length - 1]);
      };

      // As it opens: the number, no box for the sender's name, nothing ticked, no public warning.
      const first = await open(r.id);
      await expect(first.see).toContainText(l['app.lab.send.numberHelp']);
      await expect(page.getByLabel(l['app.lab.send.from'])).toHaveCount(0);
      for (const c of await page.getByRole('dialog').getByRole('checkbox').all()) await expect(c).not.toBeChecked();
      await expect(page.locator('[data-origin-group]')).toHaveCount(2);
      await expect(page.locator('[data-origin-group="agreements"]')).toContainText(
        o['app.origin.travel.agreementsHelp'],
      );
      await expect(page.locator('[data-already-public]')).toHaveCount(0);
      await expect(page.getByRole('dialog')).toContainText(l['app.lab.send.noteHelp']);
      await shot(page, `by-number-send-${lang}`);
      const plain = await make(r);
      expect(plain).toMatchObject({ strainName: `Sample ${first.number}`, bredBy: '', dateCreated: '' });
      expect(JSON.stringify(plain)).not.toMatch(/Harbour|Hollis|2024|00AB12|Banco|from/);
      await expect(page.locator('[data-sample-sent]')).toContainText(first.number);
      await shot(page, `by-number-code-${lang}`);

      // Which number was this record, under Technical details.
      await page.goto(`/record/${r.id}`);
      await page.getByRole('button', { name: p['app.plant.technicalDetails'] }).click();
      const kept = page.locator('[data-sample-number]');
      await expect(kept).toHaveCount(1);
      await expect(kept).toContainText(first.number);
      await expect(kept).toContainText('lab@e2e');
      await kept.scrollIntoViewIfNeeded();
      await shot(page, `by-number-kept-${lang}`);

      // A record whose name and breeder the holder already shows: said once, only while names stay out.
      shown = ['existence', 'name', 'bred-by'];
      const second = await open(withTaxon.id);
      expect(second.number).not.toBe(first.number);
      await expect(second.see).toContainText(taxon);
      await expect(page.locator('[data-already-public]')).toHaveCount(1);
      await page.getByRole('button', { name: l['app.lab.send.addSample'] }).click();
      await expect(page.getByLabel(l['app.lab.send.sampleId'])).toHaveValue(second.number);
      await expect(page.locator('[data-sample-details]')).toContainText(l['app.lab.send.sampleHelp']);
      await shot(page, `by-number-public-${lang}`);

      // Names on: what goes is listed, and the sender's name is theirs to type.
      await second.see.getByRole('checkbox', { name: l['app.lab.send.addNames'] }).check();
      await expect(page.locator('[data-already-public]')).toHaveCount(0);
      await expect(second.see).toContainText('Harbour Mist · Hollis Farm');
      await expect(page.getByLabel(l['app.lab.send.from'])).toHaveValue('');
      await page.getByLabel(l['app.lab.send.from']).fill('Hilltop Seeds');
      await shot(page, `by-number-names-${lang}`);
      expect(await make(withTaxon)).toMatchObject({
        strainName: 'Harbour Mist',
        bredBy: 'Hollis Farm',
        taxon,
        from: 'Hilltop Seeds',
      });
      // The next send starts without them again.
      const third = await open(withTaxon.id);
      await expect(third.see).toHaveAttribute('data-they-see', 'number');
      expectNoErrors(errors);
    });

    test(`a lab's record of a number-only sample (${lang})`, async ({ page }) => {
      const errors = watch(page);
      const vault = await standIn(page, 'lab');
      const received = row(
        vault,
        { strainName: 'Sample 48271-95306', taxon: 'Cannabis sativa' },
        {
          receivedFrom: `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`,
          receivedAt: Date.UTC(2026, 11, 2, 10),
          quantity: '3 leaves',
        },
      );
      await isolate(page, recordsHandlers([received.sealed]));
      await page.goto('/records');
      await expect(page.getByText(l['app.lab.card.numberOnly'])).toBeVisible();
      await shot(page, `by-number-lab-home-${lang}`);
      await page.goto(`/record/${received.id}`);
      await expect(page.getByText(l['app.lab.facts.numberOnly'].replace('{name}', 'Sample 48271-95306'))).toBeVisible();
      await shot(page, `by-number-lab-${lang}`);
      expectNoErrors(errors);
    });
  });
}

const DB = process.env.E2E_REGISTRY_DB ?? '';

test('the whole trip by number: send, receive, sign, report, show a buyer', async ({ browser }) => {
  test.skip(!REAL_REGISTRY, 'needs a real registry: set E2E_API_BASE and build with it');
  test.setTimeout(420_000);
  const u = Date.now().toString(36).toUpperCase();
  const plantName = `Harbour Mist ${u}`;
  const breederName = `Hollis Farm ${u}`;
  const report = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.from(`Report ${u} markers A12 B7`)]);

  const breederCtx = await browser.newContext({ acceptDownloads: true });
  const breeder = await breederCtx.newPage();
  const breederErrors = watch(breeder);
  await isolate(breeder);
  await breeder.goto('/records');
  await breeder.locator('main').getByRole('link', { name: 'Make a record', exact: true }).click();
  await startPlant(breeder);
  await breeder.getByLabel(/Plant or line name/).fill(plantName);
  await breeder.getByLabel(/Bred by/).fill(breederName);
  await breeder.getByRole('button', { name: /Next: check it/ }).click();
  await breeder.getByRole('button', { name: /Seal it/ }).click();
  await breeder.getByRole('button', { name: /Go on without waiting/ }).click({ timeout: 90_000 });
  const recordId = await breeder.evaluate(
    () => Object.keys(JSON.parse(localStorage.getItem('veilcore.record-keys.v1') ?? '{}') as object)[0],
  );
  await backupAfterLogging(breeder, recordId);

  // Send: only who it's for is typed.
  await breeder.goto(`/record/${recordId}`);
  await breeder.getByText('Send it to a lab or breeder').click();
  const number = NUMBER.exec(await breeder.locator('[data-they-see]').innerText())?.[0] ?? '';
  expect(number).toMatch(NUMBER);
  await breeder.getByLabel(/Who are you sending it to/).fill(`lab ${u}`);
  await breeder.getByRole('button', { name: /Add the sample.s label and seal/ }).click();
  await breeder.getByLabel(/Seal or bag number/).fill('4471');
  await breeder.getByRole('button', { name: /Make a code for the lab/ }).click();
  const codeEl = breeder.getByText(/^TR-[0-9A-F]{8}\./);
  await expect(codeEl).toBeVisible();
  const code = (await codeEl.innerText()).trim();
  await breeder.getByRole('button', { name: /^Done$/ }).click();

  // Receive: what the lab's screens say, at each step.
  const labCtx = await browser.newContext({ acceptDownloads: true });
  const lab = await labCtx.newPage();
  const labErrors = watch(lab);
  await isolate(lab);
  const noNames = async () => {
    const text = await lab.locator('body').innerText();
    expect(text).not.toContain(plantName);
    expect(text).not.toContain(breederName);
  };
  await lab.goto('/records');
  await lab.getByRole('link', { name: 'For labs' }).click();
  await lab.locator('[data-lab-set-up]').first().click();
  await lab.getByLabel(/^Name/).fill('E2E Lab');
  await lab.getByRole('button', { name: /Create my key/ }).click();
  await lab.getByRole('button', { name: /^(Continue|Done)$/ }).click();
  await receiveWithBackupFirst(lab, code);
  await expect(lab.locator('[data-receipt-statement]')).toContainText(`A sample labelled “Sample ${number}”`);
  await expect(lab.getByLabel('Sample ID on arrival')).toHaveValue(number);
  await noNames();
  // The seal check, against what the breeder wrote: the lab found another number.
  await lab.getByLabel('Seal number on arrival').fill('4472');
  await expect(lab.locator('[data-arrival-differs]')).toContainText('4471');
  await lab.getByLabel('Yes', { exact: true }).check();
  await lab.getByLabel(/I physically received this material/).check();
  await lab.getByRole('button', { name: /Sign with my key/ }).click();
  await expect(lab).toHaveURL(/\/record\//);
  await untilSaved(lab, new URL(lab.url()).pathname.split('/').pop() ?? '');
  await expect(lab.getByText(`Sent as “Sample ${number}”: the sender gave no name or breeder`)).toBeVisible();
  await noNames();

  // Sign and attach: the report, locked to the breeder.
  await lab.getByRole('button', { name: /^Send results back to the breeder/ }).click();
  const chooser = lab.waitForEvent('filechooser');
  await lab.getByRole('button', { name: /Choose the report/ }).click();
  await (await chooser).setFiles({ name: 'report.pdf', mimeType: 'application/pdf', buffer: report });
  await lab.getByLabel('DNA report', { exact: true }).check();
  await lab.getByRole('button', { name: /Sign, lock and send/ }).click();
  await expect(lab.getByRole('heading', { name: /^Sent$/ })).toBeVisible();
  await noNames();
  // Nothing the lab's browser keeps names it either, and the record it can open is by number.
  const labKeeps = await lab.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(labKeeps).not.toContain(plantName);
  expect(labKeeps).not.toContain(breederName);

  // The report comes back to the right record, and the receipt with the seal difference.
  await breeder.goto(`/record/${recordId}`);
  await breeder
    .getByRole('alert')
    .filter({ hasText: /lab report came back/ })
    .getByRole('button', { name: 'Open' })
    .click();
  await breeder.getByRole('button', { name: /Save it to this plant/ }).click();
  await breeder.getByRole('button', { name: /Save it to this plant/ }).click();
  await expect(breeder.locator('[data-lab-match]')).toContainText('signed by a key calling itself “E2E Lab”');
  await breeder.getByRole('button', { name: /Back to the plant/ }).click();
  await expect(breeder.getByRole('heading', { name: plantName })).toBeVisible();
  await expect(breeder.locator('[data-status-row="DNA report"]')).toContainText('Tied to the plant');
  await breeder.getByRole('button', { name: 'Technical details' }).click();
  await expect(breeder.locator('[data-sample-number]')).toContainText(`${number} · lab ${u}`);

  // Show a buyer: both lab signatures on, checked in the buyer's own browser, and the plant's
  // name, which the breeder chooses to show the buyer and never showed the lab.
  await breeder.getByRole('button', { name: /Show someone/ }).click();
  await breeder.getByLabel(/Whether a DNA report is saved/).check();
  const section = breeder.locator('[data-lab-share-section]');
  await expect(section.locator('[data-lab-share]')).toHaveCount(2);
  for (const s of await section.getByRole('switch').all()) await s.check();
  await breeder.getByLabel('Put the name in the link').check();
  await breeder.getByRole('button', { name: /Get the link/ }).click();
  const link = new URL(await breeder.locator('input[readonly]').first().inputValue());
  const buyerCtx = await browser.newContext();
  const buyer = await buyerCtx.newPage();
  const buyerErrors = watch(buyer);
  await isolate(buyer);
  await buyer.goto(link.pathname + link.search + link.hash);
  await expect(buyer.getByText(plantName).first()).toBeVisible();
  await buyer.getByRole('button', { name: 'See the checks' }).click();
  await expect(buyer.getByText(/Lab report, signature checked in this browser/)).toBeVisible();
  await expect(buyer.getByText(/Lab.s receipt for a sample, signature checked in this browser/)).toBeVisible();
  await buyer.locator('[data-dna-file]').setInputFiles({ name: 'r.pdf', mimeType: 'application/pdf', buffer: report });
  await expect(buyer.locator('[data-dna-file-result]')).toHaveAttribute('data-dna-file-result', 'matches');

  if (DB) {
    const bytes = Buffer.concat(
      [DB, `${DB}-wal`, `${DB}-journal`].filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f)),
    );
    for (const v of [plantName, breederName, number, `lab ${u}`])
      expect(bytes.includes(Buffer.from(v, 'utf8')), `${v} in the registry’s database file`).toBe(false);
  }
  for (const e of [breederErrors, labErrors, buyerErrors]) expectNoErrors(e);
  for (const c of [breederCtx, labCtx, buyerCtx]) await c.close();
});
