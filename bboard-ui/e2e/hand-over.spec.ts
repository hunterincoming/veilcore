// Change the locks (veilcore/hand-over.ts, docs/change-keys.md; security review B1), in the built
// site: from Settings, save and check the new backup file, change the locks, and then the old
// holder key is refused while the new one holds the record, sealed under the new vault key only.
//
// With the stand-in registry (CI), the stand-in answers as veilcore-api holder-move.js does. Against
// a real registry (E2E_API_BASE, one with holder-move.js), the record is seeded there and the
// registry itself is asked afterwards: the old key gets 410 key-changed.
// SPDX-License-Identifier: Apache-2.0
import { createHash, randomBytes } from 'node:crypto';
import { expect, test, type Dialog } from '@playwright/test';
import { canonicalise } from 'veilcore-records';
import {
  API,
  REAL_REGISTRY,
  expectNoErrors,
  holdVaultKey,
  isolate,
  json,
  newVaultKey,
  openRecordRow,
  sealedRecordRow,
  watch,
} from './helpers';

type Row = Record<string, unknown> & { id: string };

test('change the locks: the old key opens nothing after, the new one holds the record', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  const oldHolder = randomBytes(32).toString('hex');
  const oldVault = newVaultKey();
  const id = `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`;
  const committed = {
    breedingMethod: '',
    bredBy: 'Test Breeder (test data)',
    dateCreated: '2026-10-01',
    loggedAt: Date.UTC(2026, 9, 2, 10),
    nonce: randomBytes(16).toString('hex'),
    notes: 'Practice record (test data)',
    parents: [],
    photoFingerprints: [],
    refId: '',
    strainName: 'Blue Window',
  };
  const recordFingerprint = createHash('sha256').update(canonicalise(committed)).digest('hex');
  const row = sealedRecordRow({ id, ...committed, recordFingerprint }, oldVault) as Row;
  // A record kept on this device only (docs/device-only-records.md): kept per holder key in this
  // browser, never sent. It must come through the change of locks.
  const localId = `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`;
  const localCommitted = { ...committed, nonce: randomBytes(16).toString('hex'), strainName: 'Kept Here Only' };
  const localDoc = {
    id: localId,
    ...localCommitted,
    recordFingerprint: createHash('sha256').update(canonicalise(localCommitted)).digest('hex'),
    deviceOnly: true,
    // A document's own part, as a document kept on this device only carries (records.ts heldInFile).
    document: { kind: 'other', fileName: 'kept-here.pdf' },
  };

  // The stand-in: rows by holder key, staged boxes, and keys handed over (holder-move.js).
  const held = new Map<string, Row[]>([[oldHolder, [row]]]);
  const staged = new Map<string, Row>();
  const retired = new Map<string, string>();
  const keyOf = (route: { request: () => { headers: () => Record<string, string> } }) =>
    route.request().headers()['x-holder-key'] ?? '';
  const gone = (k: string) => retired.has(k);
  await isolate(page, {
    'GET /api/records': (route, url) => {
      const k = keyOf(route);
      if (gone(k)) return json(route, 410, { code: 'key-changed' });
      const rows = held.get(k) ?? [];
      return url.searchParams.has('limit')
        ? json(route, 200, { records: rows, nextCursor: null, limit: 100 })
        : json(route, 200, rows);
    },
    'GET /api/licenses': (route, url) =>
      gone(keyOf(route))
        ? json(route, 410, { code: 'key-changed' })
        : json(route, 200, url.searchParams.has('limit') ? { licenses: [], nextCursor: null, limit: 100 } : []),
    // Kept, as the registry keeps it: the browser's own saves (a newer rev) are what moves.
    'PUT /api/records': (route, _url, body) => {
      const k = keyOf(route);
      if (gone(k)) return json(route, 410, { code: 'key-changed' });
      const rows = held.get(k) ?? [];
      for (const r of body as Row[]) {
        const i = rows.findIndex((x) => x.id === r.id);
        if (i >= 0) rows[i] = r;
        else rows.push(r);
      }
      held.set(k, rows);
      return json(route, 200, { ok: true, count: (body as Row[]).length });
    },
    'GET /api/disclosures': (route) => json(route, 200, []),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
    'PUT /api/holder/move': (route, _url, body) => {
      const k = keyOf(route);
      if (gone(k)) return json(route, 410, { code: 'key-changed' });
      const b = body as { to?: unknown; kind: string; rows: Row[] };
      // The check before step 1 (hand-over.ts checkServerCanMove): an empty request, refused.
      if (typeof b.to !== 'string') return json(route, 400, { error: 'to must be the new holder key' });
      for (const r of b.rows) staged.set(`${b.kind}:${r.id}`, r);
      return json(route, 200, { staged: b.rows.length, rejected: [], waiting: 0 });
    },
    'POST /api/holder/move': (route, _url, body) => {
      const k = keyOf(route);
      const to = (body as { to: string }).to;
      if (gone(k)) return json(route, 200, { moved: true, already: true });
      const rows = held.get(k) ?? [];
      const waiting = rows.filter((r) => !staged.has(`records:${r.id}`)).length;
      if (waiting) return json(route, 409, { code: 'not-staged', waiting });
      held.set(
        to,
        rows.map((r) => ({ ...r, sealed: staged.get(`records:${r.id}`)!.sealed })),
      );
      held.delete(k);
      retired.set(k, to);
      return json(route, 200, { moved: true, records: rows.length, licences: 0 });
    },
  });
  if (REAL_REGISTRY) {
    const put = await fetch(`${API}/api/records`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', 'x-holder-key': oldHolder },
      body: JSON.stringify([row]),
    });
    expect(put.status).toBe(200);
  }
  // Set once: a page loaded after the change keeps the new keys.
  await page.addInitScript(
    ({ h, doc }) => {
      if (!localStorage.getItem('veilcore.holder.v1')) {
        localStorage.setItem('veilcore.holder.v1', h);
        localStorage.setItem('veilcore.device-only.v1', JSON.stringify({ [h]: { [doc.id]: doc } }));
      }
      localStorage.setItem('veilcore.role.v1', 'breeder');
    },
    { h: oldHolder, doc: localDoc },
  );
  await holdVaultKey(page, oldVault);

  // The way in: a section of Settings, always shown.
  await page.goto('/settings');
  await page.locator('[data-settings-handover]').getByRole('button', { name: 'Change the locks' }).click();
  await expect(page).toHaveURL(/\/settings\/hand-over$/);
  await expect(page.locator('[data-handover-cant]')).toContainText('can’t take back');

  // 1. The new file, locked with a password, saved and opened again.
  const password = 'practice backup password';
  await page.getByLabel('Password for the backup file').fill(password);
  await page.getByLabel('Type it again').fill(password);
  const download = page.waitForEvent('download');
  await page.locator('[data-handover-save]').click();
  const file = await (await download).path();
  // The password is typed again to check the file, as the backup step asks.
  await expect(page.locator('[data-handover-check]')).toBeDisabled();
  await page.getByLabel("The backup's password").fill(password);
  const chooser = page.waitForEvent('filechooser');
  await page.locator('[data-handover-check]').click();
  await (await chooser).setFiles(file);
  await expect(page.locator('[data-handover-backup="checked"]')).toBeVisible();
  // Nothing was sent before the change itself, so it can still be stopped.
  expect(staged.size).toBe(0);
  await expect(page.locator('[data-handover-stop]')).toBeVisible();

  // 2. Change the locks, confirmed once.
  page.once('dialog', (d) => void d.accept());
  await page.locator('[data-handover-run]').click();
  await expect(page.locator('[data-handover-done]')).toBeVisible({ timeout: 120_000 });

  const keys = await page.evaluate(() => ({
    holder: localStorage.getItem('veilcore.holder.v1') ?? '',
    vault: (JSON.parse(localStorage.getItem('veilcore.vault.v1') ?? '{}') as { key?: string }).key ?? '',
  }));
  expect(keys.holder).toMatch(/^[0-9a-f]{64}$/);
  expect(keys.holder).not.toBe(oldHolder);
  expect(keys.vault).not.toBe(oldVault);
  // The record kept on this device only came with the new key, and was never sent.
  const kept = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('veilcore.device-only.v1') ?? '{}') as Record<string, Record<string, unknown>>,
  );
  expect(Object.keys(kept)).toEqual([keys.holder]);
  expect(kept[keys.holder][localId]).toMatchObject({ strainName: 'Kept Here Only', deviceOnly: true });
  expect([...staged.values()].map((r) => r.id)).not.toContain(localId);

  // The old key is refused; the new key holds the record, which opens with the new vault key only.
  const ask = async (k: string) => {
    if (!REAL_REGISTRY) return gone(k) ? { status: 410, rows: [] as Row[] } : { status: 200, rows: held.get(k) ?? [] };
    const res = await fetch(`${API}/api/records`, { headers: { 'x-holder-key': k } });
    return { status: res.status, rows: res.ok ? ((await res.json()) as Row[]) : [] };
  };
  expect((await ask(oldHolder)).status).toBe(410);
  const now = await ask(keys.holder);
  expect(now.status).toBe(200);
  expect(now.rows.map((r) => r.id)).toEqual([id]);
  expect(openRecordRow(now.rows[0], keys.vault).strainName).toBe('Blue Window');
  expect(() => openRecordRow(now.rows[0], oldVault)).toThrow();

  // And the app opens it with the new keys.
  await page.locator('[data-handover-records]').click();
  await expect(page.getByText('Blue Window').first()).toBeVisible({ timeout: 60_000 });
  expectNoErrors(errors);
});

test('an older server that can’t change the locks: said before any file is saved, and nothing is sent', async ({
  page,
}) => {
  const errors = watch(page);
  const holder = randomBytes(32).toString('hex');
  let moves = 0;
  await isolate(page, {
    'GET /api/records': (route, url) =>
      json(route, 200, url.searchParams.has('limit') ? { records: [], nextCursor: null, limit: 100 } : []),
    'GET /api/licenses': (route, url) =>
      json(route, 200, url.searchParams.has('limit') ? { licenses: [], nextCursor: null, limit: 100 } : []),
    'GET /api/disclosures': (route) => json(route, 200, []),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
    // The registry from before changing keys: no such route (its catch-all answer).
    'PUT /api/holder/move': (route) => {
      moves++;
      return json(route, 404, { error: 'not found' });
    },
    'POST /api/holder/move': (route) => {
      moves++;
      return json(route, 404, { error: 'not found' });
    },
  });
  await page.addInitScript((h) => {
    if (!localStorage.getItem('veilcore.holder.v1')) localStorage.setItem('veilcore.holder.v1', h);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, holder);
  await holdVaultKey(page, newVaultKey());
  await page.goto('/settings/hand-over');
  const password = 'practice backup password';
  await page.getByLabel('Password for the backup file').fill(password);
  await page.getByLabel('Type it again').fill(password);
  let downloaded = false;
  page.on('download', () => {
    downloaded = true;
  });
  await page.locator('[data-handover-save]').click();
  await expect(page.locator('[data-handover-problem]')).toContainText(
    'VeilCore can’t change the locks yet: its server hasn’t been updated for it. Nothing was saved or sent.',
  );
  // No file, no new keys kept, and only the one check was asked.
  expect(downloaded).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem('veilcore.handover.v1'))).toBeNull();
  expect(moves).toBe(1);
  await expect(page.locator('[data-handover-check]')).toHaveCount(0);
  expectNoErrors(errors);
});

test('the leaver changes the locks first: the holder starts here, gives VeilCore both codes, and finishes after the reversal', async ({
  page,
}) => {
  test.setTimeout(240_000);
  const errors = watch(page);
  const oldHolder = randomBytes(32).toString('hex');
  const oldVault = newVaultKey();
  const leaver = randomBytes(32).toString('hex');
  const id = `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`;
  const committed = {
    breedingMethod: '',
    bredBy: 'Test Breeder (test data)',
    dateCreated: '2026-10-01',
    loggedAt: Date.UTC(2026, 9, 2, 10),
    nonce: randomBytes(16).toString('hex'),
    notes: 'Practice record (test data)',
    parents: [],
    photoFingerprints: [],
    refId: '',
    strainName: 'Taken Back',
  };
  const recordFingerprint = createHash('sha256').update(canonicalise(committed)).digest('hex');
  const row = sealedRecordRow({ id, ...committed, recordFingerprint }, oldVault) as Row;
  const stored = (k: string) =>
    `h1:${createHash('sha256').update(`veilcore:holder-key:v1:${k.toLowerCase()}`).digest('hex')}`;

  // The stand-in (veilcore-api holder-move.js): the leaver already moved the old key to theirs.
  const held = new Map<string, Row[]>([[leaver, [row]]]);
  const staged = new Map<string, Row>();
  const retired = new Map<string, string>([[oldHolder, leaver]]);
  /** After the reversal: the old key may read, and stage for and move to allowTo (a stored form). */
  const holds = new Map<string, string>();
  const keyOf = (route: { request: () => { headers: () => Record<string, string> } }) =>
    route.request().headers()['x-holder-key'] ?? '';
  const heldOff = (k: string, to: unknown) => holds.has(k) && !(typeof to === 'string' && stored(to) === holds.get(k));
  /** Copies the operator still has to put back for a key: its move waits (423 kept-copies). */
  const keptFor = new Map<string, number>();
  await isolate(page, {
    'GET /api/records': (route, url) => {
      const k = keyOf(route);
      if (retired.has(k)) return json(route, 410, { code: 'key-changed' });
      const rows = held.get(k) ?? [];
      return url.searchParams.has('limit')
        ? json(route, 200, { records: rows, nextCursor: null, limit: 100 })
        : json(route, 200, rows);
    },
    'GET /api/licenses': (route, url) =>
      retired.has(keyOf(route))
        ? json(route, 410, { code: 'key-changed' })
        : json(route, 200, url.searchParams.has('limit') ? { licenses: [], nextCursor: null, limit: 100 } : []),
    'PUT /api/records': (route, _url, body) => {
      const k = keyOf(route);
      if (retired.has(k)) return json(route, 410, { code: 'key-changed' });
      if (holds.has(k)) return json(route, 423, { code: 'on-hold' });
      held.set(k, body as Row[]);
      return json(route, 200, { ok: true, count: (body as Row[]).length });
    },
    'GET /api/disclosures': (route) => json(route, 200, []),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
    'PUT /api/holder/move': (route, _url, body) => {
      const k = keyOf(route);
      if (retired.has(k)) return json(route, 410, { code: 'key-changed' });
      const b = body as { to?: unknown; kind: string; rows: Row[] };
      if (heldOff(k, b.to)) return json(route, 423, { code: 'on-hold' });
      if (typeof b.to !== 'string') return json(route, 400, { error: 'to must be the new holder key' });
      for (const r of b.rows) staged.set(`${b.kind}:${r.id}`, r);
      return json(route, 200, { staged: b.rows.length, rejected: [], waiting: 0 });
    },
    'POST /api/holder/move': (route, _url, body) => {
      const k = keyOf(route);
      const to = (body as { to: string }).to;
      if (retired.has(k))
        return retired.get(k) === to
          ? json(route, 200, { moved: true, already: true })
          : json(route, 409, { code: 'moved-elsewhere' });
      if (heldOff(k, to)) return json(route, 423, { code: 'on-hold' });
      if ((keptFor.get(k) ?? 0) > 0) return json(route, 423, { code: 'kept-copies', kept: keptFor.get(k) });
      const rows = held.get(k) ?? [];
      const waiting = rows.filter((r) => !staged.has(`records:${r.id}`)).length;
      if (waiting) return json(route, 409, { code: 'not-staged', waiting });
      held.set(
        to,
        rows.map((r) => ({ ...r, sealed: staged.get(`records:${r.id}`)!.sealed })),
      );
      held.delete(k);
      retired.set(k, to);
      holds.delete(k);
      return json(route, 200, { moved: true, records: rows.length, licences: 0 });
    },
  });
  await page.addInitScript((h) => {
    if (!localStorage.getItem('veilcore.holder.v1')) localStorage.setItem('veilcore.holder.v1', h);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, oldHolder);
  await holdVaultKey(page, oldVault);

  // Home says the locks were changed, with a way to change them here.
  await page.goto('/records');
  const notice = page.locator('[data-key-changed]');
  await expect(notice).toBeVisible({ timeout: 60_000 });
  await expect(notice).toContainText('shows two codes to give VeilCore');
  await notice.locator('[data-key-changed-locks]').click();
  await expect(page).toHaveURL(/\/settings\/hand-over$/);

  // Step 1 still makes the new locks and saves their file, and shows both codes.
  const password = 'practice backup password';
  await page.getByLabel('Password for the backup file').fill(password);
  await page.getByLabel('Type it again').fill(password);
  const download = page.waitForEvent('download');
  await page.locator('[data-handover-save]').click();
  const file = await (await download).path();
  await expect(page.locator('[data-handover-problem]')).toContainText('The locks were already changed');
  const codes = page.locator('[data-handover-codes]');
  await expect(codes).toContainText(stored(oldHolder));
  const newCode = /new (h1:[0-9a-f]{64})/.exec((await codes.textContent()) ?? '')?.[1];
  expect(newCode).toMatch(/^h1:[0-9a-f]{64}$/);
  // Codes were shown: no Stop (VeilCore may name this key in a reversal).
  await expect(page.locator('[data-handover-stop]')).toHaveCount(0);
  await page.getByLabel("The backup's password").fill(password);
  const chooser = page.waitForEvent('filechooser');
  await page.locator('[data-handover-check]').click();
  await (await chooser).setFiles(file);
  await expect(page.locator('[data-handover-backup="checked"]')).toBeVisible();

  // VeilCore reverses the leaver's change and holds the old key for the second code.
  held.set(oldHolder, held.get(leaver)!);
  held.delete(leaver);
  retired.delete(oldHolder);
  retired.set(leaver, oldHolder);
  holds.set(oldHolder, newCode!);

  // VeilCore couldn't put one record back at once: the move waits. The wait is said next to the
  // codes (eleventh review: it was hidden whenever the codes showed), here and on every visit.
  keptFor.set(oldHolder, 1);
  await page.reload();
  await expect(page.locator('[data-handover-codes]')).toContainText(newCode!);
  page.once('dialog', (d) => void d.accept());
  await page.locator('[data-handover-run]').click();
  const wait = page.locator('[data-handover-wait]');
  await expect(wait).toContainText('VeilCore is first putting back or sorting out some of your records');
  await expect(wait).toContainText('contact VeilCore now');
  await page.reload();
  await expect(page.locator('[data-handover-wait]')).toBeVisible();
  await expect(page.locator('[data-handover-codes]')).toContainText(newCode!);
  expect(retired.has(oldHolder)).toBe(false);
  keptFor.delete(oldHolder);

  // The codes are still there when the page opens again; Carry on finishes.
  await page.reload();
  await expect(page.locator('[data-handover-codes]')).toContainText(newCode!);
  page.once('dialog', (d) => void d.accept());
  await page.locator('[data-handover-run]').click();
  await expect(page.locator('[data-handover-done]')).toBeVisible({ timeout: 120_000 });
  const now = await page.evaluate(() => localStorage.getItem('veilcore.holder.v1') ?? '');
  expect(stored(now)).toBe(newCode);
  expect(retired.get(oldHolder)).toBe(now);
  expect(held.get(now)!.map((r) => r.id)).toEqual([id]);
  expectNoErrors(errors);
});

test('started before the leaver moved, with a record waiting here: the codes show, and after the reversal Carry on finishes and the record is sent under the new key', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors = watch(page);
  const oldHolder = randomBytes(32).toString('hex');
  const oldVault = newVaultKey();
  const leaver = randomBytes(32).toString('hex');
  const base = {
    breedingMethod: '',
    bredBy: 'Test Breeder (test data)',
    dateCreated: '2026-10-01',
    loggedAt: Date.UTC(2026, 9, 2, 10),
    notes: 'Practice record (test data)',
    parents: [],
    photoFingerprints: [],
    refId: '',
  };
  const make = (strainName: string) => {
    const committed = { ...base, nonce: randomBytes(16).toString('hex'), strainName };
    const id = `VEIL-${randomBytes(16).toString('hex').toUpperCase()}`;
    return { id, ...committed, recordFingerprint: createHash('sha256').update(canonicalise(committed)).digest('hex') };
  };
  const held0 = make('Held Back');
  const row = sealedRecordRow(held0, oldVault) as Row;
  // Made on this device after the leaver moved: waiting to be sent.
  const waiting = make('Made While Away');
  const stored = (k: string) =>
    `h1:${createHash('sha256').update(`veilcore:holder-key:v1:${k.toLowerCase()}`).digest('hex')}`;

  const held = new Map<string, Row[]>([[oldHolder, [row]]]);
  const staged = new Map<string, Row>();
  const retired = new Map<string, string>();
  const holds = new Map<string, string>();
  const keyOf = (route: { request: () => { headers: () => Record<string, string> } }) =>
    route.request().headers()['x-holder-key'] ?? '';
  const heldOff = (k: string, to: unknown) => holds.has(k) && !(typeof to === 'string' && stored(to) === holds.get(k));
  await isolate(page, {
    'GET /api/records': (route, url) => {
      const k = keyOf(route);
      if (retired.has(k)) return json(route, 410, { code: 'key-changed' });
      const rows = held.get(k) ?? [];
      return url.searchParams.has('limit')
        ? json(route, 200, { records: rows, nextCursor: null, limit: 100 })
        : json(route, 200, rows);
    },
    'GET /api/licenses': (route, url) =>
      retired.has(keyOf(route))
        ? json(route, 410, { code: 'key-changed' })
        : json(route, 200, url.searchParams.has('limit') ? { licenses: [], nextCursor: null, limit: 100 } : []),
    'PUT /api/records': (route, _url, body) => {
      const k = keyOf(route);
      if (retired.has(k)) return json(route, 410, { code: 'key-changed' });
      if (holds.has(k)) return json(route, 423, { code: 'on-hold' });
      const rows = held.get(k) ?? [];
      for (const r of body as Row[]) {
        const i = rows.findIndex((x) => x.id === r.id);
        if (i >= 0) rows[i] = r;
        else rows.push(r);
      }
      held.set(k, rows);
      return json(route, 200, { ok: true, count: (body as Row[]).length });
    },
    'GET /api/disclosures': (route) => json(route, 200, []),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
    'PUT /api/holder/move': (route, _url, body) => {
      const k = keyOf(route);
      if (retired.has(k)) return json(route, 410, { code: 'key-changed' });
      const b = body as { to?: unknown; kind: string; rows: Row[] };
      if (heldOff(k, b.to)) return json(route, 423, { code: 'on-hold' });
      if (typeof b.to !== 'string') return json(route, 400, { error: 'to must be the new holder key' });
      for (const r of b.rows) staged.set(`${b.kind}:${r.id}`, r);
      return json(route, 200, { staged: b.rows.length, rejected: [], waiting: 0 });
    },
    'POST /api/holder/move': (route, _url, body) => {
      const k = keyOf(route);
      const to = (body as { to: string }).to;
      if (retired.has(k))
        return retired.get(k) === to
          ? json(route, 200, { moved: true, already: true })
          : json(route, 409, { code: 'moved-elsewhere' });
      if (heldOff(k, to)) return json(route, 423, { code: 'on-hold' });
      const rows = held.get(k) ?? [];
      const missing = rows.filter((r) => !staged.has(`records:${r.id}`)).length;
      if (missing) return json(route, 409, { code: 'not-staged', waiting: missing });
      held.set(
        to,
        rows.map((r) => ({ ...r, sealed: staged.get(`records:${r.id}`)!.sealed })),
      );
      held.delete(k);
      retired.set(k, to);
      holds.delete(k);
      return json(route, 200, { moved: true, records: rows.length, licences: 0 });
    },
  });
  await page.addInitScript((h) => {
    if (!localStorage.getItem('veilcore.holder.v1')) localStorage.setItem('veilcore.holder.v1', h);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, oldHolder);
  await holdVaultKey(page, oldVault);

  // Step 1, the usual way: nothing is refused yet.
  await page.goto('/settings/hand-over');
  const password = 'practice backup password';
  await page.getByLabel('Password for the backup file').fill(password);
  await page.getByLabel('Type it again').fill(password);
  const download = page.waitForEvent('download');
  await page.locator('[data-handover-save]').click();
  const file = await (await download).path();
  await expect(page.locator('[data-handover-problem]')).toHaveCount(0);
  await page.getByLabel("The backup's password").fill(password);
  const chooser = page.waitForEvent('filechooser');
  await page.locator('[data-handover-check]').click();
  await (await chooser).setFiles(file);
  await expect(page.locator('[data-handover-backup="checked"]')).toBeVisible();

  // The leaver moves the old key; then a record made here waits, unsent.
  held.set(leaver, held.get(oldHolder)!);
  held.delete(oldHolder);
  retired.set(oldHolder, leaver);
  await page.evaluate(
    ({ h, rec }) => localStorage.setItem('veilcore.outbox.v1', JSON.stringify({ [h]: { [rec.id]: rec } })),
    { h: oldHolder, rec: waiting },
  );

  // Carry on: changed elsewhere (not "waiting"), with both codes.
  page.once('dialog', (d) => void d.accept());
  await page.locator('[data-handover-run]').click();
  await expect(page.locator('[data-handover-problem]')).toContainText('The locks were already changed');
  const codes = page.locator('[data-handover-codes]');
  await expect(codes).toContainText(stored(oldHolder));
  const newCode = /new (h1:[0-9a-f]{64})/.exec((await codes.textContent()) ?? '')?.[1];
  expect(newCode).toMatch(/^h1:[0-9a-f]{64}$/);
  // Still there on the next visit.
  await page.reload();
  await expect(page.locator('[data-handover-codes]')).toContainText(newCode!);

  // VeilCore reverses and holds the old key for the second code. Home says the records are held
  // (the waiting record is refused, 423).
  held.set(oldHolder, held.get(leaver)!);
  held.delete(leaver);
  retired.delete(oldHolder);
  retired.set(leaver, oldHolder);
  // At first VeilCore names another key: Carry on is refused as held, and the codes stay up.
  holds.set(oldHolder, `h1:${'0'.repeat(64)}`);
  page.once('dialog', (d) => void d.accept());
  await page.locator('[data-handover-run]').click();
  await expect(page.locator('[data-handover-problem]')).toContainText('VeilCore is holding these records');
  await expect(page.locator('[data-handover-codes]')).toContainText(newCode!);
  // Then the right one.
  holds.set(oldHolder, newCode!);
  await page.goto('/records');
  await expect(page.locator('[data-key-held]')).toBeVisible({ timeout: 60_000 });
  await page.locator('[data-key-held-locks]').click();
  await expect(page).toHaveURL(/\/settings\/hand-over$/);
  await expect(page.locator('[data-handover-codes]')).toContainText(newCode!);

  // Carry on finishes; the record that waited is sent under the new key.
  page.once('dialog', (d) => void d.accept());
  await page.locator('[data-handover-run]').click();
  await expect(page.locator('[data-handover-done]')).toBeVisible({ timeout: 120_000 });
  const now = await page.evaluate(() => localStorage.getItem('veilcore.holder.v1') ?? '');
  expect(stored(now)).toBe(newCode);
  expect(retired.get(oldHolder)).toBe(now);
  await page.locator('[data-handover-records]').click();
  await expect
    .poll(() => (held.get(now) ?? []).map((r) => r.id).sort(), { timeout: 60_000, intervals: [1000] })
    .toEqual([held0.id, waiting.id].sort());
  expect(await page.evaluate(() => localStorage.getItem('veilcore.handover.v1'))).toBeNull();
  expectNoErrors(errors);
});

test('Stop, before anything was sent: one plain question, then the change and its new keys are gone', async ({
  page,
}) => {
  const errors = watch(page);
  const holder = randomBytes(32).toString('hex');
  let moves = 0;
  await isolate(page, {
    'GET /api/records': (route, url) =>
      json(route, 200, url.searchParams.has('limit') ? { records: [], nextCursor: null, limit: 100 } : []),
    'GET /api/licenses': (route, url) =>
      json(route, 200, url.searchParams.has('limit') ? { licenses: [], nextCursor: null, limit: 100 } : []),
    'GET /api/disclosures': (route) => json(route, 200, []),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
    // The check before step 1 only: an empty request, refused as a server that can change keys does.
    'PUT /api/holder/move': (route) => json(route, 400, { error: 'to must be the new holder key' }),
    'POST /api/holder/move': (route) => {
      moves++;
      return json(route, 500, { error: 'not expected' });
    },
  });
  await page.addInitScript((h) => {
    if (!localStorage.getItem('veilcore.holder.v1')) localStorage.setItem('veilcore.holder.v1', h);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, holder);
  await holdVaultKey(page, newVaultKey());
  await page.goto('/settings/hand-over');
  const password = 'practice backup password';
  await page.getByLabel('Password for the backup file').fill(password);
  await page.getByLabel('Type it again').fill(password);
  const download = page.waitForEvent('download');
  await page.locator('[data-handover-save]').click();
  const file = await (await download).path();
  await page.getByLabel("The backup's password").fill(password);
  const chooser = page.waitForEvent('filechooser');
  await page.locator('[data-handover-check]').click();
  await (await chooser).setFiles(file);
  await expect(page.locator('[data-handover-backup="checked"]')).toBeVisible();
  // A second tab confirms step 2 meanwhile: this tab's Stop is then refused, and the keys stay.
  const kept = await page.evaluate(() => localStorage.getItem('veilcore.handover.v1'));
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('veilcore.handover.v1') ?? '{}') as Record<string, unknown>;
    localStorage.setItem('veilcore.handover.v1', JSON.stringify({ ...p, confirmedAt: Date.now() }));
  });
  let askedStale = false;
  const stale = (d: Dialog) => {
    askedStale = true;
    void d.dismiss();
  };
  page.on('dialog', stale);
  await page.locator('[data-handover-stop]').click();
  await expect(page.locator('[data-handover-stop]')).toHaveCount(0);
  page.off('dialog', stale);
  expect(askedStale).toBe(false);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('veilcore.handover.v1'))) ?? '{}')).toMatchObject({
    to: (JSON.parse(kept ?? '{}') as { to: string }).to,
  });
  // Back as it was before that tab, for the rest of this test.
  await page.evaluate((v) => localStorage.setItem('veilcore.handover.v1', v ?? ''), kept);
  await page.reload();
  await expect(page.locator('[data-handover-stop]')).toBeVisible();
  // A second tab stops this change and starts another meanwhile: this tab's Stop asks nothing,
  // leaves the other change alone, and reloads to show it.
  const otherTo = 'b'.repeat(64);
  await page.evaluate((to) => {
    const p = JSON.parse(localStorage.getItem('veilcore.handover.v1') ?? '{}') as Record<string, unknown>;
    localStorage.setItem('veilcore.handover.v1', JSON.stringify({ ...p, to }));
  }, otherTo);
  askedStale = false;
  page.on('dialog', stale);
  const reloaded = page.waitForEvent('load');
  await page.locator('[data-handover-stop]').click();
  await reloaded;
  page.off('dialog', stale);
  expect(askedStale).toBe(false);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('veilcore.handover.v1'))) ?? '{}')).toMatchObject({
    to: otherTo,
  });
  // The same for Carry on: nothing asked, nothing sent, and the page shows the change kept now.
  await page.evaluate((v) => localStorage.setItem('veilcore.handover.v1', v ?? ''), kept);
  await page.reload();
  await expect(page.locator('[data-handover-run]')).toBeVisible();
  await page.evaluate((to) => {
    const p = JSON.parse(localStorage.getItem('veilcore.handover.v1') ?? '{}') as Record<string, unknown>;
    localStorage.setItem('veilcore.handover.v1', JSON.stringify({ ...p, to }));
  }, otherTo);
  page.on('dialog', stale);
  const reloadedRun = page.waitForEvent('load');
  await page.locator('[data-handover-run]').click();
  await reloadedRun;
  page.off('dialog', stale);
  expect(askedStale).toBe(false);
  expect(moves).toBe(0);
  await page.evaluate((v) => localStorage.setItem('veilcore.handover.v1', v ?? ''), kept);
  await page.reload();
  await expect(page.locator('[data-handover-stop]')).toBeVisible();
  // Said no to the question: nothing changes.
  page.once('dialog', (d) => void d.dismiss());
  await page.locator('[data-handover-stop]').click();
  expect(await page.evaluate(() => localStorage.getItem('veilcore.handover.v1'))).not.toBeNull();
  // Said yes: gone, and the page is back at step 1. The old key is still the one in use.
  let asked = '';
  page.once('dialog', (d) => {
    asked = d.message();
    void d.accept();
  });
  await page.locator('[data-handover-stop]').click();
  expect(asked).toContain('Stop changing the locks? Nothing has been sent to VeilCore.');
  await expect(page.locator('[data-handover-save]')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('veilcore.handover.v1'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('veilcore.holder.v1'))).toBe(holder);
  expect(moves).toBe(0);
  expectNoErrors(errors);
});
