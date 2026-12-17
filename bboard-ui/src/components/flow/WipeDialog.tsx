// Start over, and "Remove VeilCore from this device" (security review B2, S9).
//
// One question for both, said before anything is deleted: what goes, what stays at VeilCore,
// whether a checked backup holds the keys, and what is lost for good (changes not sent yet,
// documents kept only here, codes being received). The only safety copy offered is the normal
// backup (/backup: password on by default, then checked). Start over used to download an
// unlocked text file with both keys instead; that is gone. With no checked backup, going on is
// a choice the person ticks, never the default.
//
// Then: this page's memory is reset (records.ts startOver), the browser's storage is deleted
// (veilcore/device-wipe.ts), and the page reloads, so nothing of the old set is reused. Remove
// lands on /removed, Start over on an empty Home.
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Typography,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useT } from '../../i18n/app';
import { useI18n } from '../../i18n';
import { startOver, type StrainRecord } from '../../veilcore/records';
import { forgetAllReceiving } from '../../veilcore/transfers';
import { clearLoadedLicenses } from '../../veilcore/licenses';
import { beginWipe, endWipe, freezeTab, wipeAndMark, type WipeMode } from '../../veilcore/device-wipe';
import { wipeLostLines, wipeState } from './wipe-state';
import { keysOnlyHereStrict } from './useSealedCopyHolds';

/** Where each wipe lands after its reload. */
export const wipeLanding = (mode: WipeMode, lang: string): string =>
  mode === 'remove' ? `/removed?lang=${encodeURIComponent(lang)}` : '/records';

export const WipeDialog: React.FC<{
  open: boolean;
  mode: WipeMode;
  records: readonly StrainRecord[];
  onClose: () => void;
}> = ({ open, mode, records, onClose }) => {
  const tr = useT();
  const { t } = tr;
  const { lang } = useI18n();
  const navigate = useNavigate();
  const [goOn, setGoOn] = useState(false);
  const [busy, setBusy] = useState(false);
  // Read when the question opens, not on every render.
  // Which records' keys no backup covers, by the strict rule; until it answers, all with no
  // backup mark of their own (wipe-state.ts). Asked each time the dialog opens or records change.
  const [onlyHere, setOnlyHere] = useState<readonly string[]>();
  useEffect(() => {
    setOnlyHere(undefined);
    if (!open) return;
    let live = true;
    void keysOnlyHereStrict(records).then((ids) => live && setOnlyHere(ids));
    return () => {
      live = false;
    };
  }, [open, records]);
  const s = useMemo(() => (open ? wipeState(records, onlyHere) : undefined), [open, records, onlyHere]);
  if (!s) return null;
  const words = mode === 'remove' ? 'remove' : 'startOver';
  const lost = wipeLostLines(s, tr);
  const mayGo = !busy && (s.backedUp || goOn);

  const close = () => {
    if (busy) return;
    setGoOn(false);
    onClose();
  };

  const go = async () => {
    if (!mayGo) return;
    setBusy(true);
    // Every other VeilCore tab stops first, so none writes the old set back (device-wipe.ts):
    // nothing is reset or deleted until they have.
    try {
      await beginWipe(mode);
      // This page's memory next: nothing more is saved or sent under the old keys.
      startOver();
      forgetAllReceiving();
      clearLoadedLicenses();
      // Then this page's own timers stop (the record sync, the Ask job runner, stamp retries).
      freezeTab();
      await wipeAndMark(mode);
    } finally {
      // Always, even if a step above failed: tabs opened meanwhile wait on this tab's lock.
      endWipe();
    }
    window.location.replace(wipeLanding(mode, lang));
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : close} fullWidth maxWidth="sm" data-wipe-dialog={mode}>
      <DialogTitle component="h2" sx={{ pb: 0.5 }}>
        {t(`app.wipe.${words}.title` as const)}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={1.5}>
          <Typography variant="body1">{t(`app.wipe.${words}.text` as const)}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t(`app.wipe.${words}.stays` as const)}
          </Typography>
          {lost.length > 0 && (
            <Alert severity="warning" variant="outlined" data-wipe-lost={lost.length}>
              {lost.map((l, i) => (
                <Box component="p" key={i} sx={{ m: 0, mt: i ? 1 : 0 }}>
                  {l}
                </Box>
              ))}
            </Alert>
          )}
          {s.anything &&
            (s.backedUp ? (
              <Alert severity="success" variant="outlined" data-wipe-backup="checked">
                {t('app.wipe.backedUp')}
              </Alert>
            ) : (
              <Alert severity="warning" variant="outlined" data-wipe-backup="none">
                <Box component="p" sx={{ m: 0 }}>
                  {t('app.wipe.notBackedUp')}
                </Box>
                <Box sx={{ mt: 1.25 }}>
                  <Button
                    color="inherit"
                    variant="outlined"
                    onClick={() => {
                      close();
                      void navigate('/backup');
                    }}
                    sx={{ minHeight: 44 }}
                    data-wipe-save-backup=""
                  >
                    {t('app.wipe.saveBackup')}
                  </Button>
                </Box>
                <FormControlLabel
                  sx={{ mt: 1, alignItems: 'flex-start' }}
                  control={
                    <Checkbox
                      checked={goOn}
                      onChange={(e) => setGoOn(e.target.checked)}
                      sx={{ mt: -0.75 }}
                      data-wipe-go-on=""
                    />
                  }
                  label={t('app.wipe.goOn')}
                />
              </Alert>
            ))}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Button color="inherit" onClick={close} disabled={busy} sx={{ minHeight: 44 }}>
          {t('app.common.cancel')}
        </Button>
        <Button
          variant="contained"
          color="error"
          disabled={!mayGo}
          onClick={() => void go()}
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
          sx={{ minHeight: 44 }}
          data-wipe-confirm=""
        >
          {busy ? t('app.wipe.working') : t(`app.wipe.${words}.button` as const)}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
