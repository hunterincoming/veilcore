// The calls from this browser that may still land (veilcore/chain/pending-calls.ts), for a screen
// that must wait for them: kept current, and watched on while the screen is open (after a reload,
// or after the call's own watch couldn't reach Midnight).
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useSyncExternalStore } from 'react';
import {
  onPendingCallsChange,
  pendingAbout,
  pendingCallsSnapshot,
  pendingGeneration,
  resumePendingCalls,
  type PendingCall,
} from '../../veilcore/chain/pending-calls';
import { unconfirmedTxOf } from '../../veilcore/chain/unconfirmed';

export const usePendingCalls = (): Readonly<Record<string, PendingCall>> => {
  const all = useSyncExternalStore(onPendingCallsChange, pendingCallsSnapshot, pendingCallsSnapshot);
  // Moves on when a watch ends without an answer, or a re-check fails: the screen looks again (its
  // words change once the time has passed) and the once-a-minute check starts for what isn't watched.
  const generation = useSyncExternalStore(onPendingCallsChange, pendingGeneration, pendingGeneration);
  useEffect(() => {
    if (Object.values(all).some((p) => p.state === 'checking')) resumePendingCalls();
  }, [all, generation]);
  return all;
};

/** The call a "couldn't confirm" error names, while it may still land. */
export const heldBy = (
  error: string | undefined,
  all: Readonly<Record<string, PendingCall>>,
): PendingCall | undefined => {
  const tx = error ? unconfirmedTxOf(error) : undefined;
  const p = tx ? all[tx] : undefined;
  return p?.state === 'checking' ? p : undefined;
};

/**
 * For a screen about these records (or licenses): a call about any of them that may still land
 * (its button stays off), and one that landed after all or couldn't be checked for a day (said
 * until the person closes it).
 */
export const usePendingAbout = (
  about: readonly string[] | undefined,
  contract?: PendingCall['contract'],
): { held?: PendingCall; landed?: PendingCall; unknown?: PendingCall } => {
  const all = usePendingCalls();
  if (!about?.length) return {};
  const mine = (p: PendingCall) => (!contract || p.contract === contract) && p.about.some((id) => about.includes(id));
  return {
    held: pendingAbout(about, contract, all),
    landed: Object.values(all).find((p) => p.state === 'landed' && mine(p)),
    unknown: Object.values(all).find((p) => p.state === 'unknown' && mine(p)),
  };
};
