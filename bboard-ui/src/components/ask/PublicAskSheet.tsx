// Ask on the public pages: a sheet (bottom on a phone, side on a computer) that answers with the
// Help page's and How it works' own questions and answers, word for word (ask/public-answers.ts).
// It needs no record and reads none. What is typed is matched in this page against fixed word
// lists: no request, nothing kept, gone when the sheet closes. Nothing fits: it says so and links
// to Help. It never writes an answer of its own.
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  Drawer,
  IconButton,
  Link,
  Stack,
  TextField,
  ThemeProvider,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { Link as RouterLink } from 'react-router-dom';
import { useI18n } from '../../i18n';
import { makeNightTheme } from '../../config/theme';
import { appNight, vcVars } from '../../config/tokens';
import { PUBLIC_ANSWERS, PUBLIC_CHIPS, QUESTION_MAX_CHARS, publicAnswer } from '../../ask/public-answers';
import { hasRecordsHere } from '../site/returning';

const linkSx = { display: 'inline-flex', alignItems: 'center', minHeight: 44, color: 'inherit' } as const;

type Props = { open: boolean; onClose: () => void };

const nightTheme = makeNightTheme();
const nightVars = vcVars(appNight);

/**
 * The public pages (SiteShell.tsx, `.vcm`) are always the night, but their header has the light
 * theme and none of the app's colours: the sheet brings the night's. The check pages have the
 * app's own already, by the device's light or dark setting.
 */
export default function PublicAskSheet(props: Props) {
  if (!document.querySelector('.vcm')) return <Sheet {...props} />;
  return (
    <ThemeProvider theme={nightTheme}>
      <Sheet {...props} vars={nightVars} />
    </ThemeProvider>
  );
}

function Sheet({ open, onClose, vars }: Props & { vars?: Record<string, string> }) {
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down('sm'), { noSsr: true });
  const { t, lang } = useI18n();
  const [text, setText] = useState('');
  /** An answer's name, or 'none' when nothing fits what was typed. */
  const [shown, setShown] = useState<string>();
  const [asked, setAsked] = useState(0);
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (asked) result.current?.scrollIntoView({ block: 'nearest' });
  }, [asked]);
  const show = (id: string) => {
    setShown(id);
    setAsked((n) => n + 1);
  };
  const answer = shown ? PUBLIC_ANSWERS[shown] : undefined;
  return (
    <Drawer
      anchor={phone ? 'bottom' : 'right'}
      open={open}
      onClose={onClose}
      sx={vars}
      slotProps={{
        transition: {
          onExited: () => {
            setText('');
            setShown(undefined);
          },
        },
        paper: {
          sx: phone ? { maxHeight: '88vh', borderTopLeftRadius: 12, borderTopRightRadius: 12 } : { width: 420 },
          role: 'dialog',
          'aria-label': t('m.ask.title'),
          lang,
          'data-ask-sheet': 'public',
        } as object,
      }}
    >
      <Stack spacing={1.5} sx={{ p: 2, overflowY: 'auto' }}>
        <Stack direction="row" sx={{ alignItems: 'center' }}>
          <Typography variant="h6" component="h2" sx={{ flex: 1 }}>
            {t('m.ask.title')}
          </Typography>
          <IconButton onClick={onClose} aria-label={t('m.ask.close')} sx={{ width: 44, height: 44 }}>
            <CloseIcon />
          </IconButton>
        </Stack>
        <Typography variant="body2" color="text.secondary" data-ask-privacy="">
          {t('m.ask.lede')}
        </Typography>
        <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
          {PUBLIC_CHIPS.map((id) => (
            <Button
              key={id}
              variant="outlined"
              color="inherit"
              onClick={() => show(id)}
              data-ask-question={id}
              sx={{ minHeight: 44, textAlign: 'left', textTransform: 'none', borderColor: 'divider' }}
            >
              {t(PUBLIC_ANSWERS[id].q)}
            </Button>
          ))}
        </Stack>
        <Box
          component="form"
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) show(publicAnswer(text) ?? 'none');
          }}
          sx={{ display: 'flex', gap: 1 }}
        >
          <TextField
            size="small"
            fullWidth
            label={t('m.ask.label')}
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, QUESTION_MAX_CHARS))}
            slotProps={{
              htmlInput: {
                maxLength: QUESTION_MAX_CHARS,
                autoComplete: 'off',
                // Some browsers' spelling checkers send what is typed to their maker.
                spellCheck: false,
                'data-ask-input': '',
              },
            }}
          />
          <Button type="submit" variant="contained" disabled={!text.trim()} sx={{ minHeight: 44, flex: 'none' }}>
            {t('m.ask.go')}
          </Button>
        </Box>
        <Box ref={result} aria-live="polite">
          {shown && (
            <Stack
              spacing={1}
              data-ask-answer={shown}
              sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, p: 1.5 }}
            >
              {answer ? (
                <>
                  <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>
                    {t(answer.q)}
                  </Typography>
                  {answer.a.map((k) => (
                    <Typography variant="body1" key={k}>
                      {t(k)}
                    </Typography>
                  ))}
                  {answer.links.map((l) =>
                    l.to ? (
                      <Link key={l.label} component={RouterLink} to={l.to} onClick={onClose} sx={linkSx}>
                        {t(l.label)}
                      </Link>
                    ) : (
                      <Link key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" sx={linkSx}>
                        {t(l.label)}
                      </Link>
                    ),
                  )}
                </>
              ) : (
                <Typography variant="body1">{t('m.ask.none')}</Typography>
              )}
            </Stack>
          )}
        </Box>
        <Stack direction="row" sx={{ flexWrap: 'wrap', columnGap: 3 }}>
          <Link component={RouterLink} to="/help" onClick={onClose} sx={linkSx} data-ask-help="">
            {t('m.ask.help')}
          </Link>
          {hasRecordsHere() && (
            <Link component={RouterLink} to="/records" onClick={onClose} sx={linkSx} data-ask-yours="">
              {t('m.ask.yours')}
            </Link>
          )}
        </Stack>
      </Stack>
    </Drawer>
  );
}
