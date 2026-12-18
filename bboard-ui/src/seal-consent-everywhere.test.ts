// Every screen that seals shows the consent line (components/flow/SealConsent.tsx; Argentina,
// Decreto 1558/2001 art. 12; review of #415).
//
// Sealing a new record always ends in one of records.ts's three ways to make one (createRecord,
// createRecordSaved, createRecords) or in issueCorrection, which seals a correction. This test
// starts there and follows every exported function that reaches one of them, through any helper
// module (bulk-import.ts sealRows, lab-result-sign.ts signResults, the Ask job's runner, a hook
// like useDateReport), until nothing new is found. Every component file that uses any of them
// must render <SealConsent>. A new screen that seals, or a new helper that seals for one, is found
// the same way, so it can't be missing the line without this failing. The screens found are
// listed below too, so a screen that stops sealing (or a helper renamed) is noticed as well.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const SRC = __dirname;

/** Where every new record is made (veilcore/records.ts). */
const SINKS = ['createRecord', 'createRecordSaved', 'createRecords', 'issueCorrection'];

/** The screens that seal today, as this test finds them. */
const SEALING_SCREENS = [
  'components/CorrectRecord.tsx',
  'components/NextStep.tsx',
  'components/ask/AddIds.tsx',
  'components/ask/JobPage.tsx',
  'components/document/DocumentNew.tsx',
  'components/flow/BatchFlow.tsx',
  'components/flow/LabResults.tsx',
  'components/flow/LogFlow.tsx',
  'components/lab-import/BulkImportPage.tsx',
  'components/lab/LabResultCheck.tsx',
  'components/lab/LabResultsPage.tsx',
  'components/request/RequestProof.tsx',
  'components/stage/DateLabReport.tsx',
];

/**
 * Screens the walk finds that seal nothing that leaves the device, and why. Each needs a reason a
 * reviewer can check.
 */
const NOT_SENT_HERE: Record<string, string> = {
  // prepareJob seals an Ask job's records but holds them on this device (bulk-import.ts
  // holdForBackup); nothing is sent until "Do it" on the job's own page (ask/JobPage.tsx), which
  // carries the line.
  'components/ask/AskSheet.tsx': 'held for the job page',
};

const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

// Source as code: imports and comments out, so a name in a comment or an import line is no use.
const code = (f: string): string =>
  readFileSync(f, 'utf8')
    .replace(/^import[\s\S]*?;$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

const files = walk(SRC)
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|\.d\.ts$/.test(f))
  // The browser tests' own pages and the test registry seal for the tests, not for a person.
  .filter((f) => !/[/\\](e2e-fixtures|fixtures)[/\\]/.test(f));
const source = new Map(files.map((f) => [f, code(f)]));

const uses = (name: string) => new RegExp(`(?<![\\w.$])${name}(?![\\w$])`);

/**
 * Each top-level declaration, whether it is exported, and its text up to the next one. Not only
 * exports: a helper's private constant can hold the sink (DateLabReport.tsx's DEPS hands
 * createRecordSaved on). A private name counts only inside its own file.
 */
const declarationsOf = (src: string): { name: string; exported: boolean; body: string }[] => {
  const found = [...src.matchAll(/^(export )?(?:const|let|async function|function) (\w+)/gm)];
  return found.map((m, i) => ({
    name: m[2],
    exported: Boolean(m[1]),
    body: src.slice(m.index + m[0].length, found[i + 1]?.index ?? src.length),
  }));
};

/**
 * Every function that seals: the sinks, and every declaration (not a component) that reaches one.
 * Exported names are shared; a private one is kept as "file#name" and matched in its file only.
 */
const sealing = (): { shared: Map<string, string>; local: Map<string, Set<string>> } => {
  const shared = new Map(SINKS.map((s) => [s, 'veilcore/records.ts']));
  const local = new Map<string, Set<string>>();
  const reaches = (f: string, text: string) =>
    [...shared.keys(), ...(local.get(f) ?? [])].some((s) => uses(s).test(text));
  for (let grew = true; grew; ) {
    grew = false;
    for (const [f, src] of source) {
      if (f.endsWith(join('veilcore', 'records.ts'))) continue;
      for (const { name, exported, body } of declarationsOf(src)) {
        // A component (PascalCase) renders its own line; its users don't seal through it.
        if (/^[A-Z][a-z]/.test(name)) continue;
        if (exported ? shared.has(name) : local.get(f)?.has(name)) continue;
        if (!reaches(f, body)) continue;
        if (exported) shared.set(name, relative(SRC, f));
        else local.set(f, new Set([...(local.get(f) ?? []), name]));
        grew = true;
      }
    }
  }
  return { shared, local };
};

describe('the consent line on every screen that seals', () => {
  const { shared: fns, local } = sealing();
  const screens = files
    .filter((f) => f.endsWith('.tsx'))
    .filter((f) => [...fns.keys(), ...(local.get(f) ?? [])].some((s) => uses(s).test(source.get(f)!)))
    .map((f) => relative(SRC, f).split('\\').join('/'))
    .sort();

  it('follows sealing from records.ts through the helpers that call it', () => {
    // The ones the review named, found by the walk rather than listed by hand.
    for (const via of ['sealRows', 'signResults', 'signInRuns', 'prepareJob', 'useDateReport', 'runnerTick'])
      expect(fns.has(via), via).toBe(true);
  });

  it('finds exactly the screens listed, so a new one is noticed', () => {
    expect(screens).toEqual([...SEALING_SCREENS, ...Object.keys(NOT_SENT_HERE)].sort());
  });

  it('every one of them renders the consent line', () => {
    const missing = screens
      .filter((f) => !(f in NOT_SENT_HERE))
      .filter((f) => !/<SealConsent\b/.test(source.get(join(SRC, f))!));
    expect(missing).toEqual([]);
  });

  it('the line itself is the one component, with its link, in the body text colour', () => {
    const line = readFileSync(join(SRC, 'components/flow/SealConsent.tsx'), 'utf8');
    expect(line).toMatch(/SEAL_CONSENT_HREF = '\/privacy#argentina'/);
    expect(line).toMatch(/color="text\.primary"/);
    expect(line).not.toMatch(/text\.secondary|fontWeight|Checkbox/);
  });
});
