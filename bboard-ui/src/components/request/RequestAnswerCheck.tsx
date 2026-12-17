// The check page for a proof made in answer to a request (/check-claim#a=…;
// veilcore/proof-request.ts). It checks, in this browser:
//   1. the request: its sealed fields recompute to its proof code, its terms are its one sealed
//      file byte for byte, and its date is looked up on Midnight by that proof code;
//   2. each claim, read from the claims contract for its one call (chain/claim-check.ts), and on
//      the lab route the lab's signature on exactly the record the claims name;
//   3. that what the claims published is exactly what the request asks (matchesRequest);
//   4. that the request's block comes before every claim's block (requestOrder).
// It says who asked as the requester's own words, and what none of this shows, every time.
// A one-page summary for a lawyer or examiner can be saved from it (request-summary.ts).
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Container, Paper, Stack, Typography } from '@mui/material';
import { useT } from '../../i18n/app';
import { CheckVerdict, CheckYourself } from '../verify/CheckParts';
import { claimDay, namedRecordDate } from '../verify/verdict';
import { useRecordDate } from '../verify/useAnchorCheck';
import { DocumentDateView, Fact } from '../document/DocumentParts';
import { DetailsFold } from '../DetailsFold';
import { schemaWords } from '../document/NumbersFields';
import { errorReason, messageOf } from '../../i18n/error-words';
import { keyShort } from '../../veilcore/lab-key-text';
import { labIdentity, signerLabel, type ResolvedAttestation } from '../../veilcore/attesters';
import { labIdentityText } from '../../veilcore/lab-identity-words';
import { LabIdentityBadge } from '../LabIdentityBadge';
import { EXAMINER_REQUEST_RUN_ON_MAINNET } from '../../config/copy';
import { CLAIMS_CONTRACT } from '../../veilcore/chain/config';
import type { ClaimVerdict } from '../../veilcore/claim-link';
import { datedCodesOf, type TwoVerdict } from '../../veilcore/two-record-claims';
import { anchoredFingerprintOf } from '../../veilcore/claim-link';
import { CANONICAL_HOST, IS_MAINNET } from '../../config/network';
import { networkWords } from '../../i18n/network-words';
import {
  CHECK_MARK,
  answerState,
  answerTop,
  distinctK,
  labVerified,
  leadKey,
  matchesRequest,
  readAnswerLink,
  requestOrder,
  summaryLists,
  type At,
  type CheckLine as Check,
  type ReadAnswer,
} from '../../veilcore/proof-request';
import { REQUEST_SUMMARY_FILE, requestSummaryHtml, type SummaryRow } from '../../veilcore/request-summary';
import { RequestGaps, RequestStatus, gapKeys, labVars, short, termsWords, whoWords } from './RequestParts';

type V = ClaimVerdict | TwoVerdict | undefined;

const blockOf = (v: V): At | undefined => (v?.ok ? { blockHeight: v.blockHeight, blockTime: v.blockTime } : undefined);

/** One line of "What was checked": a tick, a cross, or still checking. */
const CheckLine: React.FC<{ state: 'ok' | 'fail' | 'wait'; name: string; children: React.ReactNode }> = ({
  state,
  name,
  children,
}) => (
  <Typography component="li" variant="body2" sx={{ mb: 0.75 }} data-req-check={name} data-req-check-state={state}>
    <Box component="span" aria-hidden="true" sx={{ fontWeight: 700, mr: 0.75 }}>
      {CHECK_MARK[state]}
    </Box>
    {children}
  </Typography>
);

export const RequestAnswerCheck: React.FC = () => {
  const tr = useT();
  const { t } = tr;
  const { hash } = useLocation();
  const [read, setRead] = useState<ReadAnswer | null | undefined>(undefined);
  const [verdicts, setVerdicts] = useState<readonly V[]>([]);
  // Whether this request is one sealed on this device (the requester's own): read from this
  // browser's own store, nothing is asked of anyone.
  const [mine, setMine] = useState<boolean>();

  useEffect(() => {
    let live = true;
    setRead(undefined);
    setVerdicts([]);
    void readAnswerLink(hash).then((r) => {
      if (!live) return;
      setRead(r ?? null);
      if (!r) return;
      const failed = (e: unknown) => ({ ok: false as const, reason: messageOf(e) });
      const checker = import('../../veilcore/chain/claim-check');
      if (r.answer.route === 'lab') {
        setVerdicts([undefined, undefined, undefined]);
        r.answer.claims.forEach((c, i) => {
          void checker
            .then(({ checkClaim }) => checkClaim(c))
            .catch(failed)
            .then((v) => {
              if (live)
                setVerdicts((all) => {
                  const next = [...all];
                  next[i] = v;
                  return next;
                });
            });
        });
      } else {
        setVerdicts([undefined]);
        const two = r.answer.two;
        void checker
          .then(({ checkTwoClaim }) => checkTwoClaim(two))
          .catch(failed)
          .then((v) => live && setVerdicts([v]));
      }
    });
    return () => {
      live = false;
    };
  }, [hash]);

  const requestCode = read?.code;
  useEffect(() => {
    let live = true;
    setMine(undefined);
    if (!requestCode) return;
    void import('../../veilcore/outbox')
      .then(({ deviceOnlyRecords }) =>
        Object.values(deviceOnlyRecords()).some((r) => r.recordFingerprint === requestCode),
      )
      .catch(() => false)
      .then((v) => live && setMine(v));
    return () => {
      live = false;
    };
  }, [requestCode]);

  const date = useRecordDate(read?.code);
  const named = namedRecordDate(date);
  const checked =
    date.anchor !== undefined && date.anchor !== 'checking' && date.anchor.status === 'checked'
      ? date.anchor
      : undefined;

  if (read === undefined)
    return (
      <Container component="main" maxWidth="sm" sx={{ py: 6 }}>
        <CircularProgress size={24} />
      </Container>
    );

  if (read === null)
    return (
      <Box sx={{ bgcolor: 'background.default' }} data-claim-check="" data-req-answer="bad">
        <Container component="main" maxWidth="sm" sx={{ py: { xs: 5, md: 8 } }}>
          <CheckVerdict tone="fail">{t('app.claim.verdict.bad')}</CheckVerdict>
          <Typography variant="h4" component="h1" sx={{ mb: 2 }}>
            {t('app.req.check.title')}
          </Typography>
          <Alert severity="error" variant="outlined" data-claim-link="bad">
            {t('app.claim.check.bad')}
          </Alert>
        </Container>
      </Box>
    );

  const { request, answer, fields, code } = read;
  const match = matchesRequest(request, answer);
  const requestAt: At | undefined = checked
    ? { blockHeight: checked.blockHeight, blockTime: checked.blockTime }
    : undefined;
  const proofAts = verdicts.map(blockOf);
  const order = requestOrder(requestAt, proofAts);
  const first = verdicts[0];
  const labV = request.route === 'lab' && first?.ok && 'lab' in first ? first.lab : undefined;
  const signer = labV?.ok ? labV.signer : undefined;
  // How far the signing key is known to be a lab's: green and "a lab signed" only at `listing`.
  const identity = signer?.kind === 'bound' ? labIdentity(signer.attestation as ResolvedAttestation) : undefined;
  const top = answerTop({
    route: request.route,
    match,
    verdicts,
    requestDate: named,
    order,
    labLevel: identity?.level,
  });
  const signerWords =
    signer?.kind === 'bound'
      ? signerLabel(signer.attestation as ResolvedAttestation, 'Signed by', Date.now(), tr)
      : null;
  const firstProof = proofAts.reduce<At | undefined>(
    (min, a) => (a && (!min || (a.blockHeight ?? Infinity) < (min.blockHeight ?? Infinity)) ? a : min),
    undefined,
  );
  const day = (a?: At) => (a?.blockTime !== undefined ? (claimDay(tr, a.blockTime) ?? '') : '');
  const who = whoWords(request, tr);
  const claimsOk = verdicts.length > 0 && verdicts.every((v) => v?.ok);
  const claimsFailed = verdicts.some((v) => v && !v.ok && !v.unreadable);

  const state = answerState(top);
  const labIsNamed = request.route === 'lab' && labVerified(identity?.level);
  // The record the claims are about, by its dated proof code (never "this plant", unnamed).
  const recordCode = answer.route === 'lab' ? anchoredFingerprintOf(answer.claims[0]) : datedCodesOf(answer.two).first;
  // What the link says was proved, with the real values: "a lab signed" only when a lab is tied
  // to the key. Shown as a fact, and put in the summary, only when it was proved.
  const lead =
    request.route === 'lab'
      ? t(leadKey(request, labIsNamed), {
          ...labVars(request, tr),
          record: short(recordCode),
          // Below `listing`: the key in the doc's own text-only words ("a key calling itself … (not
          // verified)", "…, listed by acme.com"), or the bare key when no lab is tied to it.
          signer: signerWords
            ? signerWords.who
            : t('app.req.signer.unbound', {
                key:
                  answer.route === 'lab' && answer.claims[0].attested
                    ? keyShort(answer.claims[0].attested.attester)
                    : '',
              }),
        })
      : t(leadKey(request, false), {
          form: schemaWords(request.schema, tr),
          k: String(distinctK(request.schema)),
          record: short(recordCode),
          against: short(request.against),
        });
  // The requester's name is their own statement: said with the dates, never as what was proved.
  const asked =
    match.ok && order === 'before' && requestAt && firstProof
      ? t('app.req.check.asked', { who, d1: day(requestAt), d2: day(firstProof) })
      : undefined;

  const matchLine = match.ok ? t('app.req.check.c.match') : t('app.req.check.c.matchNo', { why: t(match.key) });
  const orderLine =
    order === 'before'
      ? t('app.req.check.c.order', {
          b1: String(requestAt?.blockHeight ?? '?'),
          b2: String(firstProof?.blockHeight ?? '?'),
        })
      : order === 'not-before'
        ? t('app.req.check.c.orderNo', {
            b1: String(requestAt?.blockHeight ?? '?'),
            b2: String(
              proofAts.find((a) => a && requestAt && (a.blockHeight ?? 0) <= (requestAt.blockHeight ?? 0))
                ?.blockHeight ?? '?',
            ),
          })
        : t('app.req.check.c.orderWait');
  const claimsLine = claimsOk
    ? t('app.req.check.c.claims', { n: String(verdicts.length) })
    : claimsFailed
      ? t('app.req.check.c.claimsNo', {
          reason: errorReason(
            (verdicts.find((v) => v && !v.ok && !v.unreadable) as { reason: string } | undefined)?.reason ?? '',
            tr,
          ),
        })
      : t('app.req.check.c.claimsWait');
  const labLine = !labV
    ? t('app.req.check.c.labWait')
    : labV.ok
      ? t('app.req.check.c.lab', { key: keyShort(labV.attester) })
      : t('app.req.check.c.labNo', { reason: errorReason(labV.reason, tr) });
  const checks: Check[] = [
    { name: 'match', state: match.ok ? 'ok' : 'fail', text: matchLine },
    { name: 'order', state: order === 'before' ? 'ok' : order === 'not-before' ? 'fail' : 'wait', text: orderLine },
    { name: 'claims', state: claimsOk ? 'ok' : claimsFailed ? 'fail' : 'wait', text: claimsLine },
    ...(request.route === 'lab'
      ? [
          {
            name: 'lab',
            state: !labV ? ('wait' as const) : labV.ok ? ('ok' as const) : ('fail' as const),
            text: labLine,
          },
        ]
      : []),
  ];
  const lists = summaryLists(state, lead, checks);
  const whoseKey = identity
    ? labIdentityText(identity, tr)
    : signer?.kind === 'conflict'
      ? t('app.claim.check.labConflict')
      : signer?.kind === 'retracted'
        ? t('app.claim.check.labWithdrawn')
        : t('app.claim.check.labUnidentified');

  // The transactions, each with the block Midnight gave it here.
  const txs: SummaryRow[] = [
    ...(checked
      ? [
          {
            label: t('app.req.check.tx.request'),
            value: t('app.req.check.tx.at', { tx: checked.txHash, block: String(checked.blockHeight) }),
            mono: true,
          },
        ]
      : []),
    ...(answer.route === 'lab'
      ? answer.claims.map((c, i) => ({
          label: t('app.req.check.tx.claim', { n: String(i + 1) }),
          value: t('app.req.check.tx.at', { tx: c.txId, block: String(proofAts[i]?.blockHeight ?? '?') }),
          mono: true,
        }))
      : [
          {
            label: t('app.req.check.tx.two'),
            value: t('app.req.check.tx.at', { tx: answer.two.txId, block: String(proofAts[0]?.blockHeight ?? '?') }),
            mono: true,
          },
        ]),
    ...(answer.route === 'lab' && answer.claims[0].attested
      ? [
          {
            label: t('app.req.check.tx.lab'),
            value: t('app.req.check.tx.at', {
              tx: answer.claims[0].attested.txId,
              block: String(labV?.ok ? (labV.blockHeight ?? '?') : '?'),
            }),
            mono: true,
          },
          { label: t('app.claim.check.labKey'), value: answer.claims[0].attested.attester, mono: true },
        ]
      : []),
  ];
  const recordCommitment = answer.route === 'lab' ? answer.claims[0].record : answer.two.record;
  const contract = answer.route === 'lab' ? answer.claims[0].contract : answer.two.contract;
  const codes = answer.route === 'distinct' ? datedCodesOf(answer.two) : undefined;

  const saveSummary = () => {
    const html = requestSummaryHtml({
      lang: tr.lang,
      title: t('app.req.sum.title'),
      status: t(EXAMINER_REQUEST_RUN_ON_MAINNET ? 'app.req.status.ran' : 'app.req.status.notYet'),
      made: t('app.req.sum.made', {
        site: CANONICAL_HOST,
        network: networkWords(undefined, tr),
        date: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
      }),
      ...(IS_MAINNET ? {} : { practice: t('app.req.sum.practice') }),
      result: t(top.key),
      provedTitle: t('app.req.sum.proved'),
      proved: lists.proved,
      notProved: t('app.req.sum.notProved'),
      checkedTitle: t('app.req.check.checks'),
      // The lab key's finding rides with the checks: whose key it is, or that no lab is tied to it.
      checked: [...lists.checked, ...(labV?.ok ? [whoseKey] : [])],
      notTitle: t('app.req.gaps.title'),
      not: gapKeys(request.route, identity?.level).map((k) =>
        t(k, { k: String(request.route === 'distinct' ? distinctK(request.schema) : '') }),
      ),
      txTitle: t('app.req.check.txs'),
      txs,
      requestTitle: t('app.req.check.request'),
      request: [
        { label: t('app.req.check.who.title'), value: t('app.req.check.who.text', { who }) },
        ...(asked ? [{ label: t('app.req.ans.dateTitle'), value: asked }] : []),
        { label: t('app.req.ans.asks'), value: termsWords(request, tr) },
        { label: t('app.doc.k.proofCode'), value: code, mono: true },
        { label: t('app.req.check.tx.record'), value: recordCode, mono: true },
      ],
      verifyTitle: t('app.req.sum.verifyTitle'),
      verify: [
        t('app.req.sum.v1', { contract: contract || CLAIMS_CONTRACT || '?' }),
        t('app.req.sum.v2', { record: recordCommitment }),
        t('app.req.sum.v3', { code }),
        t('app.req.sum.v4'),
      ],
      fieldsTitle: t('app.req.sum.fields'),
      fields: JSON.stringify(fields),
    });
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = REQUEST_SUMMARY_FILE;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Box sx={{ bgcolor: 'background.default' }} data-claim-check="" data-req-answer={request.route}>
      <Container component="main" maxWidth="sm" sx={{ py: { xs: 5, md: 8 }, overflowWrap: 'anywhere' }}>
        <CheckVerdict tone={top.tone}>{t(top.key)}</CheckVerdict>
        <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
          {t('app.req.check.title')}
        </Typography>
        <Box sx={{ mb: 1 }}>
          <RequestStatus />
        </Box>
        {/* The replay limit, said by the headline every time, not only in the fold. */}
        <Typography variant="body2" sx={{ mb: 1 }} data-req-replay="">
          {t('app.req.check.replay')}
        </Typography>
        <CheckYourself sx={{ mb: 3 }} />
        <Stack spacing={2.5}>
          <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-req-lead="">
            <Typography
              variant="h6"
              component="p"
              color={lists.proved.length ? 'text.primary' : 'text.secondary'}
              sx={{ mb: 1, textDecoration: top.tone === 'fail' ? 'line-through' : 'none' }}
              data-claim-statement=""
              data-req-state={state}
            >
              {lead}
            </Typography>
            {top.tone === 'ok' && (
              <Typography variant="body1" sx={{ mb: 1 }} data-req-why="">
                {t(request.route === 'lab' ? 'app.req.check.why.lab' : 'app.req.check.why.distinct')}
              </Typography>
            )}
            <Typography variant="overline" sx={{ display: 'block', mt: 1 }}>
              {t('app.req.check.checks')}
            </Typography>
            <Box component="ul" sx={{ m: 0, pl: 0, listStyle: 'none' }}>
              {checks.map((c) => (
                <CheckLine key={c.name} state={c.state} name={c.name}>
                  {c.text}
                </CheckLine>
              ))}
            </Box>
          </Paper>

          <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-req-who="">
            <Typography variant="overline" sx={{ display: 'block', mb: 0.5 }}>
              {t('app.req.check.who.title')}
            </Typography>
            <Typography variant="body1">{t('app.req.check.who.text', { who })}</Typography>
            {asked && (
              <Typography variant="body2" sx={{ mt: 1 }} data-req-asked="">
                {asked}
              </Typography>
            )}
            {/* On the requester's own device: is this the request they sealed? Else, how to tell. */}
            {mine !== undefined && (
              <Typography variant="body2" sx={{ mt: 1 }} data-req-mine={mine ? 'yes' : 'no'}>
                {t(mine ? 'app.req.check.mine' : 'app.req.check.notMine')}
              </Typography>
            )}
          </Paper>

          {labV?.ok && (
            <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-req-lab={signer?.kind ?? 'none'}>
              <Typography variant="body2" sx={{ mb: 1 }}>
                {t('app.claim.check.labOk', {
                  key: keyShort(labV.attester),
                  block: String(labV.blockHeight ?? '?'),
                  date: labV.blockTime !== undefined ? ` (${claimDay(tr, labV.blockTime) ?? ''})` : '',
                })}{' '}
                {identity ? '' : whoseKey}
              </Typography>
              {/* The key's identity level, in its own words and colour (docs/lab-identity-levels.md). */}
              {identity && (
                <Box sx={{ mb: 1 }} data-req-lab-level={identity.level}>
                  <LabIdentityBadge identity={identity} />
                </Box>
              )}
              <Fact label={t('app.claim.check.labKey')} mono>
                {labV.attester}
              </Fact>
            </Paper>
          )}

          <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-req-request={code}>
            <Typography variant="overline" sx={{ display: 'block', mb: 1 }}>
              {t('app.req.check.request')}
            </Typography>
            <Stack spacing={1.5}>
              <Typography variant="body2" data-req-terms="">
                {termsWords(request, tr)}
              </Typography>
              <DocumentDateView proof={date.proof} anchor={date.anchor} checker />
              <Fact label={t('app.doc.k.proofCode')} mono>
                {code}
              </Fact>
            </Stack>
          </Paper>

          <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-req-txs="">
            <Typography variant="overline" sx={{ display: 'block', mb: 1 }}>
              {t('app.req.check.txs')}
            </Typography>
            <Stack spacing={1.25}>
              {txs.map((x) => (
                <Fact key={x.label} label={x.label} mono={x.mono}>
                  {x.value}
                </Fact>
              ))}
              <Fact label={t('app.req.check.tx.record')} mono>
                {codes ? `${codes.first} / ${codes.second}` : recordCode}
              </Fact>
            </Stack>
          </Paper>

          <Paper sx={{ px: { xs: 2.5, md: 3 }, py: 1 }} data-req-gaps-fold="">
            <DetailsFold name="req-gaps" label={t('app.req.gaps.title')}>
              <RequestGaps
                route={request.route}
                k={request.route === 'distinct' ? distinctK(request.schema) : undefined}
                labLevel={identity?.level}
              />
            </DetailsFold>
          </Paper>

          {/* Not while still checking: a summary says what was found, and nothing is found yet. */}
          {lists.offered && (
            <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-req-summary={state}>
              <Typography variant="body2" sx={{ mb: 1.5 }}>
                {t('app.req.check.summaryHelp')}
              </Typography>
              <Button variant="outlined" onClick={saveSummary} sx={{ minHeight: 44 }} data-req-summary-save="">
                {t('app.req.check.summary')}
              </Button>
            </Paper>
          )}
        </Stack>
      </Container>
    </Box>
  );
};
