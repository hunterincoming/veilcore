// Which date to rely on (RSA review, 29 Nov 2026, top action 2).
//
// A record's batch root can carry up to three dates: Bitcoin (OpenTimestamps), Midnight, and an
// RFC 3161 token from a Time Stamping Authority. They are not equal. A token is signed with one
// company's key, and that key could be forged (DigiCert's is RSA all the way up; if RSA breaks,
// anyone can make a "DigiCert" token with any time on it). Nobody can move a Bitcoin or Midnight
// date earlier. So the Bitcoin or Midnight date is the one to rely on; a token can make it more
// precise, never earlier by more than TOKEN_EARLY_MS, and a token further back than that is a
// conflict to explain, not the record's date.
//
// The rule itself is in evidence-page/verify-core.js (dateRule), the code the bundle's own
// verify.html runs, so the site and the bundle's page can't rank dates differently. This file
// gives it types and holds the English words README.txt and docs/evidence-bundle.md use;
// verify.html carries the same sentences, with typographic apostrophes (date-rule.test.ts checks
// they match). README.txt is plain ASCII, as the rest of it is.
// SPDX-License-Identifier: Apache-2.0

import { VeilcoreVerify } from '../../evidence-page/verify-core.js';

/** A token more than this before the earliest checked Bitcoin or Midnight date disagrees with it: 24 hours. */
export const TOKEN_EARLY_MS: number = VeilcoreVerify.TOKEN_EARLY_MS;

type Time = string | number | null | undefined;

/**
 * The earliest ledger date (Bitcoin block time, Midnight times; RFC 3339 text or milliseconds) and,
 * for each token time, whether it is more than TOKEN_EARLY_MS before it. Anything that isn't a time
 * is skipped; with no ledger date, nothing conflicts.
 */
export const dateRule = (
  ledger: readonly Time[],
  tokens: readonly Time[],
): { readonly ledger: string | null; readonly conflicts: readonly boolean[]; readonly conflict: boolean } =>
  VeilcoreVerify.dateRule(ledger, tokens);

/** The rule, in one paragraph (README.txt "THE DATES"; verify.html says the same). */
export const DATE_RULE_WORDS =
  "Which date to rely on: the Bitcoin date or the Midnight date. A timestamp token can make that date more precise, but never earlier by more than 24 hours. A token is signed with one company's key, and that key could be forged; a Bitcoin or Midnight date can't be. If a token is dated more than 24 hours before the Bitcoin or Midnight date, the dates disagree, and the Bitcoin or Midnight date is still the one to rely on.";

/** With a token and no Bitcoin or Midnight date yet. */
export const TOKEN_ONLY_WORDS =
  "Until the batch root is dated on Bitcoin or Midnight, the token's time is the only date here, and it is only as strong as the authority's key: a token is signed with one company's key, and that key could be forged.";

/**
 * A token, and no Bitcoin or Midnight date that verify.html checks itself (the Bitcoin block's
 * header in proof/bitcoin-headers.json): the times VeilCore's registry reported are not used to
 * rank the token, because a registry that lied could report an early one and hide a disagreement.
 */
export const NOT_COMPARED_WORDS =
  "This bundle has no Bitcoin date that verify.html checks itself, so the token's time is not compared with one here. Once you have checked the Bitcoin or Midnight date yourself (the steps below), rely on it: a token can't make the record's date earlier.";

/** A registry token this site couldn't check against the authorities it trusts. */
export const LEFT_OUT_WORDS =
  "VeilCore's registry gave a timestamp token for this batch that doesn't check against the timestamp authorities this site trusts (or is dated outside the time this site trusts that authority's key for), so it is not in this bundle and dates nothing.";

/**
 * A token more than 24 hours before the Bitcoin date checked from the block's header: the dates
 * disagree, and the Bitcoin date is the one to rely on. Never "forged" or "conflict": a batch is
 * sometimes stamped on Bitcoin, or anchored on Midnight, days late (B-20260811-F4A4 reached
 * Bitcoin 62 days after sealing, B-20260914-7CF9 both ledgers 28 days after), so a genuine token
 * can be that much earlier (review 2 of PR #258). Times are RFC 3339; written to the minute, UTC.
 */
export const disagreeWords = (tokenAt: string, ledgerAt: string): string =>
  `The dates disagree: the timestamp token says ${utcMinute(tokenAt)}, more than 24 hours before the batch root's Bitcoin date (${utcMinute(ledgerAt)}, the block time verify.html checks from the block's header). Rely on the Bitcoin date: a timestamp token can't make the record's date earlier. A batch is sometimes stamped on Bitcoin days late, so this alone doesn't show the token is wrong.`;

const utcMinute = (iso: string): string => VeilcoreVerify.utc(iso) ?? iso;

/**
 * The dates the check page ranks a record's own timestamps against: the ones it checked itself
 * (the Midnight block time it looked up, the Bitcoin block it linked to a pinned checkpoint).
 * The registry's reported Midnight time is used only when the page checked neither, so a
 * registry that lied can never lower the date below one the page checked and hide a disagreement
 * (review 1 of PR #258, M1).
 */
export const checkPageLedger = (d: {
  /** The Midnight block time this page looked up (milliseconds). */
  readonly checkedMidnight?: number;
  /** The Bitcoin block time this page linked to a pinned checkpoint (seconds, as Bitcoin keeps it). */
  readonly checkedBitcoinSeconds?: number;
  /** The registry's report of the Midnight time, not checked. */
  readonly reportedMidnight?: string;
}): (string | number)[] => {
  const checked = [
    d.checkedMidnight,
    d.checkedBitcoinSeconds === undefined ? undefined : d.checkedBitcoinSeconds * 1000,
  ].filter((x): x is number => typeof x === 'number' && Number.isFinite(x));
  if (checked.length) return checked;
  return d.reportedMidnight === undefined ? [] : [d.reportedMidnight];
};

/**
 * Whether the check page leads with the record's own timestamp, the line under its heading: only
 * for a check against the link's own proof code (TSA-2), with a timestamp, while the authorities
 * agree (TSA-5), none disagrees with the Bitcoin or Midnight date, and the registry reports
 * no Midnight date yet.
 */
export const showsInstantHeadline = (s: {
  readonly fingerprint: boolean;
  readonly bound: boolean;
  readonly tokens: number;
  readonly disagree: boolean;
  readonly conflict: boolean;
  readonly anchorReported: boolean;
}): boolean => s.fingerprint && s.bound && s.tokens > 0 && !s.disagree && !s.conflict && !s.anchorReported;
