// Records whose keys are only in this browser: no checked backup holds them, and neither does
// the record's own locked copy on VeilCore.
//
// A record's secrets go inside its locked copy (round 4, F5: record-keys.ts sealedSecretsOf),
// and a restored vault key opens that copy and brings them back (adoptSealedSecrets marks such
// keys as in the backup). So once the vault key is in a checked backup and VeilCore holds the
// record's locked copy with these very secrets, a new backup file adds nothing for them: asking
// for one again ("Finish: save your backup") asked a returning holder to redo what was done.
// SPDX-License-Identifier: Apache-2.0

import { keysWithoutBackup } from '../../veilcore/record-keys';
import { rowStateOf } from '../../veilcore/api-store';
import { inOutbox } from '../../veilcore/outbox';
import { vaultKeyIfAny, vaultNeedsBackup } from '../../veilcore/vault';
import { RECORDS_KEY } from '../../veilcore/records';

/** Whether a record's locked copy on VeilCore holds these secrets, under a backed-up vault key. */
export const keysHeldBySealedCopy = (
  record: { readonly id: string; readonly secrets?: { readonly recordSecret?: string } } | undefined,
  recordSecret: string,
  facts: { vaultBackedUp: boolean; state: string | undefined; kept: boolean } | undefined = record
    ? {
        vaultBackedUp: !!vaultKeyIfAny() && !vaultNeedsBackup(),
        state: rowStateOf(RECORDS_KEY, record.id),
        kept: inOutbox(record.id),
      }
    : undefined,
): boolean =>
  !!record &&
  !!facts &&
  facts.vaultBackedUp &&
  facts.state === 'open' &&
  !facts.kept &&
  record.secrets?.recordSecret === recordSecret;

type KeysToCover = { readonly recordSecret: string; readonly dnaOnChain?: unknown };
type RecordWithSecrets = { readonly id: string; readonly secrets?: { readonly recordSecret?: string } };

/**
 * Whether the record's locked copy covers everything these keys hold. The copy carries the two
 * secrets and nothing else (record-keys.ts sealedSecretsOf), so keys with a DNA pairing on
 * Midnight are never covered by it: the pairing's salt is only in this browser until a backup
 * file or the account copy takes it, which is why setDnaOnChain clears the backup mark
 * (independent review of #407).
 */
export const sealedCopyCovers = (
  record: RecordWithSecrets | undefined,
  keys: KeysToCover,
  facts?: Parameters<typeof keysHeldBySealedCopy>[2],
): boolean =>
  keys.dnaOnChain === undefined &&
  (facts ? keysHeldBySealedCopy(record, keys.recordSecret, facts) : keysHeldBySealedCopy(record, keys.recordSecret));

/** The record ids whose keys are only in this browser. */
export const keysOnlyHere = (records: readonly RecordWithSecrets[]): string[] =>
  keysWithoutBackup()
    .filter(
      (k) =>
        !sealedCopyCovers(
          records.find((r) => r.id === k.recordId),
          k,
        ),
    )
    .map((k) => k.recordId);

/**
 * Whether a backup covers this record's keys: a checked backup marked them (a file, or the
 * account copy), or the record's own locked copy on VeilCore covers them under a vault key that
 * is in a checked backup. The one answer the record's key section, its next step and Home's
 * backup line give (new-user run, 15 Dec 2026: a record sealed after a checked backup said "No
 * backup yet" and kept its key date stamp off, while Home said all was well).
 *
 * "Covered" through the locked copy is not "in the file": getting the keys back that way needs
 * both the backup file (for the vault key) and the copy VeilCore stores. So the words for it are
 * "covered by your backup", and what depends on the file itself (the wording when keys are
 * removed from this browser, "Download the backup again") still reads the file's own mark.
 */
export const keysInABackup = (
  record: RecordWithSecrets | undefined,
  keys: (KeysToCover & { readonly backedUpAt?: number }) | undefined,
): boolean => !!keys && (keys.backedUpAt !== undefined || sealedCopyCovers(record, keys));

/**
 * The words on a record's key section that name the backup. Someone whose backup is their passkey
 * copy (the account copy) has no backup file, so for them "covered by your backup" is "your
 * backup", never "your backup file". `vaultVia` is where the vault key's mark came from (vault.ts
 * vaultBackedUpVia), which is what "covered by your backup" rests on.
 */
export const keyBackupWords = (
  vaultVia: 'file' | 'copy' | undefined,
): {
  readonly covered: 'app.plant.keys.covered' | 'app.plant.keys.coveredPasskey';
} => ({
  covered: vaultVia === 'copy' ? 'app.plant.keys.coveredPasskey' : 'app.plant.keys.covered',
});

/**
 * What "Remove from this browser" asks, by what is true after it (removed-keys.test.ts):
 *   - This browser never takes removed keys back by itself: not from the passkey copy, which
 *     drops them at its next save, and not from the record's locked copy (wasForgotten). Only a
 *     backup file that holds them brings them back here, for a passkey user too.
 *   - `lockedCopy`: the record's locked copy on VeilCore holds these keys under a vault key in a
 *     checked backup (useSealedCopyHolds, the strict answer). Then another device gets them back
 *     from it, with the passkey or a backup file: removeLocked (its passkey version names both).
 *   - Otherwise, keys in a backup file the person downloaded (`inFile`, never the passkey copy's
 *     mark: that copy drops them): removeBacked.
 *   - Otherwise a record kept on this device only (`deviceOnly`) has no locked copy at all, and
 *     its secret is taken out of this browser with the keys (records.ts onKeysForgotten):
 *     removeGone says so, and to download a file to keep them.
 *   - Otherwise the record's locked copy isn't known to be saved yet (a save on its way, or no
 *     backup checked): removing them now may lose them for good, which is true whichever way the
 *     save goes (removePending). Never "gone" while a save could still carry them.
 * The dialog offers the download first, and says that this doesn't clear VeilCore from the browser.
 */
export const removeWordsFor = (o: {
  readonly lockedCopy: boolean;
  readonly inFile: boolean;
  readonly deviceOnly: boolean;
}):
  | 'app.plant.keys.removeLocked'
  | 'app.plant.keys.removeBacked'
  | 'app.plant.keys.removeGone'
  | 'app.plant.keys.removePending' =>
  o.lockedCopy
    ? 'app.plant.keys.removeLocked'
    : o.inFile
      ? 'app.plant.keys.removeBacked'
      : o.deviceOnly
        ? 'app.plant.keys.removeGone'
        : 'app.plant.keys.removePending';

/**
 * The no-keys line for a record whose keys were removed from this browser: another device gets
 * them back from the record's locked copy when there is one (removed-keys.test.ts); otherwise only
 * a backup file that holds them does.
 */
export const removedHereWords = (
  lockedCopy: boolean,
): 'app.plant.keys.notHeldRemoved' | 'app.plant.keys.notHeldRemovedGone' =>
  lockedCopy ? 'app.plant.keys.notHeldRemoved' : 'app.plant.keys.notHeldRemovedGone';
