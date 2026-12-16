// "Details and limits": the one way in to everything a panel says that the holder doesn't need in
// order to decide and act (1 Dec 2026, "why do we keep over communicating"). Above the main
// button a panel keeps what it does, what goes public or is sent, any warning that depends on the
// holder's choice, and a status that says what is live; the rest goes in here, word for word.
//
// Always a visible button with the same label, right where the text was, never a footer link
// (CLAUDE.md, "Anything kept out of the default view still needs an obvious way in"). The text
// stays in the page while it is closed (kept mounted), so the unit tests still reach it. Error and
// refusal messages never go in here, and the check pages outsiders rely on keep their limits in
// full: on the two-record check page they sit, every word, under a fold of their own named "What
// this doesn't show" (TwoClaimCheck.tsx), below what was proved.
//
// A fold never sits inside another fold (docs/complexity-budget.md, levels of "More": a screen's
// budget is one). On a panel that is on the page as it loads, the text opens in place. On a panel
// that is itself under a "More" (`sheet`: the two-record claims, under "More ways to prove"), the
// same button opens the same text as a sheet over the page instead, with one Close button: a
// surface of its own, like the keep-safe sheet, with nothing further to open inside it. The
// budget test picks a claim and checks both (e2e/complexity-budget.spec.ts).
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useId, useRef, useState } from 'react';
import { Box, Button, Collapse, Dialog, DialogActions, DialogContent, DialogTitle, Stack } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import OpenInFullIcon from '@mui/icons-material/OpenInFull';
import { useT } from '../i18n/app';

export const DetailsFold: React.FC<{
  /** Which panel's this is: `data-details-toggle` and `data-details` carry it, for tests. */
  name: string;
  /** The id of the text's container, where a panel's own id must stay as it is. */
  id?: string;
  /** For a panel that is itself under a "More": a sheet over the page, never a fold in a fold. */
  sheet?: boolean;
  /** Opens when this turns true (a choice that makes the folded warnings matter); it can still be closed. */
  openWhen?: boolean;
  /**
   * The button's words, where "Details and limits" alone wouldn't say what is inside because the
   * fold sits under one box rather than a panel (the lot ID rules under the Lot ID box).
   */
  label?: string;
  children: React.ReactNode;
}> = ({ name, id, sheet = false, openWhen = false, label, children }) => {
  const { t } = useT();
  const made = useId();
  const textId = id ?? made;
  const box = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(openWhen);
  useEffect(() => {
    if (openWhen) setShown(true);
  }, [openWhen]);
  const button = {
    color: 'inherit',
    sx: { minHeight: 44, px: 0, fontWeight: 700 },
    'data-details-toggle': name,
  } as const;
  if (sheet)
    return (
      <Box ref={box}>
        <Button
          {...button}
          onClick={() => setShown(true)}
          aria-haspopup="dialog"
          aria-controls={textId}
          endIcon={<OpenInFullIcon sx={{ fontSize: '1rem !important' }} />}
          data-details-kind="sheet"
        >
          {t('app.common.details')}
        </Button>
        {/* Kept mounted and in place (no portal): closed, the words are still in the panel. Its
            container is this box, not the page: with the page as container, everything outside
            the sheet's own element is hidden from screen readers while it is open, and in place
            that would be the whole app, the sheet included. */}
        <Dialog
          open={shown}
          onClose={() => setShown(false)}
          keepMounted
          disablePortal
          container={() => box.current}
          fullWidth
          maxWidth="sm"
          scroll="paper"
          aria-labelledby={`${textId}-title`}
          data-details-sheet={name}
        >
          <DialogTitle component="h2" id={`${textId}-title`}>
            {t('app.common.details')}
          </DialogTitle>
          <DialogContent id={textId} data-details={name} data-details-open={shown ? 'open' : 'closed'}>
            <Stack spacing={2}>{children}</Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            {/* Its name says what it closes; it starts with the word on the button (WCAG 2.5.3). */}
            <Button
              variant="outlined"
              onClick={() => setShown(false)}
              sx={{ minHeight: 44 }}
              aria-label={t('app.common.closeDetails')}
              data-details-close={name}
            >
              {t('app.common.close')}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    );
  return (
    <Box>
      <Button
        {...button}
        onClick={() => setShown(!shown)}
        aria-expanded={shown}
        aria-controls={textId}
        endIcon={shown ? <ExpandLessIcon /> : <ExpandMoreIcon />}
        data-details-kind="fold"
      >
        {label ?? t('app.common.details')}
      </Button>
      <Collapse in={shown} id={textId} data-details={name} data-details-open={shown ? 'open' : 'closed'}>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {children}
        </Stack>
      </Collapse>
    </Box>
  );
};
