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
 * Whether this holder key was handed over, asked of the registry when this page hasn't heard it
 * yet: one small read (a page of one row), answered 410 key-changed for a key that was. Used
 * before a device on the old key takes the new backup (backup.ts restoreAny). Never true for a
 * registry that can't be reached: only the registry's own word switches a device over.
 */
export const confirmKeyChanged = async (holder: string, fetchImpl: typeof fetch = fetch): Promise<boolean> => {
  if (changed) return true;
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
