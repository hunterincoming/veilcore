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
// known.
//
// The first yes needs the strict check. After that the yes is kept, without the strict check,
// for as long as it is still true of the same secrets: the row is still open and not waiting to
// be sent again, the record still carries those secrets, there is no DNA pairing, and the vault
// key is still in a checked backup (keys-only-here.ts sealedCopyCovers). An edit to a covered
// record puts a save in flight, and the strict check is then false for a moment, but the copy
// the registry already holds has the same two secrets: saying "No backup yet" then, and turning
// the stamp off, was false (third review of #407). The yes goes at once when the secrets change,
// a pairing appears, or any of the rest stops holding.
//
// While the answer is no and could become yes, it is asked again: after 2 seconds, then less and
// less often, up to every 30 seconds, for as long as the page is open (it used to give up after a
// minute, and a save that landed later left the page wrong until reloaded). Nothing is sent: the
// check reads what this browser already knows.
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useSyncExternalStore } from 'react';
import { isStoredAsIs } from '../../veilcore/api-store';
import { RECORDS_KEY, type StrainRecord } from '../../veilcore/records';
import { useVaultNeedsBackup } from '../../veilcore/vault';
import { keysWithoutBackup } from '../../veilcore/record-keys';
import { sealedCopyCovers } from './keys-only-here';

/** The wait before the nth re-ask (0 first): 2 s, 3 s, 4.5 s … up to 30 s, and then for ever. */
export const holdsRecheckDelay = (n: number): number => Math.min(2000 * 1.5 ** Math.min(n, 20), 30_000);

type Keys = { readonly recordSecret: string; readonly dnaOnChain?: unknown; readonly backedUpAt?: number };

const answers = new Map<string, boolean>();
/** The secrets each record's strict yes was established for. */
const established = new Map<string, string>();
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
export const __forgetSealedCopyAnswers = (): void => {
  answers.clear();
  established.clear();
};
/** The answer as it stands (false until a watcher has established it). */
export const sealedCopyAnswer = (id: string): boolean => answers.get(id) ?? false;

/**
 * One look at one record: the answer, by the rule at the top of this file.
 *   - `loose` false (the row isn't open, it waits to be sent, the secrets differ, a pairing, the
 *     vault key not backed up): no, and any earlier yes is forgotten.
 *   - a yes established for these same secrets: yes, without asking `strict`.
 *   - otherwise: no until `strict` says yes, which establishes it.
 */
export const lookAtSealedCopy = async (o: {
  id: string;
  secret: string | undefined;
  loose: () => boolean;
  strict: () => Promise<boolean>;
  /** Called with the answer as soon as it is known (a no before `strict` is awaited). */
  say?: (yes: boolean) => void;
}): Promise<boolean> => {
  const say = o.say ?? (() => undefined);
  if (!o.secret || !o.loose()) {
    established.delete(o.id);
    say(false);
    return false;
  }
  if (established.get(o.id) === o.secret) {
    say(true);
    return true;
  }
  // Other secrets than the yes was for (or no yes yet): no, at once, until the strict check passes.
  established.delete(o.id);
  say(false);
  const yes = await o.strict().catch(() => false);
  // Only if nothing changed while it was asked.
  if (yes && o.loose()) {
    established.set(o.id, o.secret);
    say(true);
    return true;
  }
  return false;
};

/**
 * Keeps one record's answer up to date until `stop()`. `could` says whether a no can still become
 * a yes (keys held, no DNA pairing, the vault key backed up). Apart from React so its timing can
 * be tested.
 */
export const watchSealedCopy = (o: {
  id: string;
  secret: string | undefined;
  loose: () => boolean;
  strict: () => Promise<boolean>;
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
    const yes = await lookAtSealedCopy({ ...o, say: (v) => live && publish(o.id, v) });
    if (!live) return;
    // A yes is looked at again too, more slowly: it is dropped the moment it stops being true.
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
    const w = watchSealedCopy({
      id: record.id,
      secret,
      loose: () => !!keys && sealedCopyCovers(record, keys),
      strict: () => isStoredAsIs(RECORDS_KEY, record),
      could: () => !!keys && !paired && !vaultUnbacked,
    });
    return () => w.stop();
    // `record` is a new object whenever the record changes (records.ts), so this looks again then.
  }, [record, secret, paired, vaultUnbacked]);
  return useSyncExternalStore(
    subscribe,
    () => (id ? sealedCopyAnswer(id) : false),
    () => false,
  );
};

/**
 * The record ids whose keys no backup covers, by the strict rule, for something that can't be
 * undone (wiping this device: wipe-state.ts). A record whose first save is still in flight is
 * not covered. One look each; nothing is sent.
 */
export const keysOnlyHereStrict = async (records: readonly StrainRecord[]): Promise<string[]> => {
  const out: string[] = [];
  for (const k of keysWithoutBackup()) {
    const record = records.find((r) => r.id === k.recordId);
    const yes =
      !!record &&
      (await lookAtSealedCopy({
        id: k.recordId,
        secret: k.recordSecret,
        loose: () => sealedCopyCovers(record, k),
        strict: () => isStoredAsIs(RECORDS_KEY, record),
      }));
    if (!yes) out.push(k.recordId);
  }
  return out;
};

/**
 * Whether a backup covers this record's keys, as every part of a page says it: a checked backup
 * marked them, or the record's locked copy covers them (the strict answer above).
 */
export const useKeysCovered = (record: StrainRecord | undefined, keys: Keys | undefined): boolean => {
  const sealed = useSealedCopyHolds(record, keys);
  return !!keys && (keys.backedUpAt !== undefined || sealed);
};
