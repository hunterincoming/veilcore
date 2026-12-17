// A proof request (proof-request.ts, answer-request.ts): the request's terms and its sealed record,
// the holder's side, and the binding the check page relies on, run through the claims contract's
// own compiled circuits in memory on invented data (a test lab key, a made-up variety number).
//
// The binding, with contract v1 unchanged: proveAttested signs the record commitment; proveRange
// and proveValue publish that same commitment beside the slot and the bound or value; so equal
// commitments tie the lab's signature to the numbers proved, and equal published values tie the
// proof to the request's terms. The request itself is tied by date order only (it is not a circuit
// input), which these tests hold the page to: a request dated after the proof, or in the same
// block, is refused; so is any proof whose values differ from the request's.
// SPDX-License-Identifier: Apache-2.0
import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generateKeypair, signAttestation } from 'veilcore-records';
import { bindingIdSuffix, claimsKeyFor, resultBindingHash } from './claims-key';
import { checkAttestations, labIdentity, signerLabel, type ResolvedAttestation } from './attesters';
import { enT } from '../i18n/translate';
import { ClaimsSimulator } from '../../../contract/src/test/claims-simulator';
import { RangeOp } from '../../../contract/src/managed/veilcore-claims/contract/index.js';
import { claimFromCells, type Claim } from '../../../contract/src/verify-claims';
import { claimMaterial, commitmentHex, slotInput } from './claims-input';
import { fingerprintRecord } from './commitment';
import { makeLabResult } from './lab-result';
import { signatureParts } from './lab-attest';
import { checkClaim, type ClaimReader } from './chain/claim-check';
import type { MadeClaim } from './claim-link';
import type { StandInClaim } from './chain/e2e-chain';
import type { StrainRecord } from './records';
import { DOCUMENT_PROFILE } from './document-profile';
import type { DocumentFields } from './document-link';
import {
  SIMILARITY_SCHEMA,
  answerLink,
  answerState,
  answerTop,
  labBound,
  labVerified,
  type AnswerTop,
  leadKey,
  summaryLists,
  labSteps,
  matchesRequest,
  meetsRequest,
  percentOf,
  readAnswerLink,
  readRequestFields,
  readRequestLink,
  readRequestText,
  requestLink,
  requestOrder,
  requestProblem,
  requestSealInput,
  requestText,
  storedPercent,
  type Answer,
  type LabRequest,
  type ProofRequest,
} from './proof-request';
import { labCandidates, proveLabAnswer, reusableFor, signatureOk } from './answer-request';
import { gapKeys } from '../components/request/RequestParts';
import { requestSummaryHtml } from './request-summary';
import { appEn } from '../i18n/app/en';
import { appDe } from '../i18n/app/de';
import { appEs } from '../i18n/app/es';
import { appFr } from '../i18n/app/fr';
import { appJa } from '../i18n/app/ja';

const CONTRACT = 'c1'.repeat(32);
const ORIGIN = 'https://test.veilcore.org';
const PLANT = 'a1'.repeat(32);
const VARIETY = '201900123';
const DOMAIN = 'example-test-lab.example';
const hashOf = (link: string) => link.slice(link.indexOf('#'));
const tx = (n: number) => n.toString(16).padStart(2, '0').repeat(32);
const hexOf = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

const labRequest = (over: Partial<LabRequest> = {}): LabRequest => ({
  kind: 'veilcore-proof-request',
  v: 1,
  route: 'lab',
  schema: SIMILARITY_SCHEMA,
  op: 'at-most',
  bound: '9000',
  variety: VARIETY,
  panel: '1',
  by: 'Example Examiner (test data)',
  org: 'Example Variety Office (test data)',
  nonce: 'ab'.repeat(32),
  ...over,
});

/** A request's sealed fields, as sealDocumentRecord makes them (seal-record.ts), with a made-up key binding. */
const sealedFields = async (r: ProofRequest): Promise<DocumentFields> => {
  const input = await requestSealInput(r, 'Proof request');
  return {
    profile: DOCUMENT_PROFILE,
    title: input.title,
    holder: input.holder,
    issuer: input.issuer,
    issued: input.issued,
    reference: input.reference,
    notes: input.notes,
    loggedAt: Date.UTC(2026, 11, 16),
    nonce: 'cd'.repeat(32),
    keyBinding: 'ef'.repeat(32),
    type: input.type,
    files: input.files,
    about: [],
  };
};

/** A lab's signed similarity result (87.25 % to the variety, panel 1), as the holder keeps it, its signature on Midnight. */
const heldResult = async (pct = 8725n, n = 1) => {
  const lab = await generateKeypair();
  const { bundle, commitment } = await makeLabResult(lab.privateKey, {
    labName: 'Example Test Lab (test data)',
    statement: {
      subject: PLANT,
      sampleId: `S-1201-${n} (test data)`,
      accession: `LAB-26-12${n}`,
      method: { id: 'SNP array SOP-3 (test data)', version: '1' },
      received: '2026-12-01',
      tested: '2026-12-03',
      kind: 'numbers',
      result: { form: SIMILARITY_SCHEMA },
    },
    values: [pct, 5103n, 287n, 12n, BigInt(VARIETY), 1n],
  });
  const record = {
    ...bundle.record,
    id: `VEIL-${'2AB'.padEnd(31, '0')}${n}`,
    recordFingerprint: await fingerprintRecord(bundle.record),
    parents: [],
    photoFingerprints: [],
    copy: true,
    labSignature: { ...bundle.signature, about: PLANT },
    labResult: { statement: bundle.statement },
    labOnChain: { contract: CONTRACT, txId: tx(100 + n) },
  } as unknown as StrainRecord;
  // The lab's own binding of its claims key to this result, as it posts it to the registry
  // (lab-result-sign.ts bindResult): signed with the lab's key, about the result's commitment.
  const k = claimsKeyFor(lab.privateKey);
  const signedBinding = await signAttestation(
    {
      attestationId: `att_e2e${bindingIdSuffix(k, lab.publicKey)}`,
      type: 'other',
      subjectCommitment: commitment,
      attester: { publicKey: lab.publicKey, displayName: 'Example Test Lab (test data)', role: 'laboratory' },
      documentHash: resultBindingHash(k.keyText, PLANT, bundle.statement.bindingSalt!),
      hashAlgorithm: 'sha256',
      issuedAt: '2026-12-03T10:00:00Z',
    },
    lab.privateKey,
  );
  // As the registry serves it: the signed attestation, with the strength the registry gives an unvetted key.
  const row = (vettedAttester: boolean, reg: Record<string, unknown>) => ({
    ...signedBinding,
    strength: 'signed',
    retraction: null,
    vettedAttester,
    registeredAs: { displayName: 'Example Test Lab (test data)', ...reg },
  });
  // What the registry says about the key at each identity level (docs/lab-identity-levels.md), as
  // e2e/lab-identity-levels.spec.ts builds it. The website claim is signed with the lab's own key.
  const day = (offset = 0) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
  const issuedAt = Date.now() - 86_400_000;
  const signingKey = await crypto.subtle.importKey(
    'pkcs8',
    Buffer.from(lab.privateKey, 'hex'),
    { name: 'Ed25519' },
    false,
    ['sign'],
  );
  const claim = {
    issuedAt,
    signature: Buffer.from(
      await crypto.subtle.sign(
        'Ed25519',
        signingKey,
        new TextEncoder().encode(`veilcore:lab-domain:v1\n${lab.publicKey}\n${DOMAIN}\n${String(issuedAt)}`),
      ),
    ).toString('hex'),
  };
  const check = {
    source: 'licence-listing',
    sourceUrl: 'https://seed-labs.example.gov/accredited',
    licenceNo: 'TL-000123',
    emailDomain: DOMAIN,
    checkedAt: day(-30),
    checkedBy: 'HR',
    expiresAt: day(300),
    checkedName: 'Example Test Lab (test data)',
  };
  const bindings = {
    none: row(false, { nameCheckStatus: 'not-checked' }),
    expired: row(false, { nameCheckStatus: 'expired' }),
    'listing-withdrawn': row(false, { nameCheckStatus: 'withdrawn' }),
    website: row(false, {
      domainCheck: { domain: DOMAIN, method: 'file', checkedAt: new Date().toISOString(), claim },
    }),
    'website-withdrawn': row(false, {
      domainWithdrawn: { domain: DOMAIN, method: 'file', withdrawnAt: new Date().toISOString(), claim },
    }),
    listing: row(true, { vetted: true, nameCheck: check, nameCheckStatus: 'checked' }),
  };
  return { record, commitment, binding: bindings.listing, bindings };
};

/** What the claims contract records for the lab's signature, and for each of the three claims, run in its circuits. */
const onChain = async (record: StrainRecord, r: LabRequest) => {
  const m = await claimMaterial(record as never);
  const { key, signature } = signatureParts(record.labSignature!);
  const sim = new ClaimsSimulator();
  sim.call({ attester: key, signature }, 'proveAttested', m.commitment);
  const attested = claimFromCells(sim.state);
  const [s0, s1, s2] = labSteps(r);
  const range = (() => {
    const { opening, number } = slotInput(m, s0.slot);
    sim.call(
      { opening, number, terms: m.terms },
      'proveRange',
      m.commitment,
      m.schemaId,
      BigInt(s0.slot),
      s0.how === 'at-most' ? RangeOp.AT_MOST : RangeOp.AT_LEAST,
      s0.bound!,
    );
    return claimFromCells(sim.state);
  })();
  const value = (slot: number) => {
    const { opening } = slotInput(m, slot);
    sim.call({ opening }, 'proveValue', m.commitment, m.schemaId, BigInt(slot), opening.value);
    return claimFromCells(sim.state);
  };
  return { m, attested, range, variety: value(s1.slot), panel: value(s2.slot) };
};

/** The answer the holder's page makes, through the real proveLabAnswer, each call standing in for its circuit. */
const answered = async (r: LabRequest, record: StrainRecord, blocks = [4000010, 4000011, 4000012]) => {
  const chain = await onChain(record, r);
  const txOf: Record<number, string> = { 0: tx(1), 4: tx(2), 5: tx(3) };
  const blockOf: Record<number, number> = { 0: blocks[0], 4: blocks[1], 5: blocks[2] };
  const answer = await proveLabAnswer(r, record, 4000000, (_rec, slot, how, bound) =>
    Promise.resolve({
      kind: how === 'exactly' ? 'value' : 'range',
      contract: CONTRACT,
      txId: txOf[slot],
      blockHeight: blockOf[slot],
      record: commitmentHex(chain.m),
      ...(record.keyBinding ? { keyBinding: record.keyBinding } : {}),
      schema: SIMILARITY_SCHEMA,
      slot,
      ...(how === 'exactly' ? { value: record.fieldSet!.values[slot]! } : { op: how, bound: bound.toString() }),
    } as MadeClaim),
  );
  const byTx = new Map<string, { claim: Claim; blockHeight: number; blockTime: number }>([
    [tx(1), { claim: chain.range, blockHeight: blocks[0], blockTime: Date.UTC(2026, 11, 17, 10) }],
    [tx(2), { claim: chain.variety, blockHeight: blocks[1], blockTime: Date.UTC(2026, 11, 17, 10, 1) }],
    [tx(3), { claim: chain.panel, blockHeight: blocks[2], blockTime: Date.UTC(2026, 11, 17, 10, 2) }],
    [record.labOnChain!.txId, { claim: chain.attested, blockHeight: 3999000, blockTime: Date.UTC(2026, 11, 3) }],
  ]);
  const read: ClaimReader = (_c, id) => {
    const hit = byTx.get(id);
    return hit ? Promise.resolve(hit) : Promise.reject(new Error('no such transaction'));
  };
  return { answer, chain, read };
};

/** Every claim checked as the page checks it; `bindings` are the registry's rows about the result (none: no lab named). */
const checkAll = async (a: Answer, read: ClaimReader, bindings: readonly unknown[] = []) =>
  a.route === 'lab'
    ? Promise.all(
        a.claims.map((c) =>
          checkClaim(c, {
            read,
            contract: CONTRACT,
            attestations: (record) => checkAttestations(bindings, record, { claimsKeyBindings: true }),
          }),
        ),
      )
    : [];

/** The identity level of the lab key a checked claim found, as the page works it out. */
const levelOf = (v: Awaited<ReturnType<typeof checkAll>>[number] | undefined): string | undefined =>
  v?.ok && v.lab?.ok && v.lab.signer?.kind === 'bound'
    ? labIdentity(v.lab.signer.attestation as ResolvedAttestation).level
    : undefined;

describe('a request’s terms', () => {
  it('read back only as the exact text this site seals', () => {
    const r = labRequest();
    expect(readRequestText(requestText(r))).toEqual(r);
    // Another key order, extra keys or spaces: not the sealed text, refused.
    const o = JSON.parse(requestText(r)) as Record<string, unknown>;
    expect(readRequestText(JSON.stringify({ ...o, extra: 1 }))).toBeUndefined();
    expect(readRequestText(JSON.stringify(o, null, 1))).toBeUndefined();
    const { by, ...rest } = o;
    expect(readRequestText(JSON.stringify({ by, ...rest }))).toBeUndefined();
  });

  it('refuse a threshold that says nothing, and anything malformed', () => {
    expect(requestProblem(labRequest({ op: 'at-most', bound: '10000' }))).toBe('app.req.bad.bound');
    expect(requestProblem(labRequest({ op: 'at-least', bound: '0' }))).toBe('app.req.bad.bound');
    expect(requestProblem(labRequest({ bound: '10001', op: 'at-least' }))).toBe('app.req.bad.bound');
    expect(requestProblem(labRequest({ variety: '12a' }))).toBe('app.req.bad.variety');
    expect(requestProblem(labRequest({ variety: '0123' }))).toBe('app.req.bad.variety');
    expect(requestProblem(labRequest({ panel: '3' }))).toBe('app.req.bad.link'); // INASE's set is an identity panel only
    expect(requestProblem(labRequest({ by: '' }))).toBe('app.req.bad.by');
    expect(requestProblem(labRequest({ by: 'two\nlines' }))).toBe('app.req.bad.by');
    expect(requestProblem(labRequest({ schema: 'veilcore/schema/genetic-match/v1' }))).toBe('app.req.bad.link');
    const distinct: ProofRequest = {
      kind: 'veilcore-proof-request',
      v: 1,
      route: 'distinct',
      schema: 'veilcore/schema/potency/v1',
      against: 'aa'.repeat(32),
      by: 'Example Buyer (test data)',
      org: '',
      nonce: 'ab'.repeat(32),
    };
    expect(requestProblem(distinct)).toBeUndefined();
    expect(requestProblem({ ...distinct, record: 'aa'.repeat(32) })).toBe('app.req.bad.record');
    // A lab form is never a distinct request (marker-claims.ts rule 4).
    expect(requestProblem({ ...distinct, schema: SIMILARITY_SCHEMA })).toBe('app.req.bad.link');
  });

  it('percentages typed and stored', () => {
    expect(storedPercent('90')).toBe('9000');
    expect(storedPercent('94.5')).toBe('9450');
    expect(storedPercent('94,37')).toBe('9437');
    expect(storedPercent('100.01')).toBeUndefined();
    expect(storedPercent('9.123')).toBeUndefined();
    expect(percentOf('9000')).toBe('90');
    expect(percentOf('9437')).toBe('94.37');
    expect(percentOf('9450')).toBe('94.5');
  });
});

describe('the request as a sealed record and a link', () => {
  it('recomputes its proof code from the link, and refuses fields or terms changed after sealing', async () => {
    const r = labRequest();
    const fields = await sealedFields(r);
    const link = requestLink(fields, ORIGIN);
    expect(link.startsWith(`${ORIGIN}/answer-request#q=`)).toBe(true);
    const read = await readRequestLink(hashOf(link));
    expect(read?.request).toEqual(r);
    expect(read?.code).toMatch(/^[0-9a-f]{64}$/);
    // The terms are the one sealed file byte for byte: a changed bound, holder or organisation is refused.
    const moved = { ...fields, notes: requestText({ ...r, bound: '9500' }) };
    expect(await readRequestFields(moved)).toBeUndefined();
    expect(await readRequestFields({ ...fields, holder: 'Someone else' })).toBeUndefined();
    expect(await readRequestFields({ ...fields, issuer: 'Another office' })).toBeUndefined();
    // Any other change to a sealed field reads, but recomputes to another proof code, with no date of its own.
    const other = await readRequestFields({ ...fields, loggedAt: fields.loggedAt + 1 });
    expect(other?.code).not.toBe(read?.code);
    expect(await readRequestLink('#q=not-base64')).toBeUndefined();
  });

  it('is kept on this device only, and says nothing more than its terms', async () => {
    const input = await requestSealInput(labRequest(), 'Proof request');
    expect(input.deviceOnly).toBe(true);
    expect(input.about).toEqual([]);
    expect(input.files).toHaveLength(1);
  });
});

describe('the holder’s side', () => {
  it('offers only a signed result for the variety and panel asked, and proves only when it meets the bound', async () => {
    const { record } = await heldResult();
    expect(signatureOk(record)).toBe(true);
    expect(labCandidates(labRequest(), [record])).toEqual([{ record, meets: true }]);
    expect(labCandidates(labRequest({ bound: '8000' }), [record])[0].meets).toBe(false);
    expect(labCandidates(labRequest({ variety: '201900124' }), [record])).toEqual([]);
    expect(labCandidates(labRequest({ panel: '2' }), [record])).toEqual([]);
    // Not on Midnight yet, or a signature that doesn't check: not offered.
    expect(labCandidates(labRequest(), [{ ...record, labOnChain: undefined }])).toEqual([]);
    const broken = { ...record, labSignature: { ...record.labSignature!, s: '1' } } as StrainRecord;
    expect(labCandidates(labRequest(), [broken])).toEqual([]);
    expect(meetsRequest(labRequest({ op: 'at-least', bound: '8725' }), '8725')).toBe(true);
    expect(meetsRequest(labRequest({ op: 'at-most', bound: '8724' }), '8725')).toBe(false);
    await expect(
      proveLabAnswer(labRequest({ bound: '8000' }), record, 4000000, () => Promise.reject(new Error('never called'))),
    ).rejects.toThrow(/doesn’t meet/);
  });

  it('reuses a claim made for this request after its date, never one made before it', () => {
    const r = labRequest();
    const steps = labSteps(r);
    const claim = (blockHeight: number): MadeClaim => ({
      kind: 'range',
      contract: CONTRACT,
      txId: tx(blockHeight % 250),
      blockHeight,
      record: 'aa'.repeat(32),
      schema: SIMILARITY_SCHEMA,
      slot: 0,
      op: 'at-most',
      bound: '9000',
    });
    const rec = { claims: [claim(3999999)], labOnChain: { contract: CONTRACT, txId: tx(1) } };
    expect(reusableFor(rec, steps, 4000000)).toEqual([undefined, undefined, undefined]);
    const after = { ...rec, claims: [claim(4000001)] };
    expect(reusableFor(after, steps, 4000000)[0]?.blockHeight).toBe(4000001);
    // The same block as the request is not after it.
    expect(reusableFor({ ...rec, claims: [claim(4000000)] }, steps, 4000000)[0]).toBeUndefined();
  });
});

describe('the binding, in the circuits', () => {
  it('the lab signature and the three claims publish one record commitment, and the values the request asks', async () => {
    const r = labRequest();
    const { record, commitment, binding } = await heldResult();
    const { answer, chain, read } = await answered(r, record);
    expect(hexOf(chain.attested.record)).toBe(commitment);
    for (const c of [chain.range, chain.variety, chain.panel]) expect(hexOf(c.record)).toBe(commitment);
    expect(chain.range).toMatchObject({ kind: 'range', slot: 0, op: 'at most', bound: 9000n });
    expect(chain.variety).toMatchObject({ kind: 'value', slot: 4 });
    expect(chain.panel).toMatchObject({ kind: 'value', slot: 5 });
    expect(matchesRequest(r, answer)).toEqual({ ok: true });
    const verdicts = await checkAll(answer, read, [binding]);
    expect(verdicts.every((v) => v.ok)).toBe(true);
    expect(verdicts[0].ok && verdicts[0].lab?.ok && verdicts[0].lab.signer?.kind).toBe('bound');
    const order = requestOrder(
      { blockHeight: 4000000 },
      verdicts.map((v) => (v.ok ? v : undefined)),
    );
    expect(order).toBe('before');
    expect(
      answerTop({
        route: 'lab',
        match: { ok: true },
        verdicts,
        requestDate: 'dated',
        order,
        labLevel: levelOf(verdicts[0]),
      }),
    ).toEqual({
      tone: 'ok',
      key: 'app.req.check.v.ok',
    });
  });

  it('the circuit refuses a bound the lab’s number doesn’t meet: the holder can’t prove past the lab', async () => {
    const r = labRequest({ bound: '8000' });
    const { record } = await heldResult();
    await expect(onChain(record, r)).rejects.toThrow();
  });

  it('round-trips through the answer link, and the link is refused when any claim is missing or added', async () => {
    const r = labRequest();
    const fields = await sealedFields(r);
    const { record } = await heldResult();
    const { answer } = await answered(r, record);
    const link = answerLink(fields, answer, ORIGIN);
    expect(link.startsWith(`${ORIGIN}/check-claim#a=`)).toBe(true);
    const back = await readAnswerLink(hashOf(link));
    expect(back?.answer).toEqual(answer);
    expect(back?.request).toEqual(r);
    const raw = JSON.parse(Buffer.from(hashOf(link).slice(3), 'base64url').toString()) as { c: unknown[] };
    const enc = (o: unknown) => `#a=${Buffer.from(JSON.stringify(o)).toString('base64url')}`;
    expect(await readAnswerLink(enc({ ...raw, c: raw.c.slice(0, 2) }))).toBeUndefined();
    expect(await readAnswerLink(enc({ ...raw, c: [...raw.c, raw.c[0]] }))).toBeUndefined();
  });
});

describe('what the page and the summary may say', () => {
  const lead = 'LEAD';
  const checks = [
    { name: 'match', state: 'fail' as const, text: 'no match' },
    { name: 'order', state: 'ok' as const, text: 'order' },
  ];

  it('green and "a lab signed" only for a key verified against a public listing; every lower level is amber', async () => {
    const r = labRequest();
    const { record, bindings } = await heldResult();
    const { answer, read } = await answered(r, record);
    const base = {
      route: 'lab' as const,
      match: { ok: true as const },
      requestDate: 'dated' as const,
      order: 'before' as const,
    };
    const EXPECT: Record<keyof typeof bindings, [AnswerTop['tone'], AnswerTop['key'], RegExp]> = {
      listing: ['ok', 'app.req.check.v.ok', /^Example Test Lab \(test data\)$/],
      website: [
        'warn',
        'app.req.check.v.labWebsite',
        /^a key calling itself “Example Test Lab \(test data\)”, listed by example-test-lab\.example$/,
      ],
      none: [
        'warn',
        'app.req.check.v.labNotVerified',
        /^a key calling itself “Example Test Lab \(test data\)” \(not verified\)$/,
      ],
      expired: ['warn', 'app.req.check.v.labNotVerified', /\(not verified\)$/],
      'listing-withdrawn': ['warn', 'app.req.check.v.labNotVerified', /\(not verified\)$/],
      'website-withdrawn': ['warn', 'app.req.check.v.labNotVerified', /\(withdrawn by example-test-lab\.example\)$/],
    };
    for (const [level, [tone, key, who]] of Object.entries(EXPECT) as [
      keyof typeof bindings,
      (typeof EXPECT)['none'],
    ][]) {
      const verdicts = await checkAll(answer, read, [bindings[level]]);
      const first = verdicts[0];
      const att =
        first.ok && first.lab?.ok && first.lab.signer?.kind === 'bound' ? first.lab.signer.attestation : undefined;
      expect(att, level).toBeDefined();
      const id = labIdentity(att as ResolvedAttestation);
      expect(id.level, level).toBe(level);
      const top = answerTop({ ...base, verdicts, labLevel: id.level });
      expect(top, level).toEqual({ tone, key });
      expect(answerState(top), level).toBe(level === 'listing' ? 'proved' : 'key-only');
      // The lead says "a lab signed" at listing only; below it, the key in the doc's own words.
      const lead = leadKey(r, labVerified(id.level));
      expect(lead, level).toBe(
        level === 'listing' ? 'app.req.check.lead.similarity' : 'app.req.check.lead.similarityKey',
      );
      expect(signerLabel(att as ResolvedAttestation, '', Date.now(), enT).who, level).toMatch(who);
      const said = enT.t(lead, {
        record: 'r',
        op: 'at most',
        pct: '90',
        variety: '1',
        panel: 'p',
        signer: signerLabel(att as ResolvedAttestation, '', Date.now(), enT).who,
      });
      // "a lab signed" never sits beside "(not verified)".
      expect(/a lab signed/.test(said) && /not verified|calling itself/.test(said), level).toBe(false);
      expect(/a lab signed/.test(said), level).toBe(level === 'listing');
    }
    // No binding the page can find: the bare key, no lab named.
    const unnamed = await checkAll(answer, read);
    expect(unnamed[0].ok && unnamed[0].lab?.ok && unnamed[0].lab.signer?.kind).toBe('none');
    const top = answerTop({ ...base, verdicts: unnamed });
    expect(top).toEqual({ tone: 'warn', key: 'app.req.check.v.labUnnamed' });
    expect(answerState(top)).toBe('key-only');
    // A binding without a level (never green on `bound` alone), and one about another record.
    expect(answerTop({ ...base, verdicts: await checkAll(answer, read, [bindings.none]) }).tone).toBe('warn');
    const other = await heldResult(8725n, 2);
    expect(labBound((await checkAll(answer, read, [other.bindings.listing]))[0])).toBe(false);
    expect(leadKey({ ...r, schema: 'veilcore/schema/variety-identity/v1' }, false)).toBe(
      'app.req.check.lead.identityKey',
    );
    // The key-worded sentences take the signer's words and never say a lab signed, in any language.
    for (const dict of [appEn, appDe, appEs, appFr, appJa] as Record<string, string>[])
      for (const k of ['app.req.check.lead.similarityKey', 'app.req.check.lead.identityKey'])
        expect(dict[k]).toMatch(/\{signer\}/);
    expect(appEn['app.req.check.lead.similarityKey']).not.toMatch(/lab-signed|a lab signed/);
    expect(appEn['app.req.check.v.labUnnamed']).toMatch(/no lab is tied to the key/);
    // The website level never says "verified" as a level, in any language's headline.
    expect(appEn['app.req.check.v.labWebsite']).toMatch(/listed on a website, not verified against a public listing/);
  });

  it('the summary lists as proved only what was proved, and is not offered while checking', () => {
    expect(summaryLists('proved', lead, checks).proved).toEqual([lead]);
    expect(summaryLists('key-only', lead, checks).proved).toEqual([lead]);
    const failed = summaryLists('not-proved', lead, checks);
    expect(failed.proved).toEqual([]);
    expect(failed.checked).toEqual(['✗ no match', '✓ order']);
    expect(failed.offered).toBe(true);
    expect(summaryLists('checking', lead, checks).offered).toBe(false);
    for (const key of [
      'app.req.check.v.mismatch',
      'app.req.check.v.failed',
      'app.req.check.v.after',
      'app.req.check.v.lab',
    ] as const)
      expect(answerState({ tone: 'fail', key })).toBe('not-proved');
    for (const key of ['app.req.check.v.undated', 'app.req.check.v.unreadable', 'app.req.check.v.labWho'] as const)
      expect(answerState({ tone: 'warn', key })).toBe('not-proved');
    expect(answerState({ tone: 'wait', key: 'app.req.check.v.checking' })).toBe('checking');

    const summary = (proved: readonly string[]) =>
      requestSummaryHtml({
        lang: 'en',
        title: 'T',
        status: 'S',
        made: 'M',
        result: 'This doesn’t answer the request',
        provedTitle: 'What is proved',
        proved,
        notProved: 'Nothing is listed as proved here',
        practice: 'This is a test network',
        checkedTitle: 'What was checked',
        checked: failed.checked,
        notTitle: 'N',
        not: [],
        txTitle: 'X',
        txs: [],
        requestTitle: 'R',
        request: [{ label: 'Record', value: 'ab'.repeat(32), mono: true }],
        verifyTitle: 'V',
        verify: [],
        fieldsTitle: 'F',
        fields: '{"x":"<script>"}',
      });
    const html = summary([]);
    expect(html).toContain('Nothing is listed as proved here');
    expect(html).not.toContain(lead);
    expect(html).toContain('✗ no match');
    expect(html).toContain('This is a test network');
    expect(html).not.toMatch(/<script/i);
    expect(summary([lead])).toContain(`<li>${lead}</li>`);
    // Long codes wrap at a phone's width.
    expect(html).toContain('word-break:break-all');
    expect(html).toContain('@media (max-width:600px)');
  });
});

describe('the limits and the headline agree with the lab key', () => {
  it('at listing level the key line says what the listing covers; below it, the "until a list exists" line', () => {
    for (const route of ['lab', 'distinct'] as const) {
      const listing = gapKeys(route, 'listing');
      expect(listing).not.toContain('app.req.gap.labKey');
      if (route === 'lab') expect(listing).toContain('app.req.gap.labKeyListing');
    }
    for (const level of ['website', 'none', 'expired', 'listing-withdrawn', 'website-withdrawn', undefined]) {
      expect(gapKeys('lab', level)).toContain('app.req.gap.labKey');
      expect(gapKeys('lab', level)).not.toContain('app.req.gap.labKeyListing');
    }
    for (const d of [appEn, appDe, appEs, appFr, appJa] as Record<string, string>[]) {
      expect(d['app.req.gap.labKeyListing'].length).toBeGreaterThan(60);
      expect(d['app.req.gap.labKeyListing']).not.toBe(d['app.req.gap.labKey']);
    }
    expect(appEn['app.req.gap.labKeyListing']).not.toMatch(/until a published list/);
    expect(appEn['app.req.gap.labKeyListing']).toMatch(/doesn’t show which sample the lab tested/);
  });

  it('a withdrawn or contested key: the headline doesn’t say "Proved" when the summary lists nothing as proved', async () => {
    const r = labRequest();
    const { record } = await heldResult();
    const { answer, read } = await answered(r, record);
    const verdicts = await checkAll(answer, read);
    for (const kind of ['retracted', 'conflict'] as const) {
      const first = verdicts[0];
      if (!first.ok || !first.lab?.ok) throw new Error('lab');
      const v = [{ ...first, lab: { ...first.lab, signer: { kind } } }, verdicts[1], verdicts[2]] as typeof verdicts;
      const top = answerTop({ route: 'lab', match: { ok: true }, verdicts: v, requestDate: 'dated', order: 'before' });
      expect(top, kind).toEqual({ tone: 'warn', key: 'app.req.check.v.labWho' });
      expect(answerState(top), kind).toBe('not-proved');
      expect(summaryLists(answerState(top), 'LEAD', []).proved, kind).toEqual([]);
    }
    // Every headline whose state lists nothing as proved says so in words: none opens with "Proved".
    const PROVED = { en: /^Proved/, de: /^Bewiesen/, es: /^Probado/, fr: /^Prouvé/, ja: /^証明されて(おり|います)/ };
    const dicts = { en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa } as Record<string, Record<string, string>>;
    for (const key of [
      'app.req.check.v.labWho',
      'app.req.check.v.mismatch',
      'app.req.check.v.failed',
      'app.req.check.v.after',
      'app.req.check.v.lab',
    ] as const)
      for (const [lang, re] of Object.entries(PROVED)) expect(dicts[lang][key], `${lang} ${key}`).not.toMatch(re);
  });
});

describe('the words, in all five languages', () => {
  const DICTS = { en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa } as Record<string, Record<string, string>>;
  const req = (d: Record<string, string>) => Object.entries(d).filter(([k]) => k.startsWith('app.req.'));

  it('every language has every key, with the same placeholders', () => {
    const names = (v: string) => [...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const [lang, d] of Object.entries(DICTS))
      for (const [k, v] of req(DICTS.en)) {
        expect(d[k], `${lang} ${k}`).toBeTruthy();
        expect(names(d[k]), `${lang} ${k}`).toEqual(names(v));
      }
  });

  it('the headline says what is shown, not that the proof was made for this request', () => {
    expect(DICTS.en['app.req.check.v.ok']).toBe(
      'Proved, and it matches this request’s terms. The request was dated first. Checked in your browser.',
    );
    for (const k of ['app.req.check.v.ok', 'app.req.check.title', 'app.req.sum.title'])
      expect(DICTS.en[k]).not.toMatch(/in answer to/i);
    expect(DICTS.en['app.req.check.replay']).toMatch(/any request with the same terms dated before it/);
    for (const d of Object.values(DICTS)) expect(d['app.req.check.replay'].length).toBeGreaterThan(20);
  });

  it('the requester’s name is never stated as fact', () => {
    expect(DICTS.en['app.req.check.asked']).toBe(
      'A request naming {who} was dated on {d1}. This proof was made on {d2}.',
    );
    expect(DICTS.en['app.req.check.notMine']).toMatch(/compare the proof code/);
    expect(DICTS.en['app.req.made.codeHelp']).toMatch(/Compare them/);
  });

  it('no find-and-replace damage, no "a at least", and "not yet run" says run', () => {
    for (const [lang, d] of Object.entries(DICTS))
      for (const [k, v] of [...req(d), ...Object.entries(d).filter(([key]) => key.startsWith('app.err.req.'))]) {
        expect(v, `${lang} ${k}`).not.toMatch(/Datensatzung|Prüfcodee|servidor de servidor|registros de registros/);
        expect(v, `${lang} ${k}`).not.toMatch(/\ba \{op\}|\ba at (least|most)\b/);
      }
    const filled = (k: string) => DICTS.en[k].replace('{op}', DICTS.en['app.req.op.atLeast']).replace('{pct}', '99');
    expect(filled('app.req.terms.identity')).toContain('a match of at least 99 %');
    expect(filled('app.req.check.lead.identity')).toContain('a match of at least 99 %');
    expect(DICTS.es['app.req.status.notYet']).toMatch(/aún no ejecutado/);
    expect(DICTS.fr['app.req.status.notYet']).toMatch(/pas encore exécuté/);
    expect(DICTS.de['app.req.f.variety']).toMatch(/^Eintragungs-/);
    expect(DICTS.de['app.req.sum.practice']).toMatch(/keine echten Datumsangaben/);
  });

  it('the limits name cherry-picking and silence, the public trail, and repeated requests', () => {
    for (const route of ['lab', 'distinct'] as const) expect(gapKeys(route)).toContain('app.req.gap.pick');
    expect(DICTS.en['app.req.gap.pick']).toMatch(/several results/);
    expect(DICTS.en['app.req.gap.pick']).toMatch(/failed result, a decline, or no result/);
    expect(DICTS.en['app.req.ans.publicLab']).toMatch(/public on Midnight to anyone/);
    expect(DICTS.en['app.req.ans.publicLab']).not.toMatch(/answer link/);
    expect(DICTS.en['app.req.ans.narrow']).toMatch(/one more bound on this same record/);
    // The holder is still told nothing leaves when a result doesn't meet the request.
    expect(DICTS.en['app.req.ans.notMet']).toMatch(/the requester isn’t told/);
    const doc = readFileSync(new URL('../../../docs/proof-request.md', import.meta.url), 'utf8');
    expect(doc).toMatch(/several results/);
  });

  it('the summary names the site and network it was saved from, never a fixed one', () => {
    for (const d of Object.values(DICTS)) {
      expect(d['app.req.sum.made']).toMatch(/\{site\}/);
      expect(d['app.req.sum.made']).toMatch(/\{network\}/);
      expect(d['app.req.sum.made']).not.toMatch(/veilcore\.org/);
    }
  });
});

describe('what the pages do, read from their source', () => {
  const src = (f: string) => readFileSync(new URL(`../components/${f}`, import.meta.url), 'utf8');

  it('the holder’s page never assumes the two confirmations', () => {
    const page = src('request/AnswerRequest.tsx');
    expect(page).not.toMatch(/optedIn:\s*true|confirmedExact:\s*true/);
    expect(page).toMatch(/optedIn: optIn, confirmedExact: confirmExact/);
    expect(page).toContain("t('app.claim.tie')");
    // Its own sentence about the route: the fee service and network address, and what is saved to
    // the registry afterwards. Never "Prove a fact"'s, which is false here (a lab measured these
    // numbers, and the record's locked copy is saved again).
    expect(page).toContain("t('app.req.ans.route')");
    expect(page).not.toContain('app.doc.local.prove.publish.route');
    for (const d of [appEn, appDe, appEs, appFr, appJa] as Record<string, string>[])
      expect(d['app.req.ans.route'].length).toBeGreaterThan(80);
    expect(appEn['app.req.ans.route']).toMatch(/fee service, which sees what is published, and your network address/);
    expect(appEn['app.req.ans.route']).toMatch(/saves your record to VeilCore’s registry again, locked/);
    expect(appEn['app.req.ans.route']).not.toMatch(/Nothing is sent|what you typed/);
    expect(page).toContain("t('app.req.ans.narrow')");
  });

  it('the check page lists the lead as proved only through summaryLists, and offers no summary while checking', () => {
    const page = src('request/RequestAnswerCheck.tsx');
    expect(page).toContain('proved: lists.proved');
    expect(page).toContain('{lists.offered && (');
    expect(page).toContain("t('app.req.check.replay')");
    expect(page).toContain('data-req-mine=');
  });

  it('the way in is under the lookup page’s "More ways to check", and on a lab claim’s check page', () => {
    const verify = src('site/Founders.tsx');
    const at = verify.indexOf('data-req-way-in="verify"');
    const open = verify.lastIndexOf('<details', at);
    expect(at).toBeGreaterThan(0);
    expect(open).toBeGreaterThan(0);
    expect(verify.indexOf('</details>', open)).toBeGreaterThan(at);
    expect(src('document/ClaimCheck.tsx')).toContain('data-req-way-in="claim"');
  });

  it('the sealed screen shows the date, the next step and what silence means, with one link', () => {
    const page = src('request/RequestProof.tsx');
    // What silence can mean is said once (the limit line), not twice in a row.
    expect(page.match(/app\.req\.gap\.pick/g)).toHaveLength(2);
    expect(page).not.toContain('made.silence');
    for (const k of ['app.req.made.next', 'app.req.made.codeHelp', 'app.req.gap.pick'])
      expect(page).toContain(`t('${k}')`);
    expect(page).toContain('r.recordFingerprint !== made.code');
    expect(page).toContain('<DocumentDateView proof={madeDate.proof}');
  });
});

describe('refused on the check page', () => {
  it('a proof whose values are not the request’s: another bound, variety, panel or form', async () => {
    const { record } = await heldResult();
    const { answer } = await answered(labRequest(), record);
    expect(matchesRequest(labRequest({ bound: '9500' }), answer)).toEqual({ ok: false, key: 'app.req.why.bound' });
    expect(matchesRequest(labRequest({ op: 'at-least', bound: '8000' }), answer)).toEqual({
      ok: false,
      key: 'app.req.why.bound',
    });
    expect(matchesRequest(labRequest({ variety: '201900124' }), answer)).toEqual({
      ok: false,
      key: 'app.req.why.variety',
    });
    expect(matchesRequest(labRequest({ panel: '2' }), answer)).toEqual({ ok: false, key: 'app.req.why.panel' });
    expect(matchesRequest(labRequest({ schema: 'veilcore/schema/variety-identity/v1', panel: '1' }), answer)).toEqual({
      ok: false,
      key: 'app.req.why.form',
    });
    expect(
      answerTop({
        route: 'lab',
        match: matchesRequest(labRequest({ bound: '9500' }), answer),
        verdicts: [],
        requestDate: 'dated',
        order: 'before',
      }),
    ).toEqual({
      tone: 'fail',
      key: 'app.req.check.v.mismatch',
    });
  });

  it('a link whose bound was changed: Midnight says otherwise', async () => {
    const { record } = await heldResult();
    const { answer, read } = await answered(labRequest(), record);
    if (answer.route !== 'lab') throw new Error('lab');
    const lying: Answer = {
      route: 'lab',
      claims: [{ ...answer.claims[0], bound: '9500' }, answer.claims[1], answer.claims[2]],
    };
    // It now "matches" a 95 % request, but the claim on Midnight proved 90 %.
    expect(matchesRequest(labRequest({ bound: '9500' }), lying)).toEqual({ ok: true });
    const verdicts = await checkAll(lying, read);
    expect(verdicts[0]).toMatchObject({ ok: false, reason: 'That claim proved a different bound.' });
    expect(
      answerTop({ route: 'lab', match: { ok: true }, verdicts, requestDate: 'dated', order: 'unknown' }).tone,
    ).toBe('fail');
  });

  it('claims mixed from two records, or with no lab signature', async () => {
    const a = await heldResult(8725n, 1);
    const b = await heldResult(8725n, 2);
    const x = await answered(labRequest(), a.record);
    const y = await answered(labRequest(), b.record);
    if (x.answer.route !== 'lab' || y.answer.route !== 'lab') throw new Error('lab');
    const mixed: Answer = { route: 'lab', claims: [x.answer.claims[0], y.answer.claims[1], x.answer.claims[2]] };
    expect(matchesRequest(labRequest(), mixed)).toEqual({ ok: false, key: 'app.req.why.oneRecord' });
    const { attested: _a, ...bare } = x.answer.claims[0];
    void _a;
    expect(
      matchesRequest(labRequest(), { route: 'lab', claims: [bare, x.answer.claims[1], x.answer.claims[2]] }),
    ).toEqual({ ok: false, key: 'app.req.why.noLab' });
  });

  it('a lab signature on another record', async () => {
    const a = await heldResult(8725n, 1);
    const b = await heldResult(8725n, 2);
    const x = await answered(labRequest(), a.record);
    const y = await answered(labRequest(), b.record);
    if (x.answer.route !== 'lab') throw new Error('lab');
    const read: ClaimReader = (c, id) =>
      id === a.record.labOnChain!.txId ? y.read(c, b.record.labOnChain!.txId) : x.read(c, id);
    const verdicts = await checkAll(x.answer, read);
    expect(verdicts[0].ok && verdicts[0].lab).toMatchObject({
      ok: false,
      reason: 'That laboratory signature is on a different record.',
    });
    expect(answerTop({ route: 'lab', match: { ok: true }, verdicts, requestDate: 'dated', order: 'before' })).toEqual({
      tone: 'fail',
      key: 'app.req.check.v.lab',
    });
  });

  it('a request dated after the proof, or in the same block', async () => {
    const { record } = await heldResult();
    const { answer, read } = await answered(labRequest(), record);
    const verdicts = await checkAll(answer, read);
    const at = verdicts.map((v) => (v.ok ? v : undefined));
    expect(requestOrder({ blockHeight: 4000011 }, at)).toBe('not-before');
    expect(requestOrder({ blockHeight: 4000010 }, at)).toBe('not-before');
    expect(requestOrder({ blockHeight: 4000009 }, at)).toBe('before');
    expect(requestOrder(undefined, at)).toBe('unknown');
    // By time where a block height is missing.
    expect(requestOrder({ blockTime: 10 }, [{ blockTime: 10 }])).toBe('not-before');
    expect(requestOrder({ blockTime: 9 }, [{ blockTime: 10 }])).toBe('before');
    expect(
      answerTop({ route: 'lab', match: { ok: true }, verdicts, requestDate: 'dated', order: 'not-before' }),
    ).toEqual({ tone: 'fail', key: 'app.req.check.v.after' });
    // Never green while the request's date hasn't checked, or a claim is still being read.
    expect(
      answerTop({ route: 'lab', match: { ok: true }, verdicts, requestDate: 'unconfirmed', order: 'unknown' }).tone,
    ).toBe('warn');
    expect(
      answerTop({
        route: 'lab',
        match: { ok: true },
        verdicts: [verdicts[0], undefined, verdicts[2]],
        requestDate: 'dated',
        order: 'before',
      }).tone,
    ).toBe('wait');
  });
});

describe('a distinct request', () => {
  it('matches only a claim about two records on the form asked, with the requester’s record second', () => {
    const r: ProofRequest = {
      kind: 'veilcore-proof-request',
      v: 1,
      route: 'distinct',
      schema: 'veilcore/schema/potency/v1',
      against: 'bb'.repeat(32),
      by: 'Example Buyer (test data)',
      org: '',
      nonce: 'ab'.repeat(32),
    };
    const two = {
      kind: 'distinct' as const,
      contract: CONTRACT,
      txId: tx(9),
      record: 'aa'.repeat(32),
      other: 'bb'.repeat(32),
      schema: 'veilcore/schema/potency/v1',
    };
    expect(matchesRequest(r, { route: 'distinct', two })).toEqual({ ok: true });
    expect(matchesRequest(r, { route: 'distinct', two: { ...two, record: two.other, other: two.record } })).toEqual({
      ok: false,
      key: 'app.req.why.against',
    });
    expect(matchesRequest(r, { route: 'distinct', two: { ...two, kind: 'unchanged', mayChange: [0] } })).toEqual({
      ok: false,
      key: 'app.req.why.route',
    });
    expect(matchesRequest({ ...r, record: 'cc'.repeat(32) }, { route: 'distinct', two })).toEqual({
      ok: false,
      key: 'app.req.why.record',
    });
    // Its limits say the numbers are typed and that the form, not the requester, sets k.
    expect(gapKeys('distinct')).toEqual(
      expect.arrayContaining(['app.req.gap.typed', 'app.req.gap.k', 'app.req.gap.notInProof']),
    );
    expect(gapKeys('lab')).toEqual(
      expect.arrayContaining(['app.req.gap.notInProof', 'app.req.gap.who', 'app.req.gap.public', 'app.req.gap.labKey']),
    );
  });
});

// ---- what the end-to-end test reads -----------------------------------------------------------
//
// e2e/proof-request.spec.ts can't run the lab's signing in Node, so it reads one lab result made
// here: a test lab key (made fresh, its private half never kept) signs an invented similarity
// result, 87.25 % to variety 201900123 on panel 1. It holds the holder's copy as the site keeps it,
// and what the claims contract's own circuits record for its signature and for the three claims a
// request for "at most 90 %" asks, so the check page's own comparison runs in the browser.
//
// Nothing of it is kept in the repository: a key and a field secret, even a test's, don't belong
// there. It is made and checked on every run, and written out only where VEILCORE_FIXTURE_OUT
// names a file, which the browser test does for itself before it starts.

const standIn = (c: Claim): StandInClaim => ({
  kind: c.kind,
  record: hexOf(c.record),
  schema: hexOf(c.schema),
  ...(c.attester ? { attester: { x: c.attester.x.toString(), y: c.attester.y.toString() } } : {}),
  ...(c.slot !== undefined ? { slot: c.slot } : {}),
  ...(c.value ? { value: hexOf(c.value) } : {}),
  ...(c.bound !== undefined ? { bound: c.bound.toString() } : {}),
  ...(c.op ? { op: c.op } : {}),
});

type Fixture = {
  readonly note: string;
  readonly record: Record<string, unknown>;
  /** The lab's binding of its key to this result, as the registry serves it at each identity level (public, signed). */
  readonly bindings: Record<string, unknown>;
  readonly onChain: Readonly<Record<'attested' | 'range' | 'variety' | 'panel', StandInClaim>>;
};

describe('what the end-to-end test reads', () => {
  it('is one lab-signed similarity result and the four calls a 90 % request makes on it', async () => {
    const made = await heldResult();
    const chain = await onChain(made.record, labRequest());
    const f: Fixture = {
      note: 'Test data: a test lab key and invented numbers, for e2e/proof-request.spec.ts. Not a real lab, variety or result.',
      record: made.record,
      bindings: made.bindings,
      onChain: {
        attested: standIn(chain.attested),
        range: standIn(chain.range),
        variety: standIn(chain.variety),
        panel: standIn(chain.panel),
      },
    };
    const out = process.env.VEILCORE_FIXTURE_OUT;
    if (out) writeFileSync(out, `${JSON.stringify(f)}\n`);
    const record = f.record as unknown as StrainRecord;
    const m = await claimMaterial(record as never);
    expect(signatureOk(record)).toBe(true);
    expect(record.labSignature!.record).toBe(commitmentHex(m));
    expect(record.recordFingerprint).toBe(await fingerprintRecord(record as never));
    for (const c of Object.values(f.onChain)) expect(c.record).toBe(commitmentHex(m));
    expect(f.onChain.range).toMatchObject({ kind: 'range', slot: 0, op: 'at most', bound: '9000' });
    expect(labCandidates(labRequest(), [record])).toHaveLength(1);
  });
});
