// Ask in the header's first line: on the public pages at every width, and on the app's pages on a
// phone (AskLauncher.tsx puts it there; on a computer they have the bubble). It covers nothing and
// takes 44px, and the line never breaks for it: the word shows only where the line has room left
// over (a container query on the room this place was given), the icon always does.
//
// On the landing page's first download, so: no MUI icon, no record app, no sheet.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Box } from '@mui/material';
import type { Lang } from '../../config/languages';
import { color, mix } from '../../config/tokens';

/**
 * How wide the button is with its word, in each language: measured in Chromium in both faces the
 * header has (the public pages' and the app's), the wider one, with a few pixels for machines that
 * set every letter on a whole pixel (the checks' own did: 4px more in German). The word shows when
 * the place is at least this wide. e2e/ask-everywhere.spec.ts measures it again and fails when a
 * word or a face changes.
 */
export const ASK_WORD_ROOM: Readonly<Record<Lang, number>> = { en: 77, de: 101, es: 121, fr: 124, ja: 157 };

/** The place the button gets in the header's row: 44px at least, more only from what is left over. */
export const askPlaceSx = (lang: Lang) =>
  ({
    display: 'flex',
    // French fills the line with its links on a first visit and breaks it either way: with the
    // word's room kept, they go to the second line together and Ask keeps its word.
    flex: lang === 'fr' ? { xs: '1 1 44px', lg: `1 1 ${ASK_WORD_ROOM.fr}px` } : '1 1 44px',
    minWidth: 44,
    // A little over, so rounding never leaves a place with room for the word just under it.
    maxWidth: ASK_WORD_ROOM[lang] + 2,
    minHeight: 44,
    justifyContent: 'flex-end',
    containerType: 'inline-size',
    '@media print': { display: 'none' },
  }) as const;

export const AskHeaderButton: React.FC<{
  /** The word on it ("Ask"). */
  label: string;
  /** Its name for a screen reader ("Ask VeilCore"), which holds the word. */
  name: string;
  lang: Lang;
  onClick: () => void;
}> = ({ label, name, lang, onClick }) => (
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
      flex: 'none',
      px: 1,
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
    <Box
      component="span"
      sx={{ display: 'none', [`@container (min-width: ${ASK_WORD_ROOM[lang]}px)`]: { display: 'inline' } }}
    >
      {label}
    </Box>
  </Box>
);
