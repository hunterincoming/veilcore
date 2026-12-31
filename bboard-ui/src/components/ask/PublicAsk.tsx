// Ask on the public pages (SiteHeader.tsx): the button only. The sheet (PublicAskSheet.tsx) and
// the answers' word lists are files of their own, fetched the first time it is pressed, so the
// landing page's first download carries neither. If they can't be fetched, Help opens instead.
// Not offered on an agreement's screens (ask/screens.ts).
// SPDX-License-Identifier: Apache-2.0

import React, { useState } from 'react';
import { Box } from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import { useI18n } from '../../i18n';
import { agreementScreen } from '../../ask/screens';
import { trackLoad } from '../site/NavProgress';
import { AskHeaderButton, askPlaceSx } from './AskHeaderButton';

type Sheet = React.ComponentType<{ open: boolean; onClose: () => void }>;

export const PublicAsk: React.FC = () => {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [Sheet, setSheet] = useState<Sheet>();
  if (agreementScreen(pathname)) return null;
  const press = () => {
    setOpen(true);
    if (Sheet) return;
    trackLoad(import('./PublicAskSheet')).then(
      (m) => setSheet(() => m.default),
      () => {
        setOpen(false);
        void navigate('/help');
      },
    );
  };
  return (
    <>
      <Box sx={{ ...askPlaceSx, display: 'flex' }}>
        <AskHeaderButton label={t('m.ask.button')} name={t('m.ask.title')} onClick={press} />
      </Box>
      {Sheet && <Sheet open={open} onClose={() => setOpen(false)} />}
    </>
  );
};
