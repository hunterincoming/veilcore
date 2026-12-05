// Shown only when the registry said this browser's key was handed over to new keys on another
// device (veilcore/key-changed.ts): what happened, and the way back: the new backup file, or, if
// someone else changed them, Change the locks, which makes new locks and shows VeilCore's codes.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Alert, Box, Button } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useT } from '../../i18n/app';
import { useKeyChanged, useOnHold } from '../../veilcore/key-changed';

export const KeyChangedNotice: React.FC = () => {
  const { t } = useT();
  const navigate = useNavigate();
  const changed = useKeyChanged();
  const held = useOnHold();
  if (!changed && held) {
    // Held by VeilCore after a reversal (423): finish the change, or start one and give the codes.
    return (
      <Alert severity="warning" variant="outlined" data-key-held="">
        {t('app.handover.heldHome')}
        <Box sx={{ mt: 1 }}>
          <Button
            variant="contained"
            onClick={() => void navigate('/settings/hand-over')}
            sx={{ minHeight: 44 }}
            data-key-held-locks=""
          >
            {t('app.handover.settings.button')}
          </Button>
        </Box>
      </Alert>
    );
  }
  if (!changed) return null;
  return (
    <Alert severity="warning" variant="outlined" data-key-changed="">
      {t('app.handover.keyChanged')}
      <Box sx={{ mt: 1 }}>{t('app.handover.keyChangedCodes')}</Box>
      <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <Button variant="contained" onClick={() => void navigate('/restore')} sx={{ minHeight: 44 }}>
          {t('app.handover.keyChangedRestore')}
        </Button>
        {/* Someone else changed them: new locks here, and the two codes VeilCore needs (fourth review). */}
        <Button
          variant="outlined"
          color="inherit"
          onClick={() => void navigate('/settings/hand-over')}
          sx={{ minHeight: 44 }}
          data-key-changed-locks=""
        >
          {t('app.handover.settings.button')}
        </Button>
      </Box>
    </Alert>
  );
};
