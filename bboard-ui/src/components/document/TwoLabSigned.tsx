// The lab part of a two-record check page (TwoClaimCheck.tsx), shown only when the link names both
// records' laboratory signatures (two-record-claims.ts `attestedFirst`, `attestedSecond`). The
// check itself is chain/claim-check.ts checkTwoClaim: each proveAttested call is read on Midnight
// and must be on exactly the record commitment the two-record proof published in its place
// (compareTwoLab), in this browser. This part says what that shows, whose key it is as far as the
// page can tell (the same words the one-number check page uses), and the gap: until a published
// list of laboratory keys exists, whose key it is rests on what the key says.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Alert, Box, Paper, Stack, Typography } from '@mui/material';
import type { LabVerdict } from '../../veilcore/claim-link';
import { twoRecordStatusKey, type TwoClaim, type TwoKind, type TwoVerdict } from '../../veilcore/two-record-claims';
import { TWO_RECORD_LAB_RUN_ON_MAINNET } from '../../config/copy';
import { signerLabel, type ResolvedAttestation } from '../../veilcore/attesters';
import { labIdentitySeverity } from '../../veilcore/lab-identity-words';
import { keyShort } from '../../veilcore/lab-key-text';
import { useT } from '../../i18n/app';
import type { Translator } from '../../i18n/translate';
import { errorReason } from '../../i18n/error-words';
import { NameCheckText } from '../NameCheckText';
import { withdrawnWords } from '../lab/signer-words';
import { Fact } from './DocumentParts';
import { claimDay } from '../verify/verdict';

type OkLab = Extract<LabVerdict, { ok: true }>;

/** Who signed, in the words that follow "signed by": the lab as its binding names it, else the key. */
const whoOf = (lab: OkLab, tr: Translator): string =>
  lab.signer?.kind === 'bound'
    ? signerLabel(lab.signer.attestation as ResolvedAttestation, 'Signed by', Date.now(), tr).who
    : tr.t('app.tworec.lab.key', { key: keyShort(lab.attester) });

/** Where a signature was published: its block, and its UTC day when known (as the rest of the page). */
const blockOf = (lab: OkLab, tr: Translator): string => {
  const day = lab.blockTime !== undefined ? claimDay(tr, lab.blockTime) : undefined;
  return `${lab.blockHeight ?? '?'}${day ? ` (${day})` : ''}`;
};

/** One record's signer, in the one-number check page's words (ClaimCheck.tsx). */
const SignerLine: React.FC<{ label: string; lab: OkLab; v2: boolean }> = ({ label, lab, v2 }) => {
  const tr = useT();
  const { t } = tr;
  const words =
    lab.signer?.kind === 'bound'
      ? signerLabel(lab.signer.attestation as ResolvedAttestation, 'Signed by', Date.now(), tr)
      : null;
  return (
    <Stack spacing={1} data-two-lab-signer={lab.signer?.kind ?? 'none'}>
      <Typography variant="subtitle2" component="h3">
        {label}
      </Typography>
      <Alert severity={words ? labIdentitySeverity(words.identity.level) : 'info'} variant="outlined">
        {words ? (
          <>
            {words.lead}
            {t('app.common.period')}
            <NameCheckText label={words} />
          </>
        ) : lab.signer?.kind === 'retracted' ? (
          withdrawnWords(lab.signer, v2, tr)
        ) : lab.signer?.kind === 'conflict' ? (
          t('app.claim.check.labConflict')
        ) : (
          t('app.claim.check.labUnidentified')
        )}
      </Alert>
      <Fact label={t('app.claim.check.labKey')} mono>
        {lab.attester}
      </Fact>
    </Stack>
  );
};

export const TwoLabSigned: React.FC<{ link: TwoClaim; verdict: TwoVerdict | undefined; kind: TwoKind }> = ({
  link,
  verdict,
  kind,
}) => {
  const tr = useT();
  const { t } = tr;
  if (!link.attestedFirst || !link.attestedSecond || !verdict?.ok || !verdict.labs) return null;
  const [a, b] = verdict.labs;
  const labels = [
    t(kind === 'distinct' ? 'app.tworec.check.first' : 'app.tworec.check.earlier'),
    t(kind === 'distinct' ? 'app.tworec.check.second' : 'app.tworec.check.correction'),
  ];
  const failed = [a, b].flatMap((l, i) => (l.ok ? [] : [{ label: labels[i], reason: l.reason }]));
  return (
    <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-two-lab={failed.length === 0 ? 'ok' : 'failed'}>
      <Typography variant="overline" sx={{ display: 'block', mb: 1 }}>
        {t('app.tworec.lab.title')}
      </Typography>
      {/* Its own status: a link naming both lab signatures hasn't run on mainnet yet (config/copy.ts). */}
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ mb: 1 }}
        data-two-lab-status={twoRecordStatusKey(TWO_RECORD_LAB_RUN_ON_MAINNET).split('.').pop()}
      >
        {t(twoRecordStatusKey(TWO_RECORD_LAB_RUN_ON_MAINNET))}
      </Typography>
      {failed.length > 0 || !a.ok || !b.ok ? (
        <Stack spacing={1}>
          {failed.map((f) => (
            <Alert key={f.label} severity="error" variant="outlined" data-two-lab-failed="">
              {t('app.tworec.lab.failed', { which: f.label, reason: errorReason(f.reason, tr) })}
            </Alert>
          ))}
        </Stack>
      ) : (
        <Stack spacing={1.5}>
          <Typography variant="body1" data-two-lab-statement="">
            {/* One name for both only when both are named the same way (a binding on one record only
                names the lab there, not on the other). */}
            {a.attester === b.attester && whoOf(a, tr) === whoOf(b, tr)
              ? t('app.tworec.lab.both', { who: whoOf(a, tr), first: blockOf(a, tr), second: blockOf(b, tr) })
              : t('app.tworec.lab.each', {
                  first: whoOf(a, tr),
                  second: whoOf(b, tr),
                  firstBlock: blockOf(a, tr),
                  secondBlock: blockOf(b, tr),
                })}
          </Typography>
          <Typography variant="body2" data-two-lab-binding="">
            {t('app.tworec.lab.binding')}
          </Typography>
          <SignerLine label={labels[0]} lab={a} v2={!!link.attestedFirst.bindingSalt} />
          <SignerLine label={labels[1]} lab={b} v2={!!link.attestedSecond.bindingSalt} />
          <Box>
            <Typography variant="body2" color="text.secondary" data-two-lab-whose="">
              {t('app.tworec.lab.whose')}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {t('app.claim.check.labFieldSecret')}
            </Typography>
          </Box>
        </Stack>
      )}
    </Paper>
  );
};
