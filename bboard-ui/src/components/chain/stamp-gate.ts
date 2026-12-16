// Whether a record's key may be date stamped yet (AnchorOnChainPanel.tsx): only once a backup
// holds the key. For a document kept on this device only that means a checked file holding the
// document itself (security review B3): the account copy never holds it, so a "backed up" mark on
// its key, from wherever, is not enough on its own.
// SPDX-License-Identifier: Apache-2.0

//
// "A backup holds the key" is one answer everywhere (keys-only-here.ts keysInABackup): a checked
// backup marked it, or the record's locked copy on VeilCore holds it under a vault key that is in
// a checked backup. The full backup, saved and checked once, so counts for every record sealed
// after it (new-user run, 15 Dec 2026: the button stayed off until a second, per-record file).
export const keyStampAllowed = (
  keys: { readonly backedUpAt?: number; readonly backedUpVia?: 'copy' } | undefined,
  doc: { readonly deviceOnly: boolean; readonly inCheckedFile: boolean; readonly inSealedCopy?: boolean },
): boolean => !!keys && (!!keys.backedUpAt || !!doc.inSealedCopy) && (!doc.deviceOnly || doc.inCheckedFile);
