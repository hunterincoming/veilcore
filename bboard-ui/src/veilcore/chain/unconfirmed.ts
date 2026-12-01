// A call whose sealed transaction left this browser for the sponsor, with no answer back that says
// what became of it (sponsor-client.ts SponsorUnconfirmed): the connection dropped or timed out,
// or the answer wasn't one that says nothing was sent. It may be on its way to Midnight, so it is
// never reported as "nothing was sent", and the person is never told to try again while it could
// still land (that could publish it twice).
//
// What happens instead (actions.ts, claims-call.ts, pending-calls.ts): the page keeps watching
// Midnight for that transaction, by its own identifier, until it can no longer land.
//   - it lands: the call finishes as any other does;
//   - Midnight itself says it can't land any more: the latest block's time, read from the indexer,
//     is past the transaction's own lifetime (its TTL, read from the sealed transaction), and the
//     transaction isn't there. Only then is it "nothing was published". This browser's clock
//     alone never decides it: a clock that runs fast would say so too early;
//   - the page can't keep checking: it says it may already have gone out, names the transaction
//     and the time after which it can't land, and not to try again before then.
//
// The watch asks often for the first minute (a transaction usually lands in seconds), then
// every POLL_SLOW_MS, so a long watch doesn't load the indexer relay (once a second for an hour
// was about 3,700 requests). It always ends: by the transaction's lifetime plus LANDING_GRACE_MS.
// SPDX-License-Identifier: Apache-2.0

import { LANGUAGE_CODES, type Lang } from '../../config/languages';

/**
 * The lifetime of a call's transaction (midnight-js 5 takes it from providers.ts callConfig; 4.x
 * fixed it at one hour). One hour, as before: the sponsor refuses anything further out (sponsor
 * maxTtlMs). Kept here, away from midnight-js, so the screens can word these messages without
 * loading it.
 */
export const CALL_TTL_SECONDS = 3600;

/** A block time from the indexer as ms (it may give seconds or ms; anchor-check.ts blockTimeMs). */
const blockTimeMs = (t: unknown): number | undefined =>
  typeof t !== 'number' || !Number.isFinite(t) || t <= 0 ? undefined : t < 1e12 ? t * 1000 : t;

export type Unconfirmed = {
  /** The transaction's own identifier, the one watched for. */
  readonly identifier: string;
  /** When it was handed to the sponsor (ms since epoch, this browser's clock). */
  readonly sentAt: number;
  /**
   * The transaction's own lifetime: Midnight refuses it in any block whose time is after this
   * (ms since epoch). Read from the sealed transaction (providers.ts); set by this browser's clock.
   */
  readonly ttl: number;
};

export const LANDING_GRACE_MS = 2 * 60_000;

/** How often the watch asks: every second for the first minute, then every 12 seconds. */
export const POLL_FAST_MS = 1_000;
export const POLL_FAST_FOR_MS = 60_000;
export const POLL_SLOW_MS = 12_000;
/** Checks that fail in a row before the watch gives up (a dropped request is retried). */
export const WATCH_FAILURES = 3;

export const pollIntervalMs = (elapsedMs: number): number =>
  elapsedMs < POLL_FAST_FOR_MS ? POLL_FAST_MS : POLL_SLOW_MS;

/** The lifetime of a transaction whose own couldn't be read: no later than this after it was sent. */
export const ttlFallback = (sentAt: number): number => sentAt + CALL_TTL_SECONDS * 1000;

/** After this (ms since epoch), it can no longer land. */
export const cannotLandAfter = (u: Unconfirmed): number => u.ttl;

/** The language the app is shown in now (set on <html lang> by i18n/index.tsx). */
export const appLang = (): Lang => {
  const l = (globalThis as { document?: { documentElement?: { lang?: string } } }).document?.documentElement?.lang;
  const base = (l ?? '').toLowerCase().split('-')[0];
  return (LANGUAGE_CODES as readonly string[]).includes(base) ? (base as Lang) : 'en';
};

/** A clock time in the app's chosen language ("2:05 PM", "09:05"), rounded up to the minute. */
export const clockTime = (ms: number, lang: Lang = appLang()): string =>
  new Date(Math.ceil(ms / 60_000) * 60_000).toLocaleTimeString(lang, {
    hour: lang === 'en' ? 'numeric' : '2-digit',
    minute: '2-digit',
  });

export const unconfirmedProgress = (u: Unconfirmed): string =>
  `The connection dropped while sending, so this page is checking whether it reached Midnight. That can take until ${clockTime(cannotLandAfter(u))}. Keep this tab open.`;

/** It didn't land in time, and Midnight says it can't any more. */
export const didNotLand = (u: Unconfirmed): string =>
  `It hadn’t reached Midnight by ${clockTime(cannotLandAfter(u))}, and it can’t any more, so nothing was published. You can try again now.`;

/** The page couldn't keep checking. */
export const couldNotConfirm = (u: Unconfirmed): string =>
  `We couldn’t confirm whether this went through: the connection dropped while sending, and Midnight couldn’t be checked. It may already have gone out (transaction ${u.identifier}). Don’t try again before ${clockTime(cannotLandAfter(u))}: until then it can still land, and trying again could publish it twice. After that it can’t land any more.`;

/**
 * The transaction a "couldn't confirm" message names, or a refusal while an earlier call may still
 * land (pending-calls.ts stillPending, stillUnchecked), if it is one.
 */
export const unconfirmedTxOf = (message: string): string | undefined => {
  const m = message.replace(/^(Error|SponsorRefusal):\s*/, '');
  return (
    /^We couldn’t confirm whether this went through: .* \(transaction ([0-9a-f]+)\)\. Don’t try again before /s.exec(
      m,
    )?.[1] ??
    /^Something sent from this browser may still reach Midnight \(transaction ([0-9a-f]+)\)\./.exec(m)?.[1] ??
    /^We still can’t reach Midnight to check whether this went through \(transaction ([0-9a-f]+)\)\./.exec(m)?.[1]
  );
};

// ---- asking Midnight --------------------------------------------------------------------

/**
 * One look at Midnight: whether the transaction is there (and if so its hash and block, for the
 * receipt), and the latest block's time (ms).
 */
export type Landing = {
  readonly landed: boolean;
  readonly tipTime?: number;
  readonly tx?: {
    readonly hash: string;
    readonly height?: number;
    readonly time?: number;
    /** The indexer's result for it: SUCCESS, PARTIAL_SUCCESS or FAILURE (absent when not given). */
    readonly status?: string;
    /** The contracts it acted on. */
    readonly contracts?: readonly string[];
  };
};
/** Throws when the indexer can't be asked or doesn't answer properly. */
export type LandingCheck = (identifier: string) => Promise<Landing>;

export const LANDING_QUERY =
  'query VEILCORE_LANDING($offset: TransactionOffset!) { transactions(offset: $offset) { hash block { height timestamp } contractActions { address } ... on RegularTransaction { transactionResult { status } } } block { timestamp } }';

/**
 * Ask the indexer (the same one, through the same relay, as the call's own reads) whether the
 * transaction has landed, and the time of its latest block. Only the transaction's identifier
 * goes: public chain data, the same look-up every call already makes.
 */
export const landingCheck =
  (indexer: string, f: typeof fetch = fetch, timeoutMs = 15_000): LandingCheck =>
  async (identifier) => {
    if (!indexer) throw new Error('No indexer is configured for this network.');
    const res = await f(indexer, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ query: LANDING_QUERY, variables: { offset: { identifier } } }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`The indexer answered ${res.status}.`);
    const body = (await res.json()) as {
      data?: { transactions?: unknown; block?: { timestamp?: unknown } | null };
      errors?: unknown;
    };
    if (Array.isArray(body.errors) && body.errors.length) throw new Error('The indexer refused the look-up.');
    const txs = body.data?.transactions;
    if (!Array.isArray(txs)) throw new Error('The indexer’s answer had no transactions list.');
    const tipTime = blockTimeMs(body.data?.block?.timestamp);
    const first = txs[0] as
      | {
          hash?: unknown;
          block?: { height?: unknown; timestamp?: unknown };
          contractActions?: unknown;
          transactionResult?: { status?: unknown } | null;
        }
      | undefined;
    const height = first?.block?.height;
    const time = blockTimeMs(first?.block?.timestamp);
    const status = first?.transactionResult?.status;
    const contracts = Array.isArray(first?.contractActions)
      ? (first.contractActions as { address?: unknown }[]).map((a) => a?.address).filter((a) => typeof a === 'string')
      : undefined;
    const tx =
      first && typeof first.hash === 'string'
        ? {
            hash: first.hash,
            ...(typeof height === 'number' && Number.isSafeInteger(height) ? { height } : {}),
            ...(time === undefined ? {} : { time }),
            ...(typeof status === 'string' ? { status } : {}),
            ...(contracts ? { contracts } : {}),
          }
        : undefined;
    return { landed: txs.length > 0, ...(tipTime === undefined ? {} : { tipTime }), ...(tx ? { tx } : {}) };
  };

/** Why a watch ended without an answer from Midnight. */
export class WatchFailed extends Error {
  constructor(why: string, cause?: unknown) {
    super(why, { cause });
    this.name = 'WatchFailed';
  }
}

export type WatchClock = {
  readonly now?: () => number;
  readonly sleep?: (ms: number) => Promise<void>;
};

const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Watch Midnight for `u` until it lands or Midnight says it can't any more. "Can't" needs the
 * indexer's latest block to be later than the transaction's own lifetime, and a look after
 * that one still not finding it (the indexer adds blocks in order, so it would have it).
 * Throws WatchFailed when Midnight can't be asked (WATCH_FAILURES in a row) or `untilMs` (this
 * browser's clock) passes first.
 */
export const watchLanding = async (
  u: Unconfirmed,
  check: LandingCheck,
  opts: WatchClock & { readonly untilMs?: number; readonly onLanded?: (seen: Landing) => void } = {},
): Promise<'landed' | 'cannot-land'> => {
  const now = opts.now ?? Date.now;
  const sleep = opts.sleep ?? realSleep;
  const start = now();
  const until = opts.untilMs ?? cannotLandAfter(u) + LANDING_GRACE_MS;
  let failures = 0;
  let last: unknown;
  for (;;) {
    try {
      const seen = await check(u.identifier);
      failures = 0;
      if (seen.landed) {
        opts.onLanded?.(seen);
        return 'landed';
      }
      if (seen.tipTime !== undefined && seen.tipTime > cannotLandAfter(u)) {
        const again = await check(u.identifier);
        if (!again.landed) return 'cannot-land';
        opts.onLanded?.(again);
        return 'landed';
      }
    } catch (e) {
      last = e;
      failures += 1;
      if (failures >= WATCH_FAILURES) throw new WatchFailed('Midnight couldn’t be checked.', e);
    }
    if (now() >= until) throw new WatchFailed('Midnight didn’t say in time whether it can still land.', last);
    await sleep(pollIntervalMs(now() - start));
  }
};
