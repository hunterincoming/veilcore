// A plant kept on this device only: its own page (docs/device-only-records.md, "Plants kept on
// this device only"). Like a document kept here (document/DocumentDetail.tsx), it offers only what
// works without VeilCore's copy of the record, and lists the rest with the reason, so nothing looks
// broken without saying why:
//   works   its date, what was sealed, the check link (the proof code's date; no name, no
//           details), the evidence bundle (the details, checked offline), the key's date stamp and
//           "Prove you hold it" (the holder's own buttons, folded under "Technical details"), a
//           fresh backup, the next generation (kept here too), and deleting it from this device;
//   not     sharing chosen details, a lab hand-over, licences, corrections, clones in a batch, a lab
//           report, its family tree on Midnight and QR labels. Each is also refused below the page,
//           by the record's ID (outbox.ts neverSend), where it would send anything.
// SPDX-License-Identifier: Apache-2.0

import React, { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import HomeIcon from '@mui/icons-material/HomeOutlined';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import FactCheckIcon from '@mui/icons-material/FactCheckOutlined';
import { deleteDeviceOnly, deviceOnlyBackedUp, deviceOnlyConflict, type StrainRecord } from '../veilcore/records';
import { verifyPath } from '../veilcore/verify-link';
import { useRecordKeys } from '../veilcore/record-keys';
import { REAL_CHAIN } from '../veilcore/chain/config';
import { canonicalUrl } from '../config/network';
import { recordTitle } from '../veilcore/animal-profile';
import { breederWords } from '../veilcore/sample-number';
import { breedingMethodWords } from './flow/breeding-methods';
import { nextStagePath } from './stage/stage-notes';
import { AppHeader } from './AppHeader';
import { RecordChangedNotice } from './flow/RecordChanged';
import { DocumentDate, Fact } from './document/DocumentParts';
import { EvidenceBundle } from './EvidenceBundle';
import { AnchorOnChainPanel } from './chain/AnchorOnChainPanel';
import { ProveOwnershipPanel } from './chain/ProveOwnershipPanel';
import { CODE_TEXT } from '../config/theme';
import { useRecordT } from '../i18n/app';
import { errorWords } from '../i18n/error-words';

/** What is not offered for such a record, each with its reason (app.dplant.off.*). */
const NOT_OFFERED = ['share', 'lab', 'license', 'correct', 'clones', 'notYet'] as const;

export const DeviceOnlyPlant: React.FC<{ record: StrainRecord }> = ({ record }) => {
  const tr = useRecordT(record);
  const { t } = tr;
  const keys = useRecordKeys()[record.id];
  const navigate = useNavigate();
  const backedUp = deviceOnlyBackedUp(record);
  const conflict = deviceOnlyConflict(record.id);
  const [techOpen, setTechOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [linkError, setLinkError] = useState<string>();
  // The check link: the record's ID and its proof code, nothing typed. A name after the # would be
  // checked against a code only the locked copy publishes, which this record never sends.
  const checkPath = record.recordFingerprint ? verifyPath(record.id, record.recordFingerprint) : '';
  const copyLink = async () => {
    setLinkError(undefined);
    try {
      await navigator.clipboard.writeText(canonicalUrl(checkPath));
      setCopied(true);
    } catch (e) {
      setLinkError(errorWords(e, tr));
    }
  };
  const removeFromDevice = () => {
    if (!window.confirm(t('app.doc.local.deleteConfirm'))) return;
    if (deleteDeviceOnly(record.id)) void navigate('/records');
  };
  const parents = (record.parents ?? []).map((p) => p.name).filter(Boolean);

  return (
    <Box sx={{ maxWidth: 680, mx: 'auto' }} data-device-only-plant-page="">
      <AppHeader />
      <Button
        component={RouterLink}
        to="/records"
        startIcon={<HomeIcon />}
        sx={{ mb: 1.5, ml: -1.5, minHeight: 44, px: 1.5 }}
      >
        {t('app.plant.home')}
      </Button>
      <Stack spacing={2.5}>
        <Box>
          <Typography variant="h4" component="h1" tabIndex={-1} sx={{ overflowWrap: 'anywhere' }}>
            {recordTitle(record)}
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ overflowWrap: 'anywhere', mt: 0.5 }}>
            {record.bredBy
              ? t('app.plant.bredByName', { name: breederWords(record, tr) })
              : t('app.origin.breederNotStated')}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ ...CODE_TEXT, overflowWrap: 'anywhere' }}>
            {record.id}
          </Typography>
        </Box>
        <RecordChangedNotice recordId={record.id} />
        <Alert
          severity={backedUp ? 'info' : 'warning'}
          variant="outlined"
          data-device-only={backedUp ? 'in-backup' : 'not-in-backup'}
          action={
            <Button
              component={RouterLink}
              to="/backup"
              color="inherit"
              variant="outlined"
              sx={{ minHeight: 44, whiteSpace: 'nowrap' }}
            >
              {t('app.doc.local.backup')}
            </Button>
          }
        >
          <Typography variant="subtitle2" component="h2">
            {t('app.doc.local.title')}
          </Typography>
          <Typography variant="body2" sx={{ mb: 1 }} data-device-only-copies="">
            {t(backedUp ? 'app.doc.local.text' : 'app.doc.local.notBacked')}
          </Typography>
          <Typography variant="body2" data-device-only-sent="">
            {t('app.doc.local.sent')}
          </Typography>
        </Alert>
        {conflict && (
          <Alert severity="warning" variant="outlined" data-device-only-conflict="">
            {t('app.doc.local.conflict')}
          </Alert>
        )}

        <Paper sx={{ p: { xs: 2.5, md: 3 } }}>
          <Stack spacing={1.5}>
            <DocumentDate fingerprint={record.recordFingerprint} recordId={record.id} />
            <Fact label={t('app.doc.k.sealed')}>{tr.date(record.loggedAt)}</Fact>
            <Fact label={t('app.doc.k.proofCode')} mono>
              {record.recordFingerprint}
            </Fact>
          </Stack>
        </Paper>

        <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-device-only-facts="">
          <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
            {t('app.dplant.facts.title')}
          </Typography>
          <Stack spacing={1.5}>
            <Fact label={t('app.log.bredBy')}>{breederWords(record, tr) || t('app.origin.notStated')}</Fact>
            {record.taxon && <Fact label={t('app.log.species')}>{record.taxon}</Fact>}
            {record.breedingMethod && (
              <Fact label={t('app.plant.f.method')}>{breedingMethodWords(record.breedingMethod, tr)}</Fact>
            )}
            {parents.length > 0 && <Fact label={t('app.log.parents')}>{parents.join(' × ')}</Fact>}
            {record.dateCreated && <Fact label={t('app.plant.f.statedDate')}>{record.dateCreated}</Fact>}
            {record.refId && <Fact label={t('app.plant.f.ref')}>{record.refId}</Fact>}
            {(record.photoFingerprints?.length ?? 0) > 0 && (
              <Fact label={t('app.plant.f.photos')}>
                {t('app.plant.f.photosSealed', { n: record.photoFingerprints?.length ?? 0 })}
              </Fact>
            )}
            {record.notes && (
              <Fact label={t('app.log.notes')}>
                <Box component="span" sx={{ whiteSpace: 'pre-wrap' }}>
                  {record.notes}
                </Box>
              </Fact>
            )}
          </Stack>
        </Paper>

        {checkPath && (
          <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-device-only-check="">
            <Typography variant="h6" component="h2" sx={{ mb: 0.5 }}>
              {t('app.dplant.check.title')}
            </Typography>
            <Typography variant="body2" sx={{ mb: 1.5 }}>
              {t('app.dplant.check.text')}
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <Button variant="contained" onClick={() => void copyLink()} sx={{ minHeight: 44 }}>
                {t('app.dplant.check.copy')}
              </Button>
              <Button
                component={RouterLink}
                to={checkPath}
                variant="outlined"
                startIcon={<FactCheckIcon />}
                sx={{ minHeight: 44 }}
                data-open-check-page=""
              >
                {t('app.plant.openCheckPage')}
              </Button>
            </Stack>
            {copied && (
              <Typography variant="body2" role="status" sx={{ mt: 1 }}>
                {t('app.doc.share.copied')}
              </Typography>
            )}
            {linkError && (
              <Alert severity="error" variant="outlined" sx={{ mt: 1.5 }}>
                {linkError}
              </Alert>
            )}
          </Paper>
        )}

        <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-device-only-bundle="">
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            {t('app.dplant.bundle.text')}
          </Typography>
          <EvidenceBundle record={record} keys={keys} />
        </Paper>

        <Box>
          <Button
            variant="outlined"
            onClick={() => void navigate(nextStagePath(record.id))}
            sx={{ minHeight: 44 }}
            data-device-only-next=""
          >
            {t('app.dplant.next')}
          </Button>
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>
            {t('app.dplant.nextHint')}
          </Typography>
        </Box>

        <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-device-only-not-offered="">
          <Typography variant="subtitle2" component="h2" sx={{ mb: 0.5 }}>
            {t('app.dplant.off.title')}
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {NOT_OFFERED.map((k) => (
              <Typography key={k} component="li" variant="body2" data-not-offered={k}>
                {t(`app.dplant.off.${k}`)}
              </Typography>
            ))}
          </Box>
        </Paper>

        {/* The key's date stamp and "Prove you hold it": the holder's own buttons, folded as on a
            document's page. The date stamp is the one thing here that sends anything, and only when
            pressed (useKeyStamp: by itself it only tries a failed one again). */}
        {REAL_CHAIN && (
          <Accordion
            disableGutters
            variant="outlined"
            expanded={techOpen}
            onChange={(_e, open) => setTechOpen(open)}
            data-device-only-technical=""
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ minHeight: 48 }}>
              <Typography variant="subtitle1" component="h2">
                {t('app.doc.tech.title')}
              </Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Stack spacing={1.5}>
                <Typography variant="subtitle2" component="h3">
                  {t('app.dplant.own.title')}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('app.dplant.own.text')}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('app.dplant.tech.text')}
                </Typography>
                <Typography variant="body2" data-device-only-stamp="">
                  {t('app.doc.local.stamp')}
                </Typography>
                <AnchorOnChainPanel recordId={record.id} />
                {keys?.anchor && <ProveOwnershipPanel recordId={record.id} />}
              </Stack>
            </AccordionDetails>
          </Accordion>
        )}

        <Box>
          <Button color="error" onClick={removeFromDevice} sx={{ minHeight: 44 }} data-device-only-delete="">
            {t('app.doc.local.delete')}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
};
