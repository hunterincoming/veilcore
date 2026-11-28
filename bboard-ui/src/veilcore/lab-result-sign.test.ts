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
const { readResultsCsv, CSV_MAX_ROWS, PURITY_FORM } = await import('./lab-result-csv');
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

  it('a run whose save fails stops there: the runs before it stand, and which run failed is said', async () => {
    const rows = Array.from({ length: 150 }, (_, i) => ({
      line: i + 2,
      input: { labName: 'E2E Lab', statement: statement(`R${i}`) },
    }));
    const { createRecords } = (await import('./records')) as unknown as { createRecords: (x: unknown[]) => unknown };
    let n = 0;
    const spy = vi
      .spyOn(await import('./records'), 'createRecords')
      .mockImplementation(((x: unknown[]) =>
        ++n === 2
          ? Promise.resolve({ ok: false, refused: [{ id: '*', reason: 'over the daily limit' }] })
          : createRecords(x)) as never);
    const { runs, failed } = await signInRuns(attester, rows, [], CSV_MAX_ROWS);
    spy.mockRestore();
    expect(runs.map((r) => r.results.length)).toEqual([100]);
    expect(failed).toEqual({ run: 2, error: 'over the daily limit' });
  }, 60_000);

  it('a purity row round-trips: signed from the sheet, read back with the same numbers under the same form', async () => {
    const csv = `subject,sample id,accession,match %,units tested,off-types,variety,panel code,panel,panel version\n${A},S-1,L-1,99.20,400,3,201900123,1,BARCSoySNP6K,1\n`;
    const read = readResultsCsv(csv, 'purity', defaults, now);
    if ('error' in read || !read.rows[0].ok) throw new Error('not read');
    const row = read.rows[0];
    const { runs } = await signInRuns(
      attester,
      [{ line: row.line, input: { labName: 'E2E Lab', statement: row.statement, values: row.values } }],
      [],
      CSV_MAX_ROWS,
    );
    const signed = runs[0].results[0];
    if (!signed.ok) throw new Error(signed.message);
    const back = await readLabResult(JSON.parse(JSON.stringify(signed.bundle)) as Record<string, unknown>);
    expect(back.statement).toMatchObject({ kind: 'numbers', result: { form: PURITY_FORM }, accession: 'L-1' });
    expect(back.record.fieldSet.schema).toBe(PURITY_FORM);
    expect(back.record.fieldSet.values.slice(0, 5)).toEqual(['9920', '400', '3', '201900123', '1']);
    expect(back.signature.record).toBe(signed.code);
  });
});
