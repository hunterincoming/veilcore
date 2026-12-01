// What a call that couldn't be confirmed leaves once Midnight answers after the call itself has
// ended (pending-calls.ts settle). Loaded only then.
//
//   landed      the same receipt a normal success keeps: the claim (and so its link) on the
//               record, the lab signature's publication, the key's date stamp (and the stamp's
//               retry cleared), from the transaction's own hash and block as the indexer gave them;
//   otherwise   a key stamp stopped as "may have gone out" gets Midnight's answer as its words,
//               and is due again unless its result couldn't be read (key-stamp.ts releaseStamp).
// The status and contract were checked before a receipt is kept (pending-calls.ts landedAs).
// SPDX-License-Identifier: Apache-2.0

import type { Landing } from './unconfirmed';
import type { PendingCall } from './pending-calls';
import { asTxHash } from './tx-hash';
import { addClaim, addTwoClaim, setLabOnChain } from '../records';
import { setAnchor } from '../record-keys';
import { clearStampRetry, releaseStamp } from './key-stamp';
import type { MadeClaim } from '../claim-link';
import type { HeldTwoClaim } from '../two-record-claims';

/** Kept for a call that landed while it wasn't watched in the call itself. Nothing when it can't be read. */
export const keepLandedReceipt = (call: PendingCall, seen: Landing | undefined): Promise<void> => {
  const r = call.receipt;
  const hash = asTxHash(seen?.tx?.hash);
  const height = seen?.tx?.height;
  if (!r || r.kind === 'answer' || !hash || height === undefined) return Promise.resolve();
  const time = seen?.tx?.time;
  const at = { txId: hash, blockHeight: height, ...(time === undefined ? {} : { blockTime: time }) };
  const contract = call.address ?? '';
  switch (r.kind) {
    case 'claim':
      addClaim(r.recordId, { ...r.claim, contract, ...at } as MadeClaim);
      break;
    case 'two-claim':
      addTwoClaim({ ...r.claim, contract, ...at } as HeldTwoClaim);
      break;
    case 'lab-signature':
      setLabOnChain(r.recordId, { contract, ...at });
      break;
    case 'anchor':
      setAnchor(r.recordId, {
        identity: r.identity,
        network: r.network,
        contractAddress: contract,
        txId: hash,
        txHash: hash,
        blockHeight: height,
        anchoredAt: time,
      });
      clearStampRetry(r.recordId);
      break;
  }
  return Promise.resolve();
};

/**
 * No receipt (it can't land, landed but failed, couldn't be checked for a day, or its result
 * couldn't be read): a key stamp held for it gets these words. `release`: it is due again, so the
 * screen's "Try now" works (it can't land, or it failed, or a day passed); otherwise it stays held.
 */
export const afterNoReceipt = (call: PendingCall, words: string, release: boolean): Promise<void> => {
  if (call.contract === 'main') for (const id of call.about) releaseStamp(id, words, { keepStopped: !release });
  return Promise.resolve();
};
