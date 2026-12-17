// What the three proof-request pages share (veilcore/proof-request.ts): the request's terms in one
// plain sentence, who asked (in their own words), the run-on-mainnet line, and the limits.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Box, Typography } from '@mui/material';
import type { Translator } from '../../i18n/translate';
import type { AppKey } from '../../i18n/app/en';
import { useT } from '../../i18n/app';
import { EXAMINER_REQUEST_RUN_ON_MAINNET } from '../../config/copy';
import { schemaWords } from '../document/NumbersFields';
import { IDENTITY_SCHEMA, PANEL_KEYS, distinctK, percentOf, type ProofRequest } from '../../veilcore/proof-request';

export const short = (code: string) => `${code.slice(0, 8)}…${code.slice(-8)}`;

/** "at most" / "at least", as the language places it in a sentence. */
export const opWords = (op: 'at-most' | 'at-least', tr: Pick<Translator, 't'>): string =>
  tr.t(op === 'at-most' ? 'app.req.op.atMost' : 'app.req.op.atLeast');

/** Who asked, as they wrote it: the name, and the organisation when they gave one. */
export const whoWords = (r: Pick<ProofRequest, 'by' | 'org'>, tr: Pick<Translator, 't'>): string =>
  r.org ? tr.t('app.req.who', { by: r.by, org: r.org }) : r.by;

/** The values a lab-route sentence fills in. */
export const labVars = (r: Extract<ProofRequest, { route: 'lab' }>, tr: Pick<Translator, 't'>) => ({
  op: opWords(r.op, tr),
  pct: percentOf(r.bound),
  variety: r.variety,
  panel: tr.t(PANEL_KEYS[r.panel]),
});

/** What the request asks, in one sentence addressed to the holder. */
export const termsWords = (r: ProofRequest, tr: Translator): string => {
  if (r.route === 'lab')
    return tr.t(r.schema === IDENTITY_SCHEMA ? 'app.req.terms.identity' : 'app.req.terms.similarity', labVars(r, tr));
  const vars = { form: schemaWords(r.schema, tr), against: short(r.against), k: String(distinctK(r.schema)) };
  return r.record
    ? tr.t('app.req.terms.distinctRecord', { ...vars, record: short(r.record) })
    : tr.t('app.req.terms.distinct', vars);
};

/** "Built, not yet run on Midnight's main network", until the flag in config/copy.ts is on. */
export const RequestStatus: React.FC = () => {
  const { t } = useT();
  const ran = EXAMINER_REQUEST_RUN_ON_MAINNET;
  return (
    <Typography
      variant="body2"
      color="text.secondary"
      sx={{ fontWeight: 600 }}
      data-req-status={ran ? 'ran' : 'notYet'}
    >
      {t(ran ? 'app.req.status.ran' : 'app.req.status.notYet')}
    </Typography>
  );
};

/** The limits that apply to a request on this route, every time, in this order. */
const routeGaps = (route: ProofRequest['route']): readonly AppKey[] =>
  route === 'lab'
    ? [
        'app.req.gap.notInProof',
        'app.req.gap.who',
        'app.req.gap.public',
        'app.req.gap.labKey',
        'app.req.gap.sample',
        'app.req.gap.labKnows',
        'app.req.gap.holds',
        'app.req.gap.pick',
        'app.req.gap.decision',
      ]
    : [
        'app.req.gap.notInProof',
        'app.req.gap.who',
        'app.req.gap.typed',
        'app.req.gap.k',
        'app.req.gap.holds',
        'app.req.gap.pick',
        'app.req.gap.decision',
      ];

/**
 * The limits that apply, every time. On a key verified against a public listing, the line on
 * whose key it is says what that listing match covers and doesn't, not "until a list exists".
 */
export const gapKeys = (route: ProofRequest['route'], labLevel?: string): readonly AppKey[] =>
  routeGaps(route).map((k) => (k === 'app.req.gap.labKey' && labLevel === 'listing' ? 'app.req.gap.labKeyListing' : k));

export const RequestGaps: React.FC<{ route: ProofRequest['route']; k?: number; labLevel?: string }> = ({
  route,
  k,
  labLevel,
}) => {
  const { t } = useT();
  return (
    <Box component="ul" sx={{ m: 0, pl: 2.5 }} data-req-gaps={route}>
      {gapKeys(route, labLevel).map((key) => (
        <Typography key={key} component="li" variant="body2" sx={{ mb: 0.75 }} data-req-gap={key.split('.').pop()}>
          {t(key, { k: String(k ?? '') })}
        </Typography>
      ))}
    </Box>
  );
};
