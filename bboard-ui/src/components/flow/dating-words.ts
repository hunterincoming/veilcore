// "Record dated: in the next batch (about every 5 minutes on the test network)".
//
// Dating first (CONTRACT.md #38): a record's proof code is sent to VeilCore the moment it is
// sealed, before its locked copy (which waits for a checked backup), so it is in the next
// batch whatever else is still to do. How often a batch is dated is the anchoring job's own
// setting, read from the fee service's public status (sponsor/src/anchorer.ts publicStatus:
// `everyMinutes`). On a test build it says how often; on Midnight's main network it says how
// long a record usually waits, from the same setting ("usually within the hour" for the
// hourly job veilcore.org runs: the job seals and dates a batch at most that long after the
// last one, new-user run, 15 Dec 2026). Where that isn't known (no fee service, or its job is
// off) the line says "with the next group of records" and no time.
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useState } from 'react';
import { enT, type Translator } from '../../i18n/translate';
import { SPONSOR_URL } from '../../veilcore/chain/config';
import { isTestNetwork } from '../../config/network';

let cadence: number | undefined;
let asked: Promise<number | undefined> | undefined;

/** The job looks at its queue every 5 minutes (sponsor/src/anchorer.ts ANCHOR_TICK_MINUTES); this long with no run is a stall. */
export const JOB_STALLED_AFTER_MS = 30 * 60_000;

/**
 * The interval the fee service's status gives, or undefined when it gives none or the job isn't
 * keeping it: switched off, raising its alert, the wallet's sync stalled, or no run for half an
 * hour (`lastRunAt`). A page never says "usually within the hour" for a job that isn't running.
 * A status with no `lastRunAt` yet (a service just started) is taken at its word.
 */
export const cadenceFromStatus = (status: unknown, now = Date.now()): number | undefined => {
  const s = (status ?? {}) as {
    syncStalled?: unknown;
    anchorer?: { enabled?: unknown; everyMinutes?: unknown; lastRunAt?: unknown; alert?: unknown };
  };
  const a = s.anchorer;
  if (a?.enabled !== true || a.alert === true || s.syncStalled === true) return undefined;
  if (a.lastRunAt !== undefined) {
    const last = typeof a.lastRunAt === 'string' ? Date.parse(a.lastRunAt) : Number.NaN;
    if (Number.isNaN(last) || now - last > JOB_STALLED_AFTER_MS) return undefined;
  }
  const n = a.everyMinutes;
  return typeof n === 'number' && Number.isInteger(n) && n > 0 && n <= 24 * 60 ? n : undefined;
};

/** How long a reading of the fee service's status is used before it is read again. */
export const CADENCE_FRESH_MS = 5 * 60_000;
let askedAt = 0;

/**
 * The anchoring job's interval in minutes, from the fee service's status, if it says and the job
 * is running. Read again once a reading is CADENCE_FRESH_MS old, so a tab left open drops
 * "usually within the hour" when the job stalls (review of #407: it was read once per page load).
 * A reading that fails gives no estimate.
 */
export const anchorCadence = (
  fetchFn: typeof fetch = fetch,
  now = Date.now(),
  url: string | undefined = SPONSOR_URL,
): Promise<number | undefined> => {
  if (asked && now - askedAt < CADENCE_FRESH_MS) return asked;
  askedAt = now;
  asked = (async () => {
    if (!url) return undefined;
    try {
      const r = await fetchFn(`${url}/sponsor/status`, { signal: AbortSignal.timeout(8000) });
      cadence = r.ok ? cadenceFromStatus(await r.json(), now) : undefined;
    } catch {
      cadence = undefined;
    }
    return cadence;
  })();
  return asked;
};

/**
 * The cadence for a screen: undefined until (and unless) the fee service says. Read again every
 * CADENCE_FRESH_MS while the page is open and in view, and when it comes back into view.
 */
export const useAnchorCadence = (): number | undefined => {
  const [n, setN] = useState<number | undefined>(cadence);
  useEffect(() => {
    let live = true;
    const read = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void anchorCadence().then((v) => live && setN(v));
    };
    read();
    const every = setInterval(read, CADENCE_FRESH_MS);
    document.addEventListener('visibilitychange', read);
    return () => {
      live = false;
      clearInterval(every);
      document.removeEventListener('visibilitychange', read);
    };
  }, []);
  return n;
};

/** The record's date line while its proof code waits for the next batch. */
export const nextBatchWords = (tr: Translator = enT, minutes: number | undefined = cadence): string =>
  minutes !== undefined && isTestNetwork()
    ? tr.tp('app.log.recordDatedNext', minutes)
    : tr.t('app.log.recordDatedNextPlain');

/**
 * How long a record usually waits for its date on the main network, from the job's interval:
 * "usually within 30 minutes", "usually within the hour", "usually within 2 hours".
 */
export const usualWaitWords = (tr: Translator, minutes: number): string =>
  minutes < 60
    ? tr.tp('app.plant.nextBatchWithin', minutes)
    : minutes === 60
      ? tr.t('app.plant.nextBatchHour')
      : tr.tp('app.plant.nextBatchHours', Math.ceil(minutes / 60));

/**
 * The same, as a record page's date value and its small line: how often on a test network,
 * how long it usually takes on the main one.
 */
export const nextBatchRow = (
  tr: Translator = enT,
  minutes: number | undefined = cadence,
  test: boolean = isTestNetwork(),
): { value: string; sub?: string } =>
  minutes === undefined
    ? { value: tr.t('app.plant.nextBatch') }
    : test
      ? { value: tr.t('app.plant.nextBatch'), sub: tr.tp('app.plant.nextBatchEvery', minutes) }
      : { value: tr.t('app.plant.nextBatch'), sub: usualWaitWords(tr, minutes) };

/** For tests: forget what the fee service said. */
export const __resetCadenceForTests = (): void => {
  cadence = undefined;
  asked = undefined;
  askedAt = 0;
};
