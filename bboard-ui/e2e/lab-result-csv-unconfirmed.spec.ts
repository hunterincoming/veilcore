// A spreadsheet run whose save may have been stored without this page knowing (PR 249, review
// round 3), against a real registry: run 2's save reaches the registry but its answer is lost,
// or comes back as a gateway's 502. The page says the run may or may not have been saved, never
// "not signed", and signs nothing more until it has read the set again from the registry, so
// choosing the same file again in the same page (no reload) signs no row twice. A sheet of one
// run says the same without any talk of runs, and offers the summary it names. Practice data.
// SPDX-License-Identifier: Apache-2.0
import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { API, REAL_REGISTRY, isolate, backupAfterLogging, receiveWithBackupFirst, startPlant } from './helpers';

test.skip(!REAL_REGISTRY, 'needs a real registry: set E2E_API_BASE and build with it');

test('a run that may have been stored is never signed twice, and is never called "not signed"', async ({
  browser,
}, info) => {
  test.setTimeout(900_000);
  const breederCtx = await browser.newContext({ acceptDownloads: true });
  const breeder = await breederCtx.newPage();
  await isolate(breeder);
  await breeder.goto('/records');
  await breeder.locator('main').getByRole('link', { name: 'Make a record', exact: true }).click();
  await startPlant(breeder);
  await breeder.getByLabel(/Plant or line name/).fill(`E2E unconfirmed ${Date.now()}`);
  await breeder.getByLabel(/Bred by/).fill('E2E breeder');
  await breeder.getByRole('button', { name: /Next: check it/ }).click();
  await breeder.getByRole('button', { name: /Seal it/ }).click();
  await breeder.getByRole('button', { name: /Go on without waiting/ }).click({ timeout: 90_000 });
  const recordId = await breeder.evaluate(
    () => Object.keys(JSON.parse(localStorage.getItem('veilcore.record-keys.v1') ?? '{}') as object)[0],
  );
  await backupAfterLogging(breeder, recordId);
  const subject = await breeder.evaluate(
    async ({ api, id }) => {
      const res = await fetch(`${api}/api/records`, {
        headers: { 'x-holder-key': localStorage.getItem('veilcore.holder.v1') ?? '' },
      });
      const rows = (await res.json()) as { id: string; recordFingerprint: string }[];
      return rows.find((r) => r.id === id)?.recordFingerprint ?? '';
    },
    { api: API, id: recordId },
  );
  await breeder.goto(`/record/${recordId}`);
  await breeder.getByText('Send it to a lab or breeder').click();
  await breeder.getByLabel('A lab', { exact: true }).check();
  await breeder.getByLabel('Their name or business').fill('lab@e2e');
  await breeder.getByRole('button', { name: /^Make a code$/ }).click();
  const code = (await breeder.getByText(/^TR-[0-9A-F]{8}\./).innerText()).trim();
  await breeder.getByRole('button', { name: /^Done$/ }).click();

  const labCtx = await browser.newContext({ acceptDownloads: true });
  const lab = await labCtx.newPage();
  await isolate(lab);
  await lab.goto('/records');
  // "For labs" on Home opens the page for a lab owner; its one button sets the lab up.
  await lab.getByRole('link', { name: 'For labs' }).click();
  await lab.locator('[data-lab-set-up]').first().click();
  await lab.getByLabel(/^Name/).fill('E2E Lab');
  await lab.getByRole('button', { name: /Create my key/ }).click();
  await lab.getByRole('button', { name: /^(Continue|Done)$/ }).click();
  await receiveWithBackupFirst(lab, code);
  await lab.getByLabel(/I physically received this material/).check();
  await lab.getByRole('button', { name: /Sign with my key/ }).click();
  await expect(lab).toHaveURL(/\/record\//);

  await lab.goto('/lab/results?lang=en');
  const box = lab.locator('[data-lab-csv]');
  const csvTab = () => lab.getByRole('tab', { name: 'From a spreadsheet (CSV)' }).click();
  await csvTab();
  const sheet = (n: number, tag: string) => {
    const p = info.outputPath(`${tag}.csv`);
    writeFileSync(
      p,
      [
        'subject,sample id,accession,result,target,sample type,method,method version',
        ...Array.from({ length: n }, (_, i) => `${subject},${tag}-${i},A${tag}-${i},not detected,HLVd,leaf,RT-qPCR,3`),
      ].join('\n'),
    );
    return p;
  };
  const count = () =>
    lab.evaluate(async (api) => {
      const res = await fetch(`${api}/api/records`, {
        headers: { 'x-holder-key': localStorage.getItem('veilcore.holder.v1') ?? '' },
      });
      return ((await res.json()) as unknown[]).length;
    }, API);
  /**
   * The first save of `len` rows that the registry stores; its answer is lost, or replaced by a 502.
   * A save the registry turns down (its 429 write limit, shared by every local run) is passed through
   * as it is: the page sends it again, and the next one is broken instead. Otherwise a 429 made into a
   * 502 stores nothing, and the counts below would be wrong (review of #255, L4: the flake).
   * With `blockReads`, reading the set fails from then on, until unrouted.
   */
  const breakSave = async (len: number, how: 'lose' | '502', blockReads = false) => {
    let hit = false;
    await lab.route(/\/api\/records(\?.*)?$/, async (route) => {
      const req = route.request();
      if (req.method() === 'GET') return hit && blockReads ? route.abort('connectionreset') : route.continue();
      if (req.method() !== 'PUT' || hit) return route.continue();
      if ((JSON.parse(req.postData() ?? '[]') as unknown[]).length !== len) return route.continue();
      hit = true;
      const real = await route.fetch();
      const said = `${len} rows: the registry said ${real.status()}`;
      info.annotations.push({ type: 'broken save', description: said });
      console.log(`broken save: ${said}`);
      if (!real.ok()) {
        hit = false;
        return route.fulfill({ response: real });
      }
      if (how === 'lose') return route.abort('connectionreset');
      return route.fulfill({ status: 502, contentType: 'text/html', body: '<html>Bad gateway</html>' });
    });
  };
  const summary = async () => {
    const d = lab.waitForEvent('download');
    await lab.getByRole('button', { name: /summary for your LIMS/ }).click();
    return readFileSync(await (await d).path(), 'utf8');
  };

  // 1. 150 rows; run 2's answer is lost, and the registry can't be read for now.
  const n0 = await count();
  const p150 = sheet(150, 'AG');
  await lab.locator('[data-csv-input]').setInputFiles(p150);
  await breakSave(50, 'lose', true);
  await box.getByRole('button', { name: 'Sign 150 results' }).click();
  const failed = lab.locator('[data-run-failed]');
  await expect(failed).toHaveAttribute('data-run-unconfirmed', '50', { timeout: 300_000 });
  await expect(failed).toContainText('Run 2 of 2 didn’t get a clear answer from the registry');
  await expect(failed).toContainText('The runs before it are signed.');
  await expect(failed).not.toContainText('runs after it');
  await expect(lab.locator('[data-lab-signed-run]')).not.toContainText('weren’t signed');
  const s1 = await summary();
  expect(s1.match(/^signed,/gm)).toHaveLength(100);
  expect(s1.match(/^not confirmed: /gm)).toHaveLength(50);
  expect(s1).not.toMatch(/^not signed/m);
  // Nothing more is signed until the registry has been read again.
  await lab.locator('[data-sign-another]').click();
  await expect(lab.locator('[data-reread-waiting]')).toBeVisible();
  await expect(lab.locator('[data-lab-signed-run]')).toBeVisible();
  await lab.unrouteAll({ behavior: 'ignoreErrors' });
  expect(await count()).toBe(n0 + 150);
  // The registry answers: the same file again, in the same page, finds all 150 and signs none.
  await lab.locator('[data-sign-another]').click();
  await csvTab();
  await lab.locator('[data-csv-input]').setInputFiles(p150);
  await expect(box.locator('[data-csv-dupes]')).toHaveAttribute('data-csv-dupes', '150');
  await expect(box.locator('[data-csv-nothing-new]')).toBeVisible();
  expect(await count()).toBe(n0 + 150);

  // 2. One run (60 rows) whose answer is lost: no count as fact, no runs, and the summary is there.
  const p60 = sheet(60, 'SG');
  await lab.locator('[data-csv-input]').setInputFiles(p60);
  await breakSave(60, 'lose');
  await box.getByRole('button', { name: 'Sign 60 results' }).click();
  await expect(lab.getByRole('heading', { name: 'No clear answer from the registry' })).toBeVisible({
    timeout: 300_000,
  });
  await expect(failed).toContainText('these results may or may not have been saved');
  await expect(failed).not.toContainText(/run/i);
  await expect(lab.locator('[data-lab-signed-run]')).not.toContainText('Signed and kept');
  const s2 = await summary();
  expect(s2.match(/^not confirmed: /gm)).toHaveLength(60);
  await lab.unrouteAll({ behavior: 'ignoreErrors' });
  await lab.locator('[data-sign-another]').click();
  await csvTab();
  await lab.locator('[data-csv-input]').setInputFiles(p60);
  await expect(box.locator('[data-csv-dupes]')).toHaveAttribute('data-csv-dupes', '60');
  expect(await count()).toBe(n0 + 210);

  // 3. 150 rows; run 2 stored, but a gateway answers 502: may have been stored, not "not signed".
  const p502 = sheet(150, 'BG');
  await lab.locator('[data-csv-input]').setInputFiles(p502);
  await breakSave(50, '502');
  await box.getByRole('button', { name: 'Sign 150 results' }).click();
  await expect(failed).toHaveAttribute('data-run-unconfirmed', '50', { timeout: 300_000 });
  await expect(failed).toContainText('(the registry answered 502)');
  await lab.unrouteAll({ behavior: 'ignoreErrors' });
  await lab.locator('[data-sign-another]').click();
  await csvTab();
  await lab.locator('[data-csv-input]').setInputFiles(p502);
  await expect(box.locator('[data-csv-dupes]')).toHaveAttribute('data-csv-dupes', '150');
  expect(await count()).toBe(n0 + 360);

  // 4. One result in the form, stored, its answer replaced by a 502 (review of #249): never
  // "Nothing was signed", and Sign again finds it instead of storing a second copy.
  await lab.getByRole('tab', { name: 'One result' }).click();
  const form = lab.locator('[data-result-form]');
  await form.getByLabel(/Proof code the sender gave for this sample/).fill(subject);
  await form.getByLabel(/Sample ID/).fill('ONE-1');
  await form.getByLabel('Your accession number').fill('AONE-1');
  await form.getByLabel('Method or SOP').fill('RT-qPCR');
  await form.getByLabel('Method version').fill('3');
  await form.getByLabel(/Sample type/).fill('leaf');
  await lab.getByLabel('Result', { exact: true }).click();
  await lab.getByRole('option', { name: 'Not detected' }).click();
  await breakSave(1, '502');
  await lab.getByRole('button', { name: 'Sign this result' }).click();
  const unsure = lab.locator('[data-one-unsure]');
  await expect(unsure).toContainText('this result may or may not have been saved', { timeout: 60_000 });
  await expect(lab.getByText(/Nothing was signed/)).toHaveCount(0);
  await lab.unrouteAll({ behavior: 'ignoreErrors' });
  expect(await count()).toBe(n0 + 361);
  await lab.getByRole('button', { name: 'Sign this result' }).click();
  await expect(lab.locator('[data-one-found]')).toBeVisible({ timeout: 60_000 });
  expect(await count()).toBe(n0 + 361);
  // The same form once more: still found, never a second copy (review of #255, F3).
  await lab.getByRole('button', { name: 'Sign this result' }).click();
  await expect(lab.locator('[data-one-found]')).toBeVisible();
  expect(await count()).toBe(n0 + 361);

  // 5. A DNA mark, stored, its answer replaced by a 502 (review of #255, F1): its sequence file is
  // offered with the warning, and again with "saved after all"; the mark is stored once.
  await lab.getByLabel('What kind of result', { exact: true }).click();
  await lab.getByRole('option', { name: 'DNA mark' }).click();
  await form.getByLabel(/Proof code the sender gave for this sample/).fill(subject);
  await form.getByLabel(/Sample ID/).fill('MARK-1');
  await form.getByLabel('Your accession number').fill('AMARK-1');
  await form.getByLabel('Method or SOP').fill('Mark PCR');
  await form.getByLabel('Method version').fill('1');
  await form.getByLabel(/The mark’s sequence/).fill('acgtacgtacgttgcaacgt');
  await lab.getByLabel('Result', { exact: true }).click();
  await lab.getByRole('option', { name: 'Mark found' }).click();
  await breakSave(1, '502');
  await lab.getByRole('button', { name: 'Sign this result' }).click();
  await expect(unsure).toBeVisible({ timeout: 60_000 });
  await expect(lab.locator('[data-mark-keep="unsaved"] [data-mark-download]')).toBeVisible();
  await lab.unrouteAll({ behavior: 'ignoreErrors' });
  expect(await count()).toBe(n0 + 362);
  await lab.getByRole('button', { name: 'Sign this result' }).click();
  await expect(lab.locator('[data-one-found]')).toBeVisible({ timeout: 60_000 });
  // Switching tabs asks first, and the file stays offered with its sample (review of #255, B1).
  const asked: string[] = [];
  let sayNo = false;
  lab.on('dialog', (d) => {
    asked.push(d.message());
    void (sayNo ? d.dismiss() : d.accept());
  });
  await lab.getByRole('tab', { name: 'From a spreadsheet (CSV)' }).click();
  await expect(lab.locator('[data-mark-download]')).toHaveCount(1);
  await lab.getByRole('tab', { name: 'One result' }).click();
  expect(asked).toHaveLength(2);
  expect(asked[0]).toContain('isn’t downloaded yet');
  await expect(lab.locator('[data-mark-sample]')).toHaveText('Sample ID: MARK-1');
  // Its button is named with its sample (review of #255, L2).
  await expect(
    lab.getByRole('button', { name: 'Download the mark’s sequence file Sample ID: MARK-1', exact: true }),
  ).toBeVisible();
  // An in-app link asks, and says the file is lost only on close or reload; back again, it is still
  // offered (L1).
  await lab.getByRole('link', { name: 'Check a result file' }).click();
  await expect(lab).toHaveURL(/\/check-lab-result/);
  expect(asked[2]).toContain('If you close or reload this tab, it is lost for good');
  await lab.goBack();
  await expect(lab.locator('[data-mark-download]')).toHaveCount(1);
  const markFile = lab.waitForEvent('download');
  await lab.locator('[data-mark-download]').click();
  const opening = JSON.parse(readFileSync(await (await markFile).path(), 'utf8')) as { kind: string; sequence: string };
  expect(opening.kind).toBe('veilcore-dna-mark-opening');
  expect(opening.sequence).toMatch(/acgt/i);
  // Downloaded: said on the page, with "Download again" kept (review of #257, S1); a tab switch no
  // longer asks.
  await expect(lab.locator('[data-mark-keep]')).toHaveAttribute('data-mark-keep', 'saved');
  await expect(lab.locator('[data-mark-downloaded]')).toHaveText('Downloaded. Keep this file safe.');
  await expect(lab.locator('[data-mark-download]')).toHaveText('Download again');
  await lab.getByRole('tab', { name: 'From a spreadsheet (CSV)' }).click();
  expect(asked).toHaveLength(3);
  expect(await count()).toBe(n0 + 362);
  // Leaving the lab results page drops the downloaded copy; back again, nothing is offered and
  // nothing asked (review of #257, N1).
  await expect(lab.locator('[data-mark-downloaded]')).toHaveCount(1);
  await lab.getByRole('link', { name: 'Check a result file' }).click();
  await expect(lab).toHaveURL(/\/check-lab-result/);
  await lab.goBack();
  await expect(lab).toHaveURL(/\/lab\/results/);
  await expect(lab.locator('[data-result-form]')).toBeVisible();
  await expect(lab.locator('[data-mark-downloaded]')).toHaveCount(0);
  await expect(lab.locator('[data-mark-keep]')).toHaveCount(0);
  expect(asked).toHaveLength(3);

  // 6. The signed screen with its own mark file and one held for the page (review of #256): leaving
  // asks one question, true for both, and a "no" stays.
  await lab.getByRole('tab', { name: 'One result' }).click();
  // The tab opens a fresh form.
  await lab.getByLabel('What kind of result', { exact: true }).click();
  await lab.getByRole('option', { name: 'DNA mark' }).click();
  await form.getByLabel(/Proof code the sender gave for this sample/).fill(subject);
  await form.getByLabel(/Sample ID/).fill('MARK-2');
  await form.getByLabel('Your accession number').fill('AMARK-2');
  await form.getByLabel('Method or SOP').fill('Mark PCR');
  await form.getByLabel('Method version').fill('1');
  await form.getByLabel(/The mark’s sequence/).fill('ttttggggccccaaaattttgggg');
  await lab.getByLabel('Result', { exact: true }).click();
  await lab.getByRole('option', { name: 'Mark found' }).click();
  await breakSave(1, '502');
  await lab.getByRole('button', { name: 'Sign this result' }).click();
  await expect(unsure).toBeVisible({ timeout: 60_000 });
  await lab.unrouteAll({ behavior: 'ignoreErrors' });
  await form.getByLabel(/Sample ID/).fill('MARK-3');
  await form.getByLabel('Your accession number').fill('AMARK-3');
  await form.getByLabel(/The mark’s sequence/).fill('ggggccccaaaattttggggcccc');
  await lab.getByRole('button', { name: 'Sign this result' }).click();
  // Up to 3 min: under the registry's shared write limit, naming the lab waits 61 s between tries.
  await expect(lab.getByRole('heading', { name: 'Signed and kept' })).toBeVisible({ timeout: 180_000 });
  // Both files are held for the page: the stored MARK-2 and the signed MARK-3.
  await expect(lab.locator('[data-mark-download]')).toHaveCount(2);
  await expect(lab.locator('[data-mark-sample]')).toHaveText(['Sample ID: MARK-2', 'Sample ID: MARK-3']);
  expect(await count()).toBe(n0 + 364);
  sayNo = true;
  const before = asked.length;
  await lab.getByRole('link', { name: 'Check a result file' }).click();
  await expect(lab.getByRole('heading', { name: 'Signed and kept' })).toBeVisible();
  expect(asked.length - before).toBe(1);
  expect(asked.at(-1)).toContain('2 marks’ sequence files aren’t downloaded');
  expect(asked.at(-1)).toContain('If you close or reload this tab, they are lost for good');
  await expect(lab).toHaveURL(/\/lab\/results/);

  // 7. Leaving the signed screen any way inside VeilCore keeps its file (review of #256, round 2):
  // the header's view menu, in-app Back, and a link (which asks). Nothing reloads the page.
  await lab.evaluate(() => ((window as unknown as { __vc: number }).__vc = 1));
  const sameDocument = () => lab.evaluate(() => (window as unknown as { __vc?: number }).__vc === 1);
  const before7 = asked.length;
  await lab.locator('[data-view-switch]').first().click();
  await lab.locator('[data-view-choice="breeder"]').click();
  await expect(lab).toHaveURL(/\/records/);
  await lab.locator('[data-view-switch]').first().click();
  await lab.locator('[data-view-choice="lab"]').click();
  await lab.locator('[data-lab-results-link]').first().click();
  await expect(lab).toHaveURL(/\/lab\/results/);
  await expect(lab.locator('[data-mark-download]')).toHaveCount(2);
  expect(await sameDocument()).toBe(true);
  // A new signed screen with its own file, then in-app Back and Forward.
  await lab.getByLabel('What kind of result', { exact: true }).click();
  await lab.getByRole('option', { name: 'DNA mark' }).click();
  await form.getByLabel(/Proof code the sender gave for this sample/).fill(subject);
  await form.getByLabel(/Sample ID/).fill('MARK-4');
  await form.getByLabel('Your accession number').fill('AMARK-4');
  await form.getByLabel('Method or SOP').fill('Mark PCR');
  await form.getByLabel('Method version').fill('1');
  await form.getByLabel(/The mark’s sequence/).fill('aaaaccccggggttttaaaacccc');
  await lab.getByLabel('Result', { exact: true }).click();
  await lab.getByRole('option', { name: 'Mark found' }).click();
  await lab.getByRole('button', { name: 'Sign this result' }).click();
  // Up to 3 min: under the registry's shared write limit, naming the lab waits 61 s between tries.
  await expect(lab.getByRole('heading', { name: 'Signed and kept' })).toBeVisible({ timeout: 180_000 });
  await expect(lab.locator('[data-mark-download]')).toHaveCount(3);
  expect(await count()).toBe(n0 + 365);
  await lab.goBack();
  await expect(lab).toHaveURL(/\/records/);
  await lab.goForward();
  await expect(lab).toHaveURL(/\/lab\/results/);
  await expect(lab.locator('[data-mark-download]')).toHaveCount(3);
  expect(await sameDocument()).toBe(true);
  // The view menu and Back asked nothing, and kept every file. A link asks once; "yes" goes, and the
  // files are still offered on return.
  expect(asked.length).toBe(before7);
  sayNo = false;
  await lab.getByRole('link', { name: 'Check a result file' }).click();
  await expect(lab).toHaveURL(/\/check-lab-result/);
  expect(asked.length - before7).toBe(1);
  expect(asked.at(-1)).toContain('3 marks’ sequence files aren’t downloaded');
  await lab.goBack();
  await expect(lab.locator('[data-mark-download]')).toHaveCount(3);
  expect(await sameDocument()).toBe(true);

  // 8. Off the lab results page (review of #257, B1): every app page says files are waiting and
  // links back to them, and a reload there asks first; saying no keeps the page and the files.
  await lab.locator('[data-view-switch]').first().click();
  await lab.locator('[data-view-choice="breeder"]').click();
  await expect(lab).toHaveURL(/\/records/);
  const waitingLine = lab.locator('[data-mark-files-waiting]');
  await expect(waitingLine).toHaveText('3 mark sequence files waiting to download');
  // Said politely, not as an alert: it shows on every page while a file waits (review of #257, N4).
  await expect(waitingLine).toHaveAttribute('role', 'status');
  await expect(lab.getByRole('alert').filter({ hasText: 'waiting to download' })).toHaveCount(0);
  sayNo = true;
  const before8 = asked.length;
  await lab.reload({ timeout: 5_000 }).catch(() => undefined);
  await expect.poll(() => asked.length - before8).toBe(1);
  expect(await sameDocument()).toBe(true);
  await expect(waitingLine).toBeVisible();
  await waitingLine.getByRole('link').click();
  await expect(lab).toHaveURL(/\/lab\/results/);
  await expect(lab.locator('[data-mark-download]')).toHaveCount(3);
  await expect(waitingLine).toHaveCount(0);

  // 9. A spreadsheet sign drops a downloaded copy too, and keeps the files still waiting (review of
  // #257, N1). The registry turns this save down (a 400), so nothing is stored.
  const markDownload = lab.waitForEvent('download');
  await lab.locator('[data-mark-download]').first().click();
  await markDownload;
  await expect(lab.locator('[data-mark-downloaded]')).toHaveCount(1);
  sayNo = false;
  await csvTab();
  await expect(lab.locator('[data-mark-download]')).toHaveCount(3);
  await lab.route(/\/api\/records(\?.*)?$/, (route) =>
    route.request().method() === 'PUT'
      ? route.fulfill({ status: 400, contentType: 'application/json', body: '{"error":"turned down for the test"}' })
      : route.continue(),
  );
  await lab.locator('[data-csv-input]').setInputFiles(sheet(1, 'DL'));
  await box.getByRole('button', { name: 'Sign 1 result' }).click();
  await expect(lab.getByText(/turned down for the test/)).toBeVisible({ timeout: 60_000 });
  await lab.unrouteAll({ behavior: 'ignoreErrors' });
  await expect(lab.locator('[data-mark-downloaded]')).toHaveCount(0);
  await expect(lab.locator('[data-mark-download]')).toHaveCount(2);
  expect(await count()).toBe(n0 + 365);
});
