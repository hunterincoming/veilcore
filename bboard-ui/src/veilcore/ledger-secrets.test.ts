// The import ledger (bulk-import-ledger.ts) keeps whole records for rows that are held or still
// waiting to be confirmed. It is readable storage, so it must never hold a record's secrets:
// "Remove from this browser" takes them only out of the stores that hold records' secrets.
// Records sealed for an import carry none today (their keys are in record-keys.ts); the ledger
// also refuses to write any, so a later change can't put them there.
// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { holdForBackup, loadLedger, saveLedger, sealRows, type Committer } from './bulk-import';
import { batchRows, type BatchPlan } from '../ask/batch';
import { __resetRecordKeysForTests, forgetKeys, keysFor } from './record-keys';
import type { StrainRecord } from './records';

const local = new Map<string, string>();
beforeEach(() => {
  local.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => local.get(k) ?? null,
    setItem: (k: string, v: string) => void local.set(k, v),
    removeItem: (k: string) => void local.delete(k),
    key: (i: number) => [...local.keys()][i] ?? null,
    get length() {
      return local.size;
    },
  });
  vi.stubGlobal('fetch', () => {
    throw new Error('these tests never reach the network');
  });
  __resetRecordKeysForTests();
});

const mother = {
  id: `VEIL-${'1'.padStart(32, '0')}`,
  strainName: 'Blue Dream',
  bredBy: 'Harbour Farm',
  dateCreated: '2026-01-02',
  notes: '',
  taxon: 'Cannabis sativa',
  licenseIds: [],
  recordFingerprint: 'ab'.repeat(32),
} as unknown as StrainRecord;
const plan: BatchPlan = {
  preset: 'clones',
  count: 2,
  baseName: 'Ledger secrets clone',
  bredBy: 'Harbour Farm',
  taxon: 'Cannabis sativa',
  date: '2026-11-07',
  parent: mother,
};
const lost: Committer = () => Promise.resolve({ stored: [], refused: [], retry: 'no answer' });

/** Every stored value that holds any of `needles`. */
const leftIn = (needles: readonly string[]) =>
  [...local].flatMap(([k, v]) => needles.filter((n) => v.includes(n)).map((n) => `${k}: ${n}`));

describe('the import ledger and records’ secrets', () => {
  it.each([
    ['held for a backup', holdForBackup],
    ['sent, with no answer yet', lost],
  ])('a row %s: its record is kept, its secrets never; removed, they are in no stored value', async (_s, commit) => {
    const rows = batchRows(plan);
    await sealRows(rows, { commit, batchSize: 10, gapMs: 0 });
    const ids = rows.map((r) => loadLedger().rows[r.hash].recordId);
    const secrets = ids.flatMap((id) => [keysFor(id)!.recordSecret, keysFor(id)!.recoverySecret]);
    // The ledger has the records (what was typed), and no secret.
    expect(leftIn(['Ledger secrets clone'])).toContain('veilcore.bulk-import.v1: Ledger secrets clone');
    expect(leftIn(secrets).every((l) => l.startsWith('veilcore.record-keys.v1'))).toBe(true);
    for (const id of ids) forgetKeys(id);
    expect(leftIn(secrets)).toEqual([]);
  });

  it('a record handed to the ledger with its secrets is written without them', () => {
    const secret = 'cd'.repeat(32);
    const record = {
      ...mother,
      id: `VEIL-${'2'.padStart(32, '0')}`,
      secrets: { recordSecret: secret, recoverySecret: 'ef'.repeat(32), createdAt: 1 },
    };
    expect(
      saveLedger({
        version: 1,
        rows: { h1: { recordId: record.id, fingerprint: 'ab'.repeat(32), state: 'pending', at: 1, record } },
      }),
    ).toBe(true);
    expect(leftIn([secret])).toEqual([]);
    expect(loadLedger().rows.h1.record?.id).toBe(record.id);
  });
});
