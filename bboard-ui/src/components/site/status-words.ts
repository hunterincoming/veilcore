// What /status says for a reading of the fee service's public status (sponsor GET
// /sponsor/status: synced, syncStalled, and the anchoring job's last run and alert), and the
// read relay's word on Midnight (veilcore/chain/midnight-reach.ts). Pure, so the test
// covers every case without a server.
// SPDX-License-Identifier: Apache-2.0

export type StatusReading = {
  readonly synced?: unknown;
  /** True while the service has applied nothing from Midnight for 30 minutes (sponsor/src/wallet.ts). */
  readonly syncStalled?: unknown;
  readonly anchorer?: { readonly enabled?: unknown; readonly lastRunAt?: unknown; readonly alert?: unknown };
};

export type StatusLine = 'running' | 'behind' | 'failing' | 'paused';

/**
 * Paused comes first (the service says it has applied nothing from Midnight for half an hour, or
 * the relay says its upstream is down or stale: `midnightAway`): dating on Midnight is paused,
 * not failing, and nothing is lost. Then failing batches: a service in step with Midnight whose batches fail is
 * not fine.
 */
export const statusLine = (s: StatusReading, midnightAway = false): StatusLine =>
  midnightAway || s.syncStalled === true
    ? 'paused'
    : s.anchorer?.alert === true
      ? 'failing'
      : s.synced === true
        ? 'running'
        : 'behind';

/** The last run's time, if the service gave a date this browser can read. */
export const lastRun = (s: StatusReading): Date | undefined => {
  const v = s.anchorer?.lastRunAt;
  if (typeof v !== 'string') return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
};
