// Sending a cultivar to a lab or another breeder.
//
// This is where a record stops being the holder's own claim. When the recipient
// confirms receipt, the attestation is recorded against their key — which is the single
// biggest increase in what the record is worth as evidence, and the only way to get one.
//
// SPDX-License-Identifier: Apache-2.0

import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { ScanTextField } from '../scan/ScanTextField';
import SendIcon from '@mui/icons-material/SendOutlined';
import ContentCopyIcon from '@mui/icons-material/ContentCopyOutlined';
import ShareIcon from '@mui/icons-material/IosShareOutlined';
import {
  CUSTODY_LIMITS,
  custodyProblems,
  offerTransfer,
  OFFER_NOTE_MAX,
  OFFER_QUANTITY_MAX,
  OFFER_FROM_MAX,
  parseShareCode,
  rememberSentCode,
  sampleDetailsOf,
  sentCodeFor,
  shareCodeFor,
  labErrorWords,
  recipientName,
  type SampleDetails,
  type SentTransfer,
} from '../veilcore/transfers';
import { sampleLine } from '../veilcore/custody';
import { LAB_RESULTS_ENABLED } from '../config/network';
import { labChanged } from '../veilcore/lab-results';
import { resultRecipientFor } from '../veilcore/lab-results';
import { integrityOf, recordSecretSaved, type StrainRecord } from '../veilcore/records';
import { rich, useRecordT, useT } from '../i18n/app';
import { recordTitle } from '../veilcore/animal-profile';
import { DEFAULT_ORIGIN_CHOICE, originGroupsOf, type OriginChoice } from '../veilcore/origin-travels';
import { OriginLines } from './flow/OriginStep';
import { SupportDetails } from './SupportDetails';
import { CODE_FONT } from '../config/theme';
import { color, mix } from '../config/tokens';
import { SealConsent } from './flow/SealConsent';

export const SendToLab: React.FC<{
  record: StrainRecord;
  /** Draw the opener yourself (the plant page's action list); default is a button. */
  trigger?: (open: () => void) => React.ReactNode;
}> = ({ record, trigger }) => {
  const [open, setOpen] = useState(false);
  const [handle, setHandle] = useState('');
  // Who it's from, as the receiver will see it (persona review, 17 Oct). Starts as the
  // record's "Bred by" for a record logged here, empty for one received from someone else.
  const [from, setFrom] = useState(record.receivedFrom ? '' : (record.bredBy ?? ''));
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  // The sample's chain of custody (transfers.ts SampleDetails), all optional.
  const [sample, setSample] = useState<Record<keyof SampleDetails, string>>(EMPTY_SAMPLE);
  const [showSample, setShowSample] = useState(false);
  // Where it came from goes with it (summit 5b.4, origin-travels.ts), in two kinds the sender
  // chooses on every send: agreements and permits ticked, community and place lines not (review
  // of #254, F1: consent first). A record with neither shows nothing.
  const groups = originGroupsOf(record);
  const [originChoice, setOriginChoice] = useState<OriginChoice>(DEFAULT_ORIGIN_CHOICE);
  const [busy, setBusy] = useState(false);
  const [transferId, setTransferId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The code was made, but the sealed sample details weren't stored (transfers.ts offerTransfer).
  const [sampleError, setSampleError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const tr = useRecordT(record);
  const { t } = tr;

  // A value the registry would refuse (a line break, a hidden character, 31 February) is
  // said under the form, and the code isn't made until it is fixed.
  const problems = custodyProblems('sample', sample, tr);

  // A record that doesn't match its fingerprint isn't sent (api-store.ts).
  const mismatch = integrityOf(record.id) === 'mismatch';

  const send = async () => {
    if (!handle.trim() || problems.length || mismatch) return;
    setBusy(true);
    setError(null);
    // The record secret that lab reports are locked to must be in the record's sealed copy on
    // VeilCore before a lab code is made (round 4, F5): otherwise a wiped browser, restored
    // from a backup made before this plant, could never open its lab reports.
    let recordSecret: string | undefined;
    if (LAB_RESULTS_ENABLED) {
      const saved = await recordSecretSaved(record.id);
      if ('error' in saved) {
        setError(t('app.lab.send.secretNotSaved', { error: saved.error }));
        setBusy(false);
        return;
      }
      recordSecret = saved.recordSecret;
    }
    // The plant's lock for lab reports goes sealed inside the offer too (round 3, P1), so a
    // lab never takes a lock from VeilCore's server, even with a code cut short.
    const plantLock = recordSecret ? await resultRecipientFor(recordSecret).catch(() => undefined) : undefined;
    const res = await offerTransfer(record, handle.trim(), {
      quantity: quantity.trim() || undefined,
      note: note.trim() || undefined,
      from: from.trim() || undefined,
      origin: originChoice,
      sample,
      ...(plantLock ? { resultLock: plantLock } : {}),
    });
    if ('error' in res) setError(labErrorWords(res.error, tr));
    else {
      // This delivery's own lock goes in the code, so the lab can send lab reports back
      // that only this plant's holder can open (lab-results.ts). Not where lab reports are
      // off (config/network.ts): a code with a lock would promise something the registry
      // can't do there.
      const lock = recordSecret
        ? await resultRecipientFor(recordSecret, res.transferId).catch(() => undefined)
        : undefined;
      // The offer key opens what the code's receiver learns about the plant; only the code carries it.
      const code = shareCodeFor(res.transferId, res.claimCode, lock, res.offerKey);
      // Kept here (and in the backup): the registry can't show the code again.
      rememberSentCode(code);
      setSampleError(res.sampleError ?? null);
      setTransferId(code);
      labChanged();
    }
    setBusy(false);
  };

  const reset = () => {
    setOpen(false);
    setTransferId(null);
    setHandle('');
    setQuantity('');
    setNote('');
    setSample(EMPTY_SAMPLE);
    setShowSample(false);
    setOriginChoice(DEFAULT_ORIGIN_CHOICE);
    setError(null);
    setSampleError(null);
  };
  const sampleField = (k: keyof SampleDetails) => ({
    value: sample[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setSample({ ...sample, [k]: e.target.value.slice(0, CUSTODY_LIMITS.sample[k]) }),
    fullWidth: true,
    size: 'small' as const,
  });

  // The same, for a box with a Scan button (scan/ScanTextField.tsx).
  const scanField = (k: 'sampleId' | 'sealNumber') => ({
    value: sample[k],
    onValue: (v: string) => setSample({ ...sample, [k]: v.slice(0, CUSTODY_LIMITS.sample[k]) }),
    fullWidth: true,
    size: 'small' as const,
  });

  const copyCode = async () => {
    if (!transferId) return;
    await navigator.clipboard.writeText(transferId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <>
      {trigger ? (
        trigger(() => setOpen(true))
      ) : (
        <Button variant="outlined" startIcon={<SendIcon />} onClick={() => setOpen(true)}>
          {t('app.plant.next.sample.action')}
        </Button>
      )}

      <Dialog open={open} onClose={reset} maxWidth="sm" fullWidth>
        <DialogTitle>
          {transferId ? t('app.lab.send.ready') : t('app.lab.send.title', { name: recordTitle(record) })}
        </DialogTitle>
        <DialogContent>
          {transferId ? (
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Alert severity="success" variant="outlined">
                {t(LAB_RESULTS_ENABLED ? 'app.lab.send.giveWithResults' : 'app.lab.send.give', { handle })}
              </Alert>
              <Box
                sx={{
                  p: 2,
                  borderRadius: 1,
                  background: mix(color.text, 4),
                  fontFamily: CODE_FONT,
                  fontSize: 20,
                  textAlign: 'center',
                  letterSpacing: 1,
                  wordBreak: 'break-all',
                }}
              >
                {transferId}
              </Box>
              <Stack direction="row" spacing={1}>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<ContentCopyIcon />}
                  onClick={() => void copyCode()}
                  sx={{ flex: 1, minHeight: 40 }}
                >
                  {copied ? t('app.lab.send.copied') : t('app.lab.send.copy')}
                </Button>
                {canShare && <ShareCodeButton code={transferId} name={recordTitle(record)} />}
              </Stack>
              <Alert severity="warning" variant="outlined">
                {rich(t('app.lab.send.dontWrite'), { b: (c) => <b>{c}</b> })}
              </Alert>
              {/* The short reference (persona review, 17 Oct): the code is ~150 characters, too
                  long to read out or write on an intake form; its first part alone receives nothing. */}
              <Typography variant="body2" data-short-ref="">
                {rich(
                  t('app.lab.send.shortRef'),
                  { b: (c) => <b style={{ fontFamily: CODE_FONT }}>{c}</b> },
                  { ref: parseShareCode(transferId).transferId },
                )}
              </Typography>
              {sampleError && (
                <Alert severity="warning" variant="outlined" data-sample-not-saved="">
                  {t('app.lab.send.sampleNotSaved', { error: labErrorWords(sampleError, tr) })}
                </Alert>
              )}
              {!sampleError && sampleLine(sampleDetailsOf(sample)) && (
                <Typography variant="body2" data-sample-sent="">
                  {rich(
                    t('app.lab.send.labWillCheck'),
                    { b: (c) => <b>{c}</b> },
                    { line: sampleLine(sampleDetailsOf(sample), tr) },
                  )}
                </Typography>
              )}
              <Typography variant="caption" color="text.secondary">
                {t('app.lab.send.nothingYet')}
              </Typography>
            </Stack>
          ) : (
            <Stack spacing={2} sx={{ pt: 1 }}>
              {mismatch && (
                <Alert severity="error" variant="outlined" data-integrity="mismatch">
                  {t('app.sealed.mismatch')}
                </Alert>
              )}
              <Typography variant="body2" color="text.secondary">
                {t('app.lab.send.intro')}
              </Typography>
              <TextField
                label={t('app.lab.send.who')}
                helperText={t('app.lab.send.whoHelp')}
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                fullWidth
              />
              <TextField
                label={t('app.lab.send.from')}
                helperText={t('app.lab.send.fromHelp')}
                value={from}
                onChange={(e) => setFrom(e.target.value.slice(0, OFFER_FROM_MAX))}
                slotProps={{ htmlInput: { maxLength: OFFER_FROM_MAX } }}
                fullWidth
              />
              <TextField
                label={t('app.lab.send.quantity')}
                placeholder={t('app.lab.send.quantityPlaceholder')}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value.slice(0, OFFER_QUANTITY_MAX))}
                helperText={
                  quantity.length >= OFFER_QUANTITY_MAX * 0.8
                    ? t('app.lab.send.count', { n: quantity.length, max: OFFER_QUANTITY_MAX })
                    : undefined
                }
                slotProps={{ htmlInput: { maxLength: OFFER_QUANTITY_MAX } }}
                fullWidth
              />
              <TextField
                label={t('app.lab.send.note')}
                helperText={
                  // The registry holds the offer only up to a size (transfers.ts OFFER_MAX_BYTES);
                  // capping the note here means a code is never refused after it was typed.
                  note.length >= OFFER_NOTE_MAX * 0.8
                    ? `${t('app.lab.send.noteHelp')} ${t('app.lab.send.count', { n: note.length, max: OFFER_NOTE_MAX })}`
                    : t('app.lab.send.noteHelp')
                }
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, OFFER_NOTE_MAX))}
                slotProps={{ htmlInput: { maxLength: OFFER_NOTE_MAX } }}
                fullWidth
              />
              {(groups.agreements || groups.community) && (
                <Box
                  data-origin-travels=""
                  sx={{ p: 1.5, borderRadius: 1, border: '1px solid', borderColor: 'divider' }}
                >
                  <Typography variant="subtitle2">{t('app.origin.travel.title')}</Typography>
                  <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1 }}>
                    {t('app.origin.travel.help')}
                  </Typography>
                  {groups.agreements && (
                    <OriginGroup
                      kind="agreements"
                      lines={groups.agreements}
                      on={originChoice.agreements}
                      setOn={(agreements) => setOriginChoice({ ...originChoice, agreements })}
                      title={t('app.origin.travel.agreements')}
                      help={t('app.origin.travel.agreementsHelp')}
                      note={t('app.origin.travel.agreementsTyped')}
                      tick={t('app.origin.travel.sendAgreements')}
                      leftOut={t('app.origin.travel.agreementsLeftOut')}
                    />
                  )}
                  {groups.community && (
                    <OriginGroup
                      kind="community"
                      lines={groups.community}
                      on={originChoice.community}
                      setOn={(community) => setOriginChoice({ ...originChoice, community })}
                      title={t('app.origin.travel.community')}
                      help={t('app.origin.travel.communityHelp')}
                      tick={t('app.origin.travel.sendCommunity')}
                    />
                  )}
                </Box>
              )}
              {showSample ? (
                <Stack spacing={1.5} data-sample-details="">
                  <Typography variant="subtitle2">{t('app.lab.send.sample')}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ mt: '0 !important' }}>
                    {t('app.lab.send.sampleHelp')}
                  </Typography>
                  <ScanTextField label={t('app.lab.send.sampleId')} {...scanField('sampleId')} />
                  <ScanTextField label={t('app.lab.send.sealNumber')} {...scanField('sealNumber')} />
                  <TextField
                    label={t('app.lab.field.takenFrom')}
                    helperText={t('app.lab.send.takenFromHelp')}
                    {...sampleField('takenFrom')}
                  />
                  <TextField
                    label={t('app.lab.field.takenOn')}
                    type="date"
                    slotProps={{ inputLabel: { shrink: true } }}
                    {...sampleField('takenOn')}
                  />
                  <TextField
                    label={t('app.lab.send.witness')}
                    helperText={t('app.lab.send.witnessHelp')}
                    {...sampleField('witness')}
                  />
                </Stack>
              ) : (
                <Button size="small" onClick={() => setShowSample(true)} sx={{ alignSelf: 'flex-start' }}>
                  {t('app.lab.send.addSample')}
                </Button>
              )}
              {problems.length > 0 && (
                <Alert severity="warning" variant="outlined" data-sample-problem="">
                  {problems.map((p) => (
                    <Box key={p} component="span" sx={{ display: 'block' }}>
                      {p}
                    </Box>
                  ))}
                </Alert>
              )}
              {error && (
                <Alert severity="warning" variant="outlined">
                  {error}
                  <SupportDetails step="lab delivery" error={error} />
                </Alert>
              )}
              {/* Just above "Make the code", which sends the delivery to VeilCore's server. */}
              <SealConsent id="seal-consent-send" mt={0} action="send" />
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={reset}>{transferId ? t('app.backup.done') : t('app.common.cancel')}</Button>
          {!transferId && (
            <Button
              variant="contained"
              onClick={send}
              disabled={busy || !handle.trim() || problems.length > 0 || mismatch}
              aria-describedby="seal-consent-send"
            >
              {t('app.lab.send.make')}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
};

const EMPTY_SAMPLE: Record<keyof SampleDetails, string> = {
  sampleId: '',
  sealNumber: '',
  takenFrom: '',
  takenOn: '',
  witness: '',
};

const ShareCodeButton: React.FC<{ code: string; name: string }> = ({ code, name }) => {
  const { t } = useT();
  return (
    <Button
      size="small"
      variant="outlined"
      startIcon={<ShareIcon />}
      sx={{ flex: 1, minHeight: 40 }}
      onClick={() => {
        // Cancelling the share sheet rejects; nothing to tell anyone.
        navigator.share({ title: t('app.lab.send.shareTitle', { name }), text: code }).catch(() => undefined);
      }}
    >
      {t('app.lab.send.share')}
    </Button>
  );
};

/**
 * "Sent to <handle>, waiting" on the breeder's plant page, for codes nobody has used yet,
 * with the code shown again when this browser (or the backup it came from) has it.
 */
export const WaitingDeliveries: React.FC<{ open: readonly SentTransfer[] }> = ({ open }) => {
  const [shown, setShown] = useState<string>();
  const tr = useT();
  if (open.length === 0) return null;
  return (
    <Stack spacing={1}>
      {open.map((t) => {
        const code = sentCodeFor(t.id);
        return (
          <Alert
            key={t.id}
            severity="info"
            variant="outlined"
            icon={<SendIcon />}
            action={
              code ? (
                <Button
                  color="inherit"
                  onClick={() => setShown(shown === t.id ? undefined : t.id)}
                  sx={{ minHeight: 40 }}
                >
                  {shown === t.id ? tr.t('app.lab.send.hide') : tr.t('app.lab.send.showAgain')}
                </Button>
              ) : undefined
            }
          >
            {rich(
              tr.t('app.lab.send.waiting'),
              { b: (c) => <b>{c}</b> },
              { handle: recipientName(t, tr), date: tr.date(t.created_at) },
            )}
            {t.sample_custody && tr.t('app.lab.send.waitingSample', { line: sampleLine(t.sample_custody, tr) })}
            {!code && tr.t('app.lab.send.otherBrowser')}
            {shown === t.id && code && (
              <Box sx={{ mt: 1 }}>
                <Box
                  sx={{
                    p: 1.25,
                    borderRadius: 1,
                    background: mix(color.text, 4),
                    fontFamily: CODE_FONT,
                    wordBreak: 'break-all',
                  }}
                >
                  {code}
                </Box>
                <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<ContentCopyIcon />}
                    onClick={() => void navigator.clipboard.writeText(code)}
                    sx={{ minHeight: 40 }}
                  >
                    {tr.t('app.lab.send.copy')}
                  </Button>
                  {typeof navigator.share === 'function' && <ShareCodeButton code={code} name={recipientName(t, tr)} />}
                </Stack>
              </Box>
            )}
          </Alert>
        );
      })}
    </Stack>
  );
};

/**
 * One kind of origin line in the send dialog: its lines (struck through while they won't go), a
 * plain line about it, and its own tick. `leftOut` is said when a kind that normally goes is
 * unticked.
 */
const OriginGroup: React.FC<{
  kind: 'agreements' | 'community';
  lines: Parameters<typeof OriginLines>[0]['origin'];
  on: boolean;
  setOn: (on: boolean) => void;
  title: string;
  help: string;
  /** A second plain line under the lines, when there is one. */
  note?: string;
  tick: string;
  leftOut?: string;
}> = ({ kind, lines, on, setOn, title, help, note, tick, leftOut }) => (
  <Box data-origin-group={kind} data-send={on ? 'yes' : 'no'} sx={{ mt: 1.5 }}>
    <Typography variant="body2" sx={{ fontWeight: 700 }}>
      {title}
    </Typography>
    <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.5 }}>
      {help}
    </Typography>
    <Box sx={on ? undefined : { opacity: 0.6, textDecoration: 'line-through' }}>
      <OriginLines origin={lines} />
    </Box>
    {note && (
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }} data-origin-note={kind}>
        {note}
      </Typography>
    )}
    <FormControlLabel
      sx={{ mt: 0.5 }}
      control={<Checkbox checked={on} onChange={(e) => setOn(e.target.checked)} />}
      label={tick}
    />
    {!on && leftOut && (
      <Alert severity="warning" variant="outlined" data-origin-left-out={kind}>
        {leftOut}
      </Alert>
    )}
  </Box>
);
