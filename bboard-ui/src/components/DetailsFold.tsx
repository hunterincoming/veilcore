// "Details and limits": the one fold for everything a panel says that the holder doesn't need in
// order to decide and act (1 Dec 2026, "why do we keep over communicating"). Above the main
// button a panel keeps what it does, what goes public or is sent, any warning that depends on the
// holder's choice, and a status that says what is live; the rest goes in here, word for word.
//
// Always a visible button with the same label, right where the folded text was, never a footer
// link (CLAUDE.md, "Anything kept out of the default view still needs an obvious way in"). Folded,
// the text stays in the page (Collapse keeps it mounted), so a screen reader's find, the browser's
// find and the unit tests still reach it. Error and refusal messages never go in here, and the
// check pages outsiders rely on keep their limits in full.
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useId, useState } from 'react';
import { Box, Button, Collapse, Stack } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import { useT } from '../i18n/app';

export const DetailsFold: React.FC<{
  /** Which panel's fold this is: `data-details-toggle` and `data-details` carry it, for tests. */
  name: string;
  /** Opens when this turns true (a choice that makes the folded warnings matter); it can still be closed. */
  openWhen?: boolean;
  children: React.ReactNode;
}> = ({ name, openWhen = false, children }) => {
  const { t } = useT();
  const id = useId();
  const [shown, setOpen] = useState(openWhen);
  useEffect(() => {
    if (openWhen) setOpen(true);
  }, [openWhen]);
  return (
    <Box>
      <Button
        color="inherit"
        onClick={() => setOpen(!shown)}
        aria-expanded={shown}
        aria-controls={id}
        endIcon={shown ? <ExpandLessIcon /> : <ExpandMoreIcon />}
        sx={{ minHeight: 44, px: 0, fontWeight: 700 }}
        data-details-toggle={name}
      >
        {t('app.common.details')}
      </Button>
      <Collapse in={shown} id={id} data-details={name} data-details-open={shown ? 'open' : 'closed'}>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {children}
        </Stack>
      </Collapse>
    </Box>
  );
};
