// A record's key date stamp on a screen: started, its progress, and when it fails, tried again
// by itself a few times (veilcore/chain/key-stamp.ts) with a countdown, the reason under
// "Details", and "Try again now". While the screen is open the background leaves this record
// to it (stamp-background.ts holdStamp); once it is closed, the background takes over.
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { SponsorRefusal } from '../../veilcore/chain/sponsor-client';
import {
  noteStampFailure,
  onLeavingChange,
  onStampRetriesChange,
  PageLeavingError,
  pageLeaving,
  retryStampNow,
  stampErrorText,
  stampKey,
  stampRetriesSnapshot,
  QUICK_RETRY_MS,
  type StampRetryEntry,
} from '../../veilcore/chain/key-stamp';
import { holdStamp } from '../../veilcore/chain/stamp-background';
import { checkMidnightReach } from '../../veilcore/chain/midnight-reach';
import { useChainPaused, useFeeServicePaused } from './useMidnightReach';
import { useOfflineState } from '../../offline/register';
import { heldBy, usePendingCalls } from './usePendingCalls';

export type KeyStampState = {
  readonly busy: boolean;
  readonly progress?: string;
  /** The last failure's words (raw: shown through stampProblem, and under Details). */
  readonly error?: string;
  /** What happens next after a failure, as remembered (tries, next try, stopped). */
  readonly entry?: StampRetryEntry;
  /** Seconds until the next automatic try on this screen, while one is coming. */
  readonly nextInSeconds?: number;
  /** How many tries this screen makes by itself in all. */
  readonly quickTries: number;
  readonly run: () => Promise<void>;
  /** No signal now: the stamp waits for it (docs/offline.md). */
  readonly offline: boolean;
  readonly tryNow: () => Promise<void>;
  /**
   * Dating on Midnight is paused, by the build (DATING_PAUSED) or now
   * (useChainPaused): nothing is tried, no try is spent; the screen says why.
   */
  readonly paused: boolean;
  /** The fee service itself says dating is paused; false while paused: the read relay alone. */
  readonly feePaused: boolean;
  /**
   * The last stamp's sending couldn't be confirmed and it may still land (pending-calls.ts):
   * nothing is tried until Midnight says it can't, or that it landed.
   */
  readonly held: boolean;
};

export const useStampRetries = (): Record<string, StampRetryEntry> =>
  useSyncExternalStore(onStampRetriesChange, stampRetriesSnapshot, stampRetriesSnapshot);

export const useKeyStamp = (recordId: string, opts: { auto: boolean }): KeyStampState => {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string>();
  const [error, setError] = useState<string>();
  const [now, setNow] = useState(() => Date.now());
  const entry = useStampRetries()[recordId];
  // Leaving for the record's page (key-stamp.ts): no try here until that is over; then a due one runs.
  const leaving = useSyncExternalStore(onLeavingChange, pageLeaving, pageLeaving);
  const alive = useRef(true);
  const running = useRef(false);
  const pending = usePendingCalls();
  const paused = useChainPaused();
  const feePaused = useFeeServicePaused();
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    alive.current = true;
    const release = holdStamp(recordId);
    return () => {
      alive.current = false;
      release();
    };
  }, [recordId]);

  const shown = error ?? (entry && !busy ? entry.lastError : undefined);
  const held = heldBy(shown, pending) !== undefined;
  const heldRef = useRef(held);
  heldRef.current = held;

  const run = useCallback(async () => {
    if (running.current || pausedRef.current) return;
    // Leaving for the record's page, which tries it with the new release's files (key-stamp.ts).
    if (pageLeaving()) return;
    // The last one may still land (pending-calls.ts): nothing is tried until Midnight answers.
    if (heldRef.current) return;
    // No signal (docs/offline.md): proving needs the network, so it waits, without spending a
    // try, and starts by itself when signal is back (below).
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    running.current = true;
    setBusy(true);
    setError(undefined);
    setProgress('Starting…');
    try {
      await stampKey(recordId, (p) => alive.current && setProgress(p));
    } catch (e) {
      // Not started because this page is being left: no failure, and nothing to show.
      if (e instanceof PageLeavingError) return;
      const text = stampErrorText(e);
      // Ask VeilCore's services again (not sooner than 15 s): if dating is paused, the screen says so.
      void checkMidnightReach({ fresh: true });
      noteStampFailure(recordId, text, {
        ...(e instanceof SponsorRefusal && e.retryAfterSeconds ? { retryAfterSeconds: e.retryAfterSeconds } : {}),
      });
      if (alive.current) setError(text);
    } finally {
      running.current = false;
      if (alive.current) {
        setBusy(false);
        setProgress(undefined);
        setNow(Date.now());
      }
    }
  }, [recordId]);

  const tryNow = useCallback(async () => {
    retryStampNow(recordId);
    await run();
  }, [recordId, run]);

  // A failure this screen saw (or one from an earlier visit): the countdown, then the next try
  // (soon for the first few, then on the background's longer schedule). Once the screen is
  // closed the background goes on with it.
  const quickTries = QUICK_RETRY_MS.length + 1;
  const autoNext =
    opts.auto && !paused && !busy && !leaving && entry && !entry.stopped && entry.nextAt !== undefined
      ? entry.nextAt
      : undefined;
  useEffect(() => {
    if (autoNext === undefined) return;
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    const wait = Math.max(autoNext - Date.now(), 0);
    const go = window.setTimeout(() => void run(), wait);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(go);
    };
  }, [autoNext, run]);

  // Signal back: a stamp that waited for it starts now.
  const { online } = useOfflineState();
  const wasOffline = useRef(!online);
  useEffect(() => {
    if (online && wasOffline.current && opts.auto && !entry?.stopped) void run();
    wasOffline.current = !online;
  }, [online, opts.auto, entry?.stopped, run]);

  return {
    offline: !online,
    busy,
    progress,
    error: shown,
    entry,
    nextInSeconds: autoNext !== undefined ? Math.max(Math.ceil((autoNext - now) / 1000), 0) : undefined,
    quickTries,
    run,
    tryNow,
    paused,
    feePaused,
    held,
  };
};
