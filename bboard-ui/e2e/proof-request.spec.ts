// A proof request ("Ask for a proof"; veilcore/proof-request.ts), in three browsers against the
// stand-in registry and a stand-in Midnight indexer:
//   1. an examiner seals a request on /request-proof ("at most 90 % similar to variety 201900123,
//      on BARCSoySNP6K"), kept on that device; only its dating row reaches the registry;
//   2. its batch is anchored (block 3700000); the holder opens the link, sees exactly what is
//      asked, can decline, and proves exactly that from a lab-signed result
//      (made for each run by proof-request.test.ts with the claims contract's own circuits;
//      invented data, never kept in the repository). The three claims go through the e2e build's stand-in for Midnight
//      (chain/e2e-chain.ts `prove`), and `claimAt` holds what the circuits record, so the check page
//      runs its own comparison;
//   3. a stranger opens the answer link: proved in answer to this request, the request dated
//      before the proof, who asked in their own words, the limits, and a one-page summary.
// Then the same answer under a request with other terms is refused (it doesn't match), and under a
// request with the same terms dated after the proof is refused (order).
// E2E_SHOTS=<dir> saves the pages in English and Japanese, at a phone's and a desktop's width.
// SPDX-License-Identifier: Apache-2.0
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { expect, test, type Browser, type Page, type Route } from '@playwright/test';
import { buildBatch } from 'veilcore-records';
import {
  REAL_REGISTRY,
  expectNoErrors,
  holdVaultKey,
  isolate,
  json,
  newVaultKey,
  sealedRecordRow,
  watch,
  type Handler,
} from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

const SHOTS = process.env.E2E_SHOTS;
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };

type Rec = Record<string, unknown> & { id: string; labOnChain: { contract: string; txId: string } };
type StandIn = Record<string, unknown>;
type Fixture = { record: Rec; onChain: Record<'attested' | 'range' | 'variety' | 'panel', StandIn> };
/**
 * The lab-signed result and what the circuits record for it, made fresh for this run by
 * proof-request.test.ts (a test lab key and invented numbers). Never kept in the repository.
 */
let FIXTURE: Fixture;
test.beforeAll(() => {
  const dir = mkdtempSync(path.join(tmpdir(), 'veilcore-proof-request-'));
  const out = path.join(dir, 'fixture.json');
  execFileSync('npx', ['vitest', 'run', 'src/veilcore/proof-request.test.ts', '-t', 'what the end-to-end test reads'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, VEILCORE_FIXTURE_OUT: out },
    stdio: 'pipe',
    timeout: 120_000,
  });
  FIXTURE = JSON.parse(readFileSync(out, 'utf8')) as Fixture;
});
const ANCHOR = JSON.parse(
  readFileSync(new URL('../src/veilcore/chain/fixtures/anchor-indexer.json', import.meta.url), 'utf8'),
) as { root: string; stateHex: string };

const ANCHOR_CONTRACT = '00'.repeat(32);
const VAULT = newVaultKey();
const HOLDER = randomBytes(32).toString('hex');
const EXAMINER = randomBytes(32).toString('hex');
/** The three claims' transactions and blocks, after the request's block. */
const CLAIM_TX: Record<number, string> = { 0: 'd0'.repeat(32), 4: 'd4'.repeat(32), 5: 'd5'.repeat(32) };
const CLAIM_BLOCK: Record<number, number> = { 0: 3700101, 4: 3700102, 5: 3700103 };
const T0 = Date.UTC(2026, 11, 16, 9, 0, 0);

/** What Midnight recorded at each transaction: the lab's signature, then the three claims. */
const byTx = (): Record<string, StandIn> => ({
  [FIXTURE.record.labOnChain.txId]: { ...FIXTURE.onChain.attested, blockHeight: 3600000, blockTime: T0 - 86400000 },
  [CLAIM_TX[0]]: { ...FIXTURE.onChain.range, blockHeight: CLAIM_BLOCK[0], blockTime: T0 + 3600000 },
  [CLAIM_TX[4]]: { ...FIXTURE.onChain.variety, blockHeight: CLAIM_BLOCK[4], blockTime: T0 + 3660000 },
  [CLAIM_TX[5]]: { ...FIXTURE.onChain.panel, blockHeight: CLAIM_BLOCK[5], blockTime: T0 + 3720000 },
});

/** Midnight stood in for: proving answers by slot; reading answers what the circuits recorded. */
const standInChain = (page: Page) =>
  page.addInitScript(
    ({ byTx, txs, blocks, contract }) => {
      (window as unknown as { __veilcoreE2EChain: unknown }).__veilcoreE2EChain = {
        prove: (call: { slot: number }) => ({
          contract,
          txId: txs[call.slot],
          blockHeight: blocks[call.slot],
        }),
        claimAt: (txId: string) => {
          if (!byTx[txId]) throw new Error('That transaction is not on Midnight.');
          return byTx[txId];
        },
      };
    },
    { byTx: byTx(), txs: CLAIM_TX, blocks: CLAIM_BLOCK, contract: FIXTURE.record.labOnChain.contract },
  );

/** The batch anchors the test has made: proof code → its proof, and anchor tx → its block and root. */
type Anchors = { proofs: Map<string, unknown>; txs: Map<string, { height: number; time: number; root: string }> };
const anchors: Anchors = { proofs: new Map(), txs: new Map() };

/** Anchor one proof code in a batch of its own, at this block, as the anchoring job would. */
const anchor = async (code: string, height: number, time: number) => {
  const batch = await buildBatch([code], `B-20261216-${height.toString(16).slice(-4).toUpperCase()}`);
  const proof = batch.proofs[code] as { root: string };
  const txHash = randomBytes(32).toString('hex');
  anchors.txs.set(txHash, { height, time, root: proof.root });
  anchors.proofs.set(code, {
    ...proof,
    anchor: {
      chain: 'midnight',
      network: 'preview',
      contractAddress: ANCHOR_CONTRACT,
      txHash,
      blockHeight: height,
      anchoredAt: new Date(time).toISOString(),
    },
  });
};

/** The stand-in indexer: an anchorBatch call whose state holds that batch's root (anchor-check.ts). */
const indexer = async (route: Route) => {
  let hash = '';
  try {
    const body = JSON.parse(route.request().postData() ?? '{}') as { variables?: { byHash?: { hash?: string } } };
    hash = (body.variables?.byHash?.hash ?? '').toLowerCase();
  } catch {
    hash = '';
  }
  const a = anchors.txs.get(hash);
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({
      data: {
        byHash: a
          ? [
              {
                hash,
                block: { height: a.height, timestamp: a.time },
                identifiers: [randomBytes(32).toString('hex')],
                transactionResult: { status: 'SUCCESS' },
                contractActions: [
                  {
                    address: ANCHOR_CONTRACT,
                    state: ANCHOR.stateHex.replace(ANCHOR.root, a.root),
                    entryPoint: 'anchorBatch',
                  },
                ],
              },
            ]
          : [],
        byId: [],
      },
    }),
  });
};

/** The stand-in registry for one browser: its own rows, the dating rows it was sent, and the anchored proofs. */
const registry = async (page: Page, rows: Record<string, unknown>[], dating: Record<string, unknown>[] = []) => {
  const handlers: Record<string, Handler> = {
    'GET /api/records': (route) => json(route, 200, rows),
    // What the browser saves is what it reads back next time, as from the real registry.
    'PUT /api/records': (route, _url, body) => {
      for (const r of body as Record<string, unknown>[]) {
        const i = rows.findIndex((x) => x.id === r.id);
        if (i >= 0) rows[i] = r;
        else rows.push(r);
      }
      return json(route, 200, { ok: true });
    },
    'PUT /api/records/dating': (route, _url, body) => {
      const dated: string[] = [];
      for (const r of body as Record<string, unknown>[]) {
        dating.push(r);
        dated.push(r.id as string);
      }
      return json(route, 200, { ok: true, dated });
    },
    'GET /api/licenses': (route) => json(route, 200, []),
    'PUT /api/licenses': (route) => json(route, 200, { ok: true }),
    'GET /api/disclosures': (route) => json(route, 200, []),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
  };
  await isolate(page, handlers);
  // Asked after isolate, so first: each proof code's proof once its batch is anchored.
  await page.route('**/proof/*', async (route) => {
    const code = new URL(route.request().url()).pathname.split('/').pop() ?? '';
    const p = anchors.proofs.get(code);
    return p ? json(route, 200, p) : json(route, 404, { error: 'not in a batch yet' });
  });
  await page.route('https://indexer.preview.midnight.network/**', indexer);
};

const as = async (browser: Browser, holder: string, viewport = PHONE) => {
  const ctx = await browser.newContext({ viewport, acceptDownloads: true });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const page = await ctx.newPage();
  await page.addInitScript((h) => {
    localStorage.setItem('veilcore.holder.v1', h);
  }, holder);
  return { ctx, page };
};

const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
};

/** The examiner seals one request through the page, and gets its link and its proof code. */
const askFor = async (page: Page, dating: Record<string, unknown>[], percent: string) => {
  await page.goto('/request-proof');
  await expect(page.locator('[data-req-page]')).toBeVisible();
  await expect(page.locator('[data-req-status="notYet"]')).toHaveText('Built, not yet run on Midnight’s main network.');
  await page.getByLabel('Percent', { exact: true }).fill(percent);
  await page.getByLabel('Registration or certificate number of the variety').fill('201900123');
  await page.getByLabel(/Your name/).fill('Example Examiner (test data)');
  await page.getByLabel('Your organisation (optional)').fill('Example Variety Office (test data)');
  await expect(page.locator('[data-req-preview]')).toContainText(
    `at most ${percent} % similar to registered variety 201900123, on marker panel BARCSoySNP6K (soybean)`,
  );
  const before = dating.length;
  await page.locator('[data-req-seal]').click();
  await expect(page.locator('[data-req-made]')).toBeVisible();
  await expect(page.locator('[data-req-qr]')).toBeVisible();
  const link = (await page.locator('[data-req-made] [data-req-link]').getAttribute('data-req-link')) ?? '';
  expect(link).toContain('/answer-request#q=');
  await expect.poll(() => dating.length, { timeout: 30_000 }).toBeGreaterThan(before);
  const row = dating[dating.length - 1] as { recordFingerprint?: string; fingerprint?: string };
  const code = row.recordFingerprint ?? row.fingerprint ?? '';
  expect(code).toMatch(/^[0-9a-f]{64}$/);
  return {
    link,
    code,
    fields: (JSON.parse(Buffer.from(link.split('#q=')[1], 'base64url').toString()) as { f: unknown }).f,
  };
};

const pathOf = (link: string) => {
  const u = new URL(link);
  return `${u.pathname}${u.search}${u.hash}`;
};

/** The same answer link, under another request's sealed fields. */
const underRequest = (answer: string, fields: unknown) => {
  const raw = JSON.parse(Buffer.from(answer.split('#a=')[1], 'base64url').toString()) as Record<string, unknown>;
  return `/check-claim#a=${Buffer.from(JSON.stringify({ ...raw, f: fields })).toString('base64url')}`;
};

test('an examiner asks, the holder proves exactly that, and the check page ties the proof to the request', async ({
  browser,
}) => {
  test.setTimeout(300_000);

  // 1. The examiner: three requests. "90 %" is the one answered; "95 %" has other terms; the last
  // "90 %" will be dated after the proof.
  const examiner = await as(browser, EXAMINER);
  const examinerErrors = watch(examiner.page);
  await holdVaultKey(examiner.page, newVaultKey());
  const dating: Record<string, unknown>[] = [];
  await registry(examiner.page, [], dating);
  const asked = await askFor(examiner.page, dating, '90');
  await shot(examiner.page, 'request-made-en-phone');
  // Only the dating row left the device: no words of the request.
  for (const r of dating) expect(JSON.stringify(r)).not.toContain('Example Examiner');
  await examiner.page.locator('button', { hasText: 'Ask for another proof' }).click();
  const other = await askFor(examiner.page, dating, '95');
  await examiner.page.locator('button', { hasText: 'Ask for another proof' }).click();
  const late = await askFor(examiner.page, dating, '90');
  await expect(examiner.page.locator('[data-req-mine="3"]')).toBeVisible();

  // 2. The holder opens the link before the request has a date: nothing can be proved yet.
  const holder = await as(browser, HOLDER);
  const holderErrors = watch(holder.page);
  await holdVaultKey(holder.page, VAULT);
  await standInChain(holder.page);
  await registry(holder.page, [sealedRecordRow(FIXTURE.record, VAULT)]);
  await holder.page.goto(pathOf(asked.link));
  await expect(holder.page.locator('[data-answer-page="lab"]')).toBeVisible();
  await expect(holder.page.locator('[data-answer-wait]')).toBeVisible();
  await expect(holder.page.locator('[data-answer-prove]')).toBeDisabled();

  // The batches are anchored: the asked request at block 3700000, the other one too, the late one after the proof.
  await anchor(asked.code, 3700000, T0);
  await anchor(other.code, 3700000, T0);
  await anchor(late.code, 3700500, T0 + 7200000);

  await holder.page.reload();
  await expect(holder.page.locator('[data-answer-date="checked"]')).toBeVisible({ timeout: 30_000 });
  await expect(holder.page.locator('[data-answer-terms]')).toHaveText(
    'Prove that a lab signed a result showing your plant is at most 90 % similar to registered variety 201900123, on marker panel BARCSoySNP6K (soybean).',
  );
  await expect(holder.page.locator('[data-answer-from]')).toContainText(
    'Example Examiner (test data), Example Variety Office (test data)',
  );
  await expect(holder.page.locator('[data-answer-public="lab"]')).toContainText('registration number 201900123');
  // Nothing on the page can change the terms: no box to type a number in.
  await expect(holder.page.locator('[data-answer-panel] input:not([readonly])')).toHaveCount(0);
  await shot(holder.page, 'answer-en-phone');
  // Declining sends nothing.
  await holder.page.locator('[data-answer-decline]').click();
  await expect(holder.page.locator('[data-answer-declined]')).toBeVisible();
  await holder.page.reload();
  await expect(holder.page.locator('[data-answer-date="checked"]')).toBeVisible({ timeout: 30_000 });
  await holder.page.locator('[data-answer-prove]').click();
  await expect(holder.page.locator('[data-answer-done]')).toBeVisible({ timeout: 60_000 });
  const answer = (await holder.page.locator('[data-answer-link]').getAttribute('data-answer-link')) ?? '';
  expect(answer).toContain('/check-claim#a=');
  // The link names the lab's signature, and never the holder's record id.
  const raw = Buffer.from(answer.split('#a=')[1], 'base64url').toString();
  expect(raw).toContain(FIXTURE.record.labOnChain.txId);
  expect(raw).not.toContain(FIXTURE.record.id);
  await shot(holder.page, 'answer-done-en-phone');

  // 3. A stranger checks it.
  const stranger = await as(browser, randomBytes(32).toString('hex'));
  const strangerErrors = watch(stranger.page);
  await standInChain(stranger.page);
  await registry(stranger.page, []);
  await stranger.page.goto(pathOf(answer));
  const top = stranger.page.locator('[data-verdict]');
  await expect(top).toHaveAttribute('data-verdict', 'ok', { timeout: 30_000 });
  await expect(top).toHaveText('Proved, in answer to this request. Checked in your browser.');
  await expect(stranger.page.locator('[data-req-status="notYet"]')).toBeVisible();
  await expect(stranger.page.locator('[data-claim-statement]')).toHaveText(
    'A lab-signed result shows this plant is at most 90 % similar to registered variety 201900123, on marker panel BARCSoySNP6K (soybean).',
  );
  await expect(stranger.page.locator('[data-req-asked]')).toHaveText(
    'Example Examiner (test data), Example Variety Office (test data) chose this comparison on 2026-12-16 UTC, before this proof was made on 2026-12-16 UTC.',
  );
  for (const c of ['match', 'order', 'claims', 'lab'])
    await expect(stranger.page.locator(`[data-req-check="${c}"]`)).toHaveAttribute('data-req-check-state', 'ok');
  await expect(stranger.page.locator('[data-req-check="order"]')).toContainText(
    'dated on Midnight in block 3700000, before every claim (the first in block 3700101)',
  );
  await expect(stranger.page.locator('[data-req-who]')).toContainText('VeilCore doesn’t check who they are.');
  // Every limit, in the page whether the fold is open or not.
  const gaps = stranger.page.locator('[data-req-gaps="lab"] [data-req-gap]');
  await expect(gaps).toHaveCount(8);
  await expect(stranger.page.locator('[data-req-gap="notInProof"]')).toContainText(
    'The request isn’t inside the proof.',
  );
  await stranger.page.locator('[data-details-toggle="req-gaps"]').click();
  await expect(stranger.page.locator('[data-req-gap="decision"]')).toBeVisible();
  await shot(stranger.page, 'check-en-phone');

  // The one-page summary: text only, no script, what is proved and what isn't, the transactions.
  const [download] = await Promise.all([
    stranger.page.waitForEvent('download'),
    stranger.page.locator('[data-req-summary-save]').click(),
  ]);
  expect(download.suggestedFilename()).toBe('REQUEST-ANSWER-SUMMARY.html');
  const html = readFileSync((await download.path()) ?? '', 'utf8');
  expect(html).not.toMatch(/<script/i);
  expect(html).toContain("default-src 'none'");
  expect(html).toContain('Proved, in answer to this request.');
  expect(html).toContain('What this doesn’t show');
  expect(html).toContain('How to check this without VeilCore');
  expect(html).toContain(CLAIM_TX[0]);
  expect(html).toContain(asked.code);
  if (SHOTS) {
    const sum = await stranger.ctx.newPage();
    await sum.setContent(html);
    await sum.screenshot({ path: `${SHOTS}/summary-en.png`, fullPage: true });
    await sum.close();
  }

  // Japanese, phone and desktop; English desktop.
  await stranger.page.goto(pathOf(answer).replace('/check-claim#', '/check-claim?lang=ja#'));
  await expect(top).toHaveAttribute('data-verdict', 'ok', { timeout: 30_000 });
  await expect(top).toHaveText('この依頼に応えて証明されています。お使いのブラウザで確認しました。');
  await shot(stranger.page, 'check-ja-phone');
  const desk = await as(browser, randomBytes(32).toString('hex'), DESKTOP);
  await standInChain(desk.page);
  await registry(desk.page, []);
  await desk.page.goto(pathOf(answer));
  await expect(desk.page.locator('[data-verdict]')).toHaveAttribute('data-verdict', 'ok', { timeout: 30_000 });
  await shot(desk.page, 'check-en-desktop');
  await desk.page.goto(pathOf(answer).replace('/check-claim#', '/check-claim?lang=ja#'));
  await expect(desk.page.locator('[data-verdict]')).toHaveAttribute('data-verdict', 'ok', { timeout: 30_000 });
  await shot(desk.page, 'check-ja-desktop');

  // Refused: the same proof under a request with other terms (95 %): it doesn't answer it.
  await stranger.page.goto(underRequest(answer, other.fields));
  await expect(top).toHaveAttribute('data-verdict', 'fail', { timeout: 30_000 });
  await expect(top).toHaveText('This doesn’t answer the request: what was proved isn’t what was asked.');
  await expect(stranger.page.locator('[data-req-check="match"]')).toHaveAttribute('data-req-check-state', 'fail');
  await expect(stranger.page.locator('[data-req-check="match"]')).toContainText('It proved a different threshold.');
  await expect(stranger.page.locator('[data-req-asked]')).toHaveCount(0);
  await shot(stranger.page, 'refused-mismatch-en-phone');

  // Refused: the same terms, but that request was dated after the proof.
  await stranger.page.goto(underRequest(answer, late.fields));
  await expect(top).toHaveAttribute('data-verdict', 'fail', { timeout: 30_000 });
  await expect(top).toHaveText('This doesn’t answer the request: the request was dated after the proof was made.');
  await expect(stranger.page.locator('[data-req-check="order"]')).toHaveAttribute('data-req-check-state', 'fail');
  await expect(stranger.page.locator('[data-req-check="order"]')).toContainText('dated in block 3700500');
  await shot(stranger.page, 'refused-after-en-phone');

  // Refused: a link whose bound was changed to match the 95 % request: Midnight says otherwise.
  const parts = JSON.parse(Buffer.from(answer.split('#a=')[1], 'base64url').toString()) as {
    c: Record<string, unknown>[];
  };
  const lying = { ...parts, f: other.fields, c: [{ ...parts.c[0], bound: '9500' }, parts.c[1], parts.c[2]] };
  await stranger.page.goto(`/check-claim#a=${Buffer.from(JSON.stringify(lying)).toString('base64url')}`);
  await expect(top).toHaveAttribute('data-verdict', 'fail', { timeout: 30_000 });
  await expect(stranger.page.locator('[data-req-check="claims"]')).toContainText(
    'That claim proved a different bound.',
  );

  // A link that can't be read at all.
  await stranger.page.goto('/check-claim#a=bm90LWEtbGluaw');
  await expect(stranger.page.locator('[data-claim-link="bad"]')).toBeVisible();

  // The examiner's way in: "Ask for a proof" on /verify.
  await stranger.page.goto('/verify');
  await stranger.page.locator('[data-req-way-in="verify"] a').click();
  await expect(stranger.page).toHaveURL(/\/request-proof$/);
  await shot(stranger.page, 'request-form-en-phone');
  await stranger.page.goto('/request-proof?lang=ja');
  await expect(stranger.page.locator('h1')).toHaveText('証明を依頼する');
  await shot(stranger.page, 'request-form-ja-phone');

  expectNoErrors(examinerErrors);
  expectNoErrors(holderErrors);
  expectNoErrors(strangerErrors);
});

test('the holder is told plainly when their result doesn’t meet the request, and nothing is sent', async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const examiner = await as(browser, EXAMINER);
  await holdVaultKey(examiner.page, newVaultKey());
  const dating: Record<string, unknown>[] = [];
  await registry(examiner.page, [], dating);
  // At most 80 %: the lab's 87.25 % doesn't meet it.
  const asked = await askFor(examiner.page, dating, '80');
  await anchor(asked.code, 3700000, T0);
  const holder = await as(browser, HOLDER);
  const errors = watch(holder.page);
  await holdVaultKey(holder.page, VAULT);
  await standInChain(holder.page);
  await registry(holder.page, [sealedRecordRow(FIXTURE.record, VAULT)]);
  await holder.page.goto(pathOf(asked.link));
  await expect(holder.page.locator('[data-answer-date="checked"]')).toBeVisible({ timeout: 30_000 });
  await expect(holder.page.locator('[data-answer-none="notMet"]')).toHaveText(
    'Your lab result doesn’t meet this request, so it can’t be proved. Nothing is sent, and the requester isn’t told.',
  );
  await expect(holder.page.locator('[data-answer-prove]')).toBeDisabled();
  expectNoErrors(errors);
});
