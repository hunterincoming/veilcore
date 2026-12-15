// "Fill from a file" (veilcore/fill-from-file.ts): a small link next to a grow batch's or a harvest
// lot's numbers. The grower picks their tracking system's export; it is read on this device, they
// say which column is which (once per set of columns), pick their batch or lot, check what will be
// filled, and the boxes are filled. Everything stays editable after. The file is never sent, kept
// or sealed by this step; adding it to the record's files is a separate tick, off by default.
// SPDX-License-Identifier: Apache-2.0

import React, { useId, useMemo, useState } from 'react';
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
  List,
  ListItemButton,
  ListItemText,
  MenuItem,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import { useT } from '../../i18n/app';
import type { AppKey } from '../../i18n/app/en';
import { errorWords } from '../../i18n/error-words';
import { MAX_FILE_BYTES, type Sheet } from '../../veilcore/bulk-import';
import {
  FIELDS_OF,
  FillFileError,
  SLOT_OF,
  entriesOf,
  isComplete,
  isWeight,
  isWeightLeftNow,
  needsStyle,
  needsUnit,
  twoWayExample,
  readFillFile,
  rememberFill,
  searchEntries,
  shown,
  startMapping,
  valueFor,
  type ColumnPick,
  type Entry,
  type FieldValue,
  type FillField,
  type FillKind,
  type FillMapping,
  type NumberStyle,
} from '../../veilcore/fill-from-file';
import { UNITS, sealedWords, type Unit, type WeightUnit } from '../../veilcore/units';
import { quantityWords, unitWords } from './NumbersFields';

/** What the form's boxes get: each slot's text, and the unit its picker is set to. */
export type Filled = { readonly typed: Record<number, string>; readonly units: Record<number, Unit> };

/** The box each field fills, by its slot's words (app.doc.slot.*). */
const FIELD_SLOT = {
  plants: 'plants',
  plantsInFlower: 'plantsInFlower',
  plantsHarvested: 'plantsHarvested',
  wet: 'wetWeightGrams',
  dry: 'dryWeightGrams',
} as const satisfies Record<FillField, string>;

/** Rows listed at once; the search box finds the rest. */
const LISTED = 50;
/** More entries than this and the search box is shown. */
const SEARCH_FROM = 8;

type Step = 'columns' | 'rows' | 'check';

export const FillFromFile: React.FC<{
  kind: FillKind;
  disabled?: boolean;
  onFill: (filled: Filled, fileName: string, addFile?: File) => void;
}> = ({ kind, disabled, onFill }) => {
  const tr = useT();
  const { t } = tr;
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down('sm'));
  const inputId = useId();
  const [reading, setReading] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [file, setFile] = useState<File>();
  const [sheet, setSheet] = useState<Sheet>();
  const [mapping, setMapping] = useState<FillMapping>({ fields: {} });
  const [remembered, setRemembered] = useState(false);
  const [step, setStep] = useState<Step>('columns');
  const [query, setQuery] = useState('');
  const [entry, setEntry] = useState<Entry>();
  const [addFile, setAddFile] = useState(false);

  const close = () => {
    setFile(undefined);
    setSheet(undefined);
    setEntry(undefined);
    setQuery('');
    setAddFile(false);
  };

  const pickFile = async (f: File | undefined) => {
    if (!f) return;
    setProblem(undefined);
    setReading(f.name);
    try {
      const read = await readFillFile(f);
      const start = startMapping(read, kind);
      setFile(f);
      setSheet(start.sheet);
      setMapping(start.mapping);
      setRemembered(start.remembered);
      setEntry(undefined);
      setQuery('');
      setAddFile(false);
      setStep(isComplete(start.sheet, start.mapping, kind) ? 'rows' : 'columns');
    } catch (e) {
      if (e instanceof FillFileError)
        setProblem(
          e.reason === 'tooLarge'
            ? t('app.doc.fill.tooLarge', { mb: String(MAX_FILE_BYTES / (1024 * 1024)) })
            : e.reason === 'notSheet'
              ? t('app.doc.fill.notSheet')
              : t('app.doc.fill.empty'),
        );
      else setProblem(errorWords(e, tr));
    } finally {
      setReading(undefined);
    }
  };

  const entries = useMemo(() => (sheet ? entriesOf(sheet, mapping.batch) : []), [sheet, mapping.batch]);
  const found = useMemo(() => searchEntries(entries, query), [entries, query]);

  const values: Partial<Record<FillField, FieldValue>> = {};
  if (sheet && entry)
    for (const f of FIELDS_OF[kind]) {
      const v = valueFor(sheet, mapping, entry, f, tr.lang);
      if (v) values[f] = v;
    }
  const anyOk = Object.values(values).some((v) => v?.ok);

  const fill = () => {
    if (!file || !sheet) return;
    const typed: Record<number, string> = {};
    const units: Record<number, Unit> = {};
    for (const f of FIELDS_OF[kind]) {
      const v = values[f];
      if (!v?.ok) continue;
      typed[SLOT_OF[f]] = v.text;
      if (v.unit) units[SLOT_OF[f]] = v.unit;
    }
    rememberFill(sheet, mapping, kind);
    onFill({ typed, units }, shown(file.name), addFile ? file : undefined);
    close();
  };

  const headerOptions = (sheetNow: Sheet) =>
    sheetNow.headers.map((h, i) => {
      const sample = sheetNow.rows.find((r) => (r.cells[i] ?? '').trim())?.cells[i];
      return { i, name: shown(h), sample: sample === undefined ? undefined : shown(sample).slice(0, 30) };
    });

  const question = (
    id: string,
    label: string,
    value: ColumnPick | undefined,
    onChange: (v: ColumnPick) => void,
    extra: { count?: boolean; noneKey?: AppKey } = {},
  ) => (
    <TextField
      select
      key={id}
      id={`${inputId}-${id}`}
      label={label}
      value={value === undefined ? '' : String(value)}
      onChange={(e) => {
        const v = e.target.value;
        onChange(v === 'none' || v === 'count' ? v : Number(v));
      }}
      fullWidth
      data-fill-question={id}
    >
      {sheet &&
        headerOptions(sheet).map((o) => (
          <MenuItem key={o.i} value={String(o.i)} data-fill-option={o.name}>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" noWrap>
                {o.name}
              </Typography>
              {o.sample !== undefined && (
                <Typography variant="caption" color="text.secondary" noWrap component="div">
                  {t('app.doc.fill.like', { v: o.sample })}
                </Typography>
              )}
            </Box>
          </MenuItem>
        ))}
      {extra.count && (
        <MenuItem value="count" data-fill-option="count">
          {t('app.doc.fill.opt.count')}
        </MenuItem>
      )}
      <MenuItem value="none" data-fill-option="none">
        {t(extra.noneKey ?? 'app.doc.fill.opt.none')}
      </MenuItem>
    </TextField>
  );

  const columnsStep = (s: Sheet) => {
    const batchNamed = typeof mapping.batch === 'number';
    const unitAsked = needsUnit(s, mapping, kind);
    const styleAsked = needsStyle(s, mapping);
    const twoWay = styleAsked ? twoWayExample(s, mapping) : undefined;
    const dryPick = mapping.fields.dry;
    const leftNow = kind === 'harvest-lot' ? s.headers.find(isWeightLeftNow) : undefined;
    return (
      <Stack spacing={2} data-fill-step="columns">
        <Typography variant="body2" color="text.secondary">
          {t('app.doc.fill.columnsHelp')}
        </Typography>
        {question(
          'batch',
          t(`app.doc.fill.q.batch.${kind}`),
          mapping.batch,
          (v) =>
            setMapping((m) => {
              const batch = v === 'count' ? 'none' : v;
              // Without a batch column there is nothing to count by.
              const fields = { ...m.fields };
              if (batch === 'none') for (const f of FIELDS_OF[kind]) if (fields[f] === 'count') delete fields[f];
              return { ...m, batch, fields };
            }),
          { noneKey: 'app.doc.fill.opt.eachRow' },
        )}
        {FIELDS_OF[kind].map((f) => (
          <Box key={f}>
            {question(
              f,
              t(`app.doc.fill.q.${f}`),
              mapping.fields[f],
              (v) => setMapping((m) => ({ ...m, fields: { ...m.fields, [f]: v } })),
              { count: !isWeight(f) && batchNamed },
            )}
            {f === 'dry' && leftNow && (
              <Typography
                variant="body2"
                color={
                  typeof dryPick === 'number' && isWeightLeftNow(s.headers[dryPick]) ? 'warning.main' : 'text.secondary'
                }
                sx={{ mt: 0.75 }}
                data-fill-weight-left=""
              >
                {t('app.doc.fill.weightLeftNow', { col: shown(leftNow) })}
              </Typography>
            )}
          </Box>
        ))}
        {unitAsked && (
          <TextField
            select
            id={`${inputId}-unit`}
            label={t('app.doc.fill.q.unit')}
            value={mapping.unit ?? ''}
            onChange={(e) => setMapping((m) => ({ ...m, unit: e.target.value as WeightUnit | 'none' }))}
            fullWidth
            data-fill-question="unit"
          >
            {UNITS.weight.map((u) => (
              <MenuItem key={u} value={u} data-fill-option={u}>
                {unitWords(u, tr)}
              </MenuItem>
            ))}
            <MenuItem value="none" data-fill-option="none">
              {t('app.doc.fill.opt.unitNone')}
            </MenuItem>
          </TextField>
        )}
        {styleAsked && (
          <Box>
            <TextField
              select
              id={`${inputId}-style`}
              label={t('app.doc.fill.q.style')}
              value={mapping.style ?? ''}
              onChange={(e) => setMapping((m) => ({ ...m, style: e.target.value as NumberStyle }))}
              fullWidth
              data-fill-question="style"
            >
              <MenuItem value="en" data-fill-option="en">
                {t('app.doc.fill.opt.style.en')}
              </MenuItem>
              <MenuItem value="de" data-fill-option="de">
                {t('app.doc.fill.opt.style.de')}
              </MenuItem>
            </TextField>
            {twoWay && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }} data-fill-style-why="">
                {t('app.doc.fill.styleWhy', { v: shown(twoWay) })}
              </Typography>
            )}
          </Box>
        )}
        <Typography variant="body2" color="text.secondary">
          {t('app.doc.fill.kept')}
        </Typography>
      </Stack>
    );
  };

  const rowsStep = (s: Sheet) => (
    <Stack spacing={1.5} data-fill-step="rows">
      {remembered && (
        <Typography variant="body2" color="text.secondary" data-fill-remembered="">
          {t('app.doc.fill.remembered')}
        </Typography>
      )}
      {s.moreRows && (
        <Alert severity="warning" variant="outlined" data-fill-cut="">
          {t('app.doc.fill.cut', { n: s.rows.length.toLocaleString(tr.locale) })}
        </Alert>
      )}
      {entries.length > SEARCH_FROM && (
        <TextField
          label={t(`app.doc.fill.search.${kind}`)}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          slotProps={{ htmlInput: { 'data-fill-search': '', maxLength: 100 } }}
          fullWidth
          autoFocus
        />
      )}
      {found.length === 0 ? (
        <Typography variant="body2" data-fill-no-match="">
          {query.trim() ? t('app.doc.fill.noMatch', { q: shown(query) }) : t('app.doc.fill.empty')}
        </Typography>
      ) : (
        <List dense disablePadding sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
          {found.slice(0, LISTED).map((e) => (
            <ListItemButton
              key={e.line}
              onClick={() => {
                setEntry(e);
                setStep('check');
              }}
              sx={{ minHeight: 44 }}
              data-fill-entry={e.name ?? String(e.line)}
            >
              <ListItemText
                primary={e.name ?? t('app.doc.fill.row', { line: String(e.line) })}
                secondary={e.rows.length > 1 ? tr.tp('app.doc.fill.rows', e.rows.length) : undefined}
                slotProps={{ primary: { sx: { overflowWrap: 'anywhere' } } }}
              />
            </ListItemButton>
          ))}
        </List>
      )}
      {found.length > LISTED && (
        <Typography variant="body2" color="text.secondary">
          {t('app.doc.fill.more', { shown: String(LISTED), total: found.length.toLocaleString(tr.locale) })}
        </Typography>
      )}
      <Box>
        <Button
          variant="text"
          onClick={() => setStep('columns')}
          sx={{ minHeight: 44, px: 1, ml: -1 }}
          data-fill-change=""
        >
          {t('app.doc.fill.change')}
        </Button>
      </Box>
    </Stack>
  );

  const valueLine = (f: FillField, v: FieldValue | undefined): string => {
    if (!v) return t('app.doc.fill.notInFile');
    if (v.ok) {
      const sealed = isWeight(f) ? sealedWords(v.sealed, 'weight', tr.lang) : v.sealed.toLocaleString(tr.locale);
      const how = v.counted
        ? tr.tp('app.doc.fill.counted', v.rows)
        : v.rows > 1
          ? tr.tp('app.doc.fill.added', v.rows)
          : v.cell !== undefined && v.cell !== v.text
            ? t('app.doc.fill.inFile', { v: v.cell })
            : '';
      return how ? `${sealed} · ${how}` : sealed;
    }
    if (v.problem === 'empty') return t('app.doc.fill.p.empty');
    if (v.problem === 'noUnit') return t('app.doc.fill.p.noUnit', { v: v.cell ?? '' });
    if (v.problem === 'cut') return t('app.doc.fill.p.cut');
    if (v.problem === 'notWhole') return t('app.doc.fill.p.notWhole', { v: v.cell ?? '' });
    if (v.problem === 'format' || v.problem === 'places' || !isWeight(f))
      return t('app.doc.fill.p.notNumber', { v: v.cell ?? '' });
    const q =
      v.problem === 'ambiguous'
        ? ({ ok: false, problem: 'ambiguous', a: v.a ?? '', b: v.b ?? '' } as const)
        : v.problem === 'unit'
          ? ({ ok: false, problem: 'unit', u: v.u ?? '' } as const)
          : ({ ok: false, problem: v.problem } as const);
    return `${quantityWords(q, 'weight', v.cell ?? '', tr)}${tr.lang === 'ja' ? '' : ' '}${t('app.doc.fill.p.left')}`;
  };

  const checkStep = (e: Entry) => (
    <Stack spacing={1.5} data-fill-step="check">
      {/* The file's way of writing numbers, as answered (perhaps for an earlier file with the same
          columns): said, with a way to change it, since the same columns can come the other way. */}
      {sheet && mapping.style && needsStyle(sheet, mapping) && (
        <Box data-fill-style-used={mapping.style}>
          <Typography variant="body2" color="text.secondary">
            {t(`app.doc.fill.styleUsed.${mapping.style}`)}
          </Typography>
          <Button
            variant="text"
            onClick={() => setStep('columns')}
            sx={{ minHeight: 44, px: 1, ml: -1 }}
            data-fill-style-change=""
          >
            {t('app.doc.fill.styleChange')}
          </Button>
        </Box>
      )}
      {sheet?.moreRows && (
        <Alert severity="warning" variant="outlined" data-fill-cut="">
          {t('app.doc.fill.cut', { n: sheet.rows.length.toLocaleString(tr.locale) })}
        </Alert>
      )}
      <Typography variant="subtitle2" component="p" sx={{ overflowWrap: 'anywhere' }} data-fill-picked="">
        {e.name ?? t('app.doc.fill.row', { line: String(e.line) })}
      </Typography>
      <Box component="dl" sx={{ m: 0 }}>
        {FIELDS_OF[kind].map((f) => {
          const v = values[f];
          return (
            <Box key={f} sx={{ mb: 1 }} data-fill-value={f} data-fill-ok={v?.ok ? 'yes' : 'no'}>
              <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
                {t(`app.doc.slot.${FIELD_SLOT[f]}`)}
              </Typography>
              <Typography
                component="dd"
                variant="body2"
                color={v && !v.ok ? 'warning.main' : v ? 'text.primary' : 'text.secondary'}
                sx={{ m: 0, overflowWrap: 'anywhere' }}
              >
                {valueLine(f, v)}
              </Typography>
            </Box>
          );
        })}
      </Box>
      <Box data-fill-add-file="">
        <FormControlLabel
          control={
            <Checkbox
              checked={addFile}
              onChange={(ev) => setAddFile(ev.target.checked)}
              slotProps={{ input: { 'aria-describedby': `${inputId}-add-file` } }}
            />
          }
          label={t('app.doc.fill.addFile')}
        />
        <Typography id={`${inputId}-add-file`} variant="body2" color="text.secondary" sx={{ pl: 4 }}>
          {t('app.doc.fill.addFileWarn')}
        </Typography>
      </Box>
    </Stack>
  );

  const ready = sheet ? isComplete(sheet, mapping, kind) : false;

  return (
    <Box data-fill-from-file="">
      <Button
        variant="text"
        component="label"
        htmlFor={inputId}
        disabled={disabled || !!reading}
        startIcon={<UploadFileIcon fontSize="small" />}
        sx={{ minHeight: 44, px: 1, ml: -1 }}
        data-fill-link=""
      >
        {t('app.doc.fill.link')}
        <input
          id={inputId}
          type="file"
          hidden
          accept=".csv,.tsv,.txt,.xlsx,text/csv,text/tab-separated-values,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={(e) => {
            void pickFile(e.target.files?.[0]);
            e.target.value = '';
          }}
          data-fill-input=""
        />
      </Button>
      {reading && (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: 0.5 }}>
          <CircularProgress size={16} />
          <Typography variant="body2">{t('app.doc.fill.reading', { name: shown(reading) })}</Typography>
        </Stack>
      )}
      {problem && (
        <Alert
          severity="warning"
          variant="outlined"
          sx={{ mt: 1 }}
          onClose={() => setProblem(undefined)}
          data-fill-problem=""
        >
          {problem}
        </Alert>
      )}
      <Dialog
        open={!!sheet && !!file}
        onClose={close}
        fullScreen={phone}
        fullWidth
        maxWidth="sm"
        aria-labelledby={`${inputId}-title`}
        data-fill-dialog=""
      >
        <DialogTitle id={`${inputId}-title`} sx={{ overflowWrap: 'anywhere' }}>
          {step === 'columns'
            ? t('app.doc.fill.title.columns')
            : step === 'rows'
              ? t(`app.doc.fill.title.rows.${kind}`)
              : t('app.doc.fill.title.check')}
          <Typography variant="body2" color="text.secondary" component="span" sx={{ display: 'block' }}>
            {t('app.doc.fill.onDevice', { name: file ? shown(file.name) : '' })}
          </Typography>
        </DialogTitle>
        <DialogContent dividers>
          {sheet && step === 'columns' && columnsStep(sheet)}
          {sheet && step === 'rows' && rowsStep(sheet)}
          {sheet && step === 'check' && entry && checkStep(entry)}
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
          <Button onClick={close} sx={{ minHeight: 44 }} data-fill-cancel="">
            {t('app.doc.fill.cancel')}
          </Button>
          {step === 'check' && (
            <Button onClick={() => setStep('rows')} sx={{ minHeight: 44 }} data-fill-back="">
              {t('app.doc.fill.back')}
            </Button>
          )}
          {step === 'columns' && (
            <Button
              variant="contained"
              disabled={!ready}
              onClick={() => {
                if (sheet) rememberFill(sheet, mapping, kind);
                setRemembered(false);
                setStep('rows');
              }}
              sx={{ minHeight: 44 }}
              data-fill-next=""
            >
              {t('app.doc.fill.next')}
            </Button>
          )}
          {step === 'check' && (
            <Button variant="contained" disabled={!anyOk} onClick={fill} sx={{ minHeight: 44 }} data-fill-go="">
              {t('app.doc.fill.go')}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
};

/** The line under the numbers once they were filled from a file. */
export const FilledLine: React.FC<{ name: string }> = ({ name }) => {
  const { t } = useT();
  return (
    <Typography variant="body2" color="text.secondary" sx={{ mt: 1, overflowWrap: 'anywhere' }} data-fill-filled="">
      {t('app.doc.fill.filled', { name })}
    </Typography>
  );
};
