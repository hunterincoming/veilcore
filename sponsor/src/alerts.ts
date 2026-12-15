// What needs the operator's attention, for GET /sponsor/alerts: an outside monitor (UptimeRobot's
// free plan, checking every 5 minutes) watches that address and emails or pushes when it stops
// answering 200. On 31 Oct 2026 the stamping job failed for hours ("could not balance dust")
// and was found only because a record stayed undated: the public status said alert:true, but
// nothing watched it. This is the thing that watches.
//
// Each problem is a short code, never the job's own words, a balance or a token: the address
// is public, and the codes tell an outsider no more than the public status already does
// (accepting, synced, alert), except that fuel is low.
//
// `fuel-low`: under ALERT_DUST_LOW_DUST, or under ALERT_FUEL_RUNWAY_DAYS days left at the rate
// DUST has been falling (fuel.ts). The answer then also says `fuelRunwayDays` when it is known.
//
// `fork-mismatch`: the wallet's fork schedule, midnight-js and the contract state the indexer
// serves do not name the same side of Midnight's Ledger 9 fork (fork.ts), so fee payments
// would be built for the wrong ledger and fail. The log line "fork check" says which part.
//
// `authority-changed`: a VeilCore contract's maintenance authority counter or a verifier key
// differs from deployments/mainnet.json (authority-watch.ts): a maintenance key was used. It
// stays up, across restarts, until a build with the chain's values as its pins is deployed.
// SPDX-License-Identifier: Apache-2.0

/** The codes, in the order they're checked. */
export type AlertCode = 'authority-changed' | 'fork-mismatch' | 'anchoring-failing' | 'sync-stalled' | 'not-synced' | 'fuel-low';

export type AlertInput = {
  /** A maintenance key was used: counter or verifier key differs from the record (authority-watch.ts). */
  readonly authorityChanged?: boolean;
  /** The last fork check found the wallet, midnight-js and the chain disagreeing (fork.ts). */
  readonly forkMismatch?: boolean;
  /** The anchoring job has failed three runs in a row (anchorer.ts). Undefined: no anchoring job. */
  readonly anchoringFailing: boolean | undefined;
  /** The wallet sync has applied nothing for 30 minutes (wallet.ts checkStall). */
  readonly syncStalled: boolean;
  readonly synced: boolean;
  /** When this process started, and now (ms). A fresh wallet's first sync can take an hour. */
  readonly startedAt: number;
  readonly now: number;
  /** How long a first sync may take before it is a problem (ms). */
  readonly syncGraceMs: number;
  /** The wallet's DUST in SPECKs, once synced; undefined when it can't be read. */
  readonly dustSpecks: bigint | undefined;
  /** Below this, fuel is low (ALERT_DUST_LOW_DUST). */
  readonly dustLowSpecks: bigint;
  /** Days of DUST left at the rate it has been falling (fuel.ts); undefined when not falling or not known yet. */
  readonly fuelRunwayDays?: number;
  /** Fewer days than this is low too (ALERT_FUEL_RUNWAY_DAYS); 0 or undefined: not checked. */
  readonly fuelLowRunwayDays?: number;
};

/** What needs attention now; empty when all is well. */
export const alertsOf = (i: AlertInput): AlertCode[] => {
  const out: AlertCode[] = [];
  if (i.authorityChanged === true) out.push('authority-changed');
  if (i.forkMismatch === true) out.push('fork-mismatch');
  if (i.anchoringFailing === true) out.push('anchoring-failing');
  if (i.syncStalled) out.push('sync-stalled');
  if (!i.synced && i.now - i.startedAt > i.syncGraceMs) out.push('not-synced');
  // Only once synced: before that the balance isn't known yet, and "not-synced" covers it.
  const lowBalance = i.dustSpecks !== undefined && i.dustSpecks < i.dustLowSpecks;
  const shortRunway =
    i.fuelRunwayDays !== undefined && (i.fuelLowRunwayDays ?? 0) > 0 && i.fuelRunwayDays < (i.fuelLowRunwayDays ?? 0);
  if (i.synced && (lowBalance || shortRunway)) out.push('fuel-low');
  return out;
};

/** What GET /sponsor/alerts answers: the codes, and with fuel-low the runway in days when it is known. */
export type AlertReport = { readonly problems: readonly AlertCode[]; readonly fuelRunwayDays?: number };

/**
 * The codes, plus `fuelRunwayDays` beside fuel-low (reliability audit, 19 Nov 2026): how long
 * the operator has to top up, at the rate DUST has been falling. Only with fuel-low, and only
 * when known: when all is well the answer says no more than it did. A whole number of days,
 * rounded down, so the figure tells an outsider little about the balance itself.
 */
export const alertReport = (i: AlertInput): AlertReport => {
  const problems = alertsOf(i);
  return problems.includes('fuel-low') && i.fuelRunwayDays !== undefined
    ? { problems, fuelRunwayDays: Math.floor(i.fuelRunwayDays) }
    : { problems };
};

/** A first sync of a fresh wallet took about an hour on preprod (1 Oct 2026); three is a problem. */
export const SYNC_GRACE_MS = 3 * 60 * 60_000;
