// The staged sponsor installs exactly the package versions the repository's lockfile
// pins, the ones the tests ran against and the audit reviewed. Nothing newer.
//
// stageLockfile() starts the staged lockfile FROM the committed root package-lock.json,
// leaves out the test-only packages in NOT_IN_PRODUCTION, lets npm drop what the sponsor does
// not need, then fails if any test-only package is still there or if any package in the result
// is not in the reviewed lock (same name, version and integrity hash, from the public npm
// registry), and finally checks npm agrees the lockfile matches package.json. Any failure
// throws; the caller stops.
//
// CLI (the same check on two existing lockfiles):
//   node sponsor/scripts/lockfile.mjs <staged package-lock.json> <repo package-lock.json>
// SPDX-License-Identifier: Apache-2.0

import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REGISTRY = 'https://registry.npmjs.org/';
const nameOf = (key) => key.split('node_modules/').pop();
const readLock = (file) => JSON.parse(readFileSync(file, 'utf8'));

/**
 * Every package in `staged` that the reviewed `repo` lock does not vouch for, with why.
 * Empty means no drift. Both arguments are parsed package-lock.json objects (v2/v3).
 */
export const lockDrift = (staged, repo) => {
  const known = new Map(); // name@version -> integrity hashes the repo lock has for it
  for (const [k, v] of Object.entries(repo.packages ?? {})) {
    if (!k || v.link || !v.version) continue;
    const id = `${nameOf(k)}@${v.version}`;
    if (!known.has(id)) known.set(id, new Set());
    if (v.integrity) known.get(id).add(v.integrity);
  }
  const drift = [];
  for (const [k, v] of Object.entries(staged.packages ?? {})) {
    if (!k) continue;
    if (v.link || !k.startsWith('node_modules/')) {
      drift.push(`${k}: a local folder or link, not a registry package`);
      continue;
    }
    const id = `${nameOf(k)}@${v.version}`;
    const hashes = known.get(id);
    if (!hashes) drift.push(`${id}: not in the reviewed lock`);
    else if (!v.integrity) drift.push(`${id}: no integrity hash`);
    else if (!hashes.has(v.integrity)) drift.push(`${id}: integrity hash differs from the reviewed lock`);
    else if (typeof v.resolved !== 'string' || !v.resolved.startsWith(REGISTRY)) drift.push(`${id}: not from ${REGISTRY}`);
  }
  return drift;
};

const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });

/**
 * Packages the running sponsor never loads, kept out of its production install.
 *
 * testcontainers (Docker test harness) is an OPTIONAL peer of
 * @midnightntwrk/wallet-sdk-node-client, used only by that SDK's `./testing` export. The repo
 * installs it for tests, so it is in the root lock, and npm keeps an optional peer it finds in
 * the seed, so `npm ci --omit=dev` on Railway installed it with archiver, glob 10 and minimatch 9
 * (two moderate advisories). No sponsor file in dist/ imports it (test-tx.ts and *.test.ts are
 * excluded from the build). Leaving it out of the seed lets npm drop everything only it pulls in.
 *
 * Not `--omit=optional` / `--omit=peer`: about half the staged packages are optional peers and
 * some are loaded at run time (e.g. @effect/platform by the prover client).
 */
/**
 * The exact Node version the staged sponsor runs: the one in the repository's .nvmrc, which CI
 * and the deploy gate use. Railway (Railpack) reads `engines.node` before .nvmrc, so a range
 * there ('24.x') would let Railway pick whatever 24 release is newest on the day, untested.
 * Throws unless .nvmrc names one exact version (like 24.11.1).
 */
export const pinnedNodeVersion = (nvmrcText) => {
  const v = String(nvmrcText).trim().replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(v)) throw new Error(`.nvmrc must name one exact Node version (like 24.11.1); it says "${String(nvmrcText).trim()}".`);
  return v;
};

export const NOT_IN_PRODUCTION = ['testcontainers'];

/** True for a lock key that is one of `names` (at any depth) or installed inside one of them. */
const isUnder = (key, names) =>
  key
    .split('node_modules/')
    .slice(1)
    .some((seg) => names.includes(seg.replace(/\/$/, '')));

/** Lock keys in a parsed lockfile that are a NOT_IN_PRODUCTION package or nested inside one. */
export const testOnlyPackages = (lock) => Object.keys(lock.packages ?? {}).filter((k) => isUnder(k, NOT_IN_PRODUCTION));

/**
 * The repo lock without the workspace folders (api, bboard-ui, …, their nested installs and
 * the links to them): the staged folder is one standalone package, and npm would otherwise
 * carry those entries over unchanged. Also without NOT_IN_PRODUCTION. Every other registry
 * package entry is kept as reviewed.
 */
export const seedFromRepoLock = (repo) => ({
  ...repo,
  packages: Object.fromEntries(
    Object.entries(repo.packages ?? {}).filter(
      ([k, v]) => k === '' || (k.startsWith('node_modules/') && !v.link && !isUnder(k, NOT_IN_PRODUCTION)),
    ),
  ),
});

/** Write `<target>/package-lock.json` from the repo lock, check it, and throw on any problem. */
export const stageLockfile = (target, repoLockFile) => {
  writeFileSync(join(target, 'package-lock.json'), `${JSON.stringify(seedFromRepoLock(readLock(repoLockFile)), null, 2)}\n`);
  // Starts from the reviewed lock, so npm only removes what the sponsor does not use.
  // --ignore-scripts: nothing runs while the lockfile is worked out.
  run('npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], target);
  const staged = readLock(join(target, 'package-lock.json'));
  const testOnly = testOnlyPackages(staged);
  if (testOnly.length > 0) {
    throw new Error(`The staged lockfile still has test-only package(s) the sponsor never loads:\n  ${testOnly.join('\n  ')}`);
  }
  const drift = lockDrift(staged, readLock(repoLockFile));
  if (drift.length > 0) {
    throw new Error(
      `The staged lockfile has ${drift.length} package(s) the reviewed repo lockfile does not:\n  ${drift.join('\n  ')}\n` +
        'Update and review the root package-lock.json first (npm install at the repo root), then stage again.',
    );
  }
  // The deploy runs `npm ci`, which installs the lockfile exactly or refuses; check now that it would.
  run('npm', ['ci', '--dry-run', '--ignore-scripts', '--omit=dev', '--no-audit', '--no-fund'], target);
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [staged, repo] = process.argv.slice(2);
  if (!staged || !repo) {
    console.error('Usage: node lockfile.mjs <staged package-lock.json> <repo package-lock.json>');
    process.exit(2);
  }
  const drift = lockDrift(readLock(staged), readLock(repo));
  if (drift.length > 0) {
    console.error(`Staged lock has ${drift.length} package(s) the reviewed repo lock does not:\n  ${drift.join('\n  ')}`);
    process.exit(1);
  }
  console.log('No drift: every staged package is in the reviewed repo lock, with the same integrity hash.');
}
