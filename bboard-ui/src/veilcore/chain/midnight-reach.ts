// Whether dating on Midnight is paused right now, from what VeilCore's own services say.
//
// It can pause for reasons on either side: Midnight or the provider in front of it not answering,
// that provider's quota, or the fee service's own wallet stuck. So the site never says whose it
// is: only that dating on Midnight is paused right now, that the record is saved and nothing is
// lost, and that its dates are added when dating resumes. It never says the record still gets a
// Bitcoin or timestamp date meanwhile: a batch is sealed only while the fee service is in step,
// unless the registry's own seal timer is on, and the timestamp service has a daily cap
// (docs/ops/outages.md). The record's own page shows whatever dates it actually has.
//
// Only what a browser sends to Midnight itself (a key's date stamp, proving a record, a pairing,
// claims and licences) has to wait, so the screens that send say so before anyone taps, instead
// of a minute of proving and a failure.
//
// Two public readings, each a definite answer from a VeilCore service, never a guess:
//   - the fee service's /sponsor/status: `syncStalled` (it has applied nothing from Midnight for
//     30 minutes, sponsor/src/wallet.ts), or the service's host answering 502, 503 or 504;
//   - the read relay's /alerts, when this build reads through the relay (config.ts
//     READS_THROUGH_RELAY): 503 with `upstream-unreachable` or `upstream-stale`
//     (sponsor/src/upstream-check.ts), or the host answering 502 or 504.
// A host's own 502/503/504 page usually carries no CORS header, so the browser sees no answer
// at all: that, like no signal or a blocked request, is "unknown", never "paused" (it can be this
// browser's connection, and the screens already handle that). Either reading saying "paused" is
// enough ('unreachable' below).
//
// How often: one reading is shared by every tab of this site (localStorage, with its time), and
// a new one is asked only when the shared one is a minute old; a fresh one after a failed send
// waits at least 15 seconds since the last; nothing is asked from a hidden tab.
// SPDX-License-Identifier: Apache-2.0

import { READ_INDEXERS, READS_THROUGH_RELAY, REAL_CHAIN, SPONSOR_URL } from './config';

export type MidnightReach = 'ok' | 'unreachable' | 'unknown';

/** The English words for an action that waits (app.err.chain.midnightPaused, notice.midnightPaused). */
export const MIDNIGHT_PAUSED_TEXT =
  'Dating on Midnight is paused right now, so this is paused too. Nothing was sent and nothing is lost; you can do this once dating resumes.';

/** An error's words are the paused refusal (with or without its name in front). */
export const isMidnightPaused = (error: string): boolean =>
  error.trim().replace(/^(Error|MidnightPausedError):\s*/, '') === MIDNIGHT_PAUSED_TEXT;

/** Refused before anything is built: dating on Midnight is paused. Nothing was sent. */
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

/** Either one saying it is paused ("unreachable") is enough; "ok" needs one to say so. */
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

/** How long an answer is kept, across every tab, before anyone asks again. */
export const REACH_KEEP_MS = 60_000;
/** A fresh answer after a failed send: never sooner than this after the last one. */
export const REACH_FRESH_FLOOR_MS = 15_000;

/** The last answer and when it was asked, shared by this site's tabs. */
export const REACH_SHARED_KEY = 'veilcore.midnight-reach.v1';
type Shared = { readonly reach: MidnightReach; readonly at: number };

const readShared = (): Shared | undefined => {
  try {
    const raw = globalThis.localStorage?.getItem(REACH_SHARED_KEY);
    if (!raw) return undefined;
    const v = JSON.parse(raw) as { reach?: unknown; at?: unknown };
    return (v.reach === 'ok' || v.reach === 'unreachable' || v.reach === 'unknown') &&
      typeof v.at === 'number' &&
      Number.isFinite(v.at)
      ? { reach: v.reach, at: v.at }
      : undefined;
  } catch {
    return undefined;
  }
};

const writeShared = (v: Shared): void => {
  try {
    globalThis.localStorage?.setItem(REACH_SHARED_KEY, JSON.stringify(v));
  } catch {
    /* private window, storage off: this tab keeps its own */
  }
};

let current: MidnightReach = 'unknown';
let askedAt = -Infinity;
let inFlight: Promise<MidnightReach> | undefined;
const listeners = new Set<() => void>();

const set = (r: MidnightReach) => {
  if (r === current) return;
  current = r;
  for (const l of listeners) l();
};

/** Take another tab's answer when it is newer than this tab's. */
const adoptShared = (): void => {
  const s = readShared();
  if (!s || s.at <= askedAt) return;
  askedAt = s.at;
  // As for this tab's own: an answer that got no answer at all never lifts a pause.
  if (!(s.reach === 'unknown' && current === 'unreachable')) set(s.reach);
};

// Another tab's answer, as soon as it has one.
try {
  if (typeof window !== 'undefined')
    window.addEventListener('storage', (e) => {
      if (e.key === REACH_SHARED_KEY) adoptShared();
    });
} catch {
  /* no window events: the next check reads it */
}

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
 * Ask both services, unless any tab of this site asked in the last minute (then that answer);
 * resolves with the answer. Never throws. `fresh`: after something sent to Midnight failed, ask
 * again if the last answer is at least REACH_FRESH_FLOOR_MS old. Nothing is asked with no signal
 * or from a hidden tab.
 */
export const checkMidnightReach = (opts: { fresh?: boolean; deps?: ReachDeps } = {}): Promise<MidnightReach> => {
  const deps = opts.deps ?? defaultDeps();
  const now = (deps.now ?? Date.now)();
  if (inFlight) return inFlight;
  adoptShared();
  if (now - askedAt < (opts.fresh ? REACH_FRESH_FLOOR_MS : REACH_KEEP_MS)) return Promise.resolve(current);
  if (!deps.sponsor && !deps.relayAlerts) return Promise.resolve(current);
  // No signal: this browser's connection, not Midnight. Nothing is asked.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve(current);
  // A hidden tab asks nothing; it asks again when it is shown (useMidnightReach).
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return Promise.resolve(current);
  askedAt = now;
  // Claimed for every tab before asking, so two tabs opening together ask once.
  writeShared({ reach: current, at: now });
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
    writeShared({ reach: current, at: now });
    return current;
  });
  return inFlight;
};

/** For tests: forget every answer. */
export const __resetMidnightReachForTests = (): void => {
  current = 'unknown';
  askedAt = -Infinity;
  inFlight = undefined;
  try {
    globalThis.localStorage?.removeItem(REACH_SHARED_KEY);
  } catch {
    /* none */
  }
  for (const l of listeners) l();
};
