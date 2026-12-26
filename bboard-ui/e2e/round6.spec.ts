// Round 6 in a real browser (CONTRACT.md #33, #34, #36; the fifth review, sealed/report-round5.md),
// ported from the review's own proof (attack5.spec.ts):
//   - finding 3: with only the record id, a stranger got the exact SHA-256 of a lab-returned
//     report from GET /attestations/subject/:fp. Now the lab signs the report bound to the
//     record with a salt only the sender and the lab hold: the public answer has no hash a
//     file can be compared with, and the buyer with the holder's link and the file still sees
//     that the lab signed that file. Since 8 Nov 2026 the lab's signatures are private: a
//     stranger sees none until the holder shows one, and the check page says the holder
//     hasn't shown any (never that no lab signed); once shown, it appears, on the check link
//     and by the record's proof code;
//   - finding 2: a genuine link forwarded with another name after the # showed that name as the
//     holder's. Now the check page says "This name does not match the record";
//   - finding 5: the holder's browser sent its holder key on a prove page and the check page.
//     Now no request carries it there (stand-in registry, so it runs the CI way too).
// All records and files are practice data.
// SPDX-License-Identifier: Apache-2.0
import { createHash } from 'node:crypto';
import { expect, test, type Request } from '@playwright/test';
import {
  API,
  REAL_REGISTRY,
  isolate,
  json,
  backupAfterLogging,
  receiveWithBackupFirst,
  expectNoErrors,
  watch,
  startPlant,
} from './helpers';

const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const b64u = (s: string) => Buffer.from(s, 'utf8').toString('base64url');

test.describe('round 6 against a real registry: the lab report hash and the name in a link', () => {
  test.skip(!REAL_REGISTRY, 'needs a real registry');

  test('finding 3: no public report hash, and no lab signature until the holder shows it; finding 2: a forged name is flagged; the file still checks', async ({
    browser,
  }) => {
    const tag = Date.now().toString(36);
    const NAME = `ZQXR6 ${tag}`;
    const report = Buffer.from(`%PDF-1.7\nround 6 genotype report ${tag} A12 B7 C3`);
    const seen: string[] = [];
    const watchAll = (p: import('@playwright/test').Page, who: string) =>
      p.on('request', (r) =>
        seen.push(`${who} ${r.method()} ${r.url()} ${JSON.stringify(r.headers())} ${r.postData() ?? ''}`),
      );

    // Breeder logs a plant and sends it to a lab.
    const bctx = await browser.newContext({ acceptDownloads: true });
    const breeder = await bctx.newPage();
    watchAll(breeder, 'breeder');
    await isolate(breeder);
    await breeder.goto('/records');
    await breeder.locator('main').getByRole('link', { name: 'Make a record', exact: true }).click();
    await startPlant(breeder);
    await breeder.getByLabel(/Plant or line name/).fill(NAME);
    await breeder.getByLabel(/Bred by/).fill('round6');
    await breeder.getByRole('button', { name: /Next: check it/ }).click();
    await breeder.getByRole('button', { name: /Seal it/ }).click();
    await breeder.getByRole('button', { name: /Go on without waiting/ }).click({ timeout: 90_000 });
    const recordId = await breeder.evaluate(
      () => Object.keys(JSON.parse(localStorage.getItem('veilcore.record-keys.v1') ?? '{}') as object)[0],
    );
    await backupAfterLogging(breeder, recordId);
    await breeder.goto(`/record/${recordId}`);
    await breeder.getByText('Send it to a lab or breeder').click();
    await breeder.getByLabel('A lab', { exact: true }).check();
    await breeder.getByLabel('Their name or business').fill('lab@round6');
    await breeder.getByRole('button', { name: /^Make a code$/ }).click();
    const codeEl = breeder.getByText(/^TR-[0-9A-F]{8}\./);
    await expect(codeEl).toBeVisible();
    const code = (await codeEl.innerText()).trim();
    await breeder.getByRole('button', { name: /^Done$/ }).click();

    // Lab: key, receive, sign, send the report back.
    const lctx = await browser.newContext();
    const lab = await lctx.newPage();
    watchAll(lab, 'lab');
    await isolate(lab);
    await lab.goto('/records');
    // "For labs" on Home opens the page for a lab owner; its one button sets the lab up.
    await lab.getByRole('link', { name: 'For labs' }).click();
    await lab.locator('[data-lab-set-up]').first().click();
    await lab.getByLabel(/^Name/).fill('Round6 Lab');
    await lab.getByRole('button', { name: /Create my key/ }).click();
    await lab.getByRole('button', { name: /^(Continue|Done)$/ }).click();
    await receiveWithBackupFirst(lab, code);
    await lab.getByLabel(/I physically received this material/).check();
    await lab.getByRole('button', { name: /Sign with my key/ }).click();
    await expect(lab).toHaveURL(/\/record\//);
    await lab.getByRole('button', { name: /^Send results back to the breeder/ }).click();
    const chooser = lab.waitForEvent('filechooser');
    await lab.getByRole('button', { name: /Choose the report/ }).click();
    await (await chooser).setFiles({ name: 'report.pdf', mimeType: 'application/pdf', buffer: report });
    const kind = lab.getByLabel('DNA report', { exact: true });
    if (await kind.count()) await kind.check();
    await lab.getByRole('button', { name: /Sign, lock and send/ }).click();
    await expect(lab.getByRole('heading', { name: /^Sent$/ })).toBeVisible();

    // Breeder saves it to the plant (the lab's signature matched with the delivery's salt).
    await breeder.goto(`/record/${recordId}`);
    await breeder
      .getByRole('alert')
      .filter({ hasText: /lab report came back/ })
      .getByRole('button', { name: 'Open' })
      .click();
    await breeder.getByRole('button', { name: /Save it to this plant/ }).click();
    await breeder.getByRole('button', { name: /Save it to this plant/ }).click();
    await expect(breeder.getByText('PAIRING CODE', { exact: true })).toBeVisible();
    await expect(breeder.locator('[data-lab-match]')).toContainText('Round6 Lab');
    await breeder.getByRole('button', { name: /Back to the plant/ }).click();

    // Which registry: since 8 Nov 2026 a lab's signatures are private until the holder shows
    // them (private-lab-signatures-v1), and a shown one is read by proof code too
    // (shared-by-proof-code-v1). Before, every lab signature was public.
    const features = (((await (await fetch(`${API}/health`)).json()) as { features?: string[] }).features ??
      []) as string[];
    const labPrivate = features.includes('private-lab-signatures-v1');
    const byCode = features.includes('shared-by-proof-code-v1');
    test
      .info()
      .annotations.push({ type: 'registry', description: labPrivate ? 'lab signatures private' : 'before 8 Nov' });
    const LAB_TYPES = ['laboratory-report', 'chain-of-custody'];
    type Subject = { attestations: { type: string; attestationId: string; documentHash?: string }[]; total: number };
    const subject = async (fp: string) => (await (await fetch(`${API}/attestations/subject/${fp}`)).json()) as Subject;

    // 1. A share link with "whether a DNA report is saved" and no lab signature shown.
    await breeder.getByRole('button', { name: /Show someone/ }).click();
    await breeder.getByLabel(/Whether a DNA report is saved/).check();
    await breeder.getByRole('button', { name: /Get the link/ }).click();
    await breeder.getByRole('switch', { name: 'Put the name in the link' }).check();
    const linkNone = await breeder.locator('input[readonly]').first().inputValue();

    // Finding 3: a stranger with ONLY the record id. No hash a file can be compared with, and
    // (lab signatures private) no lab signature at all while the holder shows none.
    const v = (await (await fetch(`${API}/verify/${recordId}`)).json()) as Record<string, unknown>;
    const fp = String(v.recordFingerprint);
    expect(v.nameCode).toMatch(/^[0-9a-f]{64}$/);
    const before = await subject(fp);
    if (labPrivate) {
      expect(before.attestations.filter((x) => LAB_TYPES.includes(x.type))).toEqual([]);
      expect(v.sharedAttestations).toBeUndefined();
    } else {
      const reports = before.attestations.filter((x) => x.type === 'laboratory-report');
      expect(reports).toHaveLength(1);
      expect(reports[0].attestationId).toMatch(/_ld1$/);
    }
    expect(JSON.stringify(before)).not.toContain(sha(report));

    // The buyer's check page says what the holder showed, and never that no lab signed.
    const nu = new URL(linkNone);
    const bctx2 = await browser.newContext();
    const buyer = await bctx2.newPage();
    watchAll(buyer, 'buyer');
    await isolate(buyer);
    await buyer.goto(`${nu.pathname}${nu.search}${nu.hash}`);
    await expect(buyer.locator('[data-holder-name]')).toContainText(`Name matches the record: ${NAME}`);
    if (labPrivate) {
      await expect(buyer.locator('[data-none-shown]')).toHaveText(
        'The holder hasn’t shown any lab signatures here. A lab’s receipts and reports are private unless the holder chooses to show them.',
      );
      await expect(buyer.getByText(/signature checked in this browser/)).toHaveCount(0);
      await buyer
        .locator('[data-dna-file]')
        .setInputFiles({ name: 'report.pdf', mimeType: 'application/pdf', buffer: report });
      await expect(buyer.locator('[data-dna-file-result]')).toHaveAttribute('data-dna-file-result', 'matches');
      await expect(
        buyer.getByText('No lab signature shown here matches it, so as shown it is the holder’s own statement.'),
      ).toBeVisible();
      expect(await buyer.locator('main').innerText()).not.toContain('Round6 Lab');
    } else {
      await expect(buyer.getByText(/Lab.s receipt for a sample, signature checked in this browser/)).toBeVisible();
    }
    expect(await buyer.locator('main').innerText()).not.toMatch(/has been signed about this record|No lab has signed/);

    // 2. The holder shows the lab report (the one their saved DNA report matches).
    await breeder.goto(`/record/${recordId}`);
    await breeder.getByRole('button', { name: /Show someone/ }).click();
    await expect(breeder.getByLabel(/Whether a DNA report is saved/)).toBeChecked();
    const suggest = breeder.locator('[data-lab-share-section] [data-lab-share-suggest]');
    const reportId = (await suggest.getAttribute('data-lab-share-suggest')) ?? '';
    expect(reportId).toMatch(/^att_[0-9a-f]{16}_ld1/);
    await suggest.getByRole('button', { name: 'Show it' }).click();
    await breeder.getByRole('button', { name: /Get the link/ }).click();
    await breeder.getByRole('switch', { name: 'Put the name in the link' }).check();
    const shareLink = await breeder.locator('input[readonly]').first().inputValue();
    const h = new URLSearchParams(new URL(shareLink).hash.slice(1));
    expect(h.get('ns')).toMatch(/^[0-9a-f]{64}$/);
    expect(h.get('ls')).toMatch(/^[0-9a-f]{64}$/);

    // It appears: on /verify, and by the record's proof code too (still no hash a file can be
    // compared with). Against a registry from before, it was there all along.
    if (labPrivate) {
      const shared = (await (await fetch(`${API}/verify/${recordId}`)).json()) as {
        sharedAttestations?: { attestationId: string }[];
      };
      expect(shared.sharedAttestations?.map((a) => a.attestationId)).toEqual([reportId]);
    }
    const after = await subject(fp);
    const reports = after.attestations.filter((x) => x.type === 'laboratory-report');
    expect(reports.map((x) => x.attestationId)).toEqual(labPrivate && !byCode ? [] : [reportId]);
    if (labPrivate) expect(after.attestations.filter((x) => x.type === 'chain-of-custody')).toEqual([]);
    expect(reports.map((x) => x.documentHash)).not.toContain(sha(report));
    expect(JSON.stringify(after)).not.toContain(sha(report));

    // Finding 2: the genuine link, forwarded with a different name.
    const FORGED = 'Gelato 41 (lab certified clone)';
    const forgedH = new URLSearchParams(h);
    forgedH.set('n', b64u(FORGED));
    const u = new URL(shareLink);
    // A fresh load: the page read the first link's answer, from before the holder showed it.
    await buyer.goto('about:blank');
    await buyer.goto(`${u.pathname}${u.search}#${forgedH.toString()}`);
    await expect(buyer.getByText(/Lab report, signature checked in this browser/)).toBeVisible();
    await expect(buyer.locator('[data-name-check="differs"]')).toContainText(
      `This name does not match the record: ${FORGED}`,
    );
    await expect(buyer.locator('[data-holder-name]')).toHaveCount(0);
    // The holder's own link: the name matches, and with the file the lab's signature is tied to it.
    await buyer.goto(`${u.pathname}${u.search}${u.hash}`);
    await expect(buyer.locator('[data-holder-name]')).toHaveAttribute('data-name-check', 'matches');
    await expect(buyer.locator('[data-holder-name]')).toContainText(`Name matches the record: ${NAME}`);
    await expect(buyer.getByText(/Lab report, signature checked in this browser/)).toBeVisible();
    await buyer
      .locator('[data-dna-file]')
      .setInputFiles({ name: 'report.pdf', mimeType: 'application/pdf', buffer: report });
    await expect(buyer.locator('[data-dna-file-result]')).toHaveAttribute('data-dna-file-result', 'matches');
    await expect(buyer.getByText(/matches the lab report signed by/)).toBeVisible();

    // Nothing anyone typed, nor any salt, reached a server; the file's SHA-256 neither.
    const secrets = [NAME, b64u(NAME), h.get('ns') ?? '', h.get('ls') ?? '', h.get('ds') ?? '', b64u(FORGED)].filter(
      Boolean,
    );
    expect(seen.filter((x) => secrets.some((s) => x.includes(s)))).toEqual([]);
    expect(seen.filter((x) => x.includes(sha(report)))).toEqual([]);
    await bctx.close();
    await lctx.close();
    await bctx2.close();
  });
});

test.describe('round 6: no holder key on the prove and check pages (finding 5)', () => {
  test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

  test('a browser that holds records sends its holder key on the records page, and never on /prove or /verify', async ({
    page,
  }) => {
    const errors = watch(page);
    const KEY = 'ab'.repeat(32);
    const keyed: { path: string; url: string }[] = [];
    page.on('request', (r: Request) => {
      if (r.headers()['x-holder-key']) keyed.push({ path: new URL(page.url()).pathname, url: r.url() });
    });
    await page.addInitScript((k) => localStorage.setItem('veilcore.holder.v1', k), KEY);
    await isolate(page, {
      'GET /api/records': (route) => json(route, 200, []),
      'GET /api/licenses': (route) => json(route, 200, []),
      'GET /api/disclosures': (route) => json(route, 200, []),
      'GET /prove-requests/:id': (route) => json(route, 404, { error: 'no such request, or it has expired' }),
      'GET /verify/:record': (route) => json(route, 404, { found: false }),
    });
    // The app's own page: the sync asks with the holder key (a control).
    await page.goto('/records');
    await expect.poll(() => keyed.length).toBeGreaterThan(0);
    const before = keyed.length;

    // A prove request, opened fresh: nothing with the holder key, even when the tab gets focus.
    await page.goto(`/prove/PR-${'A'.repeat(32)}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.evaluate(() => dispatchEvent(new Event('focus')));
    await page.waitForTimeout(1_500);
    // The check page, reached from inside the app (the sync is already running).
    await page.goto('/records');
    await expect.poll(() => keyed.length).toBeGreaterThan(before);
    await page.evaluate(
      (path) => {
        history.pushState({}, '', path);
        dispatchEvent(new PopStateEvent('popstate'));
      },
      `/verify/VEIL-${'C'.repeat(32)}`,
    );
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.evaluate(() => dispatchEvent(new Event('focus')));
    // Whatever code runs there, a request with the holder key is refused before it leaves.
    const refused = await page.evaluate(async () => {
      try {
        await fetch('/api/records', { headers: { 'x-holder-key': 'cd'.repeat(32) } });
        return 'sent';
      } catch (e) {
        return e instanceof Error ? e.message : String(e);
      }
    });
    expect(refused).toBe('Not sent: this page never sends your holder key.');
    await page.waitForTimeout(1_500);
    expect(keyed.filter((k) => /^\/(prove|verify)\//.test(k.path))).toEqual([]);
    expectNoErrors(errors);
  });
});
