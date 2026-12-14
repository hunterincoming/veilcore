// A claim from this browser, on the claims contract (docs/claims-screen.md): one number from a
// sealed certificate is at most or at least a bound (proveRange; the number is never
// published), or is a stated value (proveValue; the value is published). Paid for by the
// sponsor, like every call this site makes (sponsor/src/policy.ts CLAIMS_CIRCUITS).
//
// Two more are about a pair of the holder's records (two-record-claims.ts): they differ in at
// least k of their form's compared numbers (proveDistinct), or a correction changed nothing
// outside a published list (proveUnchanged). Both records' numbers and salts are the private
// input. The sponsor's code pays for these two (sponsor/src/policy.ts CLAIMS_CIRCUITS); the page
// offers the button only once config/copy.ts TWO_RECORD_CLAIMS_SPONSORED says that sponsor is
// deployed.
//
// The same steps as the main contract's calls (actions.ts): run the circuit here against the
// contract's current state (a false bound is refused here, before anything is proved or sent),
// check the site's proving files are the contract's own, prove in the worker, seal, hand to the
// sponsor, wait for the network. The certificate's numbers and their salts are the claim's
// private input for this one call, in memory, and dropped when it ends.
// SPDX-License-Identifier: Apache-2.0

import { createUnprovenCallTx, submitTxAsync } from '@midnight-ntwrk/midnight-js-contracts';
import { SucceedEntirely } from '@midnight-ntwrk/midnight-js-types';
import {
  CLAIMS_PROVABLE_CIRCUITS,
  CompiledVeilcoreClaims,
  RangeOp,
  type ClaimInput,
  type ClaimsPrivateState,
} from '../../../../contract/src/claims';
import { CLAIMS_CONTRACT, claimsNotReady, type ClaimsCircuit } from './config';
import { makeProviders, PRIVATE_STATE_ID, type Hooks } from './providers';
import { setProverProgress } from './prover';
import { browserCallDeps, type CallDeps } from './prover-choice';
import { slotInput, type ClaimMaterial } from '../claims-input';
import { maskOf } from '../two-record-claims';
import { signatureParts, type LabSignature } from '../lab-attest';
import { verifyRecordSignature } from '../../../../contract/src/attest';
import { fromSerialized } from '../../../../contract/src/contract-state';
import { assertNotPaused } from './paused';
import { landedHash } from './tx-hash';
import { clockTime, unconfirmedProgress } from './unconfirmed';
import { holdWords, pendingAbout, watchUnconfirmed, type PendingReceipt } from './pending-calls';
import { SPONSOR_SENT_NOTHING, SponsorRefusal } from './sponsor-client';
import { noteProofStarted, type ProofNote } from './proof-underway';

const hexOf = (b: Uint8Array): string => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

export type ClaimReceipt = {
  readonly circuit: ClaimsCircuit;
  readonly contract: string;
  /** The transaction's hash (64 hex), the name to pass on (tx-hash.ts); the same as `txHash`. */
  readonly txId: string;
  readonly txHash: string;
  /** What the sponsor answered when it sent it (Midnight's identifier): support only. */
  readonly identifier?: string;
  readonly blockHeight: number;
  /** Block time (ms), the chain's own clock. */
  readonly blockTime?: number;
};

export type ClaimCallOptions = {
  readonly progress?: (msg: string) => void;
  readonly deps?: CallDeps;
  /** Tests: the claims contract to call when this build names none. */
  readonly contract?: string;
  readonly landingTimeoutMs?: number;
  /**
   * The records this call is about (their ids). While an earlier call about any of them may still
   * land (pending-calls.ts), this one is refused before anything is proved or sent.
   */
  readonly about?: readonly string[];
  /** What to keep if it turns out to have landed after the call itself has ended (pending-calls.ts). */
  readonly receipt?: PendingReceipt;
};

const sameBytes = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((x, i) => x === b[i]);
const operationName = (o: string | Uint8Array): string => (typeof o === 'string' ? o : new TextDecoder().decode(o));
const withTimeout = <T>(p: Promise<T>, ms: number, what: string): Promise<T> =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(what)), ms))]);
// The last one: the relay or a host in front of Midnight answering 5xx, as the indexer client
// words it ("Response not successful: Received status code 502"), never shown raw.
const NETWORK_TROUBLE =
  /Failed to fetch|NetworkError|Load failed|ERR_[A-Z_]+|ECONNREFUSED|ENOTFOUND|fetch failed|Received status code 5\d\d/i;

const OVER_SPONSOR_LIMIT = new Set(['fee-too-high', 'too-large']);

const plainError = (e: unknown, sentAs: string | undefined): Error => {
  const msg = e instanceof Error ? e.message : String(e);
  // The sponsor said it sent nothing on (sponsor-client.ts SPONSOR_SENT_NOTHING): say so, and that
  // nothing was published. An answer that doesn't say so is unconfirmed (unconfirmed.ts).
  if (sentAs === undefined && e instanceof SponsorRefusal && SPONSOR_SENT_NOTHING.has(e.code)) {
    if (OVER_SPONSOR_LIMIT.has(e.code))
      return new Error(
        'This claim costs more than VeilCore’s fee service pays for one call, so it wasn’t sent. Nothing was published, and your records are unchanged.',
        { cause: e },
      );
    const reason = /[.!?]$/.test(msg) ? msg : `${msg}.`;
    return new Error(
      `VeilCore’s fee service didn’t send this claim: ${reason} Nothing was published, and your records are unchanged.`,
      { cause: e },
    );
  }
  if (sentAs !== undefined && !msg.includes(sentAs))
    return new Error(
      `${NETWORK_TROUBLE.test(msg) ? 'Lost contact with the network' : msg}. The claim WAS sent (${sentAs}); ` +
        'check it on the network before trying again.',
      { cause: e },
    );
  if (NETWORK_TROUBLE.test(msg))
    return new Error(
      'Could not reach the Midnight network or the sponsor. Nothing was sent. Try again in a few minutes.',
      {
        cause: e,
      },
    );
  return e instanceof Error ? e : new Error(msg);
};

const claimCall = async (
  circuit: ClaimsCircuit,
  args: readonly unknown[],
  input: ClaimInput,
  opts: ClaimCallOptions,
): Promise<ClaimReceipt> => {
  const why = claimsNotReady();
  if (why && !opts.deps) throw new Error(why);
  if (!opts.deps) assertNotPaused();
  const contractAddress = opts.contract ?? CLAIMS_CONTRACT ?? '';
  const progress = opts.progress ?? (() => undefined);
  const waiting = opts.about?.length ? pendingAbout(opts.about, 'claims') : undefined;
  if (waiting) throw new Error(holdWords(waiting, clockTime(waiting.ttl)));
  let landed = false;
  let sentAs: string | undefined;
  const noted: { note?: ProofNote } = {};
  const hooks: Hooks = { progress, onSent: (id) => (sentAs = id), onSending: (u) => noted.note?.sending(u) };
  const deps = opts.deps ?? browserCallDeps();
  const providers = makeProviders<ClaimsPrivateState>(
    `veilcore-zk-claims-${contractAddress.slice(0, 16)}`,
    hooks,
    deps,
  );
  const privateStates = providers.privateStateProvider.forContract(contractAddress);
  setProverProgress(progress);
  // Noted in this browser while it runs: a page reloaded or killed while proving says so when it
  // comes back, and one that dies once sending has begun is watched for (proof-underway.ts).
  const note = noteProofStarted({
    contract: 'claims',
    circuit,
    about: opts.about,
    address: contractAddress,
    receipt: opts.receipt,
  });
  noted.note = note;
  // The screen kept on from here until the proof is made and sent (wake-lock.ts).
  const awake = deps.keepAwake?.();
  try {
    if (deps.warmUp) {
      progress('Starting the prover on your device…');
      await deps.warmUp();
    }
    progress('Reading the claims contract from the network…');
    const read = await withTimeout(
      providers.publicDataProvider.queryContractState(contractAddress),
      45_000,
      'Could not reach the Midnight network’s indexer. Nothing was sent. Try again in a few minutes.',
    );
    if (!read) throw new Error('The claims contract was not found on the network.');
    // Ledger 8 or ledger 9 bytes, read the one way (contract-state.ts).
    const state = fromSerialized(read.contractState);
    const onChain = state.operations().map(operationName);
    if (onChain.some((c) => !CLAIMS_PROVABLE_CIRCUITS.includes(c)) || !onChain.includes(circuit))
      throw new Error('The claims contract on the network is not the one this site was built for. Nothing was sent.');
    progress('Checking this site’s proving files against the contract…');
    const served = await providers.zkConfigProvider.getVerifierKey(circuit);
    const onChainKey = state.operation(circuit)?.verifierKey;
    if (!onChainKey || !sameBytes(served, onChainKey))
      throw new Error('This site’s proving files are not the ones the claims contract uses. Nothing was sent.');

    await privateStates.set(PRIVATE_STATE_ID, { input });
    progress('Preparing the claim on your device…');
    const unproven = await createUnprovenCallTx(
      providers as never,
      {
        compiledContract: CompiledVeilcoreClaims,
        contractAddress,
        circuitId: circuit,
        args,
        privateStateId: PRIVATE_STATE_ID,
      } as never,
    );
    progress('Proving on your device. A claim is heavier than other calls: this can take a few minutes…');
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
        { contract: 'claims', about: opts.about, address: contractAddress, receipt: opts.receipt },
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
    if (fin.status !== SucceedEntirely)
      throw new Error(`The network included the claim but it did not succeed (${String(fin.status)}).`);
    const hash = landedHash(fin.txHash);
    return {
      circuit,
      contract: contractAddress,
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
    // The numbers and salts were only ever in memory for this call; drop them.
    await providers.privateStateProvider.clearAll().catch(() => undefined);
    setProverProgress(undefined);
    awake?.();
    note.end();
    // A claim's prover holds 0.4 to 1.6 GB that WebAssembly never gives back: end it (prover.ts).
    deps.endProver?.();
  }
};

export type RangeDirection = 'at-most' | 'at-least';

/** The number in `slot` is at most (or at least) `bound`, both as stored (the value times the slot's scale). */
export const proveRangeOnChain = (
  m: ClaimMaterial,
  slot: number,
  direction: RangeDirection,
  bound: bigint,
  opts: ClaimCallOptions = {},
): Promise<ClaimReceipt> => {
  const { opening, number } = slotInput(m, slot);
  // Refused here, in plain words, before the circuit refuses it in its own.
  if (direction === 'at-most' ? number > bound : number < bound)
    return Promise.reject(new Error('The sealed number doesn’t meet that bound, so it can’t be proved.'));
  return claimCall(
    'proveRange',
    [m.commitment, m.schemaId, BigInt(slot), direction === 'at-most' ? RangeOp.AT_MOST : RangeOp.AT_LEAST, bound],
    { opening, number, terms: m.terms },
    opts,
  );
};

/** `slot` holds exactly its sealed value. PUBLISHES the value. */
export const proveValueOnChain = (
  m: ClaimMaterial,
  slot: number,
  opts: ClaimCallOptions = {},
): Promise<ClaimReceipt> => {
  const { opening } = slotInput(m, slot);
  return claimCall('proveValue', [m.commitment, m.schemaId, BigInt(slot), opening.value], { opening }, opts);
};

/**
 * A laboratory signed this record (lab-attest.ts): publishes the laboratory's key and that it
 * signed the record's commitment. The numbers stay private. The signature is checked here first,
 * as the contract will check it, so a bad one is refused before a minute of proving.
 */
export const proveAttestedOnChain = async (
  m: ClaimMaterial,
  sig: LabSignature,
  opts: ClaimCallOptions = {},
): Promise<ClaimReceipt> => {
  const { key, signature } = signatureParts(sig);
  if (sig.record !== hexOf(m.commitment)) throw new Error('That signature is for a different record.');
  if (!verifyRecordSignature(key, m.commitment, signature))
    throw new Error('That signature doesn’t check: it wasn’t made for this record by that key.');
  return claimCall('proveAttested', [m.commitment], { attester: key, signature }, opts);
};

const sameSchema = (a: ClaimMaterial, b: ClaimMaterial): boolean => sameBytes(a.schemaId, b.schemaId);
const zero = (v: Uint8Array): boolean => v.every((x) => x === 0);

/**
 * Records `a` and `b` differ in at least k of their form's compared numbers (k and which numbers
 * are compared are the form's). Counted here first, as the contract counts, so a pair that
 * doesn't is refused before a minute of proving. Publishes both records' commitments and the
 * form, never which numbers differ or how many.
 */
export const proveDistinctOnChain = (
  a: ClaimMaterial,
  b: ClaimMaterial,
  opts: ClaimCallOptions = {},
): Promise<ClaimReceipt> => {
  if (sameBytes(a.commitment, b.commitment))
    return Promise.reject(new Error('That is the same record. Pick a different one.'));
  if (!sameSchema(a, b))
    return Promise.reject(new Error('The two records use different forms, so their numbers can’t be compared.'));
  const differing = a.terms.comparable.filter((c, i) => {
    const x = a.fieldSet.values[i];
    const y = b.fieldSet.values[i];
    return c && !zero(x) && !zero(y) && !sameBytes(x, y);
  }).length;
  if (a.terms.k < 1n || BigInt(differing) < a.terms.k)
    return Promise.reject(
      new Error(
        'These two records don’t differ in enough of the compared numbers, so this can’t be proved. Nothing was sent.',
      ),
    );
  return claimCall(
    'proveDistinct',
    [a.commitment, b.commitment],
    { first: a.fieldSet, second: b.fieldSet, terms: a.terms },
    opts,
  );
};

/**
 * Outside the slots in `mayChange`, `corrected` holds the same numbers as `original`. Checked
 * here first, as the contract checks it, so a correction that changed a number it doesn't list
 * is refused before a minute of proving. Publishes both commitments, the form and the list.
 */
export const proveUnchangedOnChain = (
  original: ClaimMaterial,
  corrected: ClaimMaterial,
  mayChange: readonly number[],
  opts: ClaimCallOptions = {},
): Promise<ClaimReceipt> => {
  if (sameBytes(original.commitment, corrected.commitment))
    return Promise.reject(new Error('That is the same record. Pick a different one.'));
  if (!sameSchema(original, corrected))
    return Promise.reject(new Error('The two records use different forms, so their numbers can’t be compared.'));
  const mask = maskOf(mayChange);
  const kept = mask.every((free, i) => free || sameBytes(original.fieldSet.values[i], corrected.fieldSet.values[i]));
  if (!kept)
    return Promise.reject(
      new Error('A number that isn’t in your list changed, so this can’t be proved. Nothing was sent.'),
    );
  return claimCall(
    'proveUnchanged',
    [original.commitment, corrected.commitment, original.schemaId, mask],
    { first: original.fieldSet, second: corrected.fieldSet },
    opts,
  );
};
