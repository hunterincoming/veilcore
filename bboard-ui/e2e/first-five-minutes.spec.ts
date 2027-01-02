// The first five minutes (Dec 2026 walk of the live and test site, and the review of #431):
//   - "Show someone" leads the holder's own record until a link is made, on the usual path (the key
//     date stamp sealing starts lands by itself) and when the stamp didn't land; then the page
//     moves on. It waits for the backup, and for VeilCore to hold the record;
//   - the check page of a record not dated yet says it is recorded and that the date is coming,
//     with no time promised, and says so when the record already has a timestamp of its own;
//   - /check and /app land on the pages people meant, in any case.
// SPDX-License-Identifier: Apache-2.0
import { createHash, randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { generateKeypair, signAttestation, signRetraction } from 'veilcore-records';
import { testTsa } from '../src/veilcore/fixtures/test-stamps';
import { plant as plantDe } from '../src/i18n/app/de/plant';
import { verify as verifyDe } from '../src/i18n/app/de/verify';
import { plant as plantEn } from '../src/i18n/app/en/plant';
import { verify as verifyEn } from '../src/i18n/app/en/verify';
import { plant as plantEs } from '../src/i18n/app/es/plant';
import { verify as verifyEs } from '../src/i18n/app/es/verify';
import { plant as plantFr } from '../src/i18n/app/fr/plant';
import { verify as verifyFr } from '../src/i18n/app/fr/verify';
import { plant as plantJa } from '../src/i18n/app/ja/plant';
import { verify as verifyJa } from '../src/i18n/app/ja/verify';
import {
  REAL_REGISTRY,
  expectNoErrors,
  holdVaultKey,
  isolate,
  json,
  newVaultKey,
  plainRowRefusal,
  startPlant,
  type Handler,
  watch,
} from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');
test.use({ deviceScaleFactor: 1 });

const LANGS = {
  en: { ...plantEn, ...verifyEn },
  de: { ...plantDe, ...verifyDe },
  es: { ...plantEs, ...verifyEs },
  fr: { ...plantFr, ...verifyFr },
  ja: { ...plantJa, ...verifyJa },
};
/** E2E_SHOTS=<dir> saves a picture of each screen, for review. */
const shot = async (page: Page, name: string) => {
  if (!process.env.E2E_SHOTS) return;
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}.png`, fullPage: true });
};

type Row = { id: string } & Record<string, unknown>;
type Grant = { recordId: string; show: string[]; forFingerprint: string | null; values: unknown };
type Held = {
  rows: Row[];
  grants: Map<string, Grant>;
  saves: boolean;
  links: boolean;
  handlers: Record<string, Handler>;
};

/**
 * A browser with the vault key, backed up (or not yet), and the registry as these screens need it:
 * proof codes first, locked copies, and the holder's sharing choices.
 */
const standIn = async (page: Page, o: { stampLands: boolean }): Promise<Held> => {
  const held: Held = { rows: [], grants: new Map(), saves: true, links: true, handlers: {} };
  await page.addInitScript(
    ({ holder, stampLands }) => {
      localStorage.setItem('veilcore.holder.v1', holder);
      localStorage.setItem('veilcore.role.v1', 'breeder');
      // Midnight stood in for (veilcore/chain/e2e-chain.ts): the key date stamp lands by itself.
      if (stampLands)
        (window as unknown as { __veilcoreE2EChain: unknown }).__veilcoreE2EChain = {
          stamp: () => ({ txId: 'dd'.repeat(32), blockHeight: 3897112, blockTime: Date.now() }),
        };
    },
    { holder: randomBytes(32).toString('hex'), stampLands: o.stampLands },
  );
  await holdVaultKey(page, newVaultKey());
  const grantId = (url: URL) => decodeURIComponent(url.pathname.split('/')[3]);
  Object.assign(held.handlers, {
    'GET /api/records': (r) => json(r, 200, held.rows),
    'PUT /api/records/dating': (r, _u, body) => {
      const sent = body as Row[];
      for (const x of sent) if (!held.rows.some((y) => y.id === x.id)) held.rows.push({ ...x, bodyPending: true });
      return json(r, 200, { ok: true, dated: sent.map((x) => x.id) });
    },
    'PUT /api/records': (r, _u, body) => {
      if (!held.saves) return json(r, 503, { error: 'busy' });
      const refusal = plainRowRefusal(body);
      if (refusal) return json(r, 400, { error: refusal });
      const sent = body as Row[];
      held.rows = [...sent, ...held.rows.filter((x) => !sent.some((y) => y.id === x.id))];
      return json(r, 200, { ok: true, count: sent.length, integrityCheckedBy: 'holder' });
    },
    'GET /api/disclosures': (r) => json(r, 200, [...held.grants.values()]),
    'GET /api/records/:record/disclosure': (r, url) => {
      const g = held.grants.get(grantId(url));
      return json(r, 200, g ? { ...g, updatedAt: '2026-12-23T10:00:00.000Z' } : { show: [], updatedAt: null });
    },
    'PUT /api/records/:record/disclosure': (r, url, body) => {
      if (!held.links) return json(r, 503, { error: 'busy' });
      const b = body as Omit<Grant, 'recordId'>;
      held.grants.set(grantId(url), { ...b, recordId: grantId(url) });
      return json(r, 200, { show: b.show, updatedAt: '2026-12-23T10:00:00.000Z' });
    },
    'GET /api/licenses': (r) => json(r, 200, []),
    'PUT /api/licenses': (r) => json(r, 200, { ok: true }),
    'GET /transfers/sent': (r) => json(r, 200, { transfers: [] }),
  } satisfies Record<string, Handler>);
  await isolate(page, held.handlers);
  return held;
};

/** Seal a plant the usual way and open its page; its id. */
const seal = async (page: Page, o: { stampLands: boolean }): Promise<string> => {
  await page.goto('/new');
  await startPlant(page);
  await page.getByLabel(/Plant or line name/).fill('Blue Dream (test data)');
  await page.getByLabel(/Bred by/).fill('E2E');
  await page.getByRole('button', { name: /Next: check it/ }).click();
  await page.getByRole('button', { name: /Seal it/ }).click();
  const skip = page.getByRole('button', { name: /No report yet: skip/ });
  // The stamp lands: nobody clicks "Go on without waiting".
  if (o.stampLands) await expect(page.getByRole('button', { name: /Go on without waiting/ })).toHaveCount(0);
  else await page.getByRole('button', { name: /Go on without waiting/ }).click({ timeout: 90_000 });
  await shot(page, `after-seal-${o.stampLands ? 'stamped' : 'unstamped'}`);
  const onward = page.getByRole('button', { name: /^(Continue|Next|Go on)/ });
  await expect(skip.or(onward).first()).toBeVisible({ timeout: 60_000 });
  if (!(await skip.isVisible())) await onward.first().click();
  await skip.click();
  const id = await page.evaluate(
    () => Object.keys(JSON.parse(localStorage.getItem('veilcore.record-keys.v1') ?? '{}') as object)[0],
  );
  expect(id).toMatch(/^VEIL-/);
  return id;
};

const nextStep = (page: Page) => page.locator('[data-next-step]');
const LEAD = 'Send someone the link to this record';
const stampRow = (page: Page) => page.getByRole('button', { name: /^Add the key date stamp/ });

for (const stampLands of [true, false])
  test(`Show someone leads until a link is made (${stampLands ? 'the key date stamp landed' : 'no key date stamp'})`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const errors = watch(page);
    const held = await standIn(page, { stampLands });
    const id = await seal(page, { stampLands });
    await page.goto(`/record/${id}`);
    await expect(nextStep(page).getByRole('heading', { name: LEAD })).toBeVisible();
    // Said once, as the next step, not again in the list.
    await expect(page.getByRole('button', { name: /^Show someone/ })).toHaveCount(1);
    // The stamp is a row only while there is none, and its panel says what it is for.
    await expect(stampRow(page)).toHaveCount(stampLands ? 0 : 1);
    if (process.env.E2E_SHOTS)
      for (const lang of Object.keys(LANGS)) {
        await page.goto(`/record/${id}?lang=${lang}`);
        await expect(nextStep(page)).toContainText(LANGS[lang as keyof typeof LANGS]['app.plant.next.share.title']);
        await shot(page, `record-${stampLands ? 'stamped' : 'unstamped'}-unshared-${lang}`);
      }
    if (process.env.E2E_SHOTS) await page.goto(`/record/${id}?lang=en`);
    if (!stampLands) {
      await stampRow(page).click();
      await expect(page.locator('[data-key-stamp-why]')).toContainText('the key’s date is the day you do it');
      await expect(page.locator('[data-key-stamp-button]')).toBeVisible();
      await shot(page, 'stamp-panel-en');
      await page.goto(`/record/${id}`);
    }

    // A link the registry didn't take is no link: the step stays.
    held.links = false;
    await nextStep(page).getByRole('button', { name: 'Show someone' }).click();
    await page.getByRole('button', { name: /Get the link/ }).click();
    await expect(page.getByText(/busy/)).toBeVisible();
    await page
      .getByRole('button', { name: /Back to the plant/ })
      .first()
      .click();
    await expect(nextStep(page).getByRole('heading', { name: LEAD })).toBeVisible();
    await page.goto(`/record/${id}`);
    await expect(nextStep(page).getByRole('heading', { name: LEAD })).toBeVisible();

    // The link is made: the page moves on, now and after a reload, stamp or no stamp.
    held.links = true;
    await nextStep(page).getByRole('button', { name: 'Show someone' }).click();
    await page.getByRole('button', { name: /Get the link/ }).click();
    await expect(page.getByLabel('Your link', { exact: false }).first()).toBeVisible();
    await page
      .getByRole('button', { name: /Back to the plant/ })
      .first()
      .click();
    for (const _ of [1, 2]) {
      await expect(nextStep(page).getByRole('heading', { name: 'Get a DNA report for this plant' })).toBeVisible();
      await expect(page.getByRole('button', { name: /^Show someone/ })).toHaveCount(1);
      await expect(stampRow(page)).toHaveCount(stampLands ? 0 : 1);
      // The step's own buttons get a sample number for a lab's own form (whose screen also sends to a
      // breeder or a lab that uses VeilCore) and save a report: each is said once, and the list's send
      // row waits.
      await expect(nextStep(page).getByRole('button', { name: 'Get a sample number' })).toHaveCount(1);
      await expect(page.getByRole('button', { name: /^(Send it|Send to)/ })).toHaveCount(0);
      await expect(page.getByRole('button', { name: /^Save a DNA report/ })).toHaveCount(1);
      await page.goto(`/record/${id}`);
    }
    // The step's button opens the number's screen, which offers sending too.
    await nextStep(page).getByRole('button', { name: 'Get a sample number' }).click();
    await expect(page.locator('[data-own-veilcore]')).toBeVisible();
    await expect(page.getByRole('dialog')).toBeVisible();
    // A step that changes under it (a report arrives) doesn't close a form being filled in.
    const transfer = {
      id: 'TR-E2E0000000000001',
      source_record: id,
      to_handle: 'E2E Lab',
      created_at: 1,
      claimed_at: 2,
    };
    held.handlers['GET /transfers/sent'] = (r) => json(r, 200, { transfers: [transfer] });
    held.handlers[`GET /transfers/${transfer.id}/results`] = (r) =>
      json(r, 200, { results: [{ id: 'LR-E2E', size: 1000, sha256: 'f'.repeat(64), createdAt: Date.now() }] });
    await page.evaluate(() => window.dispatchEvent(new Event('veilcore:lab-changed')));
    await expect(nextStep(page)).toContainText('Open the lab report from E2E Lab');
    await expect(page.getByRole('dialog')).toBeVisible();
    held.handlers['GET /transfers/sent'] = (r) => json(r, 200, { transfers: [] });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    if (process.env.E2E_SHOTS)
      for (const lang of Object.keys(LANGS)) {
        await page.goto(`/record/${id}?lang=${lang}`);
        await expect(nextStep(page)).toBeVisible();
        await shot(page, `record-${stampLands ? 'stamped' : 'unstamped'}-shared-${lang}`);
      }
    // The browser logs the 503 this test asked for; nothing else.
    expectNoErrors(errors.filter((e) => !/503/.test(e)));
  });

test('Show someone waits until VeilCore holds the record', async ({ page }) => {
  test.setTimeout(240_000);
  const held = await standIn(page, { stampLands: true });
  held.saves = false;
  const id = await seal(page, { stampLands: true });
  // Its keys are in a checked file, so the backup isn't what holds the step back here.
  await page.evaluate((k) => {
    const all = JSON.parse(localStorage.getItem('veilcore.record-keys.v1') ?? '{}') as Record<string, object>;
    all[k] = { ...all[k], backedUpAt: Date.now() };
    localStorage.setItem('veilcore.record-keys.v1', JSON.stringify(all));
  }, id);
  await page.goto(`/record/${id}`);
  await expect(page.locator('[data-unsaved]')).toBeVisible();
  await expect(nextStep(page).getByRole('heading', { name: 'Get a DNA report for this plant' })).toBeVisible();
  await expect(page.getByRole('heading', { name: LEAD })).toHaveCount(0);
  await shot(page, 'record-not-sent-en');
  held.saves = true;
  await page.goto(`/record/${id}`);
  await expect(nextStep(page).getByRole('heading', { name: LEAD })).toBeVisible();
});

test('the backup comes before Show someone', async ({ page }) => {
  test.setTimeout(240_000);
  const held = await standIn(page, { stampLands: true });
  const id = await seal(page, { stampLands: true });
  await expect.poll(() => held.rows.some((r) => r.id === id && !r.bodyPending)).toBe(true);
  // The same record in a browser whose vault key is in no checked backup.
  await page.evaluate(() => {
    const { backedUpAt: _gone, ...vault } = JSON.parse(localStorage.getItem('veilcore.vault.v1') ?? '{}') as {
      backedUpAt?: number;
    };
    localStorage.setItem('veilcore.vault.v1', JSON.stringify(vault));
  });
  await page.goto(`/record/${id}`);
  await expect(nextStep(page)).toBeVisible();
  await expect(page.getByRole('heading', { name: LEAD })).toHaveCount(0);
  await expect(nextStep(page)).toContainText(LANGS.en['app.plant.next.backup.title']);
});

// A lab report that needs the holder comes before sending the record to anyone (review 2 of #431).
for (const what of ['withdrawn', 'replaced', 'waiting'] as const)
  test(`a lab report ${what}: the page says that, not "Show someone"`, async ({ page }) => {
    test.setTimeout(240_000);
    const held = await standIn(page, { stampLands: true });
    const id = await seal(page, { stampLands: true });
    await page.goto(`/record/${id}`);
    await expect(nextStep(page).getByRole('heading', { name: LEAD })).toBeVisible();
    if (what === 'waiting') {
      const transfer = {
        id: 'TR-E2E0000000000001',
        source_record: id,
        to_handle: 'E2E Lab',
        created_at: 1,
        claimed_at: 2,
      };
      held.handlers['GET /transfers/sent'] = (r) => json(r, 200, { transfers: [transfer] });
      held.handlers[`GET /transfers/${transfer.id}/results`] = (r) =>
        json(r, 200, { results: [{ id: 'LR-E2E', size: 1000, sha256: 'f'.repeat(64), createdAt: Date.now() }] });
    } else {
      // The holder saves a report the lab signed; then the lab takes its signature back.
      const file = Buffer.from('Practice DNA report (test data)\n');
      await page.getByRole('button', { name: 'Save a DNA report to this plant' }).click();
      await page
        .locator('input[type="file"]')
        .setInputFiles({ name: 'Practice DNA report.txt', mimeType: 'text/plain', buffer: file });
      await page.getByRole('button', { name: /^Save it to this plant$/ }).click();
      await expect(page.getByRole('heading', { name: /DNA report saved to this plant/ })).toBeVisible();
      const fp = String(held.rows.find((x) => x.id === id)?.recordFingerprint);
      const lab = await generateKeypair();
      const report = await signAttestation(
        {
          attestationId: 'att_first_five_e2e',
          type: 'laboratory-report',
          subjectCommitment: fp,
          attester: { publicKey: lab.publicKey, displayName: 'E2E Lab' },
          documentHash: createHash('sha256').update(file).digest('hex'),
          hashAlgorithm: 'sha256',
          issuedAt: '2026-12-20T10:00:00Z',
        },
        lab.privateKey,
      );
      const retraction = await signRetraction(
        {
          attestationId: report.attestationId,
          attesterPublicKey: lab.publicKey,
          reason: what === 'replaced' ? 'superseded' : 'issued-in-error',
          retractedAt: '2026-12-21T10:00:00Z',
        },
        lab.privateKey,
      );
      held.handlers[`GET /attestations/subject/${fp}`] = (r) =>
        json(r, 200, {
          attestations: [{ ...report, strength: 'signed', vettedAttester: false, registeredAs: null, retraction }],
          total: 1,
        });
    }
    await page.goto(`/record/${id}`);
    await expect(nextStep(page).getByRole('heading')).toHaveText(
      {
        withdrawn: LANGS.en['app.plant.next.labWithdrew.title'],
        replaced: /^No current DNA report from /,
        waiting: 'Open the lab report from E2E Lab',
      }[what],
    );
    await expect(page.getByRole('heading', { name: LEAD })).toHaveCount(0);
    // Showing someone is still there, in the list.
    await expect(page.getByRole('button', { name: /^Show someone/ })).toHaveCount(1);
    await shot(page, `record-lab-${what}-en`);
  });

// ---- the check page -----------------------------------------------------------------------

const FP = 'e1'.repeat(32);
const ID = `VEIL-${'E1'.repeat(16)}`;

for (const [lang, words] of Object.entries(LANGS))
  test(`a record not dated yet: recorded, the date is coming, no time promised (${lang})`, async ({ page }) => {
    const errors = watch(page);
    const tsa = testTsa('E2E TSA');
    const token = tsa.tokenFor(FP);
    tsa.done();
    await page.addInitScript((pin) => {
      localStorage.setItem('veilcore.e2e.tsa-pins', JSON.stringify({ format: 'veilcore-tsa-pins/v1', pins: [pin] }));
    }, tsa.pin);
    let stamped = false;
    const asked: string[] = [];
    page.on('request', (r) => asked.push(r.url()));
    await isolate(page, {
      'GET /verify/:record': (r) => json(r, 200, { found: true, id: ID, recordFingerprint: FP, disclosed: [] }),
      [`GET /proof/${FP}`]: (r) => json(r, 404, { error: 'not found' }),
      [`GET /proof/${FP}/instant`]: (r) =>
        stamped
          ? json(r, 200, { status: 'stamped', tokens: [{ kind: 'rfc3161', token, tsa: 'https://tsa.e2e.invalid/' }] })
          : json(r, 404, { error: 'not found' }),
    });
    const verdict = page.locator('[data-verdict]');
    const heading = page.locator('[data-specimen-sheet] h1');
    await page.goto(`/verify/${ID}?fp=${FP}&lang=${lang}`);
    await expect(verdict).toHaveText(words['app.verify.verdict.notYet'], { timeout: 30_000 });
    await expect(verdict).toHaveAttribute('data-verdict', 'wait');
    await expect(heading).toHaveText(words['app.verify.heading.waiting']);
    // A buyer's page asks the fee service nothing.
    expect(asked.filter((u) => u.startsWith('http://sponsor.e2e.invalid'))).toEqual([]);
    await shot(page, `check-undated-${lang}`);

    // The same record with a timestamp of its own that checks here.
    stamped = true;
    await page.goto(`/verify/${ID}?fp=${FP}&lang=${lang}`);
    await expect(page.locator('[data-instant-stamp]')).toBeVisible({ timeout: 30_000 });
    await expect(verdict).toHaveAttribute('data-verdict', 'wait');
    const [before, after] = words['app.verify.verdict.notYetStamped'].split('{date}');
    await expect(verdict).toContainText(before.trim());
    await expect(verdict).toContainText(after.trim());
    await expect(heading).toHaveText(words['app.verify.heading.waitingStamped']);
    await shot(page, `check-timestamped-${lang}`);
    expectNoErrors(errors.filter((e) => !/404/.test(e)));
  });

test('/check and /app land on the pages people meant, in any case; anything else is still not found', async ({
  page,
}) => {
  await isolate(page, {
    'GET /api/records': (r) => json(r, 200, []),
    'GET /api/licenses': (r) => json(r, 200, []),
    'GET /transfers/sent': (r) => json(r, 200, { transfers: [] }),
  });
  await page.goto('/check?lang=de');
  await expect(page).toHaveURL(/\/verify\?lang=de$/);
  await page.goto('/Check/');
  await expect(page).toHaveURL(/\/verify$/);
  await page.goto('/APP');
  await expect(page).toHaveURL(/\/records$/);
  await page.goto('/nothing-here');
  await expect(page).toHaveURL(/\/nothing-here$/);
  await expect(page.locator('main h1')).toContainText(/not found/i);
});
