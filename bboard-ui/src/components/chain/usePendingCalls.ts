// The calls from this browser that may still land (veilcore/chain/pending-calls.ts), for a screen
// that must wait for them: kept current, and watched on while the screen is open (after a reload,
// or after the call's own watch couldn't reach Midnight).
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useSyncExternalStore } from 'react';
import {
  onPendingCallsChange,
  pendingAbout,
  pendingCallsSnapshot,
  resumePendingCalls,
  type PendingCall,
} from '../../veilcore/chain/pending-calls';
import { unconfirmedTxOf } from '../../veilcore/chain/unconfirmed';

export const usePendingCalls = (): Readonly<Record<string, PendingCall>> => {
  const all = useSyncExternalStore(onPendingCallsChange, pendingCallsSnapshot, pendingCallsSnapshot);
  useEffect(() => {
    if (Object.values(all).some((p) => p.state === 'checking')) resumePendingCalls();
  }, [all]);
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
 * For a screen about these records: a call about any of them that may still land (its button
 * stays off), and one that landed after all (said once, until dismissed).
 */
export const usePendingAbout = (
  about: readonly string[],
  contract?: PendingCall['contract'],
): { held?: PendingCall; landed?: PendingCall } => {
  const all = usePendingCalls();
  return {
    held: pendingAbout(about, contract, all),
    landed: Object.values(all).find(
      (p) => p.state === 'landed' && (!contract || p.contract === contract) && p.about.some((id) => about.includes(id)),
    ),
  };
};
