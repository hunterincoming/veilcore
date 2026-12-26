// A new record VeilCore refuses by row, more than once, in the browser: the page says it is kept,
// and it is. After the first refusal its proof code goes on its own; the next refusal used to take
// that for "VeilCore has the record" and dropped the only copy. Practice data, stand-in registry.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { home } from '../src/i18n/app/en/home';
import { sealed as sealedEn } from '../src/i18n/app/en/sealed';
import {
  REAL_REGISTRY,
  expectNoErrors,
  holdVaultKey,
  isolate,
  json,
  newVaultKey,
  openRecordRows,
  startPlant,
  watch,
} from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

type Row = { id: string } & Record<string, unknown>;

test('a new record refused by row again and again stays, with its key, and is saved once VeilCore takes it', async ({
  page,
}) => {
  const errors = watch(page);
  const vault = newVaultKey();
  const held = new Map<string, Row>();
  const at = { refuse: true, refusals: 0 };
  await page.addInitScript((holder) => {
    localStorage.setItem('veilcore.holder.v1', holder);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, randomBytes(32).toString('hex'));
  await holdVaultKey(page, vault);
  await isolate(page, {
    'GET /api/records': (route) => json(route, 200, [...held.values()]),
    'PUT /api/records': (route, _url, body) => {
      const rows = body as Row[];
      if (at.refuse) {
        if (rows.length) at.refusals++;
        return json(route, 200, {
          ok: false,
          rejected: rows.map((r) => ({ id: r.id, reason: 'practice refusal' })),
        });
      }
      for (const r of rows) held.set(r.id, r);
      return json(route, 200, { ok: true });
    },
    'PUT /api/records/dating': (route, _url, body) => {
      const rows = body as Row[];
      for (const r of rows) if (!held.has(r.id)) held.set(r.id, { ...r, bodyPending: true });
      return json(route, 200, { ok: true, dated: rows.map((r) => r.id) });
    },
    'GET /api/licenses': (route) => json(route, 200, []),
    'PUT /api/licenses': (route) => json(route, 200, { ok: true }),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
  });

  await page.goto('/new');
  await startPlant(page);
  await page.getByLabel(/Plant or line name/).fill('Refused twice (practice)');
  await page.getByLabel(/Bred by/).fill('E2E breeder');
  await page.getByRole('button', { name: /Next: check it/ }).click();
  await page.getByRole('button', { name: /Seal it/ }).click();
  await expect.poll(() => at.refusals).toBeGreaterThan(0);
  await expect.poll(() => held.size).toBe(1); // its proof code alone
  const [id] = [...held.keys()];
  const kept = () =>
    page.evaluate((id) => {
      const all = JSON.parse(localStorage.getItem('veilcore.outbox.v1') ?? '{}') as Record<
        string,
        Record<string, { nonce?: string }>
      >;
      const keys = JSON.parse(localStorage.getItem('veilcore.record-keys.v1') ?? '{}') as Record<string, object>;
      return { nonce: Object.values(all).flatMap((o) => (o[id] ? [o[id].nonce] : []))[0], key: id in keys };
    }, id);
  const first = await kept();
  expect(first.nonce).toMatch(/^[0-9a-f]{64}$/);
  expect(first.key).toBe(true);

  for (let i = 0; i < 2; i++) {
    const before = at.refusals;
    await page.goto(`/record/${id}`);
    await expect.poll(() => at.refusals).toBeGreaterThan(before);
    await expect(page.locator('[data-save-problem="refused"]')).toContainText(
      home['app.home.saveProblem.kept'].split('{what}')[1].replace('{list}', id),
    );
    await expect(page.getByRole('heading', { name: 'Refused twice (practice)' })).toBeVisible();
    await expect(page.locator('[data-unsaved="retry"]')).toContainText(sealedEn['app.sealed.unsaved.retry']);
    expect(await kept()).toEqual(first);
  }

  at.refuse = false;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => openRecordRows([...held.values()].filter((r) => r.sealed) as never, vault).length).toBe(1);
  await expect(page.locator('[data-unsaved]')).toHaveCount(0);
  const [row] = openRecordRows([...held.values()] as never, vault) as unknown as { nonce: string; secrets?: object }[];
  expect(row.nonce).toBe(first.nonce);
  expect(row.secrets).toBeDefined();
  expectNoErrors(errors);
});
