// A request for a proof, opened by the holder (/answer-request#q=…; veilcore/proof-request.ts,
// answer-request.ts). It shows exactly what is asked and who asked (in their own words), the
// request's date on Midnight, and what would go public. The holder can prove exactly that, with
// one button, or decline. Nothing on the page changes the requester's terms.
//
// Nothing is proved until the request's own date has checked on Midnight here: a proof made
// before it would not answer it (the check page compares the blocks).
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  Container,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useT } from '../../i18n/app';
import { CANONICAL_ORIGIN } from '../../config/network';
import { CLAIMS_READY } from '../../veilcore/chain/config';
import { isKeptOnDeviceOnly, useRecords, type StrainRecord } from '../../veilcore/records';
import { proveNumber, claimsReadyHere } from '../../veilcore/prove-number';
import { proveDistinct, twoClaimsReadyHere } from '../../veilcore/prove-two';
import { useRecordDate } from '../verify/useAnchorCheck';
import { DocumentDateView, Fact } from '../document/DocumentParts';
import { schemaWords } from '../document/NumbersFields';
import { errorWords } from '../../i18n/error-words';
import { DetailsFold } from '../DetailsFold';
import {
  answerLink,
  distinctK,
  readAnswerLink,
  readRequestLink,
  type Answer,
  type ReadRequest,
} from '../../veilcore/proof-request';
import {
  distinctAnswer,
  distinctAnswerRefusal,
  distinctParts,
  labCandidates,
  proveLabAnswer,
} from '../../veilcore/answer-request';
import { RequestGaps, RequestStatus, labVars, termsWords, whoWords } from './RequestParts';
import { SealConsent } from '../flow/SealConsent';

type Phase =
  | { readonly kind: 'idle' }
  | { readonly kind: 'proving'; readonly done: number; readonly total: number }
  | { readonly kind: 'done'; readonly link: string }
  | { readonly kind: 'declined' }
  | { readonly kind: 'failed'; readonly reason: string };

export const AnswerRequest: React.FC = () => {
  const tr = useT();
  const { t } = tr;
  const { hash } = useLocation();
  const records = useRecords();
  const [read, setRead] = useState<ReadRequest | null | undefined>(undefined);
  const [pick, setPick] = useState('');
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [copied, setCopied] = useState(false);
  // The holder's two confirmations, the same ones "Prove a fact" asks for (prove-number.ts): never
  // assumed. Publishing the registration number and the panel themselves; and, for a record kept
  // on this device only, proving from it at all.
  const [confirmExact, setConfirmExact] = useState(false);
  const [optIn, setOptIn] = useState(false);

  useEffect(() => {
    let live = true;
    setRead(undefined);
    setPhase({ kind: 'idle' });
    setConfirmExact(false);
    setOptIn(false);
    void readRequestLink(hash).then((r) => live && setRead(r ?? null));
    return () => {
      live = false;
    };
  }, [hash]);

  const date = useRecordDate(read?.code);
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
      <Container component="main" maxWidth="sm" sx={{ py: { xs: 4, md: 6 } }} data-answer-page="bad">
        <Typography variant="h4" component="h1" sx={{ mb: 2 }}>
          {t('app.req.ans.title')}
        </Typography>
        <Alert severity="error" variant="outlined" data-answer-bad="">
          {t('app.req.ans.bad')}
        </Alert>
      </Container>
    );

  const { request, fields, code } = read;
  const lab = request.route === 'lab' ? labCandidates(request, records) : [];
  const meeting = lab.filter((c) => c.meets);
  const dist = request.route === 'distinct' ? distinctParts(request, records) : undefined;
  const ready = request.route === 'lab' ? claimsReadyHere(CLAIMS_READY) : twoClaimsReadyHere();

  // The record the holder proves from: the only one, or the one picked.
  const options: StrainRecord[] = request.route === 'lab' ? meeting.map((c) => c.record) : (dist?.mine ?? []);
  const chosen = options.find((r) => r.id === pick) ?? (options.length === 1 ? options[0] : undefined);
  const refusal =
    request.route === 'distinct' && chosen && dist?.against ? distinctAnswerRefusal(chosen, dist.against) : undefined;
  const localOnly = isKeptOnDeviceOnly(chosen);
  const consented = request.route !== 'lab' || (confirmExact && (!localOnly || optIn));
  const canProve =
    !!checked &&
    ready &&
    !!chosen &&
    !refusal &&
    consented &&
    (request.route === 'lab' || !!dist?.against) &&
    phase.kind !== 'proving';

  const prove = async () => {
    if (!checked || !chosen) return;
    try {
      let answer: Answer;
      if (request.route === 'lab') {
        setPhase({ kind: 'proving', done: 0, total: 3 });
        answer = await proveLabAnswer(
          request,
          chosen,
          checked.blockHeight,
          (rec, slot, how, bound) =>
            proveNumber(rec, slot, how, bound, { optedIn: optIn, confirmedExact: confirmExact }),
          (done) => setPhase({ kind: 'proving', done, total: 3 }),
        );
      } else {
        if (!dist?.against) return;
        setPhase({ kind: 'proving', done: 0, total: 1 });
        answer = distinctAnswer(await proveDistinct(chosen, dist.against));
      }
      const link = answerLink(fields, answer, CANONICAL_ORIGIN);
      // Never hand out a link this site's own check page would refuse to read.
      if (!(await readAnswerLink(link.slice(link.indexOf('#'))))) throw new Error(t('app.req.ans.linkNotReady'));
      setPhase({ kind: 'done', link });
    } catch (e) {
      setPhase({ kind: 'failed', reason: errorWords(e, tr) });
    }
  };

  const copy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Container
      component="main"
      maxWidth="sm"
      sx={{ py: { xs: 4, md: 6 }, overflowWrap: 'anywhere' }}
      data-answer-page={request.route}
    >
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        {t('app.req.ans.title')}
      </Typography>
      <Box sx={{ mb: 2.5 }}>
        <RequestStatus />
      </Box>
      <Stack spacing={2.5}>
        <Paper sx={{ p: { xs: 2.5, md: 3 } }}>
          <Typography variant="overline" sx={{ display: 'block' }}>
            {t('app.req.ans.asks')}
          </Typography>
          <Typography variant="h6" component="p" sx={{ mb: 1 }} data-answer-terms="">
            {termsWords(request, tr)}
          </Typography>
          <Typography variant="body2" sx={{ mb: 1 }} data-answer-from="">
            {t('app.req.ans.from', { who: whoWords(request, tr) })}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('app.req.ans.fixed')}
          </Typography>
        </Paper>

        <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-answer-date={checked ? 'checked' : 'waiting'}>
          <Typography variant="overline" sx={{ display: 'block', mb: 1 }}>
            {t('app.req.ans.dateTitle')}
          </Typography>
          <Stack spacing={1.5}>
            <DocumentDateView proof={date.proof} anchor={date.anchor} checker />
            <Fact label={t('app.doc.k.proofCode')} mono>
              {code}
            </Fact>
            {!checked && date.anchor !== 'checking' && date.proof !== 'checking' && (
              <Alert severity="info" variant="outlined" data-answer-wait="">
                {t('app.req.ans.waitDate')}
              </Alert>
            )}
          </Stack>
        </Paper>

        {phase.kind === 'done' ? (
          <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-answer-done="">
            <Alert severity="success" variant="outlined" sx={{ mb: 2 }}>
              {t('app.req.ans.done')}
            </Alert>
            <TextField
              value={phase.link}
              size="small"
              fullWidth
              slotProps={{
                htmlInput: { readOnly: true, 'data-answer-link': phase.link, 'aria-label': t('app.req.ans.linkLabel') },
              }}
            />
            <Button
              variant="contained"
              sx={{ mt: 1.5, minHeight: 44 }}
              onClick={() => void copy(phase.link)}
              data-answer-copy=""
            >
              {t('app.req.ans.copy')}
            </Button>
            {copied && (
              <Typography role="status" variant="body2" sx={{ mt: 1 }}>
                {t('app.req.made.copied')}
              </Typography>
            )}
          </Paper>
        ) : phase.kind === 'declined' ? (
          <Alert severity="info" variant="outlined" data-answer-declined="">
            {t('app.req.ans.declined')}
          </Alert>
        ) : (
          <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-answer-panel="">
            <Stack spacing={2}>
              {request.route === 'lab' && lab.length === 0 && (
                <Alert severity="info" variant="outlined" data-answer-none="lab">
                  {t('app.req.ans.noneLab', { form: schemaWords(request.schema, tr), variety: request.variety })}
                </Alert>
              )}
              {request.route === 'lab' && lab.length > 0 && meeting.length === 0 && (
                <Alert severity="info" variant="outlined" data-answer-none="notMet">
                  {t('app.req.ans.notMet')}
                </Alert>
              )}
              {request.route === 'distinct' && !dist?.against && (
                <Alert severity="info" variant="outlined" data-answer-none="against">
                  {t('app.req.ans.againstMissing')}
                </Alert>
              )}
              {request.route === 'distinct' && dist?.against && dist.mine.length === 0 && (
                <Alert severity="info" variant="outlined" data-answer-none="mine">
                  {t('app.req.ans.noneMine', { form: schemaWords(request.schema, tr) })}
                </Alert>
              )}
              {options.length > 1 && (
                <TextField
                  select
                  label={t('app.req.ans.pick')}
                  value={chosen?.id ?? ''}
                  onChange={(e) => setPick(e.target.value)}
                  fullWidth
                  data-answer-pick=""
                >
                  {options.map((r) => (
                    <MenuItem key={r.id} value={r.id}>
                      {r.strainName || r.id}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              {options.length === 1 && chosen && (
                <Fact label={t('app.req.ans.record')}>{chosen.strainName || chosen.id}</Fact>
              )}
              {refusal && (
                <Alert severity="info" variant="outlined" data-answer-refused="">
                  {t(refusal.key, refusal.vars)}
                </Alert>
              )}
              {/* Everything said before the ticks, as one short list: what goes public and to whom, the
                  route it takes and what is saved after, who can tie it to the record, and that each
                  answer narrows the number. */}
              {chosen && !refusal && (
                <Alert severity="warning" variant="outlined" icon={false} data-answer-before="">
                  <Box component="ul" sx={{ m: 0, pl: 2.25, '& li': { mb: 0.5 } }}>
                    <Typography component="li" variant="body2" data-answer-public={request.route}>
                      {request.route === 'lab'
                        ? t('app.req.ans.publicLab', labVars(request, tr))
                        : t('app.req.ans.publicDistinct', { k: String(distinctK(request.schema)) })}
                    </Typography>
                    <Typography component="li" variant="body2" data-answer-route="">
                      {t('app.req.ans.route')}
                    </Typography>
                    <Typography component="li" variant="body2" data-answer-tie="">
                      {t('app.claim.tie')}
                    </Typography>
                    {request.route === 'lab' && (
                      <Typography component="li" variant="body2" data-answer-narrow="">
                        {t('app.req.ans.narrow')}
                      </Typography>
                    )}
                  </Box>
                </Alert>
              )}
              {request.route === 'lab' && chosen && (
                <>
                  {localOnly && (
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={optIn}
                          onChange={(e) => setOptIn(e.target.checked)}
                          disabled={phase.kind === 'proving'}
                          slotProps={{ input: { 'data-answer-opt-in': '' } as never }}
                        />
                      }
                      label={t('app.req.ans.optIn')}
                    />
                  )}
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={confirmExact}
                        onChange={(e) => setConfirmExact(e.target.checked)}
                        disabled={phase.kind === 'proving'}
                        slotProps={{ input: { 'data-answer-confirm-exact': '' } as never }}
                      />
                    }
                    label={t('app.req.ans.confirmExact', { variety: request.variety })}
                  />
                </>
              )}
              {request.route === 'distinct' && chosen && !refusal && (
                <Typography variant="body2" color="text.secondary">
                  {t('app.tworec.computer')}
                </Typography>
              )}
              {!ready && (
                <Alert severity="info" variant="outlined" data-answer-not-ready="">
                  {t('app.req.ans.notReady')}
                </Alert>
              )}
              {phase.kind === 'proving' && (
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }} data-answer-proving="">
                  <CircularProgress size={18} />
                  <Typography variant="body2">
                    {t('app.req.ans.proving', {
                      n: String(Math.min(phase.done + 1, phase.total)),
                      total: String(phase.total),
                    })}
                  </Typography>
                </Stack>
              )}
              {phase.kind === 'failed' && (
                <Alert severity="error" variant="outlined" data-answer-failed="">
                  {phase.reason}
                </Alert>
              )}
              <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
                <Button
                  variant="contained"
                  disabled={!canProve}
                  onClick={() => {
                    setPhase({ kind: 'idle' });
                    void prove();
                  }}
                  sx={{ minHeight: 44 }}
                  data-answer-prove=""
                  aria-describedby="seal-consent-prove"
                >
                  {t('app.req.ans.prove')}
                </Button>
                <Button
                  variant="outlined"
                  disabled={phase.kind === 'proving'}
                  onClick={() => setPhase({ kind: 'declined' })}
                  sx={{ minHeight: 44 }}
                  data-answer-decline=""
                >
                  {t('app.req.ans.decline')}
                </Button>
              </Stack>
              <SealConsent id="seal-consent-prove" mt={0} action="prove" />
            </Stack>
          </Paper>
        )}

        <Paper sx={{ px: { xs: 2.5, md: 3 }, py: 1 }}>
          <DetailsFold name="answer-gaps" label={t('app.req.gaps.title')}>
            <RequestGaps
              route={request.route}
              k={request.route === 'distinct' ? distinctK(request.schema) : undefined}
            />
          </DetailsFold>
        </Paper>
      </Stack>
    </Container>
  );
};
