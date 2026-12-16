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

/** The anchoring job's interval in minutes, from the fee service's status, if it says. */
export const anchorCadence = (fetchFn: typeof fetch = fetch): Promise<number | undefined> =>
  (asked ??= (async () => {
    if (!SPONSOR_URL) return undefined;
    try {
      const r = await fetchFn(`${SPONSOR_URL}/sponsor/status`, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) return undefined;
      const s = (await r.json()) as { anchorer?: { enabled?: unknown; everyMinutes?: unknown } };
      const n = s.anchorer?.enabled === true ? s.anchorer.everyMinutes : undefined;
      cadence = typeof n === 'number' && Number.isInteger(n) && n > 0 && n <= 24 * 60 ? n : undefined;
      return cadence;
    } catch {
      return undefined;
    }
  })());

/** The cadence for a screen: undefined until (and unless) the fee service says. */
export const useAnchorCadence = (): number | undefined => {
  const [n, setN] = useState<number | undefined>(cadence);
  useEffect(() => {
    let live = true;
    void anchorCadence().then((v) => live && setN(v));
    return () => {
      live = false;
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
};
