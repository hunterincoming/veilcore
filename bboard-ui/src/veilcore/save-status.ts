// What the last save to the registry refused, for the whole app to show.
//
// Saves happen in the background on every change. When the registry refuses part of
// one, the holder has to be told, or they go on believing a record exists that the
// registry never kept (attack round 11).
// SPDX-License-Identifier: Apache-2.0

import { useSyncExternalStore } from 'react';
import type { SaveRefusal, SaveResult } from './store';
import { enT, type Translator } from '../i18n/translate';
import { restoreKey, wayBackHere } from './way-back';

export type SaveProblem = { readonly what: string; readonly refused: readonly SaveRefusal[] };

let problem: SaveProblem | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/**
 * Record the outcome of a save. Offline is not a refusal: local state stands. What was refused by id
 * stays said until that record is saved, refused again, or the person closes it: another save a
 * moment later used to clear it before anyone could read it.
 */
export const reportSave = (what: string, result: SaveResult): void => {
  if (result.offline) return;
  const answered = new Set([...(result.accepted ?? []), ...result.refused.map((r) => r.id)]);
  const still = problem?.what === what ? problem.refused.filter((r) => r.id !== '*' && !answered.has(r.id)) : [];
  const refused = [...result.refused, ...still];
  problem = refused.length ? { what, refused } : problem?.what === what ? null : problem;
  notify();
};

export const clearSaveProblem = (): void => {
  problem = null;
  notify();
};

const subscribe = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** What the last save refused, now (outside React). */
export const saveProblemNow = (): SaveProblem | null => problem;

export const useSaveProblem = (): SaveProblem | null => useSyncExternalStore(subscribe, saveProblemNow, saveProblemNow);

/**
 * A readable sentence for a refusal list. A refusal the browser made itself carries its
 * words (store.ts SaveRefusal); the registry's own reasons are said as it gave them.
 */
export const describeRefusals = (refused: readonly SaveRefusal[], tr: Translator = enT): string =>
  refused
    .slice(0, 3)
    .map((r) => {
      // A restore line in the person's way back (a passkey user is told both routes).
      const reason = r.words
        ? tr.t(restoreKey(r.words, wayBackHere()), { how: tr.t('app.account.how.passkey') })
        : r.reason;
      return r.id === '*' ? reason : `${r.id}: ${reason}`;
    })
    .join(' · ') + (refused.length > 3 ? ` · and ${String(refused.length - 3)} more` : '');
