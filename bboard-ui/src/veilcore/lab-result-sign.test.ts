// Signing lab results in the lab's browser (lab-result-sign.ts): a rate-limited registry stops
// the run's name posting instead of stalling it for an hour; a withdrawal is attempted even when
// the new result's name couldn't be posted, and a failed one is reported, never silent; and a
// result kept from the record the lab holds downloads as a file that checks again.
// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { generateKeypair } from 'veilcore-records';

const calls = {
  attest: [] as string[],
  retract: [] as string[],
  bound: new Map<string, string>(),
  saves: [] as number[],
};
let attestAnswer: (n: number) => { attestationId?: string; error?: string } = () => ({ attestationId: 'att_ok' });
let retractAnswer: () => { retracted?: boolean; error?: string } = () => ({ retracted: true });

vi.mock('./attester-keys', () => ({
  attestRecord: (_p: unknown, subject: string) => {
    calls.attest.push(subject);
    return Promise.resolve(attestAnswer(calls.attest.length));
  },
  retract: (_p: unknown, id: string) => {
    calls.retract.push(id);
    return Promise.resolve(retractAnswer());
  },
}));
vi.mock('./records', () => {
  let n = 0;
  return {
    newRecordId: () => `rec_${++n}`,
    createRecords: (inputs: unknown[]) => {
      calls.saves.push(inputs.length);
      return Promise.resolve({ ok: true, refused: [] });
    },
    setLabResultBinding: (id: string, b: string) => calls.bound.set(id, b),
  };
});

const { signResults, signInRuns, recordInputFor, withdrawReplaced, nameUnbound } = await import('./lab-result-sign');
const { makeLabResult, readLabResult, readResultsText, resultsFile } = await import('./lab-result');
const { readResultsCsv, resultsSummaryCsv, untriedSummary, CSV_MAX_ROWS } = await import('./lab-result-csv');
const { committedOnly } = await import('./lab-numbers');

const A = 'a1'.repeat(32);
const statement = (sampleId: string) => ({
  kind: 'pathogen' as const,
  subject: A,
  sampleId,
  accession: `L-${sampleId}`,
  method: { id: 'RT-qPCR', version: '3' },
  tested: '2026-11-05',
  result: { target: 'HLVd', sampleType: 'leaf', detected: false },
});

const lab = await generateKeypair();
const attester = { keypair: lab, displayName: 'E2E Lab', role: 'laboratory' } as never;

beforeEach(() => {
  calls.attest = [];
  calls.retract = [];
  calls.bound.clear();
  calls.saves = [];
  attestAnswer = () => ({ attestationId: 'att_ok' });
  retractAnswer = () => ({ retracted: true });
});

describe('signing a run', () => {
  it('stops posting names after the registry refuses twice for its write limit, and keeps every result', async () => {
    attestAnswer = (n) =>
      n <= 2 ? { attestationId: `att_${n}` } : { error: 'too many requests; try again in a minute' };
    const waited: number[] = [];
    const out = await signResults(
      attester,
      Array.from({ length: 6 }, (_, i) => ({ labName: 'E2E Lab', statement: statement(`S${i}`) })),
      [],
      undefined,
      (ms) => {
        waited.push(ms);
        return Promise.resolve();
      },
    );
    expect(out.every((r) => r.ok)).toBe(true);
    // Two named, then one refused (and retried once after a minute), then the rest not tried.
    expect(calls.attest).toHaveLength(4);
    expect(waited).toEqual([61_000]);
    expect(out.filter((r) => r.ok && r.bound)).toHaveLength(2);
    expect(out.filter((r) => r.ok && !r.bound)).toHaveLength(4);
  });

  it('withdraws the replaced result’s name even when the new name couldn’t be posted, and says when it can’t', async () => {
    const first = await makeLabResult(lab.privateKey, { labName: 'E2E Lab', statement: statement('S1') });
    const held = [
      {
        ...(await recordInputFor(first.bundle)),
        id: 'old',
        labResult: { statement: first.bundle.statement, bindingId: 'att_old' },
      },
    ] as never[];
    attestAnswer = () => ({ error: 'could not reach the registry' });
    const [r] = await signResults(
      attester,
      [
        {
          labName: 'E2E Lab',
          statement: {
            ...statement('S1'),
            kind: 'retraction',
            result: undefined,
            replaces: { result: first.commitment, reason: 'retraction' },
          } as never,
        },
      ],
      held,
    );
    expect(r).toMatchObject({ ok: true, bound: false, withdrew: { code: first.commitment, ok: true } });
    expect(calls.retract).toEqual(['att_old']);
    // The registry refuses the withdrawal: reported, not swallowed.
    retractAnswer = () => ({ error: 'could not reach the registry' });
    const again = await withdrawReplaced(
      attester,
      {
        ...first.bundle,
        statement: { ...first.bundle.statement, replaces: { result: first.commitment, reason: 're-test' } },
      },
      held,
    );
    expect(again).toEqual({ code: first.commitment, ok: false, error: 'could not reach the registry' });
    // A result not in this browser can't be withdrawn here, and says so.
    const none = await withdrawReplaced(
      attester,
      {
        ...first.bundle,
        statement: { ...first.bundle.statement, replaces: { result: 'ee'.repeat(32), reason: 're-test' } },
      },
      held,
    );
    expect(none).toMatchObject({ ok: false, error: 'not in this browser' });
  });

  it('a result kept as the lab’s record downloads as a file that checks again (the record page’s download)', async () => {
    const { bundle } = await makeLabResult(lab.privateKey, { labName: 'E2E Lab', statement: statement('S9') });
    // What the record holds after a save: extra fields beside the committed ones.
    const kept = { ...(await recordInputFor(bundle)), nameSalt: 'ab'.repeat(32), licenseIds: [], rev: 3 };
    const { about: _about, ...signature } = kept.labSignature!;
    void _about;
    const again = {
      kind: 'veilcore-lab-numbers',
      v: 2,
      record: committedOnly(kept as never),
      signature,
      statement: kept.labResult!.statement,
    };
    const back = await readLabResult(JSON.parse(JSON.stringify(again)) as Record<string, unknown>);
    expect(back.signature.record).toBe(bundle.signature.record);
  });

  // Verification N2: a result replaced while it was still unnamed must never get the lab's name back.
  it('"Add your lab’s name" leaves out results a later one replaced, and counts what is left right', async () => {
    const first = await makeLabResult(lab.privateKey, { labName: 'E2E Lab', statement: statement('S1') });
    const retest = await makeLabResult(lab.privateKey, {
      labName: 'E2E Lab',
      statement: { ...statement('S1'), replaces: { result: first.commitment, reason: 're-test' } },
    });
    const other = await makeLabResult(lab.privateKey, { labName: 'E2E Lab', statement: statement('S2') });
    const rec = async (b: typeof first.bundle, id: string) => ({ ...(await recordInputFor(b)), id }) as never;
    const held = [await rec(first.bundle, 'r1'), await rec(retest.bundle, 'r2'), await rec(other.bundle, 'r3')];
    const out = await nameUnbound(attester, held);
    expect(out).toEqual({ named: 2, left: 0 });
    expect(calls.attest).toEqual([retest.commitment, other.commitment]);
    // Its withdrawal had nothing to withdraw: not "not in this browser".
    expect(await withdrawReplaced(attester, retest.bundle, held)).toEqual({
      code: first.commitment,
      ok: true,
      nothingToWithdraw: true,
    });
    // The registry refuses the second: one named, one left (not "every record after it").
    calls.attest = [];
    attestAnswer = (n) => (n === 1 ? { attestationId: 'att_1' } : { error: 'too many requests' });
    expect(await nameUnbound(attester, held)).toMatchObject({ named: 1, left: 1 });
  });
});

describe('a spreadsheet of more than one run', () => {
  const defaults = {
    method: 'RT-qPCR',
    methodVersion: '3',
    panel: '',
    panelVersion: '',
    tested: '2026-11-05',
    target: 'HLVd',
    sampleType: 'leaf',
  };
  const now = new Date(2026, 10, 7);

  it('a 250-row sheet is signed as 3 runs of 100, 100 and 50, each kept in its own save and each checking on its own', async () => {
    const csv = [
      'subject,sample id,accession,result',
      ...Array.from({ length: 250 }, (_, i) => `${A},S-${i},L-${i},not detected`),
    ].join('\n');
    const read = readResultsCsv(csv, 'pathogen', defaults, now);
    if ('error' in read) throw new Error(read.error);
    const rows = read.rows.flatMap((r) =>
      r.ok ? [{ line: r.line, input: { labName: 'E2E Lab', statement: r.statement } }] : [],
    );
    expect(rows).toHaveLength(250);
    const progress: number[] = [];
    const { runs, failed } = await signInRuns(attester, rows, [], CSV_MAX_ROWS, (d) => progress.push(d));
    expect(failed).toBeUndefined();
    expect(runs.map((r) => r.results.length)).toEqual([100, 100, 50]);
    expect(runs.map((r) => [r.first, r.last])).toEqual([
      [2, 101],
      [102, 201],
      [202, 251],
    ]);
    // The same save a run of 100 always made, once per run.
    expect(calls.saves).toEqual([100, 100, 50]);
    expect(progress.at(-1)).toBe(250);
    for (const run of runs) {
      const bundles = run.results.flatMap((r) => (r.ok ? [r.bundle] : []));
      expect(bundles).toHaveLength(run.results.length);
      // Each run's results, handed over in one file, check without the other runs.
      const back = await readResultsText(JSON.stringify(resultsFile(bundles)));
      expect(back.every((b) => b.ok)).toBe(true);
      expect(back).toHaveLength(bundles.length);
    }
    const codes = runs.flatMap((r) => r.results.map((x) => (x.ok ? x.code : '')));
    expect(new Set(codes).size).toBe(250);
  }, 120_000);

  /** Make the registry's answer to the nth save (counting from 1) a refusal of the whole save. */
  const refuseSaves = async (refuse: (n: number) => string | undefined) => {
    const records = await import('./records');
    const real = records.createRecords as unknown as (x: unknown[]) => unknown;
    let n = 0;
    return vi.spyOn(records, 'createRecords').mockImplementation(((x: unknown[]) => {
      const why = refuse(++n);
      return why ? Promise.resolve({ ok: false, refused: [{ id: '*', reason: why }] }) : real(x);
    }) as never);
  };
  const sheet250 = () => {
    const csv = [
      'subject,sample id,accession,result',
      ...Array.from({ length: 250 }, (_, i) => `${A},S-${i},L-${i},not detected`),
    ].join('\n');
    const read = readResultsCsv(csv, 'pathogen', defaults, now);
    if ('error' in read) throw new Error(read.error);
    return read.rows.flatMap((r) => (r.ok ? [r] : []));
  };
  const TOO_MANY = 'too many requests; try again in a minute';

  it('a run whose save fails stops there; the summary still lists every row of the sheet, the untried ones as not signed', async () => {
    // Review round 1 (PR 249): run 2's save answered "too many" (and again after the minute).
    const good = sheet250();
    const spy = await refuseSaves((n) => (n === 2 || n === 3 ? TOO_MANY : undefined));
    const waited: number[] = [];
    const { runs, failed, untried } = await signInRuns(
      attester,
      good.map((r) => ({ line: r.line, input: { labName: 'E2E Lab', statement: r.statement } })),
      [],
      CSV_MAX_ROWS,
      undefined,
      (ms) => {
        waited.push(ms);
        return Promise.resolve();
      },
    );
    spy.mockRestore();
    expect(runs.map((r) => r.results.length)).toEqual([100]);
    expect(failed).toEqual({ run: 2, error: TOO_MANY });
    expect(waited).toEqual([61_000]);
    expect(untried).toEqual(good.slice(100).map((r) => r.line));
    // The summary as the page builds it: one line for every row of the sheet.
    const ok = runs.flatMap((r) => r.results).flatMap((r) => (r.ok ? [r] : []));
    const summary = resultsSummaryCsv([
      ...ok.map((r) => ({ statement: r.bundle.statement, code: r.code, recordId: r.recordId })),
      ...untriedSummary(
        good.filter((r) => untried.includes(r.line)),
        { run: failed!.run, of: 3 },
      ),
    ]);
    const lines = summary.trim().split('\n').slice(1);
    expect(lines).toHaveLength(250);
    expect(lines.filter((l) => l.startsWith('signed,'))).toHaveLength(100);
    expect(summary).toContain(
      "not signed: row 152: run 2 of 3 wasn't saved and nothing from it on was signed: choose the file again,L-150,S-150,HLVd",
    );
  }, 120_000);

  it('a save refused for the write limit is tried once more after a minute, and the run goes on', async () => {
    const good = sheet250();
    const spy = await refuseSaves((n) => (n === 2 ? TOO_MANY : undefined));
    const waited: number[] = [];
    const { runs, failed, untried } = await signInRuns(
      attester,
      good.map((r) => ({ line: r.line, input: { labName: 'E2E Lab', statement: r.statement } })),
      [],
      CSV_MAX_ROWS,
      undefined,
      (ms) => {
        waited.push(ms);
        return Promise.resolve();
      },
    );
    spy.mockRestore();
    expect(failed).toBeUndefined();
    expect(untried).toEqual([]);
    expect(waited).toEqual([61_000]);
    expect(runs.map((r) => r.results.filter((x) => x.ok).length)).toEqual([100, 100, 50]);
  }, 120_000);

  it('a save that got no answer may have landed: not retried, its run "not confirmed", later runs not signed', async () => {
    // Review round 2 (PR 249): run 2's save reached the registry, but the answer was lost.
    const good = sheet250();
    const records = await import('./records');
    const real = records.createRecords as unknown as (x: unknown[]) => unknown;
    let n = 0;
    const spy = vi
      .spyOn(records, 'createRecords')
      .mockImplementation(((x: unknown[]) =>
        ++n === 2 ? Promise.resolve({ ok: false, refused: [], offline: true }) : real(x)) as never);
    const waited: number[] = [];
    const { runs, failed, untried } = await signInRuns(
      attester,
      good.map((r) => ({ line: r.line, input: { labName: 'E2E Lab', statement: r.statement } })),
      [],
      CSV_MAX_ROWS,
      undefined,
      (ms) => {
        waited.push(ms);
        return Promise.resolve();
      },
    );
    spy.mockRestore();
    expect(n).toBe(2);
    expect(waited).toEqual([]);
    expect(runs.map((r) => r.results.length)).toEqual([100]);
    expect(failed).toEqual({
      run: 2,
      error: 'could not reach the registry',
      unconfirmed: good.slice(100, 200).map((r) => r.line),
    });
    expect(untried).toEqual(good.slice(100).map((r) => r.line));
    const ok = runs.flatMap((r) => r.results).flatMap((r) => (r.ok ? [r] : []));
    const summary = resultsSummaryCsv([
      ...ok.map((r) => ({ statement: r.bundle.statement, code: r.code, recordId: r.recordId })),
      ...untriedSummary(
        good.filter((r) => untried.includes(r.line)),
        { ...failed!, of: 3 },
      ),
    ]);
    const lines = summary.trim().split('\n').slice(1);
    expect(lines).toHaveLength(250);
    // Run 2's rows may have been signed: never "not signed".
    const run2 = lines.filter((l) => l.startsWith('not confirmed: '));
    expect(run2).toHaveLength(100);
    expect(run2[0]).toContain(
      'not confirmed: row 102: run 2 of 3 got no clear answer from the registry and may have been saved: choose the file again to find out,L-100,S-100',
    );
    // Run 3 was never tried: not signed, and says why.
    const run3 = lines.filter((l) => l.startsWith('not signed: '));
    expect(run3).toHaveLength(50);
    expect(run3[0]).toContain(
      'not signed: row 202: not tried since run 2 of 3 before it got no clear answer from the registry: choose the file again,L-200,S-200',
    );
    expect(summary).not.toMatch(/row 1\d\d: run 2 of 3 wasn't saved/);
  }, 120_000);

  it('review round 3: a 429 then no answer on the retry is "not confirmed"; so is an error answer that may have been stored', async () => {
    const good = sheet250();
    const records = await import('./records');
    const real = records.createRecords as unknown as (x: unknown[]) => unknown;
    let n = 0;
    const spy = vi.spyOn(records, 'createRecords').mockImplementation(((x: unknown[]) => {
      ++n;
      if (n === 2) return Promise.resolve({ ok: false, refused: [{ id: '*', reason: TOO_MANY }] });
      if (n === 3) return Promise.resolve({ ok: false, refused: [], offline: true });
      return real(x);
    }) as never);
    const waited: number[] = [];
    const a = await signInRuns(
      attester,
      good.map((r) => ({ line: r.line, input: { labName: 'E2E Lab', statement: r.statement } })),
      [],
      CSV_MAX_ROWS,
      undefined,
      (ms) => {
        waited.push(ms);
        return Promise.resolve();
      },
    );
    spy.mockRestore();
    expect(waited).toEqual([61_000]);
    expect(a.failed?.unconfirmed).toHaveLength(100);
    // A 502 from a gateway, after the registry stored the run: api-store marks it maybe stored.
    const records2 = await import('./records');
    const real2 = records2.createRecords as unknown as (x: unknown[]) => unknown;
    let k = 0;
    const spy2 = vi.spyOn(records2, 'createRecords').mockImplementation(((x: unknown[]) =>
      ++k === 2
        ? Promise.resolve({
            ok: false,
            refused: [{ id: '*', reason: 'too many requests (the registry answered 502)', maybeStored: true }],
          })
        : real2(x)) as never);
    const b = await signInRuns(
      attester,
      good.map((r) => ({ line: r.line, input: { labName: 'E2E Lab', statement: r.statement } })),
      [],
      CSV_MAX_ROWS,
      undefined,
      () => Promise.resolve(),
    );
    spy2.mockRestore();
    // Not retried, though its words say "too many requests": it may have been stored.
    expect(k).toBe(2);
    expect(b.failed?.unconfirmed).toHaveLength(100);
    const lines = untriedSummary(
      good.filter((r) => b.untried.includes(r.line)),
      { ...b.failed!, of: 3 },
    ).map((u) => u.unsigned.status ?? 'not signed');
    expect(lines.filter((l) => l === 'not confirmed')).toHaveLength(100);
    expect(lines.filter((l) => l === 'not signed')).toHaveLength(50);
  }, 120_000);

  it('a save refused for any other reason is not tried again', async () => {
    const good = sheet250();
    const spy = await refuseSaves((n) => (n === 2 ? 'over the daily limit' : undefined));
    const waited: number[] = [];
    const { failed, untried } = await signInRuns(
      attester,
      good.map((r) => ({ line: r.line, input: { labName: 'E2E Lab', statement: r.statement } })),
      [],
      CSV_MAX_ROWS,
      undefined,
      (ms) => {
        waited.push(ms);
        return Promise.resolve();
      },
    );
    spy.mockRestore();
    expect(failed).toEqual({ run: 2, error: 'over the daily limit' });
    expect(waited).toEqual([]);
    expect(untried).toHaveLength(150);
  }, 120_000);
});
