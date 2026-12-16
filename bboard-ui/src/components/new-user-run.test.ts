// The new-user run on veilcore.org (15–16 Dec 2026): the states a first-time user saw disagree,
// each read from one source now.
// SPDX-License-Identifier: Apache-2.0
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { keysHeldBySealedCopy } from './flow/keys-only-here';
import { keyStampAllowed } from './chain/stamp-gate';
import { nextBatchRow, usualWaitWords } from './flow/dating-words';
import { recordDateRow } from './flow/plant-status-words';
import { dateSettled } from './verify/useAnchorCheck';
import { makeTranslator, enT } from '../i18n/translate';
import { appDe } from '../i18n/app/de';
import { appEn } from '../i18n/app/en';
import { appEs } from '../i18n/app/es';
import { appFr } from '../i18n/app/fr';
import { appJa } from '../i18n/app/ja';
import { progressWords } from './chain/progress-words';
import { downloadedLine, downloadedSoFarLine } from '../veilcore/chain/zk-material';
import type { ProofState } from '../veilcore/proofs';

const APPS = { en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa } as const;
const SECRET = 'ab'.repeat(32);

describe('a record sealed after the full backup was checked (items 2 and 5)', () => {
  const record = { id: 'VEIL-2', secrets: { recordSecret: SECRET } };
  const safe = { vaultBackedUp: true, state: 'open', kept: false };

  it('its keys count as in the backup: its locked copy holds them under the backed-up vault key', () => {
    expect(keysHeldBySealedCopy(record, SECRET, safe)).toBe(true);
    // Not before the vault key is in a checked backup, not while the copy waits to be sent, and
    // never for other keys than the ones the copy holds.
    expect(keysHeldBySealedCopy(record, SECRET, { ...safe, vaultBackedUp: false })).toBe(false);
    expect(keysHeldBySealedCopy(record, SECRET, { ...safe, kept: true })).toBe(false);
    expect(keysHeldBySealedCopy(record, SECRET, { ...safe, state: undefined })).toBe(false);
    expect(keysHeldBySealedCopy(record, 'cd'.repeat(32), safe)).toBe(false);
  });

  it('its key date stamp is allowed without a second, per-record file', () => {
    const keys: { backedUpAt?: number } = {};
    expect(keyStampAllowed(keys, { deviceOnly: false, inCheckedFile: false })).toBe(false);
    expect(keyStampAllowed(keys, { deviceOnly: false, inCheckedFile: false, inSealedCopy: true })).toBe(true);
    expect(keyStampAllowed({ ...keys, backedUpAt: 1 }, { deviceOnly: false, inCheckedFile: false })).toBe(true);
    // A document kept on this device only still needs the checked file that holds it (B3).
    expect(keyStampAllowed(keys, { deviceOnly: true, inCheckedFile: false, inSealedCopy: true })).toBe(false);
    expect(keyStampAllowed(undefined, { deviceOnly: false, inCheckedFile: false, inSealedCopy: true })).toBe(false);
  });
});

describe('how long a record waits for its date (item 3)', () => {
  it('on the main network: how long it usually takes, from the job’s own interval', () => {
    expect(nextBatchRow(enT, 60, false)).toEqual({
      value: 'with the next group of records',
      sub: 'usually within the hour',
    });
    expect(usualWaitWords(enT, 30)).toBe('usually within 30 minutes');
    expect(usualWaitWords(enT, 120)).toBe('usually within 2 hours');
    expect(nextBatchRow(enT, undefined, false)).toEqual({ value: 'with the next group of records' });
    // On a test network it still says how often.
    expect(nextBatchRow(enT, 5, true).sub).toBe('about every 5 minutes on the test network');
    expect(recordDateRow({ status: 'none' }, undefined, enT, nextBatchRow(enT, 60, false))).toEqual({
      mark: 'wait',
      value: 'with the next group of records',
      sub: 'usually within the hour',
    });
  });

  it('is said in every language, with no placeholder left', () => {
    for (const [lang, d] of Object.entries(APPS)) {
      const tr = makeTranslator(lang as keyof typeof APPS, d);
      for (const n of [1, 5, 60, 90, 180]) expect(usualWaitWords(tr, n), `${lang} ${n}`).not.toMatch(/[{}]/);
    }
  });

  it('a page asks again until the date is settled on Midnight', () => {
    const reported = {
      status: 'anchor-reported',
      proof: { root: 'ab', anchor: { txHash: 'cd' } },
    } as never as ProofState;
    expect(dateSettled('checking', undefined)).toBe(false);
    expect(dateSettled({ status: 'none' }, undefined)).toBe(false);
    expect(dateSettled({ status: 'pending', proof: {} } as never, undefined)).toBe(false);
    expect(dateSettled(reported, 'checking')).toBe(false);
    expect(dateSettled(reported, { status: 'unreachable', reason: 'x' })).toBe(false);
    expect(dateSettled(reported, { status: 'failed', reason: 'x', notFound: true })).toBe(false);
    expect(dateSettled(reported, { status: 'checked' } as never)).toBe(true);
    expect(dateSettled(reported, { status: 'failed', reason: 'x' })).toBe(true);
  });
});

describe('plain words on the key date stamp (items 6 and 9)', () => {
  const JARGON = /anchor|on-chain|verank|anclad|ancr|アンカー|オンチェーン/i;
  it('the stamped key says what happened without "anchored" or "on-chain identity", in all five languages', () => {
    for (const [lang, d] of Object.entries(APPS))
      for (const k of [
        'app.plant.anchor.anchored',
        'app.plant.anchor.label',
        'app.plant.anchor.title',
        'app.plant.anchor.anchorTest',
        'app.plant.anchor.chainClock',
        'app.plant.keys.notIdentity',
        'app.prove.own.copyChecker',
        'app.prove.own.stampFirst',
        'app.err.chain.noIdentity',
        'app.err.chain.noIdentityToCheck',
      ] as const)
        expect(d[k], `${lang} ${k}`).not.toMatch(JARGON);
  });
  it('the chain’s time is said in UTC, like the record’s dates', () => {
    const panel = fs.readFileSync(
      path.join(path.dirname(fileURLToPath(import.meta.url)), 'chain/AnchorOnChainPanel.tsx'),
      'utf8',
    );
    expect(panel).toMatch(/chainClock', \{ when: utcStamp\(anchored\.anchoredAt\) \}/);
    expect(panel).not.toMatch(/localStamp/);
  });
});

describe('the proving files (item 7)', () => {
  it('never say "first time only": each kind of proof downloads its own once', () => {
    for (const d of Object.values(APPS))
      for (const k of [
        'app.chain.progress.keys',
        'app.chain.progress.params',
        'app.chain.progress.downloaded',
        'app.chain.progress.downloadedSoFar',
      ] as const)
        expect(d[k]).not.toMatch(
          /first time only|nur beim ersten Mal|solo la primera vez|la première fois seulement|初回のみ/,
        );
    // The English the prover says is matched, so it is said in the visitor's language.
    const ja = makeTranslator('ja', appJa);
    expect(progressWords(downloadedLine(3_100_000, 8_300_000), ja)).toBe(
      '証明用のファイルをダウンロードしています（証明の種類ごとに一度）：3.1 / 8.3 MB…',
    );
    expect(progressWords(downloadedSoFarLine(3_100_000), enT)).toBe(
      'Downloading the proving files (once for each kind of proof): 3.1 MB so far…',
    );
  });
});
