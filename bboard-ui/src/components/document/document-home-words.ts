// A document's line on the records list (AppHome.tsx): one plain status, dated or waiting for
// its date (secretary walkthrough, 18 Nov). The key's date stamp is not on it: a document's
// date comes from its batch, and "no key date stamp yet" on every row made finished
// documents look unfinished. The key stamp is under "Technical details" on the document's page.
// Kept apart from the components so it loads without the UI library.
// SPDX-License-Identifier: Apache-2.0

import { proofUnreachable, type ProofState } from '../../veilcore/proofs';
import type { AnchorState } from '../verify/anchor-words';
import { recordDateRow, utcDayLabel } from '../flow/plant-status-words';
import { enT, type Translator } from '../../i18n/translate';

/** What the line says, for tests and the page's data attribute. */
export type DocumentHomeMark = 'checking' | 'waiting' | 'dated' | 'testing' | 'reported' | 'failed';

/**
 * The same answer the document's page gives, read from it (recordDateRow), so the list and the
 * page can't disagree (new-user run, 15 Dec 2026: the list said "date reported, being checked"
 * while the page said "checked on Midnight"). "Dated …" only once this browser found the batch
 * root in the named transaction on Midnight (useAnchorCheck.ts, one cached look-up per batch); the
 * registry's report alone is said to be its report; a look-up that contradicts it is "not
 * confirmed". Before any date: "Sealed … · waiting for its date". A date on Midnight is the UTC
 * day, labelled, as the page shows it; "Sealed" is this device's own clock, as on the page.
 */
export const documentHomeDate = (
  proof: ProofState | 'checking',
  anchor: AnchorState | undefined,
  loggedAt: number,
  tr: Translator = enT,
): {
  mark: DocumentHomeMark;
  text: string;
  /**
   * A date from a contract VeilCore is still testing (version 2 on mainnet, docs/contract-v2.md 7
   * condition 5): its line, which the row draws in the warning colour. The mark is then `testing`.
   */
  caution?: string;
} => {
  const sealed = tr.t('app.doc.home.sealedOn', { date: tr.date(loggedAt) });
  if (proof === 'checking') return { mark: 'checking', text: sealed };
  // Couldn't check right now (proofs.ts): never "waiting for its date".
  if (proofUnreachable(proof)) return { mark: 'checking', text: `${sealed} · ${tr.t('app.plant.dateUnchecked')}` };
  const row = recordDateRow(proof, anchor, tr);
  if (row.mark === 'wait') return { mark: 'waiting', text: `${sealed} · ${tr.t('app.doc.home.waiting')}` };
  if (
    (row.mark === 'done' || row.mark === 'testing') &&
    anchor !== undefined &&
    anchor !== 'checking' &&
    anchor.status === 'checked'
  ) {
    const text = tr.t('app.doc.home.dated', { date: utcDayLabel(anchor.blockTime) });
    return row.caution ? { mark: 'testing', text, caution: row.caution } : { mark: 'dated', text };
  }
  if (row.mark === 'failed') return { mark: 'failed', text: `${sealed} · ${tr.t('app.doc.home.notConfirmed')}` };
  // The registry's report, not yet confirmed on Midnight from here (looking it up, or couldn't):
  // the page says "{date} (VeilCore's registry's report)", and so does the list.
  const at = proof.status === 'anchor-reported' ? proof.proof.anchor?.anchoredAt : undefined;
  if (at && !Number.isNaN(Date.parse(at)))
    return { mark: 'reported', text: tr.t('app.doc.home.datedReported', { date: utcDayLabel(at) }) };
  return { mark: 'checking', text: `${sealed} · ${tr.t('app.doc.home.checkingDate')}` };
};
