// Where it came from goes with the material (summit 5b.4, veilcore/origin-travels.ts), against
// the stand-in registry, on a phone (390px) in all five languages:
//   - the send dialog of a landrace shows its origin lines in two kinds, each with its own tick:
//     agreements and permits as a question, Yes or No, neither picked and no code until it is
//     answered; community and place lines as a tick, off (review of #254, F1); the
//     sender's own date received and donor are in neither; a No says what the receiver's record
//     won't show; a plant with no origin lines shows nothing new;
//   - what each tick does reaches the sealed offer: the stand-in keeps what the dialog sends, and
//     the test opens it with the offer key from the code, as the receiver's browser would;
//   - a received plant's page shows, under Technical details, exactly the lines the sender gave,
//     each in the visitor's language, said to be unchecked.
// The whole hand-off, holder to holder to holder, runs against a real registry in
// origin-travels-registry.spec.ts. NEW_SHOTS=<dir> saves each screen.
// SPDX-License-Identifier: Apache-2.0
import { createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { expect, test, devices, type Page } from '@playwright/test';
import { canonicalise } from 'veilcore-records';
import {
  REAL_REGISTRY,
  type Handler,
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
import { origin as es } from '../src/i18n/app/es/origin';
import { origin as fr } from '../src/i18n/app/fr/origin';
import { origin as ja } from '../src/i18n/app/ja/origin';
import { plant as enPlant } from '../src/i18n/app/en/plant';
import { plant as dePlant } from '../src/i18n/app/de/plant';
import { plant as esPlant } from '../src/i18n/app/es/plant';
import { plant as frPlant } from '../src/i18n/app/fr/plant';
import { plant as jaPlant } from '../src/i18n/app/ja/plant';
import { lab as enLab } from '../src/i18n/app/en/lab';
import { lab as deLab } from '../src/i18n/app/de/lab';
import { lab as esLab } from '../src/i18n/app/es/lab';
import { lab as frLab } from '../src/i18n/app/fr/lab';
import { lab as jaLab } from '../src/i18n/app/ja/lab';

// iPhone 14's touch and user agent, at 390px, in the Chromium every other browser test uses.
const { userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 14'];
const PHONE = { userAgent, deviceScaleFactor, isMobile, hasTouch, viewport: { width: 390, height: 844 } };

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

const LANGS = [
  { lang: 'en', locale: 'en-US', o: en, p: enPlant, l: enLab },
  { lang: 'de', locale: 'de-DE', o: { ...en, ...de }, p: { ...enPlant, ...dePlant }, l: { ...enLab, ...deLab } },
  { lang: 'es', locale: 'es-AR', o: { ...en, ...es }, p: { ...enPlant, ...esPlant }, l: { ...enLab, ...esLab } },
  { lang: 'fr', locale: 'fr-FR', o: { ...en, ...fr }, p: { ...enPlant, ...frPlant }, l: { ...enLab, ...frLab } },
  { lang: 'ja', locale: 'ja-JP', o: { ...en, ...ja }, p: { ...enPlant, ...jaPlant }, l: { ...enLab, ...jaLab } },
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

const AGREEMENTS = { country: 'MEX', smta: '00AB12', ircc: 'ABSCH-IRCC-MX-123456-1' };
const COMMUNITY = {
  from: 'Sierra Mazateca, community seed bank',
  collection: 'Banco Comunitario de Semillas',
};

/** What a received record holds when the sender sent both kinds (origin-travels.ts receivedOrigin). */
const RECEIVED_NOTES = [
  'Where it came from: Sierra Mazateca, community seed bank',
  'Collection or community: Banco Comunitario de Semillas',
  'Country of origin: MEX',
  'SMTA: 00AB12',
  'IRCC: ABSCH-IRCC-MX-123456-1',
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
    recordFingerprint,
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

/** Open a sealed offer with the key in its delivery code, as the receiver's browser does (vault.ts openOffer). */
const openOffer = (code: string, recordId: string, fingerprint: string, box: { iv: string; ct: string }) => {
  const part = code.split('.').find((p) => /^o1[A-Za-z0-9_-]{43}$/.test(p)) ?? '';
  const key = Buffer.from(part.slice(2), 'base64url');
  const raw = Buffer.from(box.ct, 'base64url');
  const d = createDecipheriv('aes-256-gcm', key, Buffer.from(box.iv, 'base64url'), { authTagLength: 16 });
  d.setAAD(Buffer.from(`veilcore:offer:v1\0${recordId}\0${fingerprint}`, 'utf8'));
  d.setAuthTag(raw.subarray(raw.length - 16));
  const pt = Buffer.concat([d.update(raw.subarray(0, raw.length - 16)), d.final()]).toString('utf8');
  return JSON.parse(pt) as Record<string, unknown>;
};

const shot = async (page: Page, name: string) => {
  const dir = process.env.NEW_SHOTS;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
};

for (const { lang, locale, o, p, l } of LANGS) {
  test.describe(`in ${lang}`, () => {
    test.use({ ...PHONE, locale });

    test(`the send dialog: two kinds of line, each with its own tick, and what each tick sends (${lang})`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      const errors = watch(page);
      const vault = await standIn(page);
      const landrace = plantRow(vault, { notes: LANDRACE_NOTES, breedingMethod: 'Landrace / heirloom' });
      const bred = plantRow(vault, { notes: 'Just my notes', bredBy: 'Me', strainName: 'Own Cross' });
      let rows: Record<string, unknown>[] = [landrace.row(), bred.row()];
      const offers: { iv: string; ct: string }[] = [];
      let n = 0;
      await holdVaultKey(page, vault);
      const custody: Handler = (route) => json(route, 200, {});
      const handlers: Record<string, Handler> = {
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
        // What the dialog sends: kept, so the test can open it as the receiver would.
        'POST /transfers': (route, _url, body) => {
          offers.push((body as { sealedOffer: { iv: string; ct: string } }).sealedOffer);
          n += 1;
          return json(route, 200, { transferId: `TR-0A1B2C3${n}`, claimCode: 'ab'.repeat(16) });
        },
      };
      for (let i = 1; i <= 5; i++) handlers[`POST /transfers/TR-0A1B2C3${i}/custody`] = custody;
      await isolate(page, handlers);

      /** Open the dialog, set the two ticks, make the code: what the sealed offer carries. */
      const send = async (agreements: boolean, community: boolean, shotName?: string) => {
        await page.goto(`/record/${landrace.id}`);
        await page.getByText(p['app.plant.action.sendToLab'], { exact: true }).click();
        await page.getByLabel(l['app.lab.send.forLab'], { exact: true }).check();
        const block = page.locator('[data-origin-travels]');
        const a = block.locator('[data-origin-group="agreements"]');
        const c = block.locator('[data-origin-group="community"]');
        const make = page.getByRole('button', { name: l['app.lab.send.make'], exact: true });
        await page.getByLabel(l['app.lab.send.who']).fill('next@e2e');
        // Every time the dialog opens: the question unanswered, so no code; the tick off.
        await expect(a).toHaveAttribute('data-send', 'ask');
        await expect(c).toHaveAttribute('data-send', 'no');
        await expect(make).toBeDisabled();
        await a
          .getByRole('radio', { name: l[agreements ? 'app.lab.recv.yes' : 'app.lab.recv.no'], exact: true })
          .check();
        await expect(page.locator('[data-origin-left-out="agreements"]')).toHaveCount(agreements ? 0 : 1);
        if (community) await c.getByRole('checkbox').check();
        await expect(a).toHaveAttribute('data-send', agreements ? 'yes' : 'no');
        await expect(c).toHaveAttribute('data-send', community ? 'yes' : 'no');
        if (shotName) {
          await block.scrollIntoViewIfNeeded();
          await shot(page, shotName);
        }
        await make.click();
        const codeEl = page.getByText(/^TR-[0-9A-F]{8}\./);
        await expect(codeEl).toBeVisible();
        const code = (await codeEl.innerText()).trim();
        return openOffer(code, landrace.id, landrace.recordFingerprint, offers[offers.length - 1]);
      };

      // The dialog as it opens.
      await page.goto(`/record/${landrace.id}`);
      await page.getByText(p['app.plant.action.sendToLab'], { exact: true }).click();
      await page.getByLabel(l['app.lab.send.forLab'], { exact: true }).check();
      const block = page.locator('[data-origin-travels]');
      const a = block.locator('[data-origin-group="agreements"]');
      const c = block.locator('[data-origin-group="community"]');
      await expect(a).toContainText(o['app.origin.travel.askAgreements']);
      await expect(a).toContainText(o['app.origin.travel.agreementsHelp']);
      await expect(a).toContainText(o['app.origin.travel.agreementsTyped']);
      await expect(a).toContainText(line(o['app.origin.x.smta'], '00AB12'));
      await expect(a).toContainText(line(o['app.origin.x.ircc'], 'ABSCH-IRCC-MX-123456-1'));
      for (const answer of await a.getByRole('radio').all()) await expect(answer).not.toBeChecked();
      await expect(c).toContainText(o['app.origin.travel.community']);
      await expect(c).toContainText(o['app.origin.travel.communityHelp']);
      await expect(c).toContainText(line(o['app.origin.x.collection'], 'Banco Comunitario de Semillas'));
      await expect(a).toContainText(line(o['app.origin.x.country'], 'MEX'));
      await expect(c).not.toContainText(line(o['app.origin.x.country'], 'MEX'));
      await expect(c.getByRole('checkbox', { name: o['app.origin.travel.sendCommunity'] })).not.toBeChecked();
      // The sender's own receipt and notes are in neither.
      for (const v of ['2019-03-04', 'Someone the sender got it from', 'My own notes'])
        await expect(block).not.toContainText(v);
      await block.scrollIntoViewIfNeeded();
      await shot(page, `origin-travels-send-${lang}-390`);
      await a.getByRole('radio', { name: l['app.lab.recv.no'], exact: true }).check();
      await expect(page.locator('[data-origin-left-out="agreements"]')).toContainText(
        o['app.origin.travel.agreementsLeftOut'],
      );
      await c.getByRole('checkbox').check();
      await shot(page, `origin-travels-ticks-flipped-${lang}-390`);

      // What each choice sends.
      expect((await send(true, false)).origin).toEqual(AGREEMENTS);
      expect((await send(true, true)).origin).toEqual({ ...AGREEMENTS, ...COMMUNITY });
      expect((await send(false, true)).origin).toEqual(COMMUNITY);
      const none = await send(false, false);
      expect(none).not.toHaveProperty('origin');
      // The receiver learns only that something was left out.
      expect(none.agreementsLeftOut).toBe(true);
      expect(JSON.stringify(none)).not.toMatch(/00AB12|IRCC|MEX/);
      expect(await send(true, false)).not.toHaveProperty('agreementsLeftOut');

      // A plant the holder bred, with no origin lines: nothing new in its dialog.
      await page.goto(`/record/${bred.id}`);
      await page.getByText(p['app.plant.action.sendToLab'], { exact: true }).click();
      await page.getByLabel(l['app.lab.send.forLab'], { exact: true }).check();
      await expect(page.locator('[data-they-see]')).toBeVisible();
      await expect(page.locator('[data-origin-travels]')).toHaveCount(0);
      expectNoErrors(errors);
    });

    test(`a received plant shows exactly the lines the sender gave, under Technical details (${lang})`, async ({
      page,
    }) => {
      const errors = watch(page);
      const vault = await standIn(page);
      const received = plantRow(vault, { notes: RECEIVED_NOTES, strainName: 'Harbour Mist' });
      let rows: Record<string, unknown>[] = [
        received.row({
          receivedFrom: `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`,
          receivedAt: Date.UTC(2026, 10, 29, 10),
          senderName: 'Hilltop Seeds',
        }),
      ];
      await holdVaultKey(page, vault);
      await isolate(page, {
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
      });
      await page.goto(`/record/${received.id}`);
      await expect(page.locator('[data-origin-sent-with]')).toHaveCount(0);
      await page.getByRole('button', { name: p['app.plant.technicalDetails'] }).click();
      const sent = page.locator('[data-origin-sent-with]');
      await expect(sent).toBeVisible();
      await expect(sent).toContainText(o['app.origin.sentWith']);
      await expect(sent).toContainText(line(o['app.origin.x.smta'], '00AB12'));
      await expect(sent).toContainText(line(o['app.origin.x.collection'], 'Banco Comunitario de Semillas'));
      await expect(sent).toContainText(o['app.origin.sentWithHelp']);
      // Only the sender's lines: no received date or donor worked out for the receiver (F2).
      await expect(sent.locator('[data-origin-line="received"]')).toHaveCount(0);
      await expect(sent.locator('[data-origin-line="donor"]')).toHaveCount(0);
      await expect(sent.locator('[data-origin-line]')).toHaveCount(5);
      // Not shown twice: the notes field is only for notes outside the block (none here).
      await expect(page.getByText('Where it came from: Sierra', { exact: false })).toHaveCount(0);
      await sent.scrollIntoViewIfNeeded();
      await shot(page, `origin-travels-received-${lang}-390`);
      expectNoErrors(errors);
    });
  });
}
