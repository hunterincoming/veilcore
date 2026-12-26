// "Ask for a proof" (/request-proof; veilcore/proof-request.ts): an examining office, a buyer or a
// licensee names the comparison and the threshold, seals the request as a record kept on this
// device only (only its proof code goes to the registry, to be dated on Midnight), and sends the
// holder the link. The holder proves exactly that, or declines.
// SPDX-License-Identifier: Apache-2.0

import React, { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, Container, Link, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { QRCodeSVG } from 'qrcode.react';
import { useT } from '../../i18n/app';
import type { AppKey } from '../../i18n/app/en';
import { CANONICAL_ORIGIN } from '../../config/network';
import { DISTINCT_SCHEMAS } from '../../veilcore/marker-claims';
import { sealDocumentRecord } from '../../veilcore/seal-record';
import { createRecord, useRecords } from '../../veilcore/records';
import { forgetUnusedKeys } from '../../veilcore/record-keys';
import { documentFieldsOf, type DocumentRecordLike } from '../../veilcore/document-profile';
import type { DocumentFields } from '../../veilcore/document-link';
import { schemaWords } from '../document/NumbersFields';
import { DocumentDateView, Fact } from '../document/DocumentParts';
import { useRecordDate } from '../verify/useAnchorCheck';
import { errorWords } from '../../i18n/error-words';
import {
  IDENTITY_SCHEMA,
  LAB_FORMS,
  PANEL_KEYS,
  SIMILARITY_SCHEMA,
  distinctK,
  isRequestRecord,
  newRequestNonce,
  readRequestText,
  requestLink,
  requestProblem,
  requestSealInput,
  storedPercent,
  type Op,
  type ProofRequest,
} from '../../veilcore/proof-request';
import { RequestGaps, RequestStatus, termsWords } from './RequestParts';
import { DetailsFold } from '../DetailsFold';
import { SealConsent } from '../flow/SealConsent';

type Kind = 'similarity' | 'identity' | 'distinct';
const KINDS: readonly Kind[] = ['similarity', 'identity', 'distinct'];
const KIND_KEY: Record<Kind, AppKey> = {
  similarity: 'app.req.route.similarity',
  identity: 'app.req.route.identity',
  distinct: 'app.req.route.distinct',
};

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 120);
const code = (s: string) => s.replace(/\s+/g, '').toLowerCase();

/** The link and QR code for a sealed request, with a button that copies the link. */
const RequestLinkBox: React.FC<{ link: string; qr?: boolean }> = ({ link, qr = true }) => {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Stack spacing={1.5}>
      <TextField
        value={link}
        size="small"
        fullWidth
        slotProps={{ htmlInput: { readOnly: true, 'data-req-link': link, 'aria-label': t('app.req.made.linkLabel') } }}
      />
      <Box>
        <Button variant="contained" onClick={() => void copy()} sx={{ minHeight: 44 }} data-req-copy="">
          {t('app.req.made.copy')}
        </Button>
      </Box>
      {copied && (
        <Typography role="status" variant="body2" data-req-copied="">
          {t('app.req.made.copied')}
        </Typography>
      )}
      {qr && (
        <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
          <Box sx={{ display: 'inline-flex', p: 1, background: '#fff', borderRadius: 1, flex: 'none' }}>
            <QRCodeSVG
              value={link}
              size={200}
              level="L"
              bgColor="#ffffff"
              fgColor="#000000"
              marginSize={2}
              role="img"
              aria-label={t('app.req.made.qrLabel')}
              data-req-qr=""
            />
          </Box>
          <Typography variant="body2" color="text.secondary">
            {t('app.req.made.qr')}
          </Typography>
        </Stack>
      )}
    </Stack>
  );
};

export const RequestProof: React.FC = () => {
  const tr = useT();
  const { t } = tr;
  const records = useRecords();
  const [kind, setKind] = useState<Kind>('similarity');
  const [op, setOp] = useState<Op>('at-most');
  const [percent, setPercent] = useState('');
  const [variety, setVariety] = useState('');
  const [panel, setPanel] = useState('1');
  const [form, setForm] = useState(DISTINCT_SCHEMAS[0]);
  const [against, setAgainst] = useState('');
  const [mine, setMine] = useState('');
  const [by, setBy] = useState('');
  const [org, setOrg] = useState('');
  const [nonce, setNonce] = useState(newRequestNonce);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [made, setMade] = useState<{ link: string; code: string }>();

  const schema = kind === 'identity' ? IDENTITY_SCHEMA : SIMILARITY_SCHEMA;
  const draft: ProofRequest = useMemo(
    () =>
      kind === 'distinct'
        ? {
            kind: 'veilcore-proof-request',
            v: 1,
            route: 'distinct',
            schema: form,
            against: code(against),
            ...(code(mine) ? { record: code(mine) } : {}),
            by: oneLine(by),
            org: oneLine(org),
            nonce,
          }
        : {
            kind: 'veilcore-proof-request',
            v: 1,
            route: 'lab',
            schema,
            op,
            bound: storedPercent(percent) ?? '',
            variety: variety.trim(),
            panel: LAB_FORMS[schema].panels.includes(panel) ? panel : '1',
            by: oneLine(by),
            org: oneLine(org),
            nonce,
          },
    [kind, form, against, mine, by, org, nonce, schema, op, percent, variety, panel],
  );
  const problem = requestProblem(draft);

  // A request sealed in this browser, newest first: its link again, from its own sealed fields.
  // The one just sealed is shown above with its link: once, not again in the list.
  const mineSealed = records.filter(
    (r) => isRequestRecord(r) && r.document && readRequestText(r.notes) && (!made || r.recordFingerprint !== made.code),
  );
  const madeDate = useRecordDate(made?.code);

  const seal = async () => {
    setTried(true);
    if (problem || busy) return;
    setBusy(true);
    setError(undefined);
    let id: string | undefined;
    try {
      const sealed = await sealDocumentRecord(await requestSealInput(draft, t('app.req.sealedTitle')));
      id = sealed.id;
      const record = createRecord({ ...sealed, deviceOnly: true });
      setMade({
        link: requestLink(
          documentFieldsOf(record as unknown as DocumentRecordLike) as unknown as DocumentFields,
          CANONICAL_ORIGIN,
        ),
        code: record.recordFingerprint ?? '',
      });
    } catch (e) {
      if (id) forgetUnusedKeys(id);
      setError(errorWords(e, tr));
    } finally {
      setBusy(false);
    }
  };

  const fieldError = (key: AppKey) => tried && problem === key;

  return (
    <Container component="main" maxWidth="sm" sx={{ py: { xs: 4, md: 6 }, overflowWrap: 'anywhere' }} data-req-page="">
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        {t('app.req.title')}
      </Typography>
      <Typography variant="body1" sx={{ mb: 1 }}>
        {t('app.req.intro')}
      </Typography>
      <Box sx={{ mb: 3 }}>
        <RequestStatus />
      </Box>

      {made ? (
        <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-req-made="">
          <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
            {t('app.req.made.title')}
          </Typography>
          <Typography variant="body1" sx={{ mb: 1 }} data-req-terms="">
            {termsWords(draft, tr)}
          </Typography>
          {/* Whether it has its date on Midnight yet: the holder can't answer before it does. */}
          <Stack spacing={1.5} sx={{ mb: 2 }} data-req-made-date="">
            <DocumentDateView proof={madeDate.proof} anchor={madeDate.anchor} />
            <Fact label={t('app.doc.k.proofCode')} mono>
              {made.code}
            </Fact>
            <Typography variant="body2" color="text.secondary">
              {t('app.req.made.codeHelp')}
            </Typography>
          </Stack>
          <Typography variant="body2" sx={{ mb: 1 }} data-req-made-next="">
            {t('app.req.made.next')}
          </Typography>
          <Typography variant="body2" sx={{ mb: 2 }} data-req-made-pick="">
            {t('app.req.gap.pick')}
          </Typography>
          <RequestLinkBox link={made.link} />
          <Box sx={{ mt: 2 }}>
            <Button
              variant="text"
              onClick={() => {
                // A new request is a new record: a fresh nonce, the same terms to start from.
                setNonce(newRequestNonce());
                setMade(undefined);
                setTried(false);
              }}
            >
              {t('app.req.made.another')}
            </Button>
          </Box>
        </Paper>
      ) : (
        <Paper sx={{ p: { xs: 2.5, md: 3 } }}>
          <Stack spacing={2.5}>
            <TextField
              select
              label={t('app.req.f.route')}
              value={kind}
              onChange={(e) => setKind(e.target.value as Kind)}
              fullWidth
              data-req-kind={kind}
            >
              {KINDS.map((k) => (
                <MenuItem key={k} value={k}>
                  {t(KIND_KEY[k])}
                </MenuItem>
              ))}
            </TextField>
            {kind === 'distinct' ? (
              <>
                <TextField
                  select
                  label={t('app.req.f.form')}
                  value={form}
                  onChange={(e) => setForm(e.target.value)}
                  fullWidth
                >
                  {DISTINCT_SCHEMAS.map((s) => (
                    <MenuItem key={s} value={s}>
                      {schemaWords(s, tr)}
                    </MenuItem>
                  ))}
                </TextField>
                <Typography variant="body2" color="text.secondary" data-req-k="">
                  {t('app.req.f.k', { k: String(distinctK(form)) })}
                </Typography>
                <TextField
                  label={t('app.req.f.against')}
                  value={against}
                  onChange={(e) => setAgainst(e.target.value)}
                  error={fieldError('app.req.bad.against')}
                  helperText={fieldError('app.req.bad.against') ? t('app.req.bad.against') : t('app.req.f.againstHelp')}
                  fullWidth
                  slotProps={{ htmlInput: { spellCheck: false, autoComplete: 'off' } }}
                />
                <TextField
                  label={t('app.req.f.record')}
                  value={mine}
                  onChange={(e) => setMine(e.target.value)}
                  error={fieldError('app.req.bad.record')}
                  helperText={fieldError('app.req.bad.record') ? t('app.req.bad.record') : t('app.req.f.recordHelp')}
                  fullWidth
                  slotProps={{ htmlInput: { spellCheck: false, autoComplete: 'off' } }}
                />
                <Alert severity="info" variant="outlined">
                  {t('app.req.f.distinctNote')}
                </Alert>
              </>
            ) : (
              <>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField
                    select
                    label={t('app.req.f.op')}
                    value={op}
                    onChange={(e) => setOp(e.target.value as Op)}
                    sx={{ minWidth: 160 }}
                  >
                    <MenuItem value="at-most">{t('app.req.op.atMost')}</MenuItem>
                    <MenuItem value="at-least">{t('app.req.op.atLeast')}</MenuItem>
                  </TextField>
                  <TextField
                    label={t('app.req.f.percent')}
                    value={percent}
                    onChange={(e) => setPercent(e.target.value)}
                    error={fieldError('app.req.bad.bound')}
                    helperText={fieldError('app.req.bad.bound') ? t('app.req.bad.bound') : t('app.req.f.percentHelp')}
                    slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                    fullWidth
                  />
                </Stack>
                <TextField
                  label={t('app.req.f.variety')}
                  value={variety}
                  onChange={(e) => setVariety(e.target.value)}
                  error={fieldError('app.req.bad.variety')}
                  helperText={fieldError('app.req.bad.variety') ? t('app.req.bad.variety') : t('app.req.f.varietyHelp')}
                  slotProps={{ htmlInput: { inputMode: 'numeric' } }}
                  fullWidth
                />
                <TextField
                  select
                  label={t('app.req.f.panel')}
                  value={LAB_FORMS[schema].panels.includes(panel) ? panel : '1'}
                  onChange={(e) => setPanel(e.target.value)}
                  fullWidth
                >
                  {LAB_FORMS[schema].panels.map((p) => (
                    <MenuItem key={p} value={p}>
                      {t(PANEL_KEYS[p])}
                    </MenuItem>
                  ))}
                </TextField>
              </>
            )}
            <TextField
              label={t('app.req.f.by')}
              value={by}
              onChange={(e) => setBy(e.target.value)}
              error={fieldError('app.req.bad.by')}
              helperText={fieldError('app.req.bad.by') ? t('app.req.bad.by') : t('app.req.f.byHelp')}
              required
              fullWidth
              slotProps={{ htmlInput: { maxLength: 120 } }}
            />
            <TextField
              label={t('app.req.f.org')}
              value={org}
              onChange={(e) => setOrg(e.target.value)}
              fullWidth
              slotProps={{ htmlInput: { maxLength: 120 } }}
            />
            {!problem && (
              <Alert severity="info" variant="outlined" data-req-preview="">
                {t('app.req.preview', { terms: termsWords(draft, tr) })}
              </Alert>
            )}
            <Typography variant="body2" color="text.secondary">
              {t('app.req.privacy')}
            </Typography>
            <Typography variant="body2" color="text.secondary" data-req-pick="">
              {t('app.req.gap.pick')}
            </Typography>
            <DetailsFold name="req-gaps" label={t('app.req.gaps.title')}>
              <RequestGaps route={draft.route} k={draft.route === 'distinct' ? distinctK(draft.schema) : undefined} />
            </DetailsFold>
            {tried && problem && (
              <Alert severity="error" variant="outlined" data-req-problem={problem.split('.').pop()}>
                {t(problem)}
              </Alert>
            )}
            {error && (
              <Alert severity="error" variant="outlined">
                {error}
              </Alert>
            )}
            <Box>
              <Button
                variant="contained"
                size="large"
                onClick={() => void seal()}
                disabled={busy}
                data-req-seal=""
                aria-describedby="seal-consent"
              >
                {busy ? t('app.req.sealing') : t('app.req.seal')}
              </Button>
              <SealConsent mt={1.5} />
            </Box>
          </Stack>
        </Paper>
      )}

      {mineSealed.length > 0 && (
        <Paper sx={{ p: { xs: 2.5, md: 3 }, mt: 3 }} data-req-mine={String(mineSealed.length)}>
          <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>
            {t('app.req.mine.title')}
          </Typography>
          <Stack spacing={2.5}>
            {mineSealed.map((r) => {
              const req = readRequestText(r.notes);
              if (!req) return null;
              return (
                <Box key={r.id}>
                  <Typography variant="body2" sx={{ mb: 1 }}>
                    {termsWords(req, tr)}{' '}
                    <Link component={RouterLink} to={`/record/${r.id}`}>
                      {t('app.req.mine.record')}
                    </Link>
                  </Typography>
                  <Typography
                    variant="caption"
                    component="p"
                    sx={{ mb: 1, fontFamily: 'monospace' }}
                    data-req-mine-code={r.recordFingerprint}
                  >
                    {t('app.doc.k.proofCode')}: {r.recordFingerprint}
                  </Typography>
                  <RequestLinkBox
                    link={requestLink(
                      documentFieldsOf(r as unknown as DocumentRecordLike) as unknown as DocumentFields,
                      CANONICAL_ORIGIN,
                    )}
                    qr={false}
                  />
                </Box>
              );
            })}
          </Stack>
        </Paper>
      )}
    </Container>
  );
};
