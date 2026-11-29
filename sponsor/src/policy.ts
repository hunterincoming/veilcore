// What the sponsor agrees to pay for. A pure function: transaction bytes in, accept or
// refuse (with the reason) out. Nothing here touches a wallet or the network.
//
// Fail closed: anything this cannot read, or reads and does not recognise, is refused.
// The sponsor only ever adds its own fee payment to a transaction the visitor's browser
// has already proven and sealed (bound). It never alters the visitor's part; the most it
// can do is decline to pay for it. So the questions are only "is this one of the few
// VeilCore calls we pay for, and nothing else?" and "is it still valid?".
//
// SPDX-License-Identifier: Apache-2.0

import * as Ledger8 from '@midnightntwrk/ledger-v8';
import * as Ledger9 from '@midnightntwrk/ledger-v9';

/** The circuits a visitor may have paid for in phase 1. */
export const PHASE1_PUBLIC_CIRCUITS = ['anchor', 'proveOwnership', 'pairDna'] as const;

/**
 * The agreement calls (docs/agreements-live.md): a two-party license and its proof,
 * revocation and hand-on, parentage both holders confirm, and obligations such as an offspring royalty.
 * Each is a call a visitor's browser has proved; the sponsor pays its fee within the same
 * limits as every other call.
 */
export const AGREEMENT_CIRCUITS = [
  'issueLicense',
  'countersignLicense',
  'proveLicense',
  'revokeLicense',
  'proposeTransfer',
  'approveTransfer',
  'withdrawTransfer',
  'proposeParent',
  'confirmParent',
  'withdrawParent',
  'proposeObligation',
  'withdrawObligation',
  'acceptObligation',
  'rejectObligation',
  'discharge',
] as const;

/**
 * THE mainnet switch for agreements, on the sponsor's side: false until both founders approve
 * in writing. The website's AGREEMENTS_LIVE (bboard-ui/src/config/copy.ts) must say the same
 * (a test checks). On mainnet the list can't be changed by configuration, only by this
 * reviewed line. Test networks pay for agreement calls already, so they can be tried first.
 */
export const MAINNET_AGREEMENTS = true;

/**
 * The claims contract's calls a visitor's browser makes (docs/claims-screen.md): proving one
 * number from a sealed certificate is at most or at least a bound, or is a stated value, a
 * laboratory's signature on a record, and the two claims about a pair of records: that two
 * records are different (proveDistinct) and that a correction changed only what it says
 * (proveUnchanged). Each is paid within the same limits and checks as the others: one call on
 * VeilCore's claims contract and nothing else, its own per-browser allowance (limits.ts), and the
 * check before sending (preflight.ts). The site offers the pair only once its own
 * TWO_RECORD_CLAIMS_SPONSORED (bboard-ui/src/config/copy.ts) is turned on, after this is deployed.
 */
export const CLAIMS_CIRCUITS = [
  'proveRange',
  'proveValue',
  'proveAttested',
  'proveDistinct',
  'proveUnchanged',
] as const;

/**
 * The claims circuits this sponsor pays for, as /sponsor/status lists them (`claimsCircuits`):
 * CLAIMS_CIRCUITS when it names a claims contract, none otherwise. The site's deploys read it
 * (scripts/two-record-claims.mjs), so a site that offers the two-record claims is never put live
 * against a sponsor still running code from before they were paid for.
 */
export const claimsCircuitsPaid = (claimsAddress: string | undefined): readonly string[] =>
  claimsAddress === undefined ? [] : [...CLAIMS_CIRCUITS];

/**
 * THE mainnet switch for claims, on the sponsor's side, like MAINNET_AGREEMENTS. On since
 * 2 November 2026: a real claim was proved end to end on the test network in a laptop's browser
 * (31 October, about 80 seconds, block 3205450). Phones haven't been tried, so the site tells
 * people to use a computer (docs/claims-screen.md). Still paid only on VeilCore's own claims
 * contract (config.ts), and only once VEILCORE_CLAIMS_ADDRESS names it; test networks the same.
 */
export const MAINNET_CLAIMS = true;

/** What the public endpoint pays for, unless SPONSOR_CIRCUITS (test networks only) says otherwise. */
export const defaultCircuits = (mainnet: boolean): readonly string[] =>
  mainnet && !MAINNET_AGREEMENTS ? PHASE1_PUBLIC_CIRCUITS : [...PHASE1_PUBLIC_CIRCUITS, ...AGREEMENT_CIRCUITS];

/** Whether a sponsor with these circuits pays for every agreement call (shown on /sponsor/status). */
export const paysForAgreements = (allowed: ReadonlySet<string>): boolean =>
  AGREEMENT_CIRCUITS.every((c) => allowed.has(c));

/**
 * Circuits the public endpoint never pays for, whatever the configuration says.
 * anchorBatch and sealRevocations are run by our own background job only.
 */
export const NEVER_PUBLIC = new Set(['anchorBatch', 'sealRevocations']);

export type PolicyConfig = {
  /** The VeilCore contract address on this network, hex, no 0x. */
  readonly contractAddress: string;
  /** Circuits the public endpoint pays for. */
  readonly allowedCircuits: ReadonlySet<string>;
  /**
   * The VeilCore claims contract on this network, hex, no 0x, when the sponsor pays for claims.
   * Its calls are paid only for CLAIMS_CIRCUITS. Absent: no claim is paid for.
   */
  readonly claimsAddress?: string;
  /** Largest transaction accepted, in bytes. */
  readonly maxBytes: number;
  /** Furthest ahead a transaction's expiry may be, in ms. */
  readonly maxTtlMs: number;
};

export type Refusal = {
  readonly ok: false;
  /** Stable machine code, for counters and tests. */
  readonly code:
    | 'empty'
    | 'too-large'
    | 'unreadable'
    | 'not-standard'
    | 'shielded-offer'
    | 'intent-count'
    | 'unshielded-offer'
    | 'dust-actions'
    | 'action-count'
    | 'deploy'
    | 'maintenance'
    | 'not-a-call'
    | 'wrong-contract'
    | 'circuit-not-allowed'
    | 'expired'
    | 'ttl-too-far';
  /** Plain words, safe to show the visitor. */
  readonly reason: string;
};

export type Acceptance = {
  readonly ok: true;
  readonly circuit: string;
  /** Identifiers of the visitor's transaction; any of them can be watched for. */
  readonly identifiers: readonly string[];
  readonly ttl: Date;
  readonly bytes: number;
};

export type Verdict = Acceptance | Refusal;

/**
 * A sealed (bound), proven transaction, as the network accepts it: ledger 9's (mainnet from
 * the 6 November 2026 fork on) or ledger 8's (a test network not yet forked). The two have
 * the same structure (same parts, same fields); the checks below run the same on either,
 * each with its own ledger's classes.
 */
export type SealedTx =
  | Ledger9.Transaction<Ledger9.SignatureEnabled, Ledger9.Proof, Ledger9.Binding>
  | Ledger8.Transaction<Ledger8.SignatureEnabled, Ledger8.Proof, Ledger8.Binding>;

/** What the checks read of a contract call; the same fields in both ledgers. */
type CallLike = { readonly entryPoint: string | Uint8Array; readonly address: string };

/** The classes a check needs, from the ledger that read the transaction. */
type ActionClasses = {
  readonly ContractCall: abstract new (...a: never[]) => CallLike;
  readonly ContractDeploy: abstract new (...a: never[]) => unknown;
  readonly MaintenanceUpdate: abstract new (...a: never[]) => unknown;
};

/**
 * Read bytes only as a proven, bound transaction of ledger 9 or ledger 8. Anything else
 * throws. Each ledger refuses the other's bytes (each writes its own version tag), so a
 * transaction is read by exactly one of them.
 */
export const readSealed = (bytes: Uint8Array): SealedTx => {
  try {
    return Ledger9.Transaction.deserialize('signature', 'proof', 'binding', bytes) as SealedTx;
  } catch (v9Refused) {
    try {
      return Ledger8.Transaction.deserialize('signature', 'proof', 'binding', bytes) as SealedTx;
    } catch {
      throw v9Refused;
    }
  }
};

/** Which ledger a transaction read by readSealed belongs to: 'v9' or 'v8'. */
export const eraOf = (tx: SealedTx): 'v8' | 'v9' => (tx instanceof Ledger9.Transaction ? 'v9' : 'v8');

/** The classes of the ledger that read `tx`: an action is only ever recognised by its own ledger's. */
const classesOf = (tx: SealedTx): ActionClasses =>
  (tx instanceof Ledger9.Transaction ? Ledger9 : Ledger8) as unknown as ActionClasses;

const refuse = (code: Refusal['code'], reason: string): Refusal => ({ ok: false, code, reason });

const norm = (hex: string): string => hex.toLowerCase().replace(/^0x/, '');

const entryName = (ep: Uint8Array | string): string =>
  typeof ep === 'string' ? ep : new TextDecoder('utf-8', { fatal: false }).decode(ep);

/** True when a Zswap offer is present at all (any inputs, outputs or transients). */
const hasZswap = (o: unknown): boolean => o !== undefined && o !== null;

/**
 * Check a transaction the sponsor has been asked to pay for. Returns the parsed
 * transaction as well, so the caller pays for exactly what was checked.
 */
export const inspect = (
  bytes: Uint8Array,
  config: PolicyConfig,
  now: Date,
  read: (b: Uint8Array) => SealedTx = readSealed,
): { verdict: Verdict; tx?: SealedTx } => {
  if (bytes.length === 0) return { verdict: refuse('empty', 'No transaction was sent.') };
  if (bytes.length > config.maxBytes) {
    return { verdict: refuse('too-large', `The transaction is larger than ${config.maxBytes} bytes.`) };
  }

  let tx: SealedTx;
  try {
    tx = read(bytes);
  } catch {
    return {
      verdict: refuse('unreadable', 'That is not a proven, sealed transaction. It must be proved and bound before sending.'),
    };
  }

  try {
    const verdict = check(tx, bytes.length, config, now);
    return verdict.ok ? { verdict, tx } : { verdict };
  } catch {
    // A structure this code did not expect: refuse rather than guess.
    return { verdict: refuse('unreadable', 'The transaction could not be checked.') };
  }
};

const check = (tx: SealedTx, size: number, config: PolicyConfig, now: Date): Verdict => {
  if (tx.rewards !== undefined || tx.intents === undefined) {
    return refuse('not-standard', 'Only ordinary contract calls are paid for.');
  }
  if (hasZswap(tx.guaranteedOffer) || (tx.fallibleOffer !== undefined && tx.fallibleOffer.size > 0)) {
    return refuse('shielded-offer', 'The transaction moves shielded tokens. Only contract calls are paid for.');
  }
  if (tx.intents.size !== 1) {
    return refuse('intent-count', 'The transaction must contain exactly one part.');
  }
  // Read through one shape: both ledgers' transactions have exactly these parts.
  const [intent] = [...(tx.intents as Map<number, Ledger9.Intent<Ledger9.SignatureEnabled, Ledger9.Proof, Ledger9.Binding>>).values()];
  if (intent.guaranteedUnshieldedOffer !== undefined || intent.fallibleUnshieldedOffer !== undefined) {
    return refuse('unshielded-offer', 'The transaction moves unshielded tokens. Only contract calls are paid for.');
  }
  if (intent.dustActions !== undefined) {
    return refuse('dust-actions', 'The transaction carries its own fee actions; the sponsor adds those itself.');
  }
  if (intent.actions.length !== 1) {
    return refuse('action-count', 'The transaction must contain exactly one contract call.');
  }
  const action = intent.actions[0];
  // A transaction that is neither ledger's own object (read by something other than
  // readSealed) is recognised by neither ledger's classes, and so is refused below.
  const { ContractCall, ContractDeploy, MaintenanceUpdate } = classesOf(tx);
  if (action instanceof ContractDeploy) return refuse('deploy', 'Deploying a contract is never paid for.');
  if (action instanceof MaintenanceUpdate) return refuse('maintenance', 'Contract maintenance is never paid for.');
  if (!(action instanceof ContractCall)) return refuse('not-a-call', 'Only contract calls are paid for.');

  const circuit = entryName(action.entryPoint);
  const onClaims = config.claimsAddress !== undefined && norm(action.address) === norm(config.claimsAddress);
  if (!onClaims && norm(action.address) !== norm(config.contractAddress)) {
    return refuse('wrong-contract', 'That call is not on the VeilCore contract.');
  }
  // Each contract's own list: a circuit name allowed on one is never paid for on the other.
  const allowed = onClaims
    ? (CLAIMS_CIRCUITS as readonly string[]).includes(circuit)
    : !NEVER_PUBLIC.has(circuit) && config.allowedCircuits.has(circuit);
  if (!allowed) {
    return refuse('circuit-not-allowed', `The sponsor does not pay for "${circuit.slice(0, 40)}".`);
  }

  const ttl = intent.ttl;
  if (!(ttl instanceof Date) || Number.isNaN(ttl.getTime()) || ttl.getTime() <= now.getTime()) {
    return refuse('expired', 'The transaction has already expired. Try again.');
  }
  if (ttl.getTime() - now.getTime() > config.maxTtlMs) {
    return refuse('ttl-too-far', 'The transaction expires too far in the future.');
  }

  return { ok: true, circuit, identifiers: tx.identifiers(), ttl, bytes: size };
};

/** Validate an allow-list from configuration: never one of the job-only circuits. */
export const allowList = (names: readonly string[]): ReadonlySet<string> => {
  for (const n of names) {
    if (NEVER_PUBLIC.has(n)) throw new Error(`"${n}" is run by the anchoring job only and can never be public.`);
    if (!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(n)) throw new Error(`"${n}" is not a circuit name.`);
  }
  return new Set(names);
};
