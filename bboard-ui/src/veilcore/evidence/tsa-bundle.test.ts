// The batch root's RFC 3161 token in the evidence bundle: kept only when it checks against the
// root here and is signed by a timestamp authority the site pins (within the pin's dates), its
// time read from the token, and the file and the openssl step in the bundle. And which date to
// rely on: a Bitcoin or Midnight date outranks the token, and a token more than 24 hours before
// them is a conflict (RSA review, 29 Nov 2026).
// A local TSA made with openssl (as the registry's test does); no network.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { strFromU8 } from 'fflate';
import { buildEvidence, bundleFiles, readmeText, reconcile, tokenConflictOf, type Gathered } from './bundle';
import { TSA_PINS } from '../instant-stamp';
import { examinerSummaryHtml } from './examiner';
import { practiceBatch, practiceRecord } from './test-records';
import { testTsa } from '../fixtures/test-stamps';
import { DATE_RULE_WORDS, LEFT_OUT_WORDS, NOT_COMPARED_WORDS, disagreeWords } from '../date-rule';
import type { TsaPin } from '../../../../scripts/tsa-signer.mjs';
import { renderVerifyPage } from '../fixtures/verify-dom';

const pageOf = async (files: Record<string, Uint8Array>) =>
  renderVerifyPage(strFromU8(Object.entries(files).find(([k]) => k.endsWith('verify.html'))![1]));

let dir = '';
/** The pin for this test's TSA, as config/tsa-pins.json holds one. */
let pins: TsaPin[] = [];
const ssl = (...a: string[]) => execFileSync('openssl', a, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
const tokenFor = (rootHex: string): string => {
  writeFileSync(join(dir, 'root.bin'), Buffer.from(rootHex, 'hex'));
  ssl('ts', '-query', '-data', 'root.bin', '-sha256', '-cert', '-out', 'q.tsq');
  ssl('ts', '-reply', '-config', 'tsa.cnf', '-queryfile', 'q.tsq', '-token_out', '-out', 'tok.der');
  return readFileSync(join(dir, 'tok.der')).toString('base64');
};

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'tsa-bundle-'));
  writeFileSync(join(dir, 'ext.cnf'), 'extendedKeyUsage = critical,timeStamping\nbasicConstraints = CA:FALSE\n');
  ssl(
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-keyout',
    'ca.key',
    '-out',
    'ca.pem',
    '-days',
    '2',
    '-subj',
    '/CN=Test Root',
  );
  ssl('req', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'tsa.key', '-out', 'tsa.csr', '-subj', '/CN=Test TSA');
  ssl(
    'x509',
    '-req',
    '-in',
    'tsa.csr',
    '-CA',
    'ca.pem',
    '-CAkey',
    'ca.key',
    '-CAcreateserial',
    '-out',
    'tsa.pem',
    '-days',
    '2',
    '-extfile',
    'ext.cnf',
  );
  writeFileSync(
    join(dir, 'tsa.cnf'),
    `[ tsa ]\ndefault_tsa = t\n[ t ]\nserial = ${dir}/serial\nsigner_cert = ${dir}/tsa.pem\nsigner_key = ${dir}/tsa.key\nsigner_digest = sha256\ndefault_policy = 1.2.3.4.1\ndigests = sha256\ness_cert_id_alg = sha256\n`,
  );
  writeFileSync(join(dir, 'serial'), '01\n');
  const der = ssl('x509', '-in', 'tsa.pem', '-outform', 'DER');
  pins = [{ name: 'Test TSA', certSha256: createHash('sha256').update(der).digest('hex') }];
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const scenario = async (
  token: string | null,
  extra: Record<string, unknown> = {},
  viaProof = false,
  opts: { pins?: readonly TsaPin[] } = {},
) => {
  const record = await practiceRecord(0);
  const batch = await practiceBatch([record, await practiceRecord(1)]);
  const entry = token
    ? {
        kind: 'rfc3161',
        token,
        tsa: 'https://tsa.example/',
        qualified: { scheme: 'eIDAS' },
        genTime: '1999-01-01T00:00:00Z',
        ...extra,
      }
    : null;
  const proof = { ...batch.proofs[record.recordFingerprint], ...(viaProof && entry ? { anchors: [entry] } : {}) };
  const g = await reconcile(
    record.recordFingerprint,
    {
      source: 'evidence-route',
      proof,
      batch: {
        batchId: batch.batchId,
        root: batch.root,
        sealedAt: '2026-11-05T12:00:00.000Z',
        anchor: null,
        opentimestamps: { available: false, status: 'none' },
        rfc3161: !viaProof && entry ? entry : { available: false },
      },
    },
    opts.pins ?? pins,
  );
  return { record, batch, g };
};

describe('RFC 3161 token in the bundle', () => {
  it('a token over this root: kept, with the time the token states, the file and the steps', async () => {
    const first = await scenario(null);
    const { record, g } = await scenario(tokenFor(first.batch.root));
    expect(g.tst).not.toBeNull();
    expect(g.batch?.rfc3161.available).toBe(true);
    expect(g.batch?.rfc3161.genTime).not.toBe('1999-01-01T00:00:00Z'); // read from the token, not the registry
    expect(g.batch?.rfc3161.qualified).toEqual({ scheme: 'eIDAS' });
    const ev = await buildEvidence(record, g, { includeKey: false, now: new Date('2026-11-05T13:00:00Z') });
    const readme = readmeText(ev, []).replace(/\s+/g, ' ');
    expect(readme).toContain('THE DATES');
    expect(readme).toContain('openssl ts -verify -data root.bin -in root.tst -token_in');
    expect(readme).toContain('qualified under eIDAS');
    expect(readme).toContain('nothing earlier');
    expect(readme).toContain('https://tsa.example/');
    expect(readme).toContain('names its signer as');
    expect(readme).toMatch(/or step 3 checks out/);
    expect(readme).toContain('(or the time the token states)');
    // The examiner summary: the token among the dates, before Midnight, with its legal standing
    // and the OpenSSL steps; and OpenSSL among the tools VeilCore didn't write.
    const html = examinerSummaryHtml(ev, [], false);
    const summary = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    expect(html.indexOf('<h3>RFC 3161 token from a Time Stamping Authority</h3>')).toBeGreaterThan(0);
    expect(html.indexOf('<h3>RFC 3161 token from a Time Stamping Authority</h3>')).toBeLessThan(
      html.indexOf('<h3>Midnight</h3>'),
    );
    expect(summary).toContain(`Time the token states ${g.batch!.rfc3161.genTime!.replace('T', ' ').slice(0, 16)}`);
    expect(summary).toContain('https://tsa.example/');
    expect(summary).toMatch(/Legal standing: VeilCore’s registry stated this authority is qualified under eIDAS/);
    expect(summary).toContain('openssl ts -verify -data root.bin -in root.tst -token_in');
    expect(summary).toContain('The RFC 3161 token: OpenSSL');
    expect(summary).not.toMatch(/certif/i);
    // No stale "nothing dates it" beside a token, and no line denying the token's standing.
    expect(summary).toContain(
      'When this bundle was made, VeilCore’s registry had given the browser that made it no Midnight transaction for the batch in a form this bundle can use. The RFC 3161 token below dates its batch root.',
    );
    expect(summary).not.toMatch(/nothing here dates it/);
    expect(summary).not.toMatch(/any other legally/);
    expect(summary).toContain('The RFC 3161 token’s standing is in its own line in section 2.');
    expect(summary).toContain('The timestamp authority’s token, then Midnight once it is dated there.');
    // Unqualified as far as VeilCore records: it says so and sends the reader to check.
    const plain = examinerSummaryHtml(
      { ...ev, batch: { ...ev.batch!, rfc3161: { ...ev.batch!.rfc3161, qualified: undefined } } },
      [],
      false,
    )
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ');
    expect(plain).toContain('VeilCore doesn’t record whether this authority is qualified. Check its status yourself');
    expect(plain).not.toMatch(/carries no legal presumption/);
    const files = await bundleFiles(ev, g, { includeKey: false });
    const tst = Object.entries(files).find(([k]) => k.endsWith('proof/root.tst'));
    expect(tst).toBeTruthy();
    writeFileSync(join(dir, 'b.tst'), tst![1]);
    writeFileSync(join(dir, 'b.bin'), Buffer.from(g.batch!.root, 'hex'));
    const out = ssl(
      'ts',
      '-verify',
      '-data',
      'b.bin',
      '-in',
      'b.tst',
      '-token_in',
      '-CAfile',
      'ca.pem',
      '-untrusted',
      'tsa.pem',
    ).toString();
    expect(out).toContain('Verification: OK');
    const anchors = Object.entries(files).find(([k]) => k.endsWith('proof/anchors.json'));
    expect((JSON.parse(strFromU8(anchors![1])) as { rfc3161: { available: boolean } }).rfc3161.available).toBe(true);
  });

  it('a token over another root is left out', async () => {
    const { g } = await scenario(tokenFor('ee'.repeat(32)));
    expect(g.tst).toBeNull();
    expect(g.batch?.rfc3161.available).toBe(false);
  });

  it("from the older public route (the proof's anchors) too, and says when the token came after sealing", async () => {
    const first = await scenario(null);
    const { record, g } = await scenario(tokenFor(first.batch.root), { requestedAfterSeal: true }, true);
    expect(g.batch?.rfc3161.available).toBe(true);
    expect(g.batch?.rfc3161.requestedAfterSeal).toBe(true);
    const ev = await buildEvidence(record, g, { includeKey: false, now: new Date('2026-11-05T13:00:00Z') });
    expect(readmeText(ev, []).replace(/\s+/g, ' ')).toContain('asked for after the batch was sealed');
  });

  it('a token with a broken signature is left out', async () => {
    const first = await scenario(null);
    const bytes = Buffer.from(tokenFor(first.batch.root), 'base64');
    bytes[bytes.length - 5] ^= 0xff;
    const { g } = await scenario(bytes.toString('base64'));
    expect(g.tst).toBeNull();
    expect(g.batch?.rfc3161.available).toBe(false);
  });
});

describe('which date to rely on, and which tokens go in', () => {
  it('README.txt ranks the Bitcoin or Midnight date above the token, and says why', async () => {
    const first = await scenario(null);
    const { record, g } = await scenario(tokenFor(first.batch.root));
    const ev = await buildEvidence(record, g, { includeKey: false, now: new Date('2026-11-05T13:00:00Z') });
    const readme = readmeText(ev, []).replace(/\s+/g, ' ');
    expect(readme).toContain(DATE_RULE_WORDS);
    expect(readme).toContain("signed with one company's key, and that key could be forged");
    expect(readme).not.toMatch(/rely on the earliest/i);
    expect(readme).not.toContain('DATES DISAGREE:');
    // verify.html: the token's own card, with the same rule.
    const page = await pageOf(await bundleFiles(ev, g, { includeKey: false }));
    const lookups = page.text('lookups').replace(/’/g, "'").replace(/\s+/g, ' ');
    expect(lookups).toContain('Timestamp token (RFC 3161)');
    expect(lookups).toContain(DATE_RULE_WORDS);
    expect(page.text('no-date-yet')).toContain('the RFC 3161 token checks');
  });

  // The Bitcoin block time the site checked from the block's header (withBitcoinHeaders), as a
  // bundle with proof/bitcoin-headers.json carries it; and, beside it, what a registry reported.
  const withDates = (
    g: Gathered,
    d: { checked?: string; reportedBitcoin?: string; reportedMidnight?: string },
  ): Gathered => ({
    ...g,
    batch: {
      ...g.batch!,
      ...(d.reportedMidnight
        ? {
            anchor: {
              chain: 'midnight',
              network: 'preprod',
              txHash: 'ab'.repeat(32),
              contractAddress: 'cd'.repeat(32),
              blockHeight: 1,
              anchoredAt: d.reportedMidnight,
            },
          }
        : {}),
      opentimestamps: {
        ...g.batch!.opentimestamps,
        status: 'bitcoin',
        ...(d.reportedBitcoin ? { bitcoinBlockTime: d.reportedBitcoin } : {}),
        ...(d.checked ? { headersFile: 'proof/bitcoin-headers.json', checkedBlockTime: d.checked } : {}),
      },
    },
  });
  const iso = (ms: number) => new Date(ms).toISOString();

  it('a token more than 24 hours before the checked Bitcoin date: the dates disagree, rely on Bitcoin', async () => {
    const first = await scenario(null);
    const { record, g: plain } = await scenario(tokenFor(first.batch.root));
    // The token is made now; the checked Bitcoin block is put three days after it.
    const later = iso(Date.now() + 3 * 86_400_000);
    const g = withDates(plain, { checked: later });
    expect(tokenConflictOf(g.batch)).toEqual({ tokenAt: g.batch!.rfc3161.genTime, ledgerAt: later });
    const ev = await buildEvidence(record, g, { includeKey: false, now: new Date() });
    const readme = readmeText(ev, []).replace(/\s+/g, ' ');
    expect(readme).toContain('DATES DISAGREE: The timestamp token says');
    // Said once: never "DATES DISAGREE: The dates disagree" (review of PR #259, W2).
    expect(readme).not.toMatch(/DATES DISAGREE: [^.]*dates disagree/i);
    // "What this proves" never offers the disagreeing token's step (review of PR #259, T1).
    const tsaStep = /(\d)\. A Time Stamping Authority/.exec(readme)?.[1];
    expect(tsaStep).toBeDefined();
    const proves = /WHAT THIS PROVES, once ([^-]*?) checks out/.exec(readme)?.[1];
    expect(proves).toBe('step 2');
    expect(proves).not.toContain(`step ${tsaStep}`);
    expect(readme).toContain("Rely on the Bitcoin date: a timestamp token can't make the record's date earlier.");
    expect(readme).not.toMatch(/CONFLICT|token is forged|forged token/);
    expect(readme).not.toContain('(or the time the token states)');
    // Step 4 doesn't say the token shows the root existed by then (review 1 of PR #258, F4).
    expect(readme).toContain(
      "more than 24 hours before the Bitcoin date: see DATES DISAGREE above. Rely on the Bitcoin date; this token doesn't make the record's date earlier.",
    );
    expect(readme).not.toContain('it shows the batch root existed by that time');
    // The examiner summary in the same zip says the same (M2).
    const summary = examinerSummaryHtml(ev, [], false)
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ');
    expect(summary).toContain('Disagrees with the Bitcoin or Midnight date');
    expect(summary).toContain(disagreeWords(g.batch!.rfc3161.genTime!, later).replace(/'/g, '&#39;'));
    // Within 24 hours: no conflict, and the token can refine the date.
    const ok = withDates(plain, { checked: iso(Date.now() + 20 * 3_600_000) });
    expect(tokenConflictOf(ok.batch)).toBeNull();
    const okEv = await buildEvidence(record, ok, { includeKey: false, now: new Date() });
    expect(readmeText(okEv, [])).not.toContain('DATES DISAGREE:');
    expect(examinerSummaryHtml(okEv, [], false)).not.toContain('Disagrees with the Bitcoin or Midnight date');
  });

  it('a lying registry can’t hide the conflict with an early reported time, or make one with a late one', async () => {
    const first = await scenario(null);
    const { record, g: plain } = await scenario(tokenFor(first.batch.root));
    const later = iso(Date.now() + 3 * 86_400_000);
    // Reported Midnight and Bitcoin times just before the token: only the checked one counts.
    const lying = withDates(plain, {
      checked: later,
      reportedMidnight: iso(Date.now() - 3_600_000),
      reportedBitcoin: iso(Date.now() - 3_600_000),
    });
    expect(tokenConflictOf(lying.batch)?.ledgerAt).toBe(later);
    // No checked date: reported times far after the token don't make a conflict either, and
    // README.txt says the token wasn't compared.
    const unchecked = withDates(plain, { reportedMidnight: later, reportedBitcoin: later });
    expect(tokenConflictOf(unchecked.batch)).toBeNull();
    const readme = readmeText(await buildEvidence(record, unchecked, { includeKey: false, now: new Date() }), []);
    expect(readme.replace(/\s+/g, ' ')).toContain(NOT_COMPARED_WORDS);
  });

  it('verify.html ranks against the Bitcoin time it checked itself, and says what it checked', async () => {
    const first = await scenario(null);
    const { record, g: plain } = await scenario(tokenFor(first.batch.root));
    const later = Date.now() + 3 * 86_400_000;
    // The registry reports an early Midnight time and a late Bitcoin one; the bundle has no
    // headers file, so the page checked no Bitcoin time: no conflict, and it says it didn't compare.
    const g = withDates(plain, { reportedMidnight: iso(Date.now() - 3_600_000), reportedBitcoin: iso(later) });
    const ev = await buildEvidence(record, g, { includeKey: false, now: new Date() });
    const files = await bundleFiles(ev, g, { includeKey: false });
    const html = strFromU8(Object.entries(files).find(([k]) => k.endsWith('verify.html'))![1]);
    const checkedExpr =
      "report && report.headers && report.headers.ok && typeof report.headers.time === 'number' ? report.headers.time * 1000 : null";
    expect(html).toContain(checkedExpr);
    const unchecked = (await renderVerifyPage(html)).text('lookups').replace(/’/g, "'").replace(/\s+/g, ' ');
    expect(unchecked).toContain('Timestamp token (RFC 3161)');
    expect(unchecked).toContain(NOT_COMPARED_WORDS);
    expect(unchecked).toContain("This page doesn't check the token itself");
    expect(unchecked).not.toMatch(/VeilCore page that made this bundle checked/);
    // The same page once its header check gives a block time three days after the token.
    const page = await renderVerifyPage(html.replace(checkedExpr, String(later)));
    const lookups = page.text('lookups').replace(/’/g, "'").replace(/\s+/g, ' ');
    expect(lookups).toContain('The timestamp token and the Bitcoin date disagree');
    expect(lookups).toContain("Rely on the Bitcoin date: a timestamp token can't make the record's date earlier.");
    expect(lookups).not.toMatch(/conflict|token is forged|forged token/i);
    expect(page.text('no-date-yet')).not.toContain('RFC 3161 token checks');
    // And within 24 hours: compared, and said so.
    const near = await renderVerifyPage(html.replace(checkedExpr, String(Date.now() + 3_600_000)));
    expect(near.text('lookups')).toContain('This page compared that time with the Bitcoin block time it checked');
    expect(near.text('no-date-yet')).toContain('the RFC 3161 token checks');
  });

  it('a forged "DigiCert" token, signed by a certificate of anyone\'s making, is left out, and README.txt says so', async () => {
    const forger = testTsa('DigiCert SHA256 RSA4096 Timestamp Responder 2026 1');
    try {
      const first = await scenario(null);
      const forged = forger.tokenFor(first.batch.root);
      // The site's own pins (config/tsa-pins.json): the forged certificate is none of them.
      const { record, g } = await scenario(forged, {}, false, { pins: TSA_PINS });
      expect(g.tst).toBeNull();
      expect(g.batch?.rfc3161).toEqual({ available: false, leftOut: true });
      const ev = await buildEvidence(record, g, { includeKey: false, now: new Date() });
      const readme = readmeText(ev, []).replace(/\s+/g, ' ');
      expect(readme).toContain(`LEFT OUT: ${LEFT_OUT_WORDS}`);
      const files = await bundleFiles(ev, g, { includeKey: false });
      expect(Object.keys(files).some((k) => k.endsWith('proof/root.tst'))).toBe(false);
      expect((await pageOf(files)).text('lookups')).toContain('Timestamp token left out');
      // Pinned, the same token would go in: it is the pin, not the signature, that refuses it.
      const pinned = await scenario(forged, {}, false, { pins: [forger.pin] });
      expect(pinned.g.batch?.rfc3161.available).toBe(true);
      // And not before the day VeilCore first used that authority (usedFrom).
      const before = await scenario(forged, {}, false, { pins: [{ ...forger.pin, usedFrom: '2099-01-01T00:00:00Z' }] });
      expect(before.g.batch?.rfc3161).toEqual({ available: false, leftOut: true });
    } finally {
      forger.done();
    }
  });
});

describe('a backup-file folder’s token, against the Midnight time the file gives that folder', () => {
  /** A bundle made from a backup file: one folder, its token made now, its Midnight time `midnightAt`. */
  const folderBundle = async (midnightAt: string) => {
    const { record, batch, g } = await scenario(null);
    const der = Uint8Array.from(Buffer.from(tokenFor(batch.root), 'base64'));
    const proof = {
      ...batch.proofs[record.recordFingerprint],
      anchor: {
        chain: 'midnight',
        network: 'mainnet',
        txHash: 'ab'.repeat(32),
        contractAddress: 'cd'.repeat(32),
        blockHeight: 5,
        anchoredAt: midnightAt,
      },
    };
    const gf = {
      ...g,
      source: 'backup-file',
      batch: null,
      fileRoots: [
        {
          batchId: batch.batchId,
          root: batch.root,
          proof,
          tsts: [der],
          tokenTimes: [new Date().toISOString().replace(/\.\d+Z$/, 'Z')],
          later: false,
        },
      ],
    } as unknown as Gathered;
    const ev = await buildEvidence(record, gf, { includeKey: false, now: new Date() });
    const files = await bundleFiles(ev, gf, { includeKey: false });
    const page = await pageOf(files);
    return {
      readme: readmeText(ev, []).replace(/\s+/g, ' '),
      summary: examinerSummaryHtml(ev, [], false)
        .replace(/<[^>]+>/g, ' ')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' '),
      card: page.text('summary').replace(/’/g, "'").replace(/\s+/g, ' '),
      until: page.text('no-date-yet'),
    };
  };

  it('more than 24 hours before it: README.txt, the examiner summary and verify.html say the dates disagree, and the token dates nothing', async () => {
    const b = await folderBundle(new Date(Date.now() + 3 * 86_400_000).toISOString());
    const said = 'proof/backup-file-1: a timestamp token there says';
    expect(b.readme).not.toMatch(/DATES DISAGREE: [^.]*dates disagree/i);
    expect(b.readme).toContain(`DATES DISAGREE: ${said}`);
    expect(b.summary).toContain(`Disagrees with the Bitcoin or Midnight date ${said}`);
    expect(b.card).toContain('The dates disagree: a timestamp token there says');
    expect(b.card).toContain("Rely on the folder's Bitcoin or Midnight date once you have checked it");
    // The folder's token is not counted as a date in "Any date at all, until…".
    expect(b.until).not.toContain('RFC 3161 token checks');
  });

  it('within 24 hours: none of them says so, and the token counts', async () => {
    const b = await folderBundle(new Date(Date.now() + 3_600_000).toISOString());
    expect(b.readme).not.toContain('DATES DISAGREE');
    expect(b.summary).not.toContain('Disagrees with the Bitcoin or Midnight date');
    expect(b.card).not.toContain('The dates disagree');
    expect(b.until).toContain('a folder’s RFC 3161 token checks');
  });
});
