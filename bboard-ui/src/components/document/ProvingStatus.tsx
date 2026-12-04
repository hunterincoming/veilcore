// What a claim panel shows while this device proves (ProveNumber, TwoRecordClaims,
// LabSignaturePanel): the bar, the step it is on, and to keep the page open and on screen. A
// claim can take minutes on a phone, and a phone stops the page if its screen locks or another
// app comes to the front. Shown only while proving: nothing on the screen at rest.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Box, LinearProgress, Typography } from '@mui/material';
import { useT } from '../../i18n/app';
import { progressWords } from '../chain/progress-words';

export const ProvingStatus: React.FC<{ progress?: string }> = ({ progress }) => {
  const tr = useT();
  const { t } = tr;
  return (
    <Box role="status">
      <LinearProgress sx={{ mb: 0.5 }} />
      {/* In the visitor's language: the claim code words its steps in English (progress-words.ts). */}
      <Typography variant="body2">{progressWords(progress, tr)}</Typography>
      <Typography variant="body2" color="text.secondary" data-keep-on-screen="">
        {t('app.chain.keepOnScreen')}
      </Typography>
    </Box>
  );
};
