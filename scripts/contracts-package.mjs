// The package every evidence bundle tells people to install (CONTRACTS_PACKAGE in
// bboard-ui/src/veilcore/evidence/bundle.ts). A site deployed while that exact version is not on
// npm hands out bundles whose check script fails at install, so both deploys refuse first.
// SPDX-License-Identifier: Apache-2.0
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BUNDLE_SOURCE = 'bboard-ui/src/veilcore/evidence/bundle.ts';
const BUNDLE_FILE = join(dirname(fileURLToPath(import.meta.url)), '..', BUNDLE_SOURCE);

/** The pinned `@veilcore/contracts@x.y.z` from the bundle source: exactly one, at the start of a line, or undefined. */
export const bundlePackage = (source) => {
  const all = [...source.matchAll(/^export const CONTRACTS_PACKAGE = '(@veilcore\/contracts@(\d+\.\d+\.\d+))';$/gm)];
  if (all.length !== 1) return undefined;
  return { spec: all[0][1], version: all[0][2] };
};

/** What `npm view <spec> version` printed, or undefined when npm has no such version. */
const npmView = (spec) => {
  try {
    return execFileSync('npm', ['view', spec, 'version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 }).trim();
  } catch {
    return undefined;
  }
};

/**
 * @returns {string | undefined} the problem, or undefined when the bundle's package is on npm
 */
export const contractsPackageProblem = (source = readFileSync(BUNDLE_SOURCE, 'utf8'), view = npmView) => {
  const pkg = bundlePackage(source);
  if (!pkg) return `Could not find CONTRACTS_PACKAGE in ${BUNDLE_SOURCE}.`;
  if (view(pkg.spec) !== pkg.version)
    return `Evidence bundles tell people to install ${pkg.spec}, and npm does not have it. Publish it first (partner-kit: npm publish), check \`npm view ${pkg.spec} version\` prints ${pkg.version}, then run this again.`;
  return undefined;
};

/**
 * The command that fetches the proving keys, to print to a person: install the pinned
 * @veilcore/contracts into /tmp/vc-keys, then run the installed veilcore-keys (the form that works,
 * docs/proof-files.md; `npm exec --package=... -- veilcore-keys` prints "command not found"). The
 * version is the one pinned in bundle.ts, wherever this is run from. `to` is the managed folder.
 */
export const fetchKeysCommand = (to = 'contract/src/managed', source) => {
  let spec;
  try {
    spec = bundlePackage(source ?? readFileSync(BUNDLE_FILE, 'utf8'))?.spec;
  } catch {
    /* named below */
  }
  const pkg = spec ?? '@veilcore/contracts@<the version CONTRACTS_PACKAGE names in bboard-ui/src/veilcore/evidence/bundle.ts>';
  return `mkdir -p /tmp/vc-keys && (cd /tmp/vc-keys && npm init -y >/dev/null && npm install --no-audit --no-fund ${pkg}) && /tmp/vc-keys/node_modules/.bin/veilcore-keys fetch --to ${to}`;
};
