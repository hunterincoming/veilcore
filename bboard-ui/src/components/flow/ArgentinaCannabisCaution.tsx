// Cannabis in Argentina, before sealing (Argentina legal review, F-S7, 3 Dec 2026): for someone
// growing outside REPROCANN or a licence, a dated record is dated evidence of holding plants or
// seeds (Ley 23.737). Shown right under the species box once the species looks like cannabis (that
// box is under the plant form's "More", review of #316), and again on the review screen before the
// seal button, as text with nothing to tap (Argentina audit, 17 Dec 2026). In Spanish, or in the
// visitor's language on a device set to an Argentine time zone (veilcore/argentina-cannabis.ts).
// The review's text, word for word.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Alert, AlertTitle } from '@mui/material';
import { useT } from '../../i18n/app';

export const ArgentinaCannabisCaution: React.FC = () => {
  const { t } = useT();
  return (
    <Alert severity="warning" variant="outlined" data-ar-cannabis="">
      <AlertTitle>{t('app.argentina.cannabisTitle')}</AlertTitle>
      <span data-ar-cannabis-text="">{t('app.argentina.cannabisText')}</span>
    </Alert>
  );
};
