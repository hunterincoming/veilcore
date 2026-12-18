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
import { expect, test, type Browser, type BrowserContext, type Page, type Route } from '@playwright/test';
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
type Fixture = {
  record: Rec;
  bindings: Record<'none' | 'website' | 'listing', Record<string, unknown>>;
  onChain: Record<'attested' | 'range' | 'variety' | 'panel', StandIn>;
};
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
const registry = async (
  page: Page,
  rows: Record<string, unknown>[],
  dating: Record<string, unknown>[] = [],
  /** The lab's key bindings this registry serves (none: the check page finds no lab for the key). */
  bindings: Record<string, unknown>[] = [],
) => {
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
  await page.route('**/attestations/subject/*', async (route) => {
    const about = new URL(route.request().url()).pathname.split('/').pop() ?? '';
    return json(route, 200, { attestations: bindings.filter((b) => b.subjectCommitment === about) });
  });
  await page.route('https://indexer.preview.midnight.network/**', indexer);
};

/** Save the page's one-page summary and read it back; with E2E_SHOTS, a picture of it at a phone's width. */
const savedSummary = async (who: { ctx: BrowserContext; page: Page }, name: string) => {
  const [download] = await Promise.all([
    who.page.waitForEvent('download'),
    who.page.locator('[data-req-summary-save]').click(),
  ]);
  expect(download.suggestedFilename()).toBe('REQUEST-ANSWER-SUMMARY.html');
  const html = readFileSync((await download.path()) ?? '', 'utf8');
  expect(html).not.toMatch(/<script/i);
  expect(html).toContain("default-src 'none'");
  if (SHOTS) {
    const sum = await who.ctx.newPage();
    await sum.setViewportSize(PHONE);
    await sum.setContent(html);
    // Nothing runs off the side of a phone: long codes wrap.
    expect(await sum.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await sum.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
    await sum.close();
  }
  return html;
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
  // Said on the form itself, not only in the fold: the holder can pick, and silence says little.
  await expect(page.locator('[data-req-pick]')).toBeVisible();
  await expect(page.locator('[data-req-preview]')).toContainText(
    `at most ${percent} % similar to registered variety 201900123, on marker panel BARCSoySNP6K (soybean)`,
  );
  const before = dating.length;
  await page.locator('[data-req-seal]').click();
  await expect(page.locator('[data-req-made]')).toBeVisible();
  await expect(page.locator('[data-req-qr]')).toBeVisible();
  // The sealed screen: one link, the date status, the next step, and what silence means.
  await expect(page.locator('[data-req-link]')).toHaveCount(1 + (await page.locator('[data-req-mine-code]').count()));
  await expect(page.locator('[data-req-made] [data-req-link]')).toHaveCount(1);
  await expect(page.locator('[data-req-made-date]')).toBeVisible();
  await expect(page.locator('[data-req-made-next]')).toContainText('They can answer once the request has its date');
  await expect(page.locator('[data-req-made-pick]')).toContainText('answers with one that passes');
  await expect(page.locator('[data-req-made]')).toContainText('The holder can scan this code to open the request.');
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
  await standInChain(examiner.page);
  const dating: Record<string, unknown>[] = [];
  await registry(examiner.page, [], dating, [FIXTURE.bindings.listing]);
  const asked = await askFor(examiner.page, dating, '90');
  await shot(examiner.page, 'request-sealed-en-phone');
  // Only the dating row left the device: no words of the request.
  for (const r of dating) expect(JSON.stringify(r)).not.toContain('Example Examiner');
  await examiner.page.locator('button', { hasText: 'Ask for another proof' }).click();
  const other = await askFor(examiner.page, dating, '95');
  await examiner.page.locator('button', { hasText: 'Ask for another proof' }).click();
  const late = await askFor(examiner.page, dating, '90');
  // The one just sealed is above with its link; the other two are listed with their proof codes.
  await expect(examiner.page.locator('[data-req-mine="2"]')).toBeVisible();
  await expect(examiner.page.locator(`[data-req-mine-code="${asked.code}"]`)).toBeVisible();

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
  await expect(holder.page.locator('#seal-consent-prove')).toContainText('By proving it, you agree');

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
  await expect(holder.page.locator('[data-answer-panel] input:not([readonly]):not([type="checkbox"])')).toHaveCount(0);
  // What is public, to whom; who can tie it to this record; and that each answer narrows the number.
  await expect(holder.page.locator('[data-answer-public="lab"]')).toContainText('public on Midnight to anyone');
  await expect(holder.page.locator('[data-answer-public="lab"]')).not.toContainText('answer link');
  await expect(holder.page.locator('[data-answer-tie]')).toContainText('can tie to this record');
  await expect(holder.page.locator('[data-answer-route]')).toContainText(
    'saves your record to VeilCore’s registry again, locked',
  );
  await expect(holder.page.locator('[data-answer-route]')).not.toContainText('Nothing is sent');
  await expect(holder.page.locator('[data-answer-route]')).not.toContainText('what you typed');
  await expect(holder.page.locator('[data-answer-narrow]')).toContainText('one more bound on this same record');
  // Nothing is proved until the holder confirms publishing the two values themselves.
  await expect(holder.page.locator('[data-answer-prove]')).toBeDisabled();
  await shot(holder.page, 'answer-en-phone');
  // Declining sends nothing.
  await holder.page.locator('[data-answer-decline]').click();
  await expect(holder.page.locator('[data-answer-declined]')).toBeVisible();
  await holder.page.reload();
  await expect(holder.page.locator('[data-answer-date="checked"]')).toBeVisible({ timeout: 30_000 });
  await expect(holder.page.locator('[data-answer-prove]')).toBeDisabled();
  await holder.page.locator('[data-answer-confirm-exact]').check();
  await holder.page.locator('[data-answer-prove]').click();
  await expect(holder.page.locator('[data-answer-done]')).toBeVisible({ timeout: 60_000 });
  const answer = (await holder.page.locator('[data-answer-link]').getAttribute('data-answer-link')) ?? '';
  expect(answer).toContain('/check-claim#a=');
  // The link names the lab's signature, and never the holder's record id.
  const raw = Buffer.from(answer.split('#a=')[1], 'base64url').toString();
  expect(raw).toContain(FIXTURE.record.labOnChain.txId);
  expect(raw).not.toContain(FIXTURE.record.id);
  await shot(holder.page, 'answer-done-en-phone');

  // 3. A stranger checks it, where the registry ties no lab to the signing key: a warning, and
  // "a result signed by key", never "a lab-signed result".
  const KEY = (FIXTURE.record.labSignature as { key: string }).key;
  const KEY_SHORT = `${KEY.slice(0, 8)}…${KEY.slice(-8)}`;
  const stranger = await as(browser, randomBytes(32).toString('hex'));
  const strangerErrors = watch(stranger.page);
  await standInChain(stranger.page);
  await registry(stranger.page, []);
  await stranger.page.goto(pathOf(answer));
  const top = stranger.page.locator('[data-verdict]');
  await expect(top).toHaveAttribute('data-verdict', 'warn', { timeout: 30_000 });
  await expect(top).toHaveText(
    'Proved, and it matches this request’s terms, but no lab is tied to the key that signed the numbers. Read them as the holder’s own.',
  );
  await expect(stranger.page.locator('[data-claim-statement]')).toHaveAttribute('data-req-state', 'key-only');
  await expect(stranger.page.locator('[data-claim-statement]')).toContainText(
    `a result signed by key ${KEY_SHORT}, which no lab is tied to, shows the plant tested is at most 90 % similar`,
  );
  await expect(stranger.page.locator('[data-claim-statement]')).not.toContainText('a lab signed');
  await expect(stranger.page.locator('[data-req-why]')).toHaveCount(0);
  await shot(stranger.page, 'check-amber-nokey-en-phone');
  const warned = await savedSummary(stranger, 'summary-nokey-en');
  expect(warned).toContain('no lab is tied to the key that signed the numbers');
  expect(warned).toContain(`a result signed by key ${KEY_SHORT}`);
  expect(warned).not.toContain('a result a lab signed');
  expect(warned).toContain('This page found no laboratory saying this key is theirs');

  // 3b. A key that registered itself under a lab's name and posted a binding (anyone can): amber,
  // "a key calling itself … (not verified)". The same key listed on a website: still amber, and the
  // page says what was checked. Green is only for a key verified against a public listing.
  for (const [level, headline, who] of [
    [
      'none',
      'Proved, and it matches this request’s terms, but the key that signed the numbers is not verified as a lab’s. Anyone can make a key with any name.',
      'a result signed by a key calling itself “Example Test Lab (test data)” (not verified), shows the plant tested',
    ],
    [
      'website',
      'Proved, and it matches this request’s terms. The key that signed the numbers is listed on a website, not verified against a public listing. Read below.',
      'a result signed by a key calling itself “Example Test Lab (test data)”, listed by example-test-lab.example, shows the plant tested',
    ],
  ] as const) {
    const amber = await as(browser, randomBytes(32).toString('hex'));
    await standInChain(amber.page);
    await registry(amber.page, [], [], [FIXTURE.bindings[level]]);
    await amber.page.goto(pathOf(answer));
    const line = amber.page.locator('[data-verdict]');
    await expect(line).toHaveAttribute('data-verdict', 'warn', { timeout: 30_000 });
    await expect(line).toHaveText(headline);
    await expect(amber.page.locator('[data-claim-statement]')).toContainText(who);
    await expect(amber.page.locator('[data-claim-statement]')).not.toContainText('a lab signed');
    await expect(amber.page.locator(`[data-req-lab-level="${level}"]`)).toBeVisible();
    await expect(amber.page.locator('[data-req-why]')).toHaveCount(0);
    await expect(amber.page.locator('[data-req-gap="labKey"]')).toContainText('until a published list');
    await shot(amber.page, `check-amber-${level}-en-phone`);
    const sum = await savedSummary(amber, `summary-${level}-en`);
    expect(sum).toContain(headline);
    expect(sum).toContain(who);
    // Under "What is proved" and "What was checked": the key's own words, never "a lab signed"
    // (the request's own terms, quoted further down, still ask for a lab-signed result).
    expect(sum.slice(sum.indexOf('What is proved'), sum.indexOf('What this doesn’t show'))).not.toContain(
      'a lab signed',
    );
    expect(sum).toContain(
      level === 'none' ? 'Anyone can make a key with any name.' : 'VeilCore doesn’t check who runs the website',
    );
    await amber.ctx.close();
  }

  // 4. The same link where the registry says the key is verified against a public listing: green.
  const named = await as(browser, randomBytes(32).toString('hex'));
  const namedErrors = watch(named.page);
  await standInChain(named.page);
  await registry(named.page, [], [], [FIXTURE.bindings.listing]);
  await named.page.goto(pathOf(answer));
  const green = named.page.locator('[data-verdict]');
  await expect(green).toHaveAttribute('data-verdict', 'ok', { timeout: 30_000 });
  // What is shown, not that the proof was made for this request; and the replay limit right under it.
  await expect(green).toHaveText(
    'Proved, and it matches this request’s terms. The request was dated first. Checked in your browser.',
  );
  await expect(named.page.locator('[data-req-replay]')).toHaveText(
    'This proof isn’t tied to this one request: it would match any request with the same terms dated before it.',
  );
  await expect(named.page.locator('h1')).toHaveText('A proof checked against a request');
  await expect(named.page.locator('[data-req-status="notYet"]')).toBeVisible();
  const CODE = FIXTURE.record.recordFingerprint as string;
  await expect(named.page.locator('[data-claim-statement]')).toHaveText(
    `Record ${CODE.slice(0, 8)}…${CODE.slice(-8)}, a result a lab signed, shows the plant tested is at most 90 % similar to registered variety 201900123, on marker panel BARCSoySNP6K (soybean).`,
  );
  await expect(named.page.locator('[data-req-lab-level="listing"]')).toContainText('Verified against');
  // The requester's name: their own statement, beside the dates, never in the lead.
  await expect(named.page.locator('[data-req-lead] [data-req-asked]')).toHaveCount(0);
  await expect(named.page.locator('[data-req-who] [data-req-asked]')).toHaveText(
    'A request naming Example Examiner (test data), Example Variety Office (test data) was dated on 2026-12-16 UTC. This proof was made on 2026-12-16 UTC.',
  );
  await expect(named.page.locator('[data-req-mine="no"]')).toContainText('compare the proof code below');
  for (const c of ['match', 'order', 'claims', 'lab'])
    await expect(named.page.locator(`[data-req-check="${c}"]`)).toHaveAttribute('data-req-check-state', 'ok');
  await expect(named.page.locator('[data-req-check="order"]')).toContainText(
    'dated on Midnight in block 3700000, before every claim (the first in block 3700101)',
  );
  await expect(named.page.locator('[data-req-who]')).toContainText('VeilCore doesn’t check who they are.');
  // Every limit, in the page whether the fold is open or not.
  await expect(named.page.locator('[data-req-gaps="lab"] [data-req-gap]')).toHaveCount(9);
  await expect(named.page.locator('[data-req-gap="pick"]')).toContainText('answers with one that passes');
  // At listing level, the key line says what the listing covers, not "until a list exists".
  await expect(named.page.locator('[data-req-gap="labKeyListing"]')).toContainText(
    'That ties the key to a listed lab.',
  );
  await expect(named.page.locator('[data-req-gap="labKey"]')).toHaveCount(0);
  await named.page.locator('[data-details-toggle="req-gaps"]').click();
  await expect(named.page.locator('[data-req-gap="decision"]')).toBeVisible();
  await shot(named.page, 'check-green-en-phone');

  // The one-page summary, green: what is proved, what was checked, what isn't shown, the transactions.
  const html = await savedSummary(named, 'summary-listing-en');
  expect(html).toContain('Proved, and it matches this request’s terms.');
  expect(html).toContain('a result a lab signed, shows the plant tested is at most 90 % similar');
  expect(html).not.toContain('not verified');
  expect(html).toContain('Verified against seed-labs.example.gov');
  expect(html).toContain('What this doesn’t show');
  expect(html).toContain('How to check this without VeilCore');
  expect(html).toContain(CLAIM_TX[0]);
  expect(html).toContain(asked.code);
  expect(html).toContain(CODE);
  // Where it was saved from, and that this is practice data: never a fixed "veilcore.org".
  expect(html).toContain('127.0.0.1');
  expect(html).not.toContain('veilcore.org’s check page');
  expect(html).toContain('This is a test network: practice data, not real dates.');
  // The requester's name is with the request, not under "What is proved".
  const provedPart = html.slice(html.indexOf('What is proved'), html.indexOf('What was checked'));
  expect(provedPart).not.toContain('Example Examiner');

  // On the requester's own device, the page says this is the request sealed there.
  await examiner.page.goto(pathOf(answer));
  await expect(examiner.page.locator('[data-req-mine="yes"]')).toHaveText('This request was sealed on this device.');

  // Japanese, phone and desktop; English desktop.
  await named.page.goto(pathOf(answer).replace('/check-claim#', '/check-claim?lang=ja#'));
  await expect(green).toHaveAttribute('data-verdict', 'ok', { timeout: 30_000 });
  await expect(green).toHaveText(
    '証明されており、この依頼の条件と一致します。依頼の日付が先です。お使いのブラウザで確認しました。',
  );
  await shot(named.page, 'check-green-ja-phone');
  const desk = await as(browser, randomBytes(32).toString('hex'), DESKTOP);
  await standInChain(desk.page);
  await registry(desk.page, [], [], [FIXTURE.bindings.listing]);
  await desk.page.goto(pathOf(answer));
  await expect(desk.page.locator('[data-verdict]')).toHaveAttribute('data-verdict', 'ok', { timeout: 30_000 });
  await shot(desk.page, 'check-green-en-desktop');
  await desk.page.goto(pathOf(answer).replace('/check-claim#', '/check-claim?lang=ja#'));
  await expect(desk.page.locator('[data-verdict]')).toHaveAttribute('data-verdict', 'ok', { timeout: 30_000 });
  await shot(desk.page, 'check-green-ja-desktop');

  // Refused: the same proof under a request with other terms (95 %): it doesn't answer it.
  await stranger.page.goto(underRequest(answer, other.fields));
  await expect(top).toHaveAttribute('data-verdict', 'fail', { timeout: 30_000 });
  await expect(top).toHaveText('This doesn’t answer the request: what was proved isn’t what was asked.');
  await expect(stranger.page.locator('[data-req-check="match"]')).toHaveAttribute('data-req-check-state', 'fail');
  await expect(stranger.page.locator('[data-req-check="match"]')).toContainText('It proved a different threshold.');
  await expect(stranger.page.locator('[data-req-asked]')).toHaveCount(0);
  await expect(stranger.page.locator('[data-claim-statement]')).toHaveAttribute('data-req-state', 'not-proved');
  await shot(stranger.page, 'check-mismatch-en-phone');
  // Its summary lists nothing as proved: what was checked, and what failed.
  const refused = await savedSummary(stranger, 'summary-mismatch-en');
  expect(refused).toContain('This doesn’t answer the request: what was proved isn’t what was asked.');
  expect(refused).toContain('Nothing is listed as proved here, because not every check passed.');
  expect(refused).toContain('✗ What the proof published isn’t what the request asks. It proved a different threshold.');
  expect(refused).not.toContain('shows the plant tested is at most 95 %');
  expect(refused).not.toContain('a result signed by key');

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

  // The way in: under "More ways to check" on /verify (not on its default view), a visible control.
  await stranger.page.goto('/verify');
  const wayIn = stranger.page.locator('[data-req-way-in="verify"] a');
  await expect(wayIn).toBeHidden();
  await stranger.page.locator('[data-verify-more] summary').click();
  await expect(wayIn).toBeVisible();
  await wayIn.click();
  await expect(stranger.page).toHaveURL(/\/request-proof$/);
  await shot(stranger.page, 'request-form-en-phone');
  await stranger.page.goto('/request-proof?lang=ja');
  await expect(stranger.page.locator('h1')).toHaveText('証明を依頼する');
  await shot(stranger.page, 'request-form-ja-phone');

  expectNoErrors(examinerErrors);
  expectNoErrors(holderErrors);
  expectNoErrors(strangerErrors);
  expectNoErrors(namedErrors);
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
