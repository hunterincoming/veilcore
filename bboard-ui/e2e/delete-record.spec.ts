// Deleting a record (records.ts deleteRecord), in the built site against the stand-in registry,
// which keeps a deleted id as deleted, as the registry does (tombstones):
//   - the delete panel sits under "Technical details" and says whether the record is dated;
//   - the confirm names the record, says it can't be undone and what happens to its date;
//   - the record leaves the list, and the registry no longer holds it;
//   - its old check link says it was deleted by its holder, not "not found".
// A document's page has the same delete, under its own heading (11 Dec 2026: it had none). What it
// says is what is true of a document: looked up by its ID it is "deleted by its holder", and a
// check link already given out, which carries the sealed fields itself, goes on showing them.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  REAL_REGISTRY,
  expectNoErrors,
  holdVaultKey,
  isolate,
  json,
  newVaultKey,
  openTechnicalDetails,
  plainRowRefusal,
  saveAndCheckBackup,
  startPlant,
  untilSettled,
  watch,
} from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

type Rec = Record<string, unknown> & { id: string; recordFingerprint?: string };

/** The stand-in registry, which keeps a deleted id as deleted and says so on its check page. */
const standIn = async (page: Page) => {
  const held: { records: Rec[] } = { records: [] };
  const deleted = new Map<string, string | undefined>();
  await page.addInitScript((h) => {
    if (!localStorage.getItem('veilcore.holder.v1')) localStorage.setItem('veilcore.holder.v1', h);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, randomBytes(32).toString('hex'));
  await holdVaultKey(page, newVaultKey());
  await isolate(page, {
    'GET /api/records': (route) => json(route, 200, held.records),
    'PUT /api/records': (route, _url, body) => {
      const refusal = plainRowRefusal(body);
      if (refusal) return json(route, 400, { error: refusal });
      const sent = (body as Rec[]).filter((r) => !deleted.has(r.id));
      const ids = new Set(sent.map((r) => r.id));
      held.records = [...sent, ...held.records.filter((r) => !ids.has(r.id))];
      return json(route, 200, { ok: true });
    },
    'DELETE /api/records': (route, _url, body) => {
      const ids = ((body as { ids?: string[] })?.ids ?? []).filter((id) => held.records.some((r) => r.id === id));
      for (const id of ids) deleted.set(id, held.records.find((r) => r.id === id)?.recordFingerprint);
      held.records = held.records.filter((r) => !ids.includes(r.id));
      return json(route, 200, { removed: ids });
    },
    'GET /verify/:record': (route, url) => {
      const id = decodeURIComponent(url.pathname.split('/').pop() ?? '');
      if (!deleted.has(id)) return json(route, 404, { found: false });
      const fp = deleted.get(id);
      return json(route, 404, {
        found: false,
        deleted: true,
        deletedBy: 'record-holder',
        deletedOn: '2026-11-17',
        ...(fp ? { recordFingerprint: fp } : {}),
        anchored: false,
      });
    },
    'GET /api/licenses': (route) => json(route, 200, []),
    'PUT /api/licenses': (route) => json(route, 200, { ok: true }),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
  });
  return { held, deleted };
};

test('delete a record from its page: gone from the list and the registry, its check link says so', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  const { held } = await standIn(page);

  // A plant, sealed and saved.
  await page.goto('/new?lang=en');
  await startPlant(page);
  await page.getByLabel(/Plant or line name/).fill('Delete Me (test data)');
  await page.getByLabel(/Bred by/).fill('E2E breeder');
  await page.getByRole('button', { name: /Next: check it/ }).click();
  await page.getByRole('button', { name: /Seal it/ }).click();
  await page.getByRole('button', { name: /Go on without waiting/ }).click({ timeout: 90_000 });
  await page.getByRole('button', { name: /No report yet: skip/ }).click();
  await saveAndCheckBackup(page);
  await page.getByRole('button', { name: /Finish/ }).click();
  await expect(page.getByRole('heading', { name: 'Delete Me (test data)' })).toBeVisible();
  await expect.poll(() => held.records.length, { timeout: 30_000 }).toBe(1);
  const id = held.records[0].id;

  // The panel is under "Technical details", and says what happens to its date. The button is
  // pressed only once the section has finished opening and stopped moving (helpers.ts untilSettled).
  await page.goto(`/record/${id}?lang=en`);
  const panel = page.locator('[data-delete-record]');
  await openTechnicalDetails(page, panel.locator('[data-delete-record-button]'));
  await expect(panel.locator('[data-delete-date]')).toContainText('It isn’t in a batch yet');

  // The confirm names it and says it can't be undone; accepted, the record goes.
  let asked = '';
  page.once('dialog', (d) => {
    asked = d.message();
    void d.accept();
  });
  await panel.locator('[data-delete-record-button]').click();
  await expect(page).toHaveURL(/\/records$/);
  expect(asked).toContain('Delete “Delete Me (test data)”? This can’t be undone.');
  expect(asked).toContain('It isn’t in a batch yet');
  await expect.poll(() => held.records.length).toBe(0);
  await expect(page.getByText('Delete Me (test data)')).toHaveCount(0);

  // Its old check link: deleted by its holder, never "doesn't match any record".
  await page.goto(`/verify/${id}`);
  const gone = page.locator('[data-deleted-record]');
  await expect(gone).toContainText('was deleted by its holder');
  await expect(gone).toContainText('Its details are no longer shown.');
  // The day it was deleted, never a time of day (the registry gives only the day).
  await expect(gone).toContainText('Deleted on 2026-11-17 (UTC).');
  await expect(gone).not.toContainText('00:00');
  await expect(gone).toContainText('VeilCore’s registry has no date on Midnight for it.');
  await expect(page.locator('body')).not.toContainText('doesn’t match any record');
  expectNoErrors(errors);
});

test('delete a document from its page: gone from the registry, and a check link already given out still shows it', async ({
  page,
  context,
}) => {
  const errors = watch(page);
  const { held } = await standIn(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);

  // A document, sealed and saved.
  await page.goto('/documents/new?lang=en');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'permit.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(`Permit (test data) ${Date.now()}`),
    });
  await expect(page.locator('[data-picked-file]')).toHaveCount(1);
  await page.getByLabel('Type').click();
  await page.getByRole('option', { name: /^Lab report/ }).click();
  await page.getByLabel('Title').fill('Delete this permit (test data)');
  await page.getByLabel('Held by').fill('E2E association (test data)');
  await page.getByLabel(/^Notes/).fill('Kept in the blue folder (test data)');
  await page.getByRole('button', { name: 'Seal it' }).click();
  await expect(page).toHaveURL(/\/record\/VEIL-[0-9A-F]+$/);
  await expect.poll(() => held.records.length, { timeout: 30_000 }).toBe(1);
  const id = held.records[0].id;
  // The check link, as given to someone before the record is deleted.
  await page.getByRole('button', { name: 'Copy link: proves you had this file' }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());

  // A document has no licensing: the license address typed by hand goes back to its page.
  await page.goto(`/record/${id}/license`);
  await expect(page).toHaveURL(new RegExp(`/record/${id}$`));
  await expect(page.locator('[data-document-page]')).toBeVisible();

  // Its own heading on the page, folded: opened, it says what goes, what stays and what a link still shows.
  const fold = page.locator('[data-document-delete]');
  await expect(fold.getByRole('button', { name: 'Delete this record' })).toBeVisible();
  const panel = fold.locator('[data-delete-record]');
  await expect(panel).not.toBeVisible();
  await fold.getByRole('button', { name: 'Delete this record' }).click();
  // Pressed only once the section has finished opening and the button has stopped moving: a
  // press while it was still opening slid off the button, so no click happened and the page
  // stayed (helpers.ts untilSettled).
  await untilSettled(page, panel.locator('[data-delete-record-button]'), fold);
  await expect(panel.locator('[data-delete-text]')).toContainText(
    'Takes it off your list, and its locked copy off VeilCore’s registry for good.',
  );
  await expect(panel.locator('[data-delete-text]')).toContainText(
    'Looking it up by its record ID will say it was deleted by its holder.',
  );
  await expect(panel.locator('[data-delete-link-stays]')).toContainText(
    'A check link you already gave someone keeps working. The link itself carries the title, the notes and the other fields',
  );
  await expect(panel.locator('[data-delete-date]')).toContainText('It isn’t in a batch yet');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (process.env.E2E_SHOTS)
    await fold.screenshot({ path: path.join(process.env.E2E_SHOTS, 'document-delete-en-390.png') });

  // The confirm names it, says it can't be undone and that a link already given out keeps working.
  let asked = '';
  page.once('dialog', (d) => {
    asked = d.message();
    void d.accept();
  });
  await panel.locator('[data-delete-record-button]').click();
  await expect(page).toHaveURL(/\/records$/);
  expect(asked).toContain('Delete “Delete this permit (test data)”? This can’t be undone.');
  expect(asked).toContain('A check link you already gave someone keeps working.');
  expect(asked).toContain('It isn’t in a batch yet');
  await expect.poll(() => held.records.length).toBe(0);
  await expect(page.getByText('Delete this permit (test data)')).toHaveCount(0);

  // Looked up by its ID: deleted by its holder.
  await page.goto(`/verify/${id}`);
  await expect(page.locator('[data-deleted-record]')).toContainText('was deleted by its holder');

  // The check link given out before: exactly what the delete said. It still shows the fields it carries.
  await page.goto(link.replace(/^https?:\/\/[^/]+/, ''));
  const check = page.locator('[data-document-check]');
  await expect(check.locator('[data-document-verdict]')).toContainText('Delete this permit (test data)');
  await expect(check.locator('[data-document-facts]')).toContainText('Kept in the blue folder (test data)');
  expectNoErrors(errors);
});

test('the Delete button stays where it is while “Checking…” turns into the answer, in English and Japanese', async ({
  page,
}) => {
  const errors = watch(page);
  const { held } = await standIn(page);
  // The delete panel's date check, asked once its fold is opened, is answered only when the test
  // says so ("not in a batch yet"), so the panel is seen while it is still checking and the button
  // measured before and after. The page's own date line, read as the page opens, answers at once.
  let hold = false;
  let answer = () => {};
  await page.route(
    (u) => u.pathname.startsWith('/proof/'),
    async (route) => {
      if (hold) await new Promise<void>((r) => (answer = r));
      await json(route, 404, { error: 'not in a batch yet' });
    },
  );

  await page.goto('/documents/new?lang=en');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'permit.txt', mimeType: 'text/plain', buffer: Buffer.from(`Permit ${Date.now()}`) });
  await expect(page.locator('[data-picked-file]')).toHaveCount(1);
  await page.getByLabel('Type').click();
  await page.getByRole('option', { name: /^Lab report/ }).click();
  await page.getByLabel('Title').fill('Button stays put (test data)');
  await page.getByLabel('Held by').fill('E2E association (test data)');
  await page.getByRole('button', { name: 'Seal it' }).click();
  await expect(page).toHaveURL(/\/record\/VEIL-[0-9A-F]+$/);
  await expect.poll(() => held.records.length, { timeout: 30_000 }).toBe(1);
  const id = held.records[0].id;

  for (const [lang, open, checking, answered] of [
    ['en', 'Delete this record', 'Checking whether it is dated on Midnight', 'It isn’t in a batch yet'],
    ['ja', 'この記録を削除', 'Midnightで日付が記録されているか確認', 'まだバッチに入っていない'],
  ] as const) {
    hold = false;
    await page.goto(`/record/${id}?lang=${lang}`);
    await page.waitForLoadState('networkidle');
    const fold = page.locator('[data-document-delete]');
    hold = true;
    await fold.getByRole('button', { name: open }).click();
    const panel = fold.locator('[data-delete-record]');
    const button = panel.locator('[data-delete-record-button]');
    await untilSettled(page, button, fold);
    const date = panel.locator('[data-delete-date]');
    await expect(date).toContainText(checking);
    // Where the button is on the page, not in the window: a screenshot may scroll the window.
    const onPage = () =>
      button.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height };
      });
    const before = await onPage();
    if (process.env.E2E_SHOTS)
      await fold.screenshot({ path: path.join(process.env.E2E_SHOTS, `delete-checking-${lang}-390.png`) });
    answer();
    await expect(date).toContainText(answered);
    expect(await onPage()).toEqual(before);
    // One line said at a time; the others only hold the place.
    await expect(panel.locator('[data-delete-date-place] > :visible')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (process.env.E2E_SHOTS)
      await fold.screenshot({ path: path.join(process.env.E2E_SHOTS, `delete-answered-${lang}-390.png`) });

    // Pressed: its date is read again before the confirm, and the button says so meanwhile, so a
    // second tap isn't met with nothing. Turned down, nothing is deleted.
    let asked = '';
    page.once('dialog', (d) => {
      asked = d.message();
      void d.dismiss();
    });
    await button.click();
    await expect(button).toBeDisabled();
    await expect(button).toHaveText(lang === 'en' ? 'Checking…' : '確認中…');
    expect(await onPage()).toMatchObject({ x: before.x, y: before.y });
    answer();
    await expect.poll(() => asked).not.toBe('');
    await expect(button).toBeEnabled();
    expect(held.records.length).toBe(1);
  }
  expectNoErrors(errors);
});
