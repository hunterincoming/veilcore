// The tests that keep a call don't depend on the day they run.
//
// They hard-code when a call was sent, and a kept call is dropped after a week. Reading the real
// clock, twelve of them failed on every branch from a week after that date. This runs them again
// with the clock a month and more than a year on (src/test-clock.ts), so a test that reads the
// real clock against a fixed date fails the day it is written, not a week later.
//
// The whole suite can be run the same way by hand: VEILCORE_TEST_CLOCK_DAYS=400 npm test
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { plain, runVerdict } from '../../test-run-summary';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const VITEST = path.join(path.dirname(createRequire(import.meta.url).resolve('vitest/package.json')), 'vitest.mjs');

/** The files run with the clock moved: the clock's own check, and every test of calls that are kept. */
const FILES = [
  'src/test-clock.test.ts',
  'src/veilcore/chain/pending-calls.test.ts',
  'src/veilcore/chain/pending-receipts.test.ts',
  'src/veilcore/chain/unconfirmed.test.ts',
  'src/veilcore/chain/key-stamp.test.ts',
];

/**
 * Runs FILES with the clock moved. The verdict is the run's exit code and its JSON report
 * (test-run-summary.ts), never its printed text: in CI vitest colours what it prints, and a check
 * on the printed summary failed there on a run that had passed.
 */
const run = async (days: number): Promise<{ code: number; report: string | undefined; out: string }> => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'veilcore-clock-guard-'));
  const reportFile = path.join(dir, 'report.json');
  try {
    // This run's own vitest settings are not the child's; nor is any colour setting.
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([k]) => !k.startsWith('VITEST') && k !== 'FORCE_COLOR'),
    );
    const { code, out } = await new Promise<{ code: number; out: string }>((resolve) =>
      execFile(
        process.execPath,
        [VITEST, 'run', ...FILES, '--reporter=default', '--reporter=json', `--outputFile.json=${reportFile}`],
        {
          cwd: ROOT,
          env: { ...env, VEILCORE_TEST_CLOCK_DAYS: String(days), NO_COLOR: '1' },
          maxBuffer: 16 * 1024 * 1024,
        },
        (error, stdout, stderr) =>
          resolve({ code: error ? (typeof error.code === 'number' ? error.code : 1) : 0, out: `${stdout}\n${stderr}` }),
      ),
    );
    const report = fs.existsSync(reportFile) ? fs.readFileSync(reportFile, 'utf8') : undefined;
    return { code, report, out: plain(out) };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

// Not inside a run that already has its clock moved: that run covers these files itself.
describe.skipIf(Boolean(process.env.VEILCORE_TEST_CLOCK_DAYS))('whatever day it is', () => {
  it.each([30, 400])(
    'the kept-call tests pass with the clock %i days on',
    async (days) => {
      const { code, report, out } = await run(days);
      // Passed only with every file run and passed: a run that found no tests is not a pass.
      expect(runVerdict(code, report, FILES), out.slice(-6000)).toEqual({ ok: true });
    },
    300_000,
  );
});
