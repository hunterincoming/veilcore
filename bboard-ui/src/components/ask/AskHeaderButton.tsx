// Ask in the header's first line: on the public pages at every width, and on the app's pages on a
// phone (AskLauncher.tsx puts it there; on a computer they have the bubble). It covers nothing and
// takes 44px, and the line never breaks for it: the word shows only where the line has room left
// over (a container query on the room this place was given), the icon always does.
//
// On the landing page's first download, so: no MUI icon, no record app, no sheet.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Box } from '@mui/material';
import { color, mix } from '../../config/tokens';

/** Room for the longest word (Japanese, 「VeilCoreに聞く」) beside the icon. */
const WORD_ROOM = 164;

/** The place the button gets in the header's row: 44px at least, more only from what is left over. */
export const askPlaceSx = {
  flex: '1 1 44px',
  minWidth: 44,
  maxWidth: WORD_ROOM,
  minHeight: 44,
  justifyContent: 'flex-end',
  containerType: 'inline-size',
  '@media print': { display: 'none' },
} as const;

export const AskHeaderButton: React.FC<{
  /** The word on it ("Ask"). */
  label: string;
  /** Its name for a screen reader ("Ask VeilCore"), which holds the word. */
  name: string;
  onClick: () => void;
}> = ({ label, name, onClick }) => (
  <Box
    component="button"
    type="button"
    onClick={onClick}
    aria-label={name}
    aria-haspopup="dialog"
    title={name}
    data-ask-open=""
    data-ask-compact=""
    sx={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 0.75,
      minWidth: 44,
      height: 44,
      px: 1.25,
      border: '1px solid',
      borderColor: color.accent,
      borderRadius: '22px 22px 6px 22px',
      background: 'transparent',
      color: 'inherit',
      cursor: 'pointer',
      font: 'inherit',
      fontSize: 15,
      fontWeight: 600,
      whiteSpace: 'nowrap',
      '&:hover': { backgroundColor: mix(color.accent, 14) },
    }}
  >
    <Box
      component="svg"
      viewBox="0 0 24 24"
      aria-hidden="true"
      sx={{ width: 22, height: 22, flex: 'none', fill: color.accent }}
    >
      <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z" />
    </Box>
    <Box component="span" sx={{ display: 'none', [`@container (min-width: ${WORD_ROOM}px)`]: { display: 'inline' } }}>
      {label}
    </Box>
  </Box>
);
