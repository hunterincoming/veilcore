// How someone gets their records back, said one way everywhere (wording follow-ups to #407).
//
// Someone whose backup is their passkey copy (the account copy, account-copy.ts) has no backup
// file to restore. Every line that tells a person to get their records or keys back asks this
// module which way they have:
//
//   passkey  the vault key's backup mark says it came from the passkey copy (vault.ts
//            vaultBackedUpVia), or this browser remembers a passkey copy (its record in
//            localStorage; a browser that has lost the vault key, whose records are locked, still
//            remembers the copy). The line gives both routes, as Home's app.home.restoreFirstText
//            does: "with {how}, or the backup file you saved". The file route is never dropped.
//   file     anything else: the line says the file, as it always has.
//
// No imports but types: the Home Screen start page (site/HomeScreenStart.tsx) is in the first
// download and reads this too (load-split.test.ts).
// SPDX-License-Identifier: Apache-2.0

import type { AppKey } from '../i18n/app/en';

export type WayBack = 'passkey' | 'file';

/** Where vault.ts and account-copy.ts keep what this reads (their own constants, not imported). */
export const VAULT_STORE = 'veilcore.vault.v1';
export const COPY_STORE = 'veilcore.account-copy.v1';

/** The way back, from what those two keep (each null when absent). Pure: tests hand in the values. */
export const wayBackFrom = (vaultRaw: string | null, copyRaw: string | null): WayBack => {
  try {
    const v = vaultRaw ? (JSON.parse(vaultRaw) as { backedUpAt?: unknown; backedUpVia?: unknown } | null) : null;
    if (v && typeof v.backedUpAt === 'number' && v.backedUpVia === 'copy') return 'passkey';
  } catch {
    /* a bare key, or not ours: no mark */
  }
  try {
    const c = copyRaw ? (JSON.parse(copyRaw) as { copyId?: unknown } | null) : null;
    if (c && typeof c.copyId === 'string' && c.copyId) return 'passkey';
  } catch {
    /* not ours */
  }
  return 'file';
};

/** The way back in this browser. Never throws: storage that can't be read is "file". */
export const wayBackHere = (): WayBack => {
  try {
    return wayBackFrom(localStorage.getItem(VAULT_STORE), localStorage.getItem(COPY_STORE));
  } catch {
    return 'file';
  }
};

/**
 * Each "restore your backup file" line and its version with both routes. Each passkey version
 * takes `{how}` (app.account.how.*), as app.home.restoreFirstText does.
 */
export const PASSKEY_WORDS: Readonly<Partial<Record<AppKey, AppKey>>> = {
  'app.sealed.refuse.noKey': 'app.sealed.refuse.noKeyPasskey',
  'app.sealed.locked.text': 'app.sealed.locked.textPasskey',
  'app.sealed.locked.textNoDate': 'app.sealed.locked.textNoDatePasskey',
  'app.sealed.lockedAgreements.text': 'app.sealed.lockedAgreements.textPasskey',
  'app.sealed.recv.restoreFirst': 'app.sealed.recv.restoreFirstPasskey',
  'app.prove.noRecordsHere': 'app.prove.noRecordsHerePasskey',
  'app.lab.custody.locked': 'app.lab.custody.lockedPasskey',
  'app.plant.anchor.keysNotHere': 'app.plant.anchor.keysNotHerePasskey',
  'app.doc.keysNotHere': 'app.doc.keysNotHerePasskey',
  'app.plant.keys.notHeld': 'app.plant.keys.notHeldPasskey',
  // A record's keys removed from this browser (RecordKeysPanel.tsx): the other device's way back.
  'app.plant.keys.removeLocked': 'app.plant.keys.removeLockedPasskey',
  'app.plant.keys.notHeldRemoved': 'app.plant.keys.notHeldRemovedPasskey',
};

/** The line to say for this way back: its passkey version when there is one, else the line itself. */
export const restoreKey = <K extends AppKey>(key: K, way: WayBack): AppKey =>
  way === 'passkey' ? (PASSKEY_WORDS[key] ?? key) : key;
