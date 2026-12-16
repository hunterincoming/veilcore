// Two records a lab signed (two-record-claims.ts, TwoLabSigned.tsx), in the browser against the
// stand-in registry: a test lab key's potency result and its re-test that replaces it, both held
// as the lab's copies, each signature already on Midnight (fixtures/lab-two-record.json, made by
// two-record-lab.test.ts with the claims contract's own circuits; invented data). The re-test's
// page leads with "Show only what the lab changed", the earlier result and the changed number
// filled in; the link names both lab signatures; and the check page compares each signature with
// the record the proof published IN THIS BROWSER (chain/e2e-chain.ts `claimAt` stands in for what
// Midnight recorded, so checkTwoClaim's own comparison runs). A link whose signatures are swapped
// between the two records is refused there, and the lab part is said in each language.
// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import {
  REAL_REGISTRY,
  expectNoErrors,
  holdVaultKey,
  isolate,
  json,
  newVaultKey,
  sealedRecordRow,
  watch,
} from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

const SHOTS = process.env.E2E_SHOTS;
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
};

type Rec = Record<string, unknown> & {
  id: string;
  labSignature: { key: string; record: string };
  labOnChain: { contract: string; txId: string };
};
const FIXTURE = JSON.parse(
  readFileSync(new URL('../src/veilcore/fixtures/lab-two-record.json', import.meta.url), 'utf8'),
) as { records: Rec[]; onChain: Record<'unchanged' | 'distinct' | 'first' | 'second', unknown> };
const [FIRST, RETEST] = FIXTURE.records;
const CONTRACT = FIRST.labOnChain.contract;
const UNCHANGED_TX = 'e7'.repeat(32);
const DISTINCT_TX = 'e8'.repeat(32);
const HOLDER = randomBytes(32).toString('hex');
const VAULT = newVaultKey();
const KEY = FIRST.labSignature.key;
const KEY_SHORT = `${KEY.slice(0, 8)}…${KEY.slice(-8)}`;

const standIn = async (page: Page) => {
  const rows = FIXTURE.records.map((r) => sealedRecordRow(r, VAULT));
  await page.addInitScript(
    ({ holder, onChain, txs }) => {
      localStorage.setItem('veilcore.holder.v1', holder);
      localStorage.setItem('veilcore.role.v1', 'breeder');
      const byTx: Record<string, unknown> = {
        [txs.unchanged]: onChain.unchanged,
        [txs.distinct]: onChain.distinct,
        [txs.first]: onChain.first,
        [txs.second]: onChain.second,
      };
      (window as unknown as { __veilcoreE2EChain: unknown }).__veilcoreE2EChain = {
        proveTwo: (call: { circuit: string }) => ({
          contract: txs.contract,
          txId: call.circuit === 'proveUnchanged' ? txs.unchanged : txs.distinct,
          blockHeight: 3700001,
        }),
        claimAt: (txId: string) => {
          if (!byTx[txId]) throw new Error('That transaction is not on Midnight.');
          return byTx[txId];
        },
      };
    },
    {
      holder: HOLDER,
      onChain: FIXTURE.onChain,
      txs: {
        contract: CONTRACT,
        unchanged: UNCHANGED_TX,
        distinct: DISTINCT_TX,
        first: FIRST.labOnChain.txId,
        second: RETEST.labOnChain.txId,
      },
    },
  );
  await holdVaultKey(page, VAULT);
  await isolate(page, {
    'GET /api/records': (route) => json(route, 200, rows),
    'PUT /api/records': (route) => json(route, 200, { ok: true }),
    'GET /api/licenses': (route) => json(route, 200, []),
    'GET /api/disclosures': (route) => json(route, 200, []),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
  });
};

/** The link's claim, as JSON, and the same link with that claim changed. */
const claimOf = (link: string) =>
  JSON.parse(Buffer.from(link.split('#p=')[1], 'base64url').toString()) as Record<string, unknown>;
const withClaim = (link: string, c: Record<string, unknown>) =>
  `${new URL(link).pathname}#p=${Buffer.from(JSON.stringify(c)).toString('base64url')}`;

test('a lab re-test: "only what the lab changed" filled in, both signatures in the link, checked on the page', async ({
  page,
  context,
}) => {
  test.setTimeout(180_000);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const errors = watch(page);
  await standIn(page);
  await page.goto(`/record/${RETEST.id}`);
  await expect(page.locator('[data-document-page]')).toBeVisible();

  // Folded under "More ways to prove"; inside, the re-test leads, filled in.
  const way = page.locator('[data-two-way-in]');
  await expect(way).toBeVisible();
  await expect(way.locator('[data-two-link="reissue"]')).toHaveCount(0);
  await way.getByText('More ways to prove').click();
  await expect(way.locator('[data-two-link="reissue"]')).toHaveText('Show only what the lab changed in its re-test');
  await way.locator('[data-two-link="reissue"]').click();
  await expect(page.locator('[data-two-panel="unchanged"]')).toBeVisible();
  await expect(page.locator('[data-two-other]')).toHaveAttribute('data-two-other', FIRST.id);
  await expect(page.locator('[data-two-mask="0"]')).toBeVisible();
  // A lab-signed pair has its own status: not run on mainnet yet, though proveUnchanged alone has.
  await expect(page.locator('[data-two-status]')).toHaveCount(1);
  await expect(page.locator('[data-two-status="notYet"]')).toHaveText('Built, not yet run on Midnight’s main network.');
  await expect(page.locator('[data-two-preview]')).toHaveText(
    'This proves: apart from Total THC, every number in this record is the same as in the earlier one.',
  );
  await shot(page, 'lab-two-reissue');
  await page.locator('[data-two-go]').click();
  await expect(page.locator('[data-two-made]')).toHaveText(
    'Proved on Midnight: LAB-26-0951 has the same numbers as LAB-26-0901, apart from Total THC.',
  );
  await page.locator('[data-two-copy="unchanged"]').click();
  await expect(page.getByRole('status')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  const claim = claimOf(link);
  // Both lab signatures, by their calls on Midnight; never a record id.
  expect(claim.attestedFirst).toMatchObject({ txId: FIRST.labOnChain.txId, attester: KEY });
  expect(claim.attestedSecond).toMatchObject({ txId: RETEST.labOnChain.txId, attester: KEY });
  expect(JSON.stringify(claim)).not.toContain('VEIL-');

  // The check page: the claim, then the lab part, checked here.
  await page.goto(new URL(link).pathname + new URL(link).hash);
  await expect(page.locator('[data-claim-verdict="ok"]')).toBeVisible();
  const lab = page.locator('[data-two-lab="ok"]');
  await expect(lab).toBeVisible();
  await expect(lab.locator('[data-two-lab-status="notYet"]')).toHaveText(
    'Built, not yet run on Midnight’s main network.',
  );
  await expect(lab.locator('[data-two-lab-statement]')).toHaveText(
    `Both records’ numbers were signed by key ${KEY_SHORT}. The signatures were published on Midnight in block 3700001 and block 3700001.`,
  );
  await expect(lab.locator('[data-two-lab-binding]')).toHaveText(
    'Checked in this browser: each signature is on exactly the record this proof compared, so the numbers compared are the numbers that key signed.',
  );
  // Whose key: no lab names it here, and the page says the gap.
  await expect(lab.locator('[data-two-lab-signer="none"]')).toHaveCount(2);
  await expect(lab.locator('[data-two-lab-whose]')).toContainText('until a published list of laboratory keys exists');
  // By the lead: "no lab signed them" gives way to what a lab key still doesn't show.
  const lead = page.locator('[data-two-lead-limits="unchanged"]');
  await expect(lead).toHaveAttribute('data-two-lead-limits-lab', '');
  await expect(lead).not.toContainText('This doesn’t show that a laboratory measured or signed the numbers.');
  await expect(lead).toContainText('who holds the signing key');
  // A holder-typed form: the lab-form limit (what was tested) isn't on it, by the lead or in the fold.
  await expect(lead).not.toHaveAttribute('data-two-lead-limits-lab-form', '');
  await expect(page.locator('[data-two-limits="unchanged"]')).not.toContainText('same sample, plant, target');
  // The lab part sits right under the lead, before the records' dates.
  await expect(page.locator('[data-two-lead] ~ [data-two-lab]')).toHaveCount(1);
  await shot(page, 'lab-two-check');

  // The same signatures, swapped between the two records: each is real, but on the other record.
  await page.goto(
    withClaim(link, { ...claim, attestedFirst: claim.attestedSecond, attestedSecond: claim.attestedFirst }),
  );
  await expect(page.locator('[data-claim-verdict="ok"]')).toBeVisible();
  await expect(page.locator('[data-two-lab="failed"]')).toBeVisible();
  // A lab signature that didn't check: a warning on top, never green.
  await expect(page.locator('[data-verdict]')).toHaveAttribute('data-verdict', 'warn');
  await expect(page.locator('[data-verdict]')).not.toHaveAttribute('data-verdict', 'ok');
  await expect(page.locator('[data-verdict]')).toContainText('the lab’s signature on it didn’t');
  await expect(page.locator('[data-two-lab-failed]')).toHaveCount(2);
  await expect(page.locator('[data-two-lab-failed]').first()).toContainText(
    'That laboratory signature is on a different record.',
  );
  await expect(page.locator('[data-two-limits-lab], [data-two-lead-limits-lab]')).toHaveCount(0);
  await expect(page.locator('[data-two-lead-limits="unchanged"]')).toContainText(
    'This doesn’t show that a laboratory measured or signed the numbers.',
  );
  await shot(page, 'lab-two-swapped');

  // One signature alone: the link can't be read at all.
  await page.goto(withClaim(link, { ...claim, attestedSecond: undefined }));
  await expect(page.locator('[data-claim-link="bad"]')).toBeVisible();
  expectNoErrors(errors);
});

test('"different" on the two lab results, and the lab part said in each language', async ({ page, context }) => {
  test.setTimeout(180_000);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const errors = watch(page);
  await standIn(page);
  await page.goto(`/record/${RETEST.id}`);
  const way = page.locator('[data-two-way-in]');
  await way.getByText('More ways to prove').click();
  await way.locator('[data-two-link="distinct"]').click();
  await expect(page.locator('[data-two-other]')).toHaveAttribute('data-two-other', FIRST.id);
  await page.locator('[data-two-go]').click();
  await expect(page.locator('[data-two-made]')).toBeVisible();
  await page.locator('[data-two-copy="distinct"]').click();
  await expect(page.getByRole('status')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(claimOf(link).attestedFirst).toMatchObject({ txId: RETEST.labOnChain.txId });
  expect(claimOf(link).attestedSecond).toMatchObject({ txId: FIRST.labOnChain.txId });
  const TITLE: Record<string, string> = {
    en: 'Signed by a laboratory key',
    de: 'Von einem Laborschlüssel signiert',
    es: 'Firmado con una clave de laboratorio',
    fr: 'Signé avec une clé de laboratoire',
    ja: 'ラボの鍵による署名',
  };
  for (const [lang, title] of Object.entries(TITLE)) {
    await page.goto(`${new URL(link).pathname}?lang=${lang}${new URL(link).hash}`);
    const lab = page.locator('[data-two-lab="ok"]');
    await expect(lab).toBeVisible();
    await expect(lab).toContainText(title);
    await expect(lab.locator('[data-two-lab-statement]')).toContainText(KEY_SHORT);
  }
  expectNoErrors(errors);
});
