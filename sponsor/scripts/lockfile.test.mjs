// The staged (production) lockfile must not carry test-only packages: testcontainers and what
// only it pulls in (archiver, glob 10, minimatch 9, …) were installed on Railway before.
// SPDX-License-Identifier: Apache-2.0

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { NOT_IN_PRODUCTION, lockDrift, pinnedNodeVersion, seedFromRepoLock, stageLockfile, testOnlyPackages } from './lockfile.mjs';

const sponsorDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = resolve(sponsorDir, '..');
const repoLockFile = join(repo, 'package-lock.json');
const readJson = (f) => JSON.parse(readFileSync(f, 'utf8'));

const entry = (version) => ({
  version,
  resolved: `https://registry.npmjs.org/x/-/x-${version}.tgz`,
  integrity: `sha512-${version}`,
});

describe('pinnedNodeVersion (the staged engines.node)', () => {
  it('is the exact version in the repository .nvmrc', () => {
    const nvmrc = readFileSync(join(repo, '.nvmrc'), 'utf8');
    expect(pinnedNodeVersion(nvmrc)).toBe(nvmrc.trim().replace(/^v/, ''));
    expect(pinnedNodeVersion(nvmrc)).toMatch(/^\d+\.\d+\.\d+$/);
  });
  it('accepts a leading v and a trailing newline', () => {
    expect(pinnedNodeVersion('v24.11.1\n')).toBe('24.11.1');
  });
  it('refuses a range or a bare major, so Railway never picks its own', () => {
    for (const bad of ['24.x', '24', '>=24', '^24.11.1', 'lts/*', ''])
      expect(() => pinnedNodeVersion(bad)).toThrow(/exact Node version/);
  });
  it('stage.mjs writes it, not a range', () => {
    const stage = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'stage.mjs'), 'utf8');
    expect(stage).toContain("engines: { node: pinnedNodeVersion(readFileSync(join(repo, '.nvmrc'), 'utf8')) }");
    expect(stage).not.toMatch(/node: '\d+\.x'/);
  });
});

describe('seedFromRepoLock', () => {
  const lock = {
    lockfileVersion: 3,
    packages: {
      '': { name: 'root' },
      'node_modules/testcontainers': entry('12.2.1'),
      'node_modules/testcontainers/node_modules/undici': entry('8.0.0'),
      'node_modules/testcontainers-extra': entry('1.0.0'),
      'node_modules/archiver': entry('7.0.1'),
      'node_modules/@effect/platform': { ...entry('0.97.2'), peer: true, optional: true },
      'node_modules/foo/node_modules/testcontainers': entry('11.0.0'),
      'bboard-ui': { name: 'bboard-ui' },
      'node_modules/bboard-ui': { resolved: 'bboard-ui', link: true },
    },
  };

  it('leaves out testcontainers and anything installed inside it', () => {
    const seed = seedFromRepoLock(lock);
    expect(Object.keys(seed.packages)).not.toContain('node_modules/testcontainers');
    expect(Object.keys(seed.packages)).not.toContain('node_modules/testcontainers/node_modules/undici');
    expect(Object.keys(seed.packages)).not.toContain('node_modules/foo/node_modules/testcontainers');
    expect(testOnlyPackages(seed)).toEqual([]);
  });

  it('keeps every other registry package, optional peers included, as reviewed', () => {
    const seed = seedFromRepoLock(lock);
    // Names that only start with "testcontainers" are not dropped; archiver is left for npm to
    // prune (it goes only when nothing else needs it).
    expect(seed.packages['node_modules/testcontainers-extra']).toEqual(lock.packages['node_modules/testcontainers-extra']);
    expect(seed.packages['node_modules/archiver']).toEqual(lock.packages['node_modules/archiver']);
    expect(seed.packages['node_modules/@effect/platform']).toEqual(lock.packages['node_modules/@effect/platform']);
    expect(Object.keys(seed.packages)).not.toContain('bboard-ui');
    expect(Object.keys(seed.packages)).not.toContain('node_modules/bboard-ui');
  });

  it('testOnlyPackages finds them in a lock', () => {
    expect(testOnlyPackages(lock)).toEqual([
      'node_modules/testcontainers',
      'node_modules/testcontainers/node_modules/undici',
      'node_modules/foo/node_modules/testcontainers',
    ]);
    expect(NOT_IN_PRODUCTION).toContain('testcontainers');
  });

  it('the committed root lock does have testcontainers (so this guard is still needed)', () => {
    const root = readJson(repoLockFile);
    expect(testOnlyPackages(root).length).toBeGreaterThan(0);
    expect(testOnlyPackages(seedFromRepoLock(root))).toEqual([]);
  });
});

describe('stageLockfile on the committed root lock', () => {
  it(
    'stages a lockfile with no testcontainers tree, no drift, and keeps the runtime optional peers',
    () => {
      const target = mkdtempSync(join(tmpdir(), 'sponsor-stage-'));
      try {
        // The same package.json scripts/stage.mjs writes.
        const own = readJson(join(sponsorDir, 'package.json'));
        const root = readJson(join(repo, 'package.json'));
        writeFileSync(
          join(target, 'package.json'),
          JSON.stringify({
            name: own.name,
            version: own.version,
            private: true,
            type: 'module',
            license: own.license,
            engines: { node: pinnedNodeVersion(readFileSync(join(repo, '.nvmrc'), 'utf8')) },
            scripts: { start: 'node dist/main.js' },
            dependencies: own.dependencies,
            overrides: root.overrides ?? {},
          }),
        );
        stageLockfile(target, repoLockFile);
        const staged = readJson(join(target, 'package-lock.json'));
        const keys = Object.keys(staged.packages);
        expect(testOnlyPackages(staged)).toEqual([]);
        for (const gone of ['node_modules/archiver', 'node_modules/archiver-utils', 'node_modules/dockerode']) {
          expect(keys).not.toContain(gone);
        }
        // An optional peer the prover client loads at run time is still there.
        expect(keys).toContain('node_modules/@effect/platform');
        expect(lockDrift(staged, readJson(repoLockFile))).toEqual([]);
      } finally {
        rmSync(target, { recursive: true, force: true });
      }
    },
    180_000,
  );
});
