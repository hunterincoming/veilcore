// /removed: the plain done screen after "Remove VeilCore from this device" (security review B2).
//
// Says what this browser no longer holds, and what is still kept elsewhere: the locked records
// at VeilCore, the saved copy, any backup file (often in Downloads). Shown only right after a
// removal on this tab (device-wipe.ts takeWipeDone); opened any other way it goes to the home
// page. Opening it deletes nothing: the wipe ran before the page loaded (main.tsx finishWipe),
// and only this site's own page can ask for that.
// SPDX-License-Identifier: Apache-2.0

import React, { useState } from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { Navigate, Link as RouterLink } from 'react-router-dom';
import DoneIcon from '@mui/icons-material/CheckCircle';
import { useT } from '../../i18n/app';
import { takeWipeDone } from '../../veilcore/device-wipe';

export const RemovedPage: React.FC = () => {
  const { t } = useT();
  const [done] = useState(() => takeWipeDone());
  if (done?.mode !== 'remove') return <Navigate to="/" replace />;
  return (
    <Box
      sx={{ maxWidth: 560, mx: 'auto', px: 2, py: { xs: 4, md: 6 } }}
      data-removed={done.complete ? 'all' : 'partly'}
    >
      <Stack spacing={2}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <DoneIcon color="success" aria-hidden="true" />
          <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
            {t('app.wipe.done.title')}
          </Typography>
        </Stack>
        <Typography variant="body1">{t('app.wipe.done.text')}</Typography>
        {!done.complete && (
          <Alert severity="warning" variant="outlined" data-removed-partial="">
            {t('app.wipe.done.partial')}
          </Alert>
        )}
        <Typography variant="body2" color="text.secondary">
          {t('app.wipe.done.stays')}
        </Typography>
        {/* What a page can't delete itself: the browser's own copies of pages (HTTP cache) and a
            passkey saved in the device's password manager (security review of PR 319). */}
        <Typography variant="body2" color="text.secondary" data-removed-browser="">
          {t('app.wipe.done.browser')}
        </Typography>
        <Typography variant="body2">{t('app.wipe.done.close')}</Typography>
        <Box>
          <Button component={RouterLink} to="/" variant="outlined" sx={{ minHeight: 44 }}>
            {t('app.wipe.done.home')}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
};
