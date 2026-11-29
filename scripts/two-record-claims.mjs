// The two claims about a pair of records (proveDistinct, proveUnchanged; docs/claims-screen.md)
// are offered by a site build only while bboard-ui/src/config/copy.ts TWO_RECORD_CLAIMS_SPONSORED
// is on. Both site deploys (deploy-mainnet.mjs, deploy-test-site.mjs) check here, before building,
// that a build with it on goes out only:
//   - against a sponsor whose /sponsor/status lists both circuits in `claimsCircuits` (a sponsor
//     running code from before 28 November 2026 lists none, and says only `"claims": true`), and
//   - with both circuits' proving keys and the k=17 parameters pinned in proof-files.json (the
//     deploy checks separately that every pinned file is published on keys.veilcore.org).
// Otherwise a visitor would prove for a minute and then be refused. With it off, nothing is checked.
// SPDX-License-Identifier: Apache-2.0

import { readFileSync } from 'node:fs';

export const TWO_RECORD_CIRCUITS = Object.freeze(['proveDistinct', 'proveUnchanged']);
export const TWO_RECORD_FILES = Object.freeze([
  ...TWO_RECORD_CIRCUITS.flatMap((c) => [`keys/${c}.prover`, `keys/${c}.verifier`]),
  'params/bls_midnight_2p17',
]);

const COPY = new URL('../bboard-ui/src/config/copy.ts', import.meta.url);

/** Whether this checkout builds a site that offers the two-record claims. */
export const twoRecordClaimsOn = (src = readFileSync(COPY, 'utf8')) =>
  /export const TWO_RECORD_CLAIMS_SPONSORED = true;/.test(src);

/**
 * What stops a build with the two-record claims on, or undefined when nothing does.
 * `status`: the sponsor's /sponsor/status (undefined when there is no sponsor); `pinned(path)`:
 * whether proof-files.json pins that file.
 * @returns {string | undefined}
 */
export const twoRecordProblem = (on, status, pinned) => {
  if (!on) return undefined;
  if (!status)
    return 'The two-record claims are switched on (TWO_RECORD_CLAIMS_SPONSORED), and they need the sponsor: set the sponsor address, then run this again.';
  const paid = Array.isArray(status.claimsCircuits) ? status.claimsCircuits : [];
  const missing = TWO_RECORD_CIRCUITS.filter((c) => !paid.includes(c));
  if (!status.claimsAddress || missing.length)
    return `The two-record claims are switched on (TWO_RECORD_CLAIMS_SPONSORED), but the sponsor does not pay for ${missing.length ? missing.join(' and ') : 'claims'}. Deploy the sponsor from this same commit first (Railway), wait until its /sponsor/status lists proveDistinct and proveUnchanged under "claimsCircuits", then run this again.`;
  const unpinned = TWO_RECORD_FILES.filter((f) => !pinned(f));
  if (unpinned.length)
    return `The two-record claims are switched on, but their proving files are not pinned (${unpinned.join(', ')} in bboard-ui/src/veilcore/chain/proof-files.json).`;
  return undefined;
};
