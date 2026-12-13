// The screens' side of veilcore/chain/midnight-reach.ts: whether Midnight can be reached, asked
// when a screen that sends to Midnight opens, and whether sending waits.
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useSyncExternalStore } from 'react';
import { DATING_PAUSED } from '../../veilcore/chain/paused';
import {
  checkMidnightReach,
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
  // While it can't be reached, asked again each minute, so the screen opens up when it is back.
  useEffect(() => {
    if (r !== 'unreachable') return;
    const every = window.setInterval(() => void checkMidnightReach(), REACH_KEEP_MS);
    return () => window.clearInterval(every);
  }, [r]);
  return r;
};

/**
 * Whether sending to Midnight waits: the build's pause (DATING_PAUSED, Midnight's network
 * upgrade), or Midnight can't be reached now.
 */
export const useChainPaused = (): boolean => {
  const r = useMidnightReach();
  return DATING_PAUSED || r === 'unreachable';
};
