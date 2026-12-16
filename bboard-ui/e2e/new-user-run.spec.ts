// What a first-time user hit on veilcore.org (new-user run, 15–16 Dec 2026), against the stand-in
// registry, at phone and desktop width, in English and Japanese:
//   - a record sealed after the full backup was checked: its key section never says "No backup
//     yet", and its key date stamp is on without a second, per-record file;
//   - a record waiting for its date says how long that usually takes, and its page updates by
//     itself when the date comes (no reload); the records list says the same date as the page;
//   - the stamped key says what happened in plain words, its time in UTC;
//   - "Save my backup" on Home opens the same backup screen a new record ends on.
// All records and files are test data. E2E_SHOTS=<dir> saves the screenshots.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { buildBatch } from 'veilcore-records';
import {
  REAL_REGISTRY,
  expectNoErrors,
  holdVaultKey,
  isolate,
  json,
  newVaultKey,
  plainRowRefusal,
  watch,
  type Handler,
} from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

const SHOTS = process.env.E2E_SHOTS ?? '';
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  // "Technical details" opens with an animation: let it finish so the picture shows it whole.
  await page.waitForTimeout(800);
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
};

type Rec = Record<string, unknown> & { id: string; recordFingerprint: string };
const SPONSOR = 'http://sponsor.e2e.invalid';

const standIn = async (page: Page, { vault }: { vault: boolean }) => {
  const held: { records: Rec[] } = { records: [] };
  await page.addInitScript((holder) => {
    localStorage.setItem('veilcore.holder.v1', holder);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, randomBytes(32).toString('hex'));
  // The full backup, saved and checked before this record: the vault key is in it.
  if (vault) await holdVaultKey(page, newVaultKey());
  const handlers: Record<string, Handler> = {
    'GET /api/records': (route) => json(route, 200, held.records),
    'PUT /api/records': (route, _url, body) => {
      const refusal = plainRowRefusal(body);
      if (refusal) return json(route, 400, { error: refusal });
      const sent = body as Rec[];
      const ids = new Set(sent.map((r) => r.id));
      held.records = [...sent, ...held.records.filter((r) => !ids.has(r.id))];
      return json(route, 200, { ok: true });
    },
    'PUT /api/records/dating': (route, _url, body) =>
      json(route, 200, { ok: true, dated: (body as Rec[]).map((r) => r.id) }),
    'GET /api/licenses': (route) => json(route, 200, []),
    'PUT /api/licenses': (route) => json(route, 200, { ok: true }),
    'GET /api/disclosures': (route) => json(route, 200, []),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
  };
  await isolate(page, handlers);
  // The fee service's public status: the anchoring job runs every 60 minutes, as on veilcore.org,
  // and ran a few minutes ago.
  await page.route(`${SPONSOR}/**`, (route) =>
    json(route, 200, {
      synced: true,
      accepting: true,
      anchorer: {
        enabled: true,
        everyMinutes: 60,
        lastRunAt: new Date(Date.now() - 4 * 60_000).toISOString(),
        alert: false,
      },
    }),
  );
  return {
    held,
    /** The anchoring job's run: everything sealed goes in a batch, reported recorded on Midnight. */
    anchorAll: async (anchoredAt: string) => {
      const batch = await buildBatch(
        held.records.map((r) => r.recordFingerprint),
        'B-20261216-E2E9',
      );
      for (const [commitment, proof] of Object.entries(batch.proofs))
        handlers[`GET /proof/${commitment}`] = (route) =>
          json(route, 200, {
            ...(proof as object),
            anchor: {
              chain: 'midnight',
              network: 'preprod',
              contractAddress: '7a'.repeat(32),
              txHash: 'c3'.repeat(32),
              blockHeight: 4243,
              anchoredAt,
            },
          });
    },
  };
};

const sealDocument = async (page: Page, title: string) => {
  await page.goto('/documents/new');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'coa.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(`${title} (test data) ${Date.now()}\n`),
    });
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Held by').fill('Test Holder (made up)');
  await page.getByRole('button', { name: 'Seal it' }).click();
};

const inLang = async (page: Page, lang: 'en' | 'ja') => {
  await page.evaluate((l) => localStorage.setItem('veilcore.lang', l), lang);
  await page.reload();
};

for (const size of [
  { name: 'phone', viewport: { width: 390, height: 844 } },
  { name: 'desktop', viewport: { width: 1280, height: 900 } },
] as const) {
  test.describe(`at ${size.name} width`, () => {
    test.use({ viewport: size.viewport });

    test('a record sealed after the checked backup: its key counts as backed up, its date comes by itself, and the list agrees', async ({
      page,
    }) => {
      test.setTimeout(240_000);
      const errors = watch(page);
      await page.clock.install();
      const reg = await standIn(page, { vault: true });
      await sealDocument(page, 'Test COA 2');
      await expect(page).toHaveURL(/\/record\/VEIL-[0-9A-F]+$/);
      const recordUrl = new URL(page.url()).pathname;

      // Waiting for its date: when it usually comes, from the job's own schedule.
      const date = page.locator('[data-document-date]');
      await expect(date).toHaveAttribute('data-document-date', 'wait');
      await expect(date).toContainText('with the next group of records');
      await expect(date).toContainText('about every 60 minutes on the test network');
      await expect(date).not.toContainText('waiting for a batch');

      // The key: in the backup already (its locked copy, under the backed-up vault key).
      const tech = page.locator('[data-document-technical]');
      await tech.getByRole('button', { name: 'Technical details' }).click();
      await expect(tech).not.toContainText('No backup yet');
      // Said as what it is: covered through the locked copy, which needs the file and VeilCore's
      // copy. No file of these keys was ever downloaded, so the button doesn't say "again".
      await expect(tech.locator('[data-record-keys-covered]')).toContainText(
        'Covered by your backup. Getting these keys back that way needs both your backup file and the locked copy',
      );
      await expect(tech.getByRole('button', { name: 'Download the backup (secret)' })).toBeVisible();
      await expect(tech.getByRole('button', { name: 'Download the backup again' })).toHaveCount(0);
      const stamp = tech.locator('[data-key-stamp-button]');
      await expect(stamp).toHaveText('Add the key date stamp');
      await expect(stamp).toBeEnabled();
      await shot(page, `${size.name}-en-1-waiting-key-backed-up`);
      await inLang(page, 'ja');
      await page.locator('[data-document-technical]').getByRole('button').first().click();
      await expect(page.locator('[data-key-stamp-button]')).toHaveText('鍵の日付スタンプを付ける');
      await expect(page.locator('[data-document-date]')).toContainText('次のまとまりで付きます');
      await shot(page, `${size.name}-ja-1-waiting-key-backed-up`);
      await inLang(page, 'en');

      // The batch is dated while the page is open: a minute later it says so, with no reload.
      const anchoredAt = new Date().toISOString();
      await reg.anchorAll(anchoredAt);
      const day = `${anchoredAt.slice(0, 10)} UTC`;
      // Nothing reloads the page from here: it asks again by itself (once a minute while in view).
      const loads: string[] = [];
      page.on('load', () => loads.push(page.url()));
      await page.clock.fastForward('01:05');
      await expect(page.locator('[data-document-date]')).toHaveAttribute('data-document-date', 'reported', {
        timeout: 30_000,
      });
      await expect(page.locator('[data-document-date]')).toContainText(`${day} (VeilCore’s registry’s report)`);
      expect(loads).toEqual([]);
      await shot(page, `${size.name}-en-2-dated-by-itself`);

      // The records list reads the same answer, with the same UTC day.
      await page.goto('/records');
      const line = page.locator('[data-home-document-date]').first();
      await expect(line).toHaveAttribute('data-home-document-date', 'reported');
      await expect(line).toContainText(`Dated ${day} (VeilCore’s report)`);
      await shot(page, `${size.name}-en-3-list-agrees`);
      await inLang(page, 'ja');
      await expect(page.locator('[data-home-document-date]').first()).toContainText(`${day}付（VeilCoreの報告）`);
      await shot(page, `${size.name}-ja-3-list-agrees`);
      await inLang(page, 'en');

      // Once its key is date stamped: plain words, the chain's time in UTC.
      await page.evaluate(
        ({ at }) => {
          const all = JSON.parse(localStorage.getItem('veilcore.record-keys.v1') ?? '{}') as Record<
            string,
            Record<string, unknown>
          >;
          for (const k of Object.values(all))
            k.anchor = {
              identity: 'bb'.repeat(32),
              network: 'preprod',
              contractAddress: '7a'.repeat(32),
              txId: 'dd'.repeat(32),
              txHash: 'dd'.repeat(32),
              blockHeight: 3897112,
              anchoredAt: at,
            };
          localStorage.setItem('veilcore.record-keys.v1', JSON.stringify(all));
        },
        { at: Date.parse('2026-12-15T23:23:00.000Z') },
      );
      await page.goto(recordUrl);
      await page.locator('[data-document-technical]').getByRole('button', { name: 'Technical details' }).click();
      const done = page.locator('[data-document-technical]');
      await expect(done).toContainText('Key date stamped. Its public ID on Midnight is bbbbbbbbbbbbbbbb…');
      await expect(done).toContainText('(2026-12-15 23:23 UTC, Midnight’s clock)');
      await expect(done).not.toContainText(/Anchored|on-chain identity|EST|PST/);
      await shot(page, `${size.name}-en-4-key-stamped`);
      await inLang(page, 'ja');
      await page.locator('[data-document-technical]').getByRole('button').first().click();
      await expect(page.locator('[data-document-technical]')).toContainText('鍵の日付スタンプを付けました');
      await expect(page.locator('[data-document-technical]')).toContainText('2026-12-15 23:23 UTC');
      await expect(page.locator('[data-document-technical]')).not.toContainText(/アンカー|オンチェーン/);
      await shot(page, `${size.name}-ja-4-key-stamped`);
      expectNoErrors(errors);
    });

    test('"Save my backup" on Home opens the same backup screen a new record ends on', async ({ page }) => {
      test.setTimeout(240_000);
      const errors = watch(page);
      await standIn(page, { vault: false });
      await sealDocument(page, 'Test COA 1');
      // The seal's last step: the backup file (this browser can't unlock a passkey by itself).
      const step = page.locator('[data-document-backup-step]');
      await expect(step.getByRole('button', { name: /Save backup file/ })).toBeVisible({ timeout: 60_000 });
      await shot(page, `${size.name}-en-5-backup-after-seal`);
      // Left without saving it: Home's one line, and its button opens that same screen.
      await page.goto('/records');
      const homeLine = page.locator('[data-account-line="none"]');
      await expect(homeLine).toContainText('Backup not saved yet.');
      await homeLine.getByRole('button', { name: 'Save my backup' }).click();
      await expect(page).toHaveURL(/\/backup$/);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByRole('button', { name: /Save backup file/ })).toBeVisible();
      await expect(page.getByText('Use a passkey')).toHaveCount(0);
      await shot(page, `${size.name}-en-6-backup-from-home`);
      await inLang(page, 'ja');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await shot(page, `${size.name}-ja-6-backup-from-home`);
      expectNoErrors(errors);
    });
  });
}
