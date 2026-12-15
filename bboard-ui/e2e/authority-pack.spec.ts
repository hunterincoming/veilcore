// The pack for the authority (veilcore/authority-pack.ts), in the built site against the stand-in
// registry with Midnight out of reach: a source plant record with a variety registration number,
// a grow batch about it, two harvest lots about the batch and a lab report about one of them, all
// sealed on screen. The pack is made in Spanish for a chosen period:
//   - the lot with no chromatography report is the gap at the top, on screen, and never printed;
//   - the plant counts are the ones the officer typed, the batch's sums shown only as a hint;
//   - the header says it is not an official form, every printed page has a running footer;
//   - the signature covers only the association's own figures and words;
//   - each record has its check link, whole, with the record ID and proof code only, and a QR
//     code; the lab report's opens, in Spanish, as a stranger sees it: a document, not a plant;
//   - with the sealed details chosen, the lab report's link is the document check, and opens;
//   - the dates: the document date and the date on the network, in Argentina's time, and a
//     date on the network later than the document date is flagged; the date is VeilCore's
//     registry's report, said so, never "checked";
//   - the officer is told which sealed files to attach;
//   - the number of linked patients is in no request made after it was typed;
//   - the production record shows each lot's weights and a discard from the batch (in the period
//     by the date discarded), and the period's totals, on paper, as VeilCore's sums; the same in
//     English, and neither runs off a 390 px phone screen.
// Set E2E_SHOTS to a folder to keep a screenshot of the pack and an A4 PDF of it.
// All files and records are test data.
// SPDX-License-Identifier: Apache-2.0
import { createHash, randomBytes } from 'node:crypto';
import path from 'node:path';
import { expect, test, type Page, type Route } from '@playwright/test';
import { buildBatch, canonicalise } from 'veilcore-records';
import {
  REAL_REGISTRY,
  expectNoErrors,
  holdVaultKey,
  isolate,
  json,
  newVaultKey,
  plainRowRefusal,
  sealedRecordRow,
  watch,
  type Handler,
  standaloneNumber,
} from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

type Row = Record<string, unknown> & { id: string };
const HOLDER = randomBytes(32).toString('hex');
const VAULT = newVaultKey();
const SOURCE_ID = `VEIL-${randomBytes(8).toString('hex').toUpperCase()}`;
const SOURCE_NAME = 'Clone line 7 (pack test)';
// A number in the strict granted shape (origin-notes.ts grantedNumber): anything more shows as the association's words.
const REGISTRATION = 'INASE RNC 12345';
const HELD_BY = 'E2E association (test data)';
// Typed as an Argentine writes it: the dot groups thousands.
const PATIENTS = '1.379';
const file = (what: string) => Buffer.from(`${what} (test data) ${Date.now()} ${randomBytes(4).toString('hex')}\n`);

/** The source record: a plant record this holder already has, its registration number sealed in its notes. */
const sourceRow = (): Row => {
  const committed = {
    breedingMethod: '',
    bredBy: HELD_BY,
    dateCreated: '2026-01-01',
    // Sealed after the plant form started writing registration lines (authority-pack.ts).
    loggedAt: Date.now(),
    nonce: randomBytes(16).toString('hex'),
    notes: `Variety registration: ${REGISTRATION}\n\nMother room.`,
    parents: [],
    photoFingerprints: [],
    refId: '',
    strainName: SOURCE_NAME,
  };
  const recordFingerprint = createHash('sha256').update(canonicalise(committed)).digest('hex');
  return sealedRecordRow({ id: SOURCE_ID, ...committed, recordFingerprint }, VAULT) as Row;
};

/**
 * The titles of a PDF's outline (Chromium writes one per heading with `outline: true`), as text:
 * UTF-16 hex strings and plain literal strings. Enough to see which parts are in the PDF.
 */
const pdfHeadings = (pdf: Buffer): string[] =>
  [...pdf.toString('latin1').matchAll(/\/Title\s*(<[0-9A-Fa-f]+>|\((?:\\.|[^\\)])*\))/g)].map(([, t]) => {
    if (t.startsWith('(')) return t.slice(1, -1).replace(/\\(.)/g, '$1');
    const hex = t.slice(1, -1).replace(/^FEFF/i, '');
    return Buffer.from(hex, 'hex').swap16().toString('utf16le');
  });

/** Pick one record in "What it’s about" (a batch's "Grown from", a lot's "From grow batch") on the sealing screen. */
const pickAbout = async (page: Page, name: RegExp) => {
  await page.getByLabel(/(What it’s about|Grown from|From grow batch|Lots it came from) \(optional\)/).click();
  await page.getByRole('option', { name }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
};

/** Seal what is on the form, and give the new record's ID from its page's address. */
const seal = async (page: Page): Promise<string> => {
  await page.getByRole('button', { name: 'Seal it' }).click();
  await expect(page.locator('[data-document-page]')).toBeVisible({ timeout: 30_000 });
  const id = decodeURIComponent(new URL(page.url()).pathname.split('/').pop() ?? '');
  expect(id).toMatch(/^VEIL-[0-9A-F]+$/);
  return id;
};

const chainRecord = async (
  page: Page,
  kind: 'grow-batch' | 'harvest-lot',
  o: {
    ref: string;
    date: string;
    numbers: string[];
    about: RegExp;
    /** Under the form's optional fold: a batch's plan version, a lot's harvest date and product form. */
    plan?: string;
    harvested?: string;
    form?: string;
  },
): Promise<string> => {
  await page.goto('/documents/new?lang=en');
  await page.locator(`[data-chain-start-kind="${kind}"]`).click();
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: `${o.ref}.txt`, mimeType: 'text/plain', buffer: file(`${kind} ${o.ref}`) });
  const numbers = page.locator('[data-chain-numbers]');
  for (const [i, v] of o.numbers.entries()) await numbers.locator(`input[data-slot="${i}"]`).fill(v);
  await page.getByLabel(kind === 'grow-batch' ? 'Batch ID' : 'Lot ID').fill(o.ref);
  await page.locator('input[type=date]').fill(o.date);
  if (o.plan || o.harvested || o.form) {
    await page.locator('[data-chain-more-toggle]').click();
    if (o.plan) await page.locator('input[data-chain-plan]').fill(o.plan);
    if (o.harvested) await page.locator('input[data-chain-harvested]').fill(o.harvested);
    if (o.form) {
      await page.getByRole('combobox', { name: 'Product form' }).click();
      await page.getByRole('option', { name: o.form, exact: true }).click();
    }
  }
  await pickAbout(page, o.about);
  await page.getByLabel('Held by').fill(HELD_BY);
  return seal(page);
};

test('a pack for the authority in Spanish: the missing chromatography first, and each record’s check link', async ({
  page,
  browser,
}) => {
  test.setTimeout(300_000);
  const errors = watch(page);
  await page.addInitScript((holder) => {
    localStorage.setItem('veilcore.holder.v1', holder);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, HOLDER);
  await holdVaultKey(page, VAULT);
  const rows: Row[] = [sourceRow()];
  const documentIds = new Set<string>();
  const handlers: Record<string, Handler> = {
    'GET /api/records': (route) => json(route, 200, rows),
    'PUT /api/records': (route, _url, body) => {
      const refusal = plainRowRefusal(body);
      if (refusal) return json(route, 400, { error: refusal });
      for (const r of body as Row[]) {
        const at = rows.findIndex((x) => x.id === r.id);
        if (at >= 0) rows[at] = r;
        else rows.push(r);
      }
      return json(route, 200, { ok: true });
    },
    'PUT /api/records/dating': (route, _url, body) =>
      json(route, 200, { ok: true, dated: (body as Row[]).map((r) => r.id) }),
    'GET /api/licenses': (route) => json(route, 200, []),
    'PUT /api/licenses': (route) => json(route, 200, { ok: true }),
    'GET /api/disclosures': (route) => json(route, 200, []),
    'GET /transfers/sent': (route) => json(route, 200, { transfers: [] }),
    // The public check page for a record ID: the registry says which proof code it holds for it,
    // and that a document is one (as the registry does: subjectKind).
    'GET /verify/:record': (route: Route, url: URL) => {
      const id = decodeURIComponent(url.pathname.split('/')[2] ?? '');
      const r = rows.find((x) => x.id === id);
      if (!r) return json(route, 404, { found: false });
      return json(route, 200, {
        found: true,
        id,
        recordFingerprint: r.recordFingerprint,
        keyBound: false,
        disclosed: [],
        ...(documentIds.has(id) ? { subjectKind: 'document' } : {}),
      });
    },
  };
  await isolate(page, handlers);
  // Every proof code is in a batch the registry reports on Midnight (a test network). The site
  // does try to look each anchor up on Midnight, but this test refuses every request outside the
  // site and the stand-in registry, so no date is checked: the pack must say it is the registry's word.
  const proofRoute = async (route: Route) => {
    const fp = decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop() ?? '');
    const batch = await buildBatch([fp], 'B-20261118-9ACC');
    const anchor = {
      chain: 'midnight',
      network: 'preview',
      contractAddress: '7a'.repeat(32),
      txHash: 'c3'.repeat(32),
      blockHeight: 4243,
      anchoredAt: '2026-11-18T15:00:00.000Z',
    };
    return json(route, 200, { ...batch.proofs[fp], anchor, anchors: [{ kind: 'ledger', ...anchor }] });
  };
  await page.route('**/proof/*', proofRoute);

  // The production chain, sealed on screen: a batch about the source, two lots about the batch,
  // and a lab report about the first lot only.
  await page.goto('/records?lang=en');
  await expect(page.getByText(SOURCE_NAME).first()).toBeVisible({ timeout: 30_000 });
  const batchId = await chainRecord(page, 'grow-batch', {
    ref: 'B-0042',
    date: '2026-06-02',
    // Typed with their units: this browser is set to US English, which starts in sq ft and lb.
    numbers: ['120', '80', '12.50 m²'],
    about: /Clone line 7/,
    plan: 'PC-2026 v3',
  });
  const lotWithReport = await chainRecord(page, 'harvest-lot', {
    ref: 'L-0007',
    date: '2026-09-10',
    numbers: ['118', '51200 g', '10400 g'],
    about: /Grow batch B-0042/,
    harvested: '2026-09-08',
    form: 'Dried flower',
  });
  const lotWithout = await chainRecord(page, 'harvest-lot', {
    ref: 'L-0008',
    date: '2026-10-01',
    numbers: ['40', '17000 g', '3500 g'],
    about: /Grow batch B-0042/,
  });
  await page.goto('/documents/new?lang=en');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'coa L-0007.pdf', mimeType: 'application/pdf', buffer: file('COA for lot L-0007') });
  await page.getByLabel('Title').fill('COA for lot L-0007');
  await page.getByLabel('Type').click();
  await page.getByRole('option', { name: 'Lab report' }).click();
  await pickAbout(page, /Harvest lot L-0007/);
  await page.getByLabel('Held by').fill(HELD_BY);
  const reportId = await seal(page);
  // Plants discarded from the batch: discarded in August, sealed now.
  await page.goto(`/documents/new?for=discard&about=${encodeURIComponent(batchId)}&lang=en`);
  await expect(page.locator('[data-discard-guide]')).toBeVisible({ timeout: 30_000 });
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'discard B-0042.txt', mimeType: 'text/plain', buffer: file('discard from B-0042') });
  await page.locator('[data-discard-numbers] input[data-slot="0"]').fill('2');
  await page.locator('[data-discard-numbers] input[data-slot="1"]').fill('450 g');
  await page.locator('input[data-discard-date]').fill('2026-08-01');
  await page.locator('input[data-discard-reason]').fill('Mould (test data)');
  await page.locator('[data-discard-material]').getByRole('combobox').click();
  await page.getByRole('option', { name: 'Whole plants', exact: true }).click();
  await page.getByLabel('Held by').fill(HELD_BY);
  const discardId = await seal(page);
  for (const id of [batchId, lotWithReport, lotWithout, reportId, discardId]) documentIds.add(id);

  // Home offers the pack once there is a chain to make it from: in English, under More, without
  // naming Argentina's authorities.
  await page.goto('/records?lang=en');
  await expect(page.locator('[data-pack-link]')).toBeHidden();
  await page.getByRole('button', { name: 'More' }).click();
  await expect(page.locator('[data-pack-link]')).toBeVisible();
  await expect(page.locator('[data-pack-link]')).toHaveText('Pack for an authority');
  // In Spanish on a device not set to Argentina (this browser), still under Más, with its plain label.
  await page.goto('/records?lang=es');
  await expect(page.locator('[data-pack-link]')).toBeHidden();
  await page.getByRole('button', { name: 'Más' }).click();
  await expect(page.locator('[data-pack-link]')).toHaveText('Documentación para una autoridad');
  await page.locator('[data-pack-link]').click();
  await expect(
    page.getByRole('heading', { name: 'Documentación de respaldo para REPROCANN / SEDRONAR' }),
  ).toBeVisible();

  // The form, in Spanish, for May to November.
  await page.getByLabel('Otras fechas').check();
  await page.locator('[data-period-from]').fill('2026-05-19');
  await page.locator('[data-period-to]').fill('2026-11-18');
  // The batch's sums are a hint beside the boxes, never put in them.
  await expect(page.locator('[data-pack-sum="plants"]')).toHaveText(
    'Sus lotes de cultivo con fecha del documento en este período suman 120 plantas (lotes con este recuento: 1 de 1).',
  );
  await expect(page.locator('[data-pack-sum="inFlower"]')).toContainText('Suman 80 plantas en floración');
  await expect(page.locator('[data-pack-plants]')).toHaveValue('');
  await page.locator('[data-pack-plants]').fill('118');
  await page.locator('[data-pack-in-flower]').fill('76');
  // Short labels, so none is cut off; "printed on the pack" underneath.
  await page.getByLabel('Nombre de la asociación').fill('Asociación de prueba (test data)');
  await expect(page.getByText('Se imprime en la documentación.').first()).toBeVisible();
  // Links with the record ID and proof code only, unless the officer chooses otherwise.
  await expect(page.getByLabel('Solo ID y código de prueba (recomendado)')).toBeChecked();
  await expect(page.locator('[data-pack-links-plain]')).toBeVisible();
  await expect(page.locator('[data-pack-links-warn]')).toHaveCount(0);

  if (process.env.E2E_SHOTS)
    await page.screenshot({ path: path.join(process.env.E2E_SHOTS, 'pack-form-390.png'), fullPage: true });

  // From the moment the patient count is typed, every request is recorded.
  const sent: string[] = [];
  page.on('request', (r) => sent.push(`${r.method()} ${r.url()}\n${r.postData() ?? ''}`));
  await page.locator('[data-pack-patients]').fill(PATIENTS);
  await page.locator('[data-pack-make]').click();
  const pack = page.locator('[data-authority-pack]');
  await expect(pack).toBeVisible({ timeout: 60_000 });
  await expect(pack).toHaveAttribute('data-pack-lang', 'es');
  await expect(pack.locator('h1')).toHaveText(
    'Material de respaldo para el informe semestral y el registro de producción',
  );
  await expect(pack.locator('[data-pack-not-form]')).toHaveText('No es un formulario oficial.');
  // A running footer on every printed page: the period and "página X de Y".
  const pageCss = (await pack.locator('style[data-pack-page]').textContent()) ?? '';
  expect(pageCss).toContain('@bottom-left');
  expect(pageCss).toContain('"Asociación de prueba (test data) · Período: del 19/05/2026 al 18/11/2026"');
  expect(pageCss).toMatch(/"página " counter\(page\) " de " counter\(pages\)/);
  await expect(pack.locator('[data-pack-doc-period]')).toHaveText('Período: del 19/05/2026 al 18/11/2026');
  await expect(pack.locator('[data-pack-rules]')).toContainText(
    'Facultades delegadas en la SEDRONAR por la Res. MS 376/2026, art. 17.',
  );
  await expect(pack.locator('[data-pack-not-covered]')).toContainText('No cubre: la nómina de usuarios');

  // The gaps, on screen: the lot with no report is named, the one with a report isn't.
  const gaps = pack.locator('[data-pack-gaps]');
  await expect(gaps.locator('h2')).toHaveText('Lista interna antes de enviar (no se imprime)');
  await expect(gaps).toHaveAttribute('data-pack-gaps', 'some');
  await expect(gaps.locator('[data-gap="chromatography"]')).toHaveText([
    'Lote L-0008: falta el informe cromatográfico.',
  ]);
  await expect(gaps).not.toContainText('L-0007');
  await expect(gaps.locator('[data-gap="registration"]')).toHaveCount(0);
  await expect(gaps.locator('[data-gap="patients"]')).toHaveCount(0);
  // Dated only by the registry's word here (no indexer): counted as not checked, and said so.
  await expect(gaps.locator('[data-gap="unchecked"]')).toContainText(
    'no comprobadas en la red principal de Midnight por este navegador',
  );
  expect(await gaps.locator('li').first().getAttribute('data-gap')).toBe('chromatography');
  // Every batch's and lot's date on Midnight is weeks after its document date: counted for the
  // officer (the source plant is never flagged).
  // The discard too, measured from the date discarded (August), not from the day it was sealed.
  await expect(gaps.locator('[data-gap="netLater"]')).toContainText('4 registros VeilCore');
  // Never printed: in print, the list is gone, and so is every other shortfall: the lot with no
  // report is not on paper at all. The rest of the pack is there.
  await page.emulateMedia({ media: 'print' });
  await expect(gaps).toBeHidden();
  await expect(pack.locator(`[data-lot="${lotWithout}"]`)).toBeHidden();
  await expect(pack.locator(`[data-lot="${lotWithReport}"]`)).toBeVisible();
  // The discard and the period's totals are on paper.
  await expect(pack.locator(`[data-production="${discardId}"]`)).toBeVisible();
  await expect(pack.locator('[data-pack-totals]')).toBeVisible();
  const onPaper = await pack.innerText();
  for (const w of ['No hay ningún informe cromatográfico', 'falta el informe', 'Lista interna', 'No indicado'])
    expect(onPaper, w).not.toContain(w);
  await page.emulateMedia({ media: 'screen' });

  // The parts.
  await expect(pack.locator(`[data-variety="${SOURCE_ID}"] [data-registration]`)).toHaveText(REGISTRATION);
  await expect(pack.locator('[data-pack-plants-total]')).toHaveText('118');
  await expect(pack.locator('[data-pack-plants-flower]')).toHaveText('76');
  await expect(pack.locator('[data-pack-sums]')).toContainText(
    'Cálculo de VeilCore, solo como referencia: los lotes de cultivo impresos en esta documentación suman 120 plantas y 80 en floración.',
  );
  // Grouped as in Argentina.
  await expect(pack.locator('[data-pack-patients]')).toHaveText('1.379');
  await expect(pack.locator(`[data-production="${batchId}"]`)).toContainText('120 plantas, 80 en floración');
  // The details that are not counts, from the start of each record's notes, in the pack's language.
  await expect(pack.locator(`[data-production="${batchId}"] [data-pack-detail]`)).toHaveText([
    'Plan de cultivo: PC-2026 v3',
  ]);
  await expect(pack.locator(`[data-production="${lotWithReport}"] [data-pack-detail]`)).toHaveText([
    'Fecha de cosecha declarada: 08/09/2026',
    'Forma del producto: Flor seca',
  ]);
  await expect(pack.locator(`[data-production="${lotWithout}"] [data-pack-detail]`)).toHaveCount(0);
  // Each lot's numbers as sealed, weights included; the discard with its date and what it was.
  await expect(pack.locator(`[data-production="${lotWithReport}"]`)).toContainText(
    '118 plantas cosechadas, 51.200 g en fresco, 10.400 g en seco',
  );
  const discardRow = pack.locator(`[data-production="${discardId}"]`);
  await expect(discardRow).toHaveAttribute('data-role', 'discard');
  await expect(discardRow).toContainText('Descarte');
  await expect(discardRow).toContainText('2 plantas descartadas, 450 g descartados');
  await expect(discardRow.locator('[data-pack-detail]')).toHaveText([
    'Fecha del descarte declarada: 01/08/2026',
    'Material descartado: Plantas enteras',
  ]);
  await expect(discardRow).not.toContainText('Mould');
  await expect(discardRow).toContainText('posterior a la fecha del descarte');
  // The period's totals, over what is on paper: VeilCore's sums, not the association's figures.
  const totals = pack.locator('[data-pack-totals]');
  await expect(totals.locator('h3')).toHaveText('Totales del período');
  await expect(totals.locator('[data-pack-total="batches"] td')).toHaveText('1');
  await expect(totals.locator('[data-pack-total="plants"] td')).toHaveText('120');
  await expect(totals.locator('[data-pack-total="lots"] td')).toHaveText('2');
  await expect(totals.locator('[data-pack-total="harvested"] td')).toHaveText('158');
  await expect(totals.locator('[data-pack-total="wet"] td')).toHaveText('68.200 g');
  await expect(totals.locator('[data-pack-total="dry"] td')).toHaveText('13.900 g');
  await expect(totals.locator('[data-pack-total="discards"] td')).toHaveText('1');
  await expect(totals.locator('[data-pack-total="plantsDiscarded"] td')).toHaveText('2');
  await expect(totals.locator('[data-pack-total="gramsDiscarded"] td')).toHaveText('450 g');
  await expect(totals.locator('[data-pack-totals-note]')).toContainText('no es un inventario');
  // The counting rule, said on the page: a part or a combined lot is never added again.
  await expect(totals.locator('[data-pack-totals-rule]')).toContainText('cuentan solo los lotes de cosecha originales');

  // The A4 PDF, on every run: it has pages, and the production record and its totals are in it
  // (read from the PDF's outline of headings).
  await page.emulateMedia({ media: 'print' });
  const a4 = await page.pdf({
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
    outline: true,
    tagged: true,
  });
  await page.emulateMedia({ media: 'screen' });
  expect(a4.subarray(0, 5).toString()).toBe('%PDF-');
  expect((a4.toString('latin1').match(/\/Type\s*\/Page(?!s)/g) ?? []).length).toBeGreaterThan(0);
  const headings = pdfHeadings(a4);
  expect(headings).toContain('Totales del período');
  expect(headings.some((h) => h.endsWith('Registro de producción'))).toBe(true);
  await expect(pack.locator(`[data-lot="${lotWithReport}"]`)).toHaveAttribute('data-chromatography', 'document');
  await expect(pack.locator(`[data-lot="${lotWithReport}"]`)).toContainText('Documento sellado: «COA for lot L-0007»');
  await expect(pack.locator(`[data-lot="${lotWithout}"]`)).toHaveAttribute('data-chromatography', 'missing');
  await expect(pack.locator('[data-pack-footer]')).toContainText(
    'VeilCore no está vinculado con el Ministerio de Salud, el REPROCANN ni la SEDRONAR',
  );
  // What the signature covers, just above the signature lines.
  await expect(pack.locator('[data-pack-sign-scope]')).toContainText(
    'Con esta firma, la asociación declara, bajo su responsabilidad,',
  );
  await expect(pack.locator('[data-pack-sign] > div')).toHaveText([
    'Firma',
    'Aclaración',
    'Carácter (representante legal / Responsable Técnico)',
    'Fecha',
  ]);
  // "Registro" never alone for one of ours.
  await expect(pack).not.toContainText('No figura en el registro');

  // Each record: its proof code, its check link whole (the record ID and proof code, nothing
  // after a #), its QR code of that link, and its date as the registry's report.
  for (const id of [SOURCE_ID, batchId, lotWithReport, lotWithout, reportId, discardId]) {
    const link = pack.locator(`[data-pack-item="${id}"] a[data-check-link]`);
    await expect(link).toHaveCount(1);
    const href = (await link.getAttribute('href')) ?? '';
    expect(href).toMatch(new RegExp(`/verify/${id}\\?lang=es&fp=[0-9a-f]{64}$`));
    await expect(link).toHaveText(href);
    await expect(pack.locator(`[data-pack-item="${id}"] [data-pack-qr="${href}"] svg`)).toHaveCount(1);
  }
  const reportItem = pack.locator(`[data-pack-item="${reportId}"]`);
  // On paper a link can't be clicked: the QR code, or where to type the ID instead.
  await expect(reportItem.locator('[data-on-paper]')).toHaveText(
    `En papel: escanee el código QR, o abra 127.0.0.1:${process.env.E2E_PORT ?? 4317}/verify e ingrese el ID VeilCore ${reportId} y el código de prueba de arriba.`,
  );
  // Two dates, never one word for both, in Argentina's time; the later one flagged.
  const batchItem = pack.locator(`[data-pack-item="${batchId}"]`);
  await expect(batchItem.locator('[data-date-written]')).toHaveText('Fecha del documento: 02/06/2026');
  await expect(batchItem.locator('[data-date-net]')).toHaveText(
    'Fecha en Midnight: 18/11/2026 12:00 (hora de Argentina, UTC−3), según informa el servidor de registros de VeilCore',
  );
  // Months after its document date: a boxed warning.
  await expect(batchItem.locator('[data-date-flag="muchLater"]')).toContainText(
    'La fecha en Midnight es posterior a la fecha del documento',
  );
  await expect(pack.locator(`[data-pack-item="${SOURCE_ID}"] [data-date-written]`)).toContainText(
    'Fecha indicada por la asociación',
  );
  await expect(pack).not.toContainText('fechado');
  // A link shows a date, not whose record it is.
  await expect(pack.locator('[data-pack-no-owner]')).toContainText('No muestra quién lo tiene');
  // The sealed files to attach: in the pack, and said to the officer on screen. Their names (which
  // can carry a person's name) are on screen only, unless the officer chose the sealed details.
  await expect(pack.locator('[data-pack-section="files"]')).toContainText('B-0042.txt');
  await page.emulateMedia({ media: 'print' });
  await expect(pack.locator('[data-pack-file-name]').first()).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await expect(page.locator('[data-pack-attach]')).toContainText('coa L-0007.pdf');
  await expect(reportItem.locator('[data-date-lines]')).toContainText(
    'según informa el servidor de registros de VeilCore. No comprobado por este navegador',
  );
  await expect(reportItem.locator('[data-date-lines]')).toContainText('Una red de pruebas');
  await expect(pack).not.toContainText('comprobado por este navegador al armar la documentación');
  const reportLink = (await reportItem.locator('a[data-check-link]').getAttribute('href')) ?? '';

  // Nothing sent after the patient count was typed carries it as a value (digits inside a hash,
  // a key or an ID aside).
  expect(sent.length).toBeGreaterThan(0);
  for (const s of sent) {
    expect(s, s).not.toMatch(standaloneNumber(PATIENTS));
    expect(s, s).not.toMatch(standaloneNumber('1379'));
  }

  const shots = process.env.E2E_SHOTS;
  if (shots) {
    await page.setViewportSize({ width: 900, height: 1200 });
    await pack.screenshot({ path: path.join(shots, 'pack-screen-900.png') });
    await page.setViewportSize({ width: 390, height: 844 });
    await pack.screenshot({ path: path.join(shots, 'pack-screen-390.png') });
    await pack
      .locator('[data-pack-section="production"]')
      .screenshot({ path: path.join(shots, 'pack-totals-390-es.png') });
    await page.emulateMedia({ media: 'print' });
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.screenshot({ path: path.join(shots, 'pack-print-794.png'), fullPage: true });
    await page.pdf({
      path: path.join(shots, 'pack.pdf'),
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
    });
    await page.emulateMedia({ media: 'screen' });
  }

  // The lab report's link (or its QR code), opened as the person it is sent to, in a browser of
  // their own: in Spanish, a document, never a plant's "not shared by the holder" lines; and the
  // way to the document check.
  const site = `http://127.0.0.1:${process.env.E2E_PORT ?? 4317}`;
  const strangers = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const stranger = await strangers.newPage();
  await isolate(stranger, handlers);
  await stranger.route('**/proof/*', proofRoute);
  await stranger.goto(`${site}${reportLink.replace(/^https?:\/\/[^/]+/, '')}`);
  await expect(stranger.locator('[data-verify-document]')).toContainText('Este registro VeilCore es un documento', {
    timeout: 30_000,
  });
  await expect(stranger.getByText('No compartido por el titular')).toHaveCount(0);
  await expect(stranger.locator('[data-verify-document-check]')).toHaveAttribute('href', '/check-document');

  // With the sealed details chosen, the lab report's link is the document check, and the form
  // says what whoever opens the PDF will see.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel('Con los datos sellados de cada registro').check();
  await expect(page.locator('[data-pack-links-warn]')).toContainText('incluido el lugar de cultivo');
  await page.locator('[data-pack-make]').click();
  await expect(pack.locator('[data-pack-links-kind="details"]')).toBeVisible({ timeout: 60_000 });
  const detailsLink = (await reportItem.locator('a[data-check-link]').getAttribute('href')) ?? '';
  expect(detailsLink).toMatch(/\/check-document\?lang=es#d=[A-Za-z0-9_-]+$/);
  // Its QR code is still the short link.
  await expect(reportItem.locator(`[data-pack-qr="${reportLink}"]`)).toHaveCount(1);
  await stranger.goto(`${site}${detailsLink.replace(/^https?:\/\/[^/]+/, '')}`);
  await expect(stranger.getByRole('heading', { name: 'Comprobar un documento' })).toBeVisible();
  // The page tried Midnight and every request out was refused: unreachable, and it says so.
  const notConfirmed = stranger.locator('[data-document-not-confirmed]');
  await expect(notConfirmed).toHaveAttribute('data-document-not-confirmed', 'unreachable');
  await expect(notConfirmed).toHaveText(
    'El servidor de registros de VeilCore da esta fecha, pero esta página no pudo confirmarla en Midnight en este momento. Vuelva a intentarlo en unos minutos antes de confiar en ella.',
  );
  await expect(stranger.locator('[data-document-not-dated]')).toHaveCount(0);
  await strangers.close();

  // The same pack in English on a phone: the totals in English, nothing wider than the screen, on
  // screen or on paper.
  await page.setViewportSize({ width: 390, height: 844 });
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  // The Spanish pack first.
  await expect(totals.locator('h3')).toHaveText('Totales del período');
  expect(await fits()).toBe(true);
  await page.emulateMedia({ media: 'print' });
  expect(await fits()).toBe(true);
  if (shots) await page.screenshot({ path: path.join(shots, 'pack-print-390-es.png'), fullPage: true });
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('combobox', { name: 'Idioma de la documentación' }).click();
  await page.getByRole('option', { name: 'English' }).click();
  await page.locator('[data-pack-make]').click();
  await expect(pack).toHaveAttribute('data-pack-lang', 'en', { timeout: 60_000 });
  await expect(pack.locator(`[data-production="${lotWithReport}"]`)).toContainText(
    // English follows the browser's own number format (translate.ts num).
    /118 plants harvested, 51,?200 g fresh, 10,?400 g dry/,
  );
  await expect(pack.locator(`[data-production="${discardId}"]`)).toContainText('2 plants discarded, 450 g discarded');
  await expect(totals.locator('h3')).toHaveText('Totals for the period');
  await expect(totals.locator('[data-pack-total="dry"] th')).toHaveText('Dry weight');
  await expect(totals.locator('[data-pack-total="dry"] td')).toHaveText(/^13,?900 g$/);
  expect(await fits()).toBe(true);
  if (shots) await totals.screenshot({ path: path.join(shots, 'pack-totals-390-en.png') });
  await page.emulateMedia({ media: 'print' });
  await expect(totals).toBeVisible();
  expect(await fits()).toBe(true);
  if (shots) await page.screenshot({ path: path.join(shots, 'pack-print-390-en.png'), fullPage: true });
  await page.emulateMedia({ media: 'screen' });

  // Once a pack has been made here, Home offers it by name.
  await page.goto('/records?lang=es');
  await expect(page.locator('[data-pack-link]')).toHaveText('Documentación de respaldo para REPROCANN / SEDRONAR');
  expectNoErrors(errors);
});
