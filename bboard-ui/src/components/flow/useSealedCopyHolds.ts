// Whether a record's locked copy on VeilCore covers its keys, as the registry holds it now.
//
// keys-only-here.ts answers from what this browser last knew (the row is open, nothing waits to
// be sent). A screen that says "covered by your backup", or turns on something that can't be
// undone (the key's date stamp), asks the stricter question: the registry holds exactly this row
// as this browser last saved it, with no save in flight (api-store.ts isStoredAsIs).
//
// One answer per record for the whole page (review of #407): every part that shows it (the key
// section, the status row, the next step, the stamp's gate) reads the same stored value, so
// during a save in flight none says "covered" while another says "No backup yet". False until
// known. While the answer is no and could become yes, it is asked again: after 2 seconds, then
// less and less often, up to every 30 seconds, for as long as the page is open (it used to give
// up after a minute, and a save that landed later left the page wrong until reloaded). Nothing
// is sent: the check reads what this browser already knows.
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useSyncExternalStore } from 'react';
import { isStoredAsIs } from '../../veilcore/api-store';
import { RECORDS_KEY, type StrainRecord } from '../../veilcore/records';
import { useVaultNeedsBackup } from '../../veilcore/vault';
import { sealedCopyCovers } from './keys-only-here';

/** The wait before the nth re-ask (0 first): 2 s, 3 s, 4.5 s … up to 30 s, and then for ever. */
export const holdsRecheckDelay = (n: number): number => Math.min(2000 * 1.5 ** Math.min(n, 20), 30_000);

type Keys = { readonly recordSecret: string; readonly dnaOnChain?: unknown; readonly backedUpAt?: number };

const answers = new Map<string, boolean>();
const listeners = new Set<() => void>();
const publish = (id: string, yes: boolean): void => {
  if ((answers.get(id) ?? false) === yes) return;
  answers.set(id, yes);
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
/** For tests: forget every answer. */
export const __forgetSealedCopyAnswers = (): void => answers.clear();

/**
 * Keeps one record's answer up to date until `stop()`. `check` is the strict question; `could`
 * says whether a no can still become a yes (keys held, no DNA pairing, the vault key backed up).
 * Apart from React so its timing can be tested.
 */
export const watchSealedCopy = (o: {
  id: string;
  check: () => Promise<boolean>;
  could: () => boolean;
  set?: (fn: () => void, ms: number) => unknown;
  clear?: (t: unknown) => void;
}): { stop: () => void } => {
  const set = o.set ?? ((fn, ms) => setTimeout(fn, ms));
  const clear = o.clear ?? ((t) => clearTimeout(t as ReturnType<typeof setTimeout>));
  let live = true;
  let timer: unknown;
  let n = 0;
  const ask = async () => {
    timer = undefined;
    const yes = await o.check().catch(() => false);
    if (!live) return;
    publish(o.id, yes);
    // A yes is watched too, more slowly: a later change to the record puts a save in flight again.
    if (yes || o.could()) timer = set(() => void ask(), yes ? 30_000 : holdsRecheckDelay(n++));
  };
  void ask();
  return {
    stop: () => {
      live = false;
      if (timer !== undefined) clear(timer);
    },
  };
};

export const useSealedCopyHolds = (record: StrainRecord | undefined, keys: Keys | undefined): boolean => {
  const vaultUnbacked = useVaultNeedsBackup();
  const id = record?.id ?? '';
  const secret = keys?.recordSecret;
  const paired = keys?.dnaOnChain !== undefined;
  useEffect(() => {
    if (!record) return;
    const could = !!keys && !paired && !vaultUnbacked;
    const w = watchSealedCopy({
      id: record.id,
      check: async () => could && sealedCopyCovers(record, keys) && (await isStoredAsIs(RECORDS_KEY, record)),
      could: () => could,
    });
    return () => w.stop();
    // `record` is a new object whenever the record changes (records.ts), so this re-asks then.
  }, [record, secret, paired, vaultUnbacked]);
  return useSyncExternalStore(
    subscribe,
    () => (id ? (answers.get(id) ?? false) : false),
    () => false,
  );
};

/**
 * Whether a backup covers this record's keys, as every part of a page says it: a checked backup
 * marked them, or the record's locked copy covers them (the strict answer above).
 */
export const useKeysCovered = (record: StrainRecord | undefined, keys: Keys | undefined): boolean => {
  const sealed = useSealedCopyHolds(record, keys);
  return !!keys && (keys.backedUpAt !== undefined || sealed);
};
