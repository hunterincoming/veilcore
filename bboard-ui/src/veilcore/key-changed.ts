// The registry answered 410 key-changed: this browser's holder key was handed over to new keys
// on another device (hand-over.ts; veilcore-api holder-move.js), so it opens nothing any more.
// api-store.ts notes it; Home says so in the person's language, with the way back (/restore and
// the new backup file). No imports beyond React: api-store loads it with every page.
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

/** Tests only. */
export const __resetKeyChanged = (): void => {
  changed = false;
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
