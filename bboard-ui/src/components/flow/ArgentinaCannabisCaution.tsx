// Cannabis in Argentina, before sealing (Argentina legal review, F-S7, 3 Dec 2026): for someone
// growing outside REPROCANN or a licence, a dated record is dated evidence of holding plants or
// seeds (Ley 23.737). Shown on the review screen of a plant whose species looks like cannabis,
// folded: one visible button with its own name (the way in), the review's text word for word
// inside. Never on a default screen for any other plant.
// SPDX-License-Identifier: Apache-2.0

import React, { useId, useState } from 'react';
import { Box, Button, Collapse, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import { useT } from '../../i18n/app';

export const ArgentinaCannabisCaution: React.FC = () => {
  const { t } = useT();
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <Box data-ar-cannabis="">
      <Button
        color="inherit"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={id}
        endIcon={open ? <ExpandLessIcon /> : <ExpandMoreIcon />}
        sx={{ minHeight: 44, px: 0, fontWeight: 700, textAlign: 'left' }}
        data-ar-cannabis-toggle=""
      >
        {t('app.argentina.cannabisToggle')}
      </Button>
      <Collapse in={open} id={id} data-ar-cannabis-open={open ? 'open' : 'closed'}>
        <Typography variant="body2" sx={{ pt: 0.5 }} data-ar-cannabis-text="">
          {t('app.argentina.cannabisText')}
        </Typography>
      </Collapse>
    </Box>
  );
};
