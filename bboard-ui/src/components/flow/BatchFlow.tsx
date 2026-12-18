// A batch of new records from one parent or a pair: "Cut 12 clones from this", "Record offspring"
// (ask/batch.ts). Review → save the backup → save. The review works offline; saving needs a
// connection, and the screen says so. Each child names its parent(s) inside its own sealed record.
//
// The backup is part of the flow, not a refusal at the end: the children are sealed in this
// browser first (bulk-import.ts holdForBackup), so the backup holds every new key, and only then
// sent, through the bulk import's own path (sealRows), as the same records.
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useId, useMemo, useState, useSyncExternalStore } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  LinearProgress,
  Link,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { AppHeader } from '../AppHeader';
import { ScanTextField } from '../../scan/ScanTextField';
import { LABELS_PATH, type LabelsState } from '../labels/label-layouts';
import { BackupStep } from './BackupStep';
import { accountState, useAccountState } from '../../veilcore/account-copy';
import { copyCountsHere, savedWithVeilCore } from './way-back';
import { FlowFrame, ScreenHeading, focusScreenHeading, softDisabled } from './FlowFrame';
import { SealConsent } from './SealConsent';
import { today } from './log-flow-state';
import { useT } from '../../i18n/app';
import type { AppKey } from '../../i18n/app/en';
import { allRecords, useRecords, type StrainRecord } from '../../veilcore/records';
import { ANIMAL_SEXES, isAnimal, type AnimalSex } from '../../veilcore/animal-profile';
import { SCHEMES, idShapeHint, sexWords } from './AnimalForm';
import { isStrain } from '../../veilcore/strain-profile';
import { holderKey } from '../../veilcore/holder';
import { makeVaultIfSafe } from '../../veilcore/api-store';
import {
  HELD_FOR_BACKUP,
  holdForBackup,
  loadLedger,
  recordRowHash,
  sealRows,
  type PreparedRow,
  type SealProgress,
} from '../../veilcore/bulk-import';
import {
  EDIT_MAX,
  existingOf,
  firstTaken,
  semenCodeApplies,
  youngLimit,
  batchProblems,
  batchRows,
  breederOptional,
  childNames,
  firstFreeStart,
  firstRepeat,
  isReceived,
  ownDefaults,
  suggestTags,
  unlikelyYoung,
  type BatchPlan,
  type BatchPreset,
  type ChildDam,
  type ChildDetails,
} from '../../ask/batch';
import { MAX_BATCH, type Handoff } from '../../ask/handoff';
import { sireAndDam } from '../../ask/prefill';
import { AskFilledBanner } from '../ask/AskFill';
import { errorWords } from '../../i18n/error-words';
import { useWayBack } from './useWayBack';

type Screen = 'review' | 'backup' | 'saving' | 'done';

/** The sire picker's value for "Not on VeilCore: type the sire". Never a record id. */
const TYPED = '__typed__';
const STEP: Record<Screen, number> = { review: 1, backup: 2, saving: 3, done: 3 };

/** Whether the browser says it is online (it can be wrong the other way: a save still says so). */
const subscribeOnline = (l: () => void) => {
  window.addEventListener('online', l);
  window.addEventListener('offline', l);
  return () => {
    window.removeEventListener('online', l);
    window.removeEventListener('offline', l);
  };
};
const useOnline = (): boolean =>
  useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );

/** Rows this browser already has: in the bulk import's ledger (sent or waiting), or records in the set. */
const takenRows = (records: readonly StrainRecord[]): ReadonlySet<string> =>
  new Set([...Object.keys(loadLedger().rows), ...records.map(recordRowHash)]);

/** Names already used: the person's records and the ledger's (a batch held for its backup included). */
const takenNames = (records: readonly StrainRecord[]): ReadonlySet<string> =>
  new Set([
    ...records.map((r) => r.strainName),
    ...Object.values(loadLedger().rows).flatMap((e) => (e.record?.strainName ? [e.record.strainName] : [])),
  ]);

/** The record ids of rows held for the backup, or undefined when any of them isn't in the ledger. */
const heldIds = (rows: readonly PreparedRow[]): string[] | undefined => {
  const ledger = loadLedger().rows;
  const ids = rows.flatMap((r) => {
    const id = ledger[r.hash]?.recordId;
    return id ? [id] : [];
  });
  return ids.length === rows.length && ids.length > 0 ? ids : undefined;
};

const VAULT_WORDS: Record<string, AppKey> = {
  locked: 'app.sealed.refuse.noKey',
  unknown: 'app.sealed.refuse.unknown',
  'cant-store': 'app.sealed.refuse.cantStore',
};

export const BatchFlow: React.FC<{ handoff: Handoff }> = ({ handoff }) => {
  const preset: BatchPreset = handoff.preset === 'offspring' ? 'offspring' : 'clones';
  const tr = useT();
  const wayBack = useWayBack();
  const { t } = tr;
  const navigate = useNavigate();
  const records = useRecords();
  const online = useOnline();

  // Parents only from this browser's own records, picked here or handed over by Ask or the
  // record's own page. A link never picks one.
  const own = (id: string) => records.find((r) => r.id === id);
  const handed =
    handoff.source !== 'link' ? (handoff.parents ?? []).map(own).filter((r): r is StrainRecord => !!r) : [];
  const plants = records.filter((r) => !isAnimal(r) && !isStrain(r));
  const animals = records.filter(isAnimal);
  const pair = sireAndDam(handed.filter(isAnimal));

  const [parentId, setParentId] = useState(preset === 'clones' ? (handed.find((r) => !isAnimal(r))?.id ?? '') : '');
  // What a "Do it for me" job carried over (its "Change something"): each young's sex and ID, the
  // sire's code, the tag, the lot, the date. Only from Ask, never from a link.
  const carried = handoff.source === 'ask' ? handoff.details : undefined;
  const [sireId, setSireId] = useState(pair.sire?.id ?? (carried?.sireCode ? TYPED : ''));
  const [damId, setDamId] = useState(pair.dam?.id ?? '');
  const [countText, setCountText] = useState(String(handoff.count ?? 1));
  const parent = own(parentId);
  const sire = own(sireId);
  const dam = own(damId);
  // Defaults only from records the person logged themselves: a received record's name, breeder
  // and species are someone else's words (the provenance rule, docs/ask-veilcore.md).
  const named = preset === 'clones' ? [parent] : [dam, sire];
  const firstOwn = named.find((r) => r && !isReceived(r));
  const defaultBase = !firstOwn
    ? ''
    : preset === 'clones'
      ? t('app.ask.batch.cloneName', { name: firstOwn.strainName })
      : t('app.ask.batch.youngName', { name: firstOwn.strainName });
  const defaults = ownDefaults(named);
  const anyReceived = named.some((r) => isReceived(r));
  const [baseTyped, setBaseTyped] = useState<string>();
  const [bredByTyped, setBredByTyped] = useState<string>();
  const [taxonTyped, setTaxonTyped] = useState<string>();
  const baseName = baseTyped ?? defaultBase;
  const bredBy = bredByTyped ?? defaults.bredBy;
  const taxon = taxonTyped ?? defaults.taxon;
  const [date, setDate] = useState(carried?.date && carried.date <= today() ? carried.date : today());
  const count = /^\d{1,4}$/.test(countText.trim()) ? Number(countText.trim()) : NaN;
  // A sire not on VeilCore (a stud's bull, by artificial insemination): typed in, with his semen code.
  const [sireName, setSireName] = useState('');
  const [sireTypedId, setSireTypedId] = useState(carried?.sireCode && !pair.sire ? carried.sireCode : '');
  const [semenCode, setSemenCode] = useState(carried?.sireCode && carried.semen ? carried.sireCode : '');
  const typing = preset === 'offspring' && sireId === TYPED;
  // Each child's own details, by its place in the batch, and the ID scheme they share.
  const [edits, setEdits] = useState<Record<number, ChildDetails>>(() =>
    Object.fromEntries(
      Array.from({ length: Math.max(carried?.sexes?.length ?? 0, carried?.ids?.length ?? 0) }, (_, i) => [
        i,
        {
          ...(carried?.sexes?.[i] ? { sex: carried.sexes[i] } : {}),
          ...(carried?.ids?.[i] ? { individualId: carried.ids[i] } : {}),
        },
      ]),
    ),
  );
  // Each young animal's dam, when not the batch's: '' the same, TYPED, or one of the person's records.
  const [damPicks, setDamPicks] = useState<Record<number, string>>({});
  const [idScheme, setIdScheme] = useState(carried?.idScheme ?? '');
  const [firstId, setFirstId] = useState('');
  const [lotName, setLotName] = useState(carried?.lotName ?? '');
  const [firstTag, setFirstTag] = useState(carried?.firstTag ?? '');
  const shown = Number.isFinite(count) ? Math.min(count, MAX_BATCH) : 0;
  // What the screen shows is exactly what is sealed: per-child fields only while they are on the
  // screen (EDIT_MAX at most), tags only while a first tag is typed. Edits made before a field
  // went away are never sealed unseen.
  const each = shown <= EDIT_MAX;
  const tags = suggestTags(firstTag, shown);
  const ids = suggestTags(firstId, shown);
  const damOfChild = (i: number): ChildDam | undefined => {
    const pick = damPicks[i] ?? '';
    if (pick === TYPED) return { name: edits[i]?.dam?.name ?? '', individualId: edits[i]?.dam?.individualId ?? '' };
    const r = pick ? own(pick) : undefined;
    return r ? { record: r } : undefined;
  };
  const children: ChildDetails[] = Array.from({ length: shown }, (_, i) =>
    preset === 'clones'
      ? { tag: firstTag.trim() ? ((each ? edits[i]?.tag : undefined) ?? tags[i]) : '' }
      : each
        ? {
            sex: edits[i]?.sex,
            individualId: edits[i]?.individualId ?? ids[i],
            born: edits[i]?.born ?? '',
            dam: damOfChild(i),
          }
        : {},
  );
  const editChild = (i: number, d: ChildDetails) => setEdits({ ...edits, [i]: { ...edits[i], ...d } });
  // IDs and tags already on the person's records: a batch never repeats one.
  const existing = useMemo(() => existingOf(records, isAnimal), [records]);
  const unnumbered: BatchPlan = {
    preset,
    count,
    baseName,
    date,
    bredBy,
    taxon,
    ...(parent ? { parent } : {}),
    ...(sire ? { sire } : {}),
    ...(dam ? { dam } : {}),
    ...(typing ? { typedSire: { name: sireName, individualId: sireTypedId }, semenCode } : {}),
    ...(preset === 'offspring' ? { idScheme } : { lotName }),
    children,
  };
  // Numbered past any child already made: the same clones again, or a second litter the same day,
  // are new records, never the old ones said to be saved again.
  const taken = useMemo(() => takenRows(records), [records]);
  const usedNames = useMemo(() => takenNames(records), [records]);
  // Everything a child is hashed with goes in the key, its own details included.
  const planKey = JSON.stringify([
    preset,
    count,
    baseName,
    date,
    bredBy,
    taxon,
    parentId,
    sireId,
    damId,
    sireName,
    sireTypedId,
    semenCode,
    lotName,
    idScheme,
    children.map((c) => [c.sex, c.individualId, c.born, c.tag, c.dam?.record?.id, c.dam?.name, c.dam?.individualId]),
  ]);
  const start = useMemo(() => firstFreeStart(unnumbered, taken, usedNames), [taken, usedNames, planKey]);
  const plan: BatchPlan = { ...unnumbered, start };
  const problems = batchProblems(plan, existing);
  const names = childNames(baseName, Number.isFinite(count) ? count : 0, start);

  const [screen, setScreen] = useState<Screen>('review');
  const [rows, setRows] = useState<PreparedRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [progress, setProgress] = useState<SealProgress>({ done: 0, total: 0 });
  const [saved, setSaved] = useState<string[]>([]);
  const hintId = useId();
  const first = React.useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    return focusScreenHeading();
  }, [screen]);

  // Saved with VeilCore already: the backup step is skipped once these records are in the copy
  // too (way-back.ts), so the counter has two steps.
  const copyOn = copyCountsHere(useAccountState());
  const step =
    copyOn && screen !== 'backup'
      ? t('app.log.stepOf', { n: screen === 'review' ? 1 : 2, total: 2 })
      : t('app.log.stepOf', { n: STEP[screen], total: 3 });
  const blocked = problems.length > 0 || !online || busy;

  /** Seal every child here and keep it for the backup; nothing is sent yet. */
  const prepare = async () => {
    if (blocked) return;
    setBusy(true);
    setError(undefined);
    try {
      holderKey();
      const vault = await makeVaultIfSafe();
      if (VAULT_WORDS[vault]) {
        setError(wayBack.say(VAULT_WORDS[vault]));
        return;
      }
      // Numbered again against what this browser holds now (another tab may have made some).
      const all = allRecords();
      const made = batchRows({ ...plan, start: firstFreeStart(plan, takenRows(all), takenNames(all)) });
      const result = await sealRows(made, { commit: holdForBackup, batchSize: made.length, gapMs: 0 });
      // Not kept (full storage), or held by a job: nothing was sealed for this batch.
      if (result.stopped && !result.stopped.startsWith(HELD_FOR_BACKUP)) {
        setError(result.stopped);
        return;
      }
      const refused = Object.values(result.outcomes).find((o) => o.state === 'refused');
      if (refused && refused.state === 'refused') {
        setError(errorWords(refused.reason, tr));
        return;
      }
      // Any outcome now is a row the bulk import already had: never say an old record was saved.
      if (Object.values(result.outcomes).some((o) => o.state === 'sealed')) {
        setError(t('app.ask.batch.already'));
        return;
      }
      setRows(made);
      // Held here, keys made: saved with VeilCore now, they go straight on to be sent; else the
      // backup comes first, as before (never zero ways back).
      const ids = heldIds(made);
      if (ids && copyCountsHere(accountState()) && (await savedWithVeilCore(ids))) {
        setScreen('saving');
        void send(made);
        return;
      }
      setScreen('backup');
    } catch (e) {
      setError(errorWords(e, tr));
    } finally {
      setBusy(false);
    }
  };

  /** Send the sealed children: the same records, through the bulk import's path. */
  const send = async (these: readonly PreparedRow[] = rows) => {
    setBusy(true);
    setError(undefined);
    const result = await sealRows([...these], { onProgress: setProgress });
    setBusy(false);
    const ids = Object.values(result.outcomes).flatMap((o) => (o.state === 'sealed' ? [o.recordId] : []));
    setSaved(ids);
    if (result.stopped) setError(result.stopped);
    else setScreen('done');
  };

  const filled = new Set<string>(
    handoff.source === 'ask'
      ? [
          ...(handoff.count ? ['count'] : []),
          ...(preset === 'clones' && parentId && parentId === handed[0]?.id ? ['parent'] : []),
          ...(pair.sire && sireId === pair.sire.id ? ['sire'] : []),
          ...(pair.dam && damId === pair.dam.id ? ['dam'] : []),
        ]
      : handoff.source === 'link'
        ? ['count']
        : [],
  ); /** A field Ask or a link filled: marked on the review screen (AskFill.tsx). */
  const mark = (field: string): Record<string, string> =>
    screen === 'review' && filled.has(field) ? { className: 'vc-ask-filled', 'data-ask-filled': field } : {};

  const body = (() => {
    switch (screen) {
      case 'review':
        return (
          <Stack spacing={2.5} data-batch-review={preset}>
            <Box>
              <ScreenHeading step={step}>
                {preset === 'clones' ? t('app.ask.batch.clonesTitle') : t('app.ask.batch.offspringTitle')}
              </ScreenHeading>
              <Typography variant="body1" color="text.secondary">
                {preset === 'clones' ? t('app.ask.batch.clonesIntro') : t('app.ask.batch.offspringIntro')}
              </Typography>
            </Box>
            {handoff.source !== 'record' && <AskFilledBanner source={handoff.source} />}
            {preset === 'clones' ? (
              <TextField
                select
                {...mark('parent')}
                label={t('app.ask.batch.cutFrom')}
                value={parentId}
                // A long name wraps on a phone instead of being cut off.
                slotProps={{ select: { sx: { whiteSpace: 'normal', overflowWrap: 'anywhere' } } }}
                onChange={(e) => setParentId(e.target.value)}
                helperText={plants.length ? undefined : t('app.ask.batch.noPlants')}
                fullWidth
              >
                {plants.map((r) => (
                  <MenuItem key={r.id} value={r.id}>
                    {r.strainName}
                  </MenuItem>
                ))}
              </TextField>
            ) : (
              <>
                {(['sire', 'dam'] as const).map((role) => (
                  <React.Fragment key={role}>
                    <TextField
                      select
                      {...mark(role)}
                      label={t(role === 'sire' ? 'app.animal.sire' : 'app.animal.dam')}
                      value={role === 'sire' ? sireId : damId}
                      slotProps={{ select: { sx: { whiteSpace: 'normal', overflowWrap: 'anywhere' } } }}
                      onChange={(e) => (role === 'sire' ? setSireId : setDamId)(e.target.value)}
                      // Said once, under the sire: pick from your records, or type the sire.
                      helperText={
                        role === 'sire' && !typing && !animals.length ? t('app.ask.batch.noAnimals') : undefined
                      }
                      fullWidth
                    >
                      <MenuItem value="">{t('app.ask.batch.notListed')}</MenuItem>
                      {role === 'sire' && (
                        <MenuItem value={TYPED} data-sire-typed-option="">
                          {t('app.batch.sireTyped')}
                        </MenuItem>
                      )}
                      {animals
                        .filter((r) => r.id !== (role === 'sire' ? damId : sireId))
                        .map((r) => (
                          <MenuItem key={r.id} value={r.id}>
                            {r.strainName || r.refId}
                          </MenuItem>
                        ))}
                    </TextField>
                    {role === 'sire' && typing && (
                      <Stack
                        spacing={2.5}
                        data-sire-typed=""
                        sx={{ pl: 2, borderLeft: '3px solid', borderColor: 'divider' }}
                      >
                        <TextField
                          label={t('app.batch.sireName')}
                          value={sireName}
                          onChange={(e) => setSireName(e.target.value.slice(0, 200))}
                          fullWidth
                        />
                        <TextField
                          label={t('app.batch.sireId')}
                          value={sireTypedId}
                          onChange={(e) => setSireTypedId(e.target.value.slice(0, 200))}
                          fullWidth
                        />
                        {/* Only where straws carry a code: cattle, sheep, goats (batch.ts semenCodeApplies). */}
                        {semenCodeApplies(taxon) && (
                          <TextField
                            label={t('app.batch.semenCode')}
                            value={semenCode}
                            onChange={(e) => setSemenCode(e.target.value.slice(0, 100))}
                            helperText={t('app.batch.semenCodeHelp')}
                            fullWidth
                          />
                        )}
                      </Stack>
                    )}
                  </React.Fragment>
                ))}
              </>
            )}
            <TextField
              {...mark('count')}
              label={preset === 'clones' ? t('app.ask.batch.howManyClones') : t('app.ask.batch.howManyYoung')}
              value={countText}
              onChange={(e) => setCountText(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
              error={problems.includes('count') && countText !== ''}
              helperText={
                unlikelyYoung(preset, count, taxon, children)
                  ? t('app.ask.batch.unlikely', { n: youngLimit(taxon) })
                  : t('app.ask.batch.upTo', { max: MAX_BATCH })
              }
              slotProps={{
                htmlInput: { inputMode: 'numeric' },
                formHelperText: unlikelyYoung(preset, count, taxon, children)
                  ? ({ sx: { color: 'warning.dark' }, 'data-batch-unlikely': '' } as object)
                  : {},
              }}
              fullWidth
            />
            <TextField
              label={
                preset === 'clones'
                  ? breederOptional(plan)
                    ? t('app.origin.breederIfKnown')
                    : t('app.log.bredBy')
                  : t('app.animal.breeder')
              }
              value={bredBy}
              onChange={(e) => setBredByTyped(e.target.value.slice(0, 200))}
              required={!breederOptional(plan)}
              helperText={breederOptional(plan) ? t('app.origin.breederHelp') : undefined}
              fullWidth
            />
            <TextField
              label={preset === 'clones' ? t('app.log.species') : t('app.animal.species')}
              value={taxon}
              onChange={(e) => setTaxonTyped(e.target.value.slice(0, 200))}
              required={preset === 'offspring'}
              fullWidth
            />
            {anyReceived && (
              <Typography variant="body2" color="text.secondary" data-batch-received="">
                {t('app.ask.batch.receivedNote')}
              </Typography>
            )}
            <TextField
              label={t('app.ask.batch.baseName')}
              value={baseName}
              multiline
              maxRows={3}
              onChange={(e) => setBaseTyped(e.target.value.slice(0, 180))}
              helperText={names.length ? t('app.ask.batch.namedLike', { example: names[0] }) : undefined}
              fullWidth
            />
            <TextField
              label={
                preset === 'clones'
                  ? t('app.ask.batch.cutOn')
                  : each && names.length > 1
                    ? t('app.batch.bornOnAll')
                    : t('app.ask.batch.bornOn')
              }
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              fullWidth
            />
            {preset === 'clones' && names.length > 0 && (
              <Box data-batch-lot="">
                <Typography variant="subtitle2" component="h2">
                  {t('app.batch.lot.title')}
                </Typography>
                <Stack spacing={2.5} sx={{ pt: 1.5 }}>
                  <TextField
                    label={t('app.batch.lot.name')}
                    value={lotName}
                    onChange={(e) => setLotName(e.target.value.slice(0, 180))}
                    helperText={t('app.batch.lot.nameHelp')}
                    fullWidth
                  />
                  <Typography variant="body2" sx={{ fontWeight: 700 }} data-batch-lot-count={names.length}>
                    {tr.tp('app.batch.lot.count', names.length)}
                  </Typography>
                  <Typography variant="subtitle2" component="h3">
                    {t('app.batch.tags.title')}
                  </Typography>
                  <TextField
                    label={t('app.batch.tags.first')}
                    value={firstTag}
                    onChange={(e) => setFirstTag(e.target.value.slice(0, 200))}
                    helperText={t('app.batch.tags.help')}
                    fullWidth
                  />
                  {each &&
                    firstTag.trim() !== '' &&
                    names.map((n, i) => (
                      <TextField
                        key={i}
                        size="small"
                        label={t('app.batch.tag', { name: n })}
                        value={children[i]?.tag ?? ''}
                        onChange={(e) => editChild(i, { tag: e.target.value.slice(0, 200) })}
                        fullWidth
                        slotProps={{ htmlInput: { 'data-clone-tag': i } }}
                      />
                    ))}
                  {problems.includes('dupTag') && (
                    <Alert severity="error" variant="outlined" data-batch-dup="">
                      {t('app.batch.dupTag', { tag: firstRepeat(children.map((c) => c.tag)) ?? '' })}
                    </Alert>
                  )}
                  {problems.includes('takenTag') && (
                    <Alert severity="error" variant="outlined" data-batch-taken="">
                      {t('app.batch.takenTag', {
                        tag:
                          firstTaken(
                            children.map((c) => c.tag),
                            existing.tags,
                          ) ?? '',
                      })}
                    </Alert>
                  )}
                </Stack>
              </Box>
            )}
            {preset === 'offspring' && names.length > 0 && (
              <Box data-batch-each="">
                <Typography variant="subtitle2" component="h2">
                  {t('app.batch.each.title')}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {each ? t('app.batch.each.help') : t('app.batch.tooManyToEdit', { max: EDIT_MAX })}
                </Typography>
                {each && (
                  <Stack spacing={2} sx={{ pt: 1.5 }}>
                    <Autocomplete<string, false, false, true>
                      freeSolo
                      options={SCHEMES.map((k) => t(k))}
                      inputValue={idScheme}
                      onInputChange={(_, v) => setIdScheme(v.slice(0, 200))}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label={t('app.animal.idScheme')}
                          required={children.some((c) => (c.individualId ?? '').trim())}
                          error={problems.includes('scheme')}
                          helperText={
                            problems.includes('scheme') ? t('app.animal.need.scheme') : t('app.batch.schemeHelp')
                          }
                        />
                      )}
                    />
                    {/* Tag packs are numbered: the first ID, and the rest numbered on (as clones' tags). */}
                    <TextField
                      label={t('app.batch.each.firstId')}
                      value={firstId}
                      onChange={(e) => setFirstId(e.target.value.slice(0, 200))}
                      helperText={t('app.batch.each.firstIdHelp')}
                      fullWidth
                      slotProps={{ htmlInput: { 'data-first-id': '' } }}
                    />
                    {names.map((n, i) => {
                      const c = children[i] ?? {};
                      const id = c.individualId ?? '';
                      const hint = idShapeHint(id, idScheme, (k) => t(k));
                      const damPick = damPicks[i] ?? '';
                      return (
                        <Box
                          key={i}
                          data-batch-child={i}
                          sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, p: 1.5 }}
                        >
                          <Typography variant="body2" sx={{ fontWeight: 700, mb: 1, overflowWrap: 'anywhere' }}>
                            {n}
                          </Typography>
                          <Stack spacing={1.5}>
                            {/* A stick reader's Enter moves on to the next young's box, so a
                                row of tags can be read one after another. */}
                            <ScanTextField
                              size="small"
                              label={t('app.batch.each.id')}
                              value={id}
                              onValue={(v) => editChild(i, { individualId: v.slice(0, 200) })}
                              onEnter={() =>
                                document.querySelector<HTMLInputElement>(`input[data-child-id="${i + 1}"]`)?.focus()
                              }
                              helperText={hint ? t(hint) : undefined}
                              fullWidth
                              slotProps={{ htmlInput: { 'data-child-id': i } }}
                            />
                            {/* One tap each: female, male, not stated. */}
                            <ToggleButtonGroup
                              exclusive
                              size="small"
                              fullWidth
                              value={c.sex ?? 'unknown'}
                              onChange={(_, v: AnimalSex | null) => v && editChild(i, { sex: v })}
                              aria-label={t('app.animal.sex')}
                              data-child-sex={i}
                            >
                              {ANIMAL_SEXES.map((x) => (
                                <ToggleButton key={x} value={x} sx={{ minHeight: 44, textTransform: 'none' }}>
                                  {sexWords(x, tr)}
                                </ToggleButton>
                              ))}
                            </ToggleButtonGroup>
                            <TextField
                              size="small"
                              type="date"
                              label={t('app.batch.each.born')}
                              value={c.born || date}
                              onChange={(e) => editChild(i, { born: e.target.value })}
                              slotProps={{ inputLabel: { shrink: true }, htmlInput: { 'data-child-born': i } }}
                              fullWidth
                            />
                            {/* A calf crop: many cows to one bull. Each young animal can name its own dam. */}
                            <TextField
                              select
                              size="small"
                              label={t('app.batch.each.dam')}
                              value={damPick}
                              onChange={(e) => setDamPicks({ ...damPicks, [i]: e.target.value })}
                              slotProps={{ select: { sx: { whiteSpace: 'normal', overflowWrap: 'anywhere' } } }}
                              fullWidth
                              data-child-dam={i}
                            >
                              <MenuItem value="">{t('app.batch.each.damSame')}</MenuItem>
                              <MenuItem value={TYPED}>{t('app.batch.sireTyped')}</MenuItem>
                              {animals
                                .filter((r) => r.id !== sireId)
                                .map((r) => (
                                  <MenuItem key={r.id} value={r.id}>
                                    {r.strainName || r.refId}
                                  </MenuItem>
                                ))}
                            </TextField>
                            {damPick === TYPED && (
                              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                                <TextField
                                  size="small"
                                  label={t('app.batch.damName')}
                                  value={edits[i]?.dam?.name ?? ''}
                                  onChange={(e) =>
                                    editChild(i, { dam: { ...edits[i]?.dam, name: e.target.value.slice(0, 200) } })
                                  }
                                  fullWidth
                                />
                                <TextField
                                  size="small"
                                  label={t('app.batch.damId')}
                                  value={edits[i]?.dam?.individualId ?? ''}
                                  onChange={(e) =>
                                    editChild(i, {
                                      dam: { ...edits[i]?.dam, individualId: e.target.value.slice(0, 200) },
                                    })
                                  }
                                  fullWidth
                                />
                              </Stack>
                            )}
                          </Stack>
                        </Box>
                      );
                    })}
                    {problems.includes('dupId') && (
                      <Alert severity="error" variant="outlined" data-batch-dup="">
                        {t('app.batch.dupId', { id: firstRepeat(children.map((c) => c.individualId)) ?? '' })}
                      </Alert>
                    )}
                    {problems.includes('takenId') && (
                      <Alert severity="error" variant="outlined" data-batch-taken="">
                        {t('app.batch.takenId', {
                          id:
                            firstTaken(
                              children.map((c) => c.individualId),
                              existing.ids,
                            ) ?? '',
                        })}
                      </Alert>
                    )}
                    {problems.includes('born') && (
                      <Alert severity="error" variant="outlined" data-batch-born="">
                        {t('app.batch.bornFuture')}
                      </Alert>
                    )}
                  </Stack>
                )}
              </Box>
            )}
            {names.length > 0 && problems.length === 0 && (
              <Box data-batch-children={names.length}>
                <Typography variant="subtitle2" component="h2">
                  {tr.tp('app.ask.batch.willMake', names.length)}
                </Typography>
                <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                  {names.slice(0, 4).map((n) => (
                    <Typography component="li" variant="body2" key={n}>
                      {n}
                    </Typography>
                  ))}
                  {names.length > 5 && (
                    <Typography component="li" variant="body2" color="text.secondary">
                      …
                    </Typography>
                  )}
                  {names.length > 4 && (
                    <Typography component="li" variant="body2">
                      {names[names.length - 1]}
                    </Typography>
                  )}
                </Box>
              </Box>
            )}
            <Alert severity="info" variant="outlined">
              {t('app.ask.batch.private')}
            </Alert>
            {!online && (
              <Alert severity="warning" variant="outlined" data-batch-offline="">
                {t('app.ask.batch.offline')}
              </Alert>
            )}
            {error && (
              <Alert severity="error" variant="outlined">
                {error}
              </Alert>
            )}
            <Button
              variant="contained"
              size="large"
              fullWidth
              {...softDisabled(blocked, hintId)}
              onClick={() => void prepare()}
              sx={{ py: 1.6 }}
            >
              {busy
                ? t('app.ask.batch.sealing')
                : copyOn && Number.isFinite(count)
                  ? tr.tp('app.ask.batch.saveThem', count)
                  : t('app.log.nextSaveBackup')}
            </Button>
            <SealConsent />
            <Typography id={hintId} variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
              {problems.includes('parent')
                ? typing
                  ? t('app.batch.needSire')
                  : t(preset === 'clones' ? 'app.ask.batch.needParent' : 'app.ask.batch.needParents')
                : problems.includes('scheme')
                  ? t('app.animal.need.scheme')
                  : problems.length
                    ? t('app.ask.batch.needAll')
                    : t('app.ask.batch.needsConnection')}
            </Typography>
          </Stack>
        );
      case 'backup':
        return (
          <BackupStep
            title={t('app.ask.batch.backupTitle')}
            stepLabel={step}
            wayBackFor={heldIds(rows)}
            finishLabel={tr.tp('app.ask.batch.saveThem', rows.length)}
            onDone={() => {
              setScreen('saving');
              void send();
            }}
          />
        );
      case 'saving':
        return (
          <Stack spacing={2.5}>
            <ScreenHeading step={step}>{t('app.ask.batch.savingTitle')}</ScreenHeading>
            <LinearProgress
              variant="determinate"
              value={progress.total ? Math.round((100 * progress.done) / progress.total) : 0}
              aria-label={t('app.ask.batch.savingTitle')}
              sx={{ height: 10, borderRadius: 5 }}
            />
            <Typography variant="body1" role="status">
              {t('app.import.seal.of', { done: progress.done, total: progress.total || rows.length })}
            </Typography>
            {error && (
              <>
                <Alert severity="warning" variant="outlined">
                  {error}
                </Alert>
                <Button variant="contained" size="large" fullWidth disabled={busy} onClick={() => void send()}>
                  {t('app.common.tryAgain')}
                </Button>
              </>
            )}
          </Stack>
        );
      case 'done':
        return (
          <Stack spacing={2.5} data-batch-saved={saved.length}>
            <ScreenHeading step={step}>{tr.tp('app.ask.batch.saved', saved.length)}</ScreenHeading>
            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
              {saved.slice(0, 5).map((id, i) => (
                <li key={id}>
                  <Link component={RouterLink} to={`/record/${id}`}>
                    {names[i] ?? id}
                  </Link>
                </li>
              ))}
            </Box>
            <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, p: 2 }} data-batch-chain="">
              <Typography variant="subtitle2" component="h2">
                {t('app.ask.batch.chainTitle')}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t('app.ask.batch.chainText')}
              </Typography>
              {saved[0] && (
                <Button component={RouterLink} to={`/record/${saved[0]}`} sx={{ mt: 1, px: 0 }}>
                  {t('app.ask.batch.chainOpen')}
                </Button>
              )}
            </Box>
            {/* QR labels for the whole batch, one per record (components/labels). */}
            {saved.length > 0 && (
              <Button
                variant="outlined"
                size="large"
                fullWidth
                onClick={() => {
                  const state: LabelsState = { ids: saved };
                  void navigate(LABELS_PATH, { state });
                }}
                data-batch-labels=""
              >
                {t('app.labels.openBatch')}
              </Button>
            )}
            <Button variant="contained" size="large" fullWidth onClick={() => void navigate('/records')}>
              {t('app.ask.batch.toRecords')}
            </Button>
          </Stack>
        );
    }
  })();

  return (
    <Box>
      <AppHeader />
      <FlowFrame section="log" step={step}>
        {body}
      </FlowFrame>
    </Box>
  );
};
