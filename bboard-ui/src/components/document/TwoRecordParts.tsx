// The parts of "Compare two of your records" that its check page shares (TwoRecordClaims.tsx,
// TwoClaimCheck.tsx): what neither claim shows, the status line, a claim and a refusal in words.
// Nothing here reads or keeps records, so the check page loads none of the record app.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Box, Typography } from '@mui/material';
import {
  TWO_RECORD_FORMS,
  comparedOf,
  formSlots,
  twoCircuit,
  twoRecordStatusKey,
  type TwoClaim,
  type TwoKind,
  type TwoRefusal,
} from '../../veilcore/two-record-claims';
import { TWO_RECORD_CLAIMS_RUN_ON_MAINNET } from '../../config/copy';
import { useT } from '../../i18n/app';
import type { Translator } from '../../i18n/translate';
import type { AppKey } from '../../i18n/app/en';
import { schemaWords, slotWords } from './NumbersFields';

/** The forms' names, in the page's language, as one list ("Cannabinoid potency, Seed quality, …"). */
const formsList = (tr: Translator): string => TWO_RECORD_FORMS.map((f) => schemaWords(f, tr)).join(', ');

/** A refusal in words. */
export const refusalWords = (r: TwoRefusal, tr: Translator): string =>
  tr.t(r.key, { ...(r.vars ?? {}), forms: formsList(tr) });

/** A slot's name, from its form ("Total THC"). */
export const slotName = (schema: string, slot: number, tr: Translator): string => {
  const s = formSlots(schema).find((x) => x.slot === slot);
  return s ? slotWords(s.path, tr) : String(slot);
};

/** A list of slots in words ("Total THC, Total CBD"). */
export const slotList = (schema: string, slots: readonly number[], tr: Translator): string =>
  slots.map((i) => slotName(schema, i, tr)).join(', ');

/** What neither claim shows, said wherever it is offered or checked. */
export const NOT_SHOWN: Record<TwoKind, readonly AppKey[]> = {
  distinct: [
    'app.tworec.not.examine',
    'app.tworec.not.which',
    'app.tworec.not.typed',
    'app.tworec.not.reference',
    'app.tworec.not.oneParty',
    'app.tworec.not.sealed',
  ],
  unchanged: [
    'app.tworec.not.correction',
    'app.tworec.not.ticked',
    'app.tworec.not.onlyNumbers',
    'app.tworec.not.typed',
    'app.tworec.not.oneParty',
    'app.tworec.not.sealed',
  ],
};

/**
 * Every limit for one claim, in order: on a lab's result form first what its numbers don't say
 * (app.tworec.not.sameSample); and where both lab signatures checked, "no lab signed them" gives
 * way to what a lab key still doesn't show (app.tworec.not.labKey).
 */
export const limitKeys = (kind: TwoKind, o: { labSigned?: boolean; labForm?: boolean } = {}): readonly AppKey[] =>
  [...(o.labForm ? (['app.tworec.not.sameSample'] as const) : []), ...NOT_SHOWN[kind]].map((k) =>
    o.labSigned && k === 'app.tworec.not.typed' ? 'app.tworec.not.labKey' : k,
  );

/**
 * `heading`: off where a fold's button already carries the same words (the check page,
 * TwoClaimCheck.tsx). `skip`: limits said elsewhere on the same page, kept out of this list (the
 * check page says them by its lead).
 * `labSigned`: a check page where both records' lab signatures checked (two-record-claims.ts
 * labsStand). "No lab signed them" is then untrue, so it gives way to what a lab key still doesn't show.
 * `labForm`: a lab's own result form (two-record-claims.ts isLabForm), where the numbers compared
 * don't say what was tested: said every time, offered or checked.
 */
export const TwoRecordLimits: React.FC<{
  kind: TwoKind;
  heading?: boolean;
  skip?: readonly AppKey[];
  labSigned?: boolean;
  labForm?: boolean;
}> = ({ kind, heading = true, skip = [], labSigned = false, labForm = false }) => {
  const { t } = useT();
  return (
    <Box
      data-two-limits={kind}
      data-two-limits-lab={labSigned ? '' : undefined}
      data-two-limits-lab-form={labForm ? '' : undefined}
    >
      {heading && (
        <Typography variant="subtitle2" component="h3" sx={{ mb: 0.5 }}>
          {t('app.tworec.not.title')}
        </Typography>
      )}
      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
        {limitKeys(kind, { labSigned, labForm })
          .filter((k) => !skip.includes(k))
          .map((k) => (
            <Typography key={k} component="li" variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
              {t(k)}
            </Typography>
          ))}
      </Box>
    </Box>
  );
};

/**
 * The status line for one claim: built, not yet run on mainnet, until its circuit's reviewed flag
 * (config/copy.ts TWO_RECORD_CLAIMS_RUN_ON_MAINNET) says it has. Each claim has its own, since one
 * can have run on mainnet while the other hasn't.
 */
export const TwoRecordStatus: React.FC<{ kind: TwoKind; ranOnMainnet?: boolean }> = ({
  kind,
  ranOnMainnet = TWO_RECORD_CLAIMS_RUN_ON_MAINNET[twoCircuit(kind)],
}) => {
  const { t } = useT();
  const key = twoRecordStatusKey(ranOnMainnet);
  return (
    <Typography variant="body2" color="text.secondary" data-two-status={key.split('.').pop()}>
      {t(key)}
    </Typography>
  );
};

/** A claim about two records in words, with the records' names. */
export const twoClaimWords = (
  c: Pick<TwoClaim, 'kind' | 'schema' | 'mayChange'>,
  names: { a: string; b: string },
  tr: Translator,
): string => {
  if (c.kind === 'distinct') return tr.t('app.tworec.line.distinct', { ...names, k: String(comparedOf(c.schema).k) });
  const list = c.mayChange ?? [];
  return list.length === 0
    ? tr.t('app.tworec.line.unchangedNone', names)
    : tr.t('app.tworec.line.unchanged', { ...names, list: slotList(c.schema, list, tr) });
};
