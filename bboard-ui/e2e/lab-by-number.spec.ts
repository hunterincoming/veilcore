// Sending a sample to a lab by number, or to a breeder with its names (veilcore/sample-number.ts).
//
// Against the stand-in registry, on a phone (390px) in all five languages: the dialog asks who it
// is for, nothing picked; for a lab it sends a sample number and no names, for a breeder or buyer
// the names, listed first, and either can be switched; a record with an agreement asks about it, and
// no code is made until that is answered; the number is shown only with the code it went out under,
// never on a screen that can be closed and lost; the record keeps it under Technical details; a
// lab's record says the sender gave no name, or left agreements out. NEW_SHOTS=<dir> saves screens.
//
// Against a real registry (E2E_API_BASE), two whole trips. To a lab, with a number only: receive,
// check the seal, sign, report back, show a buyer. And a landrace with an SMTA: to a breeder with
// the names and the agreement, then to a lab with neither. What a receiver wasn't sent is on none
// of its screens here, nor in its local storage; with E2E_REGISTRY_DB, nothing typed, and no
// number, is in the registry's database file.
// SPDX-License-Identifier: Apache-2.0
import fs from 'node:fs';
import { createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { expect, test, devices, type Page } from '@playwright/test';
import { canonicalise, generateKeypair } from 'veilcore-records';
import {
  REAL_REGISTRY,
  openRecordRows,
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
import { checkedStrainFields, STRAIN_PROFILE } from '../src/veilcore/strain-profile';
import { NOT_GIVEN } from '../src/veilcore/sample-number';
import { sealCustody } from '../src/veilcore/vault';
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
  { lang: 'en', locale: 'en-US', o: enO, p: enP, l: enL, cancel: 'Cancel' },
  {
    lang: 'de',
    locale: 'de-DE',
    o: { ...enO, ...deO },
    p: { ...enP, ...deP },
    l: { ...enL, ...deL },
    cancel: 'Abbrechen',
  },
  {
    lang: 'es',
    locale: 'es-AR',
    o: { ...enO, ...esO },
    p: { ...enP, ...esP },
    l: { ...enL, ...esL },
    cancel: 'Cancelar',
  },
  {
    lang: 'fr',
    locale: 'fr-FR',
    o: { ...enO, ...frO },
    p: { ...enP, ...frP },
    l: { ...enL, ...frL },
    cancel: 'Annuler',
  },
  {
    lang: 'ja',
    locale: 'ja-JP',
    o: { ...enO, ...jaO },
    p: { ...enP, ...jaP },
    l: { ...enL, ...jaL },
    cancel: 'キャンセル',
  },
] as const;

/** A line with its bold marks gone and its number in place, as it reads. */
const words = (line: string, number: string) => line.replace(/<\/?b>/g, '').replace('{number}', number);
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

/** A strain record, its proof code worked out as the site works it out (strain-profile.ts). */
const strainRow = (vault: string, over: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => {
  const id = `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`;
  const record = {
    profile: STRAIN_PROFILE,
    strainName: '',
    bredBy: 'Hollis Farm',
    dateCreated: '',
    breedingMethod: '',
    refId: 'KX-7',
    taxon: 'Bacillus subtilis',
    strain: { group: 'bacterium' as const, deposits: [], generation: '' },
    loggedAt: Date.UTC(2026, 11, 1, 10),
    nonce: randomBytes(32).toString('hex'),
    notes: '',
    parents: [],
    photoFingerprints: [],
    ...over,
  };
  const recordFingerprint = createHash('sha256')
    .update(canonicalise(checkedStrainFields(record)))
    .digest('hex');
  return { id, recordFingerprint, sealed: sealedRecordRow({ id, ...record, recordFingerprint, ...extra }, vault) };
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

for (const { lang, locale, o, p, l, cancel } of LANGS) {
  test.describe(`by number, in ${lang}`, () => {
    test.skip(REAL_REGISTRY, 'this part uses the stand-in registry');
    test.use({ ...PHONE, locale });

    test(`asks who it is for, then sends a number or the names (${lang})`, async ({ page }) => {
      test.setTimeout(240_000);
      const errors = watch(page);
      const vault = await standIn(page, 'breeder');
      const withSmta = row(vault, {
        strainName: 'Harbour Mist',
        bredBy: 'Hollis Farm',
        dateCreated: '2024-05-06',
        notes: 'SMTA: 00AB12\nCollection or community: Banco Comunitario\n\nmy notes',
      });
      const taxon = 'Cannabis sativa';
      const plain = row(vault, { strainName: 'Harbour Mist', bredBy: 'Hollis Farm', taxon });
      const strain = strainRow(vault);
      // Received by number, so its maker is the stored English "Not given by the sender".
      const byNumber = strainRow(
        vault,
        { strainName: 'Sample 48271-95306', bredBy: NOT_GIVEN, refId: '' },
        {
          receivedFrom: `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`,
          receivedAt: Date.UTC(2026, 11, 2, 10),
        },
      );
      const pending = row(vault, {
        strainName: 'Harbour Mist',
        bredBy: 'Hollis Farm',
        notes: 'Country of origin: MEX\nVariety registration pending: ZZ-2026-7\n\nmy notes',
      });
      const offers: { iv: string; ct: string }[] = [];
      let shown: string[] = [];
      const handlers = recordsHandlers([withSmta.sealed, plain.sealed, strain.sealed, byNumber.sealed, pending.sealed]);
      handlers['GET /api/records/:record/disclosure'] = (route) => json(route, 200, { show: shown });
      handlers['POST /transfers'] = (route, _url, body) => {
        offers.push((body as { sealedOffer: { iv: string; ct: string } }).sealedOffer);
        return json(route, 200, { transferId: `TR-0A1B2C3${offers.length}`, claimCode: 'ab'.repeat(16) });
      };
      for (let i = 1; i <= 9; i++)
        handlers[`POST /transfers/TR-0A1B2C3${i}/custody`] = (route, _url, body) =>
          json(route, 200, { transferId: `TR-0A1B2C3${i}`, sample: (body as { sample: unknown }).sample });
      await isolate(page, handlers);

      const dialog = page.getByRole('dialog');
      const see = page.locator('[data-they-see]');
      const makeButton = page.getByRole('button', { name: l['app.lab.send.make'], exact: true });
      const forWhom = (k: 'forLab' | 'forOther') =>
        page.getByRole('radio', { name: l[`app.lab.send.${k}`], exact: true });
      const open = async (id: string) => {
        await page.goto(`/record/${id}`);
        await page.getByText(p['app.plant.action.sendToLab'], { exact: true }).click();
        await expect(forWhom('forLab')).toBeVisible();
      };
      const noNumberYet = async () => expect(await dialog.innerText()).not.toMatch(NUMBER);
      const make = async (x: { id: string; recordFingerprint: string }) => {
        await makeButton.click();
        const codeEl = page.getByText(/^TR-[0-9A-F]{8}\./);
        await expect(codeEl).toBeVisible();
        return openOffer((await codeEl.innerText()).trim(), x.id, x.recordFingerprint, offers[offers.length - 1]);
      };

      // As it opens: one question, neither answer picked, and nothing else to fill in.
      await open(withSmta.id);
      for (const answer of await dialog.getByRole('radio').all()) await expect(answer).not.toBeChecked();
      await expect(see).toHaveCount(0);
      await expect(dialog.getByRole('textbox')).toHaveCount(0);
      await expect(makeButton).toBeDisabled();
      await shot(page, `ask-${lang}`);

      // A lab: no names. The name typed for them doesn't change what goes.
      await forWhom('forLab').check();
      await expect(see).toHaveAttribute('data-they-see', 'number');
      await expect(see).toContainText(l['app.lab.send.numberHelp']);
      await expect(page.getByLabel(l['app.lab.send.from'])).toHaveCount(0);
      await page.getByLabel(l['app.lab.send.who']).fill('A Breeder & Buyer');
      await expect(see).toHaveAttribute('data-they-see', 'number');
      // The agreement is asked about: no answer, no code. A No is said plainly.
      const terms = page.locator('[data-origin-group="agreements"]');
      await expect(terms).toHaveAttribute('data-send', 'ask');
      await expect(makeButton).toBeDisabled();
      await expect(page.locator('[data-origin-group="community"]').getByRole('checkbox')).not.toBeChecked();
      await shot(page, `lab-permits-${lang}`);
      await terms.getByRole('radio', { name: l['app.lab.recv.no'], exact: true }).check();
      const leftOut = page.locator('[data-origin-left-out="agreements"]');
      await expect(leftOut).toContainText(o['app.origin.travel.agreementsLeftOut']);
      await expect(leftOut).toContainText('00AB12');
      await expect(makeButton).toBeEnabled();
      await shot(page, `lab-permits-no-${lang}`);
      // Another receiver, another answer: asked again.
      await forWhom('forOther').check();
      await expect(terms).toHaveAttribute('data-send', 'ask');
      await expect(makeButton).toBeDisabled();
      await forWhom('forLab').check();
      await expect(terms).toHaveAttribute('data-send', 'ask');

      // No number anywhere before there is a code: closing loses nothing someone may have written down.
      await page.getByRole('button', { name: l['app.lab.send.addSample'] }).click();
      await expect(page.getByLabel(l['app.lab.send.sampleId'])).toHaveValue('');
      await noNumberYet();
      await page.getByRole('button', { name: cancel, exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await open(withSmta.id);
      await noNumberYet();
      await expect(makeButton).toBeDisabled();
      expect(offers).toHaveLength(0);

      // The code, and with it the one number, to write and nothing else.
      await forWhom('forLab').check();
      await page.getByLabel(l['app.lab.send.who']).fill('lab@e2e');
      await terms.getByRole('radio', { name: l['app.lab.recv.no'], exact: true }).check();
      const sent = await make(withSmta);
      const write = page.locator('[data-write-number]');
      const number = NUMBER.exec(await write.innerText())?.[0] ?? '';
      expect(number).toMatch(NUMBER);
      await expect(write).toHaveText(words(l['app.lab.send.writeNumber'], number));
      const went = page.locator('[data-went]');
      await expect(went).toHaveText(l['app.lab.send.wentNumber']);
      expect(sent).toMatchObject({
        strainName: `Sample ${number}`,
        bredBy: '',
        dateCreated: '',
        agreementsLeftOut: true,
      });
      expect(JSON.stringify(sent)).not.toMatch(/Harbour|Hollis|2024-05-06|00AB12|Banco|from/);
      await shot(page, `lab-code-${lang}`);

      // Closed, reloaded: the same number, with the record.
      await page.goto(`/record/${withSmta.id}`);
      await page.getByRole('button', { name: p['app.plant.technicalDetails'] }).click();
      const kept = page.locator('[data-sample-number]');
      await expect(kept).toHaveCount(1);
      await expect(kept).toContainText(number);
      await expect(kept).toContainText('lab@e2e');
      await kept.scrollIntoViewIfNeeded();
      await shot(page, `kept-${lang}`);

      // A breeder or buyer: the names, listed, and who it's from is theirs to type. No agreement, no question.
      shown = ['existence', 'name', 'bred-by'];
      await open(plain.id);
      await forWhom('forOther').check();
      await expect(see).toHaveAttribute('data-they-see', 'names');
      await expect(see).toContainText('Harbour Mist · Hollis Farm');
      await expect(see).toContainText(taxon);
      await expect(page.locator('[data-origin-travels]')).toHaveCount(0);
      await expect(page.getByLabel(l['app.lab.send.from'])).toHaveValue('');
      await page.getByLabel(l['app.lab.send.from']).fill('Hilltop Seeds');
      await page.getByLabel(l['app.lab.send.who']).fill('buyer@e2e');
      await shot(page, `breeder-${lang}`);
      const named = await make(plain);
      expect(named).toMatchObject({ strainName: 'Harbour Mist', bredBy: 'Hollis Farm', taxon, from: 'Hilltop Seeds' });
      expect(named).not.toHaveProperty('agreementsLeftOut');
      await expect(went).toHaveText(
        l['app.lab.send.namesGo'].replace('{details}', 'Harbour Mist · Hollis Farm · Hilltop Seeds'),
      );
      // They got the names, so they aren't told to write only a number.
      await expect(write).toHaveText(
        words(l['app.lab.send.writeNumberNamed'], NUMBER.exec(await write.innerText())![0]),
      );
      await shot(page, `breeder-code-${lang}`);

      // The breeder's names switched off; what is already public is said once, only then.
      await open(plain.id);
      await forWhom('forOther').check();
      await expect(page.locator('[data-already-public]')).toHaveCount(0);
      await see.getByRole('button', { name: l['app.lab.send.dropNames'] }).click();
      await expect(page.locator('[data-already-public]')).toHaveCount(1);
      await page.getByLabel(l['app.lab.send.who']).fill('buyer@e2e');
      await shot(page, `breeder-no-names-${lang}`);
      expect(JSON.stringify(await make(plain))).not.toMatch(/Harbour|Hollis|Hilltop/);

      // A lab that needs the names: added on the same screen. With an agreement, a Yes sends it.
      await open(withSmta.id);
      await forWhom('forLab').check();
      await see.getByRole('button', { name: l['app.lab.send.addNames'] }).click();
      await expect(see).toContainText('Harbour Mist · Hollis Farm · 2024-05-06');
      await page.getByLabel(l['app.lab.send.who']).fill('lab@e2e');
      await terms.getByRole('radio', { name: l['app.lab.recv.yes'], exact: true }).check();
      await shot(page, `lab-names-permits-yes-${lang}`);
      const both = await make(withSmta);
      expect(both).toMatchObject({ strainName: 'Harbour Mist', origin: { smta: '00AB12' } });
      expect(both).not.toHaveProperty('agreementsLeftOut');

      // A strain: its kind and species are both sent, so both are shown.
      await open(strain.id);
      await forWhom('forLab').check();
      await expect(see).toContainText('· Bacillus subtilis');
      await expect(page.locator('[data-integrity]')).toHaveCount(0);
      await page.getByLabel(l['app.lab.send.who']).fill('lab@e2e');
      await shot(page, `strain-${lang}`);
      expect(await make(strain)).toMatchObject({
        strainName: expect.stringMatching(/^Sample \d{5}-\d{5}$/),
        bredBy: NOT_GIVEN,
        taxon: 'Bacillus subtilis',
        strain: { group: 'bacterium', deposits: [], generation: '' },
      });

      // One received by number, passed on with its names: every word in the reader's language.
      await open(byNumber.id);
      await forWhom('forOther').check();
      await expect(see).toContainText(`Sample 48271-95306 · ${l['app.lab.facts.notGivenBy']}`);
      if (lang !== 'en') await expect(see).not.toContainText(NOT_GIVEN);
      await shot(page, `passed-on-${lang}`);

      // A country and a pending registration: no question, but what stays behind is named, and the
      // receiver learns only that something did.
      await open(pending.id);
      await forWhom('forOther').check();
      await expect(terms).toHaveAttribute('data-send', 'no');
      await expect(leftOut).toContainText(o['app.origin.travel.agreementsLeftOut']);
      await expect(leftOut).toContainText(o['app.origin.x.registrationPending'].replace('{v}', 'ZZ-2026-7'));
      await expect(leftOut).toContainText(o['app.origin.x.country'].replace('{v}', 'MEX'));
      await page.getByLabel(l['app.lab.send.who']).fill('buyer@e2e');
      if (lang === 'ja') expect(await dialog.innerText()).not.toMatch(/。 /);
      await shot(page, `registration-left-out-${lang}`);
      const without = await make(pending);
      expect(without.agreementsLeftOut).toBe(true);
      expect(JSON.stringify(without)).not.toMatch(/MEX|ZZ-2026-7/);
      expectNoErrors(errors);
    });

    test(`closed while the code is being made, then opened again (${lang})`, async ({ page }) => {
      const errors = watch(page);
      const vault = await standIn(page, 'breeder');
      const plain = row(vault, { strainName: 'Harbour Mist', bredBy: 'Hollis Farm' });
      const handlers = recordsHandlers([plain.sealed]);
      let answer: () => void = () => undefined;
      let n = 0;
      handlers['POST /transfers'] = async (route) => {
        n++;
        await new Promise<void>((done) => (answer = done));
        return json(route, 200, { transferId: `TR-0A1B2C3${n}`, claimCode: 'ab'.repeat(16) });
      };
      for (const i of [1, 2])
        handlers[`POST /transfers/TR-0A1B2C3${i}/custody`] = (route, _url, body) =>
          json(route, 200, { transferId: `TR-0A1B2C3${i}`, sample: (body as { sample: unknown }).sample });
      await isolate(page, handlers);
      await page.goto(`/record/${plain.id}`);
      const dialog = page.getByRole('dialog');
      const start = page.getByText(p['app.plant.action.sendToLab'], { exact: true });
      const makeButton = page.getByRole('button', { name: l['app.lab.send.make'], exact: true });
      const give = (who: string) =>
        dialog.getByText(l['app.lab.send.giveWithResults'].replace('{handle}', who), { exact: true });

      // With the tube's own label typed, opened again before the answer comes.
      await start.click();
      await page.getByRole('radio', { name: l['app.lab.send.forLab'], exact: true }).check();
      await page.getByLabel(l['app.lab.send.who']).fill('lab@e2e');
      await page.getByRole('button', { name: l['app.lab.send.addSample'] }).click();
      await page.getByLabel(l['app.lab.send.sampleId']).fill('BLU-07');
      await makeButton.click();
      await expect.poll(() => n).toBe(1);
      await dialog.getByRole('button', { name: l['app.lab.send.hide'], exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await start.click();
      await expect(page.getByLabel(l['app.lab.send.who'])).toHaveValue('lab@e2e');
      await expect(makeButton).toBeDisabled();
      answer();
      await expect(give('lab@e2e')).toBeVisible();
      const number = page.locator('[data-write-number]');
      await expect(number).toHaveText(words(l['app.lab.send.number'], NUMBER.exec(await number.innerText())![0]));
      await expect(page.locator('[data-sample-sent]')).toContainText('BLU-07');
      await shot(page, `reopened-${lang}`);
      await dialog.getByRole('button').last().click();
      await expect(dialog).toHaveCount(0);

      // Nothing of that is left in the next one; this time the answer comes while it is closed.
      await start.click();
      await expect(dialog.getByRole('textbox')).toHaveCount(0);
      await page.getByRole('radio', { name: l['app.lab.send.forOther'], exact: true }).check();
      await page.getByLabel(l['app.lab.send.who']).fill('buyer@e2e');
      await makeButton.click();
      await expect.poll(() => n).toBe(2);
      await dialog.getByRole('button', { name: l['app.lab.send.hide'], exact: true }).click();
      await expect(dialog).toHaveCount(0);
      const saved = page.waitForResponse(/TR-0A1B2C32\/custody/);
      answer();
      await saved;
      await start.click();
      await expect(give('buyer@e2e')).toBeVisible();
      await expect(number).toHaveText(
        words(l['app.lab.send.writeNumberNamed'], NUMBER.exec(await number.innerText())![0]),
      );
      expectNoErrors(errors);
    });

    test(`nothing in the form can change while its code is being made (${lang})`, async ({ page }) => {
      const errors = watch(page);
      const vault = await standIn(page, 'breeder');
      const rec = row(vault, {
        strainName: 'Harbour Mist',
        bredBy: 'Hollis Farm',
        dateCreated: '2024-05-06',
        notes: 'SMTA: 00AB12\nCollection or community: Banco Comunitario\n\nmy notes',
      });
      const handlers = recordsHandlers([rec.sealed]);
      let answer: () => void = () => undefined;
      let box: { iv: string; ct: string } | undefined;
      handlers['POST /transfers'] = async (route, _url, body) => {
        box = (body as { sealedOffer: { iv: string; ct: string } }).sealedOffer;
        await new Promise<void>((done) => (answer = done));
        return json(route, 200, { transferId: 'TR-0A1B2C31', claimCode: 'ab'.repeat(16) });
      };
      handlers['POST /transfers/TR-0A1B2C31/custody'] = (route, _url, body) =>
        json(route, 200, { transferId: 'TR-0A1B2C31', sample: (body as { sample: unknown }).sample });
      await isolate(page, handlers);
      await page.goto(`/record/${rec.id}`);
      const dialog = page.getByRole('dialog');
      const start = page.getByText(p['app.plant.action.sendToLab'], { exact: true });
      await start.click();
      const lab = page.getByRole('radio', { name: l['app.lab.send.forLab'], exact: true });
      await page.getByRole('radio', { name: l['app.lab.send.forOther'], exact: true }).check();
      await page.getByLabel(l['app.lab.send.from']).fill('Hilltop Seeds');
      await page.getByLabel(l['app.lab.send.who']).fill('buyer@e2e');
      await page
        .locator('[data-origin-group="agreements"]')
        .getByRole('radio', { name: l['app.lab.recv.yes'], exact: true })
        .check();
      await page.getByRole('button', { name: l['app.lab.send.addSample'] }).click();
      await page.getByRole('button', { name: l['app.lab.send.make'], exact: true }).click();
      await expect.poll(() => !!box).toBe(true);

      // Every control is off but the way out; closed and opened again, still off.
      const allLocked = async () => {
        await expect(lab).toBeDisabled();
        for (const kind of ['radio', 'checkbox', 'textbox', 'button'] as const)
          for (const c of await dialog.getByRole(kind).all())
            if ((await c.innerText()) !== l['app.lab.send.hide']) await expect(c).toBeDisabled();
        // A date box is none of these roles.
        for (const c of await dialog.locator('input, textarea').all()) await expect(c).toBeDisabled();
      };
      await allLocked();
      await shot(page, `sending-${lang}`);
      await dialog.getByRole('button', { name: l['app.lab.send.hide'], exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await start.click();
      await allLocked();
      await expect(page.locator('[data-they-see]')).toHaveAttribute('data-they-see', 'names');

      // The code screen says what the sealed offer holds.
      answer();
      const went = page.locator('[data-went]');
      await expect(went).toHaveText(
        l['app.lab.send.namesGo'].replace('{details}', 'Harbour Mist · Hollis Farm · 2024-05-06 · Hilltop Seeds'),
      );
      const code = (await page.getByText(/^TR-[0-9A-F]{8}\./).innerText()).trim();
      expect(openOffer(code, rec.id, rec.recordFingerprint, box!)).toMatchObject({
        strainName: 'Harbour Mist',
        bredBy: 'Hollis Farm',
        dateCreated: '2024-05-06',
        from: 'Hilltop Seeds',
        origin: { smta: '00AB12' },
      });
      expectNoErrors(errors);
    });

    test(`a code that couldn't be made after the form was closed is said on the page (${lang})`, async ({ page }) => {
      const vault = await standIn(page, 'breeder');
      const plain = row(vault, { strainName: 'Harbour Mist', bredBy: 'Hollis Farm' });
      const handlers = recordsHandlers([plain.sealed]);
      let fail: (() => void) | undefined;
      handlers['POST /transfers'] = async (route) => {
        await new Promise<void>((done) => (fail = done));
        return route.abort('internetdisconnected');
      };
      await isolate(page, handlers);
      await page.goto(`/record/${plain.id}`);
      const dialog = page.getByRole('dialog');
      const start = page.getByText(p['app.plant.action.sendToLab'], { exact: true });
      const failed = page.locator('[data-send-failed]');
      await start.click();
      await page.getByRole('radio', { name: l['app.lab.send.forLab'], exact: true }).check();
      await page.getByLabel(l['app.lab.send.who']).fill('lab@e2e');
      await page.getByRole('button', { name: l['app.lab.send.make'], exact: true }).click();
      await expect.poll(() => !!fail).toBe(true);
      await dialog.getByRole('button', { name: l['app.lab.send.hide'], exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await expect(failed).toHaveCount(0);
      fail!();
      await expect(failed).toContainText(l['app.lab.send.failedClosed'].replace('{handle}', 'lab@e2e'));
      if (lang !== 'en') await expect(failed).not.toContainText('registry');
      await failed.scrollIntoViewIfNeeded();
      await shot(page, `failed-${lang}`);
      // Back into the form, as it was, free to change and to try again; said once, there.
      await failed.getByRole('button', { name: l['app.lab.send.openAgain'] }).click();
      await expect(page.getByLabel(l['app.lab.send.who'])).toHaveValue('lab@e2e');
      await expect(page.getByLabel(l['app.lab.send.who'])).toBeEnabled();
      await expect(page.getByRole('button', { name: l['app.lab.send.make'], exact: true })).toBeEnabled();
      await expect(dialog.getByRole('alert')).toHaveCount(1);
      await expect(failed).toHaveCount(0);
      await dialog.getByRole('button', { name: cancel, exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await expect(failed).toHaveCount(0);
    });

    test(`"Fix a mistake" on a strain received by number leaves its unnamed maker alone (${lang})`, async ({
      page,
    }) => {
      const errors = watch(page);
      const vault = await standIn(page, 'breeder');
      const strain = strainRow(
        vault,
        { strainName: 'Sample 48271-95306', bredBy: NOT_GIVEN, refId: '' },
        {
          receivedFrom: `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`,
          receivedAt: Date.UTC(2026, 11, 2, 10),
          // As the app makes every record. One without it is given it, and saved, when it is first
          // opened (records.ts withNameSalts), and then "nothing was saved" couldn't be checked.
          nameSalt: randomBytes(32).toString('hex'),
        },
      );
      const handlers = recordsHandlers([strain.sealed]);
      const keep = handlers['PUT /api/records'];
      const saved: { id: string }[] = [];
      handlers['PUT /api/records'] = (route, url, body) => {
        saved.push(...(body as { id: string }[]));
        return keep(route, url, body);
      };
      await isolate(page, handlers);
      await page.goto(`/record/${strain.id}`);
      await page.getByText(p['app.plant.action.fix'], { exact: true }).click();
      const dialog = page.getByRole('dialog');
      const maker = dialog.getByPlaceholder(l['app.lab.facts.notGivenBy'], { exact: true });
      const check = dialog.getByRole('button', { name: p['app.plant.fix.check'] });
      await expect(maker).toHaveValue('');
      if (lang !== 'en') await expect(dialog).not.toContainText(NOT_GIVEN);
      await shot(page, `fix-${lang}`);
      // Nothing touched, or typed and taken back: nothing to correct.
      await expect(check).toBeDisabled();
      await maker.fill('Hollis Farm');
      await expect(check).toBeEnabled();
      await check.click();
      await expect(dialog.locator('.MuiChip-root')).toHaveCount(1);
      await maker.fill('');
      await expect(check).toBeDisabled();
      await maker.fill('  ');
      await expect(check).toBeDisabled();
      expect(saved).toHaveLength(0);
      // Something else corrected: that alone is the change, and the stored value stays as it was.
      await maker.fill('');
      await dialog.getByLabel(p['app.plant.fix.notes']).fill('cold on arrival');
      await check.click();
      await expect(dialog.locator('.MuiChip-root')).toHaveCount(1);
      await expect(dialog.locator('.MuiChip-root')).toHaveText(p['app.plant.fix.field.notes']);
      await dialog.getByLabel(p['app.plant.fix.why']).fill('forgot it');
      await dialog.getByRole('button', { name: p['app.plant.fix.issue'] }).click();
      await expect(page).not.toHaveURL(new RegExp(`${strain.id}$`));
      await expect.poll(() => saved.filter((r) => r.id !== strain.id).length).toBeGreaterThan(0);
      const fixed = openRecordRows(saved, vault).find((r) => r.id !== strain.id) as unknown as Record<string, unknown>;
      expect(fixed).toMatchObject({ bredBy: NOT_GIVEN, notes: 'cold on arrival', strainName: 'Sample 48271-95306' });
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
          agreementsLeftOut: true,
        },
      );
      await isolate(page, recordsHandlers([received.sealed]));
      await page.goto('/records');
      await expect(page.getByText(l['app.lab.card.numberOnly'])).toBeVisible();
      await shot(page, `by-number-lab-home-${lang}`);
      await page.goto(`/record/${received.id}`);
      await expect(page.getByText(l['app.lab.facts.numberOnly'].replace('{name}', 'Sample 48271-95306'))).toBeVisible();
      await expect(page.locator('[data-agreements-left-out]')).toHaveText(o['app.origin.travel.receivedWithout']);
      await shot(page, `by-number-lab-${lang}`);
      expectNoErrors(errors);
    });

    test(`the sent number is signed as sent however the lab writes it, and an empty box doesn't "differ" (${lang})`, async ({
      page,
    }) => {
      const errors = watch(page);
      const vault = await standIn(page, 'lab');
      await page.addInitScript(
        (k) => localStorage.setItem('veilcore.attester.v1', JSON.stringify({ keypair: k, role: 'laboratory' })),
        await generateKeypair(),
      );
      const sent = '60916-61196';
      const transferId = 'TR-0A1B2C32';
      const offerKey = randomBytes(32).toString('base64url');
      const receivedFrom = `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`;
      const fingerprint = randomBytes(32).toString('hex');
      const received = row(
        vault,
        { strainName: `Sample ${sent}`, taxon: 'Cannabis sativa' },
        {
          receivedFrom,
          receivedFromCommitment: fingerprint,
          receivedAt: Date.UTC(2026, 11, 2, 10),
          transferId,
          offerKeys: { [transferId]: offerKey },
          nameSalt: randomBytes(32).toString('hex'),
        },
      );
      const sample = await sealCustody(offerKey, transferId, 'sample', {
        sampleId: sent,
        salt: randomBytes(32).toString('base64url'),
      });
      await isolate(page, {
        ...recordsHandlers([received.sealed]),
        [`GET /transfers/${transferId}/custody`]: (route) => json(route, 200, { transferId, sample }),
        'GET /verify/:record': (route) => json(route, 200, { recordFingerprint: fingerprint }),
      });
      await page.goto(`/record/${received.id}`);
      await page.getByText(p['app.plant.action.signReceipt'], { exact: true }).first().click();
      const box = page.getByLabel(l['app.lab.recv.sampleIdOnArrival']);
      const differs = page.locator('[data-arrival-differs]');
      const empty = page.locator('[data-arrival-empty]');
      const statement = page.locator('[data-receipt-statement]');
      await expect(box).toHaveValue('');
      await expect(empty).toContainText(l['app.lab.recv.notFilledIn']);
      await expect(differs).toHaveCount(0);
      await shot(page, `arrival-empty-${lang}`);

      const label = (v: string) => l['app.lab.custody.sample'].replace('{v}', v);
      for (const typed of [
        '6091661196',
        '60916 – 61196',
        '６０９１６－６１１９６',
        'No. 60916 61196',
        label('60916 61196'),
      ]) {
        await box.fill(typed);
        await expect(statement).toContainText(label(sent));
        await expect(differs).toHaveCount(0);
        await expect(empty).toHaveCount(0);
      }
      await shot(page, `arrival-same-${lang}`);
      await box.fill('6091661197');
      await expect(differs).toContainText('6091661197');
      await expect(statement).toContainText(label('6091661197'));
      await expect(empty).toHaveCount(0);
      expectNoErrors(errors);
    });
  });
}

test.describe('from one record to another', () => {
  test.skip(REAL_REGISTRY, 'this part uses the stand-in registry');
  test.use({ ...PHONE, locale: 'en-US' });

  test('one record’s send form, and its failure, never show on the next record’s page', async ({ page }) => {
    const vault = await standIn(page, 'breeder');
    const [first, second] = ['Harbour Mist', 'Quiet Cove'].map((strainName) => row(vault, { strainName }));
    const handlers = recordsHandlers([first.sealed, second.sealed]);
    handlers['POST /transfers'] = (route) => route.abort('internetdisconnected');
    await isolate(page, handlers);
    await page.goto(`/record/${first.id}`);
    await page.getByText(enP['app.plant.action.sendToLab'], { exact: true }).click();
    await page.getByRole('radio', { name: 'A breeder or buyer', exact: true }).check();
    await page.getByLabel(enL['app.lab.send.who']).fill('buyer@e2e');
    await page.getByRole('button', { name: enL['app.lab.send.make'], exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('alert')).toHaveCount(1);
    // On to the other record without a reload, as a link in the app does.
    await page.evaluate((to) => {
      history.pushState({}, '', to);
      dispatchEvent(new PopStateEvent('popstate', { state: {} }));
    }, `/record/${second.id}`);
    await expect(page.getByRole('heading', { name: 'Quiet Cove' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('[data-send-failed]')).toHaveCount(0);
    await page.getByText(enP['app.plant.action.sendToLab'], { exact: true }).click();
    await expect(page.getByRole('dialog')).toContainText('Quiet Cove');
    await expect(page.locator('[data-choice][data-picked="none"]')).toHaveCount(1);
    await page.getByRole('radio', { name: 'A lab', exact: true }).check();
    await expect(page.getByLabel(enL['app.lab.send.who'])).toHaveValue('');
  });
});

const DB = process.env.E2E_REGISTRY_DB ?? '';

test('the whole trip to a lab, by number: send, receive, sign, report, show a buyer', async ({ browser }) => {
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
  await breeder.getByLabel('A lab', { exact: true }).check();
  await breeder.getByLabel('Their name or business').fill(`lab ${u}`);
  await breeder.getByRole('button', { name: /Add the sample.s label and seal/ }).click();
  await breeder.getByLabel(/Seal or bag number/).fill('4471');
  await breeder.getByRole('button', { name: /^Make a code$/ }).click();
  const codeEl = breeder.getByText(/^TR-[0-9A-F]{8}\./);
  await expect(codeEl).toBeVisible();
  const code = (await codeEl.innerText()).trim();
  const number = NUMBER.exec(await breeder.locator('[data-write-number]').innerText())?.[0] ?? '';
  expect(number).toMatch(NUMBER);
  await breeder.getByRole('button', { name: /^Done$/ }).click();
  // Reloaded before anyone used the code: the waiting line still has the number that is on the tube.
  await breeder.reload();
  await expect(breeder.getByText(/waiting/).first()).toBeVisible();
  await expect(breeder.getByRole('alert').filter({ hasText: number })).toBeVisible();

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
  await expect(lab.locator('[data-receipt-statement]')).toContainText(`A sample sent as “Sample ${number}”`);
  // The lab types what is on the tube: the number is said beside the box, never filled in for it.
  const onArrival = lab.getByLabel('Sample ID on arrival');
  await expect(onArrival).toHaveValue('');
  await expect(lab.locator('[data-arrival-form]')).toContainText(`The sender’s record says ${number}.`);
  // Empty is not "different": nothing was read yet.
  const differs = lab.locator('[data-arrival-differs]');
  const empty = lab.locator('[data-arrival-empty]');
  await expect(empty).toContainText(enL['app.lab.recv.notFilledIn']);
  await expect(empty).toContainText('Sample ID not confirmed on arrival');
  await expect(differs).toHaveCount(0);
  await shot(lab, 'arrival-en');
  // Another number differs, however it is written.
  const other = `${number.slice(0, -1)}${(Number(number.slice(-1)) + 1) % 10}`.replace('-', ' ');
  await onArrival.fill(other);
  await expect(differs).toContainText(`Sample ID differs: sent ${number}, received ${other}`);
  await expect(empty).toHaveCount(0);
  // The same digits spaced another way are the sent number, and that is what is signed.
  await onArrival.fill(`Sample ${number.replace('-', ' ')}`);
  await expect(differs).toHaveCount(0);
  await expect(lab.locator('[data-receipt-statement]')).toContainText(`On arrival: Sample ${number} · seal 4471`);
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
  await expect(lab.locator('[data-arrival-details]')).toContainText(`Sample ${number} · seal 4472`);
  await expect(lab.locator('[data-custody-line]')).toHaveCount(1);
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
  await breeder.getByRole('button', { name: /Get the link/ }).click();
  await breeder.getByLabel('Put the name in the link').check();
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

test('a landrace with an SMTA: to a breeder with names and agreement, to a lab with neither', async ({ browser }) => {
  test.skip(!REAL_REGISTRY, 'needs a real registry: set E2E_API_BASE and build with it');
  test.setTimeout(420_000);
  const u = Date.now().toString(36).toUpperCase();
  const name = `Sierra Blanca ${u}`;
  const smta = `SMTA${u}`;
  const from = `Hollis Farm ${u}`;
  const person = async () => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const errors = watch(page);
    await isolate(page);
    return { ctx, page, errors };
  };
  const A = await person();
  await A.page.goto('/records');
  await A.page.locator('main').getByRole('link', { name: 'Make a record', exact: true }).click();
  await startPlant(A.page);
  await A.page.getByLabel(/Plant or line name/).fill(name);
  await A.page.getByRole('radio', { name: 'A landrace or heirloom kept by a community' }).check();
  await A.page.getByRole('button', { name: /Next: check it/ }).click();
  const step = A.page.locator('[data-origin-step]');
  await step.getByLabel('SMTA number').fill(smta);
  await step.getByRole('button', { name: /Next: check it/ }).click();
  await A.page.getByRole('button', { name: /Seal it/ }).click();
  await A.page.getByRole('button', { name: /Go on without waiting/ }).click({ timeout: 90_000 });
  const recordId = await A.page.evaluate(
    () => Object.keys(JSON.parse(localStorage.getItem('veilcore.record-keys.v1') ?? '{}') as object)[0],
  );
  await backupAfterLogging(A.page, recordId);

  const send = async (who: 'A lab' | 'A breeder or buyer', agreements: 'Yes' | 'No') => {
    await A.page.goto(`/record/${recordId}`);
    await A.page.getByText('Send it to a lab or breeder').click();
    await A.page.getByLabel(who, { exact: true }).check();
    await A.page.getByLabel('Their name or business').fill(who);
    if (who !== 'A lab') await A.page.getByLabel(/^Your name or business/).fill(from);
    await expect(A.page.getByRole('button', { name: /^Make a code$/ })).toBeDisabled();
    await A.page.locator('[data-origin-group="agreements"]').getByRole('radio', { name: agreements }).check();
    await A.page.getByRole('button', { name: /^Make a code$/ }).click();
    const codeEl = A.page.getByText(/^TR-[0-9A-F]{8}\./);
    await expect(codeEl).toBeVisible();
    return (await codeEl.innerText()).trim();
  };
  const receive = async (code: string) => {
    const x = await person();
    await x.page.goto('/records');
    await receiveWithBackupFirst(x.page, code);
    await expect(x.page).toHaveURL(/\/record\/VEIL-/, { timeout: 60_000 });
    await x.page.getByRole('button', { name: 'Technical details' }).click();
    const text = await x.page.locator('main').innerText();
    return { ...x, text, keeps: await x.page.evaluate(() => JSON.stringify({ ...localStorage })) };
  };

  const B = await receive(await send('A breeder or buyer', 'Yes'));
  await expect(B.page.getByRole('heading', { name })).toBeVisible();
  expect(B.text).toContain(from);
  expect(B.text).toContain(`SMTA: ${smta}`);
  await expect(B.page.locator('[data-agreements-left-out]')).toHaveCount(0);

  const L = await receive(await send('A lab', 'No'));
  await expect(L.page.getByRole('heading', { name: /^Sample \d{5}-\d{5}$/ })).toBeVisible();
  await expect(L.page.locator('[data-agreements-left-out]')).toBeVisible();
  for (const v of [name, from, smta]) {
    expect(L.text).not.toContain(v);
    expect(L.keeps).not.toContain(v);
  }
  if (DB) {
    const bytes = Buffer.concat(
      [DB, `${DB}-wal`, `${DB}-journal`].filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f)),
    );
    for (const v of [name, from, smta])
      expect(bytes.includes(Buffer.from(v, 'utf8')), `${v} in the registry’s database file`).toBe(false);
  }
  for (const x of [A, B, L]) {
    expectNoErrors(x.errors);
    await x.ctx.close();
  }
});
