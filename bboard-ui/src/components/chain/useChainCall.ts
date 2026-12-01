// Running one real call from a component: busy flag, the honest progress line, the error.
// After a call whose sending couldn't be confirmed (veilcore/chain/pending-calls.ts), `busy` stays
// on (`held`) until Midnight says it can't land any more or it landed, so the screen's button
// stays off for as long as its words say not to try again.
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useState } from 'react';
import { SponsorRefusal } from '../../veilcore/chain/sponsor-client';
import { DATING_PAUSED } from '../../veilcore/chain/paused';
import { useI18n } from '../../i18n';
import { heldBy, usePendingCalls } from './usePendingCalls';

/** `paused`: dating on Midnight is paused (DATING_PAUSED); `run` then sends nothing and says why. */
export const useChainCall = <T>(paused: boolean = DATING_PAUSED) => {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string>();
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<T>();
  const held = heldBy(error, usePendingCalls()) !== undefined;

  const run = useCallback(
    async (job: (progress: (m: string) => void) => Promise<T>): Promise<T | undefined> => {
      // Still waiting on Midnight for the last one: nothing is sent, and its words stay.
      if (held) return undefined;
      if (paused) {
        setError(t('notice.datingPaused'));
        return undefined;
      }
      setBusy(true);
      setError(undefined);
      setProgress('Starting…');
      try {
        const r = await job(setProgress);
        setResult(r);
        return r;
      } catch (e) {
        setError(
          e instanceof SponsorRefusal
            ? `${e.message}${e.retryAfterSeconds ? ` (try again in about ${Math.ceil(e.retryAfterSeconds / 60)} min)` : ''}`
            : e instanceof Error
              ? e.message
              : String(e),
        );
        return undefined;
      } finally {
        setBusy(false);
        setProgress(undefined);
      }
    },
    [paused, t, held],
  );

  /** `busy`: running, or held; `running`: a call is going now (its progress line shows). */
  return { busy: busy || held, running: busy, held, progress, error, result, run, paused };
};
