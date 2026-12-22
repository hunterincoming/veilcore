// SPDX-License-Identifier: Apache-2.0

// Stops a site build that would ship code under a copyleft licence (GPL, AGPL, LGPL), which does
// not fit VeilCore's Apache-2.0, and stops it from shipping anything from @subsquid at all.
//
// Used by vite.config.ts (as a plugin, on the page build and on the worker builds) and tested in
// src/no-gpl-in-bundle.test.ts. It looks at the modules that really ended up in each output
// file, not at what is installed: the sponsor and the other installs may carry such packages,
// and only what the browser downloads is handed to other people.
//
// The licence is read from the nearest package.json that has a name, in the "license" field (or
// the old "licenses" list). A package that declares nothing is not flagged here: this is a net
// for the known problem, not a licence audit (the CI scan does that).

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

// "GPL-3.0-or-later", "GPL-3.0-only", "GPL-2.0+", "AGPL-3.0", "LGPL-2.1", "GPLv3", "GPL".
const COPYLEFT_ID = /^(?:A|L)?GPL(?:$|[-+v\d])/i;
// Packages that are never shipped whatever their package.json says.
const NEVER_SHIP = /[\\/]node_modules[\\/]@subsquid[\\/]/;

// An SPDX expression is copyleft only when the licensee cannot avoid it: "MIT OR GPL-3.0" is
// the licensee's pick, "MIT AND GPL-3.0" is both.
export const isCopyleft = (expression) => {
  if (typeof expression !== 'string') return false;
  const alternatives = expression
    .replace(/[()]/g, ' ')
    .split(/\s+OR\s+/i)
    .map((alt) => alt.trim())
    .filter(Boolean);
  if (alternatives.length === 0) return false;
  return alternatives.every((alt) =>
    alt
      .split(/\s+AND\s+/i)
      .map((id) => id.trim())
      .some((id) => COPYLEFT_ID.test(id)),
  );
};

const declaredLicence = (pkg) => {
  if (typeof pkg.license === 'string') return pkg.license;
  if (pkg.license && typeof pkg.license.type === 'string') return pkg.license.type;
  if (Array.isArray(pkg.licenses)) return pkg.licenses.map((l) => (typeof l === 'string' ? l : l?.type)).join(' AND ');
  return '';
};

const packageCache = new Map();
// { name, version, licence, root } of the package a file belongs to, or null.
export const packageOf = (file) => {
  let dir = dirname(file);
  const seen = [];
  for (;;) {
    if (packageCache.has(dir)) {
      const found = packageCache.get(dir);
      for (const d of seen) packageCache.set(d, found);
      return found;
    }
    seen.push(dir);
    const manifest = join(dir, 'package.json');
    if (existsSync(manifest)) {
      try {
        const pkg = JSON.parse(readFileSync(manifest, 'utf8'));
        if (typeof pkg.name === 'string') {
          const found = { name: pkg.name, version: pkg.version ?? '', licence: declaredLicence(pkg), root: dir };
          for (const d of seen) packageCache.set(d, found);
          return found;
        }
      } catch {
        // not JSON: look further up
      }
    }
    const parent = dirname(dir);
    if (parent === dir) {
      for (const d of seen) packageCache.set(d, null);
      return null;
    }
    dir = parent;
  }
};

const cleanId = (id) => id.replace(/^\0/, '').replace(/\?.*$/, '');

// What is wrong with the modules of one output file: [{ file, module, reason }].
// `modules` is a list of module ids (paths).
export const problemsIn = (file, modules) => {
  const problems = [];
  const reported = new Set();
  for (const raw of modules) {
    const id = cleanId(raw);
    if (!id.includes('node_modules')) continue;
    const pkg = packageOf(id);
    let reason = '';
    if (NEVER_SHIP.test(id)) reason = 'is from @subsquid, which must not be in the site';
    else if (pkg && isCopyleft(pkg.licence)) reason = `is ${pkg.licence}`;
    if (!reason) continue;
    const label = pkg ? `${pkg.name}@${pkg.version}` : id;
    if (reported.has(label)) continue;
    reported.add(label);
    problems.push({ file, module: label, reason });
  }
  return problems;
};

// The modules that took part in an output chunk, as Rollup and Rolldown both describe them: the
// ones with code left after tree-shaking.
export const shippedModules = (chunk) => {
  if (chunk.modules && typeof chunk.modules === 'object') {
    const kept = Object.keys(chunk.modules).filter((id) => (chunk.modules[id]?.renderedLength ?? 1) > 0);
    return kept;
  }
  return chunk.moduleIds ?? [];
};

export const licenceGuard = () => ({
  name: 'veilcore-licence-guard',
  apply: 'build',
  generateBundle(_options, bundle) {
    const problems = [];
    for (const [name, output] of Object.entries(bundle)) {
      if (output.type !== 'chunk') continue;
      problems.push(...problemsIn(name, shippedModules(output)));
    }
    if (problems.length === 0) return;
    const lines = problems.map((p) => ` - ${p.module} (in ${p.file}) ${p.reason}`);
    throw new Error(
      `\n\nThe website was not built: it would ship code under a licence that does not fit Apache-2.0:\n${lines.join('\n')}\n` +
        'See bboard-ui/src/shims/subsquid-scale-codec.ts for how the one known case is handled.\n',
    );
  },
});

// The place a Midnight library's import of @subsquid/scale-codec is sent instead (site build only).
// Only that library's own import is redirected; any other file asking for the package gets the real
// one, which the guard then refuses, so nothing changes silently.
export const MIDNIGHT_ADDRESS_FORMAT = /[\\/]node_modules[\\/]@midnightntwrk[\\/]wallet-sdk-address-format[\\/]/;

export const withoutSubsquid = (replacementFile) => ({
  name: 'veilcore-without-subsquid',
  // Builds only: the dev server pre-bundles dependencies and is never shipped, so it is left alone.
  apply: 'build',
  enforce: 'pre',
  resolveId(source, importer) {
    if (source !== '@subsquid/scale-codec') return null;
    if (!importer || !MIDNIGHT_ADDRESS_FORMAT.test(importer)) return null;
    return replacementFile;
  },
});
