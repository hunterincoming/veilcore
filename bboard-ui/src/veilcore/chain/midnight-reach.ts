// Whether Midnight can be reached right now, from what VeilCore's own services say about it.
//
// When Midnight can't be reached, nothing about a record is lost: it is saved, its batch still
// gets its Bitcoin and timestamp dates from the registry, and its Midnight date is added once the
// connection is back (docs/ops/reliability.md). Only what a browser sends to Midnight itself
// (a key's date stamp, proving a record, a pairing, claims and licences) has to wait. So the
// screens that send say so before anyone taps, instead of a minute of proving and a failure.
//
// Two public readings, each a definite answer from a VeilCore service, never a guess:
//   - the fee service's /sponsor/status: `syncStalled` (it has applied nothing from Midnight for
//     30 minutes, sponsor/src/wallet.ts), or the service's host answering 502, 503 or 504;
//   - the read relay's /alerts, when this build reads through the relay (config.ts
//     READS_THROUGH_RELAY): 503 with `upstream-unreachable` or `upstream-stale`
//     (sponsor/src/upstream-check.ts), or the host answering 502 or 504.
// A request that gets no answer at all (no signal, a blocked request) is "unknown", not
// "unreachable": that is this browser's connection, and the screens already handle it.
// Either reading saying "unreachable" is enough. The answer is kept for a minute.
// SPDX-License-Identifier: Apache-2.0

import { READ_INDEXERS, READS_THROUGH_RELAY, REAL_CHAIN, SPONSOR_URL } from './config';

export type MidnightReach = 'ok' | 'unreachable' | 'unknown';

/** The English words for an action that waits (app.err.chain.midnightPaused, notice.midnightPaused). */
export const MIDNIGHT_PAUSED_TEXT =
  'Midnight can’t be reached right now, so this is paused. Nothing is lost: your records are saved, and you can do this once the connection is back.';

/** Refused before anything is built: Midnight can't be reached. Nothing was sent. */
export class MidnightPausedError extends Error {
  constructor() {
    super(MIDNIGHT_PAUSED_TEXT);
    this.name = 'MidnightPausedError';
  }
}

const HOST_DOWN = new Set([502, 503, 504]);

/** The fee service's status answer, read. */
export const reachFromSponsor = (status: number, body: unknown): MidnightReach => {
  if (HOST_DOWN.has(status)) return 'unreachable';
  if (status !== 200 || typeof body !== 'object' || body === null) return 'unknown';
  const s = body as { synced?: unknown; syncStalled?: unknown };
  if (s.syncStalled === true) return 'unreachable';
  return s.synced === true ? 'ok' : 'unknown';
};

/** The read relay's /alerts answer, read. */
export const reachFromRelay = (status: number, body: unknown): MidnightReach => {
  const problems =
    typeof body === 'object' && body !== null && Array.isArray((body as { problems?: unknown }).problems)
      ? (body as { problems: unknown[] }).problems
      : [];
  if (status === 503 && problems.some((p) => p === 'upstream-unreachable' || p === 'upstream-stale'))
    return 'unreachable';
  if (status === 502 || status === 504) return 'unreachable';
  return status === 200 && (body as { ok?: unknown } | null)?.ok === true ? 'ok' : 'unknown';
};

/** Either one saying "unreachable" is enough; "ok" needs one to say so. */
export const combineReach = (...r: readonly MidnightReach[]): MidnightReach =>
  r.includes('unreachable') ? 'unreachable' : r.includes('ok') ? 'ok' : 'unknown';

/** The relay's /alerts address, when this build reads Midnight through VeilCore's relay. */
export const relayAlertsUrl = (indexers: readonly string[], throughRelay: boolean): string | undefined => {
  if (!throughRelay || !indexers[0]) return undefined;
  try {
    return `${new URL(indexers[0]).origin}/alerts`;
  } catch {
    return undefined;
  }
};

export type ReachDeps = {
  readonly fetch?: typeof fetch;
  readonly sponsor?: string;
  readonly relayAlerts?: string;
  readonly now?: () => number;
};

const defaultDeps = (): ReachDeps => ({
  sponsor: REAL_CHAIN ? SPONSOR_URL : undefined,
  relayAlerts: REAL_CHAIN ? relayAlertsUrl(READ_INDEXERS, READS_THROUGH_RELAY) : undefined,
});

/** How long an answer is kept before the next screen asks again. */
export const REACH_KEEP_MS = 60_000;

let current: MidnightReach = 'unknown';
let askedAt = -Infinity;
let inFlight: Promise<MidnightReach> | undefined;
const listeners = new Set<() => void>();

const set = (r: MidnightReach) => {
  if (r === current) return;
  current = r;
  for (const l of listeners) l();
};

/** The last answer (unknown until one came). */
export const midnightReach = (): MidnightReach => current;

export const onMidnightReach = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const read = async (
  f: typeof fetch,
  url: string,
  from: (status: number, body: unknown) => MidnightReach,
): Promise<MidnightReach> => {
  try {
    const r = await f(url, { signal: AbortSignal.timeout(8000) });
    let body: unknown;
    try {
      body = await r.json();
    } catch {
      body = undefined;
    }
    return from(r.status, body);
  } catch {
    return 'unknown';
  }
};

/** The relay's word alone (the status page reads the fee service itself). Never throws. */
export const askRelay = (
  f: typeof fetch = (...a: Parameters<typeof fetch>) => fetch(...a),
  url: string | undefined = relayAlertsUrl(READ_INDEXERS, READS_THROUGH_RELAY),
): Promise<MidnightReach> => (url ? read(f, url, reachFromRelay) : Promise.resolve('unknown'));

/**
 * Ask both services (each at most once a minute); resolves with the answer. Never throws.
 * `fresh`: ask again now, after something sent to Midnight failed.
 */
export const checkMidnightReach = (opts: { fresh?: boolean; deps?: ReachDeps } = {}): Promise<MidnightReach> => {
  const deps = opts.deps ?? defaultDeps();
  const now = (deps.now ?? Date.now)();
  if (inFlight) return inFlight;
  if (!opts.fresh && now - askedAt < REACH_KEEP_MS) return Promise.resolve(current);
  if (!deps.sponsor && !deps.relayAlerts) return Promise.resolve(current);
  // No signal: this browser's connection, not Midnight. Nothing is asked.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve(current);
  askedAt = now;
  const f = deps.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  inFlight = Promise.all([
    deps.sponsor
      ? read(f, `${deps.sponsor}/sponsor/status`, reachFromSponsor)
      : Promise.resolve<MidnightReach>('unknown'),
    deps.relayAlerts ? read(f, deps.relayAlerts, reachFromRelay) : Promise.resolve<MidnightReach>('unknown'),
  ]).then((r) => {
    inFlight = undefined;
    const next = combineReach(...r);
    // A reading that got no answer at all keeps what was known: a blip on this side says nothing.
    set(next === 'unknown' && current === 'unreachable' ? current : next);
    return current;
  });
  return inFlight;
};

/** For tests: forget every answer. */
export const __resetMidnightReachForTests = (): void => {
  current = 'unknown';
  askedAt = -Infinity;
  inFlight = undefined;
  for (const l of listeners) l();
};
