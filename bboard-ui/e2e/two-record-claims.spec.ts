// "Compare two of your records" (components/document/TwoRecordClaims.tsx), in the browser against
// the stand-in registry: two certificates with their numbers sealed, folded under "More ways to
// prove" on a record's page, "Show these two records are different" and "Show a
// correction only changed what it says" with what each proves and what goes public, what it
// doesn't show one tap away under "Details and limits", a
// correction refused while a changed number isn't ticked, and the check page for each link.
// Midnight is stood in for (veilcore/chain/e2e-chain.ts `proveTwo` and `twoClaim`, e2e build
// only); in a real build the button is on only where config/copy.ts TWO_RECORD_CLAIMS_SPONSORED is
// (veilcore.org and test.veilcore.org). All records are test data.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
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
} from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

// E2E_SHOTS=<dir> saves the folded panel, each claim and each check page at 390 px.
const SHOTS = process.env.E2E_SHOTS;
const shot = async (page: Page, name: string, el?: string) => {
  if (!SHOTS) return;
  if (el) await page.locator(el).screenshot({ path: `${SHOTS}/${name}.png` });
  else await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
};

type Rec = Record<string, unknown> & { id: string; recordFingerprint: string };
const HOLDER = randomBytes(32).toString('hex');
const VAULT = newVaultKey();

const standIn = async (page: Page) => {
  const held: { records: Rec[] } = { records: [] };
  await page.addInitScript((holder) => {
    localStorage.setItem('veilcore.holder.v1', holder);
    localStorage.setItem('veilcore.role.v1', 'breeder');
    let n = 0;
    (window as unknown as { __veilcoreE2EChain: unknown }).__veilcoreE2EChain = {
      proveTwo: () => {
        n += 1;
        return { contract: 'c1'.repeat(32), txId: String(n).padStart(2, '0').repeat(32), blockHeight: 3700000 + n };
      },
      twoClaim: () => ({ ok: true, blockHeight: 3700001, blockTime: Date.UTC(2026, 10, 26, 12) }),
    };
  }, HOLDER);
  await holdVaultKey(page, VAULT);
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
    'GET /records/:record/evidence': async (route, url) => {
      const id = decodeURIComponent(url.pathname.split('/')[2] ?? '');
      const r = held.records.find((x) => x.id === id);
      if (!r) return json(route, 404, { error: 'no such record for this holder key' });
      const batch = await buildBatch([r.recordFingerprint], 'B-20261126-9A12');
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

/** Seal a certificate of analysis with its total THC and total CBD; returns its record id. */
const sealCoa = async (page: Page, file: string, thc: string, cbd: string): Promise<string> => {
  await page.goto('/documents/new');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: file,
      mimeType: 'application/pdf',
      buffer: Buffer.from(`${file} (test data) ${Date.now()}\n`),
    });
  await page.getByLabel('Type').click();
  await page.getByRole('option', { name: 'Certificate of analysis (COA)' }).click();
  await page.getByLabel('What they measure').click();
  await page.getByRole('option', { name: 'Cannabinoid potency' }).click();
  await page.getByLabel('Total THC').fill(thc);
  await page.getByLabel('Total CBD').fill(cbd);
  await page.getByLabel('Held by').fill('E2E grower (test data)');
  await page.getByRole('button', { name: 'Seal it' }).click();
  await expect(page.locator('[data-document-page]')).toBeVisible();
  return decodeURIComponent(new URL(page.url()).pathname.split('/')[2] ?? '');
};

test('two certificates: shown different, a correction shown to change only what it says, each link checked', async ({
  page,
  context,
}) => {
  test.setTimeout(180_000);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const errors = watch(page);
  await standIn(page);
  await sealCoa(page, 'coa-1.pdf', '0.21', '11.4');
  await sealCoa(page, 'coa-2.pdf', '0.30', '11.4');

  // The way in: folded under "More ways to prove", not on the record's default view.
  const way = page.locator('[data-two-way-in]');
  await expect(way).toBeVisible();
  await expect(way.locator('[data-two-link="distinct"]')).toHaveCount(0);
  await shot(page, 'two-way-in-folded', '[data-two-way-in]');
  await way.getByText('More ways to prove').click();
  await shot(page, 'two-way-in-open', '[data-two-way-in]');
  await way.locator('[data-two-link="distinct"]').click();

  // "Different": above the button only its status (it has run on mainnet), what it proves, what
  // goes public, and the time line; what it doesn't show and the full receipt are one tap away
  // under "Details and limits".
  await expect(page.locator('[data-two-status]')).toHaveCount(1);
  await expect(page.locator('[data-two-status="ran"]')).toBeVisible();
  await expect(page.locator('[data-two-status="ran"]')).toHaveText('This has run on Midnight’s main network.');
  await expect(page.locator('[data-two-public="distinct"]')).toHaveText(
    'Goes public on Midnight, for good: a code for each record, that this proof links the two, which form they use, and the date. Never the numbers.',
  );
  await expect(page.locator('[data-two-limits="distinct"]')).toBeHidden();
  // The shared way in (components/DetailsFold.tsx). This panel is already under "More ways to
  // prove", so it opens as a sheet over the page, never a fold inside a fold; the number panel on
  // this page has its own, which opens in place.
  const details = page.locator('[data-details-toggle="two"]');
  await expect(details).toHaveText('Details and limits');
  await expect(details).toHaveAttribute('aria-haspopup', 'dialog');
  await details.click();
  const sheet = page.getByRole('dialog', { name: 'Details and limits' });
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[data-two-limits="distinct"]')).toBeVisible();
  await expect(sheet.locator('[data-receipt="proveDistinct"]')).toBeVisible();
  // Nothing further to open inside it, and one way out.
  await expect(sheet.locator('[aria-expanded], details')).toHaveCount(0);
  await shot(page, 'two-distinct-details');
  // Its one way out says what it closes, and starts with the word on it.
  await expect(sheet.locator('[data-details-close="two"]')).toHaveAccessibleName('Close details and limits');
  await expect(sheet.locator('[data-details-close="two"]')).toHaveText('Close');
  await sheet.getByRole('button', { name: 'Close details and limits', exact: true }).click();
  await expect(sheet).toBeHidden();
  // Its own time line: a k=17 proof takes a few minutes, on a computer.
  await expect(page.locator('[data-two-computer]')).toHaveText(
    'Proving takes a few minutes and needs a lot of memory, so use a computer and keep this tab open until it finishes. Phones haven’t been tested yet.',
  );
  await expect(page.locator('[data-two-preview]')).toHaveText(
    'This proves: these two records differ in at least 1 of the numbers their form compares.',
  );
  await expect(page.locator('[data-two-limits="distinct"]')).toContainText(
    'It is a count, not a decision. Whether two varieties or lots are distinct is for whoever examines them',
  );
  await shot(page, 'two-distinct', '[data-two-way-in]');
  await page.locator('[data-two-go]').click();
  await expect(page.locator('[data-two-made]')).toHaveText(
    'Proved on Midnight: coa-2 and coa-1 differ in at least 1 of the numbers their form compares.',
  );
  await page.locator('[data-two-copy="distinct"]').click();
  const distinctLink = await page.evaluate(() => navigator.clipboard.readText());
  expect(distinctLink).toContain('/check-claim#p=');
  // The link carries no record id.
  expect(Buffer.from(distinctLink.split('#p=')[1], 'base64url').toString()).not.toContain('VEIL-');

  // "Correction": the changed number is ticked; unticking it is refused before anything is sent.
  await page.getByLabel('What to prove').click();
  await page.getByRole('option', { name: 'Show a correction only changed what it says' }).click();
  // Its own status: it has run on mainnet too (16 Dec 2026, block 3897619).
  await expect(page.locator('[data-two-status="ran"]')).toHaveText('This has run on Midnight’s main network.');
  await expect(page.locator('[data-two-status]')).toHaveCount(1);
  await expect(page.locator('[data-two-mask="0"]')).toBeVisible();
  await expect(page.locator('[data-two-preview]')).toHaveText(
    'This proves: apart from Total THC, every number in this record is the same as in the earlier one.',
  );
  await page.locator('[data-two-slot="0"]').uncheck();
  await expect(page.locator('[data-two-refusal="undeclared"]')).toHaveText(
    'Total THC changed but isn’t ticked. Tick it, or this can’t be proved. Nothing was sent.',
  );
  await expect(page.locator('[data-two-go]')).toBeDisabled();
  await shot(page, 'two-unchanged-refused', '[data-two-way-in]');
  await page.locator('[data-two-slot="0"]').check();
  await expect(page.locator('[data-two-public="unchanged"]')).toContainText('the list you ticked');
  // The details follow the claim: closed, still in the panel, and on the sheet when it is opened.
  await expect(page.locator('[data-two-limits="unchanged"]')).toBeHidden();
  await details.click();
  await expect(sheet.locator('[data-two-limits="unchanged"]')).toBeVisible();
  await sheet.getByRole('button', { name: 'Close details and limits', exact: true }).click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('[data-two-limits="unchanged"]')).toContainText(
    'It doesn’t show which record is the correction, or that one replaced the other.',
  );
  await page.locator('[data-two-go]').click();
  // The earlier record first, the correction second, as the claim names them.
  await expect(page.locator('[data-two-made]')).toHaveText(
    'Proved on Midnight: coa-2 has the same numbers as coa-1, apart from Total THC.',
  );
  await page.locator('[data-two-copy="unchanged"]').click();
  const unchangedLink = await page.evaluate(() => navigator.clipboard.readText());

  // Each link on its check page: first what was proved, with its values, and, once Midnight has
  // confirmed it, why it matters; the limits a reader would read into it, beside it; whether it
  // checked, on the same UTC day as the line at the top, written as the record cards write theirs;
  // then both records; and every other limit, in full, under its own visible fold.
  await page.goto(new URL(distinctLink).pathname + new URL(distinctLink).hash);
  await expect(page.locator('[data-two-check="distinct"]')).toBeVisible();
  // Proved, but neither record is dated on Midnight here: a warning on top, never green.
  await expect(page.locator('[data-verdict]')).toHaveAttribute('data-verdict', 'warn');
  await expect(page.locator('[data-verdict]')).toContainText('no date on Midnight was confirmed for a record it names');
  await expect(page.locator('[data-claim-verdict="ok"]')).toHaveText('Block 3700001 on Midnight, 2026-11-26 UTC.');
  await expect(page.locator('[data-claim-statement]')).toHaveText(
    'These two records, both under the form “Cannabinoid potency”, differ in at least 1 of the numbers the form compares.',
  );
  await expect(page.locator('[data-two-lead-more]')).toHaveText('Neither record’s numbers are shown.');
  await expect(page.locator('[data-dated-not-origin]')).toHaveText(
    'The dates show the holder had these records by then. They don’t show who bred or made them, where they came from, or that what they say is true.',
  );
  await expect(page.locator('[data-two-why="distinct"]')).toHaveText(
    'Shows that one record isn’t simply the other copied under a new date.',
  );
  // "Proved" is said once, at the top.
  await expect(page.locator('main').getByText(/Proved/)).toHaveCount(0);
  await expect(page.locator('[data-two-lead-limits="distinct"]')).toHaveText(
    'This doesn’t show that a laboratory measured or signed the numbers.',
  );
  await expect(page.locator('[data-two-record]')).toHaveCount(2);
  // The lead comes before the records, and the records before the fold.
  const top = async (sel: string) => (await page.locator(sel).first().boundingBox())?.y ?? -1;
  expect(await top('[data-claim-statement]')).toBeLessThan(await top('[data-two-record]'));
  expect(await top('[data-two-record]')).toBeLessThan(await top('[data-details-toggle="two-limits"]'));
  const limits = page.locator('[data-details-toggle="two-limits"]');
  await expect(limits).toBeVisible();
  await expect(limits).toHaveText('What this doesn’t show');
  await expect(limits).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('[data-two-limits="distinct"]')).toBeHidden();
  await shot(page, 'two-check-distinct');
  await limits.click();
  await expect(page.locator('[data-two-limits="distinct"]')).toBeVisible();
  for (const line of [
    'It is a count, not a decision.',
    'It doesn’t show which numbers differ, by how much, or how many.',
    'The holder chose the other record.',
    'The holder holds both records.',
    'It is about both records as they were sealed, not whether either is still current.',
  ])
    await expect(page.locator('[data-two-limits="distinct"]')).toContainText(line);
  // Said by the lead, so not again in the fold.
  await expect(page.locator('[data-two-limits="distinct"]')).not.toContainText('laboratory');
  await shot(page, 'two-check-distinct-limits');
  await page.goto(new URL(unchangedLink).pathname + new URL(unchangedLink).hash);
  // Neither record's date checked here: no dates in the lead, and the holder's order and words.
  await expect(page.locator('[data-claim-statement]')).toHaveText(
    'Every number in one record is the same as in the other, apart from Total THC, which may differ.',
  );
  await expect(page.locator('[data-two-why="unchanged"]')).toHaveText(
    'Shows no number outside the list differs between the two records. It doesn’t cover the records’ other details or files.',
  );
  for (const line of [
    'It doesn’t show which record is the correction, or that one replaced the other.',
    'A number on the list may or may not have changed.',
    'This doesn’t show that a laboratory measured or signed the numbers.',
  ])
    await expect(page.locator('[data-two-lead-limits="unchanged"]')).toContainText(line);
  await expect(page.getByText('The correction (as the holder says)')).toBeVisible();
  await expect(page.locator('[data-details-toggle="two-limits"]')).toHaveText('What this doesn’t show');
  await expect(page.locator('[data-two-limits="unchanged"]')).toBeHidden();
  await shot(page, 'two-check-unchanged');
  expectNoErrors(errors);
});

test('in each language each claim says its own status: "different" and "correction" have both run on mainnet', async ({
  page,
}) => {
  const errors = watch(page);
  await standIn(page);
  const id = await sealCoa(page, 'coa-3.pdf', '0.21', '11.4');
  const STATUS: Record<string, { ran: string; notYet: string }> = {
    en: { ran: 'This has run on Midnight’s main network.', notYet: 'Built, not yet run on Midnight’s main network.' },
    de: {
      ran: 'Das ist im Hauptnetz von Midnight gelaufen.',
      notYet: 'Gebaut, im Hauptnetz von Midnight noch nicht ausgeführt.',
    },
    es: {
      ran: 'Esto ya se usó en la red principal de Midnight.',
      notYet: 'Construido, aún no usado en la red principal de Midnight.',
    },
    fr: {
      ran: 'Cela a été utilisé sur le réseau principal de Midnight.',
      notYet: 'Construit, pas encore utilisé sur le réseau principal de Midnight.',
    },
    ja: {
      ran: 'これはMidnightのメインネットワークで実行済みです。',
      notYet: '作成済みですが、Midnightのメインネットワークではまだ実行していません。',
    },
  };
  for (const [lang, words] of Object.entries(STATUS)) {
    await page.goto(`/record/${id}?lang=${lang}`);
    await page.locator('[data-two-way-in] .MuiAccordionSummary-root').click();
    // Nothing picked yet: no status line, since the two claims' differ.
    await expect(page.locator('[data-two-link="distinct"]')).toBeVisible();
    await expect(page.locator('[data-two-status]')).toHaveCount(0);
    await page.locator('[data-two-link="unchanged"]').click();
    await expect(page.locator('[data-two-status="ran"]')).toHaveText(words.ran);
    await expect(page.getByText(words.notYet)).toHaveCount(0);
    await page.goto(`/record/${id}?lang=${lang}`);
    await page.locator('[data-two-way-in] .MuiAccordionSummary-root').click();
    await page.locator('[data-two-link="distinct"]').click();
    await expect(page.locator('[data-two-status="ran"]')).toHaveText(words.ran);
    // Only one certificate: nothing to compare it with, said in the language.
    await expect(page.locator('[data-two-none]')).toBeVisible();
  }
  expectNoErrors(errors);
});
