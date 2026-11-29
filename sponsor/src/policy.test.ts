import { describe, expect, it } from 'vitest';
import {
  AGREEMENT_CIRCUITS,
  CLAIMS_CIRCUITS,
  claimsCircuitsPaid,
  MAINNET_CLAIMS,
  allowList,
  defaultCircuits,
  inspect,
  MAINNET_AGREEMENTS,
  paysForAgreements,
  PHASE1_PUBLIC_CIRCUITS,
  type PolicyConfig,
} from './policy.js';
import { hostile, OTHER, sealedCall, ttlIn, VC } from './test-tx.js';

const config: PolicyConfig = {
  contractAddress: VC,
  allowedCircuits: new Set(PHASE1_PUBLIC_CIRCUITS),
  maxBytes: 64_000,
  maxTtlMs: 30 * 60_000,
};
const now = () => new Date();
const code = (b: Uint8Array, c: PolicyConfig = config, at: Date = now()) => {
  const { verdict } = inspect(b, c, at);
  return verdict.ok ? 'ok' : verdict.code;
};

describe('sponsor policy: what is paid for', () => {
  it.each(PHASE1_PUBLIC_CIRCUITS)('accepts a sealed %s call on the VeilCore contract', async (circuit) => {
    const bytes = await sealedCall(circuit);
    const { verdict, tx } = inspect(bytes, config, now());
    expect(verdict.ok).toBe(true);
    if (!verdict.ok) return;
    expect(verdict.circuit).toBe(circuit);
    expect(verdict.identifiers.length).toBeGreaterThan(0);
    expect(tx).toBeDefined();
  });

  it('accepts the address with a 0x prefix or in capitals in the configuration', async () => {
    expect(code(await sealedCall(), { ...config, contractAddress: `0x${VC.toUpperCase()}` })).toBe('ok');
  });
});

describe('sponsor policy: hostile transactions are refused', () => {
  it('another contract', async () => expect(code(await sealedCall('anchor', ttlIn(600_000), OTHER))).toBe('wrong-contract'));
  it('a circuit not on the allow-list', async () => expect(code(await sealedCall('rotateRecordSecret'))).toBe('circuit-not-allowed'));
  it('anchorBatch, which only the job may call', async () => expect(code(await sealedCall('anchorBatch'))).toBe('circuit-not-allowed'));
  it('sealRevocations, even if configured', async () => {
    const loose = { ...config, allowedCircuits: new Set(['sealRevocations', 'anchor']) };
    expect(code(await sealedCall('sealRevocations'), loose)).toBe('circuit-not-allowed');
  });
  it('a deploy', async () => expect(code(hostile.deploy())).toBe('deploy'));
  it('a maintenance update', async () => expect(code(hostile.maintenance())).toBe('maintenance'));
  it('two calls in one intent', async () => expect(code(await hostile.twoCalls())).toBe('action-count'));
  it('two intents', async () => expect(code(await hostile.twoIntents())).toBe('intent-count'));
  it('a shielded token offer', async () => expect(code(await hostile.shieldedOffer())).toBe('shielded-offer'));
  it('an unshielded token offer', async () => expect(code(await hostile.unshieldedOffer())).toBe('unshielded-offer'));
  it('the caller’s own dust actions', async () => expect(code(await hostile.dustActions())).toBe('dust-actions'));
  it('an unproven transaction', async () => expect(code(hostile.unproven())).toBe('unreadable'));
  it('a proven but unsealed (unbound) transaction', async () => expect(code(await hostile.provenNotBound())).toBe('unreadable'));
  it('garbage bytes', async () => expect(code(new Uint8Array([1, 2, 3, 4]))).toBe('unreadable'));
  it('nothing', async () => expect(code(new Uint8Array())).toBe('empty'));
  it('oversize', async () => expect(code(await sealedCall(), { ...config, maxBytes: 100 })).toBe('too-large'));
  it('an expired transaction', async () => {
    const bytes = await sealedCall('anchor', ttlIn(60_000));
    expect(code(bytes, config, new Date(Date.now() + 120_000))).toBe('expired');
  });
  it('a transaction with midnight-js\'s own one-hour expiry passes under the default limit (12 Oct 2026)', async () => {
    const { loadConfig } = await import('./config.js');
    const limit = loadConfig({
      SPONSOR_SEED: '11'.repeat(32),
      SPONSOR_FORBIDDEN_ADDRESSES: 'mn_addr_preprod1deployer',
      VEILCORE_CONTRACT_ADDRESS: VC,
      PROOF_SERVER_URL: 'http://proof-server.railway.internal:6300',
      BLOCKFROST_PROJECT_ID: 'preprodTestProjectId123',
    }).maxTtlMs;
    expect(code(await sealedCall('anchor', ttlIn(60 * 60_000)), { ...config, maxTtlMs: limit })).toBe('ok');
  });
  it('a transaction that expires too far ahead', async () => {
    expect(code(await sealedCall('anchor', ttlIn(3 * 60 * 60_000)))).toBe('ttl-too-far');
  });
});

describe('allow-list configuration', () => {
  it('never lets the job-only circuits be public', () => {
    expect(() => allowList(['anchor', 'anchorBatch'])).toThrow(/anchoring job/);
    expect(() => allowList(['sealRevocations'])).toThrow();
  });
  it('refuses something that is not a circuit name', () => expect(() => allowList(['anchor; drop'])).toThrow());
});

describe('what the status says about agreements', () => {
  it('true only when every agreement call is paid for', () => {
    expect(paysForAgreements(new Set(defaultCircuits(false)))).toBe(true);
    expect(paysForAgreements(new Set(PHASE1_PUBLIC_CIRCUITS))).toBe(false);
    expect(paysForAgreements(new Set([...PHASE1_PUBLIC_CIRCUITS, ...AGREEMENT_CIRCUITS.slice(1)]))).toBe(false);
  });
  it('on mainnet, follows MAINNET_AGREEMENTS', () => {
    expect(paysForAgreements(new Set(defaultCircuits(true)))).toBe(MAINNET_AGREEMENTS);
  });
});

describe('sponsor policy: claims (docs/claims-screen.md)', () => {
  const withClaims: PolicyConfig = { ...config, claimsAddress: OTHER };
  it.each(CLAIMS_CIRCUITS)('pays for %s on the claims contract it was given', async (circuit) => {
    expect(code(await sealedCall(circuit, ttlIn(600_000), OTHER), withClaims)).toBe('ok');
  });
  it('pays for no claim without a claims contract', async () => {
    expect(code(await sealedCall('proveRange', ttlIn(600_000), OTHER))).toBe('wrong-contract');
  });
  it('pays for the two claims about a pair of records, as for the other claims', () => {
    expect([...CLAIMS_CIRCUITS]).toEqual(['proveRange', 'proveValue', 'proveAttested', 'proveDistinct', 'proveUnchanged']);
  });
  it('never pays for a main-contract circuit, or one the claims contract does not have, on the claims contract', async () => {
    for (const c of ['anchor', 'anchorBatch', 'proveOwnership', 'proveLicense', 'proveDistinctX'])
      expect(code(await sealedCall(c, ttlIn(600_000), OTHER), withClaims), c).toBe('circuit-not-allowed');
  });
  it('never pays for a claim circuit on the main contract, the two-record ones included', async () => {
    for (const c of CLAIMS_CIRCUITS) expect(code(await sealedCall(c), withClaims), c).toBe('circuit-not-allowed');
  });
  it('the status lists the claims circuits paid for: all five with a claims contract, none without', () => {
    expect(claimsCircuitsPaid(OTHER)).toEqual(['proveRange', 'proveValue', 'proveAttested', 'proveDistinct', 'proveUnchanged']);
    expect(claimsCircuitsPaid(undefined)).toEqual([]);
    // What the status lists is exactly what the policy pays for (inspect), circuit by circuit.
    return Promise.all(
      claimsCircuitsPaid(OTHER).map(async (c) =>
        expect(code(await sealedCall(c, ttlIn(600_000), OTHER), withClaims), c).toBe('ok'),
      ),
    );
  });
  it('pays for no two-record claim without a claims contract', async () => {
    for (const c of ['proveDistinct', 'proveUnchanged'])
      expect(code(await sealedCall(c, ttlIn(600_000), OTHER)), c).toBe('wrong-contract');
  });
  it('a two-record claim gets the same size and expiry checks as every other call', async () => {
    for (const c of ['proveDistinct', 'proveUnchanged'] as const) {
      const bytes = await sealedCall(c, ttlIn(600_000), OTHER);
      expect(code(bytes, { ...withClaims, maxBytes: 100 }), c).toBe('too-large');
      expect(code(await sealedCall(c, ttlIn(60_000), OTHER), withClaims, new Date(Date.now() + 120_000)), c).toBe('expired');
      expect(code(await sealedCall(c, ttlIn(3 * 60 * 60_000), OTHER), withClaims), c).toBe('ttl-too-far');
    }
  });
  it('is on for mainnet, and then only on VeilCore’s claims contract', async () => {
    expect(MAINNET_CLAIMS).toBe(true);
    const { loadConfig } = await import('./config.js');
    const base = {
      SPONSOR_SEED: '11'.repeat(32),
      SPONSOR_FORBIDDEN_ADDRESSES: 'mn_addr_preprod1deployer',
      VEILCORE_CONTRACT_ADDRESS: VC,
      PROOF_SERVER_URL: 'http://proof-server.railway.internal:6300',
      BLOCKFROST_PROJECT_ID: 'preprodTestProjectId123',
    };
    expect(loadConfig({ ...base, VEILCORE_CLAIMS_ADDRESS: OTHER }).claimsAddress).toBe(OTHER);
    expect(() => loadConfig({ ...base, VEILCORE_CLAIMS_ADDRESS: VC })).toThrow(/main contract/);
    expect(() => loadConfig({ ...base, VEILCORE_CLAIMS_ADDRESS: 'abc' })).toThrow(/64-character/);
  });
});
