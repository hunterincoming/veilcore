// The docs' instructions for getting the proving keys name the one pinned package version
// (CONTRACTS_PACKAGE) and a command that exists: `npm exec --package=... -- veilcore-keys` says
// "command not found" for this package, so the docs install it and run the installed command.
// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
// scripts/contracts-package.mjs has no .d.mts and scripts/ is not changed here, so type it here.
// @ts-expect-error TS7016: no declaration file for the script
import { bundlePackage as bundlePackageUntyped } from '../../../../scripts/contracts-package.mjs';

const bundlePackage = bundlePackageUntyped as (source: string) => { spec: string; version: string } | undefined;

const root = resolve(__dirname, '../../../..');
// Read from the source, not imported: the bundle module needs the compiled circuit to load.
const CONTRACTS_PACKAGE = bundlePackage(
  readFileSync(resolve(root, 'bboard-ui/src/veilcore/evidence/bundle.ts'), 'utf8'),
)?.spec;
const DOCS = [
  'docs/committee-rehearsal.md',
  'docs/SELF-HOSTING.md',
  'docs/PARTNERS.md',
  'docs/proof-files.md',
  'partner-kit/README.md',
];

it('reads the pinned package', () => expect(CONTRACTS_PACKAGE).toMatch(/^@veilcore\/contracts@\d+\.\d+\.\d+$/));

describe('docs: the veilcore-keys command', () => {
  for (const file of DOCS) {
    const text = readFileSync(resolve(root, file), 'utf8');
    it(`${file} does not use npm exec for veilcore-keys`, () => {
      expect(text).not.toMatch(/npm exec[^\n]*(\n[^\n]*)?veilcore-keys\s+(fetch|check)/);
    });
    it(`${file} names the pinned package version wherever it installs the package`, () => {
      const installs = [...text.matchAll(/npm install[^\n]*(@veilcore\/contracts@[\d.]+)/g)].map((m) => m[1]);
      for (const spec of installs) expect(spec).toBe(CONTRACTS_PACKAGE);
    });
  }
});
