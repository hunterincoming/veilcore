// The pack for the authority as a page (veilcore/authority-pack.ts): what prints, laid out for
// A4. Plain document markup, no app widgets, so the browser's PDF reads like a document: the
// parts in the order the rules list them, then the files to attach, the footer and the signature
// lines. Nothing about what is missing prints (legal review, 3 Dec 2026, F-B1, and its re-review):
// the list of gaps, a lot with no report, a variety with no number, a figure not given are all
// marked data-no-print (`Screen`), shown in the preview and left off the paper: the association
// signs and sends this, and its own gaps on paper would read as an admission. Everything is in the pack's language (`tr`), which may not be the screen's.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Box } from '@mui/material';
import { QRCodeSVG } from 'qrcode.react';
import type { Translator } from '../../i18n/translate';
import type { AppKey } from '../../i18n/app/en';
import {
  dateLineItems,
  gapWords,
  packDay,
  packDayOf,
  packMoment,
  periodTotals,
  plainCheckLink,
  printable,
  registrationStateOf,
  sealedValue,
  GROW_BATCH_SCHEMA,
  HARVEST_LOT_SCHEMA,
  type AuthorityPack,
  type Sealed,
  type Total,
  type PackItem,
  type ReportLine,
} from '../../veilcore/authority-pack';
import { isKeptOnDeviceOnly, type StrainRecord } from '../../veilcore/records';
import { documentKindOf } from '../../veilcore/document-kind';
import { parseChainDetails } from '../../veilcore/chain-details';
import {
  DISCARD_SCHEMA,
  WEIGHT_HOW_KEY,
  isDiscardRecord,
  parseDiscardDetails,
  type WeightHow,
} from '../../veilcore/discard';
import { discardMaterialWords, plantingMaterialWords, productFormWords, seen } from '../document/DocumentParts';
import { CODE_FONT } from '../../config/theme';

/** A string as a CSS string literal: quotes, backslashes, line breaks and "<" escaped. */
export const cssString = (v: string): string =>
  `"${v
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/</g, '\\3C ')
    .replace(/[\n\r\u2028\u2029]+/g, ' ')}"`;

/**
 * The page on A4, and a running footer on every printed page (CSS margin boxes): the association
 * and the period on the left, "page X of Y" on the right, in the pack's language. Made per pack,
 * since it carries what the officer typed (escaped as a CSS string, never as markup).
 */
export const pageCss = (left: string, pageOf: string): string => {
  const [before = '', rest = ''] = pageOf.split('\u0001');
  const [middle = '', after = ''] = rest.split('\u0002');
  const right = [
    before && cssString(before),
    'counter(page)',
    middle && cssString(middle),
    'counter(pages)',
    after && cssString(after),
  ]
    .filter(Boolean)
    .join(' ');
  const box =
    'font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; font-size: 7.5pt; color: #4b4f57;';
  return `@page { size: A4; margin: 14mm 12mm 17mm; @bottom-left { content: ${cssString(left)}; ${box} } @bottom-right { content: ${right}; ${box} } }`;
};

/**
 * In print, only the pack: the site's header and footer, the form, and Ask's button are left out,
 * on A4 with plain margins. Rows and record blocks don't break across pages.
 */
export const PACK_PRINT_STYLES = {
  '@media print': {
    'header[data-site-header], footer:not(.pack-footer), [data-no-print], .MuiFab-root': { display: 'none !important' },
    // The app's cream page colour would show round the pack's edge: everything prints on white.
    'html, body, #root, #root > div, main': { background: '#fff !important' },
    main: { padding: '0 !important', margin: '0 !important', maxWidth: 'none !important' },
    '[data-authority-pack-page]': { maxWidth: 'none !important' },
    // Check links in black on paper, like the rest of the text.
    '[data-authority-pack] a': { color: '#000 !important' },
    // Shown only on paper: a blank to complete by hand.
    '[data-authority-pack] .print-only': { display: 'inline !important' },
    // Warnings print in black: a grey or black-and-white printer, and no colour that reads as alarm.
    '[data-authority-pack] .flag, [data-authority-pack] .warn-line, [data-authority-pack] .warn-line strong': {
      color: '#000 !important',
      borderColor: '#000 !important',
    },
    '[data-authority-pack]': {
      border: '0 !important',
      padding: '0 !important',
      margin: '0 !important',
      fontSize: '9pt !important',
      boxShadow: 'none !important',
      borderRadius: '0 !important',
      background: 'transparent !important',
    },
  },
} as const;

const INK = '#16181d';
const MUTED = '#4b4f57';
const LINE = '#c9ccd2';
const WARN = '#8a3b00';
const WARN_BG = '#fff4e5';

/** The pack's look; a lot sheet (LotSheetPage.tsx) uses it too. */
export const PACK_SX = {
  color: INK,
  bgcolor: '#fff',
  border: `1px solid ${LINE}`,
  borderRadius: 1,
  p: { xs: 2, sm: 4 },
  fontSize: { xs: '13px', sm: '13.5px' },
  lineHeight: 1.45,
  overflowWrap: 'anywhere',
  '& h1': { fontSize: '1.5em', m: 0, lineHeight: 1.2 },
  '& h2': {
    fontSize: '1.12em',
    mt: 3,
    mb: 0.75,
    pb: 0.25,
    borderBottom: `1.5px solid ${INK}`,
    breakAfter: 'avoid',
  },
  '& h3': { fontSize: '1em', mt: 1.5, mb: 0.5, breakAfter: 'avoid' },
  '& p': { my: 0.5 },
  '& .muted': { color: MUTED },
  '& .small': { fontSize: '0.86em' },
  '& .mono': { fontFamily: CODE_FONT, fontSize: '0.84em' },
  // A record ID wraps anywhere rather than leaving "VEIL-" alone on a line.
  '& .id': {
    fontFamily: CODE_FONT,
    fontSize: '0.8em',
    wordBreak: 'break-all',
    color: MUTED,
  },
  '& .meta': { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 0.25, mt: 1.5 },
  '& .gaps': {
    border: `2px solid ${WARN}`,
    bgcolor: WARN_BG,
    borderRadius: 1,
    p: 1.5,
    mt: 2,
    breakInside: 'avoid',
    '& h2': { mt: 0, borderBottom: 0, color: WARN },
    '& ul': { m: 0, pl: 2.5 },
    '& li': { my: 0.25 },
    '&[data-pack-gaps="none"]': { borderColor: LINE, bgcolor: '#f4f6f4', '& h2': { color: INK } },
  },
  '& table': { width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', my: 1 },
  '& th, & td': { textAlign: 'left', verticalAlign: 'top', p: '5px 6px', borderTop: `1px solid ${LINE}` },
  '& th': { color: MUTED, fontWeight: 600, fontSize: '0.86em' },
  '& tr': { breakInside: 'avoid' },
  '& .figure': { fontSize: '1.6em', fontWeight: 700, lineHeight: 1.1 },
  '& .figures': { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, my: 1 },
  '& .block': { borderTop: `1px solid ${LINE}`, py: 1, breakInside: 'avoid' },
  '& .missing': { color: WARN, fontWeight: 700 },
  // The still-testing line under a record's date: not colour alone, so it survives a grey print.
  '& .warn-line': {
    color: WARN,
    fontWeight: 700,
    border: `1.5px solid ${WARN}`,
    borderRadius: '3px',
    padding: '2px 6px',
    my: 0.5,
    listStyle: 'none',
    marginLeft: '-1.2em',
  },
  // A record's proof block: its lines, and its QR code on the right.
  '& .proof': { display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 1.5, alignItems: 'start' },
  '& .qr': { background: '#fff', lineHeight: 0, '& svg': { width: '24mm', height: '24mm' } },
  // A full check link, never cut: it wraps anywhere.
  '& .link': { fontFamily: CODE_FONT, fontSize: '0.78em', wordBreak: 'break-all' },
  // A date on the network later than the document date: bold and boxed, so a grey print shows it.
  '& .flag': {
    color: WARN,
    fontWeight: 700,
    border: `1.5px solid ${WARN}`,
    borderRadius: '3px',
    padding: '1px 5px',
    display: 'inline-block',
    my: 0.25,
  },
  '& .lot': { borderLeft: `3px solid ${LINE}`, pl: 1.5, my: 1, breakInside: 'avoid' },
  '& .flag-plain': { color: MUTED, fontStyle: 'italic' },
  '& a': { color: '#0b4fa8' },
  '& .print-only': { display: 'none' },
  '& .sign': {
    display: 'grid',
    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
    columnGap: 4,
    rowGap: 5,
    mt: 5,
    breakInside: 'avoid',
  },
  '& .sign div': { borderTop: `1px solid ${INK}`, pt: 0.5, fontSize: '0.86em', color: MUTED },
  '& .not-form': { fontWeight: 700, mt: 0.5 },
  '& footer.pack-footer': { mt: 3, pt: 1, borderTop: `1px solid ${LINE}`, fontSize: '0.9em', breakInside: 'avoid' },
  // A phone: the production table's rows become stacked blocks, each value under its label.
  '@media (max-width: 600px)': {
    '& table.rows thead, & table.rows colgroup': { display: 'none' },
    '& table.rows, & table.rows tbody': { display: 'block', width: '100%' },
    '& table.rows tr, & table.rows td': { display: 'block', width: 'auto' },
    '& table.rows tr': { borderTop: `1.5px solid ${LINE}`, py: 0.5 },
    '& table.rows td': { borderTop: 0, p: '2px 0' },
    '& table.rows td::before': { content: 'attr(data-label)', display: 'block', color: MUTED, fontSize: '0.8em' },
  },
} as const;
const sx = PACK_SX;

const nameOf = (r: StrainRecord): string => r.strainName || r.id;

/** A figure as the pack prints it: 1.379 in a Spanish pack (Argentina groups thousands from 1.000). */
export const packNum = (n: number, tr: Translator): string =>
  tr.lang === 'es' ? new Intl.NumberFormat('es-AR').format(n) : tr.num(n);

/** The site a check link is on, as a person types it: its host (veilcore.org). */
const siteOf = (href: string): string => {
  try {
    return new URL(href).host;
  } catch {
    return 'veilcore.org';
  }
};

/** The origin a check link is on (https://veilcore.org), for the record's QR code. */
const originOf = (href: string): string | undefined => {
  try {
    return new URL(href).origin;
  } catch {
    return undefined;
  }
};

/** Only on screen: in the preview, never on paper (PACK_PRINT_STYLES hides data-no-print). */
const Screen: React.FC<{ children: React.ReactNode; as?: 'span' | 'p'; className?: string }> = ({
  children,
  as = 'span',
  className,
}) => React.createElement(as, { 'data-no-print': '', ...(className ? { className } : {}) }, children);

/**
 * The document date, and the date on Midnight beside it, in the pack's language. `sheet`: on a
 * lot sheet (LotSheetPage.tsx), where the holder, not an association, gave a plant's date.
 */
export const dateWords = (
  item: PackItem,
  tr: Translator,
  sheet = false,
): { written: string; net: string; flag?: string } => {
  const at = item.net ? packMoment(item.net.at, tr) : undefined;
  const given = sheet ? 'app.lotsheet.doc.dateGiven' : 'app.pack.doc.dateGiven';
  return {
    // A plant or strain record's date is the one the association gave; a batch's or lot's is its document's.
    written: tr.t(item.role === 'source' ? given : 'app.pack.doc.dateWritten', {
      date: packDay(item.day, tr.lang),
    }),
    net: at
      ? tr.t(item.net?.checked ? 'app.pack.doc.dateNet' : 'app.pack.doc.dateNetReported', { date: at })
      : tr.t(item.netFailed ? 'app.pack.doc.dateNetFailed' : 'app.pack.doc.dateNetNone'),
    ...(item.flag && at
      ? {
          flag: tr.t(
            item.flag === 'afterPeriod'
              ? 'app.pack.doc.netAfterPeriod'
              : item.flagFrom === 'discarded'
                ? 'app.pack.doc.netLaterDiscarded'
                : 'app.pack.doc.netLater',
            {
              date: at,
            },
          ),
        }
      : {}),
  };
};

/**
 * The two dates, one per line, and the flag when there is one. `short`: for the production
 * table's narrow column: days only, and a short flag that points to section 6.
 */
const Dates: React.FC<{
  item: PackItem | undefined;
  day: string;
  tr: Translator;
  short?: boolean;
  sheet?: boolean;
}> = ({ item, day, tr, short = false, sheet = false }) => {
  const w = item ? dateWords(item, tr, sheet) : undefined;
  const netDay = item?.net ? packDayOf(item.net.at, tr.lang) : undefined;
  const written = w?.written ?? tr.t('app.pack.doc.dateWritten', { date: packDay(day, tr.lang) });
  const net = short
    ? netDay
      ? tr.t('app.pack.doc.dateNet', { date: packDay(netDay, tr.lang) })
      : tr.t(item?.netFailed ? 'app.pack.doc.dateNetFailed' : 'app.pack.doc.dateNetNone')
    : (w?.net ?? tr.t('app.pack.doc.dateNetNone'));
  // Said plainly, as a fact about the two dates: no warning sign and no box on the signed page.
  const flag = short
    ? item?.flag &&
      tr.t(
        item.flag === 'afterPeriod'
          ? 'app.pack.doc.netAfterPeriodShort'
          : item.flagFrom === 'discarded'
            ? 'app.pack.doc.netLaterDiscardedShort'
            : 'app.pack.doc.netLaterShort',
      )
    : w?.flag;
  return (
    <span data-pack-dates="">
      <span data-date-written="">{written}</span>
      <br />
      <span data-date-net="">{net}</span>
      {flag &&
        (short ? (
          <span className="flag-plain" data-date-flag={item?.flag}>
            {' '}
            ({flag})
          </span>
        ) : (
          <>
            <br />
            <span className="flag-plain" data-date-flag={item?.flag}>
              {flag}
            </span>
          </>
        ))}
    </span>
  );
};

const Gaps: React.FC<{ pack: AuthorityPack; tr: Translator }> = ({ pack, tr }) => (
  // On screen only: the association's own shortfalls are for it, not for the authority.
  <section className="gaps" data-pack-gaps={pack.gaps.length ? 'some' : 'none'} data-no-print="">
    <h2>{tr.t('app.pack.doc.gapsTitle')}</h2>
    {pack.gaps.length ? (
      <ul>
        {pack.gaps.map((g, i) => (
          <li key={i} data-gap={g.kind}>
            {/* A date on a contract still in testing: marked, as its line under the record is. */}
            {g.kind === 'testing' ? <strong>⚠ {gapWords(g, tr)}</strong> : gapWords(g, tr)}
          </li>
        ))}
      </ul>
    ) : (
      <p>{tr.t('app.pack.doc.gapsNone')}</p>
    )}
  </section>
);

const Report: React.FC<{ line: ReportLine; tr: Translator }> = ({ line, tr }) =>
  line.kind === 'lab-signed' ? (
    <Box data-report={line.record.id} data-report-kind="lab-signed">
      <p>{tr.t('app.pack.doc.labSigned', { signer: line.signer })}</p>
      <p className="small">
        {line.numbers
          .map(
            (n) =>
              `${tr.t(`app.doc.slot.${n.path.split('.').pop()}` as AppKey)} ${n.value}${n.unit ? ` ${n.unit}` : ''}`,
          )
          .join(' · ')}
      </p>
      <p className="small muted">{tr.t('app.pack.doc.recordId', { id: line.record.id })}</p>
    </Box>
  ) : (
    <Box data-report={line.record.id} data-report-kind="document">
      <p>{tr.t('app.pack.doc.document', { title: nameOf(line.record) })}</p>
      {line.unvetted ? (
        <p className="small" data-lab-unvetted="">
          <strong>{tr.t('app.pack.doc.labUnvetted', { signer: line.unvetted })}</strong>
        </p>
      ) : (
        line.labSignature && <p className="small muted">{tr.t('app.pack.doc.labUnnamed')}</p>
      )}
      <p className="small muted">{tr.t('app.pack.doc.recordId', { id: line.record.id })}</p>
    </Box>
  );

/** A sealed number as a row prints it: grouped when it can be added up, else its digits as sealed. */
const sealedWords = (v: Sealed, tr: Translator): string | undefined =>
  v === undefined ? undefined : 'n' in v ? packNum(v.n, tr) : v.tooLarge;

/**
 * A record's sealed numbers in its row. Read through sealedValue, the same reader the totals use
 * (authority-pack.ts), so a number shown here is either in its total or makes that total say it
 * was too large to add.
 */
const figuresOf = (r: StrainRecord, tr: Translator): React.ReactNode => {
  const kind = documentKindOf(r);
  const at = (schema: string, i: number) => sealedWords(sealedValue(r, schema, i), tr);
  if (kind === 'grow-batch') {
    const plants = at(GROW_BATCH_SCHEMA, 0);
    // No counts sealed: said in the preview only, never on paper.
    return plants === undefined ? (
      <Screen>{tr.t('app.pack.doc.batchNoFigures')}</Screen>
    ) : (
      tr.t('app.pack.doc.batchFigures', { plants, inFlower: at(GROW_BATCH_SCHEMA, 1) ?? '?' })
    );
  }
  if (kind === 'harvest-lot') {
    // Each number the lot states, as sealed (harvest-lot v1: plants harvested, fresh and dry grams).
    const [p, wet, dry] = [0, 1, 2].map((i) => at(HARVEST_LOT_SCHEMA, i));
    return [
      ...(p === undefined ? [] : [tr.t('app.pack.doc.lotFigures', { plants: p })]),
      ...(wet === undefined ? [] : [tr.t('app.pack.doc.lotWet', { g: wet })]),
      ...(dry === undefined ? [] : [tr.t('app.pack.doc.lotDry', { g: dry })]),
    ].join(', ');
  }
  if (isDiscardRecord(r)) {
    const [p, g] = [0, 1].map((i) => at(DISCARD_SCHEMA, i));
    return [
      ...(p === undefined ? [] : [tr.t('app.pack.doc.discardPlants', { plants: p })]),
      ...(g === undefined ? [] : [tr.t('app.pack.doc.discardGrams', { g })]),
    ].join(', ');
  }
  return '';
};

/**
 * A batch's or lot's details that are not counts, sealed at the start of its notes
 * (chain-details.ts): the cultivation plan version, what a batch was planted from and when, the
 * harvest date, the product form, the license number and the lots a lot was combined or split from. Each the holder's statement; a harvest or planting date is
 * not the record's date.
 */
export const detailLinesOf = (r: StrainRecord, tr: Translator): string[] => {
  if (isDiscardRecord(r)) {
    // The date discarded, what was discarded and whether the weight was weighed: the holder's
    // reason and method stay in the record and its check link, not on the pack.
    const { details: x } = parseDiscardDetails(r.notes);
    const how = x.weightHow && x.weightHow in WEIGHT_HOW_KEY ? WEIGHT_HOW_KEY[x.weightHow as WeightHow] : undefined;
    return [
      ...(x.discarded ? [tr.t('app.pack.doc.discarded', { date: packDay(x.discarded, tr.lang) })] : []),
      ...(x.material ? [tr.t('app.pack.doc.discardMaterial', { material: discardMaterialWords(x.material, tr) })] : []),
      ...(how ? [tr.t(`app.pack.doc.weightHow.${how}` as AppKey)] : []),
    ];
  }
  const kind = documentKindOf(r);
  if (!kind) return [];
  const { details: d } = parseChainDetails(kind, r.notes);
  return [
    ...(d.planVersion ? [tr.t('app.pack.doc.plan', { plan: seen(d.planVersion) })] : []),
    ...(d.planted ? [tr.t('app.pack.doc.planted', { date: packDay(d.planted, tr.lang) })] : []),
    ...(d.material ? [tr.t('app.pack.doc.material', { material: plantingMaterialWords(d.material, tr) })] : []),
    ...(d.materialFrom ? [tr.t('app.pack.doc.materialFrom', { from: seen(d.materialFrom) })] : []),
    ...(d.materialLot ? [tr.t('app.pack.doc.materialLot', { lot: seen(d.materialLot) })] : []),
    ...(d.harvested ? [tr.t('app.pack.doc.harvested', { date: packDay(d.harvested, tr.lang) })] : []),
    ...(d.productForm ? [tr.t('app.pack.doc.form', { form: productFormWords(d.productForm, tr) })] : []),
    ...(d.license ? [tr.t('app.pack.doc.license', { license: seen(d.license) })] : []),
    ...(d.combinedFrom ? [tr.t('app.pack.doc.combinedFrom', { lots: seen(d.combinedFrom) })] : []),
    ...(d.splitFrom ? [tr.t('app.pack.doc.splitFrom', { lot: seen(d.splitFrom) })] : []),
  ];
};

/**
 * One record's proof: its dates, ID, proof code, check link and QR code. `sheet`: on a lot sheet
 * (LotSheetPage.tsx), worded for the holder rather than an association.
 */
export const ProofBlock: React.FC<{ item: PackItem; tr: Translator; onPaper?: boolean; sheet?: boolean }> = ({
  item,
  tr,
  onPaper = printable(item),
  sheet = false,
}) => {
  const r = item.record;
  const origin = item.link ? originOf(item.link) : undefined;
  // The QR code always carries the short link: the record ID and proof code, nothing sealed.
  const qr = origin ? plainCheckLink(origin, r, tr.lang) : undefined;
  return (
    <div
      className="block proof"
      data-pack-item={r.id}
      data-role={item.role}
      data-flag={item.flag ?? ''}
      // Not sealed, or its Midnight date didn't check: in the preview only (authority-pack.ts printable).
      {...(onPaper ? {} : { 'data-no-print': '', 'data-left-out': '' })}
    >
      <div>
        <p>
          <strong>{nameOf(r)}</strong>
          {' · '}
          {tr.t(`${sheet ? 'app.lotsheet.role' : 'app.pack.role'}.${item.role}` as AppKey)}
        </p>
        <p className="small">
          <Dates item={item} day={item.day} tr={tr} sheet={sheet} />
        </p>
        <p className="small muted">
          {tr.t('app.pack.doc.recordId', { id: r.id })}
          {isKeptOnDeviceOnly(r) ? ` · ${tr.t(sheet ? 'app.lotsheet.doc.local' : 'app.pack.doc.local')}` : ''}
        </p>
        <p className="small">
          {tr.t('app.pack.doc.proofCode')}: <span className="mono">{r.recordFingerprint || '—'}</span>
        </p>
        <p className="small">
          {item.link ? (
            <>
              {tr.t('app.pack.doc.checkLink')}:{' '}
              <a href={item.link} target="_blank" rel="noopener noreferrer" className="link" data-check-link="">
                {item.link}
              </a>
            </>
          ) : (
            <Screen className="missing">{tr.t('app.pack.doc.noLink')}</Screen>
          )}
        </p>
        {item.link && (
          // A printed link can't be clicked: the QR code, or where to type the ID on paper.
          <p className="small muted" data-on-paper="">
            {tr.t('app.pack.doc.onPaper', { site: siteOf(item.link), id: r.id })}
          </p>
        )}
        <p className="small muted">{tr.t('app.pack.doc.dateRests')}:</p>
        <ul className="small" style={{ margin: 0, paddingLeft: '1.2em' }} data-date-lines="">
          {dateLineItems(item.date, tr).map((l, i) =>
            l.warn ? (
              // A date on a contract still in testing (docs/contract-v2.md 7, condition 5): a
              // warning that reads on a black-and-white printout too: the ⚠ mark, bold, and a box.
              <li key={i} className="warn-line" data-v2-caution="">
                <strong>⚠ {l.text}</strong>
              </li>
            ) : (
              <li key={i}>{l.text}</li>
            ),
          )}
        </ul>
      </div>
      {qr && (
        <div className="qr" data-pack-qr={qr}>
          <QRCodeSVG
            value={qr}
            size={128}
            level="M"
            bgColor="#ffffff"
            fgColor="#000000"
            marginSize={2}
            role="img"
            aria-label={tr.t('app.pack.doc.qrLabel', { id: r.id })}
          />
        </div>
      )}
    </div>
  );
};

/**
 * The records left off paper: not printable (authority-pack.ts printable), and a lab report about
 * lots none of which is on paper.
 */
export const offPaperIds = (pack: AuthorityPack): Set<string> => {
  const off = new Set(pack.items.filter((i) => !printable(i)).map((i) => i.record.id));
  const lotsOfReport = new Map<string, string[]>();
  for (const [lotId, lines] of pack.selection.reports)
    for (const r of lines) lotsOfReport.set(r.id, [...(lotsOfReport.get(r.id) ?? []), lotId]);
  for (const [reportId, lotIds] of lotsOfReport) if (lotIds.every((l) => off.has(l))) off.add(reportId);
  return off;
};

/** The files of the records that go on paper: what the association attaches. */
export const filesToAttachOnPaper = (pack: AuthorityPack) => {
  const off = offPaperIds(pack);
  return filesToAttach(pack).filter((f) => !off.has(f.record.id));
};

/** The files sealed in the pack's document records, each once, for the association to attach. */
export const filesToAttach = (pack: AuthorityPack): { record: StrainRecord; name: string; sha256: string }[] =>
  pack.items.flatMap((i) =>
    (i.record.document?.files ?? []).map((f) => ({ record: i.record, name: f.name, sha256: f.sha256 })),
  );

/** One total as the pack prints it: "1.200 g (2 of 3 lots state it)"; a line with no number is on screen only. */
const TotalLine: React.FC<{ k: string; label: string; total: Total; unit?: 'g'; tr: Translator }> = ({
  k,
  label,
  total,
  unit,
  tr,
}) => {
  if (!total.of) return null;
  const n = total.sum === undefined ? undefined : packNum(total.sum, tr);
  // A stated number too large to add: said, on paper too, never a sum that leaves it out.
  const value = total.tooLarge
    ? tr.t('app.pack.doc.totalTooLarge')
    : n === undefined
      ? undefined
      : unit
        ? tr.t('app.pack.doc.totalGrams', { g: n })
        : n;
  return (
    <tr data-pack-total={k} {...(value === undefined ? { 'data-no-print': '' } : {})}>
      <th scope="row">{label}</th>
      <td>
        {value ?? <Screen>{tr.t('app.pack.doc.notGiven')}</Screen>}
        {value !== undefined && !total.tooLarge && total.counted < total.of && (
          <span className="small muted" data-pack-total-partial="">
            {' '}
            {tr.t('app.pack.doc.totalPartial', { counted: total.counted, of: total.of })}
          </span>
        )}
      </td>
    </tr>
  );
};

/**
 * The period's totals under the production table (authority-pack.ts periodTotals): VeilCore's
 * arithmetic over the records printed above, for the production record. Nothing here is typed.
 * Which of these the official six-monthly field list asks for is not known yet
 * (semiannual-fields.ts, FIELD-LIST-PENDING).
 */
export const PeriodTotalsBlock: React.FC<{ totals: ReturnType<typeof periodTotals>; tr: Translator }> = ({
  totals: t,
  tr,
}) => {
  if (!t.batches && !t.lots && !t.discards && !t.combined && !t.split && !t.unmarked) return null;
  const count = (k: string, label: string, n: number) =>
    n ? (
      <tr data-pack-total={k}>
        <th scope="row">{label}</th>
        <td>{packNum(n, tr)}</td>
      </tr>
    ) : null;
  return (
    <div data-pack-totals="" style={{ breakInside: 'avoid', marginTop: '0.8em' }}>
      <h3>{tr.t('app.pack.doc.totals')}</h3>
      <table>
        <tbody>
          {count('batches', tr.t('app.pack.doc.total.batches'), t.batches)}
          <TotalLine k="plants" label={tr.t('app.pack.doc.total.plants')} total={t.plants} tr={tr} />
          {count('lots', tr.t('app.pack.doc.total.lots'), t.lots)}
          <TotalLine k="harvested" label={tr.t('app.pack.doc.total.harvested')} total={t.harvested} tr={tr} />
          <TotalLine k="wet" label={tr.t('app.pack.doc.total.wet')} total={t.wetGrams} unit="g" tr={tr} />
          <TotalLine k="dry" label={tr.t('app.pack.doc.total.dry')} total={t.dryGrams} unit="g" tr={tr} />
          {count('combined', tr.t('app.pack.doc.total.combined'), t.combined)}
          {count('split', tr.t('app.pack.doc.total.split'), t.split)}
          {count('unmarked', tr.t('app.pack.doc.total.unmarked'), t.unmarked)}
          {count('discards', tr.t('app.pack.doc.total.discards'), t.discards)}
          <TotalLine
            k="plantsDiscarded"
            label={tr.t('app.pack.doc.total.plantsDiscarded')}
            total={t.plantsDiscarded}
            tr={tr}
          />
          <TotalLine
            k="gramsDiscarded"
            label={tr.t('app.pack.doc.total.gramsDiscarded')}
            total={t.gramsDiscarded}
            unit="g"
            tr={tr}
          />
        </tbody>
      </table>
      <p className="small" data-pack-totals-rule="">
        {tr.t('app.pack.doc.totalsRule')}
      </p>
      <p className="small muted" data-pack-totals-note="">
        {tr.t('app.pack.doc.totalsNote')}
      </p>
    </div>
  );
};

export const PackDocument: React.FC<{ pack: AuthorityPack; tr: Translator }> = ({ pack, tr }) => {
  const s = pack.selection;
  const { counts, form } = pack;
  const made = packMoment(pack.madeAt, tr) ?? '';
  const byId = new Map(pack.items.map((i) => [i.record.id, i.record]));
  const itemOf = new Map(pack.items.map((i) => [i.record.id, i]));
  // Each part of the chain in the order of its date on the network (authority-pack.ts byNetDate).
  const netOrder = new Map(pack.items.map((i, n) => [i.record.id, n]));
  const inNetOrder = <T extends { r: StrainRecord }>(xs: T[]): T[] =>
    [...xs].sort((a, b) => (netOrder.get(a.r.id) ?? 0) - (netOrder.get(b.r.id) ?? 0));
  const files = filesToAttach(pack);
  // A record that doesn't go on paper (authority-pack.ts printable): everything about it is screen-only.
  const offPaper = offPaperIds(pack);
  const goesOnPaper = (r: StrainRecord): boolean => !offPaper.has(r.id);
  const off = (r: StrainRecord) => (goesOnPaper(r) ? {} : { 'data-no-print': '' });
  // A lot is on paper only with a report that is.
  const reportsOnPaper = (lotId: string) => (pack.reports.get(lotId) ?? []).filter((l) => goesOnPaper(l.record));
  const lotsOnPaper = s.lots.filter((l) => goesOnPaper(l) && reportsOnPaper(l.id).length > 0);
  const filesOnPaper = files.filter((f) => goesOnPaper(f.record));
  const nameCell = form.linkDetails ? {} : { 'data-no-print': '' };
  // Which parts go on paper, numbered in order with no gaps; a part in the preview only has no number.
  const no = { variety: 0, plants: 0, patients: 0, production: 0, chromatography: 0, proofs: 0, files: 0 };
  const parts: [keyof typeof no, boolean][] = [];
  parts.push(['variety', s.sources.some(goesOnPaper)]);
  parts.push([
    'plants',
    counts.plants !== undefined ||
      counts.inFlower !== undefined ||
      counts.sums.plants !== undefined ||
      counts.sums.inFlower !== undefined,
  ]);
  parts.push(['patients', form.patients !== undefined]);
  parts.push([
    'production',
    [...s.sources, ...s.batches.map((b) => b.record), ...s.lots, ...s.discards].some(goesOnPaper),
  ]);
  parts.push(['chromatography', lotsOnPaper.length > 0]);
  parts.push(['proofs', pack.items.some((i) => goesOnPaper(i.record))]);
  parts.push(['files', filesOnPaper.length > 0]);
  let next = 1;
  for (const [k, on] of parts) if (on) no[k] = next++;
  const heading = (k: keyof typeof no, key: AppKey) => {
    const words = tr.t(key).replace(/^\d+\.\s*/, '');
    return no[k] ? `${no[k]}. ${words}` : words;
  };
  const onPaperIf = (k: keyof typeof no) => (no[k] ? {} : { 'data-no-print': '' });
  const printedCount = pack.items.filter((i) => goesOnPaper(i.record)).length;
  // A record named here that isn't on paper is named by its VeilCore ID: no row is implied.
  const aboutWords = (r: StrainRecord): string =>
    (r.document?.about ?? [])
      .map((a) => {
        const held = a.recordId ? byId.get(a.recordId) : undefined;
        if (!held) return a.name;
        return goesOnPaper(held) ? nameOf(held) : tr.t('app.pack.doc.recordId', { id: held.id });
      })
      .join(', ');
  const steps: { r: StrainRecord; role: PackItem['role']; outside?: boolean }[] = [
    ...inNetOrder(s.sources.map((r) => ({ r, role: 'source' as const }))),
    ...inNetOrder(s.batches.map((b) => ({ r: b.record, role: 'grow-batch' as const, outside: b.outside }))),
    ...inNetOrder(s.lots.map((r) => ({ r, role: 'harvest-lot' as const }))),
    ...inNetOrder(s.discards.map((r) => ({ r, role: 'discard' as const }))),
  ];
  // The period's totals, over what goes on paper (authority-pack.ts periodTotals).
  const totals = periodTotals(s, goesOnPaper);
  const periodText = tr.t('app.pack.doc.period', {
    from: packDay(s.period.from, tr.lang),
    to: packDay(s.period.to, tr.lang),
  });
  const running = [form.association, periodText].filter(Boolean).join(' · ');
  const col = {
    step: tr.t('app.pack.doc.col.step'),
    name: tr.t('app.pack.doc.col.name'),
    date: tr.t('app.pack.doc.col.date'),
    figures: tr.t('app.pack.doc.col.figures'),
    about: tr.t('app.pack.doc.col.about'),
  };

  return (
    <Box component="article" sx={sx} data-authority-pack="" data-pack-lang={tr.lang}>
      <style data-pack-page="">
        {pageCss(running, tr.t('app.pack.doc.pageOf', { page: '\u0001', pages: '\u0002' }))}
      </style>
      <header>
        <h1>{tr.t('app.pack.doc.title')}</h1>
        <p className="muted">{tr.t('app.pack.doc.sub')}</p>
        <p className="not-form" data-pack-not-form="">
          {tr.t('app.pack.doc.notFormShort')}
        </p>
        <p className="small" data-pack-rules="">
          {tr.t('app.pack.doc.rules')}
        </p>
        <p className="small" data-pack-not-covered="">
          {tr.t('app.pack.doc.notCovered')}
        </p>
        <div className="meta small">
          {form.association && <span>{tr.t('app.pack.doc.association', { name: form.association })}</span>}
          {form.preparedBy && <span>{tr.t('app.pack.doc.preparedBy', { name: form.preparedBy })}</span>}
          <span data-pack-doc-period="">{periodText}</span>
          <span>{tr.t('app.pack.doc.made', { at: made, records: tr.tp('app.pack.doc.records', printedCount) })}</span>
        </div>
      </header>

      <Gaps pack={pack} tr={tr} />

      <section data-pack-section="variety" {...onPaperIf('variety')}>
        <h2>{heading('variety', 'app.pack.doc.variety')}</h2>
        <p className="small muted">{tr.t('app.pack.doc.varietyHelp')}</p>
        {s.sources.length ? (
          <table>
            <thead>
              <tr>
                <th scope="col">{tr.t('app.pack.doc.col.variety')}</th>
                <th scope="col">{tr.t('app.pack.doc.col.registration')}</th>
                <th scope="col">{tr.t('app.pack.doc.col.record')}</th>
              </tr>
            </thead>
            <tbody>
              {s.sources.map((r) => {
                const reg = registrationStateOf(r);
                return (
                  <tr key={r.id} data-variety={r.id} {...off(r)}>
                    <td>
                      <strong>{nameOf(r)}</strong>
                    </td>
                    {/* Only the strict granted shape prints as a number (origin-notes.ts registrationState).
                        Nothing written: on screen it says so; on paper, a blank to complete by hand. */}
                    <td data-registration={reg.kind === 'registered' ? reg.number : reg.kind}>
                      {reg.kind === 'registered' ? (
                        reg.number
                      ) : reg.kind === 'pending' ? (
                        tr.t('app.pack.doc.regPending', { file: reg.file })
                      ) : reg.kind === 'stated' ? (
                        tr.t('app.pack.doc.regStated', { text: reg.text })
                      ) : (
                        <>
                          <Screen className="missing">{tr.t('app.pack.doc.regNone')}</Screen>
                          <span className="print-only" data-reg-by-hand="">
                            {tr.t('app.pack.doc.regByHand')}
                          </span>
                        </>
                      )}
                    </td>
                    <td className="id">{r.id}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <Screen as="p" className="missing">
            {tr.t('app.pack.doc.varietyNone')}
          </Screen>
        )}
        {s.missingSources.map((m) => (
          <Screen key={m.id} as="p" className="small missing">
            {tr.t('app.pack.doc.sourceMissing', { name: m.name, id: m.id })}
          </Screen>
        ))}
      </section>

      <section data-pack-section="plants" {...onPaperIf('plants')}>
        <h2>{heading('plants', 'app.pack.doc.plants')}</h2>
        <div className="figures">
          {/* A figure not given: its label and box in the preview only. */}
          <div {...(counts.plants === undefined ? { 'data-no-print': '' } : {})}>
            <div className="small muted">{tr.t('app.pack.doc.plantsTotal')}</div>
            <div className="figure" data-pack-plants-total="">
              {counts.plants !== undefined ? (
                packNum(counts.plants, tr)
              ) : (
                <Screen>{tr.t('app.pack.doc.notGiven')}</Screen>
              )}
            </div>
          </div>
          <div {...(counts.inFlower === undefined ? { 'data-no-print': '' } : {})}>
            <div className="small muted">{tr.t('app.pack.doc.plantsFlower')}</div>
            <div className="figure" data-pack-plants-flower="">
              {counts.inFlower !== undefined ? (
                packNum(counts.inFlower, tr)
              ) : (
                <Screen>{tr.t('app.pack.doc.notGiven')}</Screen>
              )}
            </div>
          </div>
        </div>
        <p className="small muted">{tr.t('app.pack.doc.typed')}</p>
        {(counts.sums.plants !== undefined || counts.sums.inFlower !== undefined) && (
          <p className="small muted" data-pack-sums="">
            {tr.t('app.pack.doc.sums', {
              plants: counts.sums.plants !== undefined ? packNum(counts.sums.plants, tr) : '—',
              inFlower: counts.sums.inFlower !== undefined ? packNum(counts.sums.inFlower, tr) : '—',
            })}
          </p>
        )}
      </section>

      <section data-pack-section="patients" {...onPaperIf('patients')}>
        <h2>{heading('patients', 'app.pack.doc.patients')}</h2>
        <div className="figure" data-pack-patients="">
          {form.patients !== undefined ? packNum(form.patients, tr) : <Screen>{tr.t('app.pack.doc.notGiven')}</Screen>}
        </div>
        <p className="small muted">{tr.t('app.pack.doc.patientsNote')}</p>
      </section>

      <section data-pack-section="production" {...onPaperIf('production')}>
        <h2>{heading('production', 'app.pack.doc.production')}</h2>
        <p className="small muted">{tr.t('app.pack.doc.productionHelp')}</p>
        <table className="rows">
          <colgroup>
            <col style={{ width: '14%' }} />
            <col style={{ width: '27%' }} />
            <col style={{ width: '23%' }} />
            <col style={{ width: '18%' }} />
            <col style={{ width: '18%' }} />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">{col.step}</th>
              <th scope="col">{col.name}</th>
              <th scope="col">{col.date}</th>
              <th scope="col">{col.figures}</th>
              <th scope="col">{col.about}</th>
            </tr>
          </thead>
          <tbody>
            {steps.map(({ r, role, outside }) => (
              <tr key={r.id} data-production={r.id} data-role={role} {...off(r)}>
                <td data-label={col.step}>{tr.t(`app.pack.role.${role}` as AppKey)}</td>
                <td data-label={col.name}>
                  <strong>{nameOf(r)}</strong>
                  <br />
                  <span className="id">{r.id}</span>
                  {outside && (
                    <>
                      <br />
                      <span className="small muted">{tr.t('app.pack.doc.outside')}</span>
                    </>
                  )}
                  {detailLinesOf(r, tr).map((l) => (
                    <React.Fragment key={l}>
                      <br />
                      <span className="small" data-pack-detail="">
                        {l}
                      </span>
                    </React.Fragment>
                  ))}
                </td>
                <td data-label={col.date}>
                  <Dates item={itemOf.get(r.id)} day={itemOf.get(r.id)?.day ?? ''} tr={tr} short />
                </td>
                <td data-label={col.figures}>{figuresOf(r, tr)}</td>
                <td data-label={col.about}>{role === 'source' ? '' : aboutWords(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <PeriodTotalsBlock totals={totals} tr={tr} />
      </section>

      {/* No lot with a report on paper: the whole section is in the preview only. Its heading is
          kept on the same page as its first lot on paper. */}
      <section data-pack-section="chromatography" {...onPaperIf('chromatography')}>
        {(() => {
          const lotEls = s.lots.map((lot) => {
            const lines = pack.reports.get(lot.id) ?? [];
            const status = lines.some((l) => l.kind === 'lab-signed')
              ? 'lab-signed'
              : lines.length
                ? 'document'
                : 'missing';
            return (
              // A lot with no report on paper is shown in the preview only.
              <div
                key={lot.id}
                className="lot"
                data-lot={lot.id}
                data-chromatography={status}
                {...(lotsOnPaper.includes(lot) ? {} : { 'data-no-print': '' })}
              >
                <h3>{tr.t('app.pack.doc.lot', { lot: lot.refId || nameOf(lot) })}</h3>
                {lines.length ? (
                  lines.map((l) => (
                    <Box key={l.record.id} {...off(l.record)}>
                      <Report line={l} tr={tr} />
                    </Box>
                  ))
                ) : (
                  <p className="missing">{tr.t('app.pack.doc.missing')}</p>
                )}
              </div>
            );
          });
          const first = s.lots.findIndex((l) => lotsOnPaper.includes(l));
          const upTo = first < 0 ? 0 : first + 1;
          return (
            <>
              <div style={{ breakInside: 'avoid' }}>
                <h2>{heading('chromatography', 'app.pack.doc.chromatography')}</h2>
                <p className="small muted">{tr.t('app.pack.doc.chromatographyHelp')}</p>
                <p className="small muted" data-pack-lab-law="">
                  {tr.t('app.pack.doc.labSignatureLaw')}
                </p>
                {s.lots.length === 0 && (
                  <Screen as="p" className="missing">
                    {tr.t('app.pack.gap.noLots')}
                  </Screen>
                )}
                {lotEls.slice(0, upTo)}
              </div>
              {lotEls.slice(upTo)}
            </>
          );
        })()}
      </section>

      <section data-pack-section="proofs" {...onPaperIf('proofs')}>
        <h2>{heading('proofs', 'app.pack.doc.proofs')}</h2>
        <p className="small muted">{tr.t('app.pack.doc.proofsHelp')}</p>
        <p className="small" data-pack-no-owner="">
          {tr.t('app.pack.doc.linkNoOwner')}
        </p>
        <p className="small muted" data-pack-links-kind={form.linkDetails ? 'details' : 'plain'}>
          {tr.t(form.linkDetails ? 'app.pack.doc.linksDetails' : 'app.pack.doc.linksPlain')}
        </p>
        {pack.items.map((i) => (
          <ProofBlock key={i.record.id} item={i} tr={tr} onPaper={goesOnPaper(i.record)} />
        ))}
      </section>

      {files.length > 0 && (
        <section data-pack-section="files" {...onPaperIf('files')}>
          <h2>{heading('files', 'app.pack.doc.attachTitle')}</h2>
          <p className="small muted">
            {tr.t(form.linkDetails ? 'app.pack.doc.attachHelpDetails' : 'app.pack.doc.attachHelp')}
          </p>
          <table>
            <thead>
              <tr>
                {/* A file's name can carry a person's name: on paper only when the officer chose the sealed details. */}
                <th scope="col" {...nameCell}>
                  {tr.t('app.pack.doc.col.file')}
                </th>
                <th scope="col">{tr.t('app.pack.doc.col.fileOf')}</th>
                <th scope="col">{tr.t('app.pack.doc.col.sha')}</th>
              </tr>
            </thead>
            <tbody>
              {files.map((f) => (
                <tr key={`${f.record.id}:${f.sha256}:${f.name}`} data-pack-file={f.name} {...off(f.record)}>
                  <td {...nameCell} data-pack-file-name="">
                    <strong>{f.name}</strong>
                  </td>
                  <td>
                    {nameOf(f.record)}
                    <br />
                    <span className="id">{f.record.id}</span>
                  </td>
                  <td className="id">{f.sha256}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <footer className="pack-footer" data-pack-footer="">
        <p data-pack-not-form-long="">{tr.t('app.pack.doc.notForm')}</p>
        <p className="small muted">{tr.t('app.pack.doc.handover')}</p>
        {/* What the signature covers stays on the same page as the signature lines (legal review F-B2). */}
        <div style={{ breakInside: 'avoid' }}>
          <p className="small" data-pack-sign-scope="" style={{ marginTop: '1.5em' }}>
            <strong>{tr.t('app.pack.doc.signScope')}</strong>
          </p>
          <div className="sign" data-pack-sign="">
            <div>{tr.t('app.pack.doc.signSign')}</div>
            <div>{tr.t('app.pack.doc.signName')}</div>
            <div>{tr.t('app.pack.doc.signRole')}</div>
            <div>{tr.t('app.pack.doc.signDate')}</div>
          </div>
        </div>
      </footer>
    </Box>
  );
};
