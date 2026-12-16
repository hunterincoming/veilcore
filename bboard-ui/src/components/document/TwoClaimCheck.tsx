// The page a link to a claim about two records opens (/check-claim#p=…; veilcore/two-record-claims.ts).
// The claim is read from the claims contract's state for that one call and must match the link
// exactly (chain/claim-check.ts checkTwoClaim); each record it names is dated by its own proof
// code. What the claim does not show is said every time, and the numbers are said to be the
// holder's own, unless the link names both records' laboratory signatures and both check
// (TwoLabSigned.tsx: each signature on exactly the record the proof compared).
//
// The page leads with what was proved, in one plain sentence with the real values, and one line
// on why it matters, then whether it checked. Everything it doesn't show follows, in full, under
// its own visible fold ("What this doesn't show"). Before (16 Dec 2026) the limits came first and
// a reader couldn't tell what had been proved at all. Every day on the page is the UTC day.
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Alert, CircularProgress, Container, Paper, Stack, Typography, Box } from '@mui/material';
import {
  comparedOf,
  datedCodesOf,
  isLabForm,
  labsStand,
  readTwoClaimLink,
  twoTopVerdict,
  type TwoKind,
  type TwoVerdict,
} from '../../veilcore/two-record-claims';
import { isOldClaimLink } from '../../veilcore/claim-link';
import { DatedNotOrigin } from '../verify/DatedNotOrigin';
import { CheckVerdict, CheckYourself, MakeYourOwn } from '../verify/CheckParts';
import { claimDay, claimTopLine, claimVerdict, namedRecordDate } from '../verify/verdict';
import { useT } from '../../i18n/app';
import type { AppKey } from '../../i18n/app/en';
import { DocumentDateView, Fact } from './DocumentParts';
import { useRecordDate } from '../verify/useAnchorCheck';
import { stillTesting } from '../verify/anchor-words';
import { NETWORK } from '../../config/network';
import { schemaWords } from './NumbersFields';
import { errorReason, messageOf } from '../../i18n/error-words';
import { TwoRecordLimits, limitKeys, slotList } from './TwoRecordParts';
import { TwoLabSigned } from './TwoLabSigned';
import { DetailsFold } from '../DetailsFold';

type DateLookup = ReturnType<typeof useRecordDate>;

const RecordDated: React.FC<{ label: string; code: string; date: DateLookup }> = ({ label, code, date }) => {
  const { t } = useT();
  return (
    <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-two-record={code}>
      <Typography variant="overline" sx={{ display: 'block', mb: 1 }}>
        {label}
      </Typography>
      <Stack spacing={1.5}>
        <DocumentDateView proof={date.proof} anchor={date.anchor} checker />
        <Fact label={t('app.doc.k.proofCode')} mono>
          {code}
        </Fact>
      </Stack>
    </Paper>
  );
};

/** A record's block time, only once this browser has checked its date on Midnight. */
const checkedTime = (d: DateLookup): number | undefined =>
  d.anchor !== undefined && d.anchor !== 'checking' && d.anchor.status === 'checked' ? d.anchor.blockTime : undefined;

/**
 * Which of two records is earlier on Midnight, by their checked block times; undefined until both
 * have checked, and when both have the same time (then the holder's order and words stay).
 * `swapped`: the link's second record is the earlier one.
 */
export const datedOrder = (
  first: number | undefined,
  second: number | undefined,
): { swapped: boolean; earlier: number; later: number } | undefined =>
  first === undefined || second === undefined || !Number.isFinite(first) || !Number.isFinite(second) || first === second
    ? undefined
    : { swapped: second < first, earlier: Math.min(first, second), later: Math.max(first, second) };

/**
 * The limits said by the lead, outside the fold: what a reader would otherwise read into the claim.
 * Every one is also in TwoRecordParts NOT_SHOWN; the fold says the rest.
 */
export const LEAD_LIMITS: Record<TwoKind, readonly AppKey[]> = {
  distinct: ['app.tworec.not.typed'],
  unchanged: ['app.tworec.not.correction', 'app.tworec.not.ticked', 'app.tworec.not.typed'],
};

/**
 * The lead's limits for one link. A correction that allowed nothing to change has no list, so
 * "a number on the list may or may not have changed" isn't said by its lead (it stays in the fold).
 */
export const leadLimits = (
  kind: TwoKind,
  mayChange: readonly number[],
  lab: { labSigned?: boolean; labForm?: boolean } = {},
): readonly AppKey[] => {
  // On a lab's result form, what its numbers don't say (the sample, plant, target, method) leads;
  // where both lab signatures checked, "no lab signed them" gives way to what a lab key doesn't show.
  const all = limitKeys(kind, lab);
  const lead = LEAD_LIMITS[kind]
    .filter((k) => !(k === 'app.tworec.not.ticked' && mayChange.length === 0))
    .map((k) => (lab.labSigned && k === 'app.tworec.not.typed' ? 'app.tworec.not.labKey' : k));
  return [...(lab.labForm ? (['app.tworec.not.sameSample'] as const) : []), ...lead].filter((k) => all.includes(k));
};

/** Whether a record's date comes from a contract VeilCore is still testing (ClaimCheck.tsx does the same). */
const testing = (d: DateLookup): boolean =>
  stillTesting(
    d.anchor,
    d.proof !== 'checking' && d.proof.status === 'anchor-reported'
      ? (d.proof.proof.anchor?.network ?? NETWORK)
      : NETWORK,
  );

export const TwoClaimCheck: React.FC = () => {
  const tr = useT();
  const { t } = tr;
  const { hash } = useLocation();
  const link = readTwoClaimLink(hash);
  const [verdict, setVerdict] = useState<TwoVerdict>();
  useEffect(() => {
    // A new link starts unchecked: the last link's answer never shows under this one.
    setVerdict(undefined);
    if (!link) return;
    let live = true;
    void import('../../veilcore/chain/claim-check')
      .then(({ checkTwoClaim }) => checkTwoClaim(link))
      .catch((e: unknown) => ({ ok: false as const, reason: messageOf(e) }))
      .then((v) => live && setVerdict(v));
    return () => {
      live = false;
    };
    // The link is read from the hash; check again only when it changes.
  }, [hash]);

  const codes = link ? datedCodesOf(link) : undefined;
  // Both records' dates, looked up once for their cards and for whether to invite a record.
  const firstDate = useRecordDate(codes?.first, { checker: true });
  const secondDate = useRecordDate(codes?.second, { checker: true });
  const testingDate = testing(firstDate) || testing(secondDate);
  const top = claimVerdict({
    readable: !!link,
    off: false,
    // A lab signature that didn't check, or whose lab withdrew its name, or whose key two labs
    // claim: a warning on top, never green (as on a one-number claim; two-record-claims.ts twoTopLab).
    verdict: twoTopVerdict(verdict),
    more: [],
    stillTesting: testingDate,
    dates: [namedRecordDate(firstDate), namedRecordDate(secondDate)],
  });
  // A correction's two records, earlier and later by their checked dates on Midnight, never by
  // what the holder says. The claim holds either way round (the numbers outside the list are equal),
  // so only the names and the order follow the dates. Until both dates have checked, the holder's
  // order and words stay, said to be the holder's.
  const order = datedOrder(checkedTime(firstDate), checkedTime(secondDate));
  const swapped = !!order?.swapped;
  const cards =
    link && codes
      ? link.kind === 'distinct'
        ? [
            { label: t('app.tworec.check.first'), code: codes.first, date: firstDate },
            { label: t('app.tworec.check.second'), code: codes.second, date: secondDate },
          ]
        : order
          ? [
              {
                label: t('app.tworec.check.datedEarlier'),
                ...(swapped ? { code: codes.second, date: secondDate } : { code: codes.first, date: firstDate }),
              },
              {
                label: t('app.tworec.check.datedLater'),
                ...(swapped ? { code: codes.first, date: firstDate } : { code: codes.second, date: secondDate }),
              },
            ]
          : [
              { label: t('app.tworec.check.earlier'), code: codes.first, date: firstDate },
              { label: t('app.tworec.check.correction'), code: codes.second, date: secondDate },
            ]
      : [];
  // Each record's day, said only when both checked and they fall on different UTC days.
  const d1 = order ? claimDay(tr, order.earlier) : undefined;
  const d2 = order ? claimDay(tr, order.later) : undefined;
  const dated = d1 !== undefined && d2 !== undefined && d1 !== d2;

  // What was proved, with its values. It says no more than the proof: for a correction, which
  // record is which comes only from the dates, and a listed number may or may not differ.
  const list = link ? (link.mayChange ?? []) : [];
  // The lab part of the limits: a lab's result form, and both lab signatures checked.
  const lab = { labSigned: labsStand(verdict), labForm: !!link && isLabForm(link.schema) };
  const claim = !link
    ? ''
    : link.kind === 'distinct'
      ? t('app.tworec.lead.distinct', { form: schemaWords(link.schema, tr), k: String(comparedOf(link.schema).k) })
      : dated
        ? list.length === 0
          ? t('app.tworec.lead.unchangedNone', { d1: d1 ?? '', d2: d2 ?? '' })
          : t('app.tworec.lead.unchanged', { d1: d1 ?? '', d2: d2 ?? '', list: slotList(link.schema, list, tr) })
        : list.length === 0
          ? t('app.tworec.lead.unchangedNoneUndated')
          : t('app.tworec.lead.unchangedUndated', { list: slotList(link.schema, list, tr) });
  // "Proved" is said once, in the line at the top; the block line below gives the block and day.
  const statement = claim;

  return (
    <Box sx={{ bgcolor: 'background.default' }} data-claim-check="" data-two-check={link?.kind ?? 'bad'}>
      <Container component="main" maxWidth="sm" sx={{ py: { xs: 5, md: 8 }, overflowWrap: 'anywhere' }}>
        {top && <CheckVerdict tone={top.tone}>{claimTopLine(tr, top)}</CheckVerdict>}
        <Typography variant="h4" component="h1" sx={{ mb: 2 }}>
          {t('app.tworec.check.title')}
        </Typography>
        {!link || !codes ? (
          <>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
              {t('app.tworec.check.intro')}
            </Typography>
            <CheckYourself sx={{ mt: -1.5, mb: 3 }} />
            <DatedNotOrigin kind="documents" />
            {/* Refused before anything is asked, as on a one-number claim's page (tx-hash-rule.ts). */}
            <Alert severity="error" variant="outlined" data-claim-link={isOldClaimLink(hash, 'p') ? 'old' : 'bad'}>
              {t(isOldClaimLink(hash, 'p') ? 'app.claim.check.oldLink' : 'app.claim.check.bad')}
            </Alert>
          </>
        ) : (
          <Stack spacing={2.5}>
            <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-two-lead={link.kind}>
              {/* What the link says: plain until the chain confirms it, never styled as a fact before. */}
              <Typography
                variant="h6"
                component="p"
                color={verdict?.ok ? 'text.primary' : 'text.secondary'}
                sx={{ mb: 1, textDecoration: verdict && !verdict.ok && !verdict.unreadable ? 'line-through' : 'none' }}
                data-claim-statement=""
              >
                {statement}
              </Typography>
              <Typography variant="body1" sx={{ mb: 1, fontWeight: 600 }} data-two-lead-more="">
                {t('app.tworec.lead.hidden')}
              </Typography>
              {/* Why it matters, only once Midnight has confirmed the claim: before, or after a
                  failed check, it must not read as a fact. */}
              {verdict?.ok && (
                <Typography variant="body1" sx={{ mb: 1 }} data-two-why={link.kind}>
                  {t(link.kind === 'distinct' ? 'app.tworec.why.distinct' : 'app.tworec.why.unchanged')}
                </Typography>
              )}
              {/* What a reader would otherwise read into it, said here, not only in the fold. */}
              <Box
                component="ul"
                sx={{ m: 0, mb: 1.5, pl: 2.5 }}
                data-two-lead-limits={link.kind}
                data-two-lead-limits-lab={lab.labSigned ? '' : undefined}
                data-two-lead-limits-lab-form={lab.labForm ? '' : undefined}
              >
                {leadLimits(link.kind, list, lab).map((k) => (
                  <Typography key={k} component="li" variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                    {t(k)}
                  </Typography>
                ))}
              </Box>
              {/* The distinct sentence names the form itself. */}
              {link.kind === 'unchanged' && (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                  {t('app.claim.check.schema', { schema: schemaWords(link.schema, tr) })}
                </Typography>
              )}
              {!verdict && (
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <CircularProgress size={18} />
                  <Typography variant="body2">{t('app.claim.check.checking')}</Typography>
                </Stack>
              )}
              {verdict?.ok && (
                <Alert severity="success" variant="outlined" data-claim-verdict="ok">
                  {(() => {
                    const day = verdict.blockTime !== undefined ? claimDay(tr, verdict.blockTime) : undefined;
                    return day
                      ? t('app.tworec.check.block', { block: String(verdict.blockHeight ?? '?'), date: day })
                      : t('app.claim.check.okWhen', { block: String(verdict.blockHeight ?? '?'), date: '' });
                  })()}
                </Alert>
              )}
              {/* Couldn't read it from Midnight: a warning, never the failure's cross (chain/read-failure.ts). */}
              {verdict && !verdict.ok && verdict.unreadable && (
                <Alert severity="warning" variant="outlined" data-claim-verdict="unreadable">
                  {t('app.claim.verdict.unreadable')}
                </Alert>
              )}
              {verdict && !verdict.ok && !verdict.unreadable && (
                <Alert severity="error" variant="outlined" data-claim-verdict="failed">
                  {t('app.claim.check.failed', { reason: errorReason(verdict.reason, tr) })}
                </Alert>
              )}
            </Paper>
            <TwoLabSigned link={link} verdict={verdict} kind={link.kind} />
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {t('app.tworec.check.intro')}
              </Typography>
              <CheckYourself />
            </Box>
            <DatedNotOrigin kind="documents" />
            {cards.map((c) => (
              <RecordDated key={c.code} label={c.label} code={c.code} date={c.date} />
            ))}
            {/* Every limit, word for word, under a visible fold named for what is in it. Closed, the
                words stay in the page (DetailsFold keeps them mounted). A new link starts it closed. */}
            <Paper key={hash} sx={{ px: { xs: 2.5, md: 3 }, py: 1 }} data-two-limits-fold={link.kind}>
              <DetailsFold name="two-limits" label={t('app.tworec.not.title')}>
                <TwoRecordLimits
                  kind={link.kind}
                  heading={false}
                  skip={leadLimits(link.kind, list, lab)}
                  labSigned={lab.labSigned}
                  labForm={lab.labForm}
                />
              </DetailsFold>
            </Paper>
          </Stack>
        )}
        {!testingDate && <MakeYourOwn />}
      </Container>
    </Box>
  );
};
