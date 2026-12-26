// The one plain line at the very top of a record's check page (easy-mode review, 19 Nov): what
// the page found, in one sentence, before anything else. It says no more than the lines under
// "See the checks" do, in plainer words, and it is never kinder than they are:
//   - "Dated … All checks passed in your browser." only when this browser checked the record into
//     its batch against the link's own proof code AND found the batch's date stamp on Midnight
//     itself, nothing it checked failed (a signature, the name in the link, the saved DNA report,
//     a chosen file) and no lab withdrew a signature shown on the page;
//   - a date VeilCore's server reports but this browser couldn't confirm is said as its report;
//   - a failed date check says not to rely on the date;
//   - a link without the record's proof code says it can't be checked here.
// A claim page's line (claimVerdict) is held to the same: a proved claim about a record whose date
// isn't confirmed on Midnight is a warning, never green (SPEC 4.5 check 2).
// SPDX-License-Identifier: Apache-2.0

import type { AppKey } from '../../i18n/app/en';
import { proofUnreachable, type ProofState } from '../../veilcore/proofs';
import type { AnchorState } from './anchor-words';
import type { ClaimVerdict } from '../../veilcore/claim-link';
import type { Translator } from '../../i18n/translate';
import { utcDay } from '../../veilcore/time';

export type VerdictTone = 'ok' | 'wait' | 'warn' | 'fail';

export type Verdict = { tone: VerdictTone; key: AppKey; date?: string | number };

/**
 * What on a record's check page didn't pass, for its top line and its fold (review of PR #140:
 * a withdrawn signature and a failed saved-report line used to leave the green line standing).
 */
export const checkProblems = (p: {
  /** Signatures the registry reports that don't verify here. */
  badSignatures: number;
  /** The registry reports a signature, but none verified here. */
  noneVerified: boolean;
  /** The name in the link against the record's: differs, or a different one beside the published name. */
  nameState: string;
  nameConflict?: boolean;
  /** The saved DNA report line (saved-report.ts publicReportLine): `failed` for a withdrawn or
   *  replaced report signature, or a chosen file that differs. */
  savedReport?: string;
  /** Signatures shown here that their signer withdrew (saved-report.ts withdrawnSignaturesLine). */
  withdrawnSignatures: boolean;
}): { failed: boolean; withdrawn: boolean } => ({
  failed:
    p.badSignatures > 0 ||
    p.noneVerified ||
    p.nameState === 'differs' ||
    (p.nameState === 'published' && !!p.nameConflict) ||
    p.savedReport === 'failed',
  withdrawn: p.withdrawnSignatures,
});

export const recordVerdict = (f: {
  /** The record has a proof code at all. */
  sealed: boolean;
  /** The link's proof code matches the one the registry reports for this record. */
  bound: boolean;
  proof: ProofState | 'checking';
  /** The anchor looked up on Midnight (undefined: nothing to look up). */
  anchor: AnchorState | undefined;
  /** Signatures still being checked. */
  signaturesChecking: boolean;
  /**
   * Something this browser checked failed or doesn't agree: a signature, the link's name against
   * the record's, the saved DNA report (its signature withdrawn or replaced, or a chosen file
   * that differs), or a file chosen on a document's page.
   */
  failed: boolean;
  /** A lab withdrew a signature shown on this page (valid, but no longer stood behind). */
  withdrawn?: boolean;
  testNetwork: boolean;
  /**
   * The date is from a contract VeilCore is still testing (contract version 2 on mainnet,
   * docs/contract-v2.md 7 condition 5): the same words, never the green of a full success.
   */
  stillTesting?: boolean;
  /** When the registry says the batch was dated (its word). */
  reportedAt?: string;
  /**
   * The registry says the record's batch is dated (its `anchored`). With no proof here, the
   * page couldn't check the date: never "waiting".
   */
  anchoredReported?: boolean;
  /**
   * The record's own timestamp, checked here and leading the card (date-rule.ts
   * showsInstantHeadline): the line says so, never as if there were no date at all.
   */
  timestampedAt?: string;
  /** A document's page: no proof means VeilCore has no date for this exact document. */
  document?: boolean;
}): Verdict => {
  const problem = f.failed || !!f.withdrawn;
  if (!f.sealed) return { tone: 'warn', key: 'app.verify.verdict.nothing' };
  if (!f.bound) return { tone: 'warn', key: 'app.verify.verdict.unbound' };
  if (f.proof === 'checking' || f.signaturesChecking) return { tone: 'wait', key: 'app.verify.verdict.checking' };
  if (f.proof.status !== 'anchor-reported') {
    // In a batch with no usable Midnight transaction here: the batch may still be waiting, or its
    // anchor was dropped for being out of form (proofs.ts inForm). Said so it is true either way.
    if (f.proof.status === 'pending')
      return problem
        ? { tone: 'warn', key: 'app.verify.verdict.inBatchFailed' }
        : { tone: 'wait', key: 'app.verify.verdict.inBatch' };
    // The proof lookup failed or gave nothing usable (proofs.ts): the date is unknown, never "not dated".
    if (proofUnreachable(f.proof)) {
      if (problem) return { tone: 'warn', key: 'app.verify.verdict.uncheckedFailed' };
      return f.anchoredReported
        ? { tone: 'warn', key: 'app.verify.verdict.dateUnchecked' }
        : { tone: 'warn', key: 'app.verify.verdict.unchecked' };
    }
    if (problem) return { tone: 'warn', key: 'app.verify.verdict.notYetFailed' };
    // The registry said "not in a batch" (its 404) but /verify says dated: it can't be "waiting".
    if (f.anchoredReported) return { tone: 'warn', key: 'app.verify.verdict.dateUnchecked' };
    if (f.document) return { tone: 'warn', key: 'app.doc.verdict.noDate' };
    // No time is given for the date: this page doesn't know whether dating is running
    // (flow/dating-words.ts), and it asks nobody else to find out.
    return f.timestampedAt
      ? { tone: 'wait', key: 'app.verify.verdict.notYetStamped', date: f.timestampedAt }
      : { tone: 'wait', key: 'app.verify.verdict.notYet' };
  }
  const a = f.anchor;
  if (a === 'checking') return { tone: 'wait', key: 'app.verify.verdict.checking' };
  if (a !== undefined && a.status === 'failed') return { tone: 'fail', key: 'app.verify.verdict.dateFailed' };
  if (a !== undefined && a.status === 'checked') {
    if (f.failed) return { tone: 'warn', key: 'app.verify.verdict.datedButFailed', date: a.blockTime };
    if (f.withdrawn) return { tone: 'warn', key: 'app.verify.verdict.datedWithdrawn', date: a.blockTime };
    if (f.testNetwork) return { tone: 'warn', key: 'app.verify.verdict.datedTest', date: a.blockTime };
    return { tone: f.stillTesting ? 'warn' : 'ok', key: 'app.verify.verdict.dated', date: a.blockTime };
  }
  // Not looked up, or no indexer answered: the date is VeilCore's server's word.
  const reported = f.reportedAt && !Number.isNaN(Date.parse(f.reportedAt)) ? f.reportedAt : undefined;
  if (problem)
    return reported
      ? { tone: 'warn', key: 'app.verify.verdict.reportedButFailed', date: reported }
      : { tone: 'warn', key: 'app.verify.verdict.reportedNoDateButFailed' };
  return reported
    ? { tone: 'warn', key: 'app.verify.verdict.reported', date: reported }
    : { tone: 'warn', key: 'app.verify.verdict.reportedNoDate' };
};

/**
 * The claim page's top line: every claim in the link and the lab's signature on it count, and a
 * lab key that was withdrawn or is disputed is never green (review of PR #140).
 */
/** Where a record a claim names stands on Midnight, for the claim page's top line. */
export type NamedRecordDate = 'checking' | 'dated' | 'unconfirmed' | 'failed';

/**
 * A record's date as its card shows it (useRecordDate): dated only when this browser checked its
 * batch's date stamp on Midnight itself; nothing dating it, or only VeilCore's server's word, is
 * `unconfirmed`; a date that didn't check is `failed`.
 */
export const namedRecordDate = (d: {
  proof: ProofState | 'checking';
  anchor: AnchorState | undefined;
}): NamedRecordDate => {
  if (d.proof === 'checking') return 'checking';
  if (d.proof.status !== 'anchor-reported') return 'unconfirmed';
  if (d.anchor === 'checking') return 'checking';
  if (d.anchor?.status === 'failed') return 'failed';
  return d.anchor?.status === 'checked' ? 'dated' : 'unconfirmed';
};

export const claimVerdict = (c: {
  readable: boolean;
  /** Not read on this site (viability results where they are off): no line. */
  off: boolean;
  verdict: ClaimVerdict | undefined;
  /** The link's further claims, in order (undefined: still being checked). */
  more: readonly (ClaimVerdict | undefined)[];
  /**
   * The record the claim is about is dated on a contract VeilCore is still testing (version 2 on
   * mainnet, docs/contract-v2.md 7 condition 5): the same words, never the green of a full success.
   */
  stillTesting?: boolean;
  /**
   * The date of every record the claim names (namedRecordDate). SPEC 4.5 check 2: each must be
   * dated on Midnight. One that isn't confirmed, or didn't check, is never under a green line.
   */
  dates?: readonly NamedRecordDate[];
}): (Verdict & { date?: number }) | undefined => {
  if (!c.readable) return { tone: 'fail', key: 'app.claim.verdict.bad' };
  if (c.off) return undefined;
  const v = c.verdict;
  if (!v || c.more.some((m) => !m)) return { tone: 'wait', key: 'app.claim.verdict.checking' };
  // Couldn't read it from Midnight (chain/read-failure.ts): never the failure's cross, never green.
  if (!v.ok)
    return v.unreadable
      ? { tone: 'warn', key: 'app.claim.verdict.unreadable' }
      : { tone: 'fail', key: 'app.claim.verdict.failed' };
  if (v.lab && !v.lab.ok) return { tone: 'warn', key: 'app.claim.verdict.labFailed' };
  if (v.lab?.signer?.kind === 'retracted') return { tone: 'warn', key: 'app.claim.verdict.labWithdrawn' };
  if (v.lab?.signer?.kind === 'conflict') return { tone: 'warn', key: 'app.claim.verdict.labConflict' };
  // A further claim Midnight contradicts fails; one that couldn't be read is said as that, never
  // as a failure (chain/read-failure.ts). A date that didn't check still leads: it is the stronger
  // warning, and "couldn't read" must never hide it.
  if (c.more.some((m) => m?.ok === false && !m.unreadable))
    return { tone: 'warn', key: 'app.claim.verdict.someFailed' };
  const dates = c.dates ?? [];
  if (dates.includes('failed')) return { tone: 'warn', key: 'app.claim.verdict.dateFailed' };
  if (c.more.some((m) => m?.ok === false)) return { tone: 'warn', key: 'app.claim.verdict.unreadable' };
  if (dates.includes('checking')) return { tone: 'wait', key: 'app.claim.verdict.checking' };
  if (dates.includes('unconfirmed')) return { tone: 'warn', key: 'app.claim.verdict.notDated' };
  const tone = c.stillTesting ? 'warn' : 'ok';
  return v.blockTime
    ? { tone, key: 'app.claim.verdict.okWhen', date: v.blockTime }
    : { tone, key: 'app.claim.verdict.ok' };
};

/** "11 October 2026", the way the visitor's language writes it, in UTC like every date on the page. */
export const VERDICT_DATE: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
};

/**
 * A claim's day on a claim page, in UTC and said to be ("2026-12-16 UTC"), written the way the
 * record cards on the same page write theirs: the line at the top, the lead and the block line give
 * the same day for the same block, wherever the visitor is (16 Dec 2026: the block line used the
 * visitor's own date and could say the day before, in another format from the cards).
 * Undefined for a value that is not a date (veilcore/time.ts utcDay): the page then says no day,
 * never throws and never prints "Invalid Date".
 */
export const claimDay = (tr: Pick<Translator, 't'>, when: number | string): string | undefined => {
  const day = utcDay(when);
  return day === undefined ? undefined : tr.t('app.claim.dayUtc', { date: day });
};

/**
 * The line at the top of a claim page, with its day. A day that can't be read is said as the
 * claim's line without one ("Proved. Checked in your browser.").
 */
export const claimTopLine = (tr: Pick<Translator, 't'>, top: Verdict & { date?: string | number }): string => {
  const day = top.date !== undefined ? claimDay(tr, top.date) : undefined;
  return top.key === 'app.claim.verdict.okWhen' && day === undefined
    ? tr.t('app.claim.verdict.ok')
    : tr.t(top.key, { date: day ?? '' });
};
