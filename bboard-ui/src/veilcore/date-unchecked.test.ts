// A registry that couldn't be asked (review of PR #243, N2): a failed proof lookup is its own
// state, said as "couldn't be checked right now, try again", never as "not dated" or "not yet",
// on the pack, the certificate, the record page and the breeding history's evidence.
// SPDX-License-Identifier: Apache-2.0

import { afterEach, describe, expect, it, vi } from 'vitest';
import { proofFor, proofUnreachable } from './proofs';
import { dateFactsOf } from './authority-pack-gather';
import { dateLines } from './authority-pack';
import { gatherEvidence } from './evidence/bundle';
import type { StrainRecord } from './records';
import { recordDateRow } from '../components/flow/plant-status-words';
import { certificateDateLine } from '../components/wizard/certificate-summary';
import { enT, makeTranslator } from '../i18n/translate';
import { appJa } from '../i18n/app/ja';

const FP = 'ab'.repeat(32);
const ja = makeTranslator('ja', appJa);
const answer = (status: number) => () => Promise.resolve(new Response('{}', { status }));
const failures: [string, () => Promise<Response>][] = [
  ['no network', () => Promise.reject(new TypeError('offline'))],
  ['503', answer(503)],
  ['502', answer(502)],
  ['429', answer(429)],
  ['unreadable', () => Promise.resolve(new Response('not json', { status: 200 }))],
];
// A 200 whose body isn't a proof of this record (review of #253, S1): couldn't check, never "not in
// a batch", and never dated.
const ok = (body: unknown) => () => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
const unusable: [string, () => Promise<Response>][] = [
  ['an empty object', ok({})],
  ['null', ok(null)],
  ['a list', ok([])],
  [
    'a proof of another record',
    ok({ commitment: 'cd'.repeat(32), root: 'cd'.repeat(32), batchId: 'B-20261128-0001', path: [] }),
  ],
  [
    'a path that doesn’t fold',
    ok({
      commitment: FP,
      root: 'ef'.repeat(32),
      batchId: 'B-20261128-0001',
      path: [{ sibling: '01'.repeat(32), siblingIsLeft: false }],
    }),
  ],
];

afterEach(() => vi.unstubAllGlobals());

describe('a proof lookup that failed', () => {
  it('only the registry’s 404 is "not in a batch"', async () => {
    vi.stubGlobal('fetch', answer(404));
    const s = await proofFor(FP);
    expect(s).toEqual({ status: 'none' });
    expect(proofUnreachable(s)).toBe(false);
  });

  it.each([...failures, ...unusable])('%s: unreachable, on every page that shows the date', async (_what, f) => {
    vi.stubGlobal('fetch', f);
    const s = await proofFor(FP);
    expect(proofUnreachable(s)).toBe(true);

    // The pack.
    const d = await dateFactsOf({ id: 'VEIL-U', recordFingerprint: FP } as StrainRecord, {
      proof: () => Promise.resolve(s),
      anchor: () => undefined,
    });
    expect(d).toEqual({ state: 'unchecked' });
    expect(dateLines(d, enT)).toEqual([
      'The date couldn’t be checked when the pack was made. Make the pack again in a minute.',
    ]);
    expect(dateLines(d, ja)[0]).toContain('日付を確認できませんでした');
    for (const line of [...dateLines(d, enT), ...dateLines(d, ja)]) {
      expect(line).not.toMatch(/not dated|no Midnight date/i);
      expect(line).not.toBe(ja.t('app.pack.date.none'));
    }

    // The certificate (and its summary's `anchored`).
    const cert = certificateDateLine(s);
    expect(cert).toBe('Couldn’t be checked when this certificate was made. Try again in a minute.');
    expect(cert).not.toMatch(/Not yet/);

    // The record page's date row: never "waiting for a batch" or "in the next batch".
    const row = recordDateRow(s, undefined, enT, { value: 'in the next batch' });
    expect(row.value).toBe('date not checked right now; try again in a minute');
    expect(recordDateRow(s, undefined, ja).value).toBe(ja.t('app.plant.dateUnchecked'));
  });

  it('a record the registry hasn’t batched still reads as not dated yet', async () => {
    vi.stubGlobal('fetch', answer(404));
    const s = await proofFor(FP);
    expect(certificateDateLine(s)).toMatch(/^Not yet\./);
    expect(recordDateRow(s, undefined, enT).value).toBe('waiting for a batch');
    const d = await dateFactsOf({ id: 'VEIL-N', recordFingerprint: FP } as StrainRecord, {
      proof: () => Promise.resolve(s),
      anchor: () => undefined,
    });
    expect(dateLines(d, enT)).toEqual(['Not dated on any network yet.']);
  });

  // 'unreadable' included: the public route's readJson throws on it, which is the same refusal.
  it.each(failures)(
    'the breeding history’s evidence (%s): nothing is made rather than "not dated"',
    async (_what, f) => {
      const g = await gatherEvidence({ id: 'VEIL-U', recordFingerprint: FP }, f);
      expect(g).toEqual({ error: expect.stringMatching(/Couldn’t reach VeilCore/) as unknown });
    },
  );
});
