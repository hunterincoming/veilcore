// The two errors a fresh page load can fix (mismatch.ts) are the ones actions.ts throws, word for
// word: a stamp keeps only its error's words, so a change on either side must show up here.
// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FILES_MISMATCH_TEXT, OTHER_CONTRACT_TEXT, isMismatch } from './mismatch';
import { appEn } from '../../i18n/app/en';

const src = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');

describe('a stamp stopped on a contract or proving files that don’t match', () => {
  it('is recognised by the very sentences actions.ts throws, and the app says them in every language', () => {
    const actions = src('./actions.ts');
    for (const text of [OTHER_CONTRACT_TEXT, FILES_MISMATCH_TEXT]) {
      expect(actions).toContain(`throw new Error('${text}')`);
      expect(Object.values(appEn)).toContain(text);
    }
  });

  it('matches those two only, with or without “Error:” in front', () => {
    expect(isMismatch(FILES_MISMATCH_TEXT)).toBe(true);
    expect(isMismatch(`Error: ${OTHER_CONTRACT_TEXT}`)).toBe(true);
    for (const e of [
      'The claims contract on the network is not the one this site was built for. Nothing was sent.',
      'This site’s proving files are not the ones the claims contract uses. Nothing was sent.',
      'A proving file was not the exact file this site was built to use, so it was not used. Nothing was sent.',
      'This plant’s key isn’t in this browser. Get it back from your backup file: a new key wouldn’t match the sealed record.',
      'Could not reach the Midnight network or the sponsor. Nothing was sent. Try again in a few minutes.',
      '',
    ])
      expect(isMismatch(e), e).toBe(false);
  });
});
