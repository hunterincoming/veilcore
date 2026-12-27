// A sample number for a lab's own form (docs/own-form-sample.md, veilcore/sample-number.ts).
//
// Most labs don't use VeilCore. The holder fills in the lab's usual submission form, and writes this
// number where it asks for the sample's name or ID. Nothing goes to the lab from here, and VeilCore
// only keeps the number in the record's locked copy, which it can't open. A number is shown only once
// it is kept (records.ts makeOwnFormSample): one shown and then lost may already be on a lab's form.
// When the report comes back, the record's next step and Home lead to saving it here.
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopyOutlined';
import {
  makeOwnFormSample,
  nameOwnFormSample,
  removeOwnFormSample,
  useRecords,
  type StrainRecord,
} from '../veilcore/records';
import { digitsOnly, openOwnFormSamples } from '../veilcore/sample-number';
import { isAnimal } from '../veilcore/animal-profile';
import { rich, useRecordT } from '../i18n/app';
import { errorWords } from '../i18n/error-words';
import { CODE_FONT } from '../config/theme';
import { color, mix } from '../config/tokens';
import { SealConsent } from './flow/SealConsent';

/** The lab's name is the holder's own note: kept short. */
export const OWN_LAB_NAME_MAX = 80;

export const OwnFormSample: React.FC<{
  record: StrainRecord;
  open: boolean;
  onClose: () => void;
  /** The lab uses VeilCore after all: the send form, which gives it a code. */
  onUseVeilCore?: () => void;
}> = ({ record, open, onClose, onUseVeilCore }) => {
  const tr = useRecordT(record);
  const { t } = tr;
  // The record as it is now: a number just made, named or removed shows at once.
  const now = useRecords().find((r) => r.id === record.id) ?? record;
  const waiting = openOwnFormSamples(now);
  // Which number is on screen: the newest one waiting, unless a new one was asked for.
  const [shownKey, setShownKey] = useState<string>();
  const [fresh, setFresh] = useState(false);
  // Never while one is being made: it shows only once it is kept.
  const shown = fresh || busy ? undefined : (waiting.find((s) => s.key === shownKey) ?? waiting[waiting.length - 1]);
  const [lab, setLab] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [copied, setCopied] = useState(false);

  // Opened again: the number waiting, with its lab's name, as it was left.
  useEffect(() => {
    if (!open) return;
    setFresh(false);
    setError(undefined);
    setCopied(false);
    setShownKey(undefined);
  }, [open]);
  useEffect(() => {
    setLab(shown?.lab ?? '');
  }, [shown?.key]);

  const make = async () => {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    const res = await makeOwnFormSample(record.id, lab);
    setBusy(false);
    if ('error' in res) {
      setError(errorWords(res.error, tr));
      return;
    }
    setFresh(false);
    setShownKey(res.key);
    setCopied(false);
  };

  const done = () => {
    if (shown) nameOwnFormSample(record.id, shown.key, lab.slice(0, OWN_LAB_NAME_MAX));
    onClose();
  };

  const close = () => {
    // Closing while one is being made keeps it: it shows when opened again.
    if (busy) return;
    done();
  };

  const copy = async () => {
    if (!shown) return;
    try {
      await navigator.clipboard.writeText(shown.number);
    } catch {
      // No clipboard here (a setting or an old browser): the number is on screen to write down.
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const labField = (
    <TextField
      label={t('app.ownlab.labName')}
      value={lab}
      onChange={(e) => setLab(e.target.value.slice(0, OWN_LAB_NAME_MAX))}
      disabled={busy}
      size="small"
      fullWidth
      slotProps={{ htmlInput: { maxLength: OWN_LAB_NAME_MAX } }}
    />
  );

  return (
    <Dialog open={open} onClose={close} maxWidth="sm" fullWidth data-own-form="">
      <DialogTitle>{shown ? t('app.ownlab.title') : t('app.ownlab.askTitle')}</DialogTitle>
      <DialogContent>
        {shown ? (
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Box
              data-own-number={shown.number}
              sx={{
                p: 2,
                borderRadius: 1,
                background: mix(color.text, 4),
                fontFamily: CODE_FONT,
                fontSize: 28,
                textAlign: 'center',
                letterSpacing: 2,
              }}
            >
              {shown.number}
            </Box>
            <Button
              variant="outlined"
              startIcon={<ContentCopyIcon />}
              onClick={() => void copy()}
              sx={{ minHeight: 44, alignSelf: 'center' }}
            >
              {copied ? t('app.ownlab.copied') : t('app.ownlab.copy')}
            </Button>
            <Typography variant="body1">{t('app.ownlab.write')}</Typography>
            <Typography variant="body2">
              {isAnimal(now) ? t('app.ownlab.animalId') : t('app.ownlab.strainBox')}
            </Typography>
            <Typography variant="body2">{t('app.ownlab.leaveOff')}</Typography>
            <Typography variant="body2" color="text.secondary">
              {rich(
                t('app.ownlab.noDash'),
                { b: (c) => <b style={{ fontFamily: CODE_FONT }}>{c}</b> },
                { digits: digitsOnly(shown.number) },
              )}
            </Typography>
            {labField}
            <Typography variant="caption" color="text.secondary" component="p" data-own-what="">
              {t('app.ownlab.what')}
            </Typography>
            <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
              <Button variant="text" onClick={() => setFresh(true)} sx={{ minHeight: 44 }} data-own-another="">
                {t('app.ownlab.another')}
              </Button>
              <Button
                variant="text"
                color="inherit"
                onClick={() => {
                  removeOwnFormSample(record.id, shown.key);
                  onClose();
                }}
                sx={{ minHeight: 44 }}
                data-own-remove=""
              >
                {t('app.ownlab.remove')}
              </Button>
            </Stack>
          </Stack>
        ) : (
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body1">{t('app.ownlab.intro')}</Typography>
            <Typography variant="body2" color="text.secondary">
              {t('app.ownlab.onePer')}
            </Typography>
            {labField}
            {error && (
              <Alert severity="warning" variant="outlined" data-own-failed="">
                {t('app.ownlab.failed', { error })}
              </Alert>
            )}
            <Box>
              <Button
                variant="contained"
                onClick={() => void make()}
                startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
                {...(busy ? { 'aria-disabled': true as const, className: 'Mui-disabled' } : {})}
                sx={{ minHeight: 44 }}
                data-own-make=""
              >
                {busy ? t('app.ownlab.making') : t('app.ownlab.make')}
              </Button>
            </Box>
            {/* The number goes into the record's locked copy on VeilCore's US hosts. */}
            <SealConsent id="seal-consent-own-form" mt={0} action="keep" />
            {onUseVeilCore && (
              <Button
                variant="text"
                onClick={() => {
                  onClose();
                  onUseVeilCore();
                }}
                sx={{ minHeight: 44, alignSelf: 'flex-start' }}
                data-own-veilcore=""
              >
                {t('app.ownlab.veilcore')}
              </Button>
            )}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={close} variant={shown ? 'contained' : 'text'} sx={{ minHeight: 44 }}>
          {shown ? t('app.ownlab.done') : t('app.common.cancel')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
