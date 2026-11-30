// Which date to rely on, and which tokens count (RSA review, 29 Nov 2026, top action 2):
//   - the ranking: a Bitcoin or Midnight date outranks an RFC 3161 token; a token more than 24
//     hours before the earliest of them is a conflict (date-rule.ts, the same function verify.html
//     runs, with the same words);
//   - the pre-check: a token the registry hands over goes into a backup file or the pack for the
//     authority only when a pinned authority signed it (a forged self-signed "DigiCert" is refused);
//   - the first-used cutoff: no pinned token dated before the day VeilCore first used that
//     authority (usedFrom in config/tsa-pins.json, taken from the live tokens);
//   - the check page's rows say a conflicting timestamp is not the record's date.
// SPDX-License-Identifier: Apache-2.0

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DATE_RULE_WORDS,
  LEFT_OUT_WORDS,
  NOT_COMPARED_WORDS,
  TOKEN_EARLY_MS,
  TOKEN_ONLY_WORDS,
  checkPageLedger,
  disagreeWords,
  dateRule,
  showsInstantHeadline,
} from './date-rule';
import type { FileRootFacts } from './evidence/bundle';
import mainnetDates from './fixtures/mainnet-dates-2026-11-29.json';
import { testTsa, type TestTsa } from './fixtures/test-stamps';
import { installStorage } from './fixtures/browsers';
import { whoVouches } from '../components/verify/who-vouches';
import type { InclusionProof } from 'veilcore-records';

const HERE = path.dirname(fileURLToPath(import.meta.url));

// The site trusts only the authorities it pins: here, this test's own TSA.
const pinned = vi.hoisted(() => ({ pins: [] as { name: string; certSha256: string }[] }));
vi.mock('../config/tsa-pins.json', () => ({ default: { format: 'veilcore-tsa-pins/v1', pins: pinned.pins } }));

// Loaded once the pin is in: the site reads its pins when these modules load.
let pinnedToken: typeof import('./instant-stamp').pinnedToken;
let withinPin: typeof import('./instant-stamp').withinPin;
let stampsForBackup: typeof import('./stamps').stampsForBackup;
let tsaOf: typeof import('./authority-pack-gather').tsaOf;
let fileRootConflict: typeof import('./evidence/bundle').fileRootConflict;
let fileRootConflictWords: typeof import('./evidence/bundle').fileRootConflictWords;
let tsa: TestTsa;
/** A certificate of anyone's making, named after DigiCert's real responder. */
let forger: TestTsa;
beforeAll(async () => {
  tsa = testTsa('Pinned TSA');
  forger = testTsa('DigiCert SHA256 RSA4096 Timestamp Responder 2026 1');
  pinned.pins.push(tsa.pin);
  ({ pinnedToken, withinPin } = await import('./instant-stamp'));
  ({ stampsForBackup } = await import('./stamps'));
  ({ tsaOf } = await import('./authority-pack-gather'));
  ({ fileRootConflict, fileRootConflictWords } = await import('./evidence/bundle'));
});
afterAll(() => {
  tsa.done();
  forger.done();
});

const hex = (h: string) => Uint8Array.from(Buffer.from(h, 'hex'));
const b64der = (b64: string) => Uint8Array.from(Buffer.from(b64, 'base64'));

describe('the ranking', () => {
  const day = 86_400_000;
  const btc = '2026-11-28T17:18:41Z';
  const midnight = '2026-11-28T17:09:00.000Z';

  it('the earliest Bitcoin or Midnight date is the one to rely on', () => {
    expect(dateRule([btc, midnight], []).ledger).toBe('2026-11-28T17:09:00.000Z');
    expect(dateRule([Date.parse(btc)], []).ledger).toBe('2026-11-28T17:18:41.000Z');
    expect(dateRule([undefined, null, 'not a time'], []).ledger).toBeNull();
  });

  it('a token minutes or hours before them refines the date; more than 24 hours before is a conflict', () => {
    const at = (ms: number) => new Date(Date.parse(midnight) - ms).toISOString();
    const r = dateRule([btc, midnight], [at(5 * 60_000), at(23 * 3_600_000), at(day), at(day + 1000), at(365 * day)]);
    expect(r.conflicts).toEqual([false, false, false, true, true]);
    expect(r.conflict).toBe(true);
    expect(TOKEN_EARLY_MS).toBe(day);
    // A token after the ledger dates (asked for after sealing, or given late) is never a conflict.
    expect(dateRule([midnight], ['2026-12-01T00:00:00Z']).conflict).toBe(false);
  });

  it('with no Bitcoin or Midnight date, nothing conflicts, and a token that is not a time never does', () => {
    expect(dateRule([], ['2020-01-01T00:00:00Z']).conflict).toBe(false);
    expect(dateRule([midnight], ['garbage', null]).conflicts).toEqual([false, false]);
  });

  it('says why: a token rests on one company’s key, which could be forged', () => {
    expect(DATE_RULE_WORDS).toContain("signed with one company's key, and that key could be forged");
    expect(DATE_RULE_WORDS).toContain("a Bitcoin or Midnight date can't be");
    const words = disagreeWords('2025-07-01T00:00:00Z', midnight);
    expect(words).toBe(
      "The timestamp token says 2025-07-01 00:00 UTC, more than 24 hours before the batch root's Bitcoin date (2026-11-28 17:09 UTC, the block time verify.html checks from the block's header). Rely on the Bitcoin date: a timestamp token can't make the record's date earlier. A batch is sometimes stamped on Bitcoin days late, so this alone doesn't show the token is wrong.",
    );
    // A genuine token can be days before a late Bitcoin date: never called forged or a conflict.
    expect(words).not.toMatch(/forg|conflict/i);
    expect(DATE_RULE_WORDS).not.toMatch(/conflict/i);
  });

  it('verify.html carries the same words and runs the same function', () => {
    const page = fs.readFileSync(path.resolve(HERE, '../../evidence-page/verify.template.html'), 'utf8');
    const ascii = page.replace(/’/g, "'");
    for (const w of [DATE_RULE_WORDS, TOKEN_ONLY_WORDS, LEFT_OUT_WORDS, NOT_COMPARED_WORDS]) expect(ascii).toContain(w);
    expect(ascii).toContain(
      "', more than 24 hours before the batch root's Bitcoin date (' + (VeilcoreVerify.utc(ledgerAt) || plain(ledgerAt)) + ', the block time verify.html checks from the block's header). Rely on the Bitcoin date: a timestamp token can't make the record's date earlier. A batch is sometimes stamped on Bitcoin days late, so this alone doesn't show the token is wrong.'",
    );
    expect(page).toContain('VeilcoreVerify.dateRule(');
    expect(ascii).not.toMatch(/rely on the earliest/i);
  });
});

describe('times, and the check page’s inputs (review 1 of PR #258)', () => {
  it('a time with no offset is refused, not read in this computer’s time zone', () => {
    expect(dateRule(['2026-11-28T17:09:00'], []).ledger).toBeNull();
    expect(dateRule(['2026-11-28T17:09:00+09:00'], []).ledger).toBe('2026-11-28T08:09:00.000Z');
    expect(dateRule(['2026-11-28T17:09:00Z'], ['2026-11-01T00:00:00']).conflict).toBe(false);
    expect(dateRule(['2026-11-28 17:09:00Z', 'Nov 28 2026'], []).ledger).toBeNull();
  });

  it('a lying registry’s early Midnight time can’t lower a date the check page checked itself (M1)', () => {
    const checkedMidnight = Date.parse('2027-03-01T12:00:00Z');
    const forged = '2026-11-19T00:00:01Z';
    const ledger = checkPageLedger({ checkedMidnight, reportedMidnight: '2026-11-19T00:00:00Z' });
    expect(ledger).toEqual([checkedMidnight]);
    expect(dateRule(ledger, [forged]).conflict).toBe(true);
    // A checked Bitcoin date counts the same way; the report is used only when nothing was checked.
    expect(checkPageLedger({ checkedBitcoinSeconds: 1_803_902_400, reportedMidnight: '2026-11-19T00:00:00Z' })).toEqual(
      [1_803_902_400_000],
    );
    expect(checkPageLedger({ reportedMidnight: '2026-11-19T00:00:00Z' })).toEqual(['2026-11-19T00:00:00Z']);
    expect(checkPageLedger({})).toEqual([]);
  });

  it('the check page leads with a timestamp only when nothing argues against it', () => {
    const ok = { fingerprint: true, bound: true, tokens: 1, disagree: false, conflict: false, anchorReported: false };
    expect(showsInstantHeadline(ok)).toBe(true);
    expect(showsInstantHeadline({ ...ok, conflict: true })).toBe(false);
    expect(showsInstantHeadline({ ...ok, disagree: true })).toBe(false);
    expect(showsInstantHeadline({ ...ok, anchorReported: true })).toBe(false);
    expect(showsInstantHeadline({ ...ok, bound: false })).toBe(false);
    expect(showsInstantHeadline({ ...ok, tokens: 0 })).toBe(false);
    expect(showsInstantHeadline({ ...ok, fingerprint: false })).toBe(false);
  });

  it('a backup-file folder’s token is ranked against that folder’s Midnight time', () => {
    const folder = (anchoredAt: string, tokenTimes: string[]) =>
      ({
        folder: 'proof/backup-file-1',
        anchor: { chain: 'midnight', network: 'mainnet', txHash: 'ab'.repeat(32), anchoredAt },
        tokens: tokenTimes.length,
        tokenTimes,
      }) as unknown as FileRootFacts;
    const c = folder('2026-11-28T17:09:00.000Z', ['2026-11-28T17:05:20Z', '2026-06-01T00:00:00Z']);
    expect(fileRootConflict(c)).toEqual({ tokenAt: '2026-06-01T00:00:00Z', ledgerAt: '2026-11-28T17:09:00.000Z' });
    expect(fileRootConflictWords(c)).toContain(
      'proof/backup-file-1: a timestamp token there says 2026-06-01 00:00 UTC',
    );
    expect(fileRootConflict(folder('2026-11-28T17:09:00.000Z', ['2026-11-28T17:05:20Z']))).toBeNull();
    expect(fileRootConflict(folder('2026-11-28T17:09:00.000Z', []))).toBeNull();
  });
});

describe('every mainnet batch (29 Nov 2026): no genuine token disagrees', () => {
  const live = mainnetDates as {
    batches: { batchId: string; sealedAt: string; midnight: string; bitcoin: string; tokens: string[] }[];
  };

  it('none of the 72 live tokens disagrees with its batch, as the bundle, the check page or the pack ranks it', () => {
    expect(live.batches.length).toBe(36);
    expect(live.batches.flatMap((b) => b.tokens).length).toBe(72);
    for (const b of live.batches) {
      // The bundle: the Bitcoin block time. The check page: the earliest of Midnight and Bitcoin.
      // The pack: the Midnight time.
      for (const ledger of [[b.bitcoin], [b.midnight, b.bitcoin], [b.midnight]])
        expect(dateRule(ledger, b.tokens).conflict, `${b.batchId} ${ledger.join(' ')}`).toBe(false);
    }
  });

  it('a genuine token made at sealing can be days before a late Bitcoin or Midnight date: said as a disagreement, never as forged', () => {
    // B-20260811-F4A4 reached Bitcoin 62 days after sealing; B-20260914-7CF9 reached both 28 days after.
    for (const id of ['B-20260811-F4A4', 'B-20260914-7CF9']) {
      const b = live.batches.find((x) => x.batchId === id)!;
      const r = dateRule([b.bitcoin], [b.sealedAt]);
      expect(r.conflict, id).toBe(true);
      const words = disagreeWords(b.sealedAt, r.ledger!);
      expect(words).toContain("Rely on the Bitcoin date: a timestamp token can't make the record's date earlier.");
      expect(words).toContain('A batch is sometimes stamped on Bitcoin days late');
      expect(words).not.toMatch(/forg|conflict/i);
    }
  });
});

describe('the first-used date of each pinned authority', () => {
  it('a pinned token dated before usedFrom is refused', async () => {
    const root = 'ab'.repeat(32);
    const token = b64der(tsa.tokenFor(root));
    expect(await pinnedToken(token, hex(root), [tsa.pin])).not.toBeNull();
    expect(await pinnedToken(token, hex(root), [{ ...tsa.pin, usedFrom: '2099-01-01T00:00:00Z' }])).toBeNull();
    expect(await pinnedToken(token, hex(root), [{ ...tsa.pin, usedFrom: 'not a date' }])).toBeNull();
    const pin = { name: 'A', certSha256: 'ab'.repeat(32), usedFrom: '2026-11-19T00:00:00Z' };
    expect(withinPin(pin, '2026-11-20T23:06:40Z')).toBe(true);
    expect(withinPin(pin, '2026-11-18T23:59:59Z')).toBe(false);
    expect(withinPin(pin, '2025-07-01T00:00:00Z')).toBe(false);
  });

  it('every pin the site ships has one, a short margin before the earliest token the mainnet registry holds', () => {
    const file = JSON.parse(fs.readFileSync(path.resolve(HERE, '../config/tsa-pins.json'), 'utf8')) as {
      pins: { name: string; notBefore: string; validUntil: string; usedFrom: string }[];
    };
    // Read from the mainnet registry on 29 Nov 2026 (GET /batches/<id>/root.tst?tsa=..., 36 batches).
    const earliest: Record<string, string> = { FreeTSA: '2026-11-06T00:39:00Z', DigiCert: '2026-11-20T23:06:40Z' };
    for (const p of file.pins) {
      const used = Date.parse(p.usedFrom);
      expect(Number.isNaN(used), p.name).toBe(false);
      expect(used, p.name).toBeGreaterThanOrEqual(Date.parse(p.notBefore));
      expect(used, p.name).toBeLessThan(Date.parse(p.validUntil));
      const first = Date.parse(earliest[p.name]);
      expect(used, p.name).toBeLessThan(first);
      expect(first - used, p.name).toBeLessThanOrEqual(3 * 86_400_000);
    }
  });
});

describe('tokens the registry hands over are checked against the pins first', () => {
  beforeEach(() => installStorage());

  it('a backup file keeps a pinned authority’s token and refuses a forged self-signed "DigiCert" one', async () => {
    const fp = 'cd'.repeat(32);
    const pinnedTok = tsa.tokenFor(fp);
    const forged = forger.tokenFor(fp);
    const answer = (tokens: string[]) =>
      vi.fn((input: string | URL | Request) => {
        const url = String(input instanceof Request ? input.url : input);
        if (url.endsWith(`/proof/${fp}/instant`))
          return Promise.resolve(
            new Response(
              JSON.stringify({ status: 'stamped', tokens: tokens.map((token) => ({ kind: 'rfc3161', token })) }),
              { status: 200, headers: { 'content-type': 'application/json' } },
            ),
          );
        return Promise.resolve(new Response('{}', { status: 404 }));
      });
    vi.stubGlobal('fetch', answer([forged]));
    const none = await stampsForBackup([{ id: 'r1', recordFingerprint: fp }], {});
    expect(JSON.stringify(none ?? {})).not.toContain(forged);
    vi.stubGlobal('fetch', answer([forged, pinnedTok]));
    const got = await stampsForBackup([{ id: 'r1', recordFingerprint: fp }], {});
    const kept = JSON.stringify(got ?? {});
    expect(kept).toContain(pinnedTok);
    expect(kept).not.toContain(forged);
    vi.unstubAllGlobals();
  });

  it('the pack for the authority leaves out a forged token and keeps a pinned one', async () => {
    const root = 'ef'.repeat(32);
    const proofWith = (token: string) =>
      ({
        commitment: root,
        root,
        batchId: 'B-20261129-ABCD',
        path: [],
        anchors: [{ kind: 'rfc3161', token }],
      }) as unknown as InclusionProof;
    expect(await tsaOf(proofWith(forger.tokenFor(root)))).toBeUndefined();
    expect((await tsaOf(proofWith(tsa.tokenFor(root))))?.genTime).toMatch(/^\d{4}-/);
    // With no pins at all, nothing goes in.
    expect(await tsaOf(proofWith(tsa.tokenFor(root)), [])).toBeUndefined();
  });
});

describe('the check page', () => {
  it('a conflicting timestamp is said not to be the record’s date, and rests on nothing', () => {
    const rows = whoVouches({
      bound: true,
      proof: 'anchor-reported',
      anchorConfirmed: true,
      testNetwork: false,
      signers: [],
      instant: [
        { tsa: 'DigiCert', at: '2025-07-01T00:00:00Z', conflict: true },
        { tsa: 'FreeTSA', at: '2026-11-28T17:05:20Z' },
      ],
    });
    const [forged, fine] = rows.filter((r) => r.fact.startsWith('A timestamp'));
    expect(forged.who).toContain(
      'The dates disagree: this timestamp is more than 24 hours before this record’s Midnight or Bitcoin date. Rely on the Midnight or Bitcoin date: a timestamp can’t make the record’s date earlier. A batch is sometimes dated on Midnight or Bitcoin days late, so this alone doesn’t show the timestamp is wrong.',
    );
    expect(forged.who).not.toMatch(/forg/i);
    expect(forged.basis).toBe('signed');
    expect(fine.who).not.toContain('The dates disagree');
    expect(fine.basis).toBe('signed');
  });
});
