// What a claim panel says about an earlier call about the same records (usePendingAbout): that it
// may still land, so not to send it again before its time; or that it landed after all.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Alert, Button } from '@mui/material';
import { useT } from '../../i18n/app';
import type { Translator } from '../../i18n/translate';
import { errorWords, messageOf } from '../../i18n/error-words';
import { clockTime, unconfirmedTxOf } from '../../veilcore/chain/unconfirmed';
import { dismissPending, type PendingCall } from '../../veilcore/chain/pending-calls';
import { chainProblem } from '../flow/log-flow-state';

/**
 * A claim's error as a panel keeps it: in the language, except a "couldn't confirm", kept as it
 * was said so the panel can say Midnight's answer once it comes (shownError).
 */
export const keptError = (e: unknown, tr: Translator): string =>
  unconfirmedTxOf(messageOf(e)) ? messageOf(e) : errorWords(e, tr);

/** A kept error on screen: a "couldn't confirm" in the language, or Midnight's answer for it. */
export const shownError = (error: string, tr: Translator): string =>
  unconfirmedTxOf(error) ? chainProblem(error, tr).text : error;

export const PendingCallNotice: React.FC<{ held?: PendingCall; landed?: PendingCall }> = ({ held, landed }) => {
  const tr = useT();
  if (held)
    return (
      <Alert severity="warning" variant="outlined" data-pending-call={held.identifier}>
        {tr.t('app.err.chain.stillPending', { tx: held.identifier, time: clockTime(held.ttl, tr.lang) })}
      </Alert>
    );
  if (landed)
    return (
      <Alert
        severity="info"
        variant="outlined"
        data-pending-landed={landed.identifier}
        action={
          <Button color="inherit" onClick={() => dismissPending(landed.identifier)} sx={{ minHeight: 44 }}>
            {tr.t('app.common.close')}
          </Button>
        }
      >
        {tr.t('app.err.chain.landedAfterAll', { tx: landed.identifier })}
      </Alert>
    );
  return null;
};
