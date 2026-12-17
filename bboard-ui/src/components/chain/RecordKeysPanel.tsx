// The record's two secrets, as the holder sees them: whether this browser holds them,
// whether a backup exists, and the controls to download, restore or forget them.
// SPDX-License-Identifier: Apache-2.0

import React, { useRef, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  Link,
  Stack,
  Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/FileDownloadOutlined';
import UploadIcon from '@mui/icons-material/FileUploadOutlined';
import {
  downloadBackup,
  forgetKeys,
  hexBytes,
  keysFitRecord,
  restoreBackup,
  useRecordKeys,
} from '../../veilcore/record-keys';
import { identityOf } from '../../veilcore/chain/identity';
import { isKeptOnDeviceOnly, type StrainRecord } from '../../veilcore/records';
import { NETWORK } from '../../config/network';
import { CHAIN_CONTRACT } from '../../veilcore/chain/config';
import { useT } from '../../i18n/app';
import { useSealedCopyHolds } from '../flow/useSealedCopyHolds';
import { keyBackupWords, keysHeldBySealedCopy, removedHereWords, removeWordsFor } from '../flow/keys-only-here';
import { useWayBack } from '../flow/useWayBack';
import { Link as RouterLink } from 'react-router-dom';
import { vaultBackedUpVia } from '../../veilcore/vault';
import { errorWords } from '../../i18n/error-words';

export const RecordKeysPanel: React.FC<{ record: StrainRecord }> = ({ record }) => {
  const keys = useRecordKeys()[record.id];
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string>();
  const tr = useT();
  const { t } = tr;
  const deviceOnly = isKeptOnDeviceOnly(record);
  // One answer with Home and the key date stamp: a checked backup marked these keys, or the
  // record's locked copy covers them under a backed-up vault key (keys-only-here.ts; the strict
  // check, as the stamp's gate). That second way is "covered by your backup", never "in your
  // backup file": what depends on the file itself (the words when keys are removed, "Download
  // the backup again") reads the file's own mark, as before (independent review of #407).
  const inFile = keys?.backedUpAt !== undefined;
  // The record's locked copy on VeilCore holds these keys under a vault key in a checked backup.
  const lockedCopy = useSealedCopyHolds(record, keys);
  const covered = lockedCopy && !inFile;
  // A passkey user's backup is their saved copy, not a file: "your backup", never "your backup file".
  const words = keyBackupWords(vaultBackedUpVia());
  // How this person gets keys back: a passkey user is given both routes (veilcore/way-back.ts).
  // For this record: keys removed from this browser come back here only from a file that holds them.
  const wayBack = useWayBack(record.id);
  // "Download the backup again" only to someone who downloaded a file: a passkey copy's mark isn't one.
  const downloadedFile = inFile && keys?.backedUpVia !== 'copy';
  // "Remove from this browser" asks what is true after it (keys-only-here.ts removeWordsFor).
  const [asking, setAsking] = useState(false);
  const removeWords = removeWordsFor({ lockedCopy, inFile: downloadedFile, deviceOnly });
  // No keys here: removed from this browser on purpose, with or without a locked copy elsewhere.
  const removedWords = removedHereWords(
    keysHeldBySealedCopy(record, record.secrets?.recordSecret ?? '') && !deviceOnly,
  );

  const extra = {
    cultivar: record.strainName,
    network: NETWORK,
    contract: CHAIN_CONTRACT,
  };

  const onRestore = async (f: File | undefined) => {
    if (!f) return;
    try {
      const k = await restoreBackup(f);
      if (k.recordId !== record.id) setMsg(t('app.plant.keys.restoredFor', { id: k.recordId }));
      else if (!keysFitRecord(k, record)) {
        setMsg(t('app.plant.keys.notNamed'));
      } else if (k.anchor && identityOf(hexBytes(k.recordSecret)) !== k.anchor.identity) {
        setMsg(t('app.plant.keys.notIdentity'));
      } else setMsg(t('app.plant.keys.restored'));
    } catch (e) {
      setMsg(errorWords(e, tr));
    }
  };

  const onForget = () => {
    setAsking(false);
    if (keys) forgetKeys(record.id);
  };

  return (
    <Stack spacing={1.25}>
      <Typography variant="overline">{t('app.plant.keys.title')}</Typography>
      {keys ? (
        <>
          {/* A record kept on this device only never has a locked box on VeilCore, so it
              isn't told a copy of its keys goes there (docs/device-only-records.md). */}
          <Typography variant="body2" color="text.secondary" data-record-keys-holds={deviceOnly ? 'device-only' : ''}>
            {t(deviceOnly ? 'app.plant.keys.holdsDeviceOnly' : 'app.plant.keys.holds')}
          </Typography>
          {covered ? (
            <Typography variant="body2" data-record-keys-covered="">
              {t(words.covered)}
            </Typography>
          ) : (
            !inFile && (
              <Alert severity="warning" variant="outlined">
                {t('app.plant.keys.noBackup')}
              </Alert>
            )
          )}
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
            <Button
              size="small"
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={() => downloadBackup(keys, extra)}
            >
              {downloadedFile ? t('app.plant.keys.downloadAgain') : t('app.plant.keys.download')}
            </Button>
            <Button size="small" variant="text" color="inherit" onClick={() => setAsking(true)}>
              {t('app.plant.keys.remove')}
            </Button>
          </Stack>
          {/* Asked first, with the download offered before the keys go (fix A on #413). */}
          <Dialog open={asking} onClose={() => setAsking(false)} data-record-keys-remove-ask={removeWords}>
            <DialogContent>
              <DialogContentText sx={{ fontWeight: 600, color: 'text.primary' }} data-record-keys-remove-title="">
                {t('app.plant.keys.removeAsk')}
              </DialogContentText>
              <DialogContentText sx={{ mt: 1 }}>{wayBack.sayHome(removeWords)}</DialogContentText>
              {/* What this doesn't do: the rest of VeilCore (the key that locks the records, the
                  holder key) stays in this browser. The way to clear it is in Settings. */}
              <DialogContentText sx={{ mt: 1.5 }} data-record-keys-remove-not-wipe="">
                {(() => {
                  // The link sits where each language puts the word: "{settings}" in the line.
                  const [before, after = ''] = t('app.plant.keys.removeNotWipe').split('{settings}');
                  return (
                    <>
                      {before}
                      <Link component={RouterLink} to="/settings" onClick={() => setAsking(false)}>
                        {t('app.settings.title')}
                      </Link>
                      {after}
                    </>
                  );
                })()}
              </DialogContentText>
            </DialogContent>
            <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
              <Button onClick={() => setAsking(false)}>{t('app.common.cancel')}</Button>
              <Button variant="outlined" startIcon={<DownloadIcon />} onClick={() => downloadBackup(keys, extra)}>
                {downloadedFile ? t('app.plant.keys.downloadAgain') : t('app.plant.keys.download')}
              </Button>
              <Button color="error" onClick={onForget}>
                {t('app.plant.keys.remove')}
              </Button>
            </DialogActions>
          </Dialog>
        </>
      ) : (
        <>
          {wayBack.removedHere ? (
            // Removed here: this browser won't take them back except from a file that holds them;
            // another device may, from the record's locked copy (removed-keys.test.ts).
            <Typography
              variant="body2"
              color="text.secondary"
              data-record-keys-not-held={wayBack.home}
              data-record-keys-removed-here={removedWords}
            >
              {wayBack.sayHome(removedWords)}
            </Typography>
          ) : (
            <Typography variant="body2" color="text.secondary" data-record-keys-not-held={wayBack.way}>
              {wayBack.say('app.plant.keys.notHeld')}
            </Typography>
          )}
          <Button size="small" variant="outlined" startIcon={<UploadIcon />} onClick={() => fileRef.current?.click()}>
            {t('app.plant.keys.restore')}
          </Button>
          {/* The passkey route, visible beside the file button: it restores at /restore. Never for
              keys removed here: the passkey restore doesn't bring them back in this browser. */}
          {wayBack.way === 'passkey' && (
            <Typography variant="body2">
              <Link component={RouterLink} to="/restore" data-record-keys-passkey-restore="">
                {t('app.plant.keys.restorePasskey', { how: wayBack.how })}
              </Link>
            </Typography>
          )}
        </>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => void onRestore(e.target.files?.[0])}
      />
      {msg && <Typography variant="caption">{msg}</Typography>}
    </Stack>
  );
};
