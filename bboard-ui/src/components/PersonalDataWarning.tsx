// A plain, non-blocking warning shown before sealing when what was typed looks like a person's
// details (veilcore/personal-data.ts): a DNI, CUIT or CUIL, a phone, an e-mail, the word
// "patient", a title before a name. Checked on this device as the person types; nothing is sent,
// nothing is refused (Argentina review, S10, 3 Dec 2026). It shows only when something is found,
// so the default screens carry nothing new.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Alert } from '@mui/material';
import { useT } from '../i18n/app';
import type { AppKey } from '../i18n/app/en';
import { personalDataIn } from '../veilcore/personal-data';

export const PersonalDataWarning: React.FC<{ texts: readonly (string | undefined)[] }> = ({ texts }) => {
  const { t } = useT();
  const kinds = personalDataIn(texts);
  if (!kinds.length) return null;
  const what = kinds.map((k) => t(`app.pii.kind.${k}` as AppKey)).join(t('app.pii.sep'));
  return (
    <Alert severity="warning" variant="outlined" role="status" data-personal-data={kinds.join(' ')}>
      {t('app.pii.warn', { what })}
    </Alert>
  );
};
