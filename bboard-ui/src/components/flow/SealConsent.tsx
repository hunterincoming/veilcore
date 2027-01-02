// The line under a seal button: sealing sends data to the United States, and sealing is the consent
// to that (Argentina: Ley 25.326 art. 12 and Decreto 1558/2001 art. 12; the privacy policy's
// m.pp.ar.basis says consent is given here). Shown to everyone, in every language: it is true for
// everyone, and one line under the button is no extra tap. Its link opens the privacy policy's
// Argentina section (PrivacyPolicy.tsx, id "argentina"). Ley 25.326 art. 5 asks for consent that is
// express and "destacada": the line is in the body text's colour and weight, never the grey of a
// hint, and sits right by the button. Every screen that seals renders it: seal-consent-everywhere.test.ts.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { rich, useT } from '../../i18n/app';

/** Where the line's link goes. */
export const SEAL_CONSENT_HREF = '/privacy#argentina';

/** The line itself, from its words (app.log.sealConsent, whose <link> is the policy link). */
export const SealConsentLine: React.FC<{ text: string; id?: string; mt?: number | string }> = ({
  text,
  id = 'seal-consent',
  mt = '-8px',
}) => (
  <Typography variant="body2" color="text.primary" id={id} data-seal-consent="" sx={{ mt }}>
    {rich(text, {
      link: (c) => (
        <Link component={RouterLink} to={SEAL_CONSENT_HREF} sx={{ display: 'inline-block', py: '2px' }}>
          {c}
        </Link>
      ),
    })}
  </Typography>
);

/**
 * What the button next to the line does: sealing, or another step that sends the person's data to
 * VeilCore's US hosts (reviews of #415). Each says its own verb, the same way.
 */
export type ConsentAction =
  | 'seal'
  | 'import'
  | 'receive'
  | 'accept'
  | 'terms'
  | 'prove'
  | 'send'
  | 'copy'
  | 'copyHere'
  | 'keep';

export const CONSENT_KEYS = {
  seal: 'app.log.sealConsent',
  import: 'app.consent.import',
  receive: 'app.consent.receive',
  accept: 'app.consent.accept',
  terms: 'app.consent.terms',
  prove: 'app.consent.prove',
  send: 'app.consent.send',
  copy: 'app.consent.copy',
  // The keep-your-records-safe sheet: shorter, and naming the policy without a link, so the sheet
  // keeps its budget of three things to tap (complexity-budget.json keepSafe; review of #415).
  copyHere: 'app.consent.copyHere',
  // A sample number kept in a record's locked copy (OwnFormSample.tsx): nothing is sent to the lab.
  keep: 'app.consent.keep',
} as const satisfies Record<ConsentAction, string>;

/** Next to a button that sends, in the visitor's language. */
export const SealConsent: React.FC<{ id?: string; mt?: number | string; action?: ConsentAction }> = ({
  action = 'seal',
  ...props
}) => {
  const { t } = useT();
  return <SealConsentLine text={t(CONSENT_KEYS[action])} {...props} />;
};
