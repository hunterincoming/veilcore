// A lot sheet (ficha de lote) for one harvest lot (/record/:id/lot-sheet; veilcore/lot-sheet.ts):
// what the holder recorded about the lot, laid out after the model for hemp licensees in Res.
// ARICCAME 69/2026, Anexo V art. 12 (for an association it is a practical aid; docs/argentina-rules.md), with each linked record's check link, QR code and date on Midnight. Reached
// from the lot's own page ("Print a lot sheet", ChainView.tsx).
//
// It reuses the pack for the authority's paper (PackDocument.tsx): the same A4 page, print rules
// and proof blocks. What is typed here (the licensee's name, tax ID and the people responsible)
// stays in this page's state: printed, never saved, never sent. Making the sheet looks up each
// record's date by its proof code (authority-pack-gather.ts gatherFacts), given the records only.
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  GlobalStyles,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { AppHeader } from '../AppHeader';
import { useT } from '../../i18n/app';
import type { Translator } from '../../i18n/translate';
import type { AppKey } from '../../i18n/app/en';
import { LANGUAGE_CODES, type Lang } from '../../config/languages';
import { CANONICAL_ORIGIN } from '../../config/network';
import { isKeptOnDeviceOnly, useRecords, useRecordsLoaded, type StrainRecord } from '../../veilcore/records';
import { packDay, packMoment, plainCheckLink, type PackFacts, type PackItem } from '../../veilcore/authority-pack';
import { latestVersionOf } from '../../veilcore/latest-version';
import { documentKindOf } from '../../veilcore/document-kind';
import { lotIdOf } from '../../veilcore/lot-id';
import { discardCountMissing, lotSheetOf, sheetItems, sheetRecords, type LotSheet } from '../../veilcore/lot-sheet';
import { PACK_PRINT_STYLES, PACK_SX, ProofBlock, packNum, pageCss } from './PackDocument';
import { LANG_NAMES, usePackT } from './AuthorityPackPage';
import { plantingMaterialWords, productFormWords, seen } from '../document/DocumentParts';
import { errorReason } from '../../i18n/error-words';

/** What is typed for the top of the sheet (Anexo V arts. 12.1 to 12.5): printed, never saved or sent. */
export type SheetWho = {
  readonly company: string;
  readonly taxId: string;
  readonly legal: string;
  readonly technical: string;
  readonly contact: string;
};
const WHO_FIELDS: readonly (keyof SheetWho)[] = ['company', 'taxId', 'legal', 'technical', 'contact'];

const SHEET_SX = {
  ...PACK_SX,
  '& table.items': { tableLayout: 'auto' },
  '& table.items th[scope=row]': { whiteSpace: 'nowrap', width: '3.2em', color: '#4b4f57', fontWeight: 400 },
  '& table.items td.label': { fontWeight: 600, overflowWrap: 'normal', hyphens: 'auto' },
  '@media (min-width: 601px)': { '& table.items td.label': { width: '36%' } },
  '& .value-line': { display: 'block' },
  // A phone: the item's number and name on one line, what was recorded under it.
  '@media (max-width: 600px)': {
    ...PACK_SX['@media (max-width: 600px)'],
    '& table.items, & table.items tbody': { display: 'block', width: '100%' },
    '& table.items tr': {
      display: 'grid',
      gridTemplateColumns: '3.2em 1fr',
      borderTop: '1px solid #c9ccd2',
      py: 0.5,
    },
    '& table.items th, & table.items td': { display: 'block', borderTop: 0, p: '2px 0', width: 'auto' },
    '& table.items td:last-child': { gridColumn: '2' },
  },
} as const;

/** A line to fill in by hand on paper; on screen, a plain note that it is not in the records. */
const ByHand: React.FC<{ tr: Translator }> = ({ tr }) => (
  <>
    <span data-no-print="" className="muted" data-by-hand="">
      {tr.t('app.lotsheet.doc.byHand')}
    </span>
    <span className="print-only" aria-hidden="true">
      ______________________________
    </span>
  </>
);

const nameOf = (r: StrainRecord): string => seen(r.strainName) || r.id;
const batchTitle = (r: StrainRecord, tr: Translator) =>
  tr.t('app.doc.chain.titleFor.grow-batch', { id: seen(r.refId ?? '') || nameOf(r) });

/** The sheet's lines, item by item (Anexo V art. 12): each the values recorded, or none. */
export const sheetLines = (s: LotSheet, who: SheetWho, tr: Translator): [number, string[]][] => {
  const v = (x: string | undefined) => (x ? [x] : []);
  const many = s.batches.length > 1;
  const perBatch = (r: StrainRecord, x: string) => (many ? `${batchTitle(r, tr)}: ${x}` : x);
  const onBatch = (r: StrainRecord) => tr.t('app.lotsheet.doc.onBatch', { batch: batchTitle(r, tr) });
  const site = s.facts.site
    ? seen(s.facts.site)
    : s.batches.find((b) => b.facts.site)
      ? (() => {
          const b = s.batches.find((x) => x.facts.site)!;
          return `${seen(b.facts.site!)} (${onBatch(b.record)})`;
        })()
      : undefined;
  const variety = s.variety
    ? s.variety.from === 'lot'
      ? seen(s.variety.value)
      : s.variety.from === 'batch'
        ? `${seen(s.variety.value)} (${onBatch(s.batches.find((b) => b.facts.variety)!.record)})`
        : `${seen(s.variety.value)} (${tr.t('app.lotsheet.doc.fromSource')})`
    : undefined;
  const g = (n: number) => packNum(n, tr);
  return [
    [1, v(who.company.trim())],
    [2, v(who.taxId.trim())],
    [3, v(who.legal.trim())],
    [4, v(who.technical.trim())],
    [5, v(who.contact.trim())],
    [6, s.license ? [`${seen(s.license.value)}${s.license.batch ? ` (${onBatch(s.license.batch)})` : ''}`] : []],
    [
      7,
      [
        seen(s.lotId),
        ...(s.facts.combinedFrom ? [tr.t('app.lotsheet.doc.combinedFrom', { lots: seen(s.facts.combinedFrom) })] : []),
        ...(s.facts.splitFrom ? [tr.t('app.lotsheet.doc.splitFrom', { lot: seen(s.facts.splitFrom) })] : []),
        // A lot of origin received from another holder: its sender's own record, by its ID.
        ...s.originals.map(({ received, original }) =>
          tr.t('app.lotsheet.doc.receivedLot', { lot: seen(lotIdOf(received)), id: original.id }),
        ),
      ],
    ],
    [8, v(site)],
    [9, []],
    [10, v(variety)],
    [
      11,
      s.batches.flatMap(({ record, facts: d }) =>
        [
          d.material && tr.t('app.pack.doc.material', { material: plantingMaterialWords(d.material, tr) }),
          d.materialFrom && tr.t('app.pack.doc.materialFrom', { from: seen(d.materialFrom) }),
          d.materialLot && tr.t('app.pack.doc.materialLot', { lot: seen(d.materialLot) }),
        ]
          .filter((x): x is string => !!x)
          .map((x) => perBatch(record, x)),
      ),
    ],
    [
      12,
      [
        ...s.batches.flatMap(({ record, facts: d }) =>
          d.planted ? [perBatch(record, packDay(d.planted, tr.lang))] : [],
        ),
        // A grow batch replaced by a correction whose latest version can't be found here: its date isn't printed.
        ...s.missing
          .filter((m) => m.replaced && m.kind === 'grow-batch')
          .map((m) => tr.t('app.lotsheet.doc.replacedPlanted', { name: seen(m.name), id: m.id })),
      ],
    ],
    [13, s.facts.harvested ? [packDay(s.facts.harvested, tr.lang)] : []],
    [14, s.numbers.plants !== undefined ? [g(s.numbers.plants)] : []],
    [
      15,
      [
        ...(s.plantsDiscarded !== undefined ? [tr.t('app.lotsheet.doc.discarded', { n: g(s.plantsDiscarded) })] : []),
        ...s.discards.map((r) => tr.t('app.lotsheet.doc.recordLine', { name: nameOf(r), id: r.id })),
        ...s.batchDiscards.flatMap(({ batch, discards, plants }) => [
          ...(plants !== undefined
            ? [
                tr.t('app.lotsheet.doc.discardedBatch', {
                  batch: seen(batch.refId ?? '') || nameOf(batch),
                  n: g(plants),
                }),
              ]
            : []),
          ...discards.map(
            (r) => `${tr.t('app.lotsheet.doc.recordLine', { name: nameOf(r), id: r.id })} (${onBatch(batch)})`,
          ),
        ]),
        ...(s.batchDiscards.length ? [tr.t('app.lotsheet.doc.discardedBatchNote')] : []),
      ],
    ],
    [
      16,
      [
        ...(s.numbers.wetGrams !== undefined ? [tr.t('app.lotsheet.doc.wet', { g: g(s.numbers.wetGrams) })] : []),
        ...(s.numbers.dryGrams !== undefined ? [tr.t('app.lotsheet.doc.dry', { g: g(s.numbers.dryGrams) })] : []),
      ],
    ],
    [17, []],
    [18, s.reports.map((r) => tr.t('app.lotsheet.doc.recordLine', { name: nameOf(r), id: r.id }))],
    [19, s.transfers.map((r) => tr.t('app.lotsheet.doc.recordLine', { name: nameOf(r), id: r.id }))],
    [20, []],
    [21, s.facts.productForm ? [tr.t('app.pack.doc.form', { form: productFormWords(s.facts.productForm, tr) })] : []],
  ];
};

export const LotSheetDocument: React.FC<{
  sheet: LotSheet;
  items: readonly PackItem[];
  who: SheetWho;
  madeAt: Date;
  tr: Translator;
}> = ({ sheet, items, who, madeAt, tr }) => {
  const lines = sheetLines(sheet, who, tr);
  const lotWords = tr.t('app.lotsheet.doc.lot', { id: seen(sheet.lotId) });
  const row = ([n, values]: [number, string[]]) => (
    <tr key={n} data-sheet-item={`12.${n}`} data-sheet-empty={values.length ? undefined : ''}>
      <th scope="row">12.{n}</th>
      <td className="label">{tr.t(`app.lotsheet.i.${n}` as AppKey)}</td>
      <td>
        {values.length ? (
          values.map((x, i) => (
            <span key={i} className="value-line">
              {x}
            </span>
          ))
        ) : (
          <ByHand tr={tr} />
        )}
        {/* Discards are recorded, but none gives a number of plants: the count is still to write by hand. */}
        {n === 15 && discardCountMissing(sheet) && (
          <span className="value-line" data-discard-count-by-hand="">
            {tr.t('app.lotsheet.doc.discardCount')} <ByHand tr={tr} />
          </span>
        )}
      </td>
    </tr>
  );
  return (
    <Box
      component="article"
      sx={SHEET_SX}
      data-authority-pack=""
      data-lot-sheet={sheet.lot.id}
      data-pack-lang={tr.lang}
    >
      <style data-pack-page="">
        {pageCss(
          `${tr.t('app.lotsheet.doc.title')} · ${lotWords}`,
          tr.t('app.pack.doc.pageOf', { page: '\u0001', pages: '\u0002' }),
        )}
      </style>
      <header>
        <h1>{tr.t('app.lotsheet.doc.title')}</h1>
        <p className="muted" data-lot-sheet-lot="">
          {lotWords}
        </p>
        <p className="not-form" data-lot-sheet-statement="">
          {tr.t('app.lotsheet.doc.statement')}
        </p>
        <p className="small" data-lot-sheet-rule="">
          {tr.t('app.lotsheet.doc.rule')}
        </p>
        <p className="small muted">{tr.t('app.lotsheet.doc.made', { at: packMoment(madeAt, tr) ?? '' })}</p>
      </header>

      <section data-lot-sheet-section="who">
        <h2>{tr.t('app.lotsheet.doc.who')}</h2>
        <table className="items">
          <tbody>{lines.slice(0, 5).map(row)}</tbody>
        </table>
      </section>

      <section data-lot-sheet-section="lot">
        <h2>{tr.t('app.lotsheet.doc.data')}</h2>
        <p className="small muted">{tr.t('app.lotsheet.doc.dataHelp')}</p>
        <table className="items">
          <tbody>{lines.slice(5).map(row)}</tbody>
        </table>
        {sheet.missing.map((m) => (
          <p
            key={m.id}
            className="small"
            data-lot-sheet-missing={m.id}
            {...(m.replaced ? { 'data-lot-sheet-replaced': '' } : {})}
          >
            {tr.t(m.replaced ? 'app.lotsheet.doc.replaced' : 'app.lotsheet.doc.missing', {
              name: seen(m.name),
              id: m.id,
            })}
          </p>
        ))}
      </section>

      <section data-lot-sheet-section="records">
        <h2>{tr.t('app.lotsheet.doc.records')}</h2>
        <p className="small muted">{tr.t('app.pack.doc.proofsHelp')}</p>
        {items.map((i) => (
          <ProofBlock key={i.record.id} item={i} tr={tr} onPaper sheet />
        ))}
      </section>

      <footer className="pack-footer" data-pack-footer="">
        <p data-lot-sheet-not="">{tr.t('app.lotsheet.doc.not')}</p>
      </footer>
    </Box>
  );
};

/** The look-ups, loaded only when the sheet is made: each record's date and its plain check link. */
const gather = async (records: readonly StrainRecord[], lang: Lang): Promise<PackFacts> => {
  const [{ gatherFacts }, { recordProof }, { lookUpAnchor }] = await Promise.all([
    import('../../veilcore/authority-pack-gather'),
    import('../verify/useAnchorCheck'),
    import('../../veilcore/chain/anchor-lookup'),
  ]);
  return gatherFacts(records, new Set(), {
    proof: (fp) => recordProof(fp),
    anchor: (proof) => lookUpAnchor(proof),
    deviceOnly: (r) => isKeptOnDeviceOnly(r),
    // The record ID and proof code only: nothing sealed goes after the # (as the pack's default).
    link: (r) => plainCheckLink(CANONICAL_ORIGIN, r, lang),
  });
};

export const LotSheetPage: React.FC = () => {
  const tr = useT();
  const { t } = tr;
  const { id = '' } = useParams();
  const records = useRecords();
  const loaded = useRecordsLoaded();
  const lot = records.find((r) => r.id === id);
  const sheet = useMemo(() => (lot ? lotSheetOf(lot, records) : undefined), [lot, records]);
  // A harvest lot replaced by a correction (opened by its old address): no sheet of this version, which
  // would read as current; its latest version's sheet instead, when that version is held here.
  const replacedBy = useMemo(
    () =>
      lot?.supersededBy && documentKindOf(lot) === 'harvest-lot'
        ? (latestVersionOf(records)(lot.id) ?? null)
        : undefined,
    [lot, records],
  );
  const [who, setWho] = useState<SheetWho>({ company: '', taxId: '', legal: '', technical: '', contact: '' });
  const [lang, setLang] = useState<Lang>('es');
  const packT = usePackT(lang);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [made, setMade] = useState<{ items: PackItem[]; at: Date }>();

  // The PDF's file name is the page's title.
  useEffect(() => {
    if (!made || !sheet || !packT) return;
    const before = document.title;
    document.title = `${packT.t('app.lotsheet.doc.title')} ${sheet.lotId}`;
    return () => {
      document.title = before;
    };
  }, [made, sheet, packT]);

  const make = async () => {
    if (!sheet || !packT || busy) return;
    setBusy(true);
    setError(undefined);
    setMade(undefined);
    try {
      const facts = await gather(sheetRecords(sheet), lang);
      setMade({ items: sheetItems(sheet, facts, lang), at: new Date() });
    } catch (e) {
      setError(t('app.lotsheet.form.failed', { reason: errorReason(e, tr) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 820, mx: 'auto' }} data-authority-pack-page="" data-lot-sheet-page="">
      <GlobalStyles styles={PACK_PRINT_STYLES} />
      <Box data-no-print="">
        <AppHeader />
        <Button
          component={RouterLink}
          to={`/record/${encodeURIComponent(id)}`}
          startIcon={<ArrowBackIcon />}
          sx={{ mb: 1.5, ml: -1.5, minHeight: 44, px: 1.5 }}
        >
          {t('app.lotsheet.back')}
        </Button>
        <Stack spacing={2.5}>
          <Box>
            <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
              {t('app.lotsheet.title')}
            </Typography>
            <Typography variant="body1" color="text.secondary">
              {t('app.lotsheet.intro')}
            </Typography>
          </Box>
          {!sheet && !loaded && <LinearProgress />}
          {replacedBy !== undefined && (
            <Alert severity="warning" variant="outlined" data-lot-sheet-replaced={replacedBy?.id ?? ''}>
              {t(replacedBy ? 'app.lotsheet.replaced' : 'app.lotsheet.replacedNotHere')}
              {replacedBy && (
                <Box sx={{ mt: 1.5 }}>
                  <Button
                    component={RouterLink}
                    to={`/record/${encodeURIComponent(replacedBy.id)}/lot-sheet`}
                    variant="outlined"
                    sx={{ minHeight: 44 }}
                    data-lot-sheet-latest=""
                  >
                    {t('app.lotsheet.replacedOpen')}
                  </Button>
                </Box>
              )}
            </Alert>
          )}
          {!sheet && loaded && replacedBy === undefined && (
            <Alert severity="info" variant="outlined" data-lot-sheet-none="">
              {t('app.lotsheet.notLot')}
            </Alert>
          )}
          {sheet && (
            <Paper sx={{ p: { xs: 2.5, md: 3 } }} data-lot-sheet-form="">
              <Stack spacing={2}>
                <Box>
                  <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 700 }}>
                    {t('app.lotsheet.form.who')}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t('app.lotsheet.form.whoHelp')}
                  </Typography>
                </Box>
                {WHO_FIELDS.map((k, i) => (
                  <TextField
                    key={k}
                    label={t(`app.lotsheet.i.${i + 1}` as AppKey)}
                    value={who[k]}
                    onChange={(e) => {
                      setWho({ ...who, [k]: e.target.value.slice(0, 200) });
                      setMade(undefined);
                    }}
                    // Never kept by the browser either: no autofill history for these boxes.
                    slotProps={{ htmlInput: { autoComplete: 'off', [`data-lot-sheet-${k}`]: '' } }}
                    fullWidth
                  />
                ))}
                <TextField
                  select
                  label={t('app.lotsheet.form.lang')}
                  value={lang}
                  onChange={(e) => {
                    setLang(e.target.value as Lang);
                    setMade(undefined);
                  }}
                  slotProps={{ htmlInput: { 'data-lot-sheet-lang': '' } }}
                  fullWidth
                >
                  {(['es', ...LANGUAGE_CODES.filter((l) => l !== 'es')] as Lang[]).map((l) => (
                    <MenuItem key={l} value={l} lang={l}>
                      {LANG_NAMES[l]}
                    </MenuItem>
                  ))}
                </TextField>
                <Button
                  variant="contained"
                  size="large"
                  onClick={() => void make()}
                  disabled={!packT || busy}
                  sx={{ py: 1.4 }}
                  data-lot-sheet-make=""
                >
                  {t('app.lotsheet.form.make')}
                </Button>
                {busy && (
                  <Box role="status">
                    <Typography variant="body2" sx={{ mb: 0.5 }}>
                      {t('app.pack.form.making')}
                    </Typography>
                    <LinearProgress />
                  </Box>
                )}
                {error && (
                  <Alert severity="error" variant="outlined">
                    {error}
                  </Alert>
                )}
              </Stack>
            </Paper>
          )}
          {made && (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
              <Button variant="contained" onClick={() => window.print()} sx={{ minHeight: 44 }} data-lot-sheet-print="">
                {t('app.pack.form.print')}
              </Button>
              <Typography variant="body2" color="text.secondary">
                {t('app.pack.form.printHelp')}
              </Typography>
            </Stack>
          )}
        </Stack>
      </Box>
      {made && sheet && packT && (
        <Box sx={{ mt: 2.5 }} lang={lang}>
          <LotSheetDocument sheet={sheet} items={made.items} who={who} madeAt={made.at} tr={packT} />
        </Box>
      )}
    </Box>
  );
};
