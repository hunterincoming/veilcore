// The screens' side of veilcore/chain/midnight-reach.ts: whether dating on Midnight is paused,
// asked when a screen that sends to Midnight opens, and whether sending waits.
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useSyncExternalStore } from 'react';
import { DATING_PAUSED } from '../../veilcore/chain/paused';
import {
  checkMidnightReach,
  feeServiceReach,
  midnightReach,
  onMidnightReach,
  REACH_KEEP_MS,
  type MidnightReach,
} from '../../veilcore/chain/midnight-reach';

/** The last answer, and asked for (at most once a minute) when the screen opens. */
export const useMidnightReach = (): MidnightReach => {
  const r = useSyncExternalStore(onMidnightReach, midnightReach, midnightReach);
  useEffect(() => {
    void checkMidnightReach();
  }, []);
  // While dating is paused, asked again each minute (an answer another tab already has counts),
  // so the screen opens up when it resumes; not while the tab is hidden, and at once when shown.
  useEffect(() => {
    if (r !== 'unreachable') return;
    const every = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') void checkMidnightReach();
    }, REACH_KEEP_MS);
    const shown = () => {
      if (document.visibilityState === 'visible') void checkMidnightReach();
    };
    document.addEventListener('visibilitychange', shown);
    return () => {
      window.clearInterval(every);
      document.removeEventListener('visibilitychange', shown);
    };
  }, [r]);
  return r;
};

/**
 * Whether sending to Midnight waits: the build's pause (DATING_PAUSED, Midnight's network
 * upgrade), or VeilCore's services say dating on Midnight is paused now.
 */
export const useChainPaused = (): boolean => {
  const r = useMidnightReach();
  return DATING_PAUSED || r === 'unreachable';
};

/**
 * The fee service's own word that it is stalled, or its host down: what a record's own date waits
 * on. The record page and the sealed screen say the record's dating is paused only on this, never
 * on the relay's word alone.
 */
export const useFeeServicePaused = (): boolean => {
  useMidnightReach();
  const r = useSyncExternalStore(onMidnightReach, feeServiceReach, feeServiceReach);
  return r === 'unreachable';
};
