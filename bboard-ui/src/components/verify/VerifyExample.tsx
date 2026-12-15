// /verify/example — what a record's check page looks like when every check passes. For a
// visitor who has no record id yet (the "Verify a record" demo on the home page sends them to
// /verify, which links here), and the page README points a regulator to.
//
// Nothing here is fetched or checked, and the page says so at the top, in its overline and in
// its title. It reads like the real page (site audit, 14 Dec 2026): the plain answer first, then
// what passed in plain words, and the technical lines (batch, transaction, file hashes) under
// "See the checks", each with a note on what it means. It shows the passing state, because that
// is what a real record's page looks like, but never as if anything were checked here (review of
// #388): the answer starts "Example:" and is quoted, its mark and every tick are grey example
// marks, not the real page's green ones, and the plain lines say what a real record's page
// checks rather than that something was checked.
// SPDX-License-Identifier: Apache-2.0

import React, { useState } from 'react';
import { Alert, Box, Collapse, Container, Divider, Paper, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import EventIcon from '@mui/icons-material/EventOutlined';
import CheckCircleIcon from '@mui/icons-material/CheckCircleOutlined';
import LockIcon from '@mui/icons-material/LockOutlined';
import { CODE_TEXT, LINK_SX } from '../../config/theme';
import { color } from '../../config/tokens';
import { IS_MAINNET } from '../../config/network';
import { geneticsLabel } from '../../veilcore/disclosure';
import { useT } from '../../i18n/app';
import { networkWords } from '../../i18n/network-words';
import { DatedNotOrigin } from './DatedNotOrigin';
import { MakeYourOwn, SeeTheChecks } from './CheckParts';
import { VERDICT_DATE } from './verdict';

/** The made-up record's date: the transaction in fact 3. */
const EXAMPLE_DATE = Date.UTC(2026, 9, 11, 14, 3);

/** An example tick: grey, never the real page's green, and no "checked" label for a screen reader. */
const ExampleMark: React.FC<{ size: number }> = ({ size }) => (
  <CheckCircleIcon aria-hidden="true" sx={{ fontSize: size, color: 'text.disabled', mt: '2px', flexShrink: 0 }} />
);

/** A line as the real page shows it, with an example tick. */
const Fact: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }} data-fact="example">
    <ExampleMark size={18} />
    <Typography variant="body2">{children}</Typography>
  </Stack>
);

const Note: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Typography variant="caption" sx={{ display: 'block', color: color.textMuted, pl: 3.25, mt: -0.5, mb: 0.5 }}>
    {children}
  </Typography>
);

export const VerifyExample: React.FC = () => {
  const tr = useT();
  const { t } = tr;
  const [checksOpen, setChecksOpen] = useState(false);
  return (
    <Box sx={{ bgcolor: 'background.default' }}>
      {/* The page's main part, as on the real check page (accessibility review, 22 Nov). */}
      <Container component="main" id="main" maxWidth="sm" sx={{ py: { xs: 5, md: 8 } }}>
        <Alert severity="info" variant="outlined" sx={{ mb: 3 }}>
          <Typography variant="subtitle2">{t('app.verify.ex.title')}</Typography>
          <Typography variant="body2">{t('app.verify.ex.intro')}</Typography>
        </Alert>
        {/* The answer first, in the real page's own words. */}
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'flex-start', mb: 1.5 }} data-verdict="example">
          <ExampleMark size={28} />
          <Typography component="p" variant="h6" sx={{ lineHeight: 1.35, fontWeight: 700 }}>
            {t('app.verify.ex.verdict', {
              verdict: t(IS_MAINNET ? 'app.verify.verdict.dated' : 'app.verify.verdict.datedTest', {
                date: tr.date(EXAMPLE_DATE, VERDICT_DATE),
              }),
            })}
          </Typography>
        </Stack>
        <DatedNotOrigin />

        <Paper sx={{ p: { xs: 3, md: 4 } }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 2 }}>
            <EventIcon sx={{ color: 'text.disabled', fontSize: 30 }} aria-hidden="true" />
            <Box>
              <Typography variant="overline" sx={{ color: 'text.secondary' }}>
                {t('app.verify.ex.status')}
              </Typography>
              {/* The page's one main heading: the made-up record's name, which says "(example)" in
                  every language (re-review of ux-polish, 13 Nov: the page had no h1). */}
              <Typography variant="h5" component="h1">
                {t('app.verify.ex.name')}
              </Typography>
            </Box>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ ...CODE_TEXT, mb: 2 }}>
            VEIL-EXAMPLE
          </Typography>
          <Divider sx={{ mb: 2 }} />

          {/* What passed, in plain words. */}
          <Stack spacing={1.25} data-example-plain="">
            <Fact>{t('app.verify.ex.plain1')}</Fact>
            <Fact>{t('app.verify.ex.plain2')}</Fact>
            <Fact>{t('app.verify.ex.plain3')}</Fact>

            <Divider sx={{ my: 0.5 }} />
            <Typography variant="overline" color="text.secondary" sx={{ display: 'block' }}>
              {t('app.verify.sharedTitle')}
            </Typography>
            <Fact>{t('app.verify.ex.plain4')}</Fact>
            <Divider sx={{ my: 0.5 }} />
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <LockIcon sx={{ fontSize: 18, color: 'text.disabled' }} />
              <Typography variant="body2" color="text.disabled">
                {geneticsLabel(tr)}
              </Typography>
            </Stack>
          </Stack>

          <Divider sx={{ my: 2.5 }} />
          {/* The technical lines behind the answer, each with what it means, as on the real page. */}
          <SeeTheChecks open={checksOpen} onToggle={() => setChecksOpen((v) => !v)} controls="example-checks" />
          <Collapse in={checksOpen} id="example-checks" data-checks={checksOpen ? 'open' : 'closed'}>
            <Stack spacing={1.25} sx={{ pt: 2 }}>
              <Fact>{t('app.verify.ex.fact1')}</Fact>
              <Note>{t('app.verify.ex.note1')}</Note>
              <Fact>{t('app.verify.ex.fact2')}</Fact>
              <Note>{t('app.verify.ex.note2')}</Note>
              <Fact>{t('app.verify.ex.fact3', { test: IS_MAINNET ? '' : t('app.plant.date.testNote') })}</Fact>
              <Note>{t('app.verify.ex.note3', { network: networkWords(IS_MAINNET ? 'mainnet' : 'preprod', tr) })}</Note>
              <Fact>{t('app.verify.ex.fact4')}</Fact>
              <Note>{t('app.verify.ex.note4')}</Note>
              <Fact>{t('app.verify.ex.fact5')}</Fact>
              <Note>{t('app.verify.ex.note5')}</Note>
              <Divider sx={{ my: 0.5 }} />
              {/* Not the real page's legend: its green "Checked in this browser" mark is never shown
                  here, so one line says what the grey ticks are (review of #388). */}
              <Typography variant="body2" color="text.secondary" data-example-marks="">
                {t('app.verify.ex.marks')}
              </Typography>
            </Stack>
          </Collapse>
        </Paper>

        <Stack direction="row" spacing={3} sx={{ justifyContent: 'center', mt: 3, flexWrap: 'wrap', rowGap: 1 }}>
          <Box component={RouterLink} to="/verify" sx={{ ...LINK_SX, py: 1 }}>
            {t('app.verify.ex.checkReal')}
          </Box>
          <Box component={RouterLink} to="/" sx={{ ...LINK_SX, py: 1 }}>
            {t('app.verify.ex.what')}
          </Box>
        </Stack>
        <MakeYourOwn />
      </Container>
    </Box>
  );
};
