// The progress line under a real call, and its error. Says what is happening, in order:
// preparing, proving on this device, the sponsor paying the fee, waiting for the network.
// The error is shown in plain words (chainProblem); the raw error stays on the element's
// data-error attribute for test scripts and support, not on screen.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Alert, CircularProgress, Stack, Typography } from '@mui/material';
import { chainProblem, isMidnightPaused } from '../flow/log-flow-state';
import { useT } from '../../i18n/app';
import { progressWords } from './progress-words';
import { SupportDetails } from '../SupportDetails';
import type { SupportStep } from '../../veilcore/support-details';
import { CODE_FONT } from '../../config/theme';
import { usePendingCalls } from './usePendingCalls';
import { PendingCallNotice } from './PendingCallNotice';
import type { PendingCall } from '../../veilcore/chain/pending-calls';

export const ChainStatusLine: React.FC<{
  busy: boolean;
  progress?: string;
  error?: string;
  /** What "Copy details for support" names as the failing step. */
  step?: SupportStep;
  /**
   * An earlier call about this screen's records that may still land, landed after all, or
   * couldn't be checked (useChainCall `pending`): said here when no error already says it.
   */
  pending?: { held?: PendingCall; settled?: PendingCall };
}> = ({ busy, progress, error, step = 'key date stamp', pending }) => {
  const tr = useT();
  // Re-drawn when Midnight answers for a call this error names (chainProblem words it then).
  usePendingCalls();
  return (
    <>
      {/* Busy with an error showing: held after a call that may still land (useChainCall). */}
      {busy && !error && (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }} role="status" aria-live="polite">
          <CircularProgress size={18} />
          <Typography variant="body2" color="text.secondary">
            {progressWords(progress, tr) ?? tr.t('app.chain.working')}
          </Typography>
        </Stack>
      )}
      {error && (
        // Paused while Midnight can't be reached is not a failure: said calmly, not in red.
        <Alert severity={isMidnightPaused(error) ? 'info' : 'error'} variant="outlined" data-error={error}>
          {chainProblem(error, tr).text}
          <SupportDetails step={step} error={error} />
        </Alert>
      )}
      {pending && <PendingCallNotice held={error ? undefined : pending.held} settled={pending.settled} />}
    </>
  );
};

/** Transaction details, shown in full: Midnight's explorers have no per-transaction link. */
export const TxLine: React.FC<{ label: string; txHash: string; blockHeight: number }> = ({
  label,
  txHash,
  blockHeight,
}) => {
  const { t } = useT();
  return (
    <Typography
      variant="caption"
      color="text.secondary"
      sx={{ display: 'block', wordBreak: 'break-all', fontFamily: CODE_FONT }}
    >
      {t('app.chain.txLine', { label, tx: txHash, block: String(blockHeight) })}
    </Typography>
  );
};
