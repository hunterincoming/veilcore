// Where it came from goes with the material (summit 5b.4, veilcore/origin-travels.ts), against
// the stand-in registry, on a phone (390px) in English, German and Japanese:
//   - the send dialog of a landrace with origin lines lists the lines that will go, ticked; the
//     sender's own date received and donor are not among them; unticking says plainly that the
//     received record won't say where it came from; a plant with no origin lines shows nothing new;
//   - a received plant's page shows, under Technical details, where it came from as the sender
//     gave it, each line in the visitor's language, said to be unchecked.
// The whole hand-off, holder to holder to holder, runs against a real registry in
// origin-travels-registry.spec.ts. NEW_SHOTS=<dir> saves each screen.
// SPDX-License-Identifier: Apache-2.0
import { createHash, randomBytes } from 'node:crypto';
import { expect, test, devices, type Page } from '@playwright/test';
import { canonicalise } from 'veilcore-records';
import {
  REAL_REGISTRY,
  expectNoErrors,
  holdVaultKey,
  isolate,
  json,
  newVaultKey,
  sealedRecordRow,
  watch,
} from './helpers';
import { origin as en } from '../src/i18n/app/en/origin';
import { origin as de } from '../src/i18n/app/de/origin';
import { origin as ja } from '../src/i18n/app/ja/origin';
import { plant as enPlant } from '../src/i18n/app/en/plant';
import { plant as dePlant } from '../src/i18n/app/de/plant';
import { plant as jaPlant } from '../src/i18n/app/ja/plant';

// iPhone 14's touch and user agent, at 390px, in the Chromium every other browser test uses.
const { userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 14'];
const PHONE = { userAgent, deviceScaleFactor, isMobile, hasTouch, viewport: { width: 390, height: 844 } };

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

const LANGS = [
  { lang: 'en', locale: 'en-US', o: en, p: enPlant },
  { lang: 'de', locale: 'de-DE', o: { ...en, ...de }, p: { ...enPlant, ...dePlant } },
  { lang: 'ja', locale: 'ja-JP', o: { ...en, ...ja }, p: { ...enPlant, ...jaPlant } },
] as const;

const line = (words: string, v: string) => words.replace('{v}', v);

/** A landrace's notes as the plant flow seals them, the sender's own receipt lines included. */
const LANDRACE_NOTES = [
  'Where it came from: Sierra Mazateca, community seed bank',
  'Collection or community: Banco Comunitario de Semillas',
  'Country of origin: MEX',
  'Received on: 2019-03-04',
  'SMTA: 00AB12',
  'IRCC: ABSCH-IRCC-MX-123456-1',
  'Donor: Someone the sender got it from',
  '',
  'My own notes',
].join('\n');

/** The same material as a received record holds it (origin-travels.ts receivedOrigin). */
const RECEIVED_NOTES = [
  'Where it came from: Sierra Mazateca, community seed bank',
  'Collection or community: Banco Comunitario de Semillas',
  'Country of origin: MEX',
  'Received on: 2026-11-29',
  'SMTA: 00AB12',
  'IRCC: ABSCH-IRCC-MX-123456-1',
  'Donor: MEX001',
].join('\n');

const plantRow = (vault: string, over: Record<string, unknown>) => {
  const id = `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`;
  const committed = {
    breedingMethod: '',
    bredBy: '',
    dateCreated: '',
    loggedAt: Date.UTC(2026, 10, 29, 10),
    nonce: randomBytes(16).toString('hex'),
    notes: '',
    parents: [],
    photoFingerprints: [],
    refId: '',
    strainName: 'Harbour Mist',
    ...over,
  };
  const recordFingerprint = createHash('sha256').update(canonicalise(committed)).digest('hex');
  return {
    id,
    row: (extra: Record<string, unknown> = {}) =>
      sealedRecordRow({ id, ...committed, recordFingerprint, ...extra }, vault),
  };
};

/** A breeder's browser with a holder key; the vault key its rows are sealed under. */
const standIn = async (page: Page) => {
  const vault = newVaultKey();
  await page.addInitScript((h) => {
    localStorage.setItem('veilcore.holder.v1', h);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, randomBytes(32).toString('hex'));
  return vault;
};

const shot = async (page: Page, name: string) => {
  const dir = process.env.NEW_SHOTS;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
};

for (const { lang, locale, o, p } of LANGS) {
  test.describe(`in ${lang}`, () => {
    test.use({ ...PHONE, locale });

    test(`the send dialog lists the lines that go with it, ticked, and says what leaving them out means (${lang})`, async ({
      page,
    }) => {
      const errors = watch(page);
      const vault = await standIn(page);
      const landrace = plantRow(vault, { notes: LANDRACE_NOTES, breedingMethod: 'Landrace / heirloom' });
      const bred = plantRow(vault, { notes: 'Just my notes', bredBy: 'Me', strainName: 'Own Cross' });
      let rows: Record<string, unknown>[] = [landrace.row(), bred.row()];
      await holdVaultKey(page, vault);
      await isolate(page, {
        'GET /api/records': (route) => json(route, 200, rows),
        // Keeps what the browser saves, as the registry does: a reload then sees the same copy.
        'PUT /api/records': (route, _url, body) => {
          const sent = body as { id: string }[];
          const ids = new Set(sent.map((r) => r.id));
          rows = [...sent, ...rows.filter((r) => !ids.has(r.id as string))];
          return json(route, 200, { ok: true });
        },
        'GET /api/licenses': (route) => json(route, 200, []),
        'GET /api/disclosures': (route) => json(route, 200, []),
        'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
      });

      await page.goto(`/record/${landrace.id}`);
      await page.getByText(p['app.plant.action.sendToLab'], { exact: true }).click();
      const block = page.locator('[data-origin-travels]');
      await expect(block).toHaveAttribute('data-origin-travels', 'send');
      await expect(block).toContainText(o['app.origin.travel.title']);
      await expect(block).toContainText(line(o['app.origin.x.smta'], '00AB12'));
      await expect(block).toContainText(line(o['app.origin.x.ircc'], 'ABSCH-IRCC-MX-123456-1'));
      await expect(block).toContainText(line(o['app.origin.x.country'], 'MEX'));
      await expect(block).toContainText(line(o['app.origin.x.collection'], 'Banco Comunitario de Semillas'));
      // The sender's own receipt stays with the sender.
      await expect(block).not.toContainText('2019-03-04');
      await expect(block).not.toContainText('Someone the sender got it from');
      await expect(block).not.toContainText('My own notes');
      const tick = block.getByRole('checkbox', { name: o['app.origin.travel.send'] });
      await expect(tick).toBeChecked();
      await expect(page.locator('[data-origin-left-out]')).toHaveCount(0);
      await block.scrollIntoViewIfNeeded();
      await shot(page, `origin-travels-send-${lang}-390`);
      await tick.uncheck();
      await expect(block).toHaveAttribute('data-origin-travels', 'left-out');
      await expect(page.locator('[data-origin-left-out]')).toHaveText(o['app.origin.travel.leftOut']);
      await shot(page, `origin-travels-left-out-${lang}-390`);

      // A plant the holder bred, with no origin lines: nothing new in its dialog.
      await page.goto(`/record/${bred.id}`);
      await page.getByText(p['app.plant.action.sendToLab'], { exact: true }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expect(page.locator('[data-origin-travels]')).toHaveCount(0);
      expectNoErrors(errors);
    });

    test(`a received plant shows where it came from as the sender gave it, under Technical details (${lang})`, async ({
      page,
    }) => {
      const errors = watch(page);
      const vault = await standIn(page);
      const received = plantRow(vault, { notes: RECEIVED_NOTES, strainName: 'Harbour Mist' });
      const rows = [
        received.row({
          receivedFrom: `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`,
          receivedAt: Date.UTC(2026, 10, 29, 10),
          senderName: 'Hilltop Seeds',
        }),
      ];
      await holdVaultKey(page, vault);
      await isolate(page, {
        'GET /api/records': (route) => json(route, 200, rows),
        'PUT /api/records': (route) => json(route, 200, { ok: true }),
        'GET /api/licenses': (route) => json(route, 200, []),
        'GET /api/disclosures': (route) => json(route, 200, []),
        'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
      });
      await page.goto(`/record/${received.id}`);
      await expect(page.locator('[data-origin-sent-with]')).toHaveCount(0);
      await page.getByRole('button', { name: p['app.plant.technicalDetails'] }).click();
      const sent = page.locator('[data-origin-sent-with]');
      await expect(sent).toBeVisible();
      await expect(sent).toContainText(o['app.origin.sentWith']);
      await expect(sent).toContainText(line(o['app.origin.x.smta'], '00AB12'));
      await expect(sent).toContainText(line(o['app.origin.x.donor'], 'MEX001'));
      await expect(sent).toContainText(line(o['app.origin.x.received'], '2026-11-29'));
      await expect(sent).toContainText(o['app.origin.sentWithHelp']);
      // Not shown twice: the notes field is only for notes outside the block (none here).
      await expect(page.getByText('Where it came from: Sierra', { exact: false })).toHaveCount(0);
      await sent.scrollIntoViewIfNeeded();
      await shot(page, `origin-travels-received-${lang}-390`);
      expectNoErrors(errors);
    });
  });
}
