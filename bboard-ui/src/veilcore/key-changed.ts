// The registry answered 410 key-changed: this browser's holder key was handed over to new keys
// on another device (hand-over.ts; veilcore-api holder-move.js), so it opens nothing any more.
// api-store.ts notes it; Home says so in the person's language, with the way back (/restore and
// the new backup file). Only React is imported: api-store loads it with every page.
// SPDX-License-Identifier: Apache-2.0

import { useSyncExternalStore } from 'react';

/** The registry's word for a key that was handed over. */
export const KEY_CHANGED_CODE = 'key-changed';

let changed = false;
const listeners = new Set<() => void>();

/** Seen a 410 key-changed for this browser's key. */
export const noteKeyChanged = (): void => {
  if (changed) return;
  changed = true;
  listeners.forEach((l) => l());
};

export const keyChangedHere = (): boolean => changed;

/** This browser took the new keys (backup.ts restoreAny): the notice goes. */
export const clearKeyChanged = (): void => {
  if (!changed) return;
  changed = false;
  listeners.forEach((l) => l());
};

/**
 * VeilCore holds these records after reversing a change of locks someone else made (423
 * on-hold): writes are refused until the change VeilCore was told about finishes. Home says so
 * (fifth review: only a 410 was said before), with the way to Change the locks.
 */
let held = false;
export const ON_HOLD_CODE = 'on-hold';
export const noteOnHold = (): void => {
  if (held) return;
  held = true;
  listeners.forEach((l) => l());
};
export const onHoldHere = (): boolean => held;
/**
 * Not held any more: this browser took new keys (hand-over.ts switchHere, backup.ts restoreAny), or
 * a save went through (api-store.ts). Not on a read: reads of records and licences go through
 * during a hold, so a read says nothing about whether it ended.
 */
export const clearOnHold = (): void => {
  if (!held) return;
  held = false;
  listeners.forEach((l) => l());
};
export const useOnHold = (): boolean =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => held,
    () => false,
  );

export const useKeyChanged = (): boolean =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => changed,
    () => false,
  );

const BASE = import.meta.env.VITE_API_BASE ?? '';

/**
 * Whether this holder key was handed over, asked of the registry now (whatever this page heard
 * before): one small read (a page of one row), answered 410 key-changed for a key that was. Never
 * true for a registry that can't be reached.
 */
const askedKeyChanged = async (holder: string, fetchImpl: typeof fetch): Promise<boolean> => {
  try {
    const res = await fetchImpl(`${BASE}/api/records?limit=1`, {
      headers: { 'x-holder-key': holder },
      cache: 'no-store',
    });
    if (res.status !== 410) return false;
    const body: unknown = await res.json().catch(() => undefined);
    if (typeof body === 'object' && body !== null && (body as { code?: unknown }).code === KEY_CHANGED_CODE) {
      noteKeyChanged();
      return true;
    }
  } catch {
    /* offline: not known, so not switched */
  }
  return false;
};

/**
 * Where this device's old key went, before it takes a backup file's key (backup.ts restoreAny):
 *   'to-file'    the registry says the old key was handed over to the file's key: switch;
 *   'elsewhere'  it was handed over to a different key: keep the old key (third review of the
 *                change of locks, 4 Dec 2026). Someone else holding the old backup may have
 *                changed the locks first; switching would put this device on a key that holds
 *                nothing, send its unsent records there, and stop VeilCore from finishing a
 *                reversal to that key;
 *   'unknown'    not handed over, or the registry can't be reached or doesn't say: keep it.
 * Two requests, in this order: a read must answer 410 key-changed (a key that was handed over),
 * and only then is the move asked again for the file's key. While the key stays handed over, that
 * only answers whether it went there ({ moved: true, already: true }). If VeilCore reverses the
 * change between the two requests, the second is an ordinary move to the file's key: it is
 * refused unless everything was staged for that key, and then it moves to that key, the one the
 * person is opening, and the switch is right. Only "already" switches this device; any other
 * answer keeps it on the old key.
 */
export type HandedOver = 'to-file' | 'elsewhere' | 'unknown';

export const handedOverTo = async (
  holder: string,
  fileKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<HandedOver> => {
  if (!(await askedKeyChanged(holder, fetchImpl))) return 'unknown';
  try {
    const res = await fetchImpl(`${BASE}/api/holder/move`, {
      method: 'POST',
      headers: { 'x-holder-key': holder, 'content-type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ to: fileKey.trim().toLowerCase() }),
    });
    const body: unknown = await res.json().catch(() => undefined);
    const b =
      typeof body === 'object' && body !== null ? (body as { moved?: unknown; already?: unknown; code?: unknown }) : {};
    if (res.status === 200 && b.moved === true && b.already === true) return 'to-file';
    if (res.status === 409 && b.code === 'moved-elsewhere') return 'elsewhere';
  } catch {
    /* offline: not known */
  }
  return 'unknown';
};
