// A key date stamp stopped because this page's contract or proving files don't match the contract
// on Midnight (actions.ts throws these two, word for word; mismatch.test.ts holds them together).
// A stamp keeps only its error's words (key-stamp.ts lastError): there is no error code to go by,
// so these exact sentences are the code. Both are pinned in the build a page came from, so a page
// loaded afresh can make the stamp ("Reload and try again", LogFlow.tsx).
// Kept apart from actions.ts, which is loaded only when proving starts.
// SPDX-License-Identifier: Apache-2.0

export const OTHER_CONTRACT_TEXT =
  'The contract on the network is not the one this site was built for. Nothing was sent.';
export const FILES_MISMATCH_TEXT =
  'This site’s proving files are not the ones the contract on the network uses. Nothing was sent.';

/** Whether a stamp's error is one of the two that a fresh page load can fix. */
export const isMismatch = (error: string): boolean => {
  const e = error.trim().replace(/^Error:\s*/, '');
  return e.startsWith(OTHER_CONTRACT_TEXT) || e.startsWith(FILES_MISMATCH_TEXT);
};
