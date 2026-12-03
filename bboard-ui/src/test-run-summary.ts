// What a child vitest run said, for a test that runs other tests (veilcore/chain/clock-guard.test.ts).
//
// The verdict comes from the run's exit code and its JSON report, never from its printed text:
// in CI vitest colours its output, and a check that read the printed summary never matched there.
// The printed text is only shown when a run fails, with its colour codes taken out.

/** The text with terminal colour and style codes taken out. */
export const plain = (text: string): string =>
  // ESC [ ... final byte: colours, bold, cursor moves. Also the bare CSI some terminals use.
  // eslint-disable-next-line no-control-regex
  text.replace(/(?:\u001b\[|\u009b)[0-?]*[ -/]*[@-~]/g, '');

/** The fields of vitest's JSON report this reads (reporter "json"). */
type Report = {
  numTotalTestSuites?: number;
  numPassedTestSuites?: number;
  numFailedTestSuites?: number;
  numTotalTests?: number;
  numPassedTests?: number;
  numFailedTests?: number;
  success?: boolean;
  testResults?: { name?: string; status?: string }[];
};

export type RunVerdict = { ok: true } | { ok: false; why: string };

/**
 * Whether a child run passed with every one of `files` run and passed: exit code 0, a report that
 * says success, each file in it and passed, and at least one test. A run that found no tests, or
 * left a file out, is not a pass.
 */
export const runVerdict = (code: number, reportJson: string | undefined, files: readonly string[]): RunVerdict => {
  if (code !== 0) return { ok: false, why: `the run exited with ${code}` };
  let r: Report;
  try {
    r = JSON.parse(reportJson ?? '') as Report;
  } catch {
    return { ok: false, why: 'the run left no readable report' };
  }
  if (r.success !== true) return { ok: false, why: 'the report does not say success' };
  if ((r.numFailedTests ?? 0) > 0 || (r.numFailedTestSuites ?? 0) > 0)
    return { ok: false, why: `${r.numFailedTests ?? 0} tests failed` };
  if (!r.numPassedTests) return { ok: false, why: 'no test passed' };
  const results = r.testResults ?? [];
  for (const f of files) {
    const hit = results.find((t) => (t.name ?? '').replace(/\\/g, '/').endsWith(f));
    if (!hit) return { ok: false, why: `${f} did not run` };
    if (hit.status !== 'passed') return { ok: false, why: `${f}: ${hit.status}` };
  }
  return { ok: true };
};
