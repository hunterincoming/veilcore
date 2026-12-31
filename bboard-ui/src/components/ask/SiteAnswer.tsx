// One result of ask/public-answers.ts: the site's own answer, up to three of its questions to tap,
// or that there is none. Used by both Asks: the public pages' (PublicAskSheet.tsx) and the app's,
// after its own record actions (AskSheet.tsx).
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Button, Link, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useI18n } from '../../i18n';
import { color } from '../../config/tokens';
import { PUBLIC_ANSWERS, type PublicResult } from '../../ask/public-answers';

export const answerLinkSx = { display: 'inline-flex', alignItems: 'center', minHeight: 44, color: 'inherit' } as const;

/** Our own questions, as buttons. The outline is a text field's (4.8:1), seen by night too. */
export const QuestionButtons: React.FC<{ ids: readonly string[]; onPick: (id: string) => void }> = ({
  ids,
  onPick,
}) => {
  const { t } = useI18n();
  return (
    <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
      {ids.map((id) => (
        <Button
          key={id}
          variant="outlined"
          color="inherit"
          onClick={() => onPick(id)}
          data-ask-question={id}
          sx={{ minHeight: 44, textAlign: 'left', textTransform: 'none', border: '1px solid', borderColor: color.edge }}
        >
          {t(PUBLIC_ANSWERS[id].q)}
        </Button>
      ))}
    </Stack>
  );
};

export const SiteAnswer: React.FC<{
  result: PublicResult;
  onPick: (id: string) => void;
  /** A link was followed: the sheet closes. */
  onClose: () => void;
}> = ({ result, onPick, onClose }) => {
  const { t } = useI18n();
  const answer = result.kind === 'answer' ? PUBLIC_ANSWERS[result.id] : undefined;
  return (
    <Stack
      spacing={1}
      data-ask-answer={result.kind === 'answer' ? result.id : result.kind}
      sx={{ border: '1px solid', borderColor: color.edge, borderRadius: 1, p: 1.5 }}
    >
      {answer && (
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
              <Link key={l.label} component={RouterLink} to={l.to} onClick={onClose} sx={answerLinkSx}>
                {t(l.label)}
              </Link>
            ) : (
              <Link key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" sx={answerLinkSx}>
                {t(l.label)}
              </Link>
            ),
          )}
        </>
      )}
      {result.kind === 'ask' && (
        <>
          <Typography variant="body1">{t('m.ask.maybe')}</Typography>
          <QuestionButtons ids={result.ids} onPick={onPick} />
        </>
      )}
      {result.kind === 'none' && <Typography variant="body1">{t('m.ask.none')}</Typography>}
    </Stack>
  );
};
