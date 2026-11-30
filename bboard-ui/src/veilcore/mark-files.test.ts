// Mark sequence files held for the app until downloaded (mark-files.ts).
// SPDX-License-Identifier: Apache-2.0

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { dropDownloaded, keepMark, markDownloaded, markFiles, marksWaiting } from './mark-files';
import type { MarkOpening } from './lab-result';

const opening = (seal: string): MarkOpening => ({
  kind: 'veilcore-dna-mark-opening',
  v: 1,
  seal,
  sequence: 'ACGT',
  salt: '00',
});
const unloadAsks = () => {
  const e = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(e);
  return e.defaultPrevented;
};

// The tests run in Node: a window that takes listeners, as a browser's does.
beforeAll(() => vi.stubGlobal('window', new EventTarget()));

afterEach(() => {
  for (const f of markFiles()) markDownloaded(f.opening.seal);
  dropDownloaded();
});

describe('mark files held until downloaded', () => {
  it('closing or reloading asks while a file waits, on any page, and not once it is downloaded', () => {
    expect(unloadAsks()).toBe(false);
    keepMark(opening('a'), 'S-1');
    keepMark(opening('a'), 'S-1');
    expect(markFiles()).toHaveLength(1);
    expect(unloadAsks()).toBe(true);
    markDownloaded('a');
    expect(marksWaiting()).toBe(0);
    expect(unloadAsks()).toBe(false);
  });

  it('a downloaded file is kept, for "Download again", until the next sign or leaving the page', () => {
    keepMark(opening('a'), 'S-1');
    keepMark(opening('b'), 'S-2');
    markDownloaded('a');
    expect(markFiles().map((f) => [f.sampleId, !!f.downloaded])).toEqual([
      ['S-1', true],
      ['S-2', false],
    ]);
    expect(marksWaiting()).toBe(1);
    dropDownloaded();
    expect(markFiles().map((f) => f.sampleId)).toEqual(['S-2']);
    expect(unloadAsks()).toBe(true);
  });
});
