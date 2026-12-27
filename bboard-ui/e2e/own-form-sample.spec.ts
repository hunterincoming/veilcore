// A sample number for a lab's own form (components/OwnFormSample.tsx, veilcore/sample-number.ts).
//
// Against the stand-in registry, on a phone (390px). In English, the whole trip: the record's next
// step offers the number; it is shown only once the record's locked copy holds it; nothing goes to
// the lab or as a delivery, and no request carries the number in the clear; the next step and Home
// then wait for that sample's report; Home's button opens saving it, which names the sample; once
// it is saved, nothing waits. In every language: the screen is in that language, and the number
// is shown with the lines to write it by.
// SPDX-License-Identifier: Apache-2.0
import { createHash, randomBytes } from 'node:crypto';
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
  openRecordRows,
  sealedRecordRow,
  watch,
} from './helpers';
import { ownSample as enO } from '../src/i18n/app/en/own-sample';
import { ownSample as deO } from '../src/i18n/app/de/own-sample';
import { ownSample as esO } from '../src/i18n/app/es/own-sample';
import { ownSample as frO } from '../src/i18n/app/fr/own-sample';
import { ownSample as jaO } from '../src/i18n/app/ja/own-sample';

const { userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 14'];
const PHONE = { userAgent, deviceScaleFactor, isMobile, hasTouch, viewport: { width: 390, height: 844 } };
const NUMBER = /^\d{5}-\d{5}$/;

/** A plant record a link was already made for, so its next step is the DNA report. */
const plantRow = (vault: string) => {
  const id = `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`;
  const committed = {
    breedingMethod: '',
    bredBy: 'Hollis Farm',
    dateCreated: '',
    loggedAt: Date.UTC(2026, 11, 1, 10),
    nonce: randomBytes(16).toString('hex'),
    notes: '',
    parents: [],
    photoFingerprints: [],
    refId: '',
    strainName: 'Harbour Mist',
    taxon: 'Cannabis sativa',
  };
  const recordFingerprint = createHash('sha256').update(canonicalise(committed)).digest('hex');
  return { id, sealed: sealedRecordRow({ id, ...committed, recordFingerprint, grant: [] }, vault) };
};

/** The stand-in registry: records kept as the page saves them; a delivery is a failure here. */
const standIn = async (page: Page) => {
  const vault = newVaultKey();
  await page.addInitScript((h) => {
    localStorage.setItem('veilcore.holder.v1', h);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, randomBytes(32).toString('hex'));
  await holdVaultKey(page, vault);
  const record = plantRow(vault);
  let stored: Record<string, unknown>[] = [record.sealed];
  const bodies: string[] = [];
  const deliveries: string[] = [];
  const handlers: Record<string, Handler> = {
    'GET /api/records': (route) => json(route, 200, stored),
    'PUT /api/records': (route, _url, body) => {
      bodies.push(JSON.stringify(body));
      const sent = body as { id: string }[];
      const ids = new Set(sent.map((r) => r.id));
      stored = [...sent, ...stored.filter((r) => !ids.has(r.id as string))];
      return json(route, 200, { ok: true });
    },
    'GET /api/licenses': (route) => json(route, 200, []),
    'GET /api/disclosures': (route) => json(route, 200, []),
    'GET /api/records/:record/disclosure': (route) => json(route, 200, { show: [] }),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
    'POST /transfers': (route, url) => {
      deliveries.push(url.pathname);
      return json(route, 500, { error: 'no delivery in this test' });
    },
  };
  await isolate(page, handlers);
  return {
    id: record.id,
    bodies,
    deliveries,
    opened: () => openRecordRows(stored as { id: string }[], vault).find((r) => r.id === record.id),
  };
};

test.describe('a sample number for a lab’s own form', () => {
  test.skip(REAL_REGISTRY, 'this part uses the stand-in registry');
  test.use({ ...PHONE, locale: 'en-US' });

  test('made, kept locked, waited for, and answered by the report', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = watch(page);
    const reg = await standIn(page);
    await page.goto(`/record/${reg.id}`);

    // The next step offers it, with no question about the lab first.
    const next = page.locator('[data-next-step]');
    await expect(next.getByRole('heading', { name: 'Get a DNA report for this plant' })).toBeVisible();
    await next.getByRole('button', { name: enO['app.ownlab.path.action'] }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: enO['app.ownlab.askTitle'] })).toBeVisible();
    // Nothing to write down before it is made and kept.
    expect(await dialog.innerText()).not.toMatch(/\d{5}-\d{5}/);
    await expect(dialog.locator('[data-seal-consent]')).toBeVisible();
    await dialog.getByLabel(enO['app.ownlab.labName']).fill('Leaf Lab');
    await dialog.getByRole('button', { name: enO['app.ownlab.make'] }).click();

    const shown = dialog.locator('[data-own-number]');
    await expect(shown).toBeVisible();
    const number = (await shown.getAttribute('data-own-number')) ?? '';
    expect(number).toMatch(NUMBER);
    await expect(dialog).toContainText(enO['app.ownlab.write']);
    await expect(dialog).toContainText(enO['app.ownlab.strainBox']);
    await expect(dialog).toContainText(enO['app.ownlab.leaveOff']);
    await expect(dialog).toContainText(`Form won’t take the dash? Write ${number.replace('-', '')}.`);
    await expect(dialog.locator('[data-own-what]')).toHaveText(enO['app.ownlab.what']);

    // Kept in the record's locked copy, never in the clear, and nothing went as a delivery.
    const kept = reg.opened();
    expect(kept?.sampleNumbers && Object.values(kept.sampleNumbers as Record<string, string>)).toEqual([number]);
    const key = Object.keys((kept?.sampleNumbers ?? {}) as Record<string, string>)[0];
    expect(key).toMatch(/^OWN-/);
    expect((kept?.sentTo as Record<string, string>)[key]).toBe('Leaf Lab');
    for (const body of reg.bodies) {
      expect(body).not.toContain(number);
      expect(body).not.toContain(number.replace('-', ''));
      expect(body).not.toContain('Leaf Lab');
    }
    expect(reg.deliveries).toEqual([]);
    await dialog.getByRole('button', { name: enO['app.ownlab.done'] }).click();
    await expect(dialog).toHaveCount(0);

    // The next step waits for that sample's report; reopened, the same number.
    await expect(next.getByRole('heading', { name: enO['app.ownlab.next.title'] })).toBeVisible();
    await expect(next).toContainText(`Sample ${number} is with Leaf Lab.`);
    await page.reload();
    await expect(next.getByRole('heading', { name: enO['app.ownlab.next.title'] })).toBeVisible();
    // Reached from the list's send row too: the same number, waiting.
    await page.getByText('Send it to a lab or breeder', { exact: true }).click();
    await page.locator('[data-own-from-send]').click();
    await expect(dialog.locator('[data-own-number]')).toHaveAttribute('data-own-number', number);
    await dialog.getByRole('button', { name: enO['app.ownlab.done'] }).click();

    // Technical details: the number, the lab and the day, never the key it is kept under.
    await page.getByRole('button', { name: 'Technical details' }).click();
    const listed = page.locator('[data-own-sample-number]');
    await expect(listed).toHaveCount(1);
    await expect(listed).toContainText(number);
    await expect(listed).toContainText('Leaf Lab');
    await expect(listed).not.toContainText('OWN-');

    // Home: one row for it, whose button opens saving its report.
    await page.goto('/records');
    const item = page.locator('[data-pickup-item="own-sample"]');
    await expect(item).toContainText(`Harbour Mist: waiting for the DNA report on sample ${number} from Leaf Lab.`);
    await item.getByRole('button', { name: enO['app.ownlab.pickup.action'] }).click();
    await expect(page.getByRole('heading', { name: /Save your DNA report to this plant/ })).toBeVisible();
    await expect(page.locator(`[data-own-for="${number}"]`)).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles({
      name: `Report ${number}.txt`,
      mimeType: 'text/plain',
      buffer: Buffer.from(`Sample ID: ${number}\nMarkers: 23\n`),
    });
    await page.getByRole('button', { name: /^Save it to this plant$/ }).click();
    await expect(page.getByRole('heading', { name: /DNA report saved to this plant/ })).toBeVisible();
    await page.getByRole('button', { name: /Back to the plant/ }).click();

    // Answered: nothing waits for it, here or on Home, and the record says when its report was saved.
    await expect(next.getByRole('heading', { name: enO['app.ownlab.next.title'] })).toHaveCount(0);
    await page.getByRole('button', { name: 'Technical details' }).click();
    await expect(page.locator('[data-own-sample-number]')).toContainText('report saved');
    await page.goto('/records');
    await expect(page.locator('[data-pickup]').or(page.locator('[data-home-tie]')).first()).toBeVisible();
    await expect(page.locator('[data-pickup-item="own-sample"]')).toHaveCount(0);
    expect(reg.deliveries).toEqual([]);
    expectNoErrors(errors);
  });

  test('a number not sent is removed, and a new one is new', async ({ page }) => {
    const errors = watch(page);
    const reg = await standIn(page);
    await page.goto(`/record/${reg.id}`);
    const dialog = page.getByRole('dialog');
    await page.locator('[data-next-step]').getByRole('button', { name: enO['app.ownlab.path.action'] }).click();
    await dialog.getByRole('button', { name: enO['app.ownlab.make'] }).click();
    const first = (await dialog.locator('[data-own-number]').getAttribute('data-own-number')) ?? '';
    await dialog.locator('[data-own-another]').click();
    await dialog.getByRole('button', { name: enO['app.ownlab.make'] }).click();
    const second = (await dialog.locator('[data-own-number]').getAttribute('data-own-number')) ?? '';
    expect(second).toMatch(NUMBER);
    expect(second).not.toBe(first);
    await dialog.locator('[data-own-remove]').click();
    await expect(dialog).toHaveCount(0);
    // One left, waiting; the one removed is gone from the locked copy too.
    await expect(page.locator('[data-next-step]')).toContainText(`Sample ${first} is with the lab.`);
    await expect
      .poll(() => Object.values((reg.opened()?.sampleNumbers ?? {}) as Record<string, string>))
      .toEqual([first]);
    expectNoErrors(errors);
  });
});

for (const [lang, locale, o] of [
  ['de', 'de-DE', deO],
  ['es', 'es-AR', esO],
  ['fr', 'fr-FR', frO],
  ['ja', 'ja-JP', jaO],
] as const) {
  test.describe(`a sample number, in ${lang}`, () => {
    test.skip(REAL_REGISTRY, 'this part uses the stand-in registry');
    test.use({ ...PHONE, locale });

    test(`the screen and the number (${lang})`, async ({ page }) => {
      const errors = watch(page);
      const reg = await standIn(page);
      await page.goto(`/record/${reg.id}`);
      await page.locator('[data-next-step]').getByRole('button', { name: o['app.ownlab.path.action'] }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { name: o['app.ownlab.askTitle'] })).toBeVisible();
      await dialog.getByRole('button', { name: o['app.ownlab.make'] }).click();
      await expect(dialog.getByRole('heading', { name: o['app.ownlab.title'] })).toBeVisible();
      expect((await dialog.locator('[data-own-number]').getAttribute('data-own-number')) ?? '').toMatch(NUMBER);
      await expect(dialog).toContainText(o['app.ownlab.write']);
      await expect(dialog.locator('[data-own-what]')).toHaveText(o['app.ownlab.what']);
      await dialog.getByRole('button', { name: o['app.ownlab.done'] }).click();
      await expect(
        page.locator('[data-next-step]').getByRole('heading', { name: o['app.ownlab.next.title'] }),
      ).toBeVisible();
      expectNoErrors(errors);
    });
  });
}
