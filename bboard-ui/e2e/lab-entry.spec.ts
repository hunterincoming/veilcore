// A lab's way in, at phone size (360px), against a stand-in registry: a breeder makes a lab
// code in one browser; a lab with a fresh browser lands on /, finds "Got a lab code or a link
// from someone?" in the hero, pastes the code and reaches the receive screen. It then
// receives the sample (saving its backup first, in the same dialog), gets the lab view, sets
// up its signing key from the plant's next step (the key screen puts "Continue" first, shows the
// optional name matching open, and folds did:web and the raw key away) and is shown "Sign that it
// arrived" at once.
//
// The stand-in keeps one registry for both browsers, as far as these screens need it: each
// holder's sealed rows, a delivery with its sealed offer and sample details, a claim that
// leaves a stub in the lab's set, and the lab's key listing.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import { expect, test, type BrowserContext, type Route } from '@playwright/test';
import {
  API,
  REAL_REGISTRY,
  expectNoErrors,
  isolate,
  json,
  plainRowRefusal,
  saveAndCheckBackup,
  startPlant,
  watch,
} from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');
test.use({ viewport: { width: 360, height: 780 } });

const SITE = `http://127.0.0.1:${process.env.E2E_PORT ?? 4317}`;
const PROFILE = 'veilcore/profile/plant-variety/v1';

type Row = Record<string, unknown> & { id: string };
type Delivery = {
  id: string;
  claimCode: string;
  from: string;
  sourceRecord: string;
  toHandle: string;
  sealedOffer: unknown;
  sample?: unknown;
  arrival?: unknown;
  createdAt: number;
  claimedBy?: string;
  receivedRecord?: string;
};

/** One registry for every browser in the test: rows by holder key, deliveries by id. */
const registry = () => {
  const rows = new Map<string, Row[]>();
  const deliveries = new Map<string, Delivery>();
  const setOf = (holder: string) => rows.get(holder) ?? [];
  const put = (holder: string, sent: Row[]) => {
    const ids = new Set(sent.map((r) => r.id));
    rows.set(holder, [...sent, ...setOf(holder).filter((r) => !ids.has(r.id))]);
  };
  const hex = (n: number) => randomBytes(n).toString('hex');

  const handle = async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    const holder = req.headers()['x-holder-key'] ?? '';
    const body: unknown = (() => {
      try {
        return JSON.parse(req.postData() ?? 'null');
      } catch {
        return null;
      }
    })();
    const at = `${req.method()} ${url.pathname}`;
    let m: RegExpExecArray | null;
    if (at === 'GET /api/records') return json(route, 200, setOf(holder));
    if (at === 'PUT /api/records') {
      const refusal = plainRowRefusal(body);
      if (refusal) return json(route, 400, { error: refusal });
      put(holder, body as Row[]);
      return json(route, 200, { ok: true, count: (body as Row[]).length });
    }
    if (at === 'PUT /api/records/dating') {
      const sent = body as Row[];
      for (const r of sent) if (!setOf(holder).some((x) => x.id === r.id)) put(holder, [{ ...r, bodyPending: true }]);
      return json(route, 200, { ok: true, dated: sent.map((r) => r.id) });
    }
    if (at === 'GET /api/licenses') return json(route, 200, []);
    if (at === 'PUT /api/licenses') return json(route, 200, { ok: true });
    if (at === 'GET /api/disclosures') return json(route, 200, []);
    if (/^GET \/attestations\/subject\//.test(at)) return json(route, 200, { attestations: [] });
    if (at === 'POST /attesters') return json(route, 200, { attesterId: `ATT-${hex(8)}` });
    if (at === 'GET /transfers/sent') {
      const sent = [...deliveries.values()]
        .filter((d) => d.from === holder)
        .map((d) => ({
          id: d.id,
          source_record: d.sourceRecord,
          to_handle: d.toHandle,
          created_at: d.createdAt,
          claimed_at: d.claimedBy ? Date.now() : null,
          received_record: d.receivedRecord ?? null,
          receipt_attestation_id: null,
          sample_custody: d.sample ?? null,
        }));
      return json(route, 200, { transfers: sent, total: sent.length, limit: 500, offset: 0 });
    }
    if (at === 'POST /transfers') {
      const b = body as { sourceRecord: string; toHandle: string; sealedOffer: unknown };
      const d: Delivery = {
        id: `TR-${hex(4).toUpperCase()}`,
        claimCode: hex(16),
        from: holder,
        sourceRecord: b.sourceRecord,
        toHandle: b.toHandle,
        sealedOffer: b.sealedOffer,
        createdAt: Date.now(),
      };
      deliveries.set(d.id, d);
      return json(route, 200, {
        transferId: d.id,
        sourceRecord: d.sourceRecord,
        toHandle: d.toHandle,
        claimCode: d.claimCode,
      });
    }
    if ((m = /^(GET|POST) \/transfers\/(TR-[0-9A-F]{8})\/custody$/.exec(at))) {
      const d = deliveries.get(m[2]);
      if (!d || (holder !== d.from && holder !== d.claimedBy)) return json(route, 404, { error: 'not found' });
      if (m[1] === 'POST') {
        const b = body as { sample?: unknown; arrival?: unknown };
        if (b.sample) d.sample = b.sample;
        if (b.arrival) d.arrival = b.arrival;
      }
      return json(route, 200, {
        transferId: d.id,
        ...(d.sample ? { sample: d.sample } : {}),
        ...(d.arrival ? { arrival: d.arrival } : {}),
      });
    }
    if ((m = /^POST \/transfers\/(TR-[0-9A-F]{8})\/claim$/.exec(at))) {
      const d = deliveries.get(m[1]);
      if (!d || (body as { claimCode?: string })?.claimCode !== d.claimCode)
        return json(route, 400, { error: 'claim code does not match' });
      if (d.claimedBy) return json(route, 409, { error: 'this transfer has already been claimed' });
      const source = setOf(d.from).find((r) => r.id === d.sourceRecord);
      const parentCommitment = String(source?.recordFingerprint ?? '');
      const recordId = `VEIL-${hex(16).toUpperCase()}`;
      d.claimedBy = holder;
      d.receivedRecord = recordId;
      put(holder, [
        {
          id: recordId,
          profile: PROFILE,
          receivedFrom: d.sourceRecord,
          receivedFromCommitment: parentCommitment,
          receivedAt: Date.now(),
          transferId: d.id,
        },
      ]);
      return json(route, 200, {
        recordId,
        descendedFrom: d.sourceRecord,
        parentCommitment,
        needsSealing: true,
        offerSealed: d.sealedOffer,
        ...(d.sample ? { sample: d.sample } : {}),
      });
    }
    if ((m = /^GET \/transfers\/(TR-[0-9A-F]{8})\/offer$/.exec(at))) {
      const d = deliveries.get(m[1]);
      if (!d || d.claimedBy !== holder) return json(route, 404, { error: 'not found' });
      return json(route, 200, { transferId: d.id, offerSealed: d.sealedOffer });
    }
    return json(route, 404, { error: 'not in the test registry' });
  };

  /** Nothing leaves the machine: the site, and the registry above; everything else refused. */
  const attach = (ctx: BrowserContext) =>
    ctx.route('**/*', (route) => {
      const origin = new URL(route.request().url()).origin;
      if (origin === SITE) return route.continue();
      if (origin === new URL(API).origin) return handle(route);
      return route.abort();
    });
  return { attach, rows: setOf };
};

test('a fresh browser lands on /, finds the lab path, pastes a lab code and receives the sample', async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const reg = registry();

  // The breeder, in its own browser: log a plant, save the backup, make a code for a lab.
  const breederCtx = await browser.newContext({ viewport: { width: 360, height: 780 } });
  await reg.attach(breederCtx);
  const breeder = await breederCtx.newPage();
  const breederErrors = watch(breeder);
  await breeder.goto('/records');
  await breeder.locator('main').getByRole('link', { name: 'Make a record', exact: true }).click();
  await startPlant(breeder);
  await breeder.getByLabel(/Plant or line name/).fill(`Lab entry ${Date.now()}`);
  await breeder.getByLabel(/Bred by/).fill('E2E');
  await breeder.getByRole('button', { name: /Next: check it/ }).click();
  await breeder.getByRole('button', { name: /Seal it/ }).click();
  await breeder.getByRole('button', { name: /Go on without waiting/ }).click({ timeout: 90_000 });
  const recordId = await breeder.evaluate(
    () => Object.keys(JSON.parse(localStorage.getItem('veilcore.record-keys.v1') ?? '{}') as object)[0],
  );
  await breeder.getByRole('button', { name: /No report yet: skip/ }).click();
  await saveAndCheckBackup(breeder);
  const breederKey = await breeder.evaluate(() => localStorage.getItem('veilcore.holder.v1') ?? '');
  await expect
    .poll(() => reg.rows(breederKey).some((r) => r.id === recordId && !!r.sealed && !r.bodyPending), {
      timeout: 30_000,
    })
    .toBe(true);
  await breeder.goto(`/record/${recordId}`);
  await breeder.getByText('Send it to a lab or breeder').click();
  await breeder.getByLabel('A lab', { exact: true }).check();
  await breeder.getByLabel('Their name or business').fill('lab@e2e');
  await breeder.getByRole('button', { name: /^Make a code$/ }).click();
  const codeEl = breeder.getByText(/^TR-[0-9A-F]{8}\./);
  await expect(codeEl).toBeVisible();
  const code = (await codeEl.innerText()).trim();
  expect(code).toMatch(/^TR-[0-9A-F]{8}\.[0-9a-f]{32}\.age1[0-9a-z]{58}\.o1[A-Za-z0-9_-]{43}$/);

  // The lab: a fresh browser on the landing page. The way in is in the hero, on screen at 360px.
  const labCtx = await browser.newContext({ viewport: { width: 360, height: 780 } });
  await reg.attach(labCtx);
  const lab = await labCtx.newPage();
  const labErrors = watch(lab);
  await lab.goto('/');
  const entry = lab.locator('[data-paste-entry="hero"]');
  await expect(entry).toHaveText('Paste it here →');
  await expect(lab.getByText('Got a lab code or a link from someone?')).toBeVisible();
  await expect(entry).toBeInViewport({ ratio: 1 });
  // How it works offers it too, beside "Make a record" and "Check a record" (the home page's
  // bottom section until 22 Nov).
  await lab.goto('/how-it-works');
  await expect(lab.locator('[data-paste-entry="demo"]')).toContainText('Got a code or link?');
  await lab.goto('/');
  await entry.click();

  // Home leads with the paste box, as the page's heading, with the field focused.
  await expect(lab).toHaveURL(/\/records\?paste$/);
  await expect(lab.getByRole('heading', { level: 1, name: 'Someone sent you a code or link?' })).toBeVisible();
  const box = lab.getByLabel('Someone sent you a code or link?');
  await expect(box).toBeFocused();
  await expect(box).toBeInViewport();
  await expect(lab.getByRole('link', { name: /Nothing to paste\? Make a record/ })).toBeVisible();
  await box.fill(code);
  await lab.getByRole('button', { name: /^Go$/ }).click();

  // The receive screen, with the code already in it.
  const dialog = lab.getByRole('dialog', { name: 'Receive material' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Lab code')).toHaveValue(code);

  // A first visit: the backup comes first, in the same dialog, then back to the same code.
  await dialog.getByRole('button', { name: /Receive it/ }).click();
  await expect(dialog.locator('[data-backup-first]')).toBeVisible();
  await dialog.getByRole('button', { name: /Save my backup/ }).click();
  await saveAndCheckBackup(lab);
  await dialog.getByRole('button', { name: /Back to the code/ }).click();
  await expect(dialog.getByLabel('Lab code')).toHaveValue(code);
  await dialog.getByRole('button', { name: /Receive it/ }).click();

  // Received: the plant's page, the lab view from now on, and the next step is the lab's key.
  await expect(lab).toHaveURL(/\/record\/VEIL-/, { timeout: 30_000 });
  expect(await lab.evaluate(() => localStorage.getItem('veilcore.role.v1'))).toBe('lab');
  await expect(lab.getByRole('heading', { name: 'Set up your lab’s signing key' })).toBeVisible();
  await lab.getByRole('button', { name: 'Set it up' }).first().click();
  const keyDialog = lab.getByRole('dialog', { name: /signing key/ });
  await keyDialog.getByLabel(/^Name/).fill('E2E Lab');
  await keyDialog.getByRole('button', { name: /Create my key/ }).click();

  // The key screen: ready; the name matching and the raw key folded away. The key is only in
  // this browser and the backup made to receive was made before it, so saving a backup is the
  // solid button, and "Continue" becomes it only once a checked backup holds the key.
  await expect(keyDialog.locator('[data-lab-key-ready]')).toBeVisible();
  const cont = keyDialog.getByRole('button', { name: 'Continue' });
  const save = keyDialog.locator('[data-lab-key-backup]');
  await expect(save).toHaveClass(/MuiButton-contained/);
  await expect(cont).toBeVisible();
  await expect(cont).not.toHaveClass(/MuiButton-contained/);
  await expect(keyDialog.getByText(/first code works/)).toHaveCount(0);
  await save.click();
  await saveAndCheckBackup(lab);
  await keyDialog.getByRole('button', { name: 'Done' }).click();
  await expect(keyDialog.locator('[data-lab-backed-up]')).toBeVisible();
  await expect(cont).toHaveClass(/MuiButton-contained/);
  // Showing the name as the lab's is open on the screen (21 Nov: the website step was missed
  // folded): the email, the website file and the DNS TXT record. Only did:web stays folded.
  await expect(keyDialog.getByText(/We match the name; we don't vouch for your work\./)).toBeVisible();
  await expect(keyDialog.getByText(/\/\.well-known\/veilcore-lab\.json/)).toBeVisible();
  await expect(keyDialog.getByText(/_veilcore-lab\./)).toBeVisible();
  await expect(keyDialog.getByText(/did:web/)).toBeHidden();
  const pub = await lab.evaluate(
    () =>
      (JSON.parse(localStorage.getItem('veilcore.attester.v1') ?? '{}') as { keypair?: { publicKey?: string } }).keypair
        ?.publicKey ?? '',
  );
  expect(pub).toMatch(/^[0-9a-f]{40,}$/);
  await expect(keyDialog.getByText(pub, { exact: true })).toBeHidden();
  // A fold's words count as visible as soon as it starts to open, while the dialog (centred on
  // the screen) is still growing and moving. "Other ways" was found shut once (13 Nov, under
  // load; not reproduced in 12 runs since, 4 of them at a sixth of the CPU): most likely a click
  // that landed as the button moved and was retried, opening and shutting it. So the fold is
  // let finish opening before anything inside it is read, and "Other ways" must say it is open.
  await keyDialog.getByRole('button', { name: 'Other ways' }).click();
  await expect(keyDialog.getByRole('button', { name: 'Other ways' })).toHaveAttribute('aria-expanded', 'true');
  await expect(keyDialog.locator('#fold-lab-key-other-ways')).toHaveClass(/MuiCollapse-entered/);
  await expect(keyDialog.getByText(/did:web/)).toBeVisible();
  await keyDialog.getByRole('button', { name: 'Show key' }).click();
  await expect(keyDialog.getByText(pub, { exact: true })).toBeVisible();
  await expect(keyDialog.getByRole('button', { name: 'Copy key' })).toBeVisible();
  await cont.click();

  // Straight back to the plant, whose next step is now signing that the sample arrived.
  await expect(lab.getByRole('heading', { name: 'Sign that it arrived' })).toBeVisible();
  await lab.goto('/records');
  await expect(lab.getByRole('heading', { level: 1, name: 'Samples received' })).toBeVisible();

  expectNoErrors(breederErrors);
  expectNoErrors(labErrors);
  await breederCtx.close();
  await labCtx.close();
});

test('in Japanese at 360px the way in shows on the first screen, above the hero buttons', async ({ page }) => {
  const errors = watch(page);
  await page.addInitScript(() => localStorage.setItem('veilcore.lang', 'ja'));
  await isolate(page);
  await page.goto('/');
  const entry = page.locator('[data-paste-entry="hero"]');
  await expect(entry).toHaveText('ここに貼り付ける →');
  // The translation notice and the longer lede used to push it under the first screen. Since the
  // short home page (22 Nov) it comes right under "Make a record" and "Check a record".
  await expect(entry).toBeInViewport({ ratio: 1 });
  const link = await entry.boundingBox();
  const buttons = await page.locator('.hero-actions').boundingBox();
  expect(link && buttons && link.y > buttons.y).toBe(true);
  expectNoErrors(errors);
});

// The live test of step 2 (19 Nov 2026): a first visit on a new laptop had no way back to records
// made on a phone from the front page. It sits beside "Make a record", in every language.
test('a first visit offers the way back to records made on another device, next to Make a record', async ({ page }) => {
  const errors = watch(page);
  await isolate(page);
  await page.goto('/');
  const back = page.locator('[data-restore-entry="hero"]');
  await expect(back).toHaveText('Get my records back →');
  await expect(page.locator('.hero-restore')).toContainText('Used VeilCore on another device?');
  await back.click();
  await expect(page).toHaveURL(/\/restore$/);
  for (const [lang, words] of [
    ['de', 'Meine Datensätze zurückholen →'],
    ['es', 'Recuperar mis registros →'],
    ['fr', 'Récupérer mes enregistrements →'],
    ['ja', '記録を取り戻す →'],
  ] as const) {
    await page.evaluate((l) => localStorage.setItem('veilcore.lang', l), lang);
    await page.goto('/');
    await expect(page.locator('[data-restore-entry="hero"]')).toHaveText(words);
  }
  expectNoErrors(errors);
});

// Fresh-eyes review, 12 Nov (problem 4): a lab that made its key and saved a checked backup
// on /backup before its first code was still stopped at "Save a backup and check it first",
// because the key that locks its records was only made when the code was used, after that
// backup. One checked backup must be enough.
test('a lab that backs up before its first code receives it without a second backup', async ({ browser }) => {
  test.setTimeout(300_000);
  const reg = registry();

  const breederCtx = await browser.newContext({ viewport: { width: 360, height: 780 } });
  await reg.attach(breederCtx);
  const breeder = await breederCtx.newPage();
  const breederErrors = watch(breeder);
  await breeder.goto('/records');
  await breeder.locator('main').getByRole('link', { name: 'Make a record', exact: true }).click();
  await startPlant(breeder);
  await breeder.getByLabel(/Plant or line name/).fill(`Backup first ${Date.now()}`);
  await breeder.getByLabel(/Bred by/).fill('E2E');
  await breeder.getByRole('button', { name: /Next: check it/ }).click();
  await breeder.getByRole('button', { name: /Seal it/ }).click();
  await breeder.getByRole('button', { name: /Go on without waiting/ }).click({ timeout: 90_000 });
  const recordId = await breeder.evaluate(
    () => Object.keys(JSON.parse(localStorage.getItem('veilcore.record-keys.v1') ?? '{}') as object)[0],
  );
  await breeder.getByRole('button', { name: /No report yet: skip/ }).click();
  await saveAndCheckBackup(breeder);
  const breederKey = await breeder.evaluate(() => localStorage.getItem('veilcore.holder.v1') ?? '');
  await expect
    .poll(() => reg.rows(breederKey).some((r) => r.id === recordId && !!r.sealed && !r.bodyPending), {
      timeout: 30_000,
    })
    .toBe(true);
  await breeder.goto(`/record/${recordId}`);
  await breeder.getByText('Send it to a lab or breeder').click();
  await breeder.getByLabel('A lab', { exact: true }).check();
  await breeder.getByLabel('Their name or business').fill('lab@e2e');
  await breeder.getByRole('button', { name: /^Make a code$/ }).click();
  const codeEl = breeder.getByText(/^TR-[0-9A-F]{8}\./);
  await expect(codeEl).toBeVisible();
  const code = (await codeEl.innerText()).trim();

  // The lab: says it is a lab, makes its key, closes the key screen, then saves and checks a
  // backup on /backup, the way the reviewer did.
  const labCtx = await browser.newContext({ viewport: { width: 360, height: 780 } });
  await reg.attach(labCtx);
  const lab = await labCtx.newPage();
  const labErrors = watch(lab);
  await lab.goto('/records');
  // "For labs" on Home opens the page for a lab owner; its one button sets the lab up.
  await lab.getByRole('link', { name: 'For labs' }).click();
  await lab.locator('[data-lab-set-up]').first().click();
  const keyDialog = lab.getByRole('dialog', { name: /signing key|signature/ });
  await keyDialog.getByLabel(/^Name/).fill('E2E Lab');
  await keyDialog.getByRole('button', { name: /Create my key/ }).click();
  await expect(keyDialog.locator('[data-lab-key-ready]')).toBeVisible();
  await keyDialog.getByRole('button', { name: /^(Continue|Done)$/ }).click();
  await lab.goto('/backup');
  await saveAndCheckBackup(lab);

  // The code: no second backup asked for.
  await lab.goto('/records');
  await lab.getByLabel(/Someone sent you a code or link/).fill(code);
  await lab.getByRole('button', { name: /^Go$/ }).click();
  const dialog = lab.getByRole('dialog', { name: 'Receive material' });
  await dialog.getByRole('button', { name: /Receive it/ }).click();
  // Received at once. (The stand-in registry can't confirm the breeder's proof code, so the
  // dialog stops before signing, saying so; that is not what this test is about.)
  await expect(
    lab.getByLabel(/I physically received this material/).or(dialog.getByRole('button', { name: 'Go to the record' })),
  ).toBeVisible({ timeout: 30_000 });
  await expect(lab.locator('[data-backup-first]')).toHaveCount(0);
  const labKey = await lab.evaluate(() => localStorage.getItem('veilcore.holder.v1') ?? '');
  expect(reg.rows(labKey).some((r) => r.receivedFrom === recordId)).toBe(true);
  await expect(lab.getByText(/Save a backup and check it first/)).toHaveCount(0);

  expectNoErrors(breederErrors);
  expectNoErrors(labErrors);
  await breederCtx.close();
  await labCtx.close();
});
