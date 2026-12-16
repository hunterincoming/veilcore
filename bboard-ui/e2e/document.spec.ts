// A document record, in the browser against the stand-in registry (docs/document-profile.md):
// from the first screen to "Seal a document", pick two files (hashed in the browser, never
// sent), seal it, see its page, compare the same file and a different one, copy the check link,
// and open it as a stranger would: the proof code is recomputed from the link, the file is
// compared byte for byte, and with nothing dating it the page says not to rely on it. A changed
// link recomputes to another proof code. The evidence bundle, with a copy of one of its files,
// checks offline in verify.html. All files and records are test data.
// SPDX-License-Identifier: Apache-2.0
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { buildBatch } from 'veilcore-records';
import {
  REAL_REGISTRY,
  expectNoErrors,
  clickAsk,
  holdVaultKey,
  isolate,
  json,
  newVaultKey,
  plainRowRefusal,
  saveAndCheckBackup,
  watch,
  standaloneNumber,
} from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

type Rec = Record<string, unknown> & { id: string; recordFingerprint: string };
const HOLDER = randomBytes(32).toString('hex');
const VAULT = newVaultKey();
const PERMIT = Buffer.from(`Practice permit (test data) ${Date.now()}\n`);
const ANNEX = Buffer.from(`Practice annex (test data) ${Date.now()}\n`);
const OTHER = Buffer.from(`Not the permit (test data) ${Date.now()}\n`);
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');

const standIn = async (page: Page, { vault = true }: { vault?: boolean } = {}) => {
  const held: { records: Rec[] } = { records: [] };
  await page.addInitScript((holder) => {
    localStorage.setItem('veilcore.holder.v1', holder);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, HOLDER);
  if (vault) await holdVaultKey(page, VAULT);
  await isolate(page, {
    'GET /api/records': (route) => json(route, 200, held.records),
    'PUT /api/records': (route, _url, body) => {
      const refusal = plainRowRefusal(body);
      if (refusal) return json(route, 400, { error: refusal });
      const sent = body as Rec[];
      const ids = new Set(sent.map((r) => r.id));
      held.records = [...sent, ...held.records.filter((r) => !ids.has(r.id))];
      return json(route, 200, { ok: true });
    },
    'GET /api/licenses': (route) => json(route, 200, []),
    'PUT /api/licenses': (route) => json(route, 200, { ok: true }),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
    // The evidence route, as if the record were in a batch dated on the test network.
    'GET /records/:record/evidence': async (route, url) => {
      const id = decodeURIComponent(url.pathname.split('/')[2] ?? '');
      const r = held.records.find((x) => x.id === id);
      if (!r) return json(route, 404, { error: 'no such record for this holder key' });
      const batch = await buildBatch([r.recordFingerprint], 'B-20261031-D0C5');
      const anchor = {
        chain: 'midnight',
        network: 'preprod',
        contractAddress: '7a'.repeat(32),
        txHash: 'c3'.repeat(32),
        blockHeight: 4243,
        anchoredAt: new Date().toISOString(),
        testNetwork: true,
      };
      return json(route, 200, {
        format: 'veilcore-record-evidence/v1',
        recordId: r.id,
        record: r,
        registryFirstSeen: new Date().toISOString(),
        proof: { ...batch.proofs[r.recordFingerprint], anchor, anchors: [{ kind: 'ledger', ...anchor }] },
        batch: {
          batchId: batch.batchId,
          root: batch.root,
          sealedAt: batch.sealedAt,
          recordCount: 1,
          anchor,
          earlierAnchors: [],
          opentimestamps: { available: false, status: 'none', calendars: [] },
        },
        attestations: [],
        attestationsTotal: 0,
      });
    },
  });
  return held;
};

test('seal a document from its files, compare a file, and check it from the link as a stranger', async ({
  page,
  context,
  browser,
}, info) => {
  const errors = watch(page);
  await standIn(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);

  // 1. From the first screen: a document is one of the choices, on a page of its own.
  await page.goto('/new');
  await page.getByRole('link', { name: /^A document/ }).click();
  await expect(page).toHaveURL(/\/documents\/new$/);
  await expect(page.getByRole('heading', { name: 'Seal a document' })).toBeVisible();
  // In plain words: "SHA-256" only in the small print under the intro.
  await expect(page.locator('[data-document-intro]')).toContainText('a code worked out from its contents');
  await expect(page.locator('[data-document-intro]')).not.toContainText('SHA-256');
  await expect(page.getByText('For the technically minded: the code is the file’s SHA-256.')).toBeVisible();
  // The production-chain choice is under the form, below the file and the Seal button.
  const addFileBox = await page.getByText('Add a file', { exact: true }).boundingBox();
  const sealBox = await page.getByRole('button', { name: 'Seal it' }).boundingBox();
  const chainBox = await page.locator('[data-chain-start]').boundingBox();
  expect(chainBox!.y).toBeGreaterThan(addFileBox!.y);
  expect(chainBox!.y).toBeGreaterThan(sealBox!.y);

  // 2. Nothing is sealed without a file; two files are hashed here.
  await page.getByRole('button', { name: 'Seal it' }).click();
  await expect(page.locator('[data-document-missing]')).toContainText('Add the file: “Add a file”, at the top.');
  // Pressing Seal goes to the first thing still needed: the file button, at the top.
  await expect(page.getByRole('button', { name: 'Add a file', exact: true })).toBeFocused();
  await page.locator('input[type=file]').setInputFiles([
    { name: 'permit 0042.pdf', mimeType: 'application/pdf', buffer: PERMIT },
    { name: 'annex.pdf', mimeType: 'application/pdf', buffer: ANNEX },
  ]);
  await expect(page.locator('[data-picked-file]')).toHaveCount(2);
  // The title starts as the first file's name.
  await expect(page.getByLabel('Title')).toHaveValue('permit 0042');
  await page.getByLabel('Title').fill('Practice permit 0042');
  await page.getByLabel('Type').click();
  // Assembly minutes and resolutions have a type of their own in words (sealed as `other`).
  await expect(page.getByRole('option', { name: 'Minutes, resolution or other' })).toBeVisible();
  await page.getByRole('option', { name: 'Permit or licence' }).click();
  await page.getByLabel('Issued by (optional)').fill('Practice Authority (test data)');
  await page.getByLabel('Reference number (optional)').fill('P-0042');
  await page.getByLabel('Held by').fill('E2E association (test data)');
  await page.getByRole('button', { name: 'Seal it' }).click();

  // 3. Its own page: a document, its files by fingerprint, no plant rows.
  await expect(page).toHaveURL(/\/record\/VEIL-[0-9A-F]+$/);
  await expect(page.locator('[data-document-page]')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Practice permit 0042' })).toBeVisible();
  const facts = page.locator('[data-document-facts]');
  await expect(facts).toContainText('Permit or licence');
  await expect(facts).toContainText('Practice Authority (test data)');
  await expect(facts).toContainText(`SHA-256 ${sha(PERMIT)}`);
  await expect(facts).toContainText(`SHA-256 ${sha(ANNEX)}`);
  await expect(page.getByText('License it')).toHaveCount(0);
  await expect(page.getByText(/DNA report/)).toHaveCount(0);
  // The vault key is in a checked backup here: no backup step came first, and no warning.
  await expect(page.locator('[data-document-not-backed]')).toHaveCount(0);
  // The key's date stamp is folded under "Technical details", and one tap opens it.
  const tech = page.locator('[data-document-technical]');
  await expect(tech).toBeVisible();
  await expect(tech.getByText(/^Key date stamp for this record on/)).toBeHidden();
  await tech.getByRole('button', { name: 'Technical details' }).click();
  await expect(tech.getByText(/^Key date stamp for this record on/)).toBeVisible();
  // A plain choice, named for what it does: no "2." with no step 1, not the page's main button.
  // (Its words before a backup of the key are "Download the backup first"; after, "Put a date
  // stamp on this record's key": copy-truth.test.ts pins both.)
  const stampButton = tech.locator('[data-key-stamp-button]');
  await expect(stampButton).toHaveClass(/MuiButton-outlined/);
  await expect(stampButton).not.toHaveText(/^\d\./);
  await expect(stampButton).not.toHaveText(/Anchor/);
  await expect(tech.getByText(/^Anchor this record on/)).toHaveCount(0);
  await expect(tech).toContainText('Not needed for this document’s date');
  // Ask offers this page's own actions, not plant ones.
  await clickAsk(page);
  const sheet = page.locator('[data-ask-sheet]');
  await expect(sheet.locator('[data-ask-document-chips]')).toBeVisible();
  await expect(sheet.locator('[data-ask-chip="clones"]')).toHaveCount(0);
  await expect(sheet.locator('[data-ask-input]')).toHaveAttribute('placeholder', 'e.g. what is a proof code?');
  await sheet.locator('[data-ask-chip="compare-file"]').click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('#compare-file')).toBeInViewport();

  // 4. Is this the same file? The annex is; another file is not.
  const compare = page.locator('[data-file-compare]');
  await compare
    .locator('input[type=file]')
    .setInputFiles({ name: 'from-them.pdf', mimeType: 'application/pdf', buffer: ANNEX });
  await expect(page.locator('[data-compare="match"]')).toContainText('is byte for byte annex.pdf');
  // Picked under the sealed file's own name: the name is said once (live walk, 18 Nov).
  await compare
    .locator('input[type=file]')
    .setInputFiles({ name: 'annex.pdf', mimeType: 'application/pdf', buffer: ANNEX });
  await expect(page.locator('[data-compare="match"]')).toHaveText('annex.pdf is byte for byte the file sealed here.');
  await compare
    .locator('input[type=file]')
    .setInputFiles({ name: 'other.pdf', mimeType: 'application/pdf', buffer: OTHER });
  // A different file is a plain "No match", with the likely cause and what to do.
  await expect(page.locator('[data-compare="no-match"]')).toContainText('No match.');
  await expect(page.locator('[data-compare="no-match"]')).toContainText('ask for the original file');

  // 4b. The evidence bundle with a copy of the annex: a file the record doesn't seal is refused,
  //     the annex goes in, and verify.html checks it all from disk with the network off.
  await page.getByRole('button', { name: 'Download evidence bundle' }).click();
  const dialog = page.getByRole('dialog', { name: 'Download evidence bundle' });
  await dialog.getByText(/^Include a copy of the document\./).click();
  const picker = dialog.locator('input[type=file]');
  await picker.setInputFiles({ name: 'other.pdf', mimeType: 'application/pdf', buffer: OTHER });
  await dialog.getByRole('button', { name: /^Download$/ }).click();
  await expect(dialog.getByText(/isn’t byte for byte any file sealed in this record/)).toBeVisible();
  await picker.setInputFiles({ name: 'my copy.pdf', mimeType: 'application/pdf', buffer: ANNEX });
  await expect(dialog.getByText('my copy.pdf')).toBeVisible();
  const download = page.waitForEvent('download');
  await dialog.getByRole('button', { name: /^Download$/ }).click();
  await expect(dialog.getByText(/^Downloaded .+\.zip\./)).toBeVisible();
  const zip = fs.readFileSync(await (await download).path());
  const dir = info.outputPath('document-bundle');
  for (const [file, bytes] of Object.entries(unzipSync(new Uint8Array(zip)))) {
    const out = path.join(dir, file);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, bytes);
  }
  const top = path.join(dir, fs.readdirSync(dir)[0]);
  expect(fs.readFileSync(path.join(top, 'document/files/annex.pdf'))).toEqual(ANNEX);
  const readme = fs.readFileSync(path.join(top, 'README.txt'), 'utf8').replace(/\s+/g, ' ');
  expect(readme).toContain("THE DOCUMENT'S FILES");
  expect(readme).toContain(`SHA-256 ${sha(PERMIT)}`);
  await dialog.getByRole('button', { name: 'Close' }).click();

  const offline = await browser.newContext({ offline: true, viewport: { width: 360, height: 800 } });
  const requests: string[] = [];
  await offline.route('**/*', (route) =>
    route.request().url().startsWith('file:')
      ? route.continue()
      : (requests.push(route.request().url()), route.abort()),
  );
  const v = await offline.newPage();
  const vErrors = watch(v);
  await v.goto(`file://${path.join(top, 'verify.html')}`);
  await expect(v.locator('body')).toHaveAttribute('data-checked', 'yes', { timeout: 20_000 });
  await expect(v.getByText('Proof code matches', { exact: true })).toBeVisible();
  const table = v.locator('table[data-sealed="matches"]');
  await expect(table.locator('tr', { hasText: 'Title' })).toContainText('Practice permit 0042');
  await expect(table.locator('tr', { hasText: 'Files' })).toContainText(sha(ANNEX));
  await expect(table.locator('tr', { hasText: 'Plant name' })).toHaveCount(0);
  expect(requests).toEqual([]);
  expectNoErrors(vErrors);
  await offline.close();

  // 5. The check link: everything after the #, and the record's own proof code.
  const proofCode = (
    await page
      .locator('[data-document-page]')
      .getByText(/^[0-9a-f]{64}$/)
      .first()
      .textContent()
  )?.trim();
  await page.getByRole('button', { name: 'Copy link: proves you had this file' }).click();
  await expect(page.getByText('Copied.')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/\/check-document#d=[A-Za-z0-9_-]+$/);

  // 6. As a stranger: the proof code recomputed from the link matches the record's; the file is
  //    compared here; nothing dates it on the stand-in, so the page says not to rely on it.
  await page.goto(link.replace(/^https?:\/\/[^/]+/, ''));
  await expect(page.getByRole('heading', { name: 'Check a document' })).toBeVisible();
  const check = page.locator('[data-document-check]');
  await expect(check).toContainText(proofCode ?? 'missing');
  await expect(check).toContainText('Practice permit 0042');
  await expect(check).toContainText('Issued by (the holder’s statement)');
  await expect(page.locator('[data-document-not-dated]')).toBeVisible();
  // No date yet: it says what a match will show once there is one, not "by that date".
  await expect(page.locator('[data-document-what]')).toHaveAttribute('data-document-what', 'undated');
  await expect(page.locator('[data-document-what]')).toContainText('What this will show, once it is dated:');
  await check
    .locator('input[type=file]')
    .setInputFiles({ name: 'sent.pdf', mimeType: 'application/pdf', buffer: PERMIT });
  await expect(page.locator('[data-compare="match"]')).toContainText('is byte for byte permit 0042.pdf');

  // 6b. Review of #253 (B1): with the proof lookup refused, the page says it couldn't check the
  //     date, never that VeilCore has no date for it or that the link was changed. E2E_SHOTS keeps
  //     it at 390 px in German and Japanese.
  await page.route('**/proof/*', (route) => json(route, 503, { error: 'down (test)' }));
  const hash = link.slice(link.indexOf('#'));
  for (const [lang, line] of [
    ['de', 'Das Datum ließ sich gerade nicht prüfen. Versuchen Sie es in einer Minute noch einmal.'],
    ['ja', '今は日付を確認できませんでした。1\u2060分ほどしてからもう一度試してください。'],
    // English last, so the rest of the test reads in English.
    ['en', 'Couldn’t check the date right now. Try again in a minute.'],
  ] as const) {
    await page.goto(`/check-document?lang=${lang}${hash}`);
    await expect(page.locator('[data-verdict]')).toHaveText(line, { timeout: 30_000 });
    await expect(page.locator('[data-document-not-dated]')).toHaveCount(0);
    if (lang === 'en') {
      await expect(page.locator('main')).not.toContainText('VeilCore has no date for this exact document');
      await expect(page.locator('main')).not.toContainText('the link was changed');
    }
    if (process.env.E2E_SHOTS)
      await page.screenshot({ path: path.join(process.env.E2E_SHOTS, `document-check-proof-down-${lang}-390.png`) });
  }
  await page.unroute('**/proof/*');

  // 7. A link someone changed (one character of a file fingerprint) recomputes to another proof code.
  const json1 = JSON.parse(Buffer.from(link.split('#d=')[1], 'base64url').toString('utf8')) as {
    fields: { files: { sha256: string }[] };
  };
  const s0 = json1.fields.files[0].sha256;
  json1.fields.files[0].sha256 = `${s0.slice(0, 63)}${s0.endsWith('0') ? '1' : '0'}`;
  await page.goto(`/check-document#d=${Buffer.from(JSON.stringify(json1)).toString('base64url')}`);
  await expect(page.getByRole('heading', { name: 'Check a document' })).toBeVisible();
  await expect(page.locator('[data-document-check]')).not.toContainText(proofCode ?? 'missing');

  // 8. The page opened with no link at all asks for one (site audit, 30 Nov 2026: it opened on
  // an error); a link with no document in it says so.
  await page.goto('/check-document');
  await expect(page.locator('[data-no-link]')).toBeVisible();
  await expect(page.locator('[data-document-link]')).toHaveCount(0);
  await page.goto('/check-document#x=1');
  await expect(page.locator('[data-document-link="missing"]')).toBeVisible();

  // 9. The records list: one plain status for the document, never the key stamp.
  await page.goto('/records');
  const card = page.getByRole('link', { name: /Practice permit 0042/ });
  await expect(card).toContainText('Document · Permit or licence · ');
  await expect(card.locator('[data-home-document-date]')).not.toHaveAttribute('data-home-document-date', 'checking');
  await expect(card).not.toContainText('no key date stamp');
  expectNoErrors(errors);
});

// The form reads what is typed for a person's details on this device. A long run of letters with
// no space (a pasted DNA sequence, here 20,000 bases after a dash) once took many seconds to
// read, again on every keystroke in any field, so the page froze. It is read in step with its
// length, and only when the text changed.
test('a long run pasted into the notes does not freeze the form, and the warning still shows', async ({ page }) => {
  const errors = watch(page);
  await standIn(page);
  await page.goto('/documents/new');
  await expect(page.getByRole('heading', { name: 'Seal a document' })).toBeVisible();
  const bases = Array.from(randomBytes(20_000), (b) => 'ACGT'[b & 3]).join('');
  const pasted = `Marker sequence (test data) — ${bases}`;
  const started = Date.now();
  await page.getByLabel('Notes').fill(pasted);
  await expect(page.locator('[data-personal-data]')).toHaveCount(0);
  // Every keystroke in another field draws the form again.
  await page.getByLabel('Title').pressSequentially('Practice permit 0042');
  await expect(page.getByLabel('Title')).toHaveValue('Practice permit 0042');
  await page.getByLabel('Notes').fill(`${pasted}\nPara paciente Juan P., DNI 30.123.456`);
  await expect(page.locator('[data-personal-data]')).toHaveAttribute('data-personal-data', 'id patient');
  // Generous for a slow test machine: before, each of those keystrokes took longer than this.
  expect(Date.now() - started).toBeLessThan(15_000);
  expectNoErrors(errors);
});

test('the first document in a browser asks for a checked backup before its page; the next one doesn’t', async ({
  page,
}) => {
  const errors = watch(page);
  await standIn(page, { vault: false });
  await page.goto('/documents/new');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'minutes 12.pdf', mimeType: 'application/pdf', buffer: PERMIT });
  await page.getByLabel('Type').click();
  await page.getByRole('option', { name: 'Minutes, resolution or other' }).click();
  await page.getByLabel('Held by').fill('E2E association (test data)');
  await page.getByRole('button', { name: 'Seal it' }).click();

  // No vault key in a checked backup yet: the backup step comes first, as for a record kept here only.
  const step = page.locator('[data-document-backup-step]');
  await expect(step).toBeVisible();
  await expect(step).toContainText('Now save a backup and check it');
  await expect(page.locator('[data-document-page]')).toHaveCount(0);
  await saveAndCheckBackup(page);
  await page.getByRole('button', { name: 'Go to the record' }).click();
  await expect(page.locator('[data-document-page]')).toBeVisible();
  await expect(page.locator('[data-document-facts]')).toContainText('Minutes, resolution or other');
  await expect(page.locator('[data-document-not-backed]')).toHaveCount(0);

  // Backed up now: the next document goes straight to its page.
  await page.goto('/documents/new');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'resolution 3.pdf', mimeType: 'application/pdf', buffer: ANNEX });
  await page.getByLabel('Held by').fill('E2E association (test data)');
  await page.getByRole('button', { name: 'Seal it' }).click();
  await expect(page.locator('[data-document-page]')).toBeVisible();
  await expect(page.locator('[data-document-backup-step]')).toHaveCount(0);
  expectNoErrors(errors);
});

test('seal a certificate with its numbers: refused until each one fits, then kept only in the holder’s copy', async ({
  page,
}) => {
  const errors = watch(page);
  const held = await standIn(page);
  await page.goto('/documents/new');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'coa-7.pdf', mimeType: 'application/pdf', buffer: PERMIT });
  await page.getByLabel('Type').click();
  await page.getByRole('option', { name: 'Certificate of analysis (COA)' }).click();
  // The list says what picking does: nothing to type until a form is picked, then a box per number below.
  await expect(page.getByText('Pick one, and a box for each number opens below.')).toBeVisible();
  await expect(page.getByLabel('Total THC')).toHaveCount(0);
  await page.getByLabel('What they measure').click();
  // The genetic forms are a lab's to fill, with its report: never offered here.
  await expect(page.getByRole('option', { name: 'Genetic similarity to one named variety' })).toHaveCount(0);
  await page.getByRole('option', { name: 'Cannabinoid potency' }).click();
  // Four decimals where the form holds three: refused, never rounded.
  await page.getByLabel('Total THC').fill('0.2105');
  await page.getByLabel('Total CBD').fill('11.4');
  await expect(page.getByText('Pick one, and a box for each number opens below.')).toHaveCount(0);
  // Who holds it is asked right after the numbers, before the optional extras.
  const heldBox = await page.getByLabel('Held by').boundingBox();
  const issuerBox = await page.getByLabel('Issued by (optional)').boundingBox();
  expect(heldBox!.y).toBeLessThan(issuerBox!.y);
  // Each line under "Still needed" names its box, and tapping it goes there.
  await page
    .locator('[data-document-needs]')
    .getByRole('button', { name: 'Say who holds it under “Held by”.' })
    .click();
  await expect(page.getByLabel('Held by')).toBeFocused();
  await page.getByLabel('Held by').fill('E2E grower (test data)');
  await page.getByRole('button', { name: 'Seal it' }).click();
  await expect(page.locator('[data-document-missing]')).toContainText('isn’t one this form can hold');
  await expect(page.getByText('A number with at most 3 decimals, like 0.21.')).toBeVisible();
  // Seal goes to the number typed wrong, its own box, not the list of forms above it.
  await expect(page.getByLabel('Total THC')).toBeFocused();
  await page.getByLabel('Total THC').fill('0.21');
  await page.getByRole('button', { name: 'Seal it' }).click();

  await expect(page.locator('[data-document-page]')).toBeVisible();
  const nums = page.locator('[data-held-numbers]');
  await expect(nums).toContainText('Total THC: 0.210 %');
  await expect(nums).toContainText('Total CBD: 11.400 %');
  await expect(nums).toContainText('Sealed with this record as Cannabinoid potency. Only you can see them.');
  // Proving a fact: offered on the page, and said plainly when this build can't make claims.
  await expect(page.locator('[data-prove-number]')).toContainText('Prove a fact');
  await expect(page.locator('[data-claims-not-ready]')).toBeVisible();
  // What reached the registry is sealed: neither the numbers nor the field secret are readable.
  const sent = JSON.stringify(held.records);
  expect(sent).not.toMatch(standaloneNumber('11400'));
  expect(sent).not.toContain('fieldSecret');
  expectNoErrors(errors);
});

test('a claim link: a damaged one says so; a whole one is not believed when nothing can confirm it', async ({
  page,
}) => {
  const errors = watch(page);
  await standIn(page);
  await page.goto('/check-claim#c=%%%');
  await expect(page.getByRole('heading', { name: 'Check a claim' })).toBeVisible();
  await expect(page.locator('[data-claim-link="bad"]')).toBeVisible();
  const claim = {
    v: 1,
    kind: 'range',
    contract: 'c1'.repeat(32),
    txId: 'ab'.repeat(32),
    record: 'cd'.repeat(32),
    schema: 'veilcore/schema/potency/v1',
    slot: 0,
    op: 'at-most',
    bound: '300',
  };
  await page.goto(`/check-claim#c=${Buffer.from(JSON.stringify(claim)).toString('base64url')}`);
  await expect(page.locator('[data-claim-statement]')).toHaveText('Total THC is at most 0.300 %');
  // This build names no claims contract: the claim is not confirmed, and the page says not to rely on it.
  await expect(page.locator('[data-claim-verdict="failed"]')).toContainText('Don’t rely on it');
  await expect(page.locator('[data-document-not-dated]')).toBeVisible();
  expectNoErrors(errors);
});

// Live run, 16 Dec: on a wide screen the date box took the whole row and squeezed "Reference
// number" to about 28 px, its help printed one letter per line. Both share the row; on a phone
// each is the form's full width.
test('the reference and date boxes share their row on a desktop and are full width on a phone', async ({ page }) => {
  const errors = watch(page);
  await standIn(page);
  const widths = async () => {
    const ref = await page.locator('[data-document-reference]').boundingBox();
    const date = await page.locator('[data-document-issued]').boundingBox();
    const help = await page.getByText('A permit, invoice or lot number.').boundingBox();
    return { ref: ref!, date: date!, help: help! };
  };
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/documents/new');
  const check = async () => {
    const { ref, date, help } = await widths();
    expect(ref.width).toBeGreaterThanOrEqual(200);
    expect(date.width).toBeGreaterThanOrEqual(200);
    // Its help is one line, not a letter a line.
    expect(help.height).toBeLessThan(40);
  };
  await check();
  // The same with a certificate and its numbers open.
  await page.getByLabel('Type').click();
  await page.getByRole('option', { name: 'Certificate of analysis (COA)' }).click();
  await page.getByLabel('What they measure').click();
  await page.getByRole('option', { name: 'Cannabinoid potency' }).click();
  await check();
  // On a phone: one above the other, each the form's full width.
  await page.setViewportSize({ width: 390, height: 844 });
  const { ref, date } = await widths();
  expect(ref.width).toBeGreaterThanOrEqual(300);
  expect(Math.abs(ref.width - date.width)).toBeLessThan(2);
  expect(date.y).toBeGreaterThan(ref.y);
  expectNoErrors(errors);
});
