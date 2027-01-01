// The "Ask" chat bubble on the record app's pages (App.tsx AppLayout, through
// app-layout-parts.ts), bottom right. The landing page and the public pages have an Ask of their
// own in the header, which answers from Help (PublicAsk.tsx). The sheet
// itself (AskSheet.tsx) is its own file, fetched the first time the bubble is pressed.
//
// Once someone has a record, on the records list and a record's page only, a small hint sits at
// the end of the page, in its flow above the bubble (never over the page's content), with an
// example that names their own record ("Try: take 6 cuttings from Harbour Pippin", or calves for someone
// whose records are mostly animals). Tapping it opens Ask with the example typed in. It shows on
// three visits at most, and not again once dismissed or once Ask is opened
// (ask-local/hint-flag.ts: the only thing stored, which also tells the real first open apart).
//
// The bubble never sits on something being agreed to: on a phone-sized screen it is not shown on
// an agreement's screens (its terms, accepting it, its royalty reports and payments). On a touch
// screen or a phone-sized one it also steps aside while a text field has focus.
//
// On a phone it is not a bubble at all: it is a button in the header's first line, in the place
// SiteHeader.tsx keeps for it, so it covers nothing (review of ux-polish, 13 Nov: even as an icon
// the bubble sat on the record's status lines at 390px in German) and takes no line of the header
// (re-review, 13 Nov: beside the network it landed alone on a fourth line; it is 44px of the first
// line now, and only an icon there). It was under the header's "Menu" until Dec 2026, where the
// founder couldn't find it. A form being filled in has it too, on a phone and a tablet; an
// agreement's screens still don't.
// SPDX-License-Identifier: Apache-2.0

import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Container, Fab, GlobalStyles, IconButton, Paper, Typography, useMediaQuery, useTheme } from '@mui/material';
import ChatIcon from '@mui/icons-material/ChatBubbleOutlineOutlined';
import CloseIcon from '@mui/icons-material/Close';
import { useT } from '../../i18n/app';
import { useRecords } from '../../veilcore/records';
import { isDocument } from '../../veilcore/document-profile';
import { hintExample, hintPage } from '../../ask/hint';
import { agreementScreen, formScreen, jobScreen } from '../../ask/screens';
import { useLocation } from 'react-router-dom';
import { ANIMAL_RECORDS_ENABLED } from '../../config/network';
import { askOpened, dismissHint, hintDone, markAskOpened, noteHintShown } from '../../ask-local/hint-flag';
import { ASK_SLOT_ID } from '../SiteHeader';
import { AskHeaderButton } from './AskHeaderButton';

const AskSheet = lazy(() => import('./AskSheet'));

/** The bubble's size and offset: the room left at the bottom of every page that shows it. */
export const BUBBLE_HEIGHT = 48;
export const BUBBLE_OFFSET = 16;
export const BUBBLE_ROOM = BUBBLE_HEIGHT + BUBBLE_OFFSET * 2;

/** Fields that bring up the on-screen keyboard: not a checkbox, radio, button or select. */
const TEXT_INPUTS = new Set(['', 'text', 'search', 'email', 'url', 'tel', 'password', 'number']);
export const opensKeyboard = (el: Element | null): boolean => {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
  if (el instanceof HTMLInputElement)
    return TEXT_INPUTS.has((el.getAttribute('type') ?? '').toLowerCase()) && !el.readOnly && !el.disabled;
  return (el as HTMLElement).isContentEditable === true;
};

/**
 * Whether a text field on the page (not in Ask) has focus. Watched on a touch screen and on any
 * phone-sized one (fresh-eyes review, 12 Nov: the bubble sat on fields being typed into at
 * 360-390px, worst in Japanese and German).
 */
const useTyping = (watchIt: boolean): boolean => {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
    if (!watchIt && !coarse) {
      setTyping(false);
      return;
    }
    const check = () => {
      const el = document.activeElement;
      setTyping(opensKeyboard(el) && !el?.closest('[data-ask-sheet]'));
    };
    const later = () => setTimeout(check, 0);
    check();
    document.addEventListener('focusin', check);
    document.addEventListener('focusout', later);
    return () => {
      document.removeEventListener('focusin', check);
      document.removeEventListener('focusout', later);
    };
  }, [watchIt]);
  return typing;
};

export const AskLauncher: React.FC = () => {
  const { t, lang } = useT();
  const records = useRecords();
  const [open, setOpen] = useState(false);
  const [wanted, setWanted] = useState(false);
  const [prefill, setPrefill] = useState<{ text: string; n: number } | undefined>();
  // As this page loaded: whether the hint is finished with, and whether Ask was ever opened (if
  // so, the sheet opens with what Ask can do and the model panel folded away).
  const [hintDoneAtLoad] = useState(hintDone);
  const [openedAtLoad] = useState(askOpened);
  const [dismissed, setDismissed] = useState(false);
  const example = useMemo(
    () =>
      hintExample(records, ANIMAL_RECORDS_ENABLED, (kind, name) =>
        t(kind === 'calves' ? 'app.ask.example.calves' : 'app.ask.example.clones', { name }),
      ),
    [records, t],
  );
  const exampleText = example?.text ?? '';
  const { pathname } = useLocation();
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down('md'));
  // A phone, or a form on a tablet: a button in the header instead of a bubble (SiteHeader's place for it).
  const phone = useMediaQuery(theme.breakpoints.down('sm'), { noSsr: true });
  const [slot, setSlot] = useState<HTMLElement | null>(() =>
    typeof document === 'undefined' ? null : document.getElementById(ASK_SLOT_ID),
  );
  useEffect(() => setSlot(document.getElementById(ASK_SLOT_ID)), [pathname]);
  const inHeader = (phone || (narrow && formScreen(pathname))) && slot !== null;
  // In the header it covers nothing, so it doesn't step aside for typing.
  const typing = useTyping(narrow && !inHeader);
  // Not beside an agreement's terms or its accept, report and pay buttons on a phone-sized screen.
  const offered = !jobScreen(pathname) && !(narrow && agreementScreen(pathname));
  const bubbleHere = offered && !typing && !inHeader;
  // A document's own page: Ask offers that page's actions, and the hint (always about cutting
  // clones or recording calves) isn't shown there (secretary walkthrough, 18 Nov).
  const onDocumentPage = useMemo(() => {
    const m = /^\/record\/([^/]+)\/?$/.exec(pathname);
    if (!m) return false;
    let id: string;
    try {
      id = decodeURIComponent(m[1]);
    } catch {
      return false;
    }
    return isDocument(records.find((r) => r.id === id));
  }, [pathname, records]);
  const hint = !hintDoneAtLoad && !dismissed && !!example && hintPage(pathname) && !onDocumentPage;

  // Counted once per visit, the first time the hint shows.
  const [counted, setCounted] = useState(false);
  useEffect(() => {
    if (hint && !counted) {
      setCounted(true);
      noteHintShown();
    }
  }, [hint, counted]);

  // The evaluation build only (scripts/eval-ask.mjs): never in a site build.
  useEffect(() => {
    if (import.meta.env.VITE_ASK_MODEL === 'eval')
      void import('../../ask-local/eval-hook').then((m) => m.installEvalHook());
  }, []);

  const dismiss = () => {
    setDismissed(true);
    dismissHint();
  };
  const press = (withExample = false) => {
    setDismissed(true);
    markAskOpened();
    if (withExample) setPrefill((p) => ({ text: exampleText, n: (p?.n ?? 0) + 1 }));
    setWanted(true);
    setOpen(true);
  };

  return (
    <>
      {/* Room at the end of every page that shows the bubble, so it never covers the last line. */}
      {bubbleHere && <GlobalStyles styles={{ body: { paddingBottom: BUBBLE_ROOM } }} />}
      {/* In the page's own flow, at the end of the page above the bubble: it never sits on top of
        anything (it used to float over the record page's evidence line). */}
      {hint && (
        <Container maxWidth="md" sx={{ display: 'flex', justifyContent: 'flex-end', pb: 2 }}>
          <Paper
            elevation={2}
            role="note"
            data-ask-hint=""
            sx={{
              maxWidth: 'min(360px, 100%)',
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              pl: 1.5,
              pr: 0,
              borderRadius: 3,
              borderBottomRightRadius: 4,
            }}
          >
            <Typography
              variant="body2"
              component="button"
              onClick={() => press(true)}
              data-ask-hint-try=""
              sx={{
                border: 0,
                background: 'none',
                p: 0,
                minHeight: 44,
                textAlign: 'left',
                cursor: 'pointer',
                color: 'inherit',
                font: 'inherit',
              }}
            >
              {t('app.ask.hint.try', { example: exampleText })}
            </Typography>
            <IconButton
              onClick={dismiss}
              aria-label={t('app.ask.hint.dismiss')}
              data-ask-hint-dismiss=""
              sx={{ width: 44, height: 44 }}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </Paper>
        </Container>
      )}
      {bubbleHere && (
        <Fab
          variant="extended"
          color="primary"
          onClick={() => press()}
          aria-haspopup="dialog"
          data-ask-open=""
          sx={{
            position: 'fixed',
            right: BUBBLE_OFFSET,
            bottom: BUBBLE_OFFSET,
            height: BUBBLE_HEIGHT,
            borderRadius: `${BUBBLE_HEIGHT / 2}px ${BUBBLE_HEIGHT / 2}px 6px ${BUBBLE_HEIGHT / 2}px`,
            zIndex: (th) => th.zIndex.speedDial,
          }}
        >
          <ChatIcon sx={{ mr: 1 }} aria-hidden="true" />
          {t('app.ask.button')}
        </Fab>
      )}
      {offered &&
        inHeader &&
        slot &&
        createPortal(
          <AskHeaderButton label={t('app.ask.button')} name={t('app.ask.title')} lang={lang} onClick={() => press()} />,
          slot,
        )}
      {wanted && (
        <Suspense fallback={null}>
          <AskSheet
            open={open}
            onClose={() => setOpen(false)}
            firstOpen={!openedAtLoad}
            prefill={prefill}
            onDocumentPage={onDocumentPage}
          />
        </Suspense>
      )}
    </>
  );
};
