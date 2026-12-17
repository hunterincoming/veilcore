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
import { useRestoreUnlockWord } from './KeepSafe';

export type WayBackWords = {
  readonly way: WayBack;
  /** "a passkey", or "this device's lock". */
  readonly how: string;
  /** A restore line in this person's way back, with `{how}` filled in. `tr` for a record's own kind of words. */
  readonly say: (key: AppKey, vars?: Record<string, string>, tr?: Pick<Translator, 't'>) => string;
};

/** The way back in this browser, and its words. */
export const useWayBack = (): WayBackWords => {
  const page = useT();
  const word = useRestoreUnlockWord();
  // Asked again when the vault key or its backup mark changes.
  useVaultNeedsBackup();
  const way = wayBackHere();
  const how = page.t(`app.account.how.${word}` as AppKey);
  return {
    way,
    how,
    say: (key, vars, tr = page) => tr.t(restoreKey(key, way), { ...vars, how }),
  };
};

/** The same words outside a screen (a sentence a function returns): "a passkey" for {how}. */
export const wayBackSay = (key: AppKey, tr: Pick<Translator, 't'>, vars?: Record<string, string>): string =>
  tr.t(restoreKey(key, wayBackHere()), { ...vars, how: tr.t('app.account.how.passkey') });
