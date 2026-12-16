// A lab-signed pair (two-record-claims.ts, two-record-lab.ts, chain/claim-check.ts checkTwoClaim):
// two lab results signed with a test lab key on invented data, each signature published with the
// claims contract's own proveAttested, and a proveUnchanged or proveDistinct over the same two
// records, all run through the compiled circuits in memory. The binding the check page relies on
// is that each signed record commitment equals the one the two-record proof published in its
// place; these tests show it holds when it should and is refused when it doesn't: a signature on
// another record (even the pair's other one), by another key, a link with one signature only, and
// a lab-only form without signatures.
// SPDX-License-Identifier: Apache-2.0
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generateKeypair } from 'veilcore-records';
import { ClaimsSimulator } from '../../../contract/src/test/claims-simulator';
import { claimFromCells, type Claim } from '../../../contract/src/verify-claims';
import { claimMaterial, commitmentHex } from './claims-input';
import { fingerprintRecord } from './commitment';
import type { StandInClaim } from './chain/e2e-chain';
import { makeLabResult, type LabResultInput } from './lab-result';
import { labSignatureChecks, signatureParts } from './lab-attest';
import {
  changedSlots,
  compareTwoClaim,
  compareTwoLab,
  distinctRefusal,
  labsStand,
  twoTopLab,
  twoTopVerdict,
  maskOf,
  readTwoClaimLink,
  reissueOf,
  twoClaimLink,
  twoKindOffered,
  unchangedRefusal,
  type TwoClaim,
} from './two-record-claims';
import { labRefFor, withLabRefs, type LabHeld } from './two-record-lab';
import { checkTwoClaim, type ClaimReader } from './chain/claim-check';
import { readyTwoClaimLink, twoClaimLinkNow, twoTxIds } from './link-hashes';
import { MATCH, POTENCY, potency } from './two-record-test-records';
import type { StrainRecord } from './records';
import { claimVerdict } from '../components/verify/verdict';
import { leadLimits } from '../components/document/TwoClaimCheck';
import { limitKeys } from '../components/document/TwoRecordParts';

const CONTRACT = 'c1'.repeat(32);
const ORIGIN = 'https://test.veilcore.org';
const PLANT = 'a1'.repeat(32);
const hashOf = (link: string) => link.slice(link.indexOf('#'));
const tx = (n: number) => n.toString(16).padStart(2, '0').repeat(32);

const base = {
  subject: PLANT,
  sampleId: 'S-0901 (test data)',
  accession: 'LAB-26-0901',
  method: { id: 'HPLC SOP-7 (test data)', version: '2' },
  received: '2026-12-01',
};

type Lab = Awaited<ReturnType<typeof generateKeypair>>;

/** A potency result the test lab signs (invented numbers), kept as the holder's copy with its signature on Midnight. */
const labResult = async (
  lab: Lab,
  thc: bigint,
  cbd: bigint,
  over: Partial<LabResultInput['statement']> = {},
  n = 1,
) => {
  const { bundle, commitment } = await makeLabResult(lab.privateKey, {
    labName: 'Example Test Lab (test data)',
    statement: { ...base, tested: '2026-12-02', kind: 'numbers', result: { form: POTENCY }, ...over },
    values: potency(thc, cbd),
  });
  const record = {
    ...bundle.record,
    id: `VEIL-LAB-${n}`,
    copy: true,
    labSignature: { ...bundle.signature, about: PLANT },
    labResult: { statement: bundle.statement },
    labOnChain: { contract: CONTRACT, txId: tx(100 + n) },
  } as unknown as StrainRecord;
  return { bundle, commitment, record };
};

/** What proveAttested records for a record's lab signature. */
const attestedOnChain = async (r: StrainRecord): Promise<Claim> => {
  const m = await claimMaterial(r as never);
  const { key, signature } = signatureParts(r.labSignature!);
  const sim = new ClaimsSimulator();
  sim.call({ attester: key, signature }, 'proveAttested', m.commitment);
  return claimFromCells(sim.state);
};

/** What proveUnchanged records over the two records. */
const unchangedOnChain = async (a: StrainRecord, b: StrainRecord, slots: number[]): Promise<Claim> => {
  const [ma, mb] = await Promise.all([claimMaterial(a as never), claimMaterial(b as never)]);
  const sim = new ClaimsSimulator();
  sim.call(
    { first: ma.fieldSet, second: mb.fieldSet },
    'proveUnchanged',
    ma.commitment,
    mb.commitment,
    ma.schemaId,
    maskOf(slots),
  );
  return claimFromCells(sim.state);
};

const signatureOk = (r: LabHeld) =>
  !!r.labSignature && labSignatureChecks(r.labSignature as never, r.labSignature.record);

/** A first result and the lab's re-test of it (only total THC changed), with every call on Midnight. */
const reissued = async () => {
  const lab = await generateKeypair();
  const first = await labResult(lab, 210n, 11400n, {}, 1);
  const retest = await labResult(
    lab,
    300n,
    11400n,
    { tested: '2026-12-09', replaces: { result: first.commitment, reason: 're-test' } },
    2,
  );
  const twoTx = tx(7);
  const onChain = new Map<string, Claim>([
    [twoTx, await unchangedOnChain(first.record, retest.record, [0])],
    [tx(101), await attestedOnChain(first.record)],
    [tx(102), await attestedOnChain(retest.record)],
  ]);
  const read: ClaimReader = (_c, id) => {
    const claim = onChain.get(id);
    return claim
      ? Promise.resolve({ claim, blockHeight: 4000000, blockTime: Date.UTC(2026, 11, 16) })
      : Promise.reject(new Error('no such transaction'));
  };
  const held: TwoClaim = {
    kind: 'unchanged',
    contract: CONTRACT,
    txId: twoTx,
    record: first.commitment,
    other: retest.commitment,
    schema: POTENCY,
    mayChange: [0],
  };
  return { lab, first, retest, onChain, read, held };
};

describe('the binding, in the circuits', () => {
  it('proveAttested and proveUnchanged publish the very same record commitments', async () => {
    const { first, retest, onChain, held } = await reissued();
    const two = onChain.get(held.txId)!;
    expect(commitmentHex({ commitment: two.record } as never)).toBe(first.commitment);
    expect(commitmentHex({ commitment: two.other! } as never)).toBe(retest.commitment);
    expect(commitmentHex({ commitment: onChain.get(tx(101))!.record } as never)).toBe(first.commitment);
    expect(commitmentHex({ commitment: onChain.get(tx(102))!.record } as never)).toBe(retest.commitment);
    // The commitment the lab signed is the one the circuit recomputes from the values it compares.
    expect(first.record.labSignature!.record).toBe(first.commitment);
  });
});

describe('a link naming both lab signatures', () => {
  it('is checked in the browser: both signatures on exactly the records compared, by the key named', async () => {
    const { first, retest, read, held } = await reissued();
    const link = withLabRefs(held, first.record, retest.record, signatureOk);
    expect(link.attestedFirst).toMatchObject({ txId: tx(101), about: PLANT, attester: first.record.labSignature!.key });
    expect(link.attestedSecond).toMatchObject({ txId: tx(102) });
    // A v2 result's binding salt goes with it, so the checker can confirm the lab's name.
    expect(link.attestedFirst!.bindingSalt).toBe(first.bundle.statement.bindingSalt);
    // The link round-trips, and carries no record id.
    const url = twoClaimLink(link, ORIGIN);
    expect(readTwoClaimLink(hashOf(url))).toEqual(link);
    expect(Buffer.from(url.split('#p=')[1], 'base64url').toString()).not.toContain('VEIL-');
    const v = await checkTwoClaim(link, { read, contract: CONTRACT, attestations: () => Promise.resolve([]) });
    expect(v.ok).toBe(true);
    expect(labsStand(v)).toBe(true);
    const labs = v.ok ? v.labs! : undefined;
    expect(labs?.map((l) => l.ok && l.attester)).toEqual([
      first.record.labSignature!.key,
      retest.record.labSignature!.key,
    ]);
    // No binding found for the key: it names no lab, and the page says so.
    expect(labs?.map((l) => l.ok && l.signer?.kind)).toEqual(['none', 'none']);
  });

  it('refuses a signature on a different record than the one compared in its place', async () => {
    const { first, retest, read, held, onChain } = await reissued();
    const link = withLabRefs(held, first.record, retest.record, signatureOk);
    // The two signatures swapped: each is real, on the pair's OTHER record.
    const swapped = { ...link, attestedFirst: link.attestedSecond, attestedSecond: link.attestedFirst };
    const v = await checkTwoClaim(swapped, { read, contract: CONTRACT, attestations: () => Promise.resolve([]) });
    expect(v.ok && v.labs?.map((l) => !l.ok && l.reason)).toEqual([
      'That laboratory signature is on a different record.',
      'That laboratory signature is on a different record.',
    ]);
    expect(labsStand(v)).toBe(false);
    // A third result, signed by another key, named in the first place.
    const other = await labResult(await generateKeypair(), 250n, 11400n, {}, 3);
    const third = await attestedOnChain(other.record);
    const [a] = compareTwoLab(link, third, onChain.get(tx(102))!);
    expect(a).toEqual({ ok: false, reason: 'That laboratory signature is on a different record.' });
    // Not a lab signature at all: the two-record call itself named as one.
    const [b] = compareTwoLab(link, onChain.get(held.txId)!, onChain.get(tx(102))!);
    expect(b).toEqual({ ok: false, reason: 'That transaction is not a laboratory signature.' });
  });

  it('refuses a key other than the one the link names', async () => {
    const { first, retest, read, held } = await reissued();
    const link = withLabRefs(held, first.record, retest.record, signatureOk);
    const otherKey = { ...link.attestedFirst!, attester: 'ab'.repeat(64) };
    const v = await checkTwoClaim(
      { ...link, attestedFirst: otherKey },
      { read, contract: CONTRACT, attestations: () => Promise.resolve([]) },
    );
    expect(v.ok && v.labs?.[0]).toEqual({ ok: false, reason: 'That record was signed by a different key.' });
    expect(v.ok && v.labs?.[1].ok).toBe(true);
  });

  it('a signature that can’t be read is that, never a pass', async () => {
    const { first, retest, read, held } = await reissued();
    const link = withLabRefs(held, first.record, retest.record, signatureOk);
    const v = await checkTwoClaim(
      { ...link, attestedSecond: { ...link.attestedSecond!, txId: tx(99) } },
      { read, contract: CONTRACT, attestations: () => Promise.resolve([]) },
    );
    expect(v.ok && v.labs?.[1]).toEqual({ ok: false, reason: 'no such transaction' });
    expect(labsStand(v)).toBe(false);
  });

  it('the two-record claim itself is still compared first: a lab signature can’t rescue a wrong claim', async () => {
    const { first, retest, read, held } = await reissued();
    const link = withLabRefs({ ...held, mayChange: [0, 3] }, first.record, retest.record, signatureOk);
    const v = await checkTwoClaim(link, { read, contract: CONTRACT });
    expect(v).toEqual({ ok: false, reason: 'That claim allowed different numbers to change.' });
  });
});

describe('the top line of the check page', () => {
  const ok = (signer?: { kind: 'bound' | 'retracted' | 'conflict' | 'none'; attestation?: unknown }) => ({
    ok: true as const,
    attester: 'ab'.repeat(64),
    ...(signer ? { signer: signer as never } : {}),
  });
  const top = (labs: readonly [unknown, unknown]) =>
    claimVerdict({
      readable: true,
      off: false,
      verdict: twoTopVerdict({ ok: true, blockHeight: 1, labs: labs as never }),
      more: [],
      dates: ['dated', 'dated'],
    });

  it('green only when both signatures stand with nothing to warn of', () => {
    expect(top([ok({ kind: 'none' }), ok({ kind: 'none' })])?.tone).toBe('ok');
    expect(twoTopLab({ ok: true, labs: [ok(), ok()] })).toBeUndefined();
  });

  it('a warning when a lab withdrew its name or two labs claim the key, as on a one-number claim', () => {
    expect(top([ok({ kind: 'none' }), ok({ kind: 'retracted', attestation: {} })])).toMatchObject({
      tone: 'warn',
      key: 'app.claim.verdict.labWithdrawn',
    });
    expect(top([ok({ kind: 'conflict' }), ok({ kind: 'none' })])).toMatchObject({
      tone: 'warn',
      key: 'app.claim.verdict.labConflict',
    });
  });

  it('a signature that didn’t check comes first', () => {
    expect(top([ok({ kind: 'conflict' }), { ok: false, reason: 'x' }])).toMatchObject({
      tone: 'warn',
      key: 'app.claim.verdict.labFailed',
    });
    // No lab part at all: the two-record verdict as it is.
    expect(twoTopVerdict({ ok: true })).toEqual({ ok: true });
  });
});

describe('the limits said by the lead and in the fold', () => {
  it('a lab’s result form leads with what its numbers don’t say; both signatures checked, the lab-key limit', () => {
    const plain = leadLimits('unchanged', [0]);
    expect(plain).toContain('app.tworec.not.typed');
    expect(plain).not.toContain('app.tworec.not.sameSample');
    const lab = leadLimits('unchanged', [0], { labSigned: true, labForm: true });
    expect(lab[0]).toBe('app.tworec.not.sameSample');
    expect(lab).toContain('app.tworec.not.labKey');
    expect(lab).not.toContain('app.tworec.not.typed');
    // A lab form whose signatures didn't check: what its numbers don't say, and "no lab signed them".
    expect(leadLimits('unchanged', [0], { labForm: true })).toEqual(
      expect.arrayContaining(['app.tworec.not.sameSample', 'app.tworec.not.typed']),
    );
    // Everything the lead says is in the full list too, so the fold, skipping it, says the rest once.
    for (const o of [{}, { labSigned: true }, { labForm: true }, { labSigned: true, labForm: true }]) {
      const all = limitKeys('unchanged', o);
      for (const k of leadLimits('unchanged', [0], o)) expect(all).toContain(k);
    }
  });
});

describe('what the holder’s link names', () => {
  it('both signatures or neither; only a signature on the commitment proved, checked here, on the same contract', async () => {
    const { first, retest, held } = await reissued();
    expect(withLabRefs(held, first.record, undefined, signatureOk)).toEqual(held);
    const unsigned = { ...retest.record, labOnChain: undefined } as unknown as StrainRecord;
    expect(withLabRefs(held, first.record, unsigned, signatureOk)).toEqual(held);
    // Another contract, another commitment, or a signature that no longer checks: left out.
    expect(labRefFor(first.record, first.commitment, 'dd'.repeat(32), signatureOk)).toBeUndefined();
    expect(labRefFor(first.record, retest.commitment, CONTRACT, signatureOk)).toBeUndefined();
    const broken = { ...first.record, labSignature: { ...first.record.labSignature!, s: '1' } } as StrainRecord;
    expect(labRefFor(broken, first.commitment, CONTRACT, signatureOk)).toBeUndefined();
    expect(labRefFor(first.record, first.commitment, CONTRACT, signatureOk)).toBeDefined();
  });

  it('a link with one signature only, or the same call twice, can’t be read', async () => {
    const { first, retest, held } = await reissued();
    const link = withLabRefs(held, first.record, retest.record, signatureOk);
    const one = (o: Record<string, unknown>) =>
      readTwoClaimLink(`#p=${Buffer.from(JSON.stringify({ v: 1, ...o })).toString('base64url')}`);
    expect(one({ ...link })).toBeDefined();
    expect(one({ ...link, attestedSecond: undefined })).toBeUndefined();
    expect(one({ ...link, attestedFirst: undefined })).toBeUndefined();
    expect(one({ ...link, attestedSecond: link.attestedFirst })).toBeUndefined();
    expect(one({ ...link, attestedFirst: { ...link.attestedFirst, txId: held.txId } })).toBeUndefined();
    expect(one({ ...link, attestedFirst: { ...link.attestedFirst, attester: 'xyz' } })).toBeUndefined();
  });

  it('every transaction in the link by its hash; a looked-up lab signature is checked before it is saved', async () => {
    const { first, retest, held, onChain } = await reissued();
    const old = (h: string) => `00${h}`;
    const link = withLabRefs(held, first.record, retest.record, signatureOk);
    const saved = { ...link, attestedFirst: { ...link.attestedFirst!, txId: old(tx(101)) } };
    expect(twoTxIds(saved)).toEqual([tx(7), old(tx(101)), tx(102)]);
    expect(twoClaimLinkNow(saved, ORIGIN)).toBeUndefined();
    const lookup = (id: string) => Promise.resolve(id.slice(2));
    const read = (_c: string, h: string) => Promise.resolve(onChain.get(h)!);
    let kept: ReadonlyMap<string, string> | undefined;
    const url = await readyTwoClaimLink(saved, ORIGIN, { lookup, read, save: (m) => (kept = m) });
    expect(readTwoClaimLink(hashOf(url))?.attestedFirst?.txId).toBe(tx(101));
    expect([...(kept ?? [])]).toEqual([[old(tx(101)), tx(101)]]);
    // An indexer that answers with the hash of the OTHER record's signature: refused, nothing saved.
    kept = undefined;
    await expect(
      readyTwoClaimLink(saved, ORIGIN, { lookup: () => Promise.resolve(tx(102)), read, save: (m) => (kept = m) }),
    ).rejects.toThrow(/could not be looked up/);
    expect(kept).toBeUndefined();
  });
});

describe('which pairs are offered', () => {
  it('a lab’s copies only as a pair the lab signed both of; "different" never on a lab’s result form', async () => {
    const { first, retest } = await reissued();
    expect(unchangedRefusal(first.record, retest.record, [0])).toBeUndefined();
    expect(distinctRefusal(first.record, retest.record)).toBeUndefined();
    // One of the two without its signature on Midnight: a copy is refused, as before.
    const unsigned = { ...retest.record, labOnChain: undefined } as unknown as StrainRecord;
    expect(unchangedRefusal(first.record, unsigned, [0])?.key).toBe('app.tworec.refuse.notOffered');
    // A lab's result form: "only these changed" with both signatures, never "different".
    expect(twoKindOffered('unchanged', MATCH, true)).toBe(true);
    expect(twoKindOffered('unchanged', MATCH, false)).toBe(false);
    expect(twoKindOffered('distinct', MATCH, true)).toBe(false);
    for (const f of [
      'veilcore/schema/dna-mark/v1',
      'veilcore/schema/viability/v1',
      'veilcore/schema/lab-retraction/v1',
    ])
      expect(twoKindOffered('unchanged', f, true), f).toBe(false);
  });

  it('a link on a lab’s result form reads only with both signatures', () => {
    const link: TwoClaim = {
      kind: 'unchanged',
      contract: CONTRACT,
      txId: tx(7),
      record: 'aa'.repeat(32),
      other: 'bb'.repeat(32),
      schema: MATCH,
      mayChange: [2],
    };
    expect(readTwoClaimLink(hashOf(twoClaimLink(link, ORIGIN)))).toBeUndefined();
    const ref = (n: number) => ({ txId: tx(n), attester: 'cd'.repeat(64) });
    const signed = { ...link, attestedFirst: ref(101), attestedSecond: ref(102) };
    expect(readTwoClaimLink(hashOf(twoClaimLink(signed, ORIGIN)))).toEqual(signed);
    expect(
      readTwoClaimLink(hashOf(twoClaimLink({ ...signed, kind: 'distinct', mayChange: undefined }, ORIGIN))),
    ).toBeUndefined();
  });

  it('a re-test that replaces an earlier result: offered with that result, by the same key only', async () => {
    const { lab, first, retest } = await reissued();
    expect(reissueOf(retest.record, [first.record, retest.record])?.id).toBe(first.record.id);
    expect(reissueOf(first.record, [first.record, retest.record])).toBeUndefined();
    // Another key naming the result replaces nothing (SPEC 11.12 "Replacing").
    const stranger = await labResult(
      await generateKeypair(),
      300n,
      11400n,
      { tested: '2026-12-09', replaces: { result: first.commitment, reason: 're-test' } },
      4,
    );
    expect(reissueOf(stranger.record, [first.record, stranger.record])).toBeUndefined();
    // Tested before the result it replaces, or about another record: not a re-test of it.
    const early = await labResult(
      lab,
      300n,
      11400n,
      { tested: '2026-11-01', received: '2026-10-30', replaces: { result: first.commitment, reason: 're-test' } },
      5,
    );
    expect(reissueOf(early.record, [first.record, early.record])).toBeUndefined();
    const elsewhere = await labResult(
      lab,
      300n,
      11400n,
      { subject: 'b2'.repeat(32), tested: '2026-12-09', replaces: { result: first.commitment, reason: 'correction' } },
      6,
    );
    expect(reissueOf(elsewhere.record, [first.record, elsewhere.record])).toBeUndefined();
    // The earlier one's signature not on Midnight yet: nothing offered until it is.
    const notYet = { ...first.record, labOnChain: undefined } as unknown as StrainRecord;
    expect(reissueOf(retest.record, [notYet, retest.record])).toBeUndefined();
  });

  it('compareTwoClaim on a lab pair is the same check as on any pair', async () => {
    const { onChain, held } = await reissued();
    expect(compareTwoClaim(held, onChain.get(held.txId)!)).toEqual({ ok: true });
  });
});

describe('"only these changed" on a lab’s result form (pathogen/v1)', () => {
  const PATHOGEN = 'veilcore/schema/pathogen/v1';

  /** A pathogen result the test lab signs (invented), kept as the holder's copy with its signature on Midnight. */
  const pathogenResult = async (
    lab: Lab,
    result: { detected: boolean; ct?: string },
    over: Partial<LabResultInput['statement']> = {},
    n = 1,
  ) => {
    const { bundle, commitment } = await makeLabResult(lab.privateKey, {
      labName: 'Example Test Lab (test data)',
      statement: {
        ...base,
        method: { id: 'RT-qPCR HLVd SOP-14 (test data)', version: '3' },
        tested: '2026-12-02',
        kind: 'pathogen',
        result: { target: 'HLVd', sampleType: 'leaf', ...result },
        ...over,
      },
    });
    const subject = over.subject ?? PLANT;
    const record = {
      ...bundle.record,
      id: `VEIL-PAT-${n}`,
      copy: true,
      labSignature: { ...bundle.signature, about: subject },
      labResult: { statement: bundle.statement },
      labOnChain: { contract: CONTRACT, txId: tx(150 + n) },
    } as unknown as StrainRecord;
    return { bundle, commitment, record };
  };

  const reader =
    (onChain: Map<string, Claim>): ClaimReader =>
    (_c, id) => {
      const claim = onChain.get(id);
      return claim
        ? Promise.resolve({ claim, blockHeight: 4000000 })
        : Promise.reject(new Error('no such transaction'));
    };

  it('a lab’s correction of its own result: offered, proved by the circuits, and checked with both signatures', async () => {
    const lab = await generateKeypair();
    const first = await pathogenResult(lab, { detected: true, ct: '31.5' }, {}, 1);
    const fixed = await pathogenResult(
      lab,
      { detected: true, ct: '32.1' },
      { tested: '2026-12-09', replaces: { result: first.commitment, reason: 'correction' } },
      2,
    );
    expect(first.record.fieldSet!.schema).toBe(PATHOGEN);
    const changed = changedSlots(first.record, fixed.record);
    expect(changed.length).toBe(1);
    expect(unchangedRefusal(first.record, fixed.record, changed)).toBeUndefined();
    const onChain = new Map<string, Claim>([
      [tx(7), await unchangedOnChain(first.record, fixed.record, [...changed])],
      [tx(151), await attestedOnChain(first.record)],
      [tx(152), await attestedOnChain(fixed.record)],
    ]);
    const held: TwoClaim = {
      kind: 'unchanged',
      contract: CONTRACT,
      txId: tx(7),
      record: first.commitment,
      other: fixed.commitment,
      schema: PATHOGEN,
      mayChange: [...changed],
    };
    const link = withLabRefs(held, first.record, fixed.record, signatureOk);
    expect(readTwoClaimLink(hashOf(twoClaimLink(link, ORIGIN)))).toEqual(link);
    const v = await checkTwoClaim(link, {
      read: reader(onChain),
      contract: CONTRACT,
      attestations: () => Promise.resolve([]),
    });
    expect(labsStand(v)).toBe(true);
    // Without its signatures, a link on a lab's result form can't be read at all.
    expect(readTwoClaimLink(hashOf(twoClaimLink(held, ORIGIN)))).toBeUndefined();
  });

  it('two unrelated "not detected" results: the circuit accepts them, so the site refuses them', async () => {
    const labA = await generateKeypair();
    const labB = await generateKeypair();
    // Different plants, different labs, both "not detected": the 16 numbers are the same.
    const a = await pathogenResult(labA, { detected: false }, {}, 3);
    const b = await pathogenResult(labB, { detected: false }, { subject: 'b2'.repeat(32), tested: '2026-12-09' }, 4);
    expect(changedSlots(a.record, b.record)).toEqual([]);
    // The circuit compares the numbers only, so "the same apart from the call" would prove.
    const onChain = await unchangedOnChain(a.record, b.record, [0]);
    expect(onChain.kind).toBe('unchanged');
    // The site doesn't offer it: not one lab's re-test of its own result about the same record.
    expect(unchangedRefusal(a.record, b.record, [0])?.key).toBe('app.tworec.refuse.notReissue');
    // The same lab, but about another record, or not naming the earlier result: refused too.
    const sameLabOther = await pathogenResult(
      labA,
      { detected: false },
      { subject: 'b2'.repeat(32), tested: '2026-12-09' },
      5,
    );
    expect(unchangedRefusal(a.record, sameLabOther.record, [0])?.key).toBe('app.tworec.refuse.notReissue');
    const notNamed = await pathogenResult(labA, { detected: false }, { tested: '2026-12-09' }, 6);
    expect(unchangedRefusal(a.record, notNamed.record, [0])?.key).toBe('app.tworec.refuse.notReissue');
    // A link made anyway, by another client, with two different keys: the check page won't read it.
    const forged: TwoClaim = {
      kind: 'unchanged',
      contract: CONTRACT,
      txId: tx(8),
      record: a.commitment,
      other: b.commitment,
      schema: PATHOGEN,
      mayChange: [0],
    };
    const both = withLabRefs({ ...forged }, a.record, b.record, signatureOk);
    expect(both.attestedFirst!.attester).not.toBe(both.attestedSecond!.attester);
    expect(readTwoClaimLink(hashOf(twoClaimLink(both, ORIGIN)))).toBeUndefined();
    // With one key, the page can't tell an unrelated pair from a re-test (the subject is private),
    // so it reads, and the page says what it doesn't show (app.tworec.not.sameSample).
    const same = withLabRefs({ ...forged, other: sameLabOther.commitment }, a.record, sameLabOther.record, signatureOk);
    expect(readTwoClaimLink(hashOf(twoClaimLink(same, ORIGIN)))).toBeDefined();
  });
});

// ---- the end-to-end fixture (fixtures/lab-two-record.json) -----------------------------------
//
// e2e/lab-signed-two-record.spec.ts can't run the site's signing code in Node, so it reads two lab
// results made here: a test lab key (made fresh, its private half never kept) signs invented
// potency numbers, then a re-test that replaces the first. The fixture holds the holder's two
// copies as the site keeps them, and what the claims contract's own circuits record for each
// signature and for the claims about the pair, so the check page's own comparison runs in the
// browser. VEILCORE_WRITE_FIXTURES=1 makes it again; otherwise it is checked as it stands.

const FIXTURE = new URL('./fixtures/lab-two-record.json', import.meta.url);

type Fixture = {
  readonly note: string;
  readonly records: readonly Record<string, unknown>[];
  readonly onChain: Readonly<Record<'unchanged' | 'distinct' | 'first' | 'second', StandInClaim>>;
};

const hexOf = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const standIn = (c: Claim): StandInClaim => ({
  kind: c.kind,
  record: hexOf(c.record),
  schema: hexOf(c.schema),
  ...(c.other ? { other: hexOf(c.other) } : {}),
  ...(c.mayChange ? { mayChange: c.mayChange } : {}),
  ...(c.attester ? { attester: { x: c.attester.x.toString(), y: c.attester.y.toString() } } : {}),
});

/** The holder's copy of a lab result, as LabResultCheck.tsx adds it (lab-result-sign.ts recordInputFor). */
const heldCopy = async (r: Awaited<ReturnType<typeof labResult>>, id: string) => ({
  ...r.record,
  strainName: r.bundle.record.strainName,
  id,
  recordFingerprint: await fingerprintRecord(r.bundle.record),
  parents: [],
  photoFingerprints: [],
  copy: true,
  labOnChain: { contract: CONTRACT, txId: (r.record as unknown as LabHeld).labOnChain!.txId },
});

const makeFixture = async (): Promise<Fixture> => {
  const lab = await generateKeypair();
  const first = await labResult(lab, 210n, 11400n, { accession: 'LAB-26-0901' }, 1);
  const retest = await labResult(
    lab,
    300n,
    11400n,
    { accession: 'LAB-26-0951', tested: '2026-12-09', replaces: { result: first.commitment, reason: 're-test' } },
    2,
  );
  const [ma, mb] = await Promise.all([claimMaterial(first.record as never), claimMaterial(retest.record as never)]);
  const sim = new ClaimsSimulator();
  // "Different" as the re-test's page proves it: the re-test first, the record it is compared with second.
  sim.call({ first: mb.fieldSet, second: ma.fieldSet, terms: mb.terms }, 'proveDistinct', mb.commitment, ma.commitment);
  const distinct = claimFromCells(sim.state);
  return {
    note: 'Test data: a test lab key and invented numbers, for e2e/lab-signed-two-record.spec.ts. Not a real lab or result.',
    records: [
      await heldCopy(first, `VEIL-${'1AB'.padEnd(31, '0')}1`),
      await heldCopy(retest, `VEIL-${'1AB'.padEnd(31, '0')}2`),
    ],
    onChain: {
      unchanged: standIn(await unchangedOnChain(first.record, retest.record, [0])),
      distinct: standIn(distinct),
      first: standIn(await attestedOnChain(first.record)),
      second: standIn(await attestedOnChain(retest.record)),
    },
  };
};

describe('the end-to-end fixture', () => {
  it('is two lab results whose signatures, commitments and claims check, the second a re-test of the first', async () => {
    if (process.env.VEILCORE_WRITE_FIXTURES === '1' || !existsSync(FIXTURE))
      writeFileSync(FIXTURE, `${JSON.stringify(await makeFixture(), null, 2)}\n`);
    const f = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Fixture;
    const [a, b] = f.records as unknown as StrainRecord[];
    const [ma, mb] = await Promise.all([claimMaterial(a as never), claimMaterial(b as never)]);
    expect(a.labSignature!.record).toBe(commitmentHex(ma));
    expect(b.labSignature!.record).toBe(commitmentHex(mb));
    expect(signatureOk(a) && signatureOk(b)).toBe(true);
    expect(a.labSignature!.key).toBe(b.labSignature!.key);
    expect(reissueOf(b, [a, b])?.id).toBe(a.id);
    expect(a.recordFingerprint).toBe(await fingerprintRecord(a as never));
    expect(f.onChain.unchanged).toMatchObject({
      kind: 'unchanged',
      record: commitmentHex(ma),
      other: commitmentHex(mb),
    });
    expect(f.onChain.distinct).toMatchObject({ kind: 'distinct', record: commitmentHex(mb), other: commitmentHex(ma) });
    expect(f.onChain.first).toMatchObject({ kind: 'attested', record: commitmentHex(ma) });
    expect(f.onChain.second).toMatchObject({ kind: 'attested', record: commitmentHex(mb) });
    // Invented data only, and said so.
    expect(JSON.stringify(f)).toContain('(test data)');
  });
});
