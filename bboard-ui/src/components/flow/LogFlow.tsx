// Logging a plant, one thing per screen: the plant → check it → seal and date stamp →
// (lab report) → save the backup and check it → the plant's page.
//
// The counter says "Step n of 4" for the four screens everyone sees; the lab report is
// marked Optional and not counted. Each new screen starts at the top with focus on its
// heading, and the heading carries the step for screen readers (FlowFrame.ScreenHeading).
// What is typed on the first screen is kept as it is typed (log-flow-state.ts), so going
// Home loses nothing; once sealed, the plant itself is saved and the draft goes.
//
// Why this order (docs/simple-flow.md):
//   - a check-your-answers screen comes before the one action that can't be undone;
//   - sealing and the date stamp are one button: two buttons for one intent is a chance to
//     stop halfway;
//   - the backup comes last, so it holds everything, including a lab report's pairing salt
//     (a backup saved before the pairing would not). Until it is checked, the record's
//     keys live in this browser and Home says "Finish: save your backup". A browser that
//     won't keep them (a private window) is asked for the backup BEFORE the date stamp.
//   - saving the file is not the same as having it: the step ends only when the saved copy
//     is opened and read back (backup.ts, checkBackup).
//   - records already saved with VeilCore (the account copy counts, and holds this record once
//     saved now) skip the file step: the flow is three steps and ends after the lab report
//     (way-back.ts). Where there is no way back yet, the file step is the one prompt after the
//     seal, and it offers this device's lock too (BackupStep).
// SPDX-License-Identifier: Apache-2.0

import React, { Suspense, lazy, useEffect, useId, useRef, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Collapse,
  FormControl,
  FormControlLabel,
  FormLabel,
  LinearProgress,
  Link,
  MenuItem,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import LockIcon from '@mui/icons-material/LockOutlined';
import DoneIcon from '@mui/icons-material/CheckCircleOutlined';
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { fingerprintFile } from '../../veilcore/commitment';
import {
  createRecord,
  draftSizeShare,
  getRecord,
  isKeptOnDeviceOnly,
  proofCodeSent,
  sizeWords,
  tooLargeToSave,
  useRecords,
  waitsToBeSent,
  type ParentRef,
} from '../../veilcore/records';
import { useInstantStamp } from '../../veilcore/instant-stamp';
import { useOfflineState } from '../../offline/register';
import { goesWords, instantLinesHere, sealedHereWords } from '../offline/offline-words';
import { sealAnimalRecord, sealRecord, sealStrainRecord } from '../../veilcore/seal-record';
import { localStamp } from '../../veilcore/time';
import { forgetUnusedKeys, keysFor, storageKeeps, useRecordKeys } from '../../veilcore/record-keys';
import { REAL_CHAIN, chainNotReady } from '../../veilcore/chain/config';
import { useKeyStamp } from '../chain/useKeyStamp';
import { reloadToRetryStamp } from '../../veilcore/chain/key-stamp';
import { useMidnightReach } from '../chain/useMidnightReach';
import { SupportDetails } from '../SupportDetails';
import { nextBatchWords, useAnchorCadence } from './dating-words';
import { AppHeader } from '../AppHeader';
import { BackupStep, SavingWithVeilCore } from './BackupStep';
import { accountState, useAccountState } from '../../veilcore/account-copy';
import { copyCountsHere, savedWithVeilCore } from './way-back';
import { IntakeBanner } from './IntakePage';
import { allowRecord, loadIntake } from '../../veilcore/intake';
import { ArgentinaCannabisCaution } from './ArgentinaCannabisCaution';
import { SealConsent } from './SealConsent';
import { PersonalDataWarning } from '../PersonalDataWarning';
import { showsArgentinaCannabisCaution } from '../../veilcore/argentina-cannabis';
import { FlowFrame, ScreenHeading, focusScreenHeading, softDisabled, visuallyHidden } from './FlowFrame';
import { useT, useRecordT, rich, type Translator } from '../../i18n/app';
import { forKind } from '../../i18n/translate';
import { ANIMAL_RECORDS_ENABLED, DOCUMENT_RECORDS_ENABLED, STRAIN_RECORDS_ENABLED } from '../../config/network';
import { AnimalForm, AnimalReviewLines } from './AnimalForm';
import { StartChoice } from './StartChoice';
import { StrainForm, StrainReviewLines } from './StrainForm';
import { emptyStrainDraft, strainSealInputOf } from './strain-draft';
import { animalSealInputOf, emptyAnimalDraft, loadLogKind, saveLogKind, type LogKind } from './animal-draft';
import { BREEDING_METHODS, breedingMethodWords } from './breeding-methods';
import { progressWords } from '../chain/progress-words';
import {
  type Draft,
  clearDraft,
  draftHasContent,
  emptyDraft,
  loadDraft,
  nextStageDraft,
  nextStageNamePlaceholder,
  nextStageStart,
  originApplies,
  originSourceOf,
  parseDraft,
  plantReady,
  reloadMayFix,
  saveDraft,
  sealInputOf,
  stampProblem,
  today,
  unsavedPlantLine,
} from './log-flow-state';
import { animalParentOptionsOf, parentOptionsOf, strainParentOptionsOf } from '../stage/record-kinds';
import { DatingPausedNotice } from '../DatingPausedNotice';
import { DisclosureReceipt } from '../chain/DisclosureReceipt';
import { AskFillContext, AskFilledBanner, useAskMark } from '../ask/AskFill';
import { HANDOFF_STATE_KEY, isBatch, readHandoff, type Handoff } from '../../ask/handoff';
import { prefillOf, type Prefill } from '../../ask/prefill';
import { allRecords } from '../../veilcore/records';
import {
  LANDRACE_METHOD,
  ORIGIN_MAX,
  ORIGIN_SOURCES,
  emptyOrigin,
  grantedNumber,
  looksPending,
  registrationState,
  sealedRegistration,
  type OriginSource,
} from '../../veilcore/origin-notes';
import { OriginReviewLine, OriginStep } from './OriginStep';
import { DeviceOnlyPlantChoice } from './DeviceOnlyPlantChoice';
import { plantKeptHere, withParents } from './device-only-plant';
import { errorWords } from '../../i18n/error-words';
// SEAL_EACH_STAGE, STAGE_PROMPT and SELECTED_PROMPT (stage-notes.ts) are shown here in the
// visitor's language: app.log.sealEachStage, app.log.stagePrompt, app.log.selectedPrompt.

// The lab report step (animation library) and the batch form (spreadsheet reader) are fetched once
// the first screen is up, not with it: a phone on a slow line draws "What are you logging?" first.
// Step2PairDna comes after the date stamp and BatchFlow only from a handed-over batch, so neither is
// asked for before the screen before it has been seen (an idle fetch below).
const loadPairDna = () => import('../wizard/Step2PairDna');
const Step2PairDna = lazy(() => loadPairDna().then((m) => ({ default: m.Step2PairDna })));
const BatchFlow = lazy(() => import('./BatchFlow').then((m) => ({ default: m.BatchFlow })));

type Screen = 'plant' | 'origin' | 'review' | 'stamp' | 'report' | 'saving' | 'backup';

/**
 * The counter. The lab report is optional, so it is not counted; nor is "Where it came from",
 * offered only for a landrace or received material, every field of it optional.
 */
export const STEP: Record<Screen, number | 'optional'> = {
  plant: 1,
  origin: 'optional',
  review: 2,
  stamp: 3,
  report: 'optional',
  saving: 4,
  backup: 4,
};

/**
 * "Step 1 of 4", or "Optional", in the visitor's language. Of 3 when the records are saved with
 * VeilCore, so the file step won't come (way-back.ts).
 */
const stepWords = (screen: Screen, tr: Translator, total: 3 | 4 = 4): string => {
  const n = STEP[screen];
  return n === 'optional' ? tr.t('app.log.optional') : tr.t('app.log.stepOf', { n, total });
};

export const LogFlow: React.FC = () => {
  // "Add the next generation or selection" on a plant's page opens /new?next=<its id>. Each
  // address is its own flow, with its own draft (log-flow-state.ts draftKeyFor): a new key,
  // so moving between them starts the screen afresh.
  const [params] = useSearchParams();
  const nextOf = params.get('next') ?? undefined;
  // A draft handed over by Ask, a record's own page or a link (ask/handoff.ts): read once per
  // arrival, then cleared from the address and the router state, so a reload or Back doesn't
  // fill it again. Ask can hand over a new one while this page is open: that starts afresh.
  const location = useLocation();
  const navigate = useNavigate();
  const carries = (l: { state: unknown; hash: string }) =>
    !!(l.state && typeof l.state === 'object' && HANDOFF_STATE_KEY in l.state) || l.hash.startsWith('#draft=');
  const [entry, setEntry] = useState(() => ({
    key: location.key,
    handoff: nextOf ? undefined : readHandoff(location, new Set(allRecords().map((r) => r.id))),
  }));
  useEffect(() => {
    if (location.key !== entry.key && carries(location) && !nextOf)
      setEntry({ key: location.key, handoff: readHandoff(location, new Set(allRecords().map((r) => r.id))) });
  }, [location.key]);
  useEffect(() => {
    if (carries(location))
      void navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: null });
  }, [location.key]);
  const { handoff } = entry;
  const handoffKey = handoff ? entry.key : '';
  if (handoff && isBatch(handoff.preset))
    return (
      <Suspense fallback={null}>
        <BatchFlow key={handoffKey} handoff={handoff} />
      </Suspense>
    );
  return <LogFlowFor key={(nextOf ?? '') + handoffKey} nextOf={nextOf} handoff={handoff} />;
};

/** How the first screen starts: undecided while a next stage's parent is still loading. */
type Start =
  | { readonly kind: 'ready'; readonly draft: Draft; readonly resumed: boolean }
  | { readonly kind: 'ask'; readonly draft: Draft; readonly other: Draft }
  // A handed-over draft while another is half-typed: replace it, or carry on with that one.
  | { readonly kind: 'replace'; readonly draft: Draft; readonly other: Draft }
  | { readonly kind: 'waiting' };

const NONE: ReadonlySet<string> = new Set();

const LogFlowFor: React.FC<{ nextOf?: string; handoff?: Handoff }> = ({ nextOf, handoff }) => {
  const [screen, setScreen] = useState<Screen>('plant');
  const records = useRecords(); // the plant may arrive after this page does (a reload)
  // Asked now, so by the date stamp step it's known whether dating on Midnight is paused (useKeyStamp).
  useMidnightReach();
  // The lab report step's code comes while the person fills the first screen, so it is there by the
  // time they reach it; not when the connection asks to save data (App.tsx savingData).
  useEffect(() => {
    const conn = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (conn?.saveData === true || conn?.effectiveType === 'slow-2g' || conn?.effectiveType === '2g') return;
    const go = () => void loadPairDna().catch(() => undefined);
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(go, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(go, 2000);
    return () => window.clearTimeout(id);
  }, []);
  const nextParent = nextOf ? records.find((r) => r.id === nextOf) : undefined;
  const [prefill] = useState<Prefill | undefined>(() => (handoff ? prefillOf(handoff, records) : undefined));
  // The fields Ask or a link filled, marked until the person moves on from this screen.
  const [filled, setFilled] = useState<ReadonlySet<string>>(prefill?.filled ?? NONE);
  const startFor = (): Start => {
    if (!nextOf) {
      const plain = loadDraft();
      if (prefill) {
        // The saved draft may be this very prefill: React can run this twice (a render it
        // throws away, then the real one) and the first run saved it below. That is not
        // another draft to ask about.
        if (plain && JSON.stringify(plain) !== JSON.stringify(parseDraft(JSON.stringify(prefill.draft))))
          return { kind: 'replace', draft: prefill.draft, other: plain };
        saveDraft(prefill.draft);
        return { kind: 'ready', draft: prefill.draft, resumed: false };
      }
      return { kind: 'ready', draft: plain ?? emptyDraft(), resumed: !!plain };
    }
    const own = loadDraft(nextOf);
    if (!nextParent) return own ? { kind: 'ready', draft: own, resumed: true } : { kind: 'waiting' };
    const s = nextStageStart(nextParent, loadDraft(), own);
    if (s.adopt) {
      saveDraft(s.draft, nextOf);
      clearDraft();
    }
    if (s.conflict) return { kind: 'ask', draft: s.draft, other: s.conflict };
    if (!s.resumed) saveDraft(s.draft, nextOf);
    return { kind: 'ready', draft: s.draft, resumed: s.resumed };
  };
  const [start, setStart] = useState<Start>(startFor);
  useEffect(() => {
    if (start.kind === 'waiting' && nextParent) setStart(startFor());
  }, [nextParent, start.kind]);

  const [draft, setDraftState] = useState<Draft>(() => (start.kind === 'waiting' ? emptyDraft() : start.draft));
  useEffect(() => {
    if (start.kind !== 'waiting') setDraftState(start.draft);
  }, [start]);
  const [recordId, setRecordId] = useState<string>();
  // A plant just sealed to be kept on this device only (docs/device-only-records.md): no key date
  // stamp and no lab report step; the backup comes next, before its page, as for a document.
  const [keptHere, setKeptHere] = useState(false);
  const navigate = useNavigate();
  const firstScreen = useRef(true);
  const tr = useT();

  const setDraft = (d: Draft) => {
    setDraftState(d);
    saveDraft(d, nextOf);
  };

  // What is being sealed (animal-draft.ts): the draft's own choice, else the last one made in
  // this browser. A next stage of a plant is a plant; a build that offers nothing but plants
  // (mainnet today, config/network.ts) asks nothing. Otherwise the first screen is the one
  // question, "What do you want to prove?" (StartChoice.tsx), and the form comes after it; a
  // draft already under way goes straight back to its form.
  const offerKinds = (ANIMAL_RECORDS_ENABLED || STRAIN_RECORDS_ENABLED || DOCUMENT_RECORDS_ENABLED) && !nextOf;
  const [picked, setPicked] = useState<boolean>(
    () => !offerKinds || !!handoff || (start.kind === 'ready' && start.resumed && draftHasContent(start.draft)),
  );
  const [lastKind] = useState<LogKind>(loadLogKind);
  const offered = (k: LogKind | undefined): k is LogKind =>
    k === 'plant' || (k === 'animal' && ANIMAL_RECORDS_ENABLED) || (k === 'strain' && STRAIN_RECORDS_ENABLED);
  const wanted = draft.kind ?? lastKind;
  const kind: LogKind = offerKinds && offered(wanted) ? wanted : 'plant';
  const setKind = (k: LogKind) => {
    saveLogKind(k);
    setDraft({
      ...draft,
      kind: k,
      ...(k === 'animal' && !draft.animal ? { animal: emptyAnimalDraft() } : {}),
      ...(k === 'strain' && !draft.strain ? { strain: emptyStrainDraft() } : {}),
    });
  };
  // Filled in by Ask or a link: said under the form's heading, with the filled fields marked.
  const banner =
    handoff && handoff.source !== 'record' && start.kind === 'ready' ? (
      <AskFilledBanner source={handoff.source} />
    ) : undefined;
  // On the form, the way back to the first screen. (A document is sealed on a page of its own,
  // components/document/DocumentNew.tsx: it has files, not parents, photos or a DNA report.)
  const choice =
    offerKinds || banner ? (
      <>
        {banner}
        {offerKinds && (
          <Box data-log-kind={kind}>
            <Button size="small" onClick={() => setPicked(false)} sx={{ px: 0, minHeight: 44 }} data-start-change="">
              ← {tr.t('app.start.change')}
            </Button>
          </Box>
        )}
      </>
    ) : undefined;

  // A new screen starts at the top, focus on its heading. The first one is the page's own
  // (App.tsx does that on arrival).
  useEffect(() => {
    if (firstScreen.current) {
      firstScreen.current = false;
      return;
    }
    return focusScreenHeading();
  }, [screen, picked]);

  // Saved with VeilCore already: the file step is skipped once this record is in the copy too.
  const copyOn = copyCountsHere(useAccountState());
  // Kept on this device only: three steps, the backup the third (the passkey copy never holds it).
  const step = keptHere
    ? tr.t('app.log.stepOf', { n: screen === 'backup' ? 3 : STEP[screen], total: 3 })
    : stepWords(screen, tr, copyOn && screen !== 'backup' ? 3 : 4);
  const { t } = tr;

  // Where the flow ends: a partner's intake waiting (/intake), else the record's page.
  const finish = () =>
    // A partner's intake is waiting (/intake): the breeder decides what goes back.
    recordId && loadIntake()
      ? (allowRecord(recordId), navigate(`/intake/send?record=${encodeURIComponent(recordId)}`))
      : recordId
        ? navigate(`/record/${recordId}`)
        : navigate('/records');
  // After the lab report: the file step, unless the copy now holds this record (never zero ways back).
  const afterReport = async () => {
    if (recordId && copyCountsHere(accountState())) {
      setScreen('saving');
      if (await savedWithVeilCore([recordId])) {
        void finish();
        return;
      }
    }
    setScreen('backup');
  };

  const body = (() => {
    switch (screen) {
      case 'plant':
        if (start.kind === 'waiting') return <OpeningParent nextOf={nextOf ?? ''} />;
        if (start.kind === 'replace')
          return (
            <UnsavedPlantChoice
              step={step}
              other={start.other}
              title={t('app.ask.replace.title')}
              note={t('app.ask.replace.note')}
              keepLabel={t('app.ask.replace.use')}
              continueLabel={t('app.log.continueThat')}
              onKeep={() => {
                saveDraft(start.draft, nextOf);
                setStart({ kind: 'ready', draft: start.draft, resumed: false });
              }}
              onContinue={() => {
                setFilled(NONE);
                setStart({ kind: 'ready', draft: start.other, resumed: true });
              }}
            />
          );
        if (start.kind === 'ask')
          return (
            <UnsavedPlantChoice
              step={step}
              other={start.other}
              onKeep={() => {
                saveDraft(start.draft, nextOf);
                setStart({ kind: 'ready', draft: start.draft, resumed: false });
              }}
              onContinue={() => void navigate('/new')}
            />
          );
        if (!picked)
          return (
            <StartChoice
              animals={ANIMAL_RECORDS_ENABLED}
              strains={STRAIN_RECORDS_ENABLED}
              documents={DOCUMENT_RECORDS_ENABLED}
              onPick={(k) => {
                setKind(k);
                setPicked(true);
              }}
            />
          );
        if (kind === 'strain')
          return (
            <StrainForm
              step={step}
              choice={choice}
              draft={draft.strain ?? emptyStrainDraft()}
              setDraft={(s) => setDraft({ ...draft, kind: 'strain', strain: s })}
              restored={start.resumed && draftHasContent(draft)}
              onStartOver={() => setDraft({ ...emptyDraft(), kind: 'strain', strain: emptyStrainDraft() })}
              parentOptions={strainParentOptionsOf(records)}
              onNext={() => setScreen('review')}
            />
          );
        if (kind === 'animal')
          return (
            <AnimalForm
              step={step}
              choice={choice}
              draft={draft.animal ?? emptyAnimalDraft()}
              setDraft={(a) => setDraft({ ...draft, kind: 'animal', animal: a })}
              restored={start.resumed && draftHasContent(draft)}
              onStartOver={() => setDraft({ ...emptyDraft(), kind: 'animal', animal: emptyAnimalDraft() })}
              sireOptions={animalParentOptionsOf(records, 'sire')}
              damOptions={animalParentOptionsOf(records, 'dam')}
              onNext={() => setScreen('review')}
            />
          );
        return (
          <PlantForm
            step={step}
            choice={choice}
            draft={draft}
            setDraft={setDraft}
            restored={start.resumed && draftHasContent(draft)}
            startOver={nextParent ? () => nextStageDraft(nextParent) : emptyDraft}
            namePlaceholder={nextParent ? nextStageNamePlaceholder(nextParent, tr) : undefined}
            parentOptions={parentOptionsOf(records)}
            onNext={() => setScreen(originApplies(draft) ? 'origin' : 'review')}
          />
        );
      case 'origin':
        return (
          <OriginStep
            step={step}
            source={originSourceOf(draft)}
            fromParent={draft.originFromParent}
            origin={draft.origin ?? emptyOrigin()}
            setOrigin={(o) => setDraft({ ...draft, origin: o })}
            onBack={() => setScreen('plant')}
            onNext={() => setScreen('review')}
          />
        );
      case 'review':
        return (
          <Review
            step={step}
            draft={{ ...draft, kind }}
            onChange={() => setScreen('plant')}
            onChangeOrigin={() => setScreen('origin')}
            onSealed={(id) => {
              clearDraft(nextOf);
              setRecordId(id);
              if (isKeptOnDeviceOnly(getRecord(id))) {
                setKeptHere(true);
                setScreen('backup');
              } else setScreen('stamp');
            }}
          />
        );
      case 'stamp':
        return recordId ? <Stamp step={step} recordId={recordId} onNext={() => setScreen('report')} /> : null;
      case 'report':
        // No Back here: behind this screen is the date stamp, which has already happened
        // (or been put off). Skip is the way on.
        return recordId ? (
          <Suspense fallback={null}>
            <Step2PairDna
              recordId={recordId}
              headingComponent="h1"
              stepLabel={step}
              onDone={() => void afterReport()}
              onSkip={() => void afterReport()}
              doneLabel={copyOn ? tr.t('app.log.finish') : tr.t('app.log.nextSaveBackup')}
              intro={
                <Alert severity="info" variant="outlined">
                  {rich(forKind(tr, kind).t('app.log.reportIntro'), { b: (c) => <b>{c}</b> })}
                </Alert>
              }
            />
          </Suspense>
        ) : null;
      case 'saving':
        return <SavingWithVeilCore step={step} />;
      case 'backup':
        if (keptHere)
          return (
            <Box data-device-only-backup-step="">
              <Alert severity="warning" variant="outlined" sx={{ mb: 2 }}>
                {tr.t('app.doc.local.backupNow')}
              </Alert>
              <BackupStep
                title={tr.t('app.backup.title')}
                stepLabel={step}
                finishLabel={tr.t('app.doc.local.toRecord')}
                // The account copy never holds a record kept on this device only: the file is the way back.
                onDone={() => void navigate(recordId ? `/record/${recordId}` : '/records')}
              />
            </Box>
          );
        return (
          <BackupStep
            title={tr.t('app.backup.title')}
            stepLabel={step}
            finishLabel={tr.t('app.log.finish')}
            wayBackFor={recordId ? [recordId] : undefined}
            onDone={() => void finish()}
          />
        );
    }
  })();

  return (
    <Box>
      <AppHeader />
      <FlowFrame section="log" step={step}>
        <IntakeBanner />
        <AskFillContext.Provider value={screen === 'plant' ? filled : NONE}>{body}</AskFillContext.Provider>
      </FlowFrame>
    </Box>
  );
};

// ---------------------------------------------------------------------------------------

/** A next stage's parent not in this browser yet (a reload, before the records arrive). */
const OpeningParent: React.FC<{ nextOf: string }> = ({ nextOf }) => {
  const { t } = useT();
  return (
    <Stack spacing={2}>
      <ScreenHeading>{t('app.log.nextStageTitle')}</ScreenHeading>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }} role="status">
        <CircularProgress size={18} />
        <Typography variant="body1" sx={{ overflowWrap: 'anywhere' }}>
          {t('app.log.opening', { id: nextOf })}
        </Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary">
        {rich(t('app.log.notInBrowser'), {
          link: (c) => (
            <Link component={RouterLink} to="/new">
              {c}
            </Link>
          ),
        })}
      </Typography>
    </Stack>
  );
};

/** A different plant is half-logged: keep it, and ask before starting the next stage. */
const UnsavedPlantChoice: React.FC<{
  step: string;
  other: Draft;
  onKeep: () => void;
  onContinue: () => void;
  /** For a handed-over draft (Ask, a link): its own words; otherwise the next stage's. */
  title?: string;
  note?: string;
  keepLabel?: string;
  continueLabel?: string;
}> = ({ step, other, onKeep, onContinue, title, note, keepLabel, continueLabel }) => {
  const tr = useT();
  const { t } = tr;
  return (
    <Stack spacing={2} data-unsaved-plant="">
      <ScreenHeading step={step}>{title ?? t('app.log.nextStageTitle')}</ScreenHeading>
      <Typography variant="body1" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
        {unsavedPlantLine(other, tr)}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {note ?? t('app.log.keptEitherWay')}
      </Typography>
      <Button variant="contained" size="large" fullWidth onClick={onKeep} sx={{ py: 1.4 }}>
        {keepLabel ?? t('app.log.keepAndStart')}
      </Button>
      <Button variant="outlined" size="large" fullWidth onClick={onContinue} sx={{ py: 1.4 }}>
        {continueLabel ?? t('app.log.continueThat')}
      </Button>
    </Stack>
  );
};

/** What was typed for the other kinds of record: kept when the plant's own form starts over. */
const otherKindsOf = (d: Draft): Partial<Draft> => ({
  ...(d.animal ? { animal: d.animal } : {}),
  ...(d.strain ? { strain: d.strain } : {}),
});

const PlantForm: React.FC<{
  step: string;
  /** "A plant" / "An animal", when this build offers both. */
  choice?: React.ReactNode;
  draft: Draft;
  setDraft: (d: Draft) => void;
  restored: boolean;
  /** What "Start over" goes back to: an empty plant, or a fresh next stage of the same parent. */
  startOver: () => Draft;
  /** A suggested name for a next stage, shown only as a placeholder. */
  namePlaceholder?: string;
  /** Plants this one can name as a parent: never a record that dates a lab report. */
  parentOptions: ParentRef[];
  onNext: () => void;
}> = ({ step, choice, draft, setDraft, restored, startOver, namePlaceholder, parentOptions, onNext }) => {
  const tr = useT();
  const { t, tp } = tr;
  const mark = useAskMark();
  // How full the record would be (CONTRACT.md #21): said only near the limit.
  const share = draftSizeShare({ ...sealInputOf(draft) });
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft({ ...draft, [k]: v });
  const hasMore = Boolean(
    draft.parents.length ||
    draft.taxon ||
    draft.breedingMethod ||
    draft.refId ||
    draft.registration ||
    draft.notes ||
    draft.photos.length,
  );
  const [more, setMore] = useState(hasMore);
  const [reading, setReading] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const ready = plantReady(draft) && !reading;
  // Who it is from (veilcore/origin-notes.ts): only the holder's own breeding needs a breeder.
  const source = originSourceOf(draft);
  const ownBreeding = source === 'bred';
  const sourceId = useId();
  const setSource = (v: OriginSource) =>
    setDraft({
      ...draft,
      source: v,
      // A landrace is said once: "How it was made" follows, when it says nothing yet.
      ...(v === 'landrace' && !draft.breedingMethod ? { breedingMethod: LANDRACE_METHOD } : {}),
      ...(v !== 'landrace' && draft.breedingMethod === LANDRACE_METHOD ? { breedingMethod: '' } : {}),
      // The date is the holder's own note, optional, and never filled in for them (full review,
      // 22 Nov: "stated today" on a years-old cultivar misleads an examiner). A draft from before
      // that carries today for a family heirloom or seed received: cleared, as before.
      ...(v !== 'bred' && draft.dateCreated === today() ? { dateCreated: '' } : {}),
    });
  const moreId = useId();
  const hintId = useId();
  // A next stage (components/stage): the plant it follows, linked as its parent.
  const stageOf = draft.stageOf;
  const stageParent = stageOf ? draft.parents.find((p) => p.recordId === stageOf)?.name : undefined;

  // Photos are fingerprinted as they are added: only the fingerprints are ever sealed, and
  // a fingerprint can be kept with the draft where a photo can't.
  const addPhotos = async (files: File[]) => {
    if (!files.length) return;
    setReading(true);
    try {
      const added = await Promise.all(
        files.map(async (f) => ({ name: f.name, fingerprint: await fingerprintFile(f) })),
      );
      set('photos', [...draft.photos, ...added]);
    } finally {
      setReading(false);
    }
  };

  return (
    <Stack spacing={2.5}>
      <Box>
        <ScreenHeading step={step}>{stageOf ? t('app.log.nextStageTitle') : t('app.log.title')}</ScreenHeading>
        <Typography variant="body1" color="text.secondary">
          {t('app.log.fillIn')}
        </Typography>
      </Box>
      {choice}
      {stageOf && (
        <Alert severity="info" variant="outlined" data-seal-each-stage="">
          <b>{t('app.log.sealEachStage')}</b>
          {stageParent ? t('app.log.parentLinked', { name: stageParent }) : ''}
        </Alert>
      )}
      {restored && (
        <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="body2" color="text.secondary">
            {t('app.log.keptLastTime')}
          </Typography>
          <Button
            variant="text"
            size="small"
            onClick={() => {
              setDraft({ ...startOver(), ...otherKindsOf(draft) });
              // The button goes away with the kept draft: focus the screen's heading (round 6).
              focusScreenHeading();
            }}
            sx={{ minHeight: 44 }}
          >
            {t('app.log.startOver')}
          </Button>
        </Stack>
      )}
      <TextField
        {...mark('strainName')}
        label={t('app.log.nameLabel')}
        required
        placeholder={namePlaceholder ?? t('app.log.namePlaceholder')}
        helperText={t('app.log.nameHelp')}
        value={draft.strainName}
        onChange={(e) => set('strainName', e.target.value)}
        fullWidth
      />
      {!stageOf && (
        <FormControl data-origin-source={source}>
          {/* Ink, focused or not: the theme's focus colour is too light for a label on cream. */}
          <FormLabel id={sourceId} sx={{ color: 'text.primary', '&.Mui-focused': { color: 'text.primary' } }}>
            {t('app.origin.source.label')}
          </FormLabel>
          <RadioGroup
            aria-labelledby={sourceId}
            value={source}
            onChange={(e) => setSource(e.target.value as OriginSource)}
          >
            {ORIGIN_SOURCES.map((v) => (
              <FormControlLabel
                key={v}
                value={v}
                control={<Radio />}
                label={t(`app.origin.source.${v}`)}
                sx={{ minHeight: 44, alignItems: 'center' }}
              />
            ))}
          </RadioGroup>
        </FormControl>
      )}
      {/* No placeholder: a suggested "your name" nudges someone logging a community's landrace
          to name themselves as its breeder (ethics panel, 7 Nov 2026). */}
      <TextField
        label={ownBreeding ? t('app.log.bredBy') : t('app.origin.breederIfKnown')}
        required={ownBreeding}
        helperText={ownBreeding ? undefined : t('app.origin.breederHelp')}
        value={draft.bredBy}
        onChange={(e) => set('bredBy', e.target.value)}
        fullWidth
        slotProps={{ htmlInput: { 'data-bred-by': ownBreeding ? 'required' : 'optional' } }}
      />
      <TextField
        label={ownBreeding ? t('app.log.whenMade') : t('app.origin.dateNote')}
        type="date"
        value={draft.dateCreated}
        onChange={(e) => set('dateCreated', e.target.value)}
        helperText={t('app.log.whenMadeHelp')}
        slotProps={{ inputLabel: { shrink: true } }}
        fullWidth
      />
      {stageOf && (
        <>
          <TextField
            label={t('app.log.stagePrompt')}
            value={draft.stage ?? ''}
            onChange={(e) => set('stage', e.target.value)}
            helperText={t('app.log.stageHelp')}
            fullWidth
          />
          <TextField
            label={t('app.log.selectedPrompt')}
            value={draft.selectedFor ?? ''}
            onChange={(e) => set('selectedFor', e.target.value)}
            helperText={t('app.log.selectedHelp')}
            multiline
            minRows={2}
            fullWidth
          />
        </>
      )}

      <Box>
        <Button
          variant="text"
          onClick={() => setMore(!more)}
          aria-expanded={more}
          aria-controls={moreId}
          sx={{ px: 0, minHeight: 44 }}
        >
          {more ? t('app.log.fewer') : t('app.log.more')}
        </Button>
        <Collapse in={more} id={moreId}>
          <Stack spacing={2.5} sx={{ pt: 1.5 }}>
            <Autocomplete<ParentRef, true, false, true>
              multiple
              freeSolo
              options={parentOptions}
              getOptionLabel={(o) => (typeof o === 'string' ? o : o.name)}
              value={draft.parents}
              onChange={(_, val) =>
                setDraft(
                  withParents(
                    draft,
                    val.map((v) => (typeof v === 'string' ? { name: v } : v)),
                  ),
                )
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  {...mark('parents')}
                  label={t('app.log.parents')}
                  helperText={t('app.log.parentsHelp')}
                />
              )}
            />
            <TextField
              label={t('app.log.species')}
              placeholder={t('app.log.speciesPlaceholder')}
              value={draft.taxon}
              onChange={(e) => set('taxon', e.target.value)}
              fullWidth
            />
            {/* Argentine law, under "More" beside the box that triggers it (review of #316), in Spanish
                or on a device set to Argentina's time zone (veilcore/argentina-cannabis.ts). */}
            {showsArgentinaCannabisCaution(draft.taxon, tr.lang) && <ArgentinaCannabisCaution />}
            <TextField
              select
              label={t('app.log.howMade')}
              value={draft.breedingMethod}
              onChange={(e) => set('breedingMethod', e.target.value)}
              helperText={stageOf && !draft.breedingMethod ? t('app.log.howMadeStageHelp') : undefined}
              fullWidth
            >
              <MenuItem value="">{t('app.log.notSaying')}</MenuItem>
              {BREEDING_METHODS.map(([m, key]) => (
                <MenuItem key={m} value={m}>
                  {t(key)}
                </MenuItem>
              ))}
            </TextField>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Button
                variant="outlined"
                onClick={() => photoRef.current?.click()}
                disabled={reading}
                startIcon={reading ? <CircularProgress size={16} color="inherit" /> : undefined}
              >
                {reading ? t('app.log.readingPhotos') : t('app.log.addPhotos')}
              </Button>
              {draft.photos.length > 0 && <Chip label={tp('app.log.photos', draft.photos.length)} variant="outlined" />}
              <input
                ref={photoRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = '';
                  void addPhotos(files);
                }}
              />
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {t('app.log.photosStay')}
            </Typography>
            <TextField
              label={t('app.log.refId')}
              value={draft.refId}
              onChange={(e) => set('refId', e.target.value)}
              fullWidth
            />
            <Box>
              <TextField
                label={t(draft.registrationPending ? 'app.log.registrationPendingLabel' : 'app.log.registration')}
                value={draft.registration ?? ''}
                onChange={(e) => set('registration', e.target.value.slice(0, ORIGIN_MAX))}
                helperText={
                  !draft.registrationPending && looksPending(draft.registration)
                    ? t('app.log.registrationLooksPending')
                    : !draft.registrationPending &&
                        (draft.registration ?? '').trim() !== '' &&
                        !grantedNumber(draft.registration)
                      ? t('app.log.registrationNotNumber')
                      : t(draft.registrationPending ? 'app.log.registrationPendingHelp' : 'app.log.registrationHelp')
                }
                slotProps={{
                  htmlInput: draft.registrationPending
                    ? { 'data-registration-pending': '' }
                    : { 'data-registration': '' },
                }}
                fullWidth
              />
              <FormControlLabel
                sx={{ mt: 0.5, minHeight: 44 }}
                control={
                  <Checkbox
                    checked={!!draft.registrationPending}
                    onChange={(e) => set('registrationPending', e.target.checked)}
                    slotProps={{
                      input: { 'data-registration-pending-tick': '' } as React.InputHTMLAttributes<HTMLInputElement>,
                    }}
                  />
                }
                label={t('app.log.registrationPendingTick')}
              />
            </Box>
            <TextField
              label={t('app.log.notes')}
              value={draft.notes}
              onChange={(e) => set('notes', e.target.value)}
              multiline
              minRows={2}
              fullWidth
              helperText={sizeWords(share, tr)}
              error={share > 1}
            />
            {/* Keep it on this device only (docs/device-only-records.md, plants): last, under "More". */}
            <DeviceOnlyPlantChoice draft={draft} setDraft={setDraft} />
          </Stack>
        </Collapse>
      </Box>

      {/* Not disabled: a disabled button can't be reached by Tab, so a keyboard or screen
          reader user would never hear why. It says it's unavailable and points at the hint. */}
      <Button
        variant="contained"
        size="large"
        fullWidth
        {...softDisabled(!ready, hintId)}
        onClick={() => ready && onNext()}
        sx={{ py: 1.6 }}
      >
        {t('app.log.nextCheck')}
      </Button>
      {!ready && (
        <Typography id={hintId} variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
          {reading
            ? t('app.log.readingYourPhotos')
            : ownBreeding
              ? t('app.origin.needNameAndBreeder')
              : t('app.origin.needName')}
        </Typography>
      )}
    </Stack>
  );
};

// ---------------------------------------------------------------------------------------

const Line: React.FC<{ k: string; v: string; empty?: boolean; onChange?: () => void; action?: string }> = ({
  k,
  v,
  empty,
  onChange,
  action,
}) => (
  <Stack
    direction="row"
    spacing={2}
    sx={{ alignItems: 'center', py: 1.2, borderBottom: '1px solid', borderColor: 'divider' }}
  >
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary">
        {k}
      </Typography>
      <Typography
        variant="body1"
        sx={{ fontWeight: 700, color: empty ? 'text.secondary' : undefined, wordBreak: 'break-word' }}
      >
        {v}
      </Typography>
    </Box>
    {onChange && action && (
      <Button variant="text" onClick={onChange}>
        {action}
      </Button>
    )}
  </Stack>
);

const Review: React.FC<{
  step: string;
  draft: Draft;
  onChange: () => void;
  onChangeOrigin: () => void;
  onSealed: (id: string) => void;
}> = ({ step, draft, onChange, onChangeOrigin, onSealed }) => {
  const [busy, setBusy] = useState(false);
  // "What can't change, and where it's stored": folded until asked for (fresh-eyes review, 12 Nov).
  const [showSealed, setShowSealed] = useState(false);
  const [error, setError] = useState<string>();
  const animal = draft.kind === 'animal' && draft.animal ? draft.animal : undefined;
  const strain = draft.kind === 'strain' && draft.strain ? draft.strain : undefined;
  const tr = forKind(useT(), animal ? 'animal' : strain ? 'strain' : 'plant');
  const { t, tp } = tr;
  // A plant kept on this device only: sealing sends its dating row and nothing typed, and doesn't
  // date-stamp its key (docs/device-only-records.md). Said above the button instead of the receipt.
  const keptHere = !animal && !strain && plantKeptHere(draft);
  const stampsKey = REAL_CHAIN && !keptHere;

  const seal = async () => {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    let id: string | undefined;
    let created = false;
    try {
      // One sealing for every new record (seal-record.ts): the record names its key and the
      // fingerprint covers that, and the nonce is stored so anyone can recompute it.
      const sealed = animal
        ? await sealAnimalRecord(animalSealInputOf(animal))
        : strain
          ? await sealStrainRecord(strainSealInputOf(strain))
          : await sealRecord(sealInputOf(draft));
      id = sealed.id;
      // Too large to save (CONTRACT.md #21): said here, with everything typed still in the form.
      if (tooLargeToSave(sealed)) {
        forgetUnusedKeys(id);
        setError(t('app.sealed.tooLarge'));
        setBusy(false);
        return;
      }
      // Kept on this device only (a plant: DeviceOnlyPlantChoice.tsx): made with the mark, once.
      const record = createRecord(keptHere ? { ...sealed, deviceOnly: true } : sealed);
      created = true;
      onSealed(record.id);
    } catch (e) {
      // Forget the keys only if no record was made with them; once it exists, its key is the
      // only way to prove holding it.
      if (id && !created) forgetUnusedKeys(id);
      setError(errorWords(e, tr));
      setBusy(false);
    }
  };

  const extras = [
    draft.stage?.trim() ? t('app.log.x.stage', { v: draft.stage.trim() }) : '',
    draft.selectedFor?.trim() ? t('app.log.x.selectedFor', { v: draft.selectedFor.trim() }) : '',
    draft.parents.length ? t('app.log.x.parents', { v: draft.parents.map((p) => p.name).join(' × ') }) : '',
    draft.taxon ? t('app.log.x.species', { v: draft.taxon }) : '',
    draft.breedingMethod ? t('app.log.x.madeBy', { v: breedingMethodWords(draft.breedingMethod, tr) }) : '',
    draft.photos.length ? tp('app.log.photos', draft.photos.length) : '',
    draft.refId ? t('app.log.x.ref', { v: draft.refId }) : '',
    ...(() => {
      // Shown as every reader will show it (origin-notes.ts registrationState): a number only in the
      // strict granted shape, pending as pending, anything else as the holder's own words.
      const r = registrationState(sealedRegistration(draft.registration?.trim(), draft.registrationPending));
      return [
        r.kind === 'registered' ? t('app.log.x.registration', { v: r.number }) : '',
        r.kind === 'pending' ? t('app.log.x.registrationPending', { v: r.file }) : '',
        r.kind === 'stated' ? t('app.log.x.registrationStated', { v: r.text }) : '',
      ];
    })(),
    draft.notes ? t('app.log.x.notes') : '',
  ].filter(Boolean);
  const change = t('app.common.change');

  return (
    <Stack spacing={2.5}>
      <Box>
        <ScreenHeading step={step}>{t('app.log.reviewTitle')}</ScreenHeading>
        <Typography variant="body1" color="text.secondary">
          {t('app.log.fixNow')}
        </Typography>
      </Box>
      {animal ? (
        <AnimalReviewLines draft={animal} onChange={onChange} />
      ) : strain ? (
        <StrainReviewLines draft={strain} onChange={onChange} />
      ) : (
        <Box>
          {/* One "Change" for the four lines, which all went back to the same form (Argentina audit,
              17 Dec 2026: it makes room for the consent line under the seal button within the budget). */}
          <Box data-plant-lines="">
            <Line k={t('app.log.k.plant')} v={draft.strainName} />
            <Line
              k={originSourceOf(draft) === 'bred' ? t('app.log.bredBy') : t('app.origin.breederIfKnown')}
              v={draft.bredBy.trim() || t('app.origin.notStated')}
              empty={!draft.bredBy.trim()}
            />
            <Line
              k={originSourceOf(draft) === 'bred' ? t('app.log.k.made') : t('app.origin.dateNote')}
              v={draft.dateCreated || t('app.origin.notStated')}
              empty={!draft.dateCreated}
            />
            <Line
              k={t('app.log.k.more')}
              v={extras.length ? extras.join(' · ') : t('app.log.noneAdded')}
              empty={!extras.length}
            />
            <Button variant="text" onClick={onChange} sx={{ mt: 0.5, px: 0, minHeight: 44 }} data-change-plant="">
              {change}
            </Button>
          </Box>
          {originApplies(draft) && <OriginReviewLine origin={draft.origin} onChange={onChangeOrigin} />}
        </Box>
      )}
      {/* Argentine law before sealing a cannabis plant: the same caution as beside the species box. */}
      {!animal && !strain && showsArgentinaCannabisCaution(draft.taxon, tr.lang) && <ArgentinaCannabisCaution />}
      {!animal && !strain && (
        <PersonalDataWarning
          texts={[draft.strainName, draft.bredBy, draft.refId, draft.registration, draft.notes, draft.selectedFor]}
        />
      )}
      {/* Easy-mode review, 19 Nov: a first-time user met eight bullets of protocol here before the
          button. Now two plain sentences (above and here), and one "What gets published?" link that
          opens what used to be shown: the lock warning, where the details are stored, and the
          receipt of what the seal's key date stamp puts on Midnight, unchanged. They stay in the
          page, folded, just before the button; the button names the lead sentence and the receipt's. */}
      <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
        <LockIcon fontSize="small" sx={{ mt: '2px', color: 'text.secondary' }} aria-hidden="true" />
        <Typography variant="body2" data-seal-plain="">
          <span id="seal-plain">{t('app.log.sealPlain')}</span>{' '}
          <Link
            component="button"
            type="button"
            onClick={() => setShowSealed(!showSealed)}
            aria-expanded={showSealed}
            aria-controls="seal-details"
            // Tall enough to tap (24 px, WCAG 2.5.8; site audit, 14 Dec 2026).
            sx={{ fontWeight: 700, verticalAlign: 'baseline', fontSize: 'inherit', display: 'inline-block', py: '2px' }}
            data-what-published=""
          >
            {t('app.log.sealDetails')}
          </Link>
        </Typography>
      </Stack>
      <Collapse in={showSealed} id="seal-details" data-seal-details="">
        <Stack spacing={1.5} sx={{ pt: 1 }}>
          <Alert icon={<LockIcon />} severity="info" variant="outlined">
            {rich(t('app.log.sealedWarn'), { b: (c) => <b>{c}</b> })}
          </Alert>
          <Typography variant="body2" color="text.secondary">
            {t('app.log.savedOn', { server: t('app.copy.ourServer'), datedOn: t('app.copy.datedOn') })}
          </Typography>
          {/* What the seal's key date stamp puts on Midnight. Round 5: one button, one name; dating
              the key is part of sealing, said here as the receipt's lead. */}
          {stampsKey && (
            <DisclosureReceipt circuits={['anchor']} dense lead={t('app.log.sealStampsKey')} leadId="seal-stamps-key" />
          )}
        </Stack>
      </Collapse>
      {keptHere && (
        <Alert severity="info" variant="outlined" data-device-only-review="">
          <span id="seal-device-only">{t('app.dplant.review')}</span>
        </Alert>
      )}
      {error && (
        <Alert severity="error" variant="outlined">
          {error}
        </Alert>
      )}
      {/* Round 6: not `disabled` while sealing, which dropped focus to the page: it says it is
          busy (aria-disabled) and keeps focus until the next screen's heading takes it. */}
      <Button
        variant="contained"
        size="large"
        fullWidth
        {...(busy ? { 'aria-disabled': true as const, className: 'Mui-disabled' } : {})}
        onClick={() => void seal()}
        startIcon={busy ? <CircularProgress size={18} color="inherit" /> : undefined}
        sx={{ py: 1.6 }}
        {...(stampsKey ? { 'data-stamps-key': '' } : {})}
        aria-describedby={
          (stampsKey ? 'seal-plain seal-stamps-key' : keptHere ? 'seal-plain seal-device-only' : 'seal-plain') +
          ' seal-consent'
        }
      >
        {busy ? t('app.log.sealing') : t('app.log.seal')}
      </Button>
      <SealConsent />
      <span role="status" style={visuallyHidden}>
        {busy ? t('app.log.sealingPlant') : ''}
      </span>
    </Stack>
  );
};

// ---------------------------------------------------------------------------------------

const Stamp: React.FC<{ step: string; recordId: string; onNext: () => void }> = ({ step, recordId, onNext }) => {
  const keys = useRecordKeys()[recordId];
  const anchored = keys?.anchor;
  const started = useRef(false);
  const notReady = REAL_CHAIN ? chainNotReady() : undefined;
  const keeps = storageKeeps();
  const [backupFirstDone, setBackupFirstDone] = useState(false);
  const tr = useRecordT(getRecord(recordId));
  const { t } = tr;
  const datedOn = t('app.copy.datedOn');
  // The stamp, tried again by itself when it doesn't go through (veilcore/chain/key-stamp.ts).
  const stamp = useKeyStamp(recordId, { auto: true });
  // How often a batch is dated, when the fee service says (dating-words.ts).
  const cadence = useAnchorCadence();
  // Round 6: when the date stamp lands, this screen is redrawn as "Sealed" and the heading
  // that had focus is gone: give focus to the new one.
  const wasAnchored = useRef(!!anchored);
  useEffect(() => {
    if (!anchored || wasAnchored.current) return;
    wasAnchored.current = true;
    return focusScreenHeading();
  }, [anchored]);

  // Start on arrival: the seal button already said sealing date stamps the key.
  // A browser that won't keep the keys gets the backup first instead.
  const canStart = REAL_CHAIN && !notReady && !stamp.paused && (keeps || backupFirstDone);
  useEffect(() => {
    if (!canStart || anchored || started.current) return;
    started.current = true;
    void stamp.run();
  }, [canStart]);

  // Dating paused (DATING_PAUSED), or VeilCore's services say dating on Midnight is paused:
  // sealed and saved here; the stamp waits, and the notice says nothing is lost.
  if (!REAL_CHAIN || notReady || stamp.paused) {
    return (
      <Stack spacing={2.5}>
        <DoneTitle step={step} title={t('app.log.sealed')} />
        {/* The record's words only on the fee service's own word (it dates the record); paused
            by the relay alone, only sending from this page waits, and the notice says just that. */}
        <DatingPausedNotice on={stamp.paused} kind="record" fee={stamp.feePaused} />
        <Typography variant="body1" color="text.secondary">
          {t('app.log.publicStampLater', { datedOn })}
        </Typography>
        <Button variant="contained" size="large" fullWidth onClick={onNext} sx={{ py: 1.6 }}>
          {t('app.common.next')}
        </Button>
      </Stack>
    );
  }

  if (!keeps && !backupFirstDone && !anchored) {
    return (
      <Stack spacing={2.5}>
        <Alert severity="warning" variant="outlined">
          {t('app.log.privateWindow')}
        </Alert>
        <BackupStep
          title={t('app.log.backupFirstTitle')}
          stepLabel={step}
          finishLabel={t('app.log.nowStamp')}
          onDone={() => {
            setBackupFirstDone(true);
            focusScreenHeading();
          }}
        />
      </Stack>
    );
  }

  if (anchored) {
    return (
      <Stack spacing={2.5}>
        <DoneTitle step={step} title={t('app.log.sealed')} />
        {/* Round 5: the record's date is the main one. What the stamp dates is the plant's
            key (anchor), not its details: a key can be named by a record sealed later. The
            sealed record names this key, so it can't be swapped (docs/identity-in-record.md).
            Dating first (CONTRACT.md #38): the record's proof code is already on its way into
            the next batch, backup or not. */}
        <Box>
          <RecordDateNow recordId={recordId} cadence={cadence} tr={tr} strong />
          <Typography variant="body2" color="text.secondary">
            {t('app.log.publicDateLater', { datedOn })}
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary" data-key-stamped="">
          {t(anchored.anchoredAt ? 'app.log.keyStampedAt' : 'app.log.keyStamped', {
            when: anchored.anchoredAt ? localStamp(anchored.anchoredAt, tr.locale) : '',
            bound: getRecord(recordId)?.keyBinding ? t('app.log.keyBound') : '',
          })}
        </Typography>
        <Button variant="contained" size="large" fullWidth onClick={onNext} sx={{ py: 1.6 }}>
          {t('app.common.next')}
        </Button>
      </Stack>
    );
  }

  const failed = !stamp.busy && !stamp.offline && stamp.error ? stamp.error : undefined;
  const problem = failed ? stampProblem(failed, tr) : undefined;
  const stopped = stamp.entry?.stopped;
  return (
    <Stack spacing={2.5}>
      <Box>
        {/* Just "Sealed.": the good news on its own (site audit, 14 Dec 2026). The key's date stamp
            is said in plain words under it, never as "optional" in the heading. What it is: the
            record's key, written on Midnight, so its holder can later answer "Prove it" and license
            the record (docs/identity-in-record.md). The record's own date never waits for it. */}
        <ScreenHeading step={step}>{t('app.log.sealedTitle')}</ScreenHeading>
        <Typography variant="body1" color="text.secondary">
          {t('app.log.onlyFingerprint')}
        </Typography>
      </Box>
      {/* The record's own date doesn't wait for this (dating first, CONTRACT.md #38). */}
      <RecordDateNow recordId={recordId} cadence={cadence} tr={tr} />
      {/* No signal: the stamp waits politely and starts by itself (docs/offline.md). */}
      {stamp.offline && !stamp.busy && (
        <Alert severity="info" variant="outlined" data-stamp-waits="">
          {t('app.offline.stampWaits')}
        </Alert>
      )}
      {stamp.busy && <LinearProgress aria-label={t('app.log.stampingAria')} sx={{ height: 10, borderRadius: 5 }} />}
      <Typography variant="body1" role="status" sx={{ minHeight: stamp.busy ? '1.5em' : 0 }}>
        {progressWords(stamp.progress, tr) ?? ''}
      </Typography>
      {problem && failed ? (
        <>
          {/* The raw error stays on the element for test scripts and support, not on screen. */}
          {/* Calm: the record's own date doesn't need the key date stamp, and nothing is lost (full
              review, 22 Nov: a red box right after sealing). The box no longer says "it keeps trying by
              itself" (review of #388): it said so after the stamp stopped ("cannot", or may have
              gone out) and after the tries ran out. The countdown under the box says it, and only
              while a next try is really scheduled. The reason is under "Details". A stamp that may
              have gone out keeps its own words. */}
          <Alert severity="info" variant="outlined" data-error={failed}>
            {/* Stopped because this site can't make it (review of #388): said so, with the stamp's
                own words on what will help ("Get it back from your backup file…"), never "not yet". */}
            {stopped === 'cannot'
              ? t('app.log.stampCannot', { reason: errorWords(failed, tr) })
              : problem.retry && stopped !== 'sent'
                ? t('app.log.stampNotYet')
                : problem.text}
            {/* This page's contract or proving files don't match Midnight's: a reload brings the
                newest release, and if that doesn't help, the details below are for us. */}
            {/* Said in words only: nothing would restart a stopped stamp after a plain reload
                (review of #390). The button below lifts the stop, then loads the record's page. */}
            {stopped === 'cannot' && reloadMayFix(failed) && (
              <Box component="span" data-stamp-reload="">
                {/* Japanese runs sentences on with no space between them. */}
                {tr.lang === 'ja' ? '' : ' '}
                {t('app.log.stampReload')}
              </Box>
            )}
            {stopped === 'cannot' && reloadMayFix(failed) && (
              <Box sx={{ mt: 1 }}>
                <Button
                  variant="outlined"
                  color="inherit"
                  onClick={() => reloadToRetryStamp(recordId)}
                  sx={{ minHeight: 44 }}
                  data-stamp-reload-button=""
                >
                  {t('app.log.stampReloadButton')}
                </Button>
              </Box>
            )}
            {/* What went wrong, in the error's own first sentence (long hex taken out), so
                it can be reported. Folded away: the sentence above is the answer. Not when the
                box already says the reason itself (a stamp that stopped): that was the same
                sentence twice. "Copy details for support" below still carries it. */}
            {problem.detail && stopped !== 'cannot' && (
              <Box component="details" sx={{ mt: 1 }} data-stamp-detail="">
                <Box component="summary" sx={{ cursor: 'pointer', minHeight: 32 }}>
                  {t('app.chain.details')}
                </Box>
                <Typography variant="body2" sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>
                  {problem.detail}
                </Typography>
              </Box>
            )}
            <SupportDetails step="key date stamp" error={failed} />
          </Alert>
          {/* Tried again by itself, a few times, sooner then later; never one that may have
              gone out (stampProblem's retry is false then) or one this site can't make. */}
          {problem.retry && !stopped && stamp.nextInSeconds !== undefined && (
            <Typography variant="body2" color="text.secondary" role="status" data-stamp-retry-in="">
              {t('app.log.retryingIn', {
                when: waitWords(stamp.nextInSeconds, tr),
                n: String(Math.min(stamp.entry?.tries ?? 1, 99) + 1),
              })}
            </Typography>
          )}
          {problem.retry && !stopped && stamp.entry?.nextAt === undefined && (
            <Typography variant="body2" color="text.secondary">
              {t('app.log.retriesUsed')}
            </Typography>
          )}
          {/* Never a dead end: the network or the fee service can be down for a while. It keeps
              trying while VeilCore is open, Home lists it, and the backup still gets saved. Going
              on is the filled button (22 Nov); trying now is there beside it. */}
          <Button variant="contained" size="large" fullWidth onClick={onNext} sx={{ py: 1.6 }} data-stamp-go-on="">
            {t('app.log.stampLater')}
          </Button>
          {/* No "Try again now" once it stopped: trying again can't help (it may have gone out, or this
              site can't make it); the box says what will. */}
          {problem.retry && !stopped && (
            <Button variant="outlined" fullWidth onClick={() => void stamp.tryNow()} sx={{ minHeight: 48 }}>
              {t('app.log.tryNow')}
            </Button>
          )}
          {/* Not under the countdown, which already says it tries again by itself (22 Nov). */}
          {problem.retry && !stopped && stamp.nextInSeconds === undefined && stamp.entry?.nextAt !== undefined && (
            <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
              {t('app.log.keepsTrying')}
            </Typography>
          )}
        </>
      ) : stamp.offline ? null : (
        // Optional, and nobody is held here for it (full review, 22 Nov): the stamp keeps trying by
        // itself while VeilCore is open, and Home lists it until it goes through.
        <>
          <Typography variant="body2" color="text.secondary">
            {t('app.log.keepOpen')}
          </Typography>
          <Button variant="text" color="inherit" onClick={onNext} sx={{ minHeight: 48 }} data-stamp-go-on="">
            {t('app.log.stampLater')}
          </Button>
        </>
      )}
      {keysFor(recordId) === undefined && !stamp.offline && <CircularProgress />}
    </Stack>
  );
};

/** "about 25 s" / "about 4 min", for the countdown to the next automatic try. */
const waitWords = (seconds: number, tr: Translator): string =>
  seconds < 90
    ? tr.t('app.log.inSeconds', { n: String(seconds) })
    : tr.tp('app.chain.inAboutMinutes', Math.round(seconds / 60));

/**
 * Where the record's own date stands, just after sealing (docs/offline.md). Its proof code not
 * yet with VeilCore (no signal): sealed when, by this device's clock, and dated when it's sent;
 * never a date before then. Sent: its own timestamp once a timestamp authority has answered
 * (veilcore/instant-stamp.ts), with the Midnight date following in the next batch; until then
 * "in the next batch".
 */
const RecordDateNow: React.FC<{ recordId: string; cadence: number | undefined; tr: Translator; strong?: boolean }> = ({
  recordId,
  cadence,
  tr,
  strong,
}) => {
  useRecords();
  const { online } = useOfflineState();
  const r = getRecord(recordId);
  const sent = proofCodeSent(recordId) || !waitsToBeSent(recordId);
  const instant = useInstantStamp(sent ? r?.recordFingerprint : undefined);
  const sx = strong ? { fontWeight: 700 } : {};
  const variant = strong ? 'body1' : 'body2';
  const color = strong ? undefined : 'text.secondary';
  if (!sent && r)
    return (
      <Typography variant={variant} color={color} sx={sx} data-sealed-here="">
        {sealedHereWords(r.loggedAt, tr)}
        {!online && ` ${goesWords(tr)}`}
      </Typography>
    );
  const [first] = instantLinesHere(instant, false, tr);
  return (
    <Typography
      variant={variant}
      color={color}
      sx={sx}
      data-record-dated-next=""
      {...(instant?.status === 'stamped' ? { 'data-instant-stamp': '' } : {})}
    >
      {first ?? nextBatchWords(tr, cadence)}
    </Typography>
  );
};

const DoneTitle: React.FC<{ step: string; title: string }> = ({ step, title }) => (
  <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
    <DoneIcon color="success" sx={{ fontSize: 40 }} aria-hidden="true" />
    <ScreenHeading step={step}>{title}</ScreenHeading>
  </Stack>
);
