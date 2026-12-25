// No record page is busier than it was before "Show someone" became the next step (#431): the same
// record, in the same state, never shows more to tap or more words than main did at f4e41f9f, at
// phone size in all five languages. The step says a thing once; the list under it doesn't repeat it.
//
// complexity-budget.spec.ts measures this page in one state only (the backup is next). The states
// here are the ones after it. BUSY_REPORT=1 measures every state, prints each number and fails
// nothing: that is how the numbers in BEFORE were read off main, and how to compare a new change.
// SPDX-License-Identifier: Apache-2.0
import { createHash, randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { generateKeypair, signAttestation, signRetraction } from 'veilcore-records';
import {
  REAL_REGISTRY,
  holdVaultKey,
  isolate,
  json,
  newVaultKey,
  openRecordRow,
  plainRowRefusal,
  sealedRecordRow,
  startPlant,
  type Handler,
} from './helpers';
import { measureScreen } from './measure-screen';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');
test.use({ deviceScaleFactor: 1, actionTimeout: 30_000 });

const LANGS = ['en', 'de', 'es', 'fr', 'ja'] as const;
const REPORT = process.env.BUSY_REPORT === '1';
type Kind = 'plant' | 'animal' | 'strain';

/** What main showed (f4e41f9f): things to tap, then words in en, de, es, fr and ja. */
const BEFORE: Record<string, readonly [number, readonly [number, number, number, number, number]]> = {
  'animal: link made, no report, no stamp': [13, [187, 185, 209, 203, 179]],
  'animal: link made, report saved, no stamp': [14, [282, 278, 311, 305, 283]],
  'animal: link made, report dated, no stamp': [14, [213, 211, 235, 235, 212]],
  'animal: link made, report dated, lab receipt signed, no stamp': [14, [219, 217, 242, 242, 215]],
  'plant: link made, no report, no stamp': [13, [186, 184, 206, 203, 175]],
  'plant: link made, no report, stamp': [15, [224, 225, 251, 239, 216]],
  'plant: link made, report saved, no stamp': [14, [281, 277, 309, 305, 279]],
  'plant: link made, report saved, stamp': [16, [298, 300, 323, 320, 307]],
  'plant: link made, report saved, lab receipt signed, no stamp': [14, [287, 283, 316, 312, 282]],
  'plant: link made, report dated, no stamp': [14, [212, 210, 233, 235, 208]],
  'plant: link made, report dated, stamp': [15, [197, 205, 218, 218, 193]],
  'plant: link made, report dated, lab receipt signed, no stamp': [14, [218, 216, 240, 242, 210]],
  'strain: link made, no report, no stamp': [12, [175, 174, 198, 193, 167]],
  'strain: link made, report saved, no stamp': [13, [270, 267, 301, 295, 271]],
  'strain: link made, report dated, lab receipt signed, no stamp': [13, [207, 206, 232, 232, 202]],
};

type Row = { id: string } & Record<string, unknown>;

const FILE = Buffer.from('Practice DNA report (test data)\n');
const SHA = createHash('sha256').update(FILE).digest('hex');
const TRANSFER = 'TR-E2E0000000000001';
const RECEIPT = 'att_busy_receipt_e2e';

const logIt = async (page: Page, kind: Kind) => {
  await page.goto('/new');
  if (kind === 'plant') {
    await startPlant(page);
    await page.getByLabel(/Plant or line name/).fill('Blue Dream (test data)');
    await page.getByLabel(/Bred by/).fill('E2E');
  } else if (kind === 'animal') {
    await page.locator('[data-start="animal"]').click();
    await page.getByLabel('Animal’s name').fill('Practice Cow (test data)');
    await page.getByLabel('Individual ID', { exact: true }).fill('0000000017');
    await page.getByLabel(/^ID scheme/).fill('Japan cattle ID (10 digits)');
    await page.getByLabel(/^Species/).fill('Cattle (Bos taurus)');
    await page.getByLabel(/^Breeder or holder/).fill('E2E');
  } else {
    await page.getByRole('button', { name: /Microbes and cell lines/ }).click();
    await page.getByLabel('Strain name').fill('Practice Yeast (test data)');
    await page.getByLabel('What kind').click();
    await page.getByRole('option', { name: 'Yeast', exact: true }).click();
    await page.getByLabel(/^Species/).fill('Saccharomyces cerevisiae');
    await page.getByLabel(/^Made or isolated by/).fill('E2E');
  }
  await page.getByRole('button', { name: /Next: check it/ }).click();
  await page.getByRole('button', { name: /Seal it/ }).click();
  // The network is blocked on purpose: the key's date stamp doesn't land by itself.
  await page.getByRole('button', { name: /Go on without waiting/ }).click({ timeout: 90_000 });
  await page.getByRole('button', { name: /No report yet: skip/ }).click();
  const id = await page.evaluate(
    () => Object.keys(JSON.parse(localStorage.getItem('veilcore.record-keys.v1') ?? '{}') as object)[0],
  );
  expect(id).toMatch(/^VEIL-/);
  return id;
};

/** One sealed, backed-up record, and switches for the states its page can be in. */
const setUp = async (page: Page, kind: Kind, { saves } = { saves: true }) => {
  const vault = newVaultKey();
  let rows: Row[] = [];
  const grants = new Map<string, Record<string, unknown>>();
  let atts: unknown[] = [];
  let transfers: unknown[] = [];
  let results: unknown[] = [];
  await page.addInitScript((holder) => {
    if (localStorage.getItem('veilcore.holder.v1')) return;
    localStorage.setItem('veilcore.holder.v1', holder);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, randomBytes(32).toString('hex'));
  await holdVaultKey(page, vault);
  const idIn = (url: URL) => decodeURIComponent(url.pathname.split('/')[3]);
  const handlers: Record<string, Handler> = {
    'GET /api/records': (r) => json(r, 200, rows),
    'PUT /api/records/dating': (r, _u, body) => {
      const sent = body as Row[];
      for (const x of sent) if (!rows.some((y) => y.id === x.id)) rows.push({ ...x, bodyPending: true });
      return json(r, 200, { ok: true, dated: sent.map((x) => x.id) });
    },
    'PUT /api/records': (r, _u, body) => {
      if (!saves) return json(r, 503, { error: 'busy' });
      const refusal = plainRowRefusal(body);
      if (refusal) return json(r, 400, { error: refusal });
      const sent = body as Row[];
      rows = [...sent, ...rows.filter((x) => !sent.some((y) => y.id === x.id))];
      return json(r, 200, { ok: true, count: sent.length, integrityCheckedBy: 'holder' });
    },
    'GET /api/disclosures': (r) => json(r, 200, [...grants.values()]),
    'GET /api/records/:record/disclosure': (r, url) =>
      json(r, 200, grants.get(idIn(url)) ?? { show: [], updatedAt: null }),
    'PUT /api/records/:record/disclosure': (r, url, body) => {
      const updatedAt = '2026-12-23T10:00:00.000Z';
      grants.set(idIn(url), { ...(body as object), recordId: idIn(url), updatedAt });
      return json(r, 200, { show: (body as { show: string[] }).show, updatedAt });
    },
    'GET /api/licenses': (r) => json(r, 200, []),
    'PUT /api/licenses': (r) => json(r, 200, { ok: true }),
    'GET /transfers/sent': (r) => json(r, 200, { transfers }),
    [`GET /transfers/${TRANSFER}/results`]: (r) => json(r, 200, { results }),
  };
  await isolate(page, handlers);
  const id = await logIt(page, kind);
  const row = () => rows.find((r) => r.id === id);
  if (saves) await expect.poll(() => !!row() && !row()?.bodyPending).toBe(true);
  const fp = String(row()?.recordFingerprint);
  handlers[`GET /attestations/subject/${fp}`] = (r) => json(r, 200, { attestations: atts, total: atts.length });
  const lab = await generateKeypair();
  const attester = { publicKey: lab.publicKey, displayName: 'E2E Lab' };
  const served = { strength: 'signed', vettedAttester: false, registeredAs: null };
  const report = await signAttestation(
    {
      attestationId: 'att_busy_report_e2e',
      type: 'laboratory-report',
      subjectCommitment: fp,
      attester,
      documentHash: SHA,
      hashAlgorithm: 'sha256',
      issuedAt: '2026-12-20T10:00:00Z',
    },
    lab.privateKey,
  );
  const receipt = await signAttestation(
    {
      attestationId: RECEIPT,
      type: 'chain-of-custody',
      subjectCommitment: fp,
      attester,
      documentHash: 'ab'.repeat(32),
      hashAlgorithm: 'sha256',
      issuedAt: '2026-12-19T10:00:00Z',
    },
    lab.privateKey,
  );
  const takenBack = (reason: 'superseded' | 'issued-in-error') =>
    signRetraction(
      {
        attestationId: report.attestationId,
        attesterPublicKey: lab.publicKey,
        reason,
        retractedAt: '2026-12-21T10:00:00Z',
      },
      lab.privateKey,
    );
  const sent = (more: object) => ({
    id: TRANSFER,
    source_record: id,
    to_handle: 'E2E Lab',
    created_at: 1,
    claimed_at: 2,
    ...more,
  });
  const keysOf = (change: 'stamp' | 'unstamp' | 'backup' | 'no-backup') =>
    page.evaluate(
      ({ change, id }) => {
        const all = JSON.parse(localStorage.getItem('veilcore.record-keys.v1') ?? '{}') as Record<
          string,
          Record<string, unknown>
        >;
        const vault = JSON.parse(localStorage.getItem('veilcore.vault.v1') ?? '{}') as Record<string, unknown>;
        if (change === 'stamp')
          all[id].anchor = {
            identity: 'bb'.repeat(32),
            network: 'preview',
            contractAddress: '0'.repeat(64),
            txId: 'dd'.repeat(32),
            txHash: 'dd'.repeat(32),
            blockHeight: 1,
            anchoredAt: Date.now(),
          };
        if (change === 'unstamp') delete all[id].anchor;
        if (change === 'backup') vault.backedUpAt = Date.now();
        if (change === 'no-backup') delete vault.backedUpAt;
        localStorage.setItem('veilcore.record-keys.v1', JSON.stringify(all));
        localStorage.setItem('veilcore.vault.v1', JSON.stringify(vault));
      },
      { change, id },
    );
  const open = async (lang = 'en') => {
    await page.goto(`/record/${id}?lang=${lang}`);
    await expect(page.locator('main h1').first()).toBeVisible();
    // Every answer the page asked for is in, so what is measured is what stays on screen.
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(400);
  };
  return {
    page,
    id,
    kind,
    open,
    keysOf,
    row,
    share: async () => {
      await open();
      await page
        .getByRole('button', { name: /^Show someone/ })
        .first()
        .click();
      await page.getByRole('button', { name: /Get the link/ }).click();
      await expect(page.getByLabel('The link', { exact: true })).toBeVisible();
    },
    saveReport: async () => {
      await open();
      await page
        .getByRole('button', { name: /^Save a DNA report/ })
        .first()
        .click();
      await page
        .locator('input[type="file"]')
        .setInputFiles({ name: 'Practice DNA report.txt', mimeType: 'text/plain', buffer: FILE });
      await page.getByRole('button', { name: /^Save it to this (plant|animal|strain)$/ }).click();
      await expect(page.getByRole('heading', { name: /DNA report saved to this/ })).toBeVisible();
    },
    dateReport: async () => {
      await open();
      await page
        .getByRole('button', { name: /^Date this DNA report$/ })
        .first()
        .click();
      await expect(page.locator('[data-lab-report-dated]').first()).toBeVisible({ timeout: 60_000 });
      await expect.poll(() => rows.length > 1 && rows.every((r) => !r.bodyPending)).toBe(true);
    },
    lab: async (state: 'none' | 'waiting' | 'receipt' | 'report' | 'withdrawn' | 'replaced') => {
      transfers =
        state === 'waiting' ? [sent({})] : state === 'receipt' ? [sent({ receipt_attestation_id: RECEIPT })] : [];
      results = state === 'waiting' ? [{ id: 'LR-E2E', size: 1000, sha256: 'f'.repeat(64), createdAt: 3 }] : [];
      atts =
        state === 'receipt'
          ? [{ ...receipt, ...served }]
          : state === 'report'
            ? [{ ...report, ...served }]
            : state === 'withdrawn' || state === 'replaced'
              ? [
                  {
                    ...report,
                    ...served,
                    retraction: await takenBack(state === 'replaced' ? 'superseded' : 'issued-in-error'),
                  },
                ]
              : [];
    },
    /** The same record as one that came through a delivery, as a lab or the next holder has it. */
    received: () => {
      const mine = openRecordRow(row() as Row, vault);
      const from = { receivedFrom: 'VEIL-SOURCE00', receivedFromCommitment: 'cd'.repeat(32), transferId: TRANSFER };
      // A later version than this browser has seen, or it would be an older copy.
      rows = [sealedRecordRow({ ...mine, ...from, rev: 1000 }, vault) as Row];
    },
  };
};
const MEASURED = new Set<string>();
type Setup = Awaited<ReturnType<typeof setUp>>;

/** The page in five languages, against what main showed; `said` are things it must say exactly once. */
const measure = async (s: Setup, state: string) => {
  const name = `${s.kind}: ${state}`;
  // Without BUSY_REPORT only the states with numbers in BEFORE are measured (every state takes
  // several minutes); the walk's end checks that none of those was missed.
  if (!REPORT && !BEFORE[name]) return;
  MEASURED.add(name);
  const over: string[] = [];
  for (const [i, lang] of LANGS.entries()) {
    await s.open(lang);
    const m = await measureScreen(s.page, 'main');
    const step = (await s.page.locator('[data-next-step] h2').allInnerTexts()).join('/');
    const buttons = await s.page.locator('main').getByRole('button').allInnerTexts();
    const twice = buttons.map((b) => b.trim()).filter((b, n, all) => b && all.indexOf(b) !== n);
    if (REPORT) {
      console.log(`BUSY|${name}|${lang}|${m.primary}|${m.buttons}|${m.words}|${step}|${twice.join(',')}`);
      if (process.env.E2E_SHOTS)
        await s.page.screenshot({
          path: `${process.env.E2E_SHOTS}/${name.replace(/[^a-z]+/g, '-')}-${lang}.png`,
          fullPage: true,
        });
      continue;
    }
    const was = BEFORE[name];
    if (m.primary > 1) over.push(`${name} (${lang}): ${m.primary} filled buttons`);
    if (m.buttons > was[0]) over.push(`${name} (${lang}): ${m.buttons} things to tap, ${was[0]} before`);
    if (m.words > was[1][i]) over.push(`${name} (${lang}): ${m.words} words, ${was[1][i]} before`);
    if (twice.length) over.push(`${name} (${lang}): said twice: ${twice.join(', ')}`);
  }
  expect(over).toEqual([]);
};

/** With the key date stamp and without it. */
const eachStamp = async (s: Setup, state: string) => {
  for (const stamp of [false, true]) {
    const name = `${state}, ${stamp ? 'stamp' : 'no stamp'}`;
    if (!REPORT && !BEFORE[`${s.kind}: ${name}`]) continue;
    await s.keysOf(stamp ? 'stamp' : 'unstamp');
    await measure(s, name);
  }
};

for (const [kind, shared] of [
  ['plant', true],
  ['plant', false],
  ['animal', true],
  ['strain', true],
] as const) {
  const link = shared ? 'link made' : 'no link';
  const wanted = Object.keys(BEFORE).filter((n) => n.startsWith(`${kind}: ${link}, `));
  if (!REPORT && !wanted.length) continue;
  test(`a record's page is no busier than before (${kind}, ${link})`, async ({ page }) => {
    test.setTimeout(REPORT ? 1_800_000 : 420_000);
    const s = await setUp(page, kind);
    // The report walks a plant through every state, the other kinds through the ones worded for them.
    const every = REPORT && kind === 'plant';
    if (shared) await s.share();
    await eachStamp(s, `${link}, no report`);
    if (every) {
      await s.lab('waiting');
      await eachStamp(s, `${link}, lab report waiting`);
    }
    await s.lab('receipt');
    await eachStamp(s, `${link}, no report, lab receipt signed`);
    await s.lab('none');
    if (every) {
      await s.keysOf('no-backup');
      await eachStamp(s, `${link}, not backed up`);
      await s.keysOf('backup');
      await page.evaluate(() => localStorage.setItem('veilcore.role.v1', 'lab'));
      await eachStamp(s, `${link}, lab-only account`);
      await page.evaluate(() => localStorage.setItem('veilcore.role.v1', 'breeder'));
    }
    await s.saveReport();
    await eachStamp(s, `${link}, report saved`);
    await s.lab('receipt');
    await eachStamp(s, `${link}, report saved, lab receipt signed`);
    if (every) {
      await s.lab('report');
      await eachStamp(s, `${link}, lab's report saved`);
      await s.lab('withdrawn');
      await eachStamp(s, `${link}, report withdrawn`);
      await s.lab('replaced');
      await eachStamp(s, `${link}, report replaced`);
    }
    await s.lab('none');
    await s.dateReport();
    await eachStamp(s, `${link}, report dated`);
    await s.lab('receipt');
    await eachStamp(s, `${link}, report dated, lab receipt signed`);
    if (every) {
      await s.lab('none');
      s.received();
      await eachStamp(s, `${link}, received`);
    }
    expect(
      wanted.filter((n) => !MEASURED.has(n)),
      'every state in BEFORE was measured',
    ).toEqual([]);
  });
}

if (REPORT)
  test('a record not sent yet', async ({ page }) => {
    test.setTimeout(900_000);
    const s = await setUp(page, 'plant', { saves: false });
    await page.evaluate((id) => {
      const all = JSON.parse(localStorage.getItem('veilcore.record-keys.v1') ?? '{}') as Record<string, object>;
      all[id] = { ...all[id], backedUpAt: Date.now() };
      localStorage.setItem('veilcore.record-keys.v1', JSON.stringify(all));
    }, s.id);
    await eachStamp(s, 'not sent');
  });
