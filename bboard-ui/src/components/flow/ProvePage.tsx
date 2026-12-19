// /prove/:id: one link, two people.
//
// The person who asked (this browser made the request) sees whether it has been answered.
// The holder (this browser holds the plant whose on-chain identity it names) sees what
// is being asked and one button. Anyone else is told plainly why there's nothing to do.
// The link carries an answer token in its fragment (#t=…, never sent to a server); the
// answer is accepted only with it, so a link missing it is caught before anything is
// put on the network.
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useState } from 'react';
import { Navigate, useParams, Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import {
  getProveRequest,
  answerProveRequest,
  askSubject,
  type AnswerRefusal,
  myAsk,
  tokenFromHash,
  type ClosedRequest,
  type ProveRequest,
} from '../../veilcore/prove-relay';
import { hexBytes, useRecordKeys } from '../../veilcore/record-keys';
import { getRecord, useRecords } from '../../veilcore/records';
import { chainNotReady } from '../../veilcore/chain/config';
import { useChainCall } from '../chain/useChainCall';
import { ChainStatusLine } from '../chain/ChainStatusLine';
import { ProveWatch } from '../chain/ProveWatch';
import { FlowFrame } from './FlowFrame';
import { rich, useRecordT, useT } from '../../i18n/app';
import { forKind, type RecordKind } from '../../i18n/translate';
import { isAnimal } from '../../veilcore/animal-profile';
import { isStrain } from '../../veilcore/strain-profile';
import { DatingPausedNotice } from '../DatingPausedNotice';
import { DisclosureReceipt } from '../chain/DisclosureReceipt';
import { CODE_FONT } from '../../config/theme';
import { useWayBack } from './useWayBack';
import { useLinkFragment } from '../../veilcore/link-token';

/** The prove page's frame; the language picker and the draft notice are in the one header (SiteHeader.tsx). */
const ProveFrame: React.FC<React.PropsWithChildren> = ({ children }) => (
  <>
    <FlowFrame section="prove">{children}</FlowFrame>
  </>
);

const Title: React.FC<React.PropsWithChildren> = ({ children }) => (
  <Typography variant="h4" component="h1" sx={{ fontSize: { xs: '1.7rem', md: '2.1rem' }, mb: 1 }}>
    {children}
  </Typography>
);

export const ProvePage: React.FC = () => {
  const { id = '' } = useParams();
  // The token is kept for this tab and taken out of the address (link-token.ts).
  const hash = useLinkFragment();
  const token = tokenFromHash(hash);
  const mine = myAsk(id);
  const [req, setReq] = useState<ProveRequest | ClosedRequest | null | 'loading' | { error: string }>('loading');
  useRecords();
  const allKeys = useRecordKeys();
  const { t } = useT();
  const wayBack = useWayBack();
  // The asker's own record, when this browser has it: its page says animal or strain, not plant.
  const asked = mine?.recordId ? getRecord(mine.recordId) : undefined;
  // The asker's words: the record's kind as its check page saw it when the request was made
  // (askSubject), so a checker who doesn't hold the record still reads "animal".
  const askedKind: RecordKind = mine?.subject
    ? askSubject(mine)
    : isAnimal(asked)
      ? 'animal'
      : isStrain(asked)
        ? 'strain'
        : 'plant';
  const askedT = forKind(useT(), askedKind);
  const b = (c: React.ReactNode) => <b>{c}</b>;

  useEffect(() => {
    let live = true;
    void getProveRequest(id).then((r) => live && setReq(r));
    return () => {
      live = false;
    };
  }, [id]);

  // A license request opened at the ownership address: send it where it belongs.
  if (mine?.kind === 'license') return <Navigate to={`/prove-license/${id}${hash}`} replace />;

  // The person who asked: their own page, whatever the registry says.
  if (mine) {
    const record = asked;
    return (
      <ProveFrame>
        <Title>{t('app.prove.yourRequest')}</Title>
        <Typography variant="body1" sx={{ mb: 2 }}>
          {record
            ? rich(askedT.t('app.prove.youAskedNamed'), { b }, { name: record.strainName })
            : askedT.t('app.prove.youAsked')}
        </Typography>
        <ProveWatch ask={mine} kind={askedKind} />
        {mine.recordId && (
          <Button component={RouterLink} to={`/verify/${mine.recordId}`} sx={{ mt: 2 }}>
            {askedT.t('app.prove.openCheckPage')}
          </Button>
        )}
      </ProveFrame>
    );
  }

  if (req === 'loading') {
    return (
      <ProveFrame>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <CircularProgress size={20} />
          <Typography>{t('app.prove.opening')}</Typography>
        </Stack>
      </ProveFrame>
    );
  }
  if (req === null || 'error' in req || 'closed' in req) {
    const ended = req === null || 'closed' in req;
    return (
      <ProveFrame>
        <Title>{ended ? t('app.prove.ended') : t('app.prove.cantOpen')}</Title>
        <Typography variant="body1">
          {req === null
            ? t('app.prove.expired')
            : 'closed' in req
              ? t('app.prove.answeredText')
              : t('app.lab.custody.line', { v: `${req.error.charAt(0).toUpperCase()}${req.error.slice(1)}` })}
        </Typography>
      </ProveFrame>
    );
  }

  const match = Object.values(allKeys).find((k) => k.anchor?.identity === req.identity);
  const record = match ? getRecord(match.recordId) : undefined;
  return (
    <ProveFrame>
      {match && !token ? (
        <>
          <Title>{t('app.prove.missingPart')}</Title>
          <Typography variant="body1">{t('app.prove.missingPartText')}</Typography>
        </>
      ) : match && token ? (
        <Answer req={req} token={token} recordId={match.recordId} record={record} secret={match.recordSecret} />
      ) : (
        <>
          <Title>{t('app.prove.someoneWants')}</Title>
          <Typography variant="body1" sx={{ mb: 2 }}>
            {Object.keys(allKeys).length === 0 ? wayBack.say('app.prove.noRecordsHere') : t('app.prove.notThisRecord')}
          </Typography>
          <Button variant="outlined" size="large" component={RouterLink} to="/restore" sx={{ py: 1.2 }}>
            {t('app.prove.getBack')}
          </Button>
        </>
      )}
    </ProveFrame>
  );
};

const Answer: React.FC<{
  req: ProveRequest;
  token: string;
  recordId: string;
  record?: ReturnType<typeof getRecord>;
  secret: string;
}> = ({ req, token, recordId, record, secret }) => {
  const call = useChainCall<
    { txId: string; sent: true } | { txId: string; sent: false; why: string; reason?: AnswerRefusal }
  >({
    about: [`prove:${recordId}`],
  });
  const notReady = chainNotReady();
  // An animal's or a strain's record is called that, never "this plant" (translate.ts forKind).
  // Opened fresh, this page doesn't load the holder's records (round 6: no request here carries
  // the holder key), so it can't tell which kind the key's record is: then it says "record".
  const { t } = useRecordT(record);
  const name = record?.strainName;
  const known = record !== undefined;
  const b = (c: React.ReactNode) => <b>{c}</b>;

  const prove = () =>
    call.run(async (progress) => {
      const { proveOwnershipOnChain } = await import('../../veilcore/chain/actions');
      const receipt = await proveOwnershipOnChain(hexBytes(secret), req.challenge, {
        progress,
        about: call.about,
        receipt: { kind: 'answer' },
      });
      progress('Sending the answer back…'); // shown in the visitor's language (progress-words.ts)
      const posted = await answerProveRequest(req.id, receipt.txId, token);
      return 'error' in posted
        ? {
            txId: receipt.txId,
            sent: false as const,
            why: posted.error,
            ...('reason' in posted && posted.reason ? { reason: posted.reason } : {}),
          }
        : { txId: receipt.txId, sent: true as const };
    });

  if (call.result) {
    return call.result.sent ? (
      <>
        <Title>{t('app.prove.done')}</Title>
        <Typography variant="body1" sx={{ mb: 2 }}>
          {t(known ? 'app.prove.doneText' : 'app.prove.any.doneText')}
        </Typography>
        <Button variant="contained" size="large" component={RouterLink} to={`/record/${recordId}`} sx={{ py: 1.3 }}>
          {t('app.plant.next.backTo', { name: name ?? t(known ? 'app.prove.thePlant' : 'app.prove.theRecord') })}
        </Button>
      </>
    ) : call.result.reason === 'closed' ? (
      // Someone's answer already passed the check, and the request is closed: nothing more to send.
      <>
        <Title>{t('app.prove.ended')}</Title>
        <Typography variant="body1">{t('app.prove.answeredText')}</Typography>
      </>
    ) : call.result.reason === 'refused' ? (
      <>
        <Title>{t('app.prove.refusedTitle')}</Title>
        <Typography variant="body1">{t('app.prove.refusedAnswer')}</Typography>
      </>
    ) : (
      <>
        <Title>{t('app.prove.didntSend')}</Title>
        <Typography variant="body1">{t('app.prove.sendInstead', { why: call.result.why })}</Typography>
        <Typography variant="body2" sx={{ fontFamily: CODE_FONT, wordBreak: 'break-all', my: 1 }}>
          {call.result.txId}
        </Typography>
        <Button variant="outlined" onClick={() => void navigator.clipboard.writeText(call.result?.txId ?? '')}>
          {t('app.prove.copy')}
        </Button>
      </>
    );
  }

  return (
    <Stack spacing={2}>
      <Box>
        <Title>
          {t('app.prove.title', { name: name ?? t(known ? 'app.prove.thisPlant' : 'app.prove.thisRecord') })}
        </Title>
        {req.asker ? (
          <Typography variant="body1">
            {rich(
              t('app.prove.askedBy'),
              {
                b,
                muted: (c) => (
                  <Typography component="span" variant="body2" color="text.secondary">
                    {c}
                  </Typography>
                ),
              },
              { asker: req.asker },
            )}
          </Typography>
        ) : (
          <Typography variant="body1">{t('app.prove.askedAnon')}</Typography>
        )}
      </Box>
      <Alert severity="info" variant="outlined" icon={false}>
        <Typography variant="body2">
          {rich(t(known ? 'app.prove.whatSends' : 'app.prove.any.whatSends'), { b })}
        </Typography>
      </Alert>
      {notReady ? (
        <Alert severity="warning" variant="outlined">
          {t('app.prove.testOnly')}
        </Alert>
      ) : (
        <>
          <Typography variant="body2">{t(known ? 'app.prove.answering' : 'app.prove.any.answering')}</Typography>
          <DisclosureReceipt circuits={['proveOwnership']} />
          <DatingPausedNotice on={call.paused} fee={call.feePaused} />
          <Button
            variant="contained"
            size="large"
            fullWidth
            disabled={call.busy || call.paused}
            onClick={() => void prove()}
            sx={{ py: 1.6 }}
          >
            {call.running ? t('app.prove.proving') : t('app.prove.proveIt')}
          </Button>
        </>
      )}
      <ChainStatusLine
        pending={call.pending}
        busy={call.busy}
        progress={call.progress}
        error={call.error}
        step="proving you hold a record"
      />
      <Typography variant="caption" color="text.secondary">
        {t('app.prove.fewMinutes')}
      </Typography>
    </Stack>
  );
};
