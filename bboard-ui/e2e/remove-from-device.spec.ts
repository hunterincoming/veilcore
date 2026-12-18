// "Remove VeilCore from this device" and Start over (security review B2, S9), in a real browser:
// the question says what is lost and wants a checked backup or a ticked choice; Remove clears
// local and session storage, IndexedDB and Cache Storage and lands on a plain done screen;
// Start over leaves nothing of the old set but the language, and downloads no key file.
// (The offline worker is blocked in these tests, playwright.config.ts; its unregistering is
// covered by device-wipe.test.ts.)
// SPDX-License-Identifier: Apache-2.0
import { expect, test, type BrowserContext, type Page, type Request, type Route } from '@playwright/test';
import { createHash, randomBytes } from 'node:crypto';
import { canonicalise } from 'veilcore-records';
import { API, expectNoErrors, isolate, json, newVaultKey, sealedRecordRow, watch } from './helpers';

const holderOf = (route: Route) => route.request().headers()['x-holder-key'] ?? '';

/** One sealed plant record under `vault`, for `holder` only: a new holder key sees none. */
const aRecord = (holder: string, vault: string) => {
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
  const rows = [sealedRecordRow({ id, ...committed, recordFingerprint }, vault)];
  return {
    id,
    handlers: {
      'GET /api/records': (route: Route) => json(route, 200, holderOf(route) === holder ? rows : []),
      'PUT /api/records': (route: Route) => json(route, 200, { ok: true }),
      'GET /api/licenses': (route: Route) => json(route, 200, []),
      'GET /api/disclosures': (route: Route) => json(route, 200, []),
      'GET /transfers/sent': (route: Route) => json(route, 200, { transfers: [] }),
    },
  };
};

/**
 * What a used browser holds, put there once (not an init script: those would put it back after
 * the wipe's reload): keys, a sponsor ticket, a queued save, session entries, both of VeilCore's
 * main databases and a cache.
 */
const seed = async (page: Page, o: { holder: string; vault: string; backedUp: boolean; unsent?: boolean }) => {
  await page.goto('/help');
  await page.evaluate(async (o) => {
    const now = Date.now();
    localStorage.setItem('veilcore.holder.v1', o.holder);
    localStorage.setItem(
      'veilcore.vault.v1',
      JSON.stringify({ key: o.vault, createdAt: now, sealedAt: now, ...(o.backedUp ? { backedUpAt: now } : {}) }),
    );
    localStorage.setItem('veilcore.role.v1', 'breeder');
    localStorage.setItem('veilcore.lang', 'en');
    localStorage.setItem('veilcore.sponsor-ticket.v1', 'old-sponsor-ticket');
    if (o.unsent)
      localStorage.setItem(
        'veilcore.outbox.v1',
        JSON.stringify({ [o.holder]: { 'VEIL-UNSENT': { id: 'VEIL-UNSENT', strainName: 'Queued (test data)' } } }),
      );
    sessionStorage.setItem('veilcore:backup-return', '/record/VEIL-X');
    for (const name of ['veilcore-offline', 'veilcore.account.v1'])
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open(name, 1);
        req.onupgradeneeded = () => req.result.createObjectStore('s');
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('s', 'readwrite');
          tx.objectStore('s').put({ holder: o.holder }, 'k');
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
        req.onerror = () => reject(new Error(String(req.error)));
      });
    await (await caches.open('veilcore-shell-test')).put('/test-file', new Response('site code (test data)'));
  }, o);
};

/** Everything this origin keeps, as the page sees it. */
const stored = (page: Page) =>
  page.evaluate(async () => {
    const local: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      local[k] = localStorage.getItem(k) ?? '';
    }
    const databases = (await indexedDB.databases()).map((d) => d.name ?? '');
    // What each database holds, as text: a page may open an empty one again on load.
    const contents: string[] = [];
    for (const name of databases)
      await new Promise<void>((resolve) => {
        const req = indexedDB.open(name);
        req.onerror = () => resolve();
        req.onsuccess = () => {
          const db = req.result;
          const stores = [...db.objectStoreNames];
          if (stores.length === 0) {
            db.close();
            return resolve();
          }
          const tx = db.transaction(stores, 'readonly');
          for (const st of stores) {
            const all = tx.objectStore(st).getAll();
            all.onsuccess = () => contents.push(JSON.stringify(all.result));
          }
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      });
    return { local, session: sessionStorage.length, databases, contents, caches: await caches.keys() };
  });

/**
 * Home's More, then Start over. The panel opens with an animation, and the page above it can still
 * be moving (records arriving, Ask's "Try:" hint appearing): a click aimed while it moves can land
 * where Start over no longer is, and the question never opens (2 in 110 runs on main). So it waits
 * until the button is shown, enabled and has stayed in the same place, then clicks it once.
 */
const openStartOver = async (page: Page) => {
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'More', exact: true }).click();
  const startOver = page.getByRole('button', { name: 'Start over', exact: true });
  await expect(startOver).toBeVisible();
  await expect(startOver).toBeEnabled();
  await expect
    .poll(async () => {
      const before = await startOver.boundingBox();
      await page.waitForTimeout(200);
      const after = await startOver.boundingBox();
      return before !== null && JSON.stringify(before) === JSON.stringify(after);
    })
    .toBe(true);
  await startOver.click();
};

test.describe('remove VeilCore from this device', () => {
  test('Settings has it; it warns, wants a backup or a ticked choice, deletes everything, and says what stays', async ({
    page,
  }) => {
    const errors = watch(page);
    const holder = randomBytes(32).toString('hex');
    const vault = newVaultKey();
    await isolate(page, aRecord(holder, vault).handlers);
    await seed(page, { holder, vault, backedUp: false, unsent: true });
    expect((await stored(page)).databases.sort()).toEqual(['veilcore-offline', 'veilcore.account.v1']);

    // The way in: Home's More, then Settings, then the card at the bottom.
    await page.goto('/records');
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.locator('[data-settings-link]').click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole('heading', { name: 'Remove VeilCore from this device' })).toBeVisible();
    await page.locator('[data-settings-remove-button]').click();

    const dialog = page.locator('[data-wipe-dialog="remove"]');
    await expect(dialog).toBeVisible();
    // What is lost, said first: the change not sent yet, and no checked backup.
    await expect(dialog.locator('[data-wipe-lost]')).toContainText(
      /changes? (hasn’t|haven’t) been sent to VeilCore yet/,
    );
    await expect(dialog.locator('[data-wipe-backup="none"]')).toBeVisible();
    const confirm = dialog.locator('[data-wipe-confirm]');
    await expect(confirm).toBeDisabled();
    // The safety copy offered is the normal backup, with its password on by default.
    await dialog.locator('[data-wipe-save-backup]').click();
    await expect(page).toHaveURL(/\/backup$/);
    await expect(page.locator('[data-backup-password] input[type="checkbox"]').first()).toBeChecked();

    // Back, and go on without one, ticked.
    await page.goto('/settings');
    await page.locator('[data-settings-remove-button]').click();
    await dialog.locator('[data-wipe-go-on] input').check();
    await expect(confirm).toBeEnabled();
    let downloaded = false;
    page.on('download', () => (downloaded = true));
    await confirm.click();

    await page.waitForURL(/\/removed\?lang=en$/);
    await expect(page.getByRole('heading', { name: 'VeilCore was removed from this device' })).toBeVisible();
    await expect(page.locator('[data-removed="all"]')).toBeVisible();
    // What a page can't delete itself: the browser's copies of pages, its history, and a saved passkey.
    await expect(page.locator('[data-removed-browser]')).toContainText(
      'your browsing history, and a passkey you saved for VeilCore. To remove those too, clear this site’s data and your browsing history in your browser’s settings',
    );
    await expect(page.getByText(/Still kept elsewhere: your locked records on VeilCore/)).toBeVisible();
    const after = await stored(page);
    expect(after).toEqual({ local: {}, session: 0, databases: [], contents: [], caches: [] });
    expect(downloaded).toBe(false);

    // Opened again, or by a link: nothing to say, and nothing deleted. It goes home.
    await page.goto('/removed');
    await expect(page).toHaveURL(/\/$/);
    expectNoErrors(errors);
  });
});

test.describe('start over', () => {
  test('with a checked backup: no key file, and nothing of the old set is left but the language', async ({ page }) => {
    const errors = watch(page);
    const holder = randomBytes(32).toString('hex');
    const vault = newVaultKey();
    await isolate(page, aRecord(holder, vault).handlers);
    await seed(page, { holder, vault, backedUp: true });

    await page.goto('/records');
    await expect(page.getByText('Blue Window').first()).toBeVisible();
    await openStartOver(page);

    const dialog = page.locator('[data-wipe-dialog="start-over"]');
    await expect(dialog.getByRole('heading', { name: 'Start over with a new, empty set?' })).toBeVisible();
    await expect(dialog.locator('[data-wipe-backup="checked"]')).toHaveText(
      'A checked backup holds your keys and everything else a backup carries.',
    );
    let downloaded = false;
    page.on('download', () => (downloaded = true));
    await dialog.locator('[data-wipe-confirm]').click();

    await expect(page.getByText('Started over with a new, empty set.')).toBeVisible();
    await expect(page).toHaveURL(/\/records$/);
    await expect(page.getByText('Blue Window')).toHaveCount(0);
    expect(downloaded).toBe(false);

    const after = await stored(page);
    expect(Object.keys(after.local)).toEqual(['veilcore.lang']);
    const everything = JSON.stringify(after.local);
    for (const old of [holder, vault, 'old-sponsor-ticket']) expect(everything).not.toContain(old);
    expect(after.session).toBe(0);
    // The old databases went. The new set's Home may open its own again, empty of the old set.
    for (const old of [holder, vault]) expect(after.contents.join('\n')).not.toContain(old);
    // The site's own code (the offline copy) isn't the person's: Start over keeps it.
    expect(after.caches).toEqual(['veilcore-shell-test']);
    expectNoErrors(errors);
  });
});

/**
 * Tab A wipes while tab B has the old set open and keeps trying to save it. With `late`, tab B
 * hears of the wipe only LATE_MS after it happens, by the message or by its holder key going: the
 * browser delivers those by separate ways, in no set order, so tab B may see its storage emptied
 * before it hears why (CI run 48536777219). Nothing old may be written back or sent either way.
 */
const wipeWithAnotherTabOpen = async (context: BrowserContext, late: boolean) => {
  const holder = randomBytes(32).toString('hex');
  const vault = newVaultKey();
  const rec = aRecord(holder, vault);
  const a = await context.newPage();
  const b = await context.newPage();
  const errors = watch(a);
  await isolate(a, rec.handlers);
  await isolate(b, rec.handlers);
  if (late)
    await b.addInitScript((ms) => {
      const wait = window.setTimeout.bind(window);
      const Channel = window.BroadcastChannel;
      window.BroadcastChannel = class extends Channel {
        set onmessage(f: ((e: MessageEvent) => void) | null) {
          super.onmessage = f && ((e: MessageEvent) => void wait(() => f.call(this, e), ms));
        }
        get onmessage() {
          return super.onmessage;
        }
      };
      const listen = window.addEventListener.bind(window);
      window.addEventListener = ((type: string, f: EventListener, o?: AddEventListenerOptions) =>
        listen(type, type === 'storage' ? (e: Event) => void wait(() => f(e), ms) : f, o)) as typeof listen;
    }, LATE_MS);

  // Every request to the stand-in registry from either tab, and when it went.
  let phase: 'before' | 'after' = 'before';
  const sent: { tab: string; phase: string; method: string; path: string; holder: string; body: string }[] = [];
  const log = (tab: string) => (req: Request) => {
    if (!req.url().startsWith(API)) return;
    sent.push({
      tab,
      phase,
      method: req.method(),
      path: new URL(req.url()).pathname,
      holder: req.headers()['x-holder-key'] ?? '',
      body: req.postData() ?? '',
    });
  };
  a.on('request', log('A'));
  b.on('request', log('B'));

  await seed(a, { holder, vault, backedUp: true });
  await a.goto('/records');
  await expect(a.getByText('Blue Window').first()).toBeVisible();
  // A's load saves the record once more (the name salt, below) before B opens: opened at the same
  // moment, B would add the salt and save it too, before anything was pressed.
  await expect.poll(() => sent.some((r) => r.tab === 'A' && r.method === 'PUT')).toBe(true);
  await a.waitForLoadState('networkidle');
  await b.goto('/records');
  // B has the old set loaded too. (It may show the record as locked: A's load saved it again
  // with a newer revision, which the stand-in registry doesn't keep.)
  await b.waitForLoadState('networkidle');
  expect(await b.evaluate(() => localStorage.getItem('veilcore.holder.v1'))).toBe(holder);
  // What tab B keeps for itself in session storage, about the old set: what the last look at the
  // network found, a partner's request under way, the page to go back to after a backup. And one
  // entry that isn't VeilCore's, which stays.
  await b.evaluate((id) => {
    sessionStorage.setItem('veilcore.record-watch.v1', JSON.stringify({ at: Date.now(), found: { [id]: {} } }));
    sessionStorage.setItem('veilcore:intake', JSON.stringify({ allowed: [id] }));
    sessionStorage.setItem('veilcore:backup-return', `/record/${id}`);
    sessionStorage.setItem('e2e-not-veilcore', 'kept');
  }, rec.id);

  // Tab B keeps the old set in memory and keeps trying to save it, as its sync timer and a late
  // answer would: once the wipe has emptied storage, it writes the old holder key and record
  // back, and sends the old record under whatever holder key storage then has.
  await b.evaluate(
    ({ holder, id, api }) => {
      const tryToSave = () => {
        if (localStorage.getItem('veilcore.holder.v1') === holder) return; // not wiped yet
        try {
          localStorage.setItem('veilcore.e2e-old-record', id);
          localStorage.setItem('veilcore.holder.v1', holder);
        } catch {
          /* refused */
        }
        void fetch(`${api}/api/records`, {
          method: 'PUT',
          headers: {
            'content-type': 'application/json',
            'x-holder-key': localStorage.getItem('veilcore.holder.v1') ?? '',
          },
          body: JSON.stringify([{ id }]),
        }).catch(() => undefined);
      };
      setInterval(tryToSave, 20);
      (window as unknown as { e2eOld?: boolean }).e2eOld = true;
    },
    { holder, id: rec.id, api: API },
  );

  await openStartOver(a);
  await expect(a.locator('[data-wipe-backup="checked"]')).toBeVisible();
  phase = 'after';
  await a.locator('[data-wipe-confirm]').click();
  await expect(a.getByText('Started over with a new, empty set.')).toBeVisible();

  // B reloaded: the page that kept trying is gone, and it shows the new, empty set.
  await expect.poll(() => b.evaluate(() => (window as unknown as { e2eOld?: boolean }).e2eOld === true)).toBe(false);
  await expect(b.getByText('Blue Window')).toHaveCount(0);
  // B's own session storage outlives its reload: it removed VeilCore's entries before reloading.
  const bSession = await b.evaluate(() => {
    const all: Record<string, string> = {};
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i)!;
      all[k] = sessionStorage.getItem(k) ?? '';
    }
    return all;
  });
  expect(Object.keys(bSession).filter((k) => k.startsWith('veilcore'))).toEqual([]);
  expect(JSON.stringify(bSession)).not.toContain(rec.id);
  expect(bSession['e2e-not-veilcore']).toBe('kept');
  // Give any timer that survived time to write or send.
  await a.waitForTimeout(3_000);

  const left = await stored(a);
  // A new holder key may be there by now (the new set's); never the old one.
  expect(left.local['veilcore.holder.v1'] ?? '').not.toBe(holder);
  const everything = JSON.stringify(left.local);
  for (const old of [holder, vault, rec.id]) expect(everything).not.toContain(old);
  expect(left.local['veilcore.e2e-old-record']).toBeUndefined();

  // The one write under the old key: tab A's own load, before anything was pressed. The seeded
  // record has no name salt, so the app adds one and saves it again (records.ts withNameSalts,
  // round 6), as it would for any record made before then. Not part of the wipe.
  expect(sent.filter((r) => r.method !== 'GET' && r.phase === 'before' && r.tab === 'B')).toEqual([]);
  // After the wipe began: nothing under the old key, and the old record under no key.
  const after = sent.filter((r) => r.phase === 'after');
  expect(after.filter((r) => r.holder === holder)).toEqual([]);
  expect(after.filter((r) => r.tab === 'B' && r.method !== 'GET')).toEqual([]);
  expect(after.filter((r) => r.body.includes(rec.id) || r.path.includes(rec.id))).toEqual([]);
  expectNoErrors(errors);
};

/** How late tab B hears of the wipe, in the second test. */
const LATE_MS = 400;

test.describe('another tab open during the wipe (review of PR 319)', () => {
  test('the other tab stops and reloads: nothing old is written back, nothing old is sent under any key', async ({
    context,
  }) => {
    await wipeWithAnotherTabOpen(context, false);
  });

  test('the other tab hears of the wipe late: the wipe waits for it, so nothing old is written back or sent', async ({
    context,
  }) => {
    await wipeWithAnotherTabOpen(context, true);
  });
});
