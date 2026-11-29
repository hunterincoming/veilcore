// DNA mark sequence files waiting for the lab to download them (lab results, /lab/results).
//
// A mark's sequence file opens its seal, and VeilCore keeps no copy: it exists only in this tab's
// memory until the lab downloads it. So it is held here, for the whole app, not by one screen:
// moving anywhere inside VeilCore keeps it, and while any file is not downloaded, closing or
// reloading the tab asks first, on every page (review of #257, B1). Nothing is written to storage
// or sent anywhere.
//
// A click on Download marks the file downloaded but keeps it, with "Download again", until the
// next sign or until the lab leaves the lab results page: the page can't tell whether the browser
// really saved it (a save prompt dismissed on a phone, say). A downloaded file needs no prompt.
// SPDX-License-Identifier: Apache-2.0

import { useSyncExternalStore } from 'react';
import type { MarkOpening } from './lab-result';

export type MarkFile = {
  readonly opening: MarkOpening;
  readonly sampleId: string;
  /** The lab pressed Download at least once. */
  readonly downloaded?: boolean;
};

let files: readonly MarkFile[] = [];
const listeners = new Set<() => void>();

/** Asks before the tab is closed or reloaded while a file isn't downloaded. */
const askBeforeUnload = (e: BeforeUnloadEvent) => {
  e.preventDefault();
  e.returnValue = '';
};
let asking = false;

const set = (next: readonly MarkFile[]) => {
  files = next;
  const waiting = files.some((f) => !f.downloaded);
  if (typeof window !== 'undefined' && waiting !== asking) {
    if (waiting) window.addEventListener('beforeunload', askBeforeUnload);
    else window.removeEventListener('beforeunload', askBeforeUnload);
    asking = waiting;
  }
  for (const l of listeners) l();
};

/** Every file held, downloaded or not. */
export const markFiles = (): readonly MarkFile[] => files;

/** How many files are held and not downloaded yet. */
export const marksWaiting = (list: readonly MarkFile[] = files): number => list.filter((f) => !f.downloaded).length;

/** Hold a mark's file (once per seal) until it is downloaded. */
export const keepMark = (opening: MarkOpening, sampleId: string): void => {
  if (!files.some((f) => f.opening.seal === opening.seal)) set([...files, { opening, sampleId }]);
};

/** The lab pressed Download for this file: kept, with "Download again", but no longer waiting. */
export const markDownloaded = (seal: string): void =>
  set(files.map((f) => (f.opening.seal === seal ? { ...f, downloaded: true } : f)));

/** The next sign, or leaving the lab results page: downloaded files go; waiting ones stay. */
export const dropDownloaded = (): void => {
  if (files.some((f) => f.downloaded)) set(files.filter((f) => !f.downloaded));
};

export const useMarkFiles = (): readonly MarkFile[] =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => files,
  );
