// What Start over and "Remove VeilCore from this device" would lose, said before either runs
// (security review B2): whether a checked backup (a file, or the saved copy) holds the keys,
// changes not sent to VeilCore yet, and documents kept only here.
// SPDX-License-Identifier: Apache-2.0

import { holderKeyIfAny } from '../../veilcore/holder';
import { vaultKeyIfAny, vaultNeedsBackup } from '../../veilcore/vault';
import { hasAnythingToBackUp } from '../../veilcore/backup';
import { deviceOnlyNeedsBackup, unsureCount, type StrainRecord } from '../../veilcore/records';
import { deviceOnlyRecords, deviceOnlyInBackup, outboxRecords } from '../../veilcore/outbox';
import { receivingOnlyHere } from '../../veilcore/transfers';
import { labKeyBackedUp, loadAttester } from '../../veilcore/attester-keys';
import { dealMessagesWaiting } from '../../veilcore/deal-outbox-store';
import { keysOnlyHere } from './keys-only-here';

export type WipeState = {
  /** VeilCore keeps something here that a backup would hold. */
  readonly anything: boolean;
  /** A checked backup or the saved copy holds all of it. */
  readonly backedUp: boolean;
  /** Changes not sent to VeilCore yet: records waiting in the send queue, and deal messages. */
  readonly unsent: number;
  /** Documents kept on this device only, in no checked backup. */
  readonly deviceOnly: number;
  /** Records whose keys no checked backup holds (keys-only-here.ts). */
  readonly keysOnlyHere: readonly string[];
  /** Delivery codes being received that no checked backup holds. */
  readonly receiving: number;
  /** Record changes waiting on a correction's answer. */
  readonly unsure: number;
};

export const wipeState = (records: readonly StrainRecord[]): WipeState => {
  const onlyHere = keysOnlyHere(records);
  const receiving = receivingOnlyHere().length;
  const local = Object.values(deviceOnlyRecords()).filter(
    (r) =>
      !deviceOnlyInBackup(r.id as string, typeof r.recordFingerprint === 'string' ? r.recordFingerprint : undefined),
  ).length;
  const lab = loadAttester() !== null;
  const anything = hasAnythingToBackUp();
  // A holder key with no vault key has no mark of its own: only a set with nothing in it counts
  // as safe then (nothing sealed yet means nothing a backup would bring back).
  const keysSafe = vaultKeyIfAny() !== null ? !vaultNeedsBackup() : holderKeyIfAny() === null || records.length === 0;
  return {
    anything,
    backedUp:
      !anything ||
      (keysSafe && onlyHere.length === 0 && receiving === 0 && !deviceOnlyNeedsBackup() && (!lab || labKeyBackedUp())),
    unsent: Object.keys(outboxRecords()).length + dealMessagesWaiting(),
    deviceOnly: local,
    keysOnlyHere: onlyHere,
    receiving,
    unsure: unsureCount(),
  };
};
