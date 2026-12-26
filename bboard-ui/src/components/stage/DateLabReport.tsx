// "Date this lab report", beside the lab report saved to a plant (lab-report-date.ts). The
// same control on the plant page (StageRows.tsx) and on the saved report's card in Lab
// reports (LabResults.tsx): once a report is dated, both show where and how far along.
// SPDX-License-Identifier: Apache-2.0

import React, { useId, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Link, Stack, TextField, Typography } from '@mui/material';
import EventIcon from '@mui/icons-material/EventAvailableOutlined';
import { Link as RouterLink } from 'react-router-dom';
import {
  allRecords,
  createRecordSaved,
  hydrate,
  notSentToDate,
  unsavedReason,
  useRecords,
  type StrainRecord,
} from '../../veilcore/records';
import { sealRecord, type SealedRecord } from '../../veilcore/seal-record';
import { forgetUnusedKeys, keysFor } from '../../veilcore/record-keys';
import { withTabLock } from '../../veilcore/tab-lock';
import { useSaveProblem } from '../../veilcore/save-status';
import type { SavedReport } from '../../veilcore/saved-report';
import { useRecordDate } from '../verify/useAnchorCheck';
import { recordDateRow } from '../flow/plant-status-words';
import { today } from '../flow/log-flow-state';
import { rich, useT } from '../../i18n/app';
import { enT, type Translator } from '../../i18n/translate';
import {
  LAB_REPORT_NAME_MAX,
  SEALING_ELSEWHERE,
  dateLabReportWith,
  labReportRecordName,
  datingRecordFor,
  labReportDatedLine,
  labReportFacts,
  localMarks,
  type DateLabReportDeps,
} from './lab-report-date';
import { errorWords } from '../../i18n/error-words';
import { SealConsent } from '../flow/SealConsent';

/**
 * Saved and answered by the registry; a refusal throws, and its words say what is true then: the new
 * record stays in this browser and goes again with the next save or sync (records.ts settleOutbox,
 * mergeOutbox), and dating the same report again finds it instead of making a second one.
 */
const createAndSave = async (sealed: SealedRecord): Promise<StrainRecord> => {
  const { record, result } = await createRecordSaved(sealed);
  const refused = result.refused.find((r) => r.id === record.id || r.id === '*');
  if (refused) throw new Error(enT.t('app.plant.dated.refused', { reason: refused.reason }));
  return record;
};

const DEPS: DateLabReportDeps = {
  all: allRecords,
  refresh: hydrate,
  lock: withTabLock,
  seal: sealRecord,
  create: createAndSave,
  forget: forgetUnusedKeys,
  hasKeys: (id) => !!keysFor(id),
  marks: localMarks,
  now: Date.now,
  today,
};

/**
 * "DNA report dated: in VEIL-… (waiting for a batch)", the id a link to that record. The
 * data attribute keeps the English line (labReportDatedLine) in every language.
 */
const DatedLine: React.FC<{ dating: StrainRecord }> = ({ dating }) => {
  const { proof, anchor } = useRecordDate(dating.recordFingerprint);
  const tr = useT();
  // Its proof code isn't at VeilCore yet: it waits for no batch.
  const unsent = notSentToDate(dating.id);
  const rowIn = (l: Translator) =>
    recordDateRow(proof, anchor, l, unsent ? { value: l.t('app.plant.tie.notDated') } : undefined);
  const line = labReportDatedLine(dating.id, rowIn(enT));
  const row = rowIn(tr);
  const status =
    row.mark === 'done' || row.mark === 'testing' || row.mark === 'reported'
      ? tr.t('app.plant.dated.dated', { value: row.value })
      : row.value;
  return (
    <>
      <Typography variant="body2" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }} data-lab-report-dated={line}>
        {rich(
          tr.t('app.plant.dated.line'),
          {
            link: () => (
              <Link component={RouterLink} to={`/record/${dating.id}`}>
                {dating.id}
              </Link>
            ),
          },
          { status },
        )}
      </Typography>
      {/* Dated on a contract still in testing (version 2 on mainnet): its line, as a warning. */}
      {row.caution && (
        <Alert severity="warning" variant="outlined" data-v2-caution="">
          {row.caution}
        </Alert>
      )}
    </>
  );
};

/**
 * Dating the DNA report saved to a plant, shared by this control and the plant page's next
 * step (NextStep.tsx): what would be dated (`facts`, none for a report that can't be), the
 * record already dating it, and `date()`, which seals that record once across every tab.
 */
export const useDateReport = (
  record: StrainRecord,
  saved: SavedReport | null | undefined,
): {
  facts: ReturnType<typeof labReportFacts>;
  dating: StrainRecord | undefined;
  busy: boolean;
  error: string | undefined;
  date: () => Promise<void>;
  /** The new record's public name: a neutral suggestion the holder can change (round 4, F9). */
  name: string;
  setName: (name: string) => void;
} => {
  const records = useRecords();
  // Drawn again when a later save goes through, for `stands` below.
  useSaveProblem();
  const tr = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const suggested = labReportRecordName(
    record.strainName,
    records.map((r) => r.strainName),
  );
  const [typed, setName] = useState<string>();
  const name = typed ?? suggested;
  const facts = labReportFacts(record, saved);
  const sha = facts?.sha ?? (saved && saved.kind !== 'none' ? saved.sha : undefined);
  const dating = sha ? datingRecordFor(record.id, sha, records) : undefined;
  const date = async () => {
    if (busy || !facts) return;
    setBusy(true);
    setError(undefined);
    try {
      await dateLabReportWith(DEPS, record, facts, name.trim() || suggested);
    } catch (e) {
      setError(errorWords(e, tr));
    } finally {
      setBusy(false);
    }
  };
  // Once the record dating it is on VeilCore (sent again, or stored although the answer was an
  // error), a refusal said earlier isn't true any more.
  const stands = !dating || unsavedReason(dating.id) !== undefined;
  return { facts, dating, busy, error: stands ? error : undefined, date, name, setName };
};

/** The new record's public name, editable before it is sealed (round 4, F9). */
export const DatingNameField: React.FC<{ name: string; setName: (v: string) => void; busy: boolean }> = ({
  name,
  setName,
  busy,
}) => {
  const { t } = useT();
  return (
    <TextField
      size="small"
      label={t('app.plant.dated.nameLabel')}
      helperText={t('app.plant.dated.nameHelp')}
      value={name}
      onChange={(e) => setName(e.target.value.slice(0, LAB_REPORT_NAME_MAX))}
      disabled={busy}
      slotProps={{ htmlInput: { 'data-dating-name': '', maxLength: LAB_REPORT_NAME_MAX } }}
      sx={{ maxWidth: 420 }}
      fullWidth
    />
  );
};

/** The words for a dating error: another tab at it, or the registry's refusal as given. */
export const dateErrorWords = (error: string, t: (k: 'app.plant.dated.elsewhere') => string): string =>
  error === SEALING_ELSEWHERE ? t('app.plant.dated.elsewhere') : error;

export const DateLabReport: React.FC<{
  /** The plant the report is saved to. */
  record: StrainRecord;
  /** Where the saved report stands (LabResults.tsx useSavedReport); null while loading. */
  saved: SavedReport | null | undefined;
  /** 'row': a row in the plant page's list. 'card': inside the saved report's card. */
  variant?: 'row' | 'card';
}> = ({ record, saved, variant = 'row' }) => {
  const { t } = useT();
  const { facts, dating, busy, error, date, name, setName } = useDateReport(record, saved);
  const consentId = useId();
  if (!dating && !facts) return null;

  return (
    <Box
      data-date-lab-report=""
      sx={
        variant === 'row'
          ? { py: 1.5, px: 0.5, borderBottom: '1px solid', borderColor: 'divider' }
          : { pt: 1.5, mt: 1.5, borderTop: '1px solid', borderColor: 'divider' }
      }
    >
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
        <EventIcon sx={{ color: 'text.secondary', mt: 0.25 }} aria-hidden="true" />
        <Stack spacing={0.75} sx={{ flex: 1, minWidth: 0 }}>
          {dating ? (
            <DatedLine dating={dating} />
          ) : (
            <Typography variant="body1" sx={{ fontWeight: 700 }}>
              {t('app.plant.dated.action')}
            </Typography>
          )}
          <Typography variant="body2" color="text.secondary">
            {t('app.plant.dated.why')}
          </Typography>
          {!dating && (
            <>
              <Typography variant="caption" color="text.secondary">
                {t('app.plant.dated.seals')}
              </Typography>
              <DatingNameField name={name} setName={setName} busy={busy} />
              <Box>
                <Button
                  variant="outlined"
                  onClick={() => void date()}
                  aria-describedby={consentId}
                  {...(busy ? { 'aria-disabled': true as const, className: 'Mui-disabled' } : {})}
                  startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
                  sx={{ minHeight: 44 }}
                >
                  {busy ? t('app.log.sealing') : t('app.plant.dated.action')}
                </Button>
              </Box>
              <SealConsent id={consentId} mt={0} />
            </>
          )}
          {error && (
            <Alert severity="error" variant="outlined">
              {error === SEALING_ELSEWHERE ? t('app.plant.dated.elsewhere') : error}
            </Alert>
          )}
        </Stack>
      </Stack>
    </Box>
  );
};
