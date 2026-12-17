// The app's one way to say how someone gets their records back (veilcore/way-back.ts): for a
// passkey user both routes, "with {how}, or the backup file you saved", where {how} is this
// device's word for unlocking a passkey, as on Home (app.home.restoreFirstText); for everyone else
// the file, as before. Every screen that tells a person to restore asks here.
// SPDX-License-Identifier: Apache-2.0

import { useT } from '../../i18n/app';
import type { Translator } from '../../i18n/translate';
import type { AppKey } from '../../i18n/app/en';
import { useVaultNeedsBackup } from '../../veilcore/vault';
import { restoreKey, wayBackHere, type WayBack } from '../../veilcore/way-back';
import { wasForgotten } from '../../veilcore/record-keys';
import { useRestoreUnlockWord } from './KeepSafe';

export type WayBackWords = {
  /** The way back for this record in this browser: "file" for keys removed here (below). */
  readonly way: WayBack;
  /** The person's own way back, whatever happened to the record. */
  readonly home: WayBack;
  /** The record's keys were removed from this browser on purpose (record-keys.ts wasForgotten). */
  readonly removedHere: boolean;
  /** "a passkey", or "this device's lock". */
  readonly how: string;
  /** A restore line in this person's way back, with `{how}` filled in. `tr` for a record's own kind of words. */
  readonly say: (key: AppKey, vars?: Record<string, string>, tr?: Pick<Translator, 't'>) => string;
  /** The same, in the person's own way back (`home`), for lines about another device. */
  readonly sayHome: (key: AppKey, vars?: Record<string, string>, tr?: Pick<Translator, 't'>) => string;
};

/**
 * The way back in this browser, and its words. With `recordId`, for that record: keys removed
 * from this browser on purpose are never taken back here by the passkey restore (the passkey copy
 * drops them at its next save, and the record's locked copy isn't taken back: removed-keys.test.ts),
 * so for them this browser's way back is a backup file that holds them, and nothing else.
 * The caller re-renders when the record's keys change (useRecordKeys), which is when this changes.
 */
export const useWayBack = (recordId?: string): WayBackWords => {
  const page = useT();
  const word = useRestoreUnlockWord();
  // Asked again when the vault key or its backup mark changes.
  useVaultNeedsBackup();
  const home = wayBackHere();
  const removedHere = !!recordId && wasForgotten(recordId);
  const way: WayBack = removedHere ? 'file' : home;
  const how = page.t(`app.account.how.${word}` as AppKey);
  return {
    way,
    home,
    removedHere,
    how,
    say: (key, vars, tr = page) => tr.t(restoreKey(key, way), { ...vars, how }),
    sayHome: (key, vars, tr = page) => tr.t(restoreKey(key, home), { ...vars, how }),
  };
};

/** The same words outside a screen (a sentence a function returns): "a passkey" for {how}. */
export const wayBackSay = (key: AppKey, tr: Pick<Translator, 't'>, vars?: Record<string, string>): string =>
  tr.t(restoreKey(key, wayBackHere()), { ...vars, how: tr.t('app.account.how.passkey') });
