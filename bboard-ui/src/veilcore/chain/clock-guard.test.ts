// The tests that keep a call don't depend on the day they run.
//
// They hard-code when a call was sent, and a kept call is dropped after a week. Reading the real
// clock, twelve of them failed on every branch from a week after that date. This runs them again
// with the clock a month and more than a year on (src/test-clock.ts), so a test that reads the
// real clock against a fixed date fails the day it is written, not a week later.
//
// The whole suite can be run the same way by hand: VEILCORE_TEST_CLOCK_DAYS=400 npm test
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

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

const run = (days: number): Promise<{ code: number; out: string }> =>
  new Promise((resolve) => {
    // This run's own vitest settings are not the child's.
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('VITEST')));
    execFile(
      process.execPath,
      [VITEST, 'run', ...FILES],
      { cwd: ROOT, env: { ...env, VEILCORE_TEST_CLOCK_DAYS: String(days) }, maxBuffer: 16 * 1024 * 1024 },
      (error, stdout, stderr) =>
        resolve({ code: error ? (typeof error.code === 'number' ? error.code : 1) : 0, out: `${stdout}\n${stderr}` }),
    );
  });

// Not inside a run that already has its clock moved: that run covers these files itself.
describe.skipIf(Boolean(process.env.VEILCORE_TEST_CLOCK_DAYS))('whatever day it is', () => {
  it.each([30, 400])(
    'the kept-call tests pass with the clock %i days on',
    async (days) => {
      const { code, out } = await run(days);
      expect(code, out.slice(-6000)).toBe(0);
      // Every file ran: a run that found no tests is not a pass.
      expect(out, out.slice(-6000)).toMatch(new RegExp(`Test Files\\s+${FILES.length} passed \\(${FILES.length}\\)`));
    },
    300_000,
  );
});
