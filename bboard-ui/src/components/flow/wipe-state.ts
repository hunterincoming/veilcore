// What Start over and "Remove VeilCore from this device" would lose, said before either runs
// (security review B2): whether a checked backup (a file, or the saved copy) holds everything a
// backup carries, what of it no checked backup holds, changes not sent to VeilCore yet, and
// record changes still waiting on an answer.
//
// "Backed up" is read from the same list as "is there anything to back up" (backup.ts
// backupParts), so nothing the backup file carries can be left out of the question.
// SPDX-License-Identifier: Apache-2.0

import { backupParts, type BackupPart } from '../../veilcore/backup';
import { unsureCount, type StrainRecord } from '../../veilcore/records';
import { outboxRecords } from '../../veilcore/outbox';
import { dealMessagesWaiting } from '../../veilcore/deal-outbox-store';
import { enT, type Translator } from '../../i18n/translate';
import { keysWithoutBackup } from '../../veilcore/record-keys';

export type WipeState = {
  /** VeilCore keeps something here that a backup would hold. */
  readonly anything: boolean;
  /** A checked backup or the saved copy holds all of it. */
  readonly backedUp: boolean;
  /** For each kind a backup carries, what of it no checked backup holds (only kinds with some). */
  readonly notBackedUp: Partial<Record<BackupPart, readonly string[]>>;
  /** Changes not sent to VeilCore yet: records waiting in the send queue, and deal messages. */
  readonly unsent: number;
  /** Record changes waiting on a correction's answer. */
  readonly unsure: number;
};

/**
 * `recordKeysOnlyHere`: the records whose keys no backup covers, by the strict rule
 * (useSealedCopyHolds.ts keysOnlyHereStrict: the registry holds the record's locked copy as
 * saved, so a first save still in flight is not covered). A wipe can't be undone, so this screen
 * never goes by the looser rule Home's line uses (third review of #407). Until the strict answer
 * is in, every record with no backup mark of its own counts as not covered.
 */
export const wipeState = (
  records: readonly StrainRecord[],
  recordKeysOnlyHere: readonly string[] = keysWithoutBackup().map((k) => k.recordId),
): WipeState => {
  void records;
  const parts = backupParts({ recordKeysOnlyHere: [...recordKeysOnlyHere] });
  const notBackedUp: Partial<Record<BackupPart, readonly string[]>> = {};
  for (const p of parts) if (p.notBackedUp.length > 0) notBackedUp[p.part] = p.notBackedUp;
  const anything = parts.some((p) => p.present);
  return {
    anything,
    backedUp: !anything || Object.keys(notBackedUp).length === 0,
    notBackedUp,
    unsent: Object.keys(outboxRecords()).length + dealMessagesWaiting(),
    unsure: unsureCount(),
  };
};

/**
 * The question's "what will be lost" lines, one per kind, in the visitor's language. The same in
 * both dialogs: each says what happens, not which button does it. The keys themselves ('keys':
 * the holder and vault keys) are said by the backup line under these, not here.
 */
export const wipeLostLines = (s: WipeState, tr: Translator = enT): string[] => {
  const n = (part: BackupPart) => s.notBackedUp[part]?.length ?? 0;
  const lines: string[] = [];
  if (s.unsent > 0) lines.push(tr.tp('app.wipe.unsent', s.unsent));
  if (n('deviceOnly') > 0) lines.push(tr.tp('app.wipe.deviceOnly', n('deviceOnly')));
  if (n('recordKeys') > 0) lines.push(tr.tp('app.wipe.lost.recordKeys', n('recordKeys')));
  if (n('labKey') > 0) lines.push(tr.t('app.wipe.lost.labKey'));
  if (n('deliveries') > 0) lines.push(tr.tp('app.wipe.lost.deliveries', n('deliveries')));
  if (n('heldLicenses') > 0) lines.push(tr.tp('app.wipe.lost.heldLicenses', n('heldLicenses')));
  if (n('issuerDeals') > 0) lines.push(tr.tp('app.wipe.lost.issuerDeals', n('issuerDeals')));
  if (n('lender') > 0) lines.push(tr.t('app.wipe.lost.lender'));
  if (n('receiving') > 0) lines.push(tr.tp('app.wipe.lost.receiving', n('receiving')));
  if (s.unsure > 0) lines.push(tr.tp('app.wipe.lost.unsure', s.unsure));
  return lines;
};
