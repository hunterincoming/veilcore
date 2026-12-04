// The holder key identifies whose records these are. It is generated in the browser and
// sent to VeilCore's registry with every request (x-holder-key), where it is stored to
// find this holder's records. Anyone who has it can change or delete those records; reading
// them takes the vault key too (vault.ts), which is never sent. VeilCore cannot recover
// either for a holder who loses it.
//
// A key is made only when someone first saves something (attack round D). It used to be
// made on any page load, so every visitor, including someone who only scanned a
// certificate's QR code, got a persistent identifier sent to the API every 20 seconds.
// SPDX-License-Identifier: Apache-2.0

const KEY = 'veilcore.holder.v1';
// Case-insensitive: restores accepted upper case before, and the stored key is sent as
// stored, so an existing key must keep reading as one.
const HEX64 = /^[0-9a-f]{64}$/i;

const generate = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');

/** Session-only key for a browser that cannot store one (private browsing). */
let sessionKey: string | null = null;

/** The key this browser already has, or null. Never creates one. */
export const holderKeyIfAny = (): string | null => {
  try {
    const k = localStorage.getItem(KEY);
    return k && HEX64.test(k) ? k : sessionKey;
  } catch {
    return sessionKey;
  }
};

/** The current holder key, creating one. Call only when the holder is saving something. */
export const holderKey = (): string => {
  const existing = holderKeyIfAny();
  if (existing) return existing;
  const k = generate();
  try {
    localStorage.setItem(KEY, k);
  } catch {
    sessionKey = k; // private browsing — session-only, records will not persist
  }
  return k;
};

/**
 * Adopt an existing holder key, e.g. restoring on a new device. Kept in lower case, as
 * every key this site makes is and as the registry reads keys (holder-key.js
 * canonicalHolderKey, round 3): a key typed in capitals is the same key.
 */
export const setHolderKey = (k: string): void => {
  const v = k.trim();
  if (!HEX64.test(v)) throw new Error('A holder key is 64 hexadecimal characters.');
  try {
    localStorage.setItem(KEY, v.toLowerCase());
  } catch {
    // Full, or blocked (round 3, L13): said plainly, not as the browser's own error name.
    throw new Error(STORAGE_REFUSED);
  }
};

/**
 * Said when this browser won't keep anything. The same sentence as the app's
 * 'app.sealed.backup.storageRefused' (backup-words.ts translates it; a test checks they agree).
 */
export const STORAGE_REFUSED =
  'This browser won’t keep anything right now (its storage is full, or blocked in a private window), so nothing was changed. Free up space or use a normal window, then try again.';

/**
 * Stop using the current key in this browser. Nothing on the registry changes: the
 * records stay there under the old key and come back only with it.
 */
export const forgetHolderKey = (): void => {
  sessionKey = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing stored */
  }
  // The offline worker's copy of the key, kept beside the proof codes it may send by itself
  // (offline/dating-mirror.ts): forgotten with it, so nothing is sent under a forgotten key.
  try {
    indexedDB.deleteDatabase('veilcore-offline');
  } catch {
    /* none here */
  }
};

// No unlocked key file (security review B2). "Start over" used to download the holder key and the
// vault key in a plain text file, outside the password-locked backup. The only file with keys is
// the backup (backup.ts), password on by default. backup.ts restoreAny still reads the old text
// files people already have.

/**
 * How this holder is named to anyone else: a one-way hash of the key, the same
 * derivation the registry uses for party ids (lineage/routes.mjs partyId). Exported
 * envelopes and corrections used to carry holderKey().slice(0, 16) — 64 bits of the
 * credential itself, handed to whoever received the file (attack round 11).
 */
export const holderPartyId = async (): Promise<string> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`veilcore:party:${holderKey()}`));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
};

// No holder key on the check and prove pages (round 6, CONTRACT.md #36): holder-guard.ts.
export { holderRequestsPaused, guardHolderRequests, HOLDER_KEY_REFUSED } from './holder-guard';
