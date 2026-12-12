// A signed PDF sealed as a document (docs/firma-digital.md), in the browser against the stand-in
// registry. The PDFs are signed in the test by a made-up chain (src/veilcore/fixtures/firma-test-pki.ts,
// test only). Without its root the site trusts only AC Raíz: "firma electrónica". With its root put
// in the browser (read only by the e2e build): firma digital, green only for a whole file. Either
// way the record and check pages show only what the sealer says until the file is checked again.
// No request carries the PDF. All files and records are test data.
// SPDX-License-Identifier: Apache-2.0
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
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
import { readFile } from 'node:fs/promises';
import { appendUpdate, signedClassicPdf, signedPdf, streamObj, testPki } from '../src/veilcore/fixtures/firma-test-pki';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

type Rec = Record<string, unknown> & { id: string };
const HOLDER = randomBytes(32).toString('hex');
const VAULT = newVaultKey();

const standIn = async (page: Page) => {
  const held: { records: Rec[]; bodies: string[] } = { records: [], bodies: [] };
  await page.addInitScript((holder) => {
    localStorage.setItem('veilcore.holder.v1', holder);
    localStorage.setItem('veilcore.role.v1', 'breeder');
  }, HOLDER);
  await holdVaultKey(page, VAULT);
  page.on('request', (r) => {
    const b = r.postData();
    if (b) held.bodies.push(b);
  });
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
  });
  return held;
};

/** The choice to write the signer's details into the record: there once a signed PDF is picked, unticked. */
const writeSigner = (page: Page) => page.locator('[data-firma-write]').getByRole('checkbox');

const seal = async (page: Page, title: string) => {
  await page.getByLabel('Type').click();
  await page.getByRole('option', { name: /^Lab report/ }).click();
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Held by').fill('E2E association (test data)');
  await page.getByRole('button', { name: 'Seal it' }).click();
  await expect(page).toHaveURL(/\/record\/VEIL-[0-9A-F]+$/);
};

test('firma electrónica: checked when picked, never shown from the notes, checked again on the check page', async ({
  page,
  context,
}) => {
  const errors = watch(page);
  const held = await standIn(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const pki = await testPki();
  const report = Buffer.from(
    await signedPdf(pki.employee, {
      signingTime: new Date(Date.now() - 3600_000),
      certs: [pki.employee.cert, pki.ca.cert],
      body: 'Informe de prueba. ',
    }),
  );
  const changed = Buffer.from(report);
  changed[changed.indexOf('prueba')] = 'P'.charCodeAt(0);

  // 1. Picked to seal: checked here. The test chain is not AC Raíz (no test root in this browser).
  await page.goto('/documents/new');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles([
      { name: 'informe.pdf', mimeType: 'application/pdf', buffer: report },
      { name: 'informe-cambiado.pdf', mimeType: 'application/pdf', buffer: changed },
    ]);
  await expect(page.locator('[data-picked-file]')).toHaveCount(2);
  const line = page.locator('[data-firma-picked] [data-firma="electronic"]');
  // Only the person in the line, as an unchecked certificate says: the organisation is in the details.
  await expect(line).toContainText(
    'Firma electrónica, not firma digital: a certificate nobody has checked says it was signed by Juan Test Gómez.',
  );
  await expect(line).not.toContainText('Gómez, Laboratorio');
  await expect(page.locator('[data-firma="broken"]')).toContainText(
    'informe-cambiado.pdf has a signature that doesn’t match it',
  );
  await line.locator('[data-details-toggle="firma"]').click();
  const details = line.locator('[data-firma-details]');
  await expect(details).toContainText('Signer’s number in the certificate: CUIL 27123456780.');
  await expect(details).toContainText('The certificate also names Laboratorio de Prueba S.A.');
  await expect(details).toContainText('the file carries no list of revoked certificates');
  if (process.env.E2E_SHOTS)
    await page.screenshot({ path: path.join(process.env.E2E_SHOTS, 'firma-picked-en.png'), fullPage: true });
  // The signer is written into the record only if the holder ticks it: offered once, unticked, with what it writes and who reads it.
  await expect(page.locator('[data-firma-write]')).toHaveCount(1);
  await expect(writeSigner(page)).not.toBeChecked();
  await expect(page.locator('[data-firma-write-help]')).toContainText(
    'Adds the signer’s name, CUIL or CUIT and organization, and the certificate’s details, to this record’s notes. Anyone given a check link that includes this record can read them; VeilCore can’t.',
  );
  await writeSigner(page).check();
  await seal(page, 'Informe 7 (test data)');

  // 2. The record's page: what the sealer says, never a signature line.
  const sealed = page.locator('[data-firma-sealed]');
  await expect(sealed).toHaveCount(1);
  await expect(sealed).toContainText('The sealer says their browser found a signature by Juan Test Gómez');
  await expect(sealed).toContainText('Nothing here has checked it.');
  await expect(sealed.locator('[data-firma-line]')).toHaveCount(0);
  await expect(page.locator('[data-document-facts]')).not.toContainText('--- Signature check');

  // 3. The check page, as a stranger: the claim, then the file checked again.
  await page.getByRole('button', { name: 'Copy link: proves you had this file' }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await page.goto(link.replace(/^https?:\/\/[^/]+/, ''));
  const check = page.locator('[data-document-check]');
  await expect(check.locator('[data-firma-sealed]')).toContainText('Pick the file above to check it here yourself.');
  await check
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'sent.pdf', mimeType: 'application/pdf', buffer: report });
  const again = page.locator('[data-firma-again]');
  await expect(again).toHaveAttribute('data-firma-again', 'same');
  await expect(again.locator('[data-firma="electronic"]')).toBeVisible();

  // 4. In Spanish.
  await page.goto(`/check-document?lang=es${link.slice(link.indexOf('#'))}`);
  await expect(page.locator('[data-firma-sealed]')).toContainText(
    'Quien selló dice que su navegador encontró una firma de Juan Test Gómez (firma electrónica',
  );

  const cmsHex = report.toString('latin1').match(/\/Contents <([0-9a-f]{64})/)![1];
  expect(held.bodies.some((b) => b.includes(cmsHex))).toBe(false);
  expectNoErrors(errors);
});

/** Clicks the save button in `line` and returns the bytes the browser saved. */
const saveSigned = async (page: Page, line: ReturnType<Page['locator']>) => {
  const [dl] = await Promise.all([page.waitForEvent('download'), line.locator('[data-firma-save] button').click()]);
  return { name: dl.suggestedFilename(), bytes: await readFile(await dl.path()) };
};

test('firma digital (a test root, put in this browser by the test build only): green only when whole', async ({
  page,
  context,
}) => {
  const errors = watch(page);
  const held = await standIn(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const pki = await testPki();
  // The e2e build reads a test root from here (verify.ts e2eTrust); no other build has that code.
  await page.addInitScript((root) => {
    localStorage.setItem(
      'veilcore.e2e.firma-root',
      JSON.stringify({ root, cuit: '30000000007', name: 'TEST AC (e2e only)' }),
    );
  }, Buffer.from(pki.root.cert).toString('base64'));
  const report = Buffer.from(
    await signedPdf(pki.person, {
      signingTime: new Date(Date.now() - 3600_000),
      certs: [pki.person.cert, pki.ca.cert],
      body: 'Informe firmado. ',
    }),
  );
  const added = Buffer.concat([report, Buffer.from('3 0 obj\n<< >>\nendobj\n%%EOF\n')]);
  // Signed, then given validation data (a /DSS with the certifier's certificate) in a proper update.
  const signedClassic = Buffer.from(
    await signedClassicPdf(pki.person, {
      signingTime: new Date(Date.now() - 3600_000),
      certs: [pki.person.cert, pki.ca.cert],
      body: 'Informe validado.',
    }),
  );
  const later = Buffer.from(
    appendUpdate(signedClassic, {
      1: '<< /Type /Catalog /Pages 2 0 R /AcroForm << /Fields [5 0 R] /SigFlags 3 >> /DSS 7 0 R >>',
      7: '<< /Type /DSS /Certs [8 0 R] >>',
      8: streamObj(Buffer.from(pki.ca.cert).toString('latin1')),
    }),
  );

  await page.goto('/documents/new');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles([
      { name: 'informe.pdf', mimeType: 'application/pdf', buffer: report },
      { name: 'informe-agregado.pdf', mimeType: 'application/pdf', buffer: added },
      { name: 'informe-validado.pdf', mimeType: 'application/pdf', buffer: later },
    ]);
  const green = page.locator('[data-firma-picked] [data-firma="digital"]');
  await expect(green).toHaveCount(1);
  await expect(green).toContainText(
    'Digitally signed (firma digital, Argentina) by: María Test Pérez, certificate issued by TEST AC (e2e only)',
  );
  await expect(green).toHaveClass(/MuiAlert-colorSuccess/);
  // The same signature, with something added after it: said, and not green.
  const notWhole = page.locator('[data-firma-picked] [data-firma="digital-not-whole"]');
  await expect(notWhole).toContainText('something was added to this file after it was signed');
  await expect(notWhole).not.toHaveClass(/MuiAlert-colorSuccess/);
  // The version that was signed, saved from the line: exactly the signed bytes.
  await expect(green.locator('[data-firma-save]')).toHaveCount(0);
  const saved = await saveSigned(page, notWhole);
  expect(saved.name).toBe('informe-agregado (signed version).pdf');
  expect(Buffer.compare(saved.bytes, report)).toBe(0);
  // Only validation data added, proved: blue, for the signed version, says what was added.
  const laterLine = page.locator('[data-firma-picked] [data-firma="digital-later"]');
  await expect(laterLine).toContainText('This check is of the version that was signed.');
  await expect(laterLine).toContainText('Added after signing: data for checking the certificates later.');
  await expect(laterLine).toHaveClass(/MuiAlert-colorInfo/);
  expect(Buffer.compare((await saveSigned(page, laterLine)).bytes, signedClassic)).toBe(0);
  await page.setViewportSize({ width: 390, height: 844 });
  if (process.env.E2E_SHOTS)
    await laterLine.screenshot({ path: path.join(process.env.E2E_SHOTS, 'firma-later-en-390.png') });
  await writeSigner(page).check();
  await seal(page, 'Informe firmado (test data)');

  // The record's page: three claims, none drawn as a signature.
  await expect(page.locator('[data-firma-says]')).toHaveCount(3);
  await expect(page.locator('[data-firma-sealed] [data-firma-line]')).toHaveCount(0);

  // The check page in Spanish: the claim, then the file checked again, green.
  await page.getByRole('button', { name: 'Copy link: proves you had this file' }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await page.goto(`/check-document?lang=es${link.slice(link.indexOf('#'))}`);
  await expect(page.locator('[data-firma-sealed]').first()).toContainText('Aquí nadie la comprobó.');
  await page
    .locator('[data-document-check] input[type=file]')
    .first()
    .setInputFiles({ name: 'recibido.pdf', mimeType: 'application/pdf', buffer: report });
  const again = page.locator('[data-firma-again]');
  await expect(again).toHaveAttribute('data-firma-again', 'same');
  await expect(again.locator('[data-firma="digital"]')).toContainText(
    'Firmado digitalmente por: María Test Pérez, certificado emitido por TEST AC (e2e only)',
  );
  await expect(again.locator('[data-firma-save]')).toHaveCount(0);
  if (process.env.E2E_SHOTS)
    await page.screenshot({ path: path.join(process.env.E2E_SHOTS, 'firma-digital-check-es-390.png'), fullPage: true });
  // The file with validation data added, checked again on the check page in Spanish.
  await page
    .locator('[data-document-check] input[type=file]')
    .first()
    .setInputFiles({ name: 'validado.pdf', mimeType: 'application/pdf', buffer: later });
  const laterEs = page.locator('[data-firma-again] [data-firma="digital-later"]');
  await expect(laterEs).toContainText('Esta comprobación es de la versión que se firmó.');
  await expect(laterEs).toContainText(
    'Agregado después de la firma: datos para comprobar los certificados más adelante.',
  );
  const savedEs = await saveSigned(page, laterEs);
  expect(savedEs.name).toBe('validado (version firmada).pdf');
  expect(Buffer.compare(savedEs.bytes, signedClassic)).toBe(0);
  if (process.env.E2E_SHOTS)
    await page.screenshot({ path: path.join(process.env.E2E_SHOTS, 'firma-later-check-es-390.png'), fullPage: true });
  // No request carried any of the PDFs: each file's signature is nowhere in what was sent.
  for (const pdf of [report, added, later]) {
    const hex = pdf.toString('latin1').match(/\/Contents <([0-9a-f]{64})/)![1];
    expect(held.bodies.some((b) => b.includes(hex))).toBe(false);
  }
  expectNoErrors(errors);
});

test('the signer’s name and CUIL are not written into the record unless the holder ticks it', async ({
  page,
  context,
}) => {
  const errors = watch(page);
  const held = await standIn(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const pki = await testPki();
  const report = Buffer.from(
    await signedPdf(pki.employee, {
      signingTime: new Date(Date.now() - 3600_000),
      certs: [pki.employee.cert, pki.ca.cert],
      body: 'Informe de prueba. ',
    }),
  );
  const pick = () =>
    page
      .locator('input[type=file]')
      .first()
      .setInputFiles({ name: 'informe.pdf', mimeType: 'application/pdf', buffer: report });

  // No signed PDF picked: nothing to choose. Picked: the check shows on screen, the choice is unticked.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/documents/new?lang=es');
  await expect(page.locator('[data-firma-write]')).toHaveCount(0);
  await pick();
  await expect(page.locator('[data-firma-picked] [data-firma="electronic"]')).toContainText('Juan Test Gómez');
  await expect(writeSigner(page)).not.toBeChecked();
  await expect(page.locator('[data-firma-write]')).toContainText(
    'Escribir el nombre y el número del firmante en este registro',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (process.env.E2E_SHOTS)
    await page.screenshot({ path: path.join(process.env.E2E_SHOTS, 'firma-write-es-390.png'), fullPage: true });
  await page.goto('/documents/new');
  await pick();
  await expect(page.locator('[data-firma-picked] [data-firma="electronic"]')).toContainText('Juan Test Gómez');
  await expect(writeSigner(page)).not.toBeChecked();
  if (process.env.E2E_SHOTS)
    await page.screenshot({ path: path.join(process.env.E2E_SHOTS, 'firma-write-en-390.png'), fullPage: true });
  await seal(page, 'Informe 8 (test data)');

  // The record's page: nothing the sealer "says" about a signature, and no name or number anywhere.
  await expect(page.locator('[data-document-page]')).toBeVisible();
  await expect(page.locator('[data-firma-sealed]')).toHaveCount(0);
  await expect(page.locator('[data-document-page]')).not.toContainText('Juan Test Gómez');
  await expect(page.locator('[data-document-page]')).not.toContainText('27123456780');

  // The check link carries neither: the fields in it are all a stranger is given.
  await page.getByRole('button', { name: 'Copy link: proves you had this file' }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  const record = await page.evaluate(() => JSON.stringify(localStorage));
  for (const personal of ['Juan Test', '27123456780', 'Laboratorio de Prueba', 'Signature check']) {
    expect(record).not.toContain(personal);
    expect(held.bodies.some((b) => b.includes(personal))).toBe(false);
  }
  await page.goto(link.replace(/^https?:\/\/[^/]+/, ''));
  const check = page.locator('[data-document-check]');
  await expect(check.locator('[data-document-facts]').first()).toBeVisible();
  await expect(check.locator('[data-firma-sealed]')).toHaveCount(0);
  await expect(check).not.toContainText('Juan Test Gómez');
  await expect(check).not.toContainText('27123456780');
  // Whoever has the file still checks the signature themselves, from the file.
  await check
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'sent.pdf', mimeType: 'application/pdf', buffer: report });
  const again = page.locator('[data-firma-again]');
  await expect(again).toHaveAttribute('data-firma-again', 'unsealed');
  await expect(again.locator('[data-firma="electronic"]')).toContainText('Juan Test Gómez');
  expectNoErrors(errors);
});

// Ticked, and the notes leave no room for the signer's details: sealing stops and says which box
// to untick (on a phone the message sits under a different one), nothing is sealed, and what it
// says to do works. Long notes as a person writes them: sentences, not one run of characters.
test('no room for the signer’s details: the message names the box, nothing is sealed, shorter notes seal', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  const held = await standIn(page);
  const pki = await testPki();
  const report = Buffer.from(
    await signedPdf(pki.employee, {
      signingTime: new Date(Date.now() - 3600_000),
      certs: [pki.employee.cert, pki.ca.cert],
      body: 'Informe de prueba. ',
    }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/documents/new');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'informe.pdf', mimeType: 'application/pdf', buffer: report });
  await expect(page.locator('[data-firma-picked] [data-firma="electronic"]')).toContainText('Juan Test Gómez');
  await writeSigner(page).check();
  const sentence = 'The sample was taken from room four in the morning and kept cold until it reached the lab. ';
  const long = sentence.repeat(Math.ceil(19_950 / sentence.length)).slice(0, 19_950);
  await page.getByLabel('Notes').fill(long);
  await page.getByLabel('Type').click();
  await page.getByRole('option', { name: /^Lab report/ }).click();
  await page.getByLabel('Title').fill('Informe 9 (test data)');
  await page.getByLabel('Held by').fill('E2E association (test data)');
  await page.getByRole('button', { name: 'Seal it' }).click();
  await expect(
    page.getByText(
      'Not every signature’s details fit in this record’s notes. Shorten your notes or untick “Write the signer’s name and number into this record”, then seal again.',
    ),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/documents\/new$/);
  expect(held.records.length).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (process.env.E2E_SHOTS)
    await page.screenshot({ path: path.join(process.env.E2E_SHOTS, 'firma-no-room-en-390.png'), fullPage: true });

  // What it says to do works: shorter notes, the box still ticked, and the details are sealed.
  await page.getByLabel('Notes').fill(sentence.trim());
  await page.getByRole('button', { name: 'Seal it' }).click();
  await expect(page).toHaveURL(/\/record\/VEIL-[0-9A-F]+$/);
  await expect(page.locator('[data-firma-sealed]')).toContainText('Juan Test Gómez');
  expectNoErrors(errors);
});
