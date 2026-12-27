// Sending a cultivar to a lab or another breeder.
//
// This is where a record stops being the holder's own claim. When the recipient
// confirms receipt, the attestation is recorded against their key — which is the single
// biggest increase in what the record is worth as evidence, and the only way to get one.
//
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useState } from 'react';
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
  Radio,
  RadioGroup,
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
import { integrityOf, recordSecretSaved, sampleNumbersUsed, type StrainRecord } from '../veilcore/records';
import { breederWords, newSampleNumber, sampleNumberName } from '../veilcore/sample-number';
import { labelOf, loadGrant, sealedGrantOf, type DisclosureKey } from '../veilcore/disclosure';
import { rich, useRecordT, useT, type Translator } from '../i18n/app';
import { isAnimal, recordTitle } from '../veilcore/animal-profile';
import { isStrain } from '../veilcore/strain-profile';
import {
  DEFAULT_ORIGIN_CHOICE,
  hasPermitOrAgreement,
  originGroupsOf,
  type OriginChoice,
} from '../veilcore/origin-travels';
import { OriginLines } from './flow/OriginStep';
import { sexWords } from './flow/AnimalForm';
import { strainGroupWords } from './flow/StrainForm';
import { errorWords } from '../i18n/error-words';
import { SupportDetails } from './SupportDetails';
import { CODE_FONT } from '../config/theme';
import { color, mix } from '../config/tokens';
import { SealConsent } from './flow/SealConsent';

export const SendToLab: React.FC<{
  record: StrainRecord;
  /** Draw the opener yourself (the plant page's action list); default is a button. */
  trigger?: (open: () => void) => React.ReactNode;
  /** Most labs have their own form: the sample number for it instead (OwnFormSample.tsx). */
  onOwnForm?: () => void;
}> = ({ record, trigger, onOwnForm }) => {
  const [open, setOpen] = useState(false);
  const [handle, setHandle] = useState('');
  // Asked first, nothing picked, never guessed from the name typed. A lab is told a sample number and
  // no names (sample-number.ts); a breeder or buyer gets the names. Either can be switched.
  const [to, setTo] = useState<Recipient>();
  const [names, setNames] = useState(false);
  const [from, setFrom] = useState('');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  // The sample's chain of custody (transfers.ts SampleDetails), all optional.
  const [sample, setSample] = useState<Record<keyof SampleDetails, string>>(EMPTY_SAMPLE);
  const [showSample, setShowSample] = useState(false);
  // Where it came from goes with it (summit 5b.4, origin-travels.ts), in two kinds the sender
  // chooses on every send. A record with a permit or a material agreement asks about those, and no
  // code is made until it is answered: they normally have to go, and can say who the sender is.
  // Community and place lines go only when ticked. A record with neither shows nothing.
  const groups = originGroupsOf(record);
  const askTerms = hasPermitOrAgreement(record);
  const [termsAnswered, setTermsAnswered] = useState(false);
  const [originChoice, setOriginChoice] = useState<OriginChoice>(DEFAULT_ORIGIN_CHOICE);
  const [busy, setBusy] = useState(false);
  // The code just made, with what it was made with: the form can be closed or changed while it is
  // being made. Its number is never shown before: one shown and then lost (the dialog closed) may
  // already be on a tube, and it would be nobody's.
  const [made, setMade] = useState<Made>();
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
    if (busy || !to || !handle.trim() || problems.length || mismatch || (askTerms && !termsAnswered)) return;
    setBusy(true);
    setError(null);
    try {
      await makeCode();
    } catch (e) {
      // Nothing left locked behind a failure nobody expected.
      setError(errorWords(e, tr));
    }
    setBusy(false);
  };

  const makeCode = async () => {
    // The record secret that lab reports are locked to must be in the record's sealed copy on
    // VeilCore before a lab code is made (round 4, F5): otherwise a wiped browser, restored
    // from a backup made before this plant, could never open its lab reports.
    let recordSecret: string | undefined;
    if (LAB_RESULTS_ENABLED) {
      const saved = await recordSecretSaved(record.id);
      if ('error' in saved) {
        setError(t('app.lab.send.secretNotSaved', { error: saved.error }));
        return;
      }
      recordSecret = saved.recordSecret;
    }
    // The plant's lock for lab reports goes sealed inside the offer too (round 3, P1), so a
    // lab never takes a lock from VeilCore's server, even with a code cut short.
    const plantLock = recordSecret ? await resultRecipientFor(recordSecret).catch(() => undefined) : undefined;
    const sampleNumber = newSampleNumber(sampleNumbersUsed());
    const typedId = sample.sampleId.trim();
    // The number is also the sample's label, unless the sender typed their own.
    const label = { ...sample, sampleId: typedId || sampleNumber };
    const who = handle.trim();
    const res = await offerTransfer(record, who, {
      quantity: quantity.trim() || undefined,
      note: note.trim() || undefined,
      names,
      from: names ? from.trim() || undefined : undefined,
      sampleNumber,
      origin: originChoice,
      sample: label,
      ...(plantLock ? { resultLock: plantLock } : {}),
    });
    if ('error' in res) setError(errorWords(labErrorWords(res.error, tr), tr));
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
      setMade({
        code,
        handle: who,
        // Read from what was sealed and sent, never from the form.
        details:
          res.offered.strainName === sampleNumberName(sampleNumber) ? undefined : detailsIn(res.offered as Sayable, tr),
        number: sampleNumber,
        labelled: !!typedId,
        line: sampleLine(sampleDetailsOf(label), tr),
      });
      setSampleError(res.sampleError ?? null);
      labChanged();
    }
  };

  const pick = (who: Recipient) => {
    setTo(who);
    setNames(who === 'other');
    setFrom('');
    // What to send is a different answer for a different receiver: asked again, and unticked.
    setTermsAnswered(false);
    setOriginChoice(DEFAULT_ORIGIN_CHOICE);
  };

  const close = () => {
    setOpen(false);
    // A code on its way can't be called back: what it was made with stays, for when it is opened again.
    if (busy) return;
    setMade(undefined);
    setHandle('');
    setQuantity('');
    setNote('');
    setTo(undefined);
    setNames(false);
    setFrom('');
    setTermsAnswered(false);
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
    disabled: busy,
  });

  // The same, for a box with a Scan button (scan/ScanTextField.tsx).
  const scanField = (k: 'sampleId' | 'sealNumber') => ({
    value: sample[k],
    onValue: (v: string) => setSample({ ...sample, [k]: v.slice(0, CUSTODY_LIMITS.sample[k]) }),
    fullWidth: true,
    size: 'small' as const,
    disabled: busy,
  });

  const copyCode = async () => {
    if (!made) return;
    await navigator.clipboard.writeText(made.code);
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
      {/* It failed after the form was closed: said here, or nobody would know there is no code. */}
      {error && !open && (
        <Alert severity="warning" variant="outlined" sx={{ m: 1.5 }} data-send-failed="">
          {t('app.lab.send.failedClosed', { handle: handle.trim() })}
          <Box sx={{ mt: 0.5, '&::first-letter': { textTransform: 'uppercase' } }}>{error}</Box>
          <Button color="inherit" variant="outlined" onClick={() => setOpen(true)} sx={{ mt: 1, minHeight: 44 }}>
            {t('app.lab.send.openAgain')}
          </Button>
        </Alert>
      )}

      <Dialog open={open} onClose={close} maxWidth="sm" fullWidth>
        <DialogTitle>
          {made ? t('app.lab.send.ready') : t('app.lab.send.title', { name: recordTitle(record) })}
        </DialogTitle>
        <DialogContent>
          {made ? (
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Alert severity="success" variant="outlined">
                {t(LAB_RESULTS_ENABLED ? 'app.lab.send.giveWithResults' : 'app.lab.send.give', { handle: made.handle })}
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
                {made.code}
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
                {canShare && <ShareCodeButton code={made.code} />}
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
                  { ref: parseShareCode(made.code).transferId },
                )}
              </Typography>
              {sampleError && (
                <Alert severity="warning" variant="outlined" data-sample-not-saved="">
                  {t('app.lab.send.sampleNotSaved', { error: labErrorWords(sampleError, tr) })}
                </Alert>
              )}
              {/* Its own label was typed: that is on the tube already, and the number is only its name. */}
              {(!made.details || !made.labelled) && (
                <Typography variant="body1" data-write-number="">
                  {rich(
                    t(
                      made.labelled
                        ? 'app.lab.send.number'
                        : made.details
                          ? 'app.lab.send.writeNumberNamed'
                          : 'app.lab.send.writeNumber',
                    ),
                    { b: (c) => <b style={{ fontFamily: CODE_FONT, whiteSpace: 'nowrap' }}>{c}</b> },
                    { number: made.number },
                  )}
                </Typography>
              )}
              <Typography variant="body2" data-went={made.details ? 'names' : 'number'}>
                {made.details ? t('app.lab.send.namesGo', { details: made.details }) : t('app.lab.send.wentNumber')}
              </Typography>
              {!sampleError && made.line && (
                <Typography variant="body2" data-sample-sent="">
                  {rich(t('app.lab.send.labWillCheck'), { b: (c) => <b>{c}</b> }, { line: made.line })}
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
              {onOwnForm && !busy && (
                <Button
                  variant="text"
                  onClick={() => {
                    setOpen(false);
                    onOwnForm();
                  }}
                  sx={{ minHeight: 44, alignSelf: 'flex-start' }}
                  data-own-from-send=""
                >
                  {t('app.ownlab.fromSend')}
                </Button>
              )}
              <Choice
                name="for-whom"
                label={t('app.lab.send.forWhom')}
                value={to}
                options={[
                  ['lab', t('app.lab.send.forLab')],
                  ['other', t('app.lab.send.forOther')],
                ]}
                onPick={pick}
                disabled={busy}
              />
            </Stack>
          )}
          {!made && to && (
            <Stack spacing={2} sx={{ pt: 2 }}>
              <WhatTheySee
                record={record}
                names={names}
                setNames={setNames}
                from={from}
                setFrom={setFrom}
                disabled={busy}
              />
              <TextField
                label={t('app.lab.send.who')}
                helperText={t('app.lab.send.whoHelp')}
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                disabled={busy}
                fullWidth
              />
              <TextField
                label={t('app.lab.send.quantity')}
                placeholder={t('app.lab.send.quantityPlaceholder')}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value.slice(0, OFFER_QUANTITY_MAX))}
                disabled={busy}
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
                    ? `${t('app.lab.send.noteHelp')}${t('app.common.sentenceSep')}${t('app.lab.send.count', { n: note.length, max: OFFER_NOTE_MAX })}`
                    : t('app.lab.send.noteHelp')
                }
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, OFFER_NOTE_MAX))}
                disabled={busy}
                slotProps={{ htmlInput: { maxLength: OFFER_NOTE_MAX } }}
                fullWidth
              />
              {(groups.agreements || groups.community) && (
                <Box
                  data-origin-travels=""
                  sx={{ p: 1.5, borderRadius: 1, border: '1px solid', borderColor: 'divider' }}
                >
                  {groups.agreements && askTerms ? (
                    <Box
                      data-origin-group="agreements"
                      data-send={!termsAnswered ? 'ask' : originChoice.agreements ? 'yes' : 'no'}
                    >
                      <Choice
                        name="agreements"
                        label={t('app.origin.travel.askAgreements')}
                        value={termsAnswered ? (originChoice.agreements ? 'yes' : 'no') : undefined}
                        options={[
                          ['yes', t('app.lab.recv.yes')],
                          ['no', t('app.lab.recv.no')],
                        ]}
                        onPick={(v) => {
                          setTermsAnswered(true);
                          setOriginChoice({ ...originChoice, agreements: v === 'yes' });
                        }}
                        disabled={busy}
                      />
                      {termsAnswered && !originChoice.agreements ? (
                        <LeftOut lines={groups.agreements} />
                      ) : (
                        <OriginLines origin={groups.agreements} />
                      )}
                      <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>
                        {t('app.origin.travel.agreementsHelp')}
                        {t('app.common.sentenceSep')}
                        {t('app.origin.travel.agreementsTyped')}
                      </Typography>
                    </Box>
                  ) : (
                    groups.agreements && (
                      <OriginGroup
                        kind="agreements"
                        lines={groups.agreements}
                        on={originChoice.agreements}
                        setOn={(agreements) => setOriginChoice({ ...originChoice, agreements })}
                        disabled={busy}
                        title={t('app.origin.travel.agreements')}
                        help={t('app.origin.travel.agreementsHelp')}
                        note={t('app.origin.travel.agreementsTyped')}
                        tick={t('app.origin.travel.sendAgreements')}
                      />
                    )
                  )}
                  {groups.community && (
                    <OriginGroup
                      kind="community"
                      lines={groups.community}
                      on={originChoice.community}
                      setOn={(community) => setOriginChoice({ ...originChoice, community })}
                      disabled={busy}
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
                  <ScanTextField
                    label={t('app.lab.send.sampleId')}
                    helperText={t('app.lab.send.sampleIdHelp')}
                    {...scanField('sampleId')}
                  />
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
                <Button
                  size="small"
                  onClick={() => setShowSample(true)}
                  disabled={busy}
                  sx={{ alignSelf: 'flex-start' }}
                >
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
          {/* Not "Cancel" while the code is being made: closing doesn't stop it. */}
          <Button onClick={close}>
            {made ? t('app.backup.done') : t(busy ? 'app.lab.send.hide' : 'app.common.cancel')}
          </Button>
          {!made && (
            <Button
              variant="contained"
              onClick={send}
              disabled={
                busy || !to || !handle.trim() || problems.length > 0 || mismatch || (askTerms && !termsAnswered)
              }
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

type Recipient = 'lab' | 'other';

/** A code, and what it was made with. */
type Made = {
  code: string;
  handle: string;
  /** The names and details they get; undefined when only the number went. */
  details?: string;
  number: string;
  /** The sender typed the tube's own label, so the number isn't on it. */
  labelled: boolean;
  /** The sample details that went with it, in one line. */
  line: string;
};

/** One question with two answers, neither picked for the sender. */
const Choice = <V extends string>({
  name,
  label,
  value,
  options,
  onPick,
  disabled,
}: {
  name: string;
  label: string;
  value: V | undefined;
  options: readonly (readonly [V, string])[];
  onPick: (v: V) => void;
  disabled: boolean;
}) => (
  <Box data-choice={name} data-picked={value ?? 'none'}>
    <Typography variant="subtitle2" id={`choice-${name}`}>
      {label}
    </Typography>
    <RadioGroup
      row
      aria-labelledby={`choice-${name}`}
      value={value ?? ''}
      onChange={(e) => onPick(e.target.value as V)}
    >
      {options.map(([v, words]) => (
        <FormControlLabel key={v} value={v} control={<Radio />} label={words} disabled={disabled} />
      ))}
    </RadioGroup>
  </Box>
);

/** What a receiver can already look up about a record, that would say whose or what it is. */
const NAMING: readonly DisclosureKey[] = ['name', 'bred-by', 'parent-names', 'individual-id'];

/**
 * The naming facts already public for this record: what the holder chose to publish, and what the
 * registry says it shows now (either can be ahead of the other).
 */
const usePublicNames = (record: StrainRecord): DisclosureKey[] => {
  const [shown, setShown] = useState<readonly DisclosureKey[]>([]);
  useEffect(() => {
    let live = true;
    void loadGrant(record.id).then((g) => {
      if (live && g && !('error' in g)) setShown(g.serverShow ?? []);
    });
    return () => {
      live = false;
    };
  }, [record.id]);
  const on = new Set([...(sealedGrantOf(record) ?? []), ...shown]);
  return NAMING.filter((k) => on.has(k));
};

type Sayable = Pick<
  StrainRecord,
  'strainName' | 'bredBy' | 'dateCreated' | 'profile' | 'refId' | 'animal' | 'strain'
> & {
  /** Who it is from, in an offer. */
  readonly from?: string;
};

/** The names and details in a record, or in an offer already sent, in one line. */
const detailsIn = (r: Sayable, tr: Translator): string => {
  const animal = isAnimal(r) ? r.animal : undefined;
  const strain = isStrain(r) ? r.strain : undefined;
  return [
    r.strainName,
    breederWords(r, tr),
    r.dateCreated,
    ...(animal ? [r.refId, animal.idScheme, animal.breed, sexWords(animal.sex, tr)] : []),
    ...(strain ? [r.refId, ...(strain.deposits ?? []), strain.generation] : []),
    r.from,
  ]
    .filter(Boolean)
    .join(' · ');
};

/**
 * What the receiver is told about the material, each thing shown before it is sent: a sample number
 * and no names (a lab), or the names and details (a breeder or buyer). One button switches it.
 */
const WhatTheySee: React.FC<{
  record: StrainRecord;
  names: boolean;
  setNames: (on: boolean) => void;
  from: string;
  setFrom: (v: string) => void;
  /** While the code is being made: what is shown is what is going, so none of it can change. */
  disabled: boolean;
}> = ({ record, names, setNames, from, setFrom, disabled }) => {
  const tr = useRecordT(record);
  const { t } = tr;
  const isPublic = usePublicNames(record);
  const strain = isStrain(record) ? record.strain : undefined;
  // Goes with a number and with the names alike: a lab needs it to test.
  const kind = [strain ? strainGroupWords(strain.group ?? 'other', tr) : undefined, record.taxon].filter(Boolean);
  return (
    <Box
      sx={{ p: 1.5, borderRadius: 1, border: '1px solid', borderColor: 'divider' }}
      data-they-see={names ? 'names' : 'number'}
    >
      <Typography variant="body2">
        {names ? t('app.lab.send.namesGo', { details: detailsIn(record, tr) }) : t('app.lab.send.numberHelp')}
        {kind.length > 0 && t('app.common.sentenceSep') + t('app.lab.send.speciesGoes', { species: kind.join(' · ') })}
      </Typography>
      <Button
        size="small"
        variant="outlined"
        disabled={disabled}
        onClick={() => {
          setNames(!names);
          setFrom('');
        }}
        sx={{ mt: 1, minHeight: 40 }}
      >
        {names ? t('app.lab.send.dropNames') : t('app.lab.send.addNames')}
      </Button>
      {names && (
        <TextField
          label={t('app.lab.send.from')}
          helperText={t('app.lab.send.fromHelp')}
          value={from}
          onChange={(e) => setFrom(e.target.value.slice(0, OFFER_FROM_MAX))}
          disabled={disabled}
          slotProps={{ htmlInput: { maxLength: OFFER_FROM_MAX } }}
          fullWidth
          sx={{ mt: 2 }}
        />
      )}
      {!names && isPublic.length > 0 && (
        <Alert severity="info" variant="outlined" sx={{ mt: 1 }} data-already-public="">
          {t('app.lab.send.alreadyPublic', { list: isPublic.map((k) => labelOf(k, tr)).join(' · ') })}
        </Alert>
      )}
    </Box>
  );
};

/** The share sheet's title says only what the text is: it can show in the receiver's inbox. */
const ShareCodeButton: React.FC<{ code: string }> = ({ code }) => {
  const { t } = useT();
  return (
    <Button
      size="small"
      variant="outlined"
      startIcon={<ShareIcon />}
      sx={{ flex: 1, minHeight: 40 }}
      onClick={() => {
        // Cancelling the share sheet rejects; nothing to tell anyone.
        navigator.share({ title: t('app.lab.send.shareTitle'), text: code }).catch(() => undefined);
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
                  {typeof navigator.share === 'function' && <ShareCodeButton code={code} />}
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
 * What stays behind, line by line, before anything is sent: a country, a permit, a variety's
 * registration (granted or pending). The receiver is told only that something was left out.
 */
const LeftOut: React.FC<{ lines: Parameters<typeof OriginLines>[0]['origin'] }> = ({ lines }) => {
  const { t } = useT();
  return (
    <Alert severity="warning" variant="outlined" sx={{ my: 0.5 }} data-origin-left-out="agreements">
      {t('app.origin.travel.agreementsLeftOut')}
      <OriginLines origin={lines} />
    </Alert>
  );
};

/**
 * One kind of origin line in the send dialog: its lines (struck through while they won't go), a
 * plain line about it, and its own tick.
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
  disabled: boolean;
}> = ({ kind, lines, on, setOn, title, help, note, tick, disabled }) => (
  <Box data-origin-group={kind} data-send={on ? 'yes' : 'no'} sx={{ mt: 1.5 }}>
    <Typography variant="body2" sx={{ fontWeight: 700 }}>
      {title}
    </Typography>
    <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.5 }}>
      {help}
    </Typography>
    {!on && kind === 'agreements' ? (
      <LeftOut lines={lines} />
    ) : (
      <Box sx={on ? undefined : { opacity: 0.6, textDecoration: 'line-through' }}>
        <OriginLines origin={lines} />
      </Box>
    )}
    {note && (
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }} data-origin-note={kind}>
        {note}
      </Typography>
    )}
    <FormControlLabel
      sx={{ mt: 0.5 }}
      control={<Checkbox checked={on} onChange={(e) => setOn(e.target.checked)} />}
      disabled={disabled}
      label={tick}
    />
  </Box>
);
