// Running one real call from a component: busy flag, the honest progress line, the error.
// After a call whose sending couldn't be confirmed (veilcore/chain/pending-calls.ts), `busy` stays
// on (`held`) until Midnight says it can't land any more or it landed, so the screen's button
// stays off for as long as its words say not to try again.
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useState } from 'react';
import { SponsorRefusal } from '../../veilcore/chain/sponsor-client';
import { DATING_PAUSED } from '../../veilcore/chain/paused';
import { checkMidnightReach, pausedActionText } from '../../veilcore/chain/midnight-reach';
import { useChainPaused, useFeeServicePaused } from './useMidnightReach';
import { useI18n } from '../../i18n';
import { heldBy, usePendingAbout, usePendingCalls } from './usePendingCalls';

/**
 * `paused`: dating on Midnight is paused, by the build (DATING_PAUSED) or now
 * (useChainPaused); `run` then sends nothing and says why.
 * `about`: the records or licenses the screen's calls are about, passed to each call as `about`
 * too (actions.ts), so a call about them that may still land holds this screen after a reload.
 */
export const useChainCall = <T>(
  opts:
    | boolean
    | {
        readonly paused?: boolean;
        readonly about?: readonly string[];
        /**
         * false: a "couldn't confirm" error doesn't hold the whole screen, only `about` does (a
         * screen whose rows each hold by their own ids: LenderPage).
         */
        readonly holdOnError?: boolean;
      } = {},
) => {
  const chainPaused = useChainPaused();
  // Whose word paused it: the fee service (dating is paused), or the read relay alone (sending is).
  const feePaused = useFeeServicePaused();
  const paused = typeof opts === 'boolean' ? opts : (opts.paused ?? chainPaused);
  const about = typeof opts === 'boolean' ? undefined : opts.about;
  const holdOnError = typeof opts === 'boolean' || opts.holdOnError !== false;
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string>();
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<T>();
  const all = usePendingCalls();
  const pending = usePendingAbout(about, 'main');
  const held = (holdOnError && heldBy(error, all) !== undefined) || pending.held !== undefined;

  const run = useCallback(
    async (job: (progress: (m: string) => void) => Promise<T>): Promise<T | undefined> => {
      // Still waiting on Midnight for the last one: nothing is sent, and its words stay.
      if (held) return undefined;
      if (paused) {
        setError(DATING_PAUSED ? t('notice.datingPaused') : pausedActionText(feePaused));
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
        // Ask VeilCore's services again (not sooner than 15 s): if dating is paused, the screen says so.
        void checkMidnightReach({ fresh: true });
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
    [paused, t, held, feePaused],
  );

  /** `busy`: running, or held; `running`: a call is going now (its progress line shows). */
  return { busy: busy || held, running: busy, held, pending, about, progress, error, result, run, paused, feePaused };
};
