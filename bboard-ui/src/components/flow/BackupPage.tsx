// /backup: the backup on its own page, for "Save my backup" on Home, and for a license waiting
// on it (it goes back there when done: backup-return.ts). The same screen as a seal's last step.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Box } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { AppHeader } from '../AppHeader';
import { BackupStep } from './BackupStep';
import { FlowFrame } from './FlowFrame';
import { useT } from '../../i18n/app';
import { takeBackupReturn } from './backup-return';

export const BackupPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useT();
  return (
    <Box>
      <AppHeader />
      <FlowFrame section="log">
        {/* The same step a new record ends on: with nothing saved with VeilCore yet, this
            device's lock is offered beside the file where the device unlocks a passkey itself
            (BackupStep offersLock), and the file alone everywhere else. Either one finishes. */}
        <BackupStep
          title={t('app.backup.title')}
          finishLabel={t('app.backup.done')}
          onDone={() => void navigate(takeBackupReturn() ?? '/records')}
          wayBackFor={[]}
        />
      </FlowFrame>
    </Box>
  );
};
