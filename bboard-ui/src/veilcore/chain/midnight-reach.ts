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
// Each service's word is kept on its own: the relay saying its upstream is down pauses what this
// browser would send, but only the fee service's own word (it dates records) shows on the record
// page and /status (feeServiceReach).
//
// How often: one reading is shared by the site's tabs (localStorage, with its time), and a tab
// asks when the shared one is a minute old: at most about once a minute in all, though two tabs
// checking in the same instant can both ask. A fresh one after a failed send waits at least 15
// seconds since the last; nothing is asked from a hidden tab.
//
// Kept honest against clocks and old words: a saved time more than 5 seconds in the future (a
// clock that was ahead and was put right, or a bad write) is dropped and asked again at once, and
// this tab's own reading from the future is stale. A pause is kept through answers that say
// nothing for 10 minutes after the last definite word; then it is "unknown" again, so sends go
// ahead and the real service gives its own answer.
// SPDX-License-Identifier: Apache-2.0

import { READ_INDEXERS, READS_THROUGH_RELAY, REAL_CHAIN, SPONSOR_URL } from './config';

export type MidnightReach = 'ok' | 'unreachable' | 'unknown';

/** The English words for an action that waits (app.err.chain.midnightPaused, notice.midnightPaused). */
export const MIDNIGHT_PAUSED_TEXT =
  'Dating on Midnight is paused right now, so this is paused too. Nothing was sent and nothing is lost; you can do this once dating resumes.';

/**
 * The English words for an action that waits when only the read relay says its upstream is down:
 * the fee service may still be dating, so this never says dating is paused
 * (app.err.chain.relayPaused, notice.relayPaused).
 */
export const RELAY_PAUSED_TEXT =
  'Sending to Midnight from this page is paused right now. Nothing was sent and nothing is lost; you can try again shortly.';

/** Which words an action that waits uses: dating paused (the fee service's word), or only sending. */
export const pausedActionText = (feePaused: boolean): string => (feePaused ? MIDNIGHT_PAUSED_TEXT : RELAY_PAUSED_TEXT);

/** An error's words are a paused refusal, either one (with or without its name in front). */
export const isMidnightPaused = (error: string): boolean => {
  const e = error.trim().replace(/^(Error|MidnightPausedError):\s*/, '');
  return e === MIDNIGHT_PAUSED_TEXT || e === RELAY_PAUSED_TEXT;
};

/** Refused before anything is built: dating on Midnight, or sending to it, is paused. Nothing was sent. */
export class MidnightPausedError extends Error {
  constructor(feePaused = true) {
    super(pausedActionText(feePaused));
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
/** A saved time later than now by more than this is a clock that was ahead, or a bad write: ignored. */
export const REACH_CLOCK_SLACK_MS = 5_000;
/**
 * A pause is kept through answers that say nothing (no signal, a blocked request) for this long
 * after the last definite word; then it falls back to "unknown", so sends are allowed again and
 * the real service gives its own answer.
 */
export const REACH_PAUSE_HOLD_MS = 10 * 60_000;

/** The last answer and when it was asked, shared by this site's tabs. */
export const REACH_SHARED_KEY = 'veilcore.midnight-reach.v1';

/** One service's word: what it said, and when it last said something definite. */
type Part = { readonly reach: MidnightReach; readonly definiteAt: number };
type Shared = { readonly at: number; readonly sponsor: Part; readonly relay: Part };

const NONE: Part = { reach: 'unknown', definiteAt: -Infinity };
const isReach = (v: unknown): v is MidnightReach => v === 'ok' || v === 'unreachable' || v === 'unknown';
const partOf = (v: unknown): Part | undefined => {
  if (typeof v !== 'object' || v === null) return undefined;
  const o = v as { reach?: unknown; definiteAt?: unknown };
  if (!isReach(o.reach)) return undefined;
  return {
    reach: o.reach,
    definiteAt: typeof o.definiteAt === 'number' && Number.isFinite(o.definiteAt) ? o.definiteAt : -Infinity,
  };
};

const readShared = (): Shared | undefined => {
  try {
    const raw = globalThis.localStorage?.getItem(REACH_SHARED_KEY);
    if (!raw) return undefined;
    const v = JSON.parse(raw) as { at?: unknown; sponsor?: unknown; relay?: unknown };
    const sponsor = partOf(v.sponsor);
    const relay = partOf(v.relay);
    return typeof v.at === 'number' && Number.isFinite(v.at) && sponsor && relay
      ? { at: v.at, sponsor, relay }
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

const dropShared = (): void => {
  try {
    globalThis.localStorage?.removeItem(REACH_SHARED_KEY);
  } catch {
    /* none */
  }
};

let sponsorPart: Part = NONE;
let relayPart: Part = NONE;
let current: MidnightReach = 'unknown';
let askedAt = -Infinity;
let inFlight: Promise<MidnightReach> | undefined;
const listeners = new Set<() => void>();

/**
 * A service's new word, kept or not: a definite one is taken; one that says nothing keeps a pause
 * only while the last definite word is under REACH_PAUSE_HOLD_MS old (a blip on this side says
 * nothing, but a week-old pause is not still true for that).
 */
const nextPart = (was: Part, said: MidnightReach, now: number): Part =>
  said !== 'unknown'
    ? { reach: said, definiteAt: now }
    : was.reach === 'unreachable' &&
        now - was.definiteAt >= -REACH_CLOCK_SLACK_MS &&
        now - was.definiteAt < REACH_PAUSE_HOLD_MS
      ? was
      : { reach: 'unknown', definiteAt: was.definiteAt };

/** A pause past its hold, with nothing definite heard since: "unknown". */
const aged = (p: Part, now: number): Part =>
  p.reach === 'unreachable' &&
  !(now - p.definiteAt >= -REACH_CLOCK_SLACK_MS && now - p.definiteAt < REACH_PAUSE_HOLD_MS)
    ? { reach: 'unknown', definiteAt: p.definiteAt }
    : p;

let shownSponsor: MidnightReach = 'unknown';
const publish = (now: number): void => {
  sponsorPart = aged(sponsorPart, now);
  relayPart = aged(relayPart, now);
  const r = combineReach(sponsorPart.reach, relayPart.reach);
  if (r === current && sponsorPart.reach === shownSponsor) return;
  current = r;
  shownSponsor = sponsorPart.reach;
  for (const l of listeners) l();
};

/**
 * Another tab's word for one service: taken when it is definite and newer than this tab's. Its
 * "unknown" (it heard nothing) never replaces this tab's pause; the hold then decides (aged).
 */
const mergePart = (mine: Part, theirs: Part): Part =>
  theirs.reach !== 'unknown' && theirs.definiteAt >= mine.definiteAt ? theirs : mine;

/** A time from storage this browser can trust: not later than now (plus a little slack). */
const plausible = (at: number, now: number): boolean => at <= now + REACH_CLOCK_SLACK_MS;

/** Take another tab's answer when it is newer than this tab's. One from the future is dropped. */
const adoptShared = (now: number): void => {
  const s = readShared();
  if (!s) return;
  if (!plausible(s.at, now) || !plausible(s.sponsor.definiteAt, now) || !plausible(s.relay.definiteAt, now)) {
    dropShared();
    return;
  }
  // A few seconds ahead (two clocks a little apart) is taken as now.
  const at = Math.min(s.at, now);
  if (at <= askedAt) return;
  askedAt = at;
  sponsorPart = mergePart(sponsorPart, s.sponsor);
  relayPart = mergePart(relayPart, s.relay);
  publish(now);
};

// Another tab's answer, as soon as it has one.
try {
  if (typeof window !== 'undefined')
    window.addEventListener('storage', (e) => {
      if (e.key === REACH_SHARED_KEY) adoptShared(Date.now());
    });
} catch {
  /* no window events: the next check reads it */
}

/** The last answer from both services together (unknown until one came). */
export const midnightReach = (): MidnightReach => current;

/**
 * The fee service's own word alone: whether it says it is stalled, or its host is down. A record's
 * own date waits on the fee service, so the record page shows the pause only on its word, never
 * on the relay's alone (the relay's upstream can be down while the fee service still dates).
 */
export const feeServiceReach = (): MidnightReach => sponsorPart.reach;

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
 * or from a hidden tab. A saved time later than now is never a reason not to ask.
 */
export const checkMidnightReach = (opts: { fresh?: boolean; deps?: ReachDeps } = {}): Promise<MidnightReach> => {
  const deps = opts.deps ?? defaultDeps();
  const now = (deps.now ?? Date.now)();
  if (inFlight) return inFlight;
  // This tab's own reading from the future (its clock went back): stale, as a negative age.
  if (askedAt > now) askedAt = -Infinity;
  adoptShared(now);
  publish(now);
  const age = now - askedAt;
  if (age < (opts.fresh ? REACH_FRESH_FLOOR_MS : REACH_KEEP_MS)) return Promise.resolve(current);
  if (!deps.sponsor && !deps.relayAlerts) return Promise.resolve(current);
  // No signal: this browser's connection, not Midnight. Nothing is asked.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve(current);
  // A hidden tab asks nothing; it asks again when it is shown (useMidnightReach).
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return Promise.resolve(current);
  askedAt = now;
  // Claimed for the other tabs before asking (with this tab's clock, which is now), so they don't
  // ask too; two tabs checking in the same instant can both ask.
  writeShared({ at: now, sponsor: sponsorPart, relay: relayPart });
  const f = deps.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  inFlight = Promise.all([
    deps.sponsor
      ? read(f, `${deps.sponsor}/sponsor/status`, reachFromSponsor)
      : Promise.resolve<MidnightReach>('unknown'),
    deps.relayAlerts ? read(f, deps.relayAlerts, reachFromRelay) : Promise.resolve<MidnightReach>('unknown'),
  ]).then(([fromSponsor, fromRelay]) => {
    inFlight = undefined;
    sponsorPart = nextPart(sponsorPart, fromSponsor, now);
    relayPart = nextPart(relayPart, fromRelay, now);
    publish(now);
    writeShared({ at: now, sponsor: sponsorPart, relay: relayPart });
    return current;
  });
  return inFlight;
};

/** For tests: forget every answer. */
export const __resetMidnightReachForTests = (): void => {
  sponsorPart = NONE;
  relayPart = NONE;
  current = 'unknown';
  shownSponsor = 'unknown';
  askedAt = -Infinity;
  inFlight = undefined;
  dropShared();
  for (const l of listeners) l();
};
