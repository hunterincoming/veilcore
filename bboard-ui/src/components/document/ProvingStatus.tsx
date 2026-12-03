// What a claim panel shows while this device proves (ProveNumber, TwoRecordClaims,
// LabSignaturePanel): the bar, the step it is on, and to keep the page open and on screen. A
// claim can take minutes on a phone, and a phone stops the page if its screen locks or another
// app comes to the front. Shown only while proving: nothing on the screen at rest.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Box, LinearProgress, Typography } from '@mui/material';
import { useT } from '../../i18n/app';

export const ProvingStatus: React.FC<{ progress?: string }> = ({ progress }) => {
  const { t } = useT();
  return (
    <Box role="status">
      <LinearProgress sx={{ mb: 0.5 }} />
      <Typography variant="body2">{progress}</Typography>
      <Typography variant="body2" color="text.secondary" data-keep-on-screen="">
        {t('app.chain.keepOnScreen')}
      </Typography>
    </Box>
  );
};
