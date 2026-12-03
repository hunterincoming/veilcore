// The child-run reader (test-run-summary.ts): coloured output read as plain text, and a run
// counted as passed only on its exit code and its report, never on how it prints.
import { describe, expect, it } from 'vitest';
import { plain, runVerdict } from './test-run-summary';

// The summary as vitest printed it in CI (site-unit, 3 Dec 2026), colour codes and all. A check
// that matched the printed text never matched this, so a passing run was counted as failed.
const COLOURED =
  '\u001b[2m Test Files \u001b[22m \u001b[1m\u001b[32m5 passed\u001b[39m\u001b[22m\u001b[90m (5)\u001b[39m\n' +
  '\u001b[2m      Tests \u001b[22m \u001b[1m\u001b[32m64 passed\u001b[39m\u001b[22m\u001b[90m (64)\u001b[39m\n';

const FILES = ['src/a.test.ts', 'src/veilcore/b.test.ts'];
const report = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    success: true,
    numTotalTestSuites: 2,
    numPassedTestSuites: 2,
    numFailedTestSuites: 0,
    numTotalTests: 7,
    numPassedTests: 7,
    numFailedTests: 0,
    testResults: [
      { name: '/ci/work/bboard-ui/src/a.test.ts', status: 'passed' },
      { name: '/ci/work/bboard-ui/src/veilcore/b.test.ts', status: 'passed' },
    ],
    ...over,
  });

describe('coloured output', () => {
  it('reads as plain text once its codes are taken out', () => {
    expect(COLOURED).not.toMatch(/Test Files\s+5 passed \(5\)/);
    const text = plain(COLOURED);
    expect(text).toMatch(/Test Files\s+5 passed \(5\)/);
    expect(text).toMatch(/Tests\s+64 passed \(64\)/);
    expect(text).not.toContain('\u001b');
  });

  it('leaves plain text as it is', () => {
    expect(plain(' Test Files  5 passed (5)')).toBe(' Test Files  5 passed (5)');
  });
});

describe('a child run passes only on its exit code and its report', () => {
  it('passed: exit 0, success, every file there and passed', () => {
    expect(runVerdict(0, report(), FILES)).toEqual({ ok: true });
  });

  it('how it printed does not matter: the verdict never reads the text', () => {
    // The same passing run, whatever its console looked like.
    expect(runVerdict(0, report(), FILES).ok).toBe(true);
  });

  it('a failing exit code fails, whatever the report says', () => {
    expect(runVerdict(1, report(), FILES)).toEqual({ ok: false, why: 'the run exited with 1' });
  });

  it('no report, or one that isn’t JSON, fails', () => {
    expect(runVerdict(0, undefined, FILES).ok).toBe(false);
    expect(runVerdict(0, COLOURED, FILES).ok).toBe(false);
  });

  it('a failed test fails', () => {
    expect(runVerdict(0, report({ success: false, numFailedTests: 1 }), FILES).ok).toBe(false);
    expect(runVerdict(0, report({ numFailedTests: 1 }), FILES).ok).toBe(false);
  });

  it('a run that found no tests, or left a file out, is not a pass', () => {
    expect(runVerdict(0, report({ numPassedTests: 0 }), FILES).ok).toBe(false);
    expect(runVerdict(0, report({ testResults: [{ name: '/x/src/a.test.ts', status: 'passed' }] }), FILES)).toEqual({
      ok: false,
      why: 'src/veilcore/b.test.ts did not run',
    });
    expect(
      runVerdict(
        0,
        report({
          testResults: [
            { name: '/x/src/a.test.ts', status: 'passed' },
            { name: '/x/src/veilcore/b.test.ts', status: 'skipped' },
          ],
        }),
        FILES,
      ).ok,
    ).toBe(false);
  });

  it('a Windows path names the same file', () => {
    const r = report({
      testResults: [
        { name: 'C:\\w\\src\\a.test.ts', status: 'passed' },
        { name: 'C:\\w\\src\\veilcore\\b.test.ts', status: 'passed' },
      ],
    });
    expect(runVerdict(0, r, FILES)).toEqual({ ok: true });
  });
});
