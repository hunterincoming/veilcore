// Shown only when the registry said this browser's key was handed over to new keys on another
// device (veilcore/key-changed.ts): what happened, and the way back (the new backup file).
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Alert, Box, Button } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useT } from '../../i18n/app';
import { useKeyChanged } from '../../veilcore/key-changed';

export const KeyChangedNotice: React.FC = () => {
  const { t } = useT();
  const navigate = useNavigate();
  if (!useKeyChanged()) return null;
  return (
    <Alert severity="warning" variant="outlined" data-key-changed="">
      {t('app.handover.keyChanged')}
      <Box sx={{ mt: 1 }}>
        <Button variant="contained" onClick={() => void navigate('/restore')} sx={{ minHeight: 44 }}>
          {t('app.handover.keyChangedRestore')}
        </Button>
      </Box>
    </Alert>
  );
};
