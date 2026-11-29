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

/** A token more than this before the earliest Bitcoin or Midnight date is a conflict: 24 hours. */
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
  "Which date to rely on: the Bitcoin date or the Midnight date. A timestamp token can make that date more precise, but never earlier by more than 24 hours. A token is signed with one company's key, and that key could be forged; a Bitcoin or Midnight date can't be. So a token dated more than 24 hours before the Bitcoin or Midnight date is a conflict to explain, not the record's date.";

/** With a token and no Bitcoin or Midnight date yet. */
export const TOKEN_ONLY_WORDS =
  "Until the batch root is dated on Bitcoin or Midnight, the token's time is the only date here, and it is only as strong as the authority's key: a token is signed with one company's key, and that key could be forged.";

/** A registry token this site couldn't check against the authorities it trusts. */
export const LEFT_OUT_WORDS =
  "VeilCore's registry gave a timestamp token for this batch that doesn't check against the timestamp authorities this site trusts (or is dated outside the time this site trusts that authority's key for), so it is not in this bundle and dates nothing.";

/** A token further back than the rule allows. Times are RFC 3339; written to the minute, in UTC. */
export const conflictWords = (tokenAt: string, ledgerAt: string): string =>
  `The timestamp token says ${utcMinute(tokenAt)}, more than 24 hours before the batch root's earliest Bitcoin or Midnight date (${utcMinute(ledgerAt)}). That is not the record's date. Rely on the Bitcoin or Midnight date, and ask whoever gave you this bundle to explain the token.`;

const utcMinute = (iso: string): string => VeilcoreVerify.utc(iso) ?? iso;
