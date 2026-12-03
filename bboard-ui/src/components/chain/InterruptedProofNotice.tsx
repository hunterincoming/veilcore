// A claim whose page was reloaded or killed while this device was proving it (a phone out of
// memory, a locked screen): said on whatever app page comes back, until closed. Only for a page
// that died before the transaction went to the sponsor, so "nothing was sent" is true
// (veilcore/chain/proof-underway.ts). One that died while sending is watched for instead, and
// the record's claim panel says that (pending-calls.ts, PendingCallNotice).
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useSyncExternalStore } from 'react';
import { Alert } from '@mui/material';
import { useT } from '../../i18n/app';
import {
  checkInterruptedProofs,
  dismissInterruptedProofs,
  interruptedProofs,
  onProofNotesChange,
} from '../../veilcore/chain/proof-underway';

export const InterruptedProofNotice: React.FC = () => {
  const { t } = useT();
  const stopped = useSyncExternalStore(onProofNotesChange, interruptedProofs, interruptedProofs);
  useEffect(() => {
    void checkInterruptedProofs();
  }, []);
  if (stopped.length === 0) return null;
  return (
    <Alert
      severity="warning"
      variant="outlined"
      onClose={dismissInterruptedProofs}
      sx={{ mb: 2 }}
      data-proof-interrupted={stopped.length}
    >
      {t('app.chain.proofInterrupted')}
    </Alert>
  );
};
