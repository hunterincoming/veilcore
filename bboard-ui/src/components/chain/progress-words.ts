// What a network call says it is doing (veilcore/chain/*.ts progress), in the visitor's
// language. The chain code words its steps in English; each one it can say is matched here.
// Anything else is shown as it came.
// SPDX-License-Identifier: Apache-2.0

import { enT, type Translator } from '../../i18n/translate';
import type { AppKey } from '../../i18n/app/en';

// Every line the code passes as progress is listed here (progress-words.test.ts fails on one
// that isn't), so none shows in English to someone reading Spanish ("Starting…", mobile-data review).
export const KNOWN: [string, AppKey][] = [
  ['Starting…', 'app.chain.progress.begin'],
  ['Starting the prover on your device…', 'app.chain.progress.starting'],
  ['Reading the claims contract from the network…', 'app.chain.progress.readingClaims'],
  ['Preparing the claim on your device…', 'app.chain.progress.preparingClaim'],
  [
    'Proving on your device. A claim is heavier than other calls: this can take a few minutes…',
    'app.chain.progress.provingClaim',
  ],
  ['Reading the contract from the network…', 'app.chain.progress.reading'],
  ['Checking this site’s proving files against the contract…', 'app.chain.progress.checkingFiles'],
  ['Preparing the transaction on your device…', 'app.chain.progress.preparing'],
  ['Proving on your device. This can take a minute on a phone…', 'app.chain.progress.provingPhone'],
  ['Waiting for the network to include it (usually under a minute)…', 'app.chain.progress.waiting'],
  ['Proving on your device…', 'app.chain.progress.proving'],
  ['Doing a little work to show this is a person, not a script…', 'app.chain.progress.work'],
  ['Sending it to VeilCore, which pays the network fee…', 'app.chain.progress.sending'],
  ['Getting the proving keys (downloaded once for each kind of proof)…', 'app.chain.progress.keys'],
  ['Getting the public parameters (downloaded once for each kind of proof)…', 'app.chain.progress.params'],
  ['Sending the answer back…', 'app.chain.progress.answer'],
  ['Reading the answer from the network…', 'app.chain.progress.readingAnswer'],
];

/** Lines with a clock time in them (veilcore/chain/unconfirmed.ts). */
export const UNCONFIRMED =
  /^The connection dropped while sending, so this page is checking whether it reached Midnight\. That can take until (.+)\. Keep this tab open\.$/;

/** How much of the proving files has arrived (veilcore/chain/zk-material.ts downloadedLine). */
/** How much has arrived when the size isn't known (zk-material.ts downloadedSoFarLine). */
export const DOWNLOADED_SO_FAR =
  /^Downloading the proving files \(once for each kind of proof\): (\d+\.\d) MB so far…$/;
export const DOWNLOADED = /^Downloading the proving files \(once for each kind of proof\): (\d+\.\d) of (\d+\.\d) MB…$/;

export const progressWords = (message: string | undefined, tr: Translator = enT): string | undefined => {
  if (message === undefined) return undefined;
  const known = KNOWN.find(([m]) => m === message);
  if (known) return tr.t(known[1]);
  // One decimal always ("3.0", "3,0"), so the line doesn't jump as it counts.
  const mb = (s: string) =>
    tr.locale
      ? new Intl.NumberFormat(tr.locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Number(s))
      : s;
  const got = DOWNLOADED.exec(message);
  if (got) return tr.t('app.chain.progress.downloaded', { have: mb(got[1]), total: mb(got[2]) });
  const soFar = DOWNLOADED_SO_FAR.exec(message);
  if (soFar) return tr.t('app.chain.progress.downloadedSoFar', { have: mb(soFar[1]) });
  const time = UNCONFIRMED.exec(message)?.[1];
  return time ? tr.t('app.chain.progress.unconfirmed', { time }) : message;
};
