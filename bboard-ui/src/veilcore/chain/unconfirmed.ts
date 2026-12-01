// A call whose sealed transaction left this browser for the sponsor, with no answer back that says
// what became of it (sponsor-client.ts SponsorUnconfirmed): the connection dropped or timed out,
// or the answer wasn't one that says nothing was sent. It may be on its way to Midnight, so it is
// never reported as "nothing was sent", and the person is never told to try again while it could
// still land (that could publish it twice).
//
// What happens instead (actions.ts, claims-call.ts): the page keeps watching Midnight for that
// transaction, by its own identifier, until it can no longer land. Its lifetime ends at most
// CALL_TTL_SECONDS after it was built, which was before it was sent, so "sent + CALL_TTL_SECONDS"
// is a safe upper bound; LANDING_GRACE_MS more covers the indexer catching up.
//   - it lands: the call finishes as any other does;
//   - the time passes and it hasn't landed: it can't any more, so nothing was published;
//   - the page can't keep checking: it says it may already have gone out, names the transaction
//     and the time after which it can't land, and not to try again before then.
// SPDX-License-Identifier: Apache-2.0

import { CALL_TTL_SECONDS } from './providers';

export type Unconfirmed = {
  /** The transaction's own identifier, the one watched for. */
  readonly identifier: string;
  /** When it was handed to the sponsor (ms since epoch). */
  readonly sentAt: number;
};

export const LANDING_GRACE_MS = 2 * 60_000;

/** After this (ms since epoch), it can no longer land. */
export const cannotLandAfter = (u: Unconfirmed): number => u.sentAt + CALL_TTL_SECONDS * 1000;

/** A clock time, in the browser's own format ("14:05", "2:05 PM"), rounded up to the minute. */
export const clockTime = (ms: number): string =>
  new Date(Math.ceil(ms / 60_000) * 60_000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** How long to keep watching for it, from now. */
export const watchForMs = (u: Unconfirmed, normalMs: number, now = Date.now()): number =>
  Math.max(normalMs, cannotLandAfter(u) + LANDING_GRACE_MS - now);

export const unconfirmedProgress = (u: Unconfirmed): string =>
  `The connection dropped while sending, so this page is checking whether it reached Midnight. That can take until ${clockTime(cannotLandAfter(u))}. Keep this tab open.`;

/** It didn't land in time, and can't any more. */
export const didNotLand = (u: Unconfirmed): string =>
  `It hadn’t reached Midnight by ${clockTime(cannotLandAfter(u))}, and it can’t any more, so nothing was published. You can try again now.`;

/** The page couldn't keep checking. */
export const couldNotConfirm = (u: Unconfirmed): string =>
  `We couldn’t confirm whether this went through: the connection dropped while sending, and Midnight couldn’t be checked. It may already have gone out (transaction ${u.identifier}). Don’t try again before ${clockTime(cannotLandAfter(u))}: until then it can still land, and trying again could publish it twice. After that it can’t land any more.`;

/** The error a call ends with once it was unconfirmed: the timeout's own words, or "couldn't confirm". */
export const unconfirmedError = (u: Unconfirmed, e: unknown): Error =>
  e instanceof Error && e.message === didNotLand(u) ? e : new Error(couldNotConfirm(u), { cause: e });
