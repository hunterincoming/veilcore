// The two claims about a pair of records from the browser (claims-call.ts proveDistinctOnChain,
// proveUnchangedOnChain), end to end against stand-ins (test-chain.ts): the claims contract's real
// compiled circuits and circuit IR, the real sealing, and the REAL sponsor policy. What this pins
// down: the inputs pass the contract's own circuits, no number or salt is in what is sent, a pair
// the contract would refuse never leaves the browser, the sponsor's policy pays for both on the
// claims contract (sponsor/src/policy.ts CLAIMS_CIRCUITS) and its check before sending
// (sponsor/src/preflight.ts) passes them on everything but the fee it adds itself. The page only
// offers the button where config/copy.ts TWO_RECORD_CLAIMS_SPONSORED is on: on mainnet and preprod,
// from 30 November 2026. The last test holds that it is on for those two only, and never while the sponsor's
// list leaves either circuit out; the order (sponsor deployed first) is held by the site
// deploys, which refuse a build with it on unless the live sponsor's /sponsor/status lists both
// circuits (scripts/two-record-claims.mjs).
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { LedgerParameters, Transaction } from '@midnightntwrk/ledger-v9';
import { CLAIMS_CIRCUITS } from '../../../../sponsor/src/policy';
import { preflight } from '../../../../sponsor/src/preflight';
import { proveDistinctOnChain, proveUnchangedOnChain } from './claims-call';
import { ADDRESS, claimsContractState, standIns } from './test-chain';
import { claimMaterial } from '../claims-input';
import { POTENCY, potency, sealedNumbers } from '../two-record-test-records';

const sponsorCalls = (r: ReturnType<typeof standIns>) => r.requests.filter((q) => q.url.endsWith('/sponsor'));

/** The sponsor's check before sending, on a call as the browser sealed it (before the sponsor adds DUST). */
const checkedBeforeSending = (sealed: Uint8Array, circuit: string) => {
  const params = LedgerParameters.initialParameters();
  const now = new Date();
  // Everything but the fee: passes (signatures, limits, transcripts, network, time-to-live).
  expect(preflight(sealed, params, 'preprod', now, { enforceBalancing: false })).toMatchObject({
    ok: true,
    facts: { circuits: [circuit], dustSpends: 0 },
  });
  // With the fee: short by exactly the ledger's fee, which the sponsor adds (node error 138).
  const fee = Transaction.deserialize('signature', 'proof', 'binding', sealed).fees(params);
  const full = preflight(sealed, params, 'preprod', now);
  expect(full).toMatchObject({ ok: false, code: '138', facts: { ledgerFeeNoMargin: fee } });
};

describe('a claim about two records from the browser (stand-in network, real sponsor policy)', () => {
  it('proveDistinct: the circuit takes it, the sponsor pays, and nothing secret is sent', async () => {
    const r = standIns(await claimsContractState(), { claims: true, era: 'v9' });
    const a = await sealedNumbers(POTENCY, potency(210n, 11400n));
    const b = await sealedNumbers(POTENCY, potency(300n, 11400n));
    const [ma, mb] = await Promise.all([claimMaterial(a as never), claimMaterial(b as never)]);
    const receipt = await proveDistinctOnChain(ma, mb, { deps: r.deps, contract: ADDRESS });
    expect(receipt).toMatchObject({ circuit: 'proveDistinct', contract: ADDRESS });
    // Proved against the contract's own circuit, handed to the sponsor once, paid for and sent.
    expect(r.checkedCircuits).toEqual(['proveDistinct']);
    expect(sponsorCalls(r)).toHaveLength(1);
    expect(r.sealed).toHaveLength(1);
    const sent = sponsorCalls(r)[0].body ?? '';
    expect(sent).not.toContain(a.fieldSet!.fieldSecret);
    expect(sent).not.toContain(b.fieldSet!.fieldSecret);
    checkedBeforeSending(r.sealed[0], 'proveDistinct');
  });

  it('proveUnchanged: the same, with the list of numbers allowed to change', async () => {
    const r = standIns(await claimsContractState(), { claims: true, era: 'v9' });
    const original = await sealedNumbers(POTENCY, potency(210n, 11400n));
    const corrected = await sealedNumbers(POTENCY, potency(300n, 11400n));
    const [mo, mc] = await Promise.all([claimMaterial(original as never), claimMaterial(corrected as never)]);
    const receipt = await proveUnchangedOnChain(mo, mc, [0], { deps: r.deps, contract: ADDRESS });
    expect(receipt).toMatchObject({ circuit: 'proveUnchanged', contract: ADDRESS });
    expect(r.checkedCircuits).toEqual(['proveUnchanged']);
    expect(sponsorCalls(r)).toHaveLength(1);
    expect(r.sealed).toHaveLength(1);
    const sent = sponsorCalls(r)[0].body ?? '';
    expect(sent).not.toContain(original.fieldSet!.fieldSecret);
    expect(sent).not.toContain(corrected.fieldSet!.fieldSecret);
    checkedBeforeSending(r.sealed[0], 'proveUnchanged');
  });

  it('a pair the contract would refuse never leaves the browser', async () => {
    const r = standIns(await claimsContractState(), { claims: true });
    const a = await sealedNumbers(POTENCY, potency(210n, 11400n));
    const same = await sealedNumbers(POTENCY, potency(210n, 11400n));
    const changed = await sealedNumbers(POTENCY, potency(300n, 12000n));
    const [ma, ms, mc] = await Promise.all([a, same, changed].map((x) => claimMaterial(x as never)));
    await expect(proveDistinctOnChain(ma, ma, { deps: r.deps, contract: ADDRESS })).rejects.toThrow(/same record/);
    await expect(proveDistinctOnChain(ma, ms, { deps: r.deps, contract: ADDRESS })).rejects.toThrow(
      /don’t differ in enough/,
    );
    await expect(proveUnchangedOnChain(ma, mc, [0], { deps: r.deps, contract: ADDRESS })).rejects.toThrow(
      /isn’t in your list changed/,
    );
    expect(r.requests).toHaveLength(0);
    expect(r.checkedCircuits).toEqual([]);
  });

  it('a sponsor refusal says plainly that nothing was sent or published', async () => {
    const state = await claimsContractState();
    // The sponsor answers with a refusal, as sponsor/src/sponsor.ts words it.
    const refusing = (code: string, reason: string, status: number) => {
      const r = standIns(state, { claims: true, era: 'v9' });
      const inner = r.deps.fetch;
      const fetch = ((input: string, init?: RequestInit) =>
        String(input).endsWith('/sponsor')
          ? Promise.resolve(new Response(JSON.stringify({ ok: false, code, reason }), { status }))
          : inner(input, init)) as typeof globalThis.fetch;
      return { ...r.deps, fetch };
    };
    const a = await sealedNumbers(POTENCY, potency(210n, 11400n));
    const b = await sealedNumbers(POTENCY, potency(300n, 11400n));
    const [ma, mb] = await Promise.all([claimMaterial(a as never), claimMaterial(b as never)]);
    const over =
      'This claim costs more than VeilCore’s fee service pays for one call, so it wasn’t sent. Nothing was published, and your records are unchanged.';
    for (const [code, reason] of [
      ['fee-too-high', 'This transaction costs more than the sponsor pays for one call.'],
      ['too-large', 'The transaction is larger than 64000 bytes.'],
    ])
      await expect(
        proveDistinctOnChain(ma, mb, { deps: refusing(code, reason, 400), contract: ADDRESS }),
      ).rejects.toThrow(over);
    await expect(
      proveUnchangedOnChain(ma, mb, [0], {
        deps: refusing('budget', 'Today’s free transactions are used up. Try again tomorrow.', 503),
        contract: ADDRESS,
      }),
    ).rejects.toThrow(
      'VeilCore’s fee service didn’t send this claim: Today’s free transactions are used up. Try again tomorrow. Nothing was published, and your records are unchanged.',
    );
    // It may have gone out: never "nothing was published".
    const maybe =
      'The transaction may or may not have been sent. Check the network before trying again; sending it again is refused.';
    await expect(
      proveDistinctOnChain(ma, mb, { deps: refusing('unknown', maybe, 502), contract: ADDRESS }),
    ).rejects.toThrow(maybe);
    // Every language says it in its own words (error-words.ts).
    const { appDe } = await import('../../i18n/app/de');
    const { makeTranslator } = await import('../../i18n/translate');
    const { errorWords } = await import('../../i18n/error-words');
    expect(errorWords(new Error(over), makeTranslator('de', appDe))).toBe(appDe['app.err.chain.claimTooCostly']);
  });

  it('the sponsor pays for both; the site offers them on veilcore.org and the test site only', async () => {
    const { TWO_RECORD_CLAIMS_SPONSORED, twoRecordClaimsSponsoredFor } = await import('../../config/copy');
    const { NETWORK } = await import('../../config/network');
    const paid = (['proveDistinct', 'proveUnchanged'] as const).every((c) =>
      (CLAIMS_CIRCUITS as readonly string[]).includes(c),
    );
    expect(paid).toBe(true);
    // Switched on for veilcore.org and the test site on 30 November 2026, after the mainnet and
    // preprod sponsors with this list were deployed (each /sponsor/status listed both; every deploy
    // checks its live sponsor again, scripts/two-record-claims.mjs). Off on every other network.
    for (const n of ['mainnet', 'preprod']) expect(twoRecordClaimsSponsoredFor(n), n).toBe(true);
    for (const n of ['preview', 'undeployed']) expect(twoRecordClaimsSponsoredFor(n), n).toBe(false);
    expect(TWO_RECORD_CLAIMS_SPONSORED).toBe(twoRecordClaimsSponsoredFor(NETWORK));
    // Never on anywhere while the sponsor's list leaves either out.
    if (!paid) for (const n of ['mainnet', 'preprod']) expect(twoRecordClaimsSponsoredFor(n), n).toBe(false);
  });
});
