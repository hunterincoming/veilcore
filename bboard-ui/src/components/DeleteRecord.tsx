// "Delete this record", for a record VeilCore's registry holds (records.ts deleteRecord): on a
// plant's or animal's page under "Technical details" (RecordDetail.tsx), and on a document's page
// under its own heading (DocumentDetail.tsx; until 11 Dec 2026 a document's page had no way to
// delete it, while the privacy page said any record's page has one). A record kept on this device
// only has its own delete (records.ts deleteDeviceOnly).
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Paper, Stack, Typography } from '@mui/material';
import { deleteRecord, type StrainRecord } from '../veilcore/records';
import { dateForDelete, type DateForDelete } from '../veilcore/proofs';
import { DELETE_DATE_KEYS, deleteDateKey, deleteFailedText } from './delete-words';
import { useT } from '../i18n/app';

/**
 * Deleting a record: what goes and what stays, said before asking. Not offered while a licence,
 * an agreement or a correction relies on it. The record stays on the page until VeilCore answers,
 * so a failure is said here, under the button.
 *
 * A document (`doc`) says what is true of a document: its check link carries the sealed
 * fields itself (veilcore/document-link.ts), so a link already given to someone goes on showing
 * them, and the date too if the proof code was in a batch before the delete (the registry keeps
 * batch entries). Only a look-up by the record's ID says "deleted by its holder". The page it sits
 * on gives the heading, so none is drawn here.
 */
export const DeleteRecord: React.FC<{
  record: StrainRecord;
  licensed: boolean;
  namedBy: readonly StrainRecord[];
  /** Whether the panel is showing (the fold it sits under is open). */
  open: boolean;
  onDeleted: () => void;
  doc?: boolean;
}> = ({ record, licensed, namedBy, open, onDeleted, doc = false }) => {
  const { t } = useT();
  const [dateNow, setDateNow] = useState<DateForDelete | 'checking'>('checking');
  const [busy, setBusy] = useState(false);
  // Reading its date again before the confirm (up to proofs.ts DATE_FOR_DELETE_WAIT): said on
  // the button, so a second tap meanwhile isn't met with nothing.
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inCorrection = !!record.supersedes?.recordId || !!record.supersededBy;
  const blocked = licensed ? 'app.plant.delete.blocked' : inCorrection ? 'app.plant.delete.blockedCorrection' : null;
  // A copy of a result a lab keeps (records.ts StrainRecord.copy): no date and no check link of
  // this holder's, so its one line says all there is to say.
  const copy = record.copy === true && !!record.labSignature;
  // Its date is asked for only when deleting is possible and the panel is open (it sits under
  // a fold), not on every view of the record's page; Delete reads it again anyway.
  useEffect(() => {
    if (blocked || !open) return;
    let live = true;
    void dateForDelete(record.recordFingerprint).then((d) => live && setDateNow(d));
    return () => {
      live = false;
    };
  }, [record.recordFingerprint, blocked, open]);
  // One press at a time: a second tap while the first is still reading the date or asking would
  // otherwise ask twice.
  const pressed = useRef(false);
  const go = async () => {
    if (pressed.current) return;
    pressed.current = true;
    try {
      await confirmAndDelete();
    } finally {
      pressed.current = false;
    }
  };
  const confirmAndDelete = async () => {
    const named = namedBy.length
      ? t('app.plant.delete.named', { list: namedBy.map((x) => x.strainName || x.id).join(', ') })
      : '';
    // Its date read again now, past any cache: a batch may have been sealed since the page opened.
    setReading(true);
    const now = await dateForDelete(record.recordFingerprint).finally(() => setReading(false));
    setDateNow(now);
    const dated = t(deleteDateKey(now, copy));
    const name = record.strainName || record.id;
    const ask = !doc
      ? t('app.plant.delete.confirm', { name, named })
      : `${t('app.doc.delete.confirm', { name, named })}${copy ? '' : `\n\n${t('app.doc.delete.linkStays')}`}`;
    if (!window.confirm(`${ask}\n\n${dated}`)) return;
    setBusy(true);
    setError(null);
    const out = await deleteRecord(record.id);
    setBusy(false);
    if ('error' in out) setError(deleteFailedText(t, out.error));
    else onDeleted();
  };
  const body = (
    <Stack spacing={1}>
      {!doc && (
        <Typography variant="overline" sx={{ display: 'block' }}>
          {t('app.plant.delete.title')}
        </Typography>
      )}
      {(blocked || !(doc && copy)) && (
        <Typography variant="body2" color="text.secondary" data-delete-text="">
          {blocked ? t(blocked) : t(doc ? 'app.doc.delete.text' : 'app.plant.delete.text')}
        </Typography>
      )}
      {!blocked && doc && !copy && (
        <Typography variant="body2" color="text.secondary" data-delete-link-stays="">
          {t('app.doc.delete.linkStays')}
        </Typography>
      )}
      {/* What happens to its date. Every line it can say sits in the same place, only the true one
          seen, so the place is as tall as the longest and the button below never moves while
          "Checking…" turns into the answer (delete-words.ts DELETE_DATE_KEYS). */}
      {!blocked && (
        <Box sx={{ display: 'grid' }} data-delete-date-place="">
          {(copy ? [deleteDateKey(dateNow, true)] : DELETE_DATE_KEYS).map((k) => {
            const now = k === deleteDateKey(dateNow, copy);
            return (
              <Typography
                key={k}
                variant="body2"
                color="text.secondary"
                // The one said now inherits its visibility, so a closed fold still hides it.
                sx={{ gridArea: '1 / 1', ...(now ? {} : { visibility: 'hidden' }) }}
                aria-hidden={now ? undefined : true}
                {...(now ? { 'data-delete-date': '' } : {})}
              >
                {t(k)}
              </Typography>
            );
          })}
        </Box>
      )}
      {!blocked && (
        <Box>
          <Button
            color="error"
            variant="outlined"
            disabled={busy || reading}
            onClick={() => void go()}
            sx={{ minHeight: 44 }}
            data-delete-record-button=""
          >
            {busy
              ? t('app.plant.delete.deleting')
              : reading
                ? t('app.plant.delete.checkingButton')
                : t('app.plant.delete.button')}
          </Button>
        </Box>
      )}
      {error && (
        <Alert severity="error" variant="outlined" role="alert">
          {error}
        </Alert>
      )}
    </Stack>
  );
  return doc ? (
    <Box data-delete-record="">{body}</Box>
  ) : (
    <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-delete-record="">
      {body}
    </Paper>
  );
};
