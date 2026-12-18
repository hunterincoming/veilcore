// What this browser keeps about collection imports (bulk-import.ts): which rows became which
// records. Apart from the importer so Home can read it (which plants came from an import,
// and so have their key date stamps queued) without loading the file readers.
// SPDX-License-Identifier: Apache-2.0

import type { StrainRecord } from './records';

export const LEDGER_KEY = 'veilcore.bulk-import.v1';

/**
 * held     sealed in this browser and kept for the backup, never sent (holdForBackup writes it)
 * pending  sent, or about to be: it may have landed, so it is only ever sent again as itself
 * sealed   the registry has it
 */
export type LedgerState = 'held' | 'pending' | 'sealed';

export type LedgerEntry = {
  readonly recordId: string;
  readonly fingerprint: string;
  readonly state: LedgerState;
  readonly at: number;
  /** The whole record while it is waiting to be confirmed (it is what the registry gets anyway). */
  readonly record?: StrainRecord;
  /** A held row's job ("Do it for me", ask-job/store.ts): only that job may drop it or reuse it. */
  readonly job?: string;
};

export type Ledger = { version: 1; rows: Record<string, LedgerEntry> };

export const loadLedger = (): Ledger => {
  try {
    const v = JSON.parse(localStorage.getItem(LEDGER_KEY) ?? 'null') as Ledger | null;
    if (v && v.version === 1 && v.rows && typeof v.rows === 'object') return v;
  } catch {
    /* nothing kept, or unreadable: start empty */
  }
  return { version: 1, rows: {} };
};

/**
 * A row's record as the ledger keeps it: never with its secrets. Records sealed for an import
 * carry none (the keys are in record-keys.ts, and records.ts adds them to a record only as it
 * saves it), so this changes nothing today. It is here so no later change can put them in this
 * readable store, where "Remove from this browser" wouldn't find them.
 */
const kept = (e: LedgerEntry): LedgerEntry => {
  if (!e.record || !('secrets' in e.record)) return e;
  const { secrets: _gone, ...record } = e.record;
  void _gone;
  return { ...e, record };
};

/** False when this browser won't keep it (private window, full storage). */
export const saveLedger = (l: Ledger): boolean => {
  try {
    const rows = Object.fromEntries(Object.entries(l.rows).map(([h, e]) => [h, kept(e)]));
    localStorage.setItem(LEDGER_KEY, JSON.stringify({ ...l, rows }));
    return true;
  } catch {
    return false;
  }
};

/** Every record an import in this browser made, oldest first. */
export const importedRecordIds = (ledger: Ledger = loadLedger()): string[] =>
  Object.values(ledger.rows)
    .filter((e) => e.state === 'sealed' && typeof e.recordId === 'string')
    .sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
    .map((e) => e.recordId);
