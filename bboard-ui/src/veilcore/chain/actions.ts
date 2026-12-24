// The real calls this site makes, from this browser, paid for by the sponsor:
//   anchor          create the record's on-chain identity, commit(recordSecret), with a
//                   recovery commitment fixed now
//   proveOwnership  show, to the verifier who chose the challenge, that this browser holds
//                   the record secret of an anchored identity
//   pairDna         date a bound pairing of a DNA report against that identity (the binding
//                   from chain/pairing.ts, never the report's fingerprint)
//   issueLicense    the issuer puts a license on its record: PENDING, keyed on a commitment
//                   the licensee built from a secret only the licensee holds
//   countersignLicense  the licensee proves that secret: the license is ACTIVE
//   proveLicense    the licensee shows one verifier, who chose the challenge, that it holds a
//                   live license from that record, without saying which
//   revokeLicense   the issuer ends a license
//
// Each call: run the circuit here against the contract's current state (it refuses here,
// before anything is sent, if the contract would), prove it in the worker, seal it, hand
// it to the sponsor, then wait for the network to include it.
// SPDX-License-Identifier: Apache-2.0

import { createUnprovenCallTx, submitTxAsync } from '@midnight-ntwrk/midnight-js-contracts';
import { SucceedEntirely } from '@midnight-ntwrk/midnight-js-types';
import { CompiledVeilcore, PROVABLE_CIRCUITS } from '../../../../contract/src/veilcore';
import { createVeilcorePrivateState, withLicense, type VeilcorePrivateState } from '../../../../contract/src/witnesses';
import { ledger as readLedger, pureCircuits } from '../../../../contract/src/managed/veilcore/contract/index.js';
import { currentHead, identityOf } from '../../../../contract/src/verify';
import { fromSerialized } from '../../../../contract/src/contract-state';
import { recoveryCommitmentOf } from './identity';
import { CHAIN_CONTRACT, chainNotReady, type BrowserCircuit } from './config';
import { makeProviders, PRIVATE_STATE_ID, type Hooks } from './providers';
import { setProverProgress } from './prover';
import { browserCallDeps, type CallDeps } from './prover-choice';
import { assertNotPaused } from './paused';
import { e2eChain } from './e2e-chain';
import { landedHash } from './tx-hash';
import { clockTime, unconfirmedProgress } from './unconfirmed';
import { holdWords, pendingAbout, watchUnconfirmed, type PendingReceipt } from './pending-calls';

export type ChainReceipt = {
  readonly circuit: BrowserCircuit;
  /**
   * The transaction's HASH (64 hex): the one name to pass on, to the registry, a checker or a
   * link (tx-hash.ts). Always the same as `txHash`.
   */
  readonly txId: string;
  readonly txHash: string;
  /** What the sponsor answered when it sent it (Midnight's identifier, 66 hex): support only. */
  readonly identifier?: string;
  readonly blockHeight: number;
  /** Block time (ms), the chain's own clock. */
  readonly blockTime?: number;
};

const hexToBytes = (hex: string): Uint8Array => {
  const h = hex.toLowerCase().replace(/^0x/, '');
  if (!/^[0-9a-f]{64}$/.test(h)) throw new Error('Expected 32 bytes of hex.');
  return Uint8Array.from(h.match(/../g) ?? [], (b) => parseInt(b, 16));
};
export { identityOf, recoveryCommitmentOf, toHex } from './identity';

const sameBytes = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((x, i) => x === b[i]);

const operationName = (o: string | Uint8Array): string => (typeof o === 'string' ? o : new TextDecoder().decode(o));

const withTimeout = <T>(p: Promise<T>, ms: number, what: string): Promise<T> =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(what)), ms))]);

// The last one: the relay or a host in front of Midnight answering 5xx, as the indexer client
// words it ("Response not successful: Received status code 502"), never shown raw.
const NETWORK_TROUBLE =
  /Failed to fetch|NetworkError|Load failed|ERR_[A-Z_]+|ECONNREFUSED|ENOTFOUND|fetch failed|Received status code 5\d\d/i;

/** Say plainly whether anything was sent, whatever went wrong. */
const plainError = (e: unknown, sentAs: string | undefined): Error => {
  const msg = e instanceof Error ? e.message : String(e);
  if (sentAs !== undefined && !msg.includes(sentAs)) {
    return new Error(
      `${NETWORK_TROUBLE.test(msg) ? 'Lost contact with the network' : msg}. The transaction WAS sent (${sentAs}); ` +
        'check it on the network before trying again.',
      { cause: e },
    );
  }
  if (NETWORK_TROUBLE.test(msg)) {
    return new Error(
      'Could not reach the Midnight network or the sponsor. Nothing was sent. Try again in a few minutes.',
      {
        cause: e,
      },
    );
  }
  return e instanceof Error ? e : new Error(msg);
};

export type CallOptions = {
  readonly progress?: (msg: string) => void;
  readonly deps?: CallDeps;
  /** Tests: see the sealed bytes. */
  readonly onSealed?: (bytes: Uint8Array) => void;
  /** How long to wait for the network to include the call. */
  readonly landingTimeoutMs?: number;
  /**
   * The records this call is about (their ids). While an earlier call about any of them may still
   * land (pending-calls.ts), this one is refused before anything is proved or sent.
   */
  readonly about?: readonly string[];
  /** What to keep if it turns out to have landed after the call itself has ended (pending-calls.ts). */
  readonly receipt?: PendingReceipt;
};

/** A call's arguments, or how to make them from the contract's state just read (a free license slot). */
type Args = readonly unknown[] | ((l: ReturnType<typeof readLedger>) => readonly unknown[]);

const call = async (
  circuit: BrowserCircuit,
  args: Args,
  privateState: VeilcorePrivateState,
  opts: CallOptions,
): Promise<ChainReceipt> => {
  const why = chainNotReady();
  if (why && !opts.deps) throw new Error(why);
  if (!opts.deps) assertNotPaused();
  const contractAddress = CHAIN_CONTRACT ?? '';
  const progress = opts.progress ?? (() => undefined);
  const waiting = opts.about?.length ? pendingAbout(opts.about, 'main') : undefined;
  if (waiting) throw new Error(holdWords(waiting, clockTime(waiting.ttl)));
  let landed = false;
  let sentAs: string | undefined;
  const hooks: Hooks = { progress, onSealed: opts.onSealed, onSent: (id) => (sentAs = id) };
  const deps = opts.deps ?? browserCallDeps();
  const providers = makeProviders(`veilcore-zk-${contractAddress.slice(0, 16)}`, hooks, deps);

  const privateStates = providers.privateStateProvider.forContract(contractAddress);
  setProverProgress(progress);
  // The screen kept on from here until the proof is made and sent (wake-lock.ts).
  const awake = deps.keepAwake?.();
  try {
    // The prover first: a browser that won't run it (a policy, a blocked file) says so before
    // anything is read or sent, and it is warm by the time the transaction is ready to prove.
    if (deps.warmUp) {
      progress('Starting the prover on your device…');
      await deps.warmUp();
    }
    progress('Reading the contract from the network…');
    const read = await withTimeout(
      providers.publicDataProvider.queryContractState(contractAddress),
      45_000,
      'Could not reach the Midnight network’s indexer. Nothing was sent. Try again in a few minutes.',
    );
    if (!read) throw new Error('The demo contract was not found on the network.');
    // Ledger 8 or ledger 9 bytes (before or after the network's fork), read the one way
    // (contract-state.ts): the same operations, verifier keys and ledger data either way.
    const state = fromSerialized(read.contractState);
    // Refuse a contract carrying a circuit this build does not know (the same guard the
    // operator tool uses when joining): one added by maintenance would otherwise pass.
    const onChain = state.operations().map(operationName);
    const extra = onChain.filter((c) => !PROVABLE_CIRCUITS.includes(c));
    if (extra.length > 0 || !onChain.includes(circuit)) {
      throw new Error('The contract on the network is not the one this site was built for. Nothing was sent.');
    }

    // The proving files this site serves must be the contract's own: otherwise the proof is
    // made (a minute on a phone) and then refused. Compared before anything is proven.
    progress('Checking this site’s proving files against the contract…');
    const served = await providers.zkConfigProvider.getVerifierKey(circuit);
    const onChainKey = state.operation(circuit)?.verifierKey;
    if (!onChainKey || !sameBytes(served, onChainKey)) {
      throw new Error('This site’s proving files are not the ones the contract on the network uses. Nothing was sent.');
    }

    await privateStates.set(PRIVATE_STATE_ID, privateState);
    const callArgs = typeof args === 'function' ? args(readLedger(state.data)) : args;

    progress('Preparing the transaction on your device…');
    const unproven = await createUnprovenCallTx(
      providers as never,
      {
        compiledContract: CompiledVeilcore,
        contractAddress,
        circuitId: circuit,
        args: callArgs,
        privateStateId: PRIVATE_STATE_ID,
      } as never,
    );

    progress('Proving on your device. This can take a minute on a phone…');
    const txId = await submitTxAsync(providers as never, {
      unprovenTx: unproven.private.unprovenTx,
      circuitId: circuit,
    });
    awake?.();

    // Unconfirmed (the connection to the sponsor dropped): watched until it lands, or Midnight says
    // it can't any more (pending-calls.ts). Kept in this browser meanwhile, so a reload goes on.
    const unsure = providers.unconfirmed();
    if (unsure) {
      progress(unconfirmedProgress(unsure));
      await watchUnconfirmed(
        unsure,
        { contract: 'main', about: opts.about, address: contractAddress, receipt: opts.receipt },
        deps.landing,
        deps.landingClock,
      );
      landed = true;
    } else progress('Waiting for the network to include it (usually under a minute)…');
    const fin = await withTimeout(
      providers.publicDataProvider.watchForTxData(txId),
      opts.landingTimeoutMs ?? 5 * 60_000,
      `Sent, but not seen on the network yet. Transaction ${txId}: check it again in a few minutes before trying again.`,
    );
    if (fin.status !== SucceedEntirely) {
      throw new Error(`The network included the call but it did not succeed (${String(fin.status)}).`);
    }
    // Passed on as the hash, never the identifier the sponsor answered with: the registry
    // takes only the hash (tx-hash.ts).
    const hash = landedHash(fin.txHash);
    return {
      circuit,
      txId: hash,
      txHash: hash,
      identifier: txId,
      blockHeight: fin.blockHeight,
      blockTime: fin.blockTimestamp,
    };
  } catch (e) {
    // Unconfirmed and not seen to land: the watch's own words (watchUnconfirmed: it can't land, or
    // Midnight couldn't be checked). Once it landed it was sent: what went wrong after is said as
    // for any sent call (included but didn't succeed, and so on).
    const unsure = providers.unconfirmed();
    if (unsure && !landed) throw e;
    throw plainError(providers.sponsorFailure() ?? e, sentAs ?? unsure?.identifier);
  } finally {
    // The secret was only ever in memory for this call; drop it.
    await providers.privateStateProvider.clearAll().catch(() => undefined);
    setProverProgress(undefined);
    awake?.();
  }
};

/** Why a date stamp can't be made from keys whose recovery secret isn't kept here. */
export const NO_RECOVERY_TO_ANCHOR =
  'This record has no recovery secret in this browser, so its key can’t be date stamped from here. Nothing was sent.';

/**
 * Anchor a record: its identity goes on chain, with the recovery commitment fixed now. Keys
 * that keep no recovery secret (record-keys.ts NO_RECOVERY_SECRET, 64 zeros) are refused here,
 * before any proof: the contract would refuse that commitment anyway (assertUsableRecovery).
 */
export const anchorOnChain = (
  recordSecret: Uint8Array,
  recoverySecret: Uint8Array,
  opts: CallOptions = {},
): Promise<ChainReceipt> => {
  if (recoverySecret.length !== 32 || recoverySecret.every((b) => b === 0))
    return Promise.reject(new Error(NO_RECOVERY_TO_ANCHOR));
  // The end-to-end build's stand-in for Midnight (e2e-chain.ts); undefined in every other build.
  const stand = e2eChain()?.stamp;
  if (stand) {
    const r = stand();
    return Promise.resolve({ circuit: 'anchor', txHash: r.txId, ...r });
  }
  return call('anchor', [recoveryCommitmentOf(recoverySecret)], createVeilcorePrivateState(recordSecret), opts);
};

/** Prove possession to a verifier, answering their challenge (64 hex characters). */
export const proveOwnershipOnChain = (recordSecret: Uint8Array, challengeHex: string, opts: CallOptions = {}) =>
  call('proveOwnership', [hexToBytes(challengeHex)], createVeilcorePrivateState(recordSecret), opts);

/**
 * Date a bound pairing (chain/pairing.ts) against the anchored record. `bindingHex` is
 * dnaPairBinding(reportSha256, identity, salt): never pass a report's own fingerprint,
 * which anyone watching could copy and pair to their own record first.
 */
export const pairDnaOnChain = (recordSecret: Uint8Array, bindingHex: string, opts: CallOptions = {}) =>
  call('pairDna', [hexToBytes(bindingHex)], createVeilcorePrivateState(recordSecret), opts);

// ───────────────────────────────────────────── licenses (two parties, two browsers)

/** A license commitment and the issuer head it names (all hex). */
export type LicenseRequest = { readonly commitment: string; readonly issuerRecord: string };

/**
 * The licensee's side, before anything is sent: from a secret only the licensee holds, the
 * commitment to give the issuer, built against the issuer's CURRENT head (issueLicense keys
 * the license on it; one built against an older commitment could never be countersigned).
 * `issuerIdentity` is the issuer record's on-chain identity. Reads the contract, sends nothing.
 */
export const licenseRequestFor = (
  licenseSecret: Uint8Array,
  issuerIdentity: string,
  l: ReturnType<typeof readLedger>,
): LicenseRequest => {
  const head = currentHead(l, hexToBytes(issuerIdentity));
  return { commitment: toHexLocal(pureCircuits.licenseCommit(licenseSecret, head)), issuerRecord: toHexLocal(head) };
};

/**
 * The new holder's side of a hand-on (hand-on.ts): the commitment built against the record the
 * license was ISSUED from, which keeps its key in the contract when it moves, not the issuer's
 * head now. Refuses a record that isn't one of the issuer identity's own. Reads, sends nothing.
 */
export const licenseRequestAgainst = (
  licenseSecret: Uint8Array,
  issuerIdentity: string,
  issuingRecordHex: string,
  l: ReturnType<typeof readLedger>,
): LicenseRequest => {
  const rc = hexToBytes(issuingRecordHex);
  if (toHexLocal(identityOf(l, rc)) !== issuerIdentity.toLowerCase())
    throw new Error('This link names a record that isn’t the sender’s. Nothing was sent: ask them for a new link.');
  return { commitment: toHexLocal(pureCircuits.licenseCommit(licenseSecret, rc)), issuerRecord: toHexLocal(rc) };
};

/** The key a license has in the contract's status map (all hex in, hex out). */
export const licenseKeyOf = (commitmentHex: string, issuerRecordHex: string): string =>
  toHexLocal(pureCircuits.licenseKey(hexToBytes(commitmentHex), hexToBytes(issuerRecordHex)));

const toHexLocal = (b: Uint8Array): string => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

/** The issuer issues the license the licensee's commitment names, from the issuer's own record. */
export const issueLicenseOnChain = (recordSecret: Uint8Array, commitmentHex: string, opts: CallOptions = {}) =>
  call('issueLicense', [hexToBytes(commitmentHex)], createVeilcorePrivateState(recordSecret), opts);

/** 24-bit leaf indexes: a random free one (the tree has 16,777,216). */
const freeSlot = (l: ReturnType<typeof readLedger>): bigint => {
  for (let i = 0; i < 64; i++) {
    const [a, b, c] = crypto.getRandomValues(new Uint8Array(3));
    const slot = BigInt((a << 16) | (b << 8) | c);
    if (!l.licenseAtSlot.member(slot)) return slot;
  }
  throw new Error('Could not find a free license slot. Nothing was sent.');
};

/**
 * The licensee countersigns, proving the license secret: the license becomes ACTIVE. The
 * record secret is not used (the call proves the license secret, not a record), so the
 * private state holds the license alone.
 */
export const countersignLicenseOnChain = (licenseSecret: Uint8Array, issuerRecordHex: string, opts: CallOptions = {}) =>
  call(
    'countersignLicense',
    (l) => [hexToBytes(issuerRecordHex), freeSlot(l)],
    withLicense(createVeilcorePrivateState(new Uint8Array(32)), licenseSecret, hexToBytes(issuerRecordHex)),
    opts,
  );

/** The licensee shows one verifier (who chose the 32-byte challenge) a live license from that record. */
export const proveLicenseOnChain = (
  licenseSecret: Uint8Array,
  issuerRecordHex: string,
  challengeHex: string,
  opts: CallOptions = {},
) =>
  call(
    'proveLicense',
    [],
    {
      ...withLicense(createVeilcorePrivateState(new Uint8Array(32)), licenseSecret, hexToBytes(issuerRecordHex)),
      presentationChallenge: hexToBytes(challengeHex),
    },
    opts,
  );

/** The issuer ends a license it issued from this record (`issuingRecordHex`: the head it was keyed on). */
export const revokeLicenseOnChain = (
  recordSecret: Uint8Array,
  commitmentHex: string,
  issuingRecordHex: string,
  opts: CallOptions = {},
): Promise<ChainReceipt> => {
  // The end-to-end build's stand-in for Midnight (e2e-chain.ts); undefined in every other build.
  const stand = e2eChain()?.revoke;
  if (stand) {
    const r = stand(commitmentHex, issuingRecordHex);
    return Promise.resolve({
      circuit: 'revokeLicense',
      txId: r.txId,
      txHash: r.txId,
      blockHeight: 1,
      blockTime: r.blockTime,
    });
  }
  return call(
    'revokeLicense',
    [hexToBytes(commitmentHex), hexToBytes(issuingRecordHex)],
    createVeilcorePrivateState(recordSecret),
    opts,
  );
};

/**
 * The current holder proposes handing their license on to the commitment the new holder built
 * (hand-on.ts). Proves the holder's license secret; nothing moves until the issuer approves.
 */
export const proposeTransferOnChain = (
  licenseSecret: Uint8Array,
  issuerRecordHex: string,
  newCommitmentHex: string,
  opts: CallOptions = {},
) =>
  call(
    'proposeTransfer',
    [hexToBytes(issuerRecordHex), hexToBytes(newCommitmentHex)],
    withLicense(createVeilcorePrivateState(new Uint8Array(32)), licenseSecret, hexToBytes(issuerRecordHex)),
    opts,
  );

/** The current holder takes back a proposal the issuer has not approved. */
export const withdrawTransferOnChain = (licenseSecret: Uint8Array, issuerRecordHex: string, opts: CallOptions = {}) =>
  call(
    'withdrawTransfer',
    [hexToBytes(issuerRecordHex)],
    withLicense(createVeilcorePrivateState(new Uint8Array(32)), licenseSecret, hexToBytes(issuerRecordHex)),
    opts,
  );

/**
 * The issuer approves the move, naming the new holder's commitment it checked by code: the
 * contract refuses if the proposal names any other. The license keeps its place in the tree.
 */
export const approveTransferOnChain = (
  recordSecret: Uint8Array,
  commitmentHex: string,
  issuingRecordHex: string,
  newCommitmentHex: string,
  opts: CallOptions = {},
) =>
  call(
    'approveTransfer',
    [hexToBytes(commitmentHex), hexToBytes(issuingRecordHex), hexToBytes(newCommitmentHex)],
    createVeilcorePrivateState(recordSecret),
    opts,
  );

// ───────────────────────────────────────────── descent (two holders agree)

/** The child's holder names a parent (any commitment of its identity). Nothing holds until the parent confirms. */
export const proposeParentOnChain = (childSecret: Uint8Array, parentIdentityHex: string, opts: CallOptions = {}) =>
  call('proposeParent', [hexToBytes(parentIdentityHex)], createVeilcorePrivateState(childSecret), opts);

/** The parent's holder confirms being named as a parent of this child. */
export const confirmParentOnChain = (parentSecret: Uint8Array, childIdentityHex: string, opts: CallOptions = {}) =>
  call('confirmParent', [hexToBytes(childIdentityHex)], createVeilcorePrivateState(parentSecret), opts);

/** The child's holder takes back a proposal the parent has not confirmed. */
export const withdrawParentOnChain = (childSecret: Uint8Array, opts: CallOptions = {}) =>
  call('withdrawParent', [], createVeilcorePrivateState(childSecret), opts);

// ───────────────────────────────────────────── obligations (offspring royalties)
// An obligation is a commitment (here, an agreement's fingerprint: it names nothing) that a
// record's holder accepts and only the beneficiary can release. Every confirmed descendant of
// the record shows it (verify.ts, rule 3).

/** The beneficiary proposes an obligation against another holder's record. Binds nobody until accepted. */
export const proposeObligationOnChain = (
  beneficiarySecret: Uint8Array,
  recordIdentityHex: string,
  obligationHex: string,
  opts: CallOptions = {},
) =>
  call(
    'proposeObligation',
    [hexToBytes(recordIdentityHex), hexToBytes(obligationHex)],
    createVeilcorePrivateState(beneficiarySecret),
    opts,
  );

/** The beneficiary takes back a proposal not yet accepted. */
export const withdrawObligationOnChain = (
  beneficiarySecret: Uint8Array,
  recordIdentityHex: string,
  obligationHex: string,
  opts: CallOptions = {},
) =>
  call(
    'withdrawObligation',
    [hexToBytes(recordIdentityHex), hexToBytes(obligationHex)],
    createVeilcorePrivateState(beneficiarySecret),
    opts,
  );

/** The record's holder accepts an obligation proposed by the beneficiary it names. */
export const acceptObligationOnChain = (
  recordSecret: Uint8Array,
  obligationHex: string,
  beneficiaryIdentityHex: string,
  opts: CallOptions = {},
) =>
  call(
    'acceptObligation',
    [hexToBytes(obligationHex), hexToBytes(beneficiaryIdentityHex)],
    createVeilcorePrivateState(recordSecret),
    opts,
  );

/** The record's holder declines one. */
export const rejectObligationOnChain = (
  recordSecret: Uint8Array,
  obligationHex: string,
  beneficiaryIdentityHex: string,
  opts: CallOptions = {},
) =>
  call(
    'rejectObligation',
    [hexToBytes(obligationHex), hexToBytes(beneficiaryIdentityHex)],
    createVeilcorePrivateState(recordSecret),
    opts,
  );

/** Only the beneficiary releases an obligation in force. */
export const dischargeOnChain = (
  beneficiarySecret: Uint8Array,
  recordIdentityHex: string,
  obligationHex: string,
  opts: CallOptions = {},
) =>
  call(
    'discharge',
    [hexToBytes(recordIdentityHex), hexToBytes(obligationHex)],
    createVeilcorePrivateState(beneficiarySecret),
    opts,
  );

/** The contract's key for one obligation: record, obligation and beneficiary, all identities or commitments (hex). */
export const obligationKeyOf = (
  recordIdentityHex: string,
  obligationHex: string,
  beneficiaryIdentityHex: string,
): string =>
  toHexLocal(
    pureCircuits.obligationKey(
      hexToBytes(recordIdentityHex),
      hexToBytes(obligationHex),
      hexToBytes(beneficiaryIdentityHex),
    ),
  );
