// The pack for the authority (Argentina, medical-cannabis associations): one printable document
// an association's officer makes from the records it already keeps here, for a chosen period.
//
// What the rules ask an association for (Ministerio de Salud Res. 800/2021, art. 4 ter, sub-section
// "Personas jurídicas permitidas", and art. 10, as incorporated or replaced by Res. 1780/2025; the
// powers to authorise and oversee these entities delegated to SEDRONAR by Res. MS 376/2026 art. 17):
//   - a six-monthly sworn statement with the total plants, plants in flower, the number of linked
//     patients and the registered variety used (art. 4 ter, inc. f);
//   - a chromatography report for each batch (art. 4 ter, inc. f);
//   - a sworn cultivation plan with a production record, by a Technical Manager (art. 4 ter, inc. h);
//   - a permit for one year at a time (art. 10).
// Not covered: the list of users (inc. c), the Director Médico's report (inc. g), the plan's
// movements and storage (inc. h), the cultivation sites (inc. i) and transport (Anexo IV).
// No form is published for the statement and no format for the lab report, and everything is
// sent by email as PDFs. So this is not a form: it lays out what the records show and gives each
// record's proof code, check link and QR code. What is missing is listed on screen only, never in
// the printed pack (the association signs and sends it: legal review, 3 Dec 2026, F-B1). The
// association's signature covers only its own figures and words; the date lines are VeilCore's.
//
// Where each part comes from:
//   variety         the source records the grow batches are about: the name, and the variety
//                   registration number sealed in the record's notes (origin-notes.ts), if any.
//   plant counts    typed by the officer. The grow batches' sealed numbers in the period are
//                   summed as a hint only: a sum of batches is not an inventory.
//   linked patients typed by the officer when making the pack. A number only. It is used to
//                   draw the page and nothing else: never saved, never sent (gatherPackFacts
//                   is given the records, never the form).
//   production      sources, grow batches and harvest lots, with their dates and sealed numbers
//                   (a lot's plants harvested, fresh and dry weight); discards about a batch or
//                   lot held here, dated in the period (discard.ts); and the period's totals over
//                   the records on paper (periodTotals). The totals are VeilCore's arithmetic, never
//                   a figure the association declares: production and discards belong to the
//                   cultivation plan's production record (inc. h), not to the inc. f statement.
//                   Which of the six-monthly report's fields each part fills, and which wait for
//                   the official field list: semiannual-fields.ts.
//   chromatography  per harvest lot: a lab-signed result (its numbers shown only when a lab
//                   stands behind them, claim-call.ts labStands, and VeilCore's operator matched
//                   the lab's name or the lab's own website lists the key), or the lab's report sealed
//                   as a document, or "missing". Missing items are listed first, as gaps.
//   dates           two, never one word for both: the document date (typed by the holder) and
//                   the date on the network (Midnight). Records are sorted by the date on the
//                   network, and one whose date on the network is later than its document date
//                   is flagged on the printed pack (security review S4: backdating). Then each
//                   record's proof code, check link, and what its date rests on (Midnight,
//                   Bitcoin, RFC 3161), worded as the check pages word them: a date is
//                   "checked" only when this browser looked it up on Midnight and found it.
//   check links     by default the record ID and proof code only (/verify/<id>?fp=…), nothing
//                   sealed after the #; the officer can choose links with the sealed details.
//                   A QR code per record always carries the short link.
//
// Several officers over time: the pack is made from the records in this browser. It says how
// many that is, counts records locked here (sealed with a key this browser doesn't have), and
// says that another officer's records are in it only once restored here from their backup.
// SPDX-License-Identifier: Apache-2.0

import { latestVersionOf, replacedHere } from './latest-version';
import type { StrainRecord } from './records';
import type { AnchorCheck } from './chain/anchor-check';
import { dateRule } from './date-rule';
import { stillTesting, v2CautionWords } from '../components/verify/anchor-words';
import { aboutIdsOf } from './document-chain';
import { documentKindOf } from './document-kind';
import { isDocument } from './document-profile';
import { labStands } from './claim-call';
import { parseOriginBlock, registrationState, type RegistrationState } from './origin-notes';
import { parseStageHeader } from '../components/stage/stage-notes';
import type { Translator } from '../i18n/translate';
import { networkWords } from '../i18n/network-words';
import { verifyPath } from './verify-link';
import { DISCARD_SCHEMA, isDiscardRecord, parseDiscardDetails } from './discard';
import { isCalendarDay, parseChainDetails } from './chain-details';

/** A period, both days included, YYYY-MM-DD. */
export type PackPeriod = { readonly from: string; readonly to: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const isDay = (s: string): boolean => DAY.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

/** The day `months` months before `day`, plus one: six months back from 2026-11-18 is 2026-05-19. */
export const monthsBefore = (day: string, months: number): string => {
  const d = new Date(`${day}T00:00:00Z`);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - months, d.getUTCDate()));
  // 31 August minus six months is 28 or 29 February, not 2 or 3 March.
  if (target.getUTCDate() !== d.getUTCDate()) target.setUTCDate(0);
  target.setUTCDate(target.getUTCDate() + 1);
  return target.toISOString().slice(0, 10);
};

/** The last six months up to `today`, both days included. */
export const lastSixMonths = (today: string): PackPeriod => ({ from: monthsBefore(today, 6), to: today });

/**
 * A one-year permit's year from its start day (art. 10 of Res. MS 800/2021, as replaced by
 * Res. MS 1780/2025): start to the day before the anniversary.
 */
export const permitYear = (start: string): PackPeriod => {
  const d = new Date(`${start}T00:00:00Z`);
  // The anniversary (29 February rolls to 1 March), less one day.
  const end = new Date(Date.UTC(d.getUTCFullYear() + 1, d.getUTCMonth(), d.getUTCDate()) - 86_400_000);
  return { from: start, to: end.toISOString().slice(0, 10) };
};

/** A moment's day on this device's own calendar, YYYY-MM-DD: the calendar the period is chosen on. */
export const localDay = (t: number | Date): string => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * A record's day: the date written on it, or else the day it was sealed on this device's
 * calendar. Not UTC: a record sealed at 22:00 in Argentina (UTC−3; 01:00 UTC the next day) belongs
 * to the day the officer saw, the same calendar "today" and the period come from.
 */
export const dayOf = (r: Pick<StrainRecord, 'dateCreated' | 'loggedAt'>): string =>
  isDay(r.dateCreated ?? '') ? r.dateCreated : localDay(r.loggedAt);
const deviceDayOf = dayOf;

const inPeriod = (day: string, p: PackPeriod): boolean => day >= p.from && day <= p.to;

// ---- how the pack writes dates --------------------------------------------------------------

/**
 * The pack's clock: the association's own. A Spanish pack is for Argentina's authorities, so it is
 * in Argentina's time, UTC−3 all year (no daylight saving since 2009). In any other language it
 * is this device's own zone, the calendar the officer chose the period on. Both dates a record
 * shows (the document date when it has to be read from a moment, and the date on Midnight) are
 * on this one clock, so they compare day for day.
 */
export const ARGENTINA_OFFSET = -180;

/** Minutes from UTC on the pack's clock at moment `ms`. */
export const packOffset = (lang: string, ms: number = Date.now()): number =>
  lang === 'es' ? ARGENTINA_OFFSET : -new Date(ms).getTimezoneOffset();

/** An offset as people read it: UTC, UTC−3, UTC+5:30. */
export const offsetWords = (min: number): string => {
  if (min === 0) return 'UTC';
  const a = Math.abs(min);
  return `UTC${min < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? `:${String(a % 60).padStart(2, '0')}` : ''}`;
};

/** A calendar day, YYYY-MM-DD, as the pack writes it: dd/mm/aaaa in Spanish, as is otherwise. */
export const packDay = (day: string, lang: string): string =>
  lang === 'es' && DAY.test(day) ? `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}` : day;

const shifted = (ms: number, lang: string): string => new Date(ms + packOffset(lang, ms) * 60_000).toISOString();

/** A moment's day, YYYY-MM-DD, on the pack's clock. */
export const packDayOf = (t: number | string, lang: string): string | undefined => {
  const ms = new Date(t).getTime();
  return Number.isNaN(ms) ? undefined : shifted(ms, lang).slice(0, 10);
};

/** A moment as the pack writes it: its day and time on the pack's clock, saying which clock. */
export const packMoment = (t: number | string | Date | undefined, tr: Translator): string | undefined => {
  if (t === undefined) return undefined;
  const ms = new Date(t).getTime();
  if (Number.isNaN(ms)) return undefined;
  const iso = shifted(ms, tr.lang);
  return tr.t('app.pack.doc.at', {
    date: packDay(iso.slice(0, 10), tr.lang),
    time: iso.slice(11, 16),
    zone: offsetWords(packOffset(tr.lang, ms)),
  });
};

/** A record's document date on the pack's clock: the date written on it, else the day it was sealed. */
export const packDocDay = (r: Pick<StrainRecord, 'dateCreated' | 'loggedAt'>, lang: string): string =>
  isDay(r.dateCreated ?? '') ? r.dateCreated : (packDayOf(r.loggedAt, lang) ?? dayOf(r));

/** Days between two YYYY-MM-DD days, b − a. */
const daysBetween = (a: string, b: string): number =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/**
 * A record dated on Midnight within this many days of its document date is not flagged: sealing
 * a few days after the fact, and the hourly dating batches, are ordinary.
 */
export const LATER_TOLERANCE_DAYS = 7;
/** Past this many days the flag is drawn as a warning box, not a plain line. */
export const MUCH_LATER_DAYS = 30;

/** The published form of a certificate of analysis' cannabinoid numbers (public/schemas/potency-v1.json). */
export const POTENCY_SCHEMA = 'veilcore/schema/potency/v1';
export const GROW_BATCH_SCHEMA = 'veilcore/schema/grow-batch/v1';
/** The document types a chromatography report is sealed as. */
export const REPORT_TYPES: readonly string[] = ['certificate-of-analysis', 'lab-report'];

/**
 * Whether a record could be a lot's chromatography report: a lab report or certificate of
 * analysis, with no numbers or with cannabinoid numbers. A lab result v2 (a pathogen, a
 * comparison, a DNA mark) or a report of genetic numbers is not one.
 */
export const isChromatographyReport = (r: StrainRecord): boolean =>
  isDocument(r) &&
  REPORT_TYPES.includes(r.document?.type ?? '') &&
  !r.labResult &&
  (r.fieldSchema === undefined || r.fieldSet?.schema === POTENCY_SCHEMA);

/**
 * When the plant form started writing "Variety registration:" lines (origin-notes.ts). A record
 * sealed before then can't hold one the app wrote: notes of the holder's own that happen to start
 * with those words were sealed unguarded, so they are never read as a registration. Read from the
 * record's sealed loggedAt, so no fingerprint changes.
 */
export const REGISTRATION_SEALED_FROM = Date.parse('2026-11-19T00:00:00Z');

/**
 * What a source record's notes say about its variety's registration (origin-notes.ts
 * registrationState): a number in the strict granted shape, a pending application, the holder's
 * own words, or nothing. Only the first is ever printed as a registration number.
 */
export const registrationStateOf = (r: Pick<StrainRecord, 'notes' | 'loggedAt'>): RegistrationState =>
  typeof r.loggedAt === 'number' && r.loggedAt >= REGISTRATION_SEALED_FROM
    ? registrationState(parseOriginBlock(parseStageHeader(r.notes).rest).origin)
    : { kind: 'none' };

/** The granted variety registration number sealed in a source record's notes, or '' (strict shape only). */
export const registrationOf = (r: Pick<StrainRecord, 'notes' | 'loggedAt'>): string => {
  const s = registrationStateOf(r);
  return s.kind === 'registered' ? s.number : '';
};

/** The records a pack covers. Worked out from the records this browser holds; nothing is sent. */
export type PackSelection = {
  readonly period: PackPeriod;
  /** The source records the batches are about: plants (or strains), never documents. */
  readonly sources: readonly StrainRecord[];
  /** Named by a batch, but not held here: listed by the name sealed in the batch. */
  readonly missingSources: readonly { readonly id: string; readonly name: string }[];
  /**
   * A grow batch a lot names, or a source a batch names, held here only in a version a correction
   * replaced, the correction not in this browser (latest-version.ts): left out, never printed as
   * if it stood, and listed on screen, by the name sealed with the link.
   */
  readonly replaced: readonly { readonly id: string; readonly name: string }[];
  /** Grow batches dated in the period, and those a lot in the period is about (outside: true). */
  readonly batches: readonly { readonly record: StrainRecord; readonly outside: boolean }[];
  readonly lots: readonly StrainRecord[];
  /**
   * Discards (discard.ts) about a grow batch or harvest lot held here, discarded in the period:
   * by the discard date the holder stated, else the record's own day.
   */
  readonly discards: readonly StrainRecord[];
  /**
   * The lots in the period that are not as harvested: combined from other lots, or a part of a
   * split lot. Read only from the lot's sealed "Combined from lots" / "Split from lot" line
   * (chain-details.ts): the form refuses to seal either without it. periodTotals never adds these
   * into the harvest.
   */
  readonly derived: ReadonlyMap<string, 'combined' | 'split'>;
  /**
   * Lots in the period with neither line that are about another harvest lot held here (a
   * re-harvest, or a lot naming an earlier one for reference). Never guessed at: kept out of the
   * harvest figures and counted on their own line, so nothing is added twice and nothing drops
   * out without the page saying so.
   */
  readonly aboutOtherLots: ReadonlySet<string>;
  /** By lot ID: the lab reports about it, oldest first. */
  readonly reports: ReadonlyMap<string, readonly StrainRecord[]>;
};

/**
 * The records a pack covers. `lang`: the pack's language, so a record with no written date is
 * put on a day by the pack's own clock (packDocDay: Argentina's time in a Spanish pack), the same
 * day buildPack prints for it. Without it, this device's calendar (dayOf).
 */
export const selectPack = (records: readonly StrainRecord[], period: PackPeriod, lang?: string): PackSelection => {
  const dayOf = (r: StrainRecord): string => (lang === undefined ? deviceDayOf(r) : packDocDay(r, lang));
  // A corrected record's later version stands in for it (corrections.ts): the original is left out,
  // and every link is followed to its latest correction held here (latest-version.ts), so a lot
  // still reaches its corrected batch, and a report about a lot's earlier version still counts.
  // A record whose newest correction isn't held is left out (latestVersionOf gives undefined), and
  // listed as replaced, so no version the holder replaced is printed as if it stood.
  const live = records.filter((r) => !r.supersededBy);
  const latest = latestVersionOf(records);
  const isReplaced = replacedHere(records);
  const replaced = new Map<string, string>();
  const nameIn = (r: StrainRecord, id: string) => r.document?.about.find((a) => a.recordId === id)?.name || id;
  // What kind of record a link names, from any version of it held here: a correction never
  // changes a record's kind, so a version a correction replaced still says it, even when the
  // correction itself isn't held and the record is left out.
  const byId = new Map(records.map((r) => [r.id, r]));
  const heldVersion = (id: string): StrainRecord | undefined => latest(id) ?? byId.get(id);
  const byDay = (a: StrainRecord, b: StrainRecord) =>
    dayOf(a).localeCompare(dayOf(b)) || a.loggedAt - b.loggedAt || a.id.localeCompare(b.id);
  const lots = live.filter((r) => documentKindOf(r) === 'harvest-lot' && inPeriod(dayOf(r), period)).sort(byDay);
  const batches = new Map<string, { record: StrainRecord; outside: boolean }>();
  for (const r of live)
    if (documentKindOf(r) === 'grow-batch' && inPeriod(dayOf(r), period))
      batches.set(r.id, { record: r, outside: false });
  for (const lot of lots)
    for (const id of aboutIdsOf(lot)) {
      const b = latest(id);
      if (b && documentKindOf(b) === 'grow-batch' && !batches.has(b.id))
        batches.set(b.id, { record: b, outside: true });
      else if (!b && isReplaced(id)) replaced.set(id, nameIn(lot, id));
    }
  const sources = new Map<string, StrainRecord>();
  const missing = new Map<string, string>();
  for (const { record: b } of batches.values())
    for (const a of b.document?.about ?? []) {
      if (!a.recordId || a.recordId === b.id) continue;
      const s = latest(a.recordId);
      if (s && !isDocument(s)) sources.set(s.id, s);
      else if (!s && isReplaced(a.recordId)) replaced.set(a.recordId, a.name || a.recordId);
      else if (!s) missing.set(a.recordId, a.name || a.recordId);
    }
  const discards = live
    .filter((r) => {
      if (!isDiscardRecord(r)) return false;
      const stated = parseDiscardDetails(r.notes).details.discarded;
      if (!inPeriod(stated && isCalendarDay(stated) ? stated : dayOf(r), period)) return false;
      return aboutIdsOf(r).some((id) => {
        const k = documentKindOf(heldVersion(id));
        return k === 'grow-batch' || k === 'harvest-lot';
      });
    })
    .sort(byDay);
  // A discard about a batch or lot whose latest version can't be found here is still listed and
  // counted (the discard itself stands); the batch or lot is left out and named as replaced.
  for (const d of discards)
    for (const id of aboutIdsOf(d)) {
      const k = documentKindOf(byId.get(id));
      if (isReplaced(id) && (k === 'grow-batch' || k === 'harvest-lot')) replaced.set(id, nameIn(d, id));
    }
  const derived = new Map<string, 'combined' | 'split'>();
  const aboutOtherLots = new Set<string>();
  for (const lot of lots) {
    const d = parseChainDetails('harvest-lot', lot.notes).details;
    if (d.combinedFrom) derived.set(lot.id, 'combined');
    else if (d.splitFrom) derived.set(lot.id, 'split');
    else if (
      aboutIdsOf(lot).some((id) => {
        // Another lot, in any version held: one whose latest version can't be found still makes
        // this lot one about another lot, so it is never added into the harvest totals.
        const o = heldVersion(id);
        return !!o && o.id !== lot.id && documentKindOf(o) === 'harvest-lot';
      })
    )
      aboutOtherLots.add(lot.id);
  }
  const reports = new Map<string, StrainRecord[]>();
  for (const lot of lots)
    reports.set(
      lot.id,
      live
        .filter((r) => isChromatographyReport(r) && aboutIdsOf(r).some((id) => latest(id)?.id === lot.id))
        .sort(byDay),
    );
  return {
    period,
    sources: [...sources.values()].sort(byDay),
    missingSources: [...missing].map(([id, name]) => ({ id, name })),
    replaced: [...replaced].map(([id, name]) => ({ id, name })),
    batches: [...batches.values()].sort((a, b) => byDay(a.record, b.record)),
    lots,
    discards,
    derived,
    aboutOtherLots,
    reports,
  };
};

/** Every record whose proof code and date the pack shows, each once. */
export const packRecords = (s: PackSelection): StrainRecord[] => {
  const seen = new Map<string, StrainRecord>();
  for (const r of [
    ...s.sources,
    ...s.batches.map((b) => b.record),
    ...s.lots,
    ...s.discards,
    ...[...s.reports.values()].flat(),
  ])
    seen.set(r.id, r);
  return [...seen.values()];
};

// ---- what each date rests on ---------------------------------------------------------------

/** What a record's date rests on, as looked up when the pack was made. */
export type DateFacts = {
  /**
   * unsealed: no proof code. none: not in a batch. unchecked: the registry didn't answer, so the
   * date couldn't be checked (never said as undated). pending: in a batch, no anchor. anchored:
   * the registry reports one.
   */
  readonly state: 'unsealed' | 'none' | 'unchecked' | 'pending' | 'anchored';
  readonly midnight?: {
    readonly network: string;
    readonly txHash?: string;
    /** The time the registry reports for the anchor, ISO. */
    readonly reportedAt?: string;
    /** This browser's own look-up on Midnight; undefined when there was nothing to look up. */
    readonly check?: AnchorCheck;
  };
  /** The batch root's Bitcoin stamp (OpenTimestamps), as the registry reports it. */
  readonly bitcoin?: {
    readonly status: 'bitcoin' | 'pending';
    readonly blockHeight?: number;
    readonly blockTime?: string;
  };
  /** An RFC 3161 token on the batch root that checked here against the root. */
  readonly tsa?: { readonly genTime?: string; readonly tsa?: string; readonly qualified?: string };
};

/**
 * Dated on a contract VeilCore is still testing (version 2 on mainnet, or any contract but
 * version 1: anchor-words.ts stillTesting): checked on Midnight, but not for anyone's records.
 */
export const dateTesting = (d: DateFacts | undefined): boolean =>
  d?.state === 'anchored' && !!d.midnight && stillTesting(d.midnight.check, d.midnight.network);

/**
 * Checked on Midnight's main network by this browser, on a contract that is not still in
 * testing: the only date the pack calls checked (docs/contract-v2.md 7, condition 5).
 */
export const dateChecked = (d: DateFacts | undefined): boolean =>
  d?.state === 'anchored' &&
  d.midnight?.check?.status === 'checked' &&
  d.midnight.network === 'mainnet' &&
  !dateTesting(d);

/**
 * The record's date on the network: the Midnight block time this browser checked, else the time
 * the registry reports for the anchor (said as such). None for a look-up that failed: a date this
 * browser found wrong is never shown as the record's date.
 */
export const netDate = (d: DateFacts | undefined): { readonly at: string; readonly checked: boolean } | undefined => {
  if (d?.state !== 'anchored' || !d.midnight) return undefined;
  const c = d.midnight.check;
  if (c?.status === 'checked' && Number.isFinite(c.blockTime))
    return { at: new Date(c.blockTime).toISOString(), checked: true };
  if (c?.status === 'failed') return undefined;
  return d.midnight.reportedAt ? { at: d.midnight.reportedAt, checked: false } : undefined;
};

/**
 * The lines saying what one record's date rests on, in the pack's language. A Midnight date is
 * "checked" only when this browser found the batch root in that transaction; otherwise it is the
 * registry's report, said as such. A test network says it is practice data. Bitcoin and RFC 3161
 * are the batch root's, linked to this record by its inclusion proof, and are worded that way.
 */
export const dateLines = (d: DateFacts | undefined, tr: Translator): string[] =>
  dateLineItems(d, tr).map((l) => l.text);

/**
 * dateLines, with the still-testing line marked `warn` (docs/contract-v2.md 7, condition 5): the
 * printed pack draws it as a warning that reads in black and white too (PackDocument.tsx).
 */
export const dateLineItems = (
  d: DateFacts | undefined,
  tr: Translator,
): { readonly text: string; readonly warn?: true }[] =>
  dateLineTexts(d, tr).map((text) =>
    d?.state === 'anchored' && d.midnight && text === v2CautionWords(d.midnight.check, d.midnight.network, tr)
      ? { text, warn: true }
      : { text },
  );

const dateLineTexts = (d: DateFacts | undefined, tr: Translator): string[] => {
  const utc = (t: number | string | undefined) => packMoment(t, tr);
  if (!d || d.state === 'unsealed') return [tr.t('app.pack.date.unsealed')];
  if (d.state === 'none') return [tr.t('app.pack.date.none')];
  if (d.state === 'unchecked') return [tr.t('app.pack.date.unchecked')];
  if (d.state === 'pending') return [tr.t('app.pack.date.pending')];
  const m = d.midnight;
  const out: string[] = [];
  if (m) {
    const where = networkWords(m.network, tr);
    const test = m.network === 'mainnet' ? '' : tr.t('app.pack.date.test');
    const c = m.check;
    if (c?.status === 'checked')
      out.push(
        tr.t('app.pack.date.checked', {
          where,
          tx: c.txHash,
          block: String(c.blockHeight),
          at: utc(c.blockTime) ?? '',
          test,
        }),
        // Condition 5 of docs/contract-v2.md 7: a date from contract version 2 on mainnet says so.
        ...[v2CautionWords(c, m.network, tr)].filter((w): w is string => w !== undefined),
      );
    // The look-up's reason is English and technical: the check link shows it; the pack says what it means.
    else if (c?.status === 'failed') out.push(tr.t('app.pack.date.failed', { where }));
    else
      out.push(
        tr.t('app.pack.date.reported', {
          where,
          date: utc(m.reportedAt) ?? tr.t('app.pack.date.noTime'),
          test,
        }),
      );
  }
  if (d.bitcoin?.status === 'bitcoin')
    out.push(
      tr.t('app.pack.date.bitcoin', {
        block: d.bitcoin.blockHeight !== undefined ? String(d.bitcoin.blockHeight) : '?',
        at: utc(d.bitcoin.blockTime) ?? tr.t('app.pack.date.noTime'),
      }),
    );
  else if (d.bitcoin?.status === 'pending') out.push(tr.t('app.pack.date.bitcoinPending'));
  if (d.tsa) {
    out.push(
      tr.t('app.pack.date.tsa', {
        tsa: d.tsa.tsa || tr.t('app.pack.date.tsaUnnamed'),
        at: utc(d.tsa.genTime) ?? tr.t('app.pack.date.noTime'),
      }),
    );
    // Which date to rely on (date-rule.ts): ranked only against the Midnight date this browser
    // checked; the Bitcoin time here is the registry's report, so it isn't used.
    const checkedAt = m?.check?.status === 'checked' ? m.check.blockTime : undefined;
    // With no Midnight date this browser checked, it says the timestamp wasn't compared.
    if (checkedAt === undefined) out.push(tr.t('app.pack.date.tsaNotCompared'));
    else if (dateRule([checkedAt], [d.tsa.genTime]).conflict)
      out.push(tr.t('app.pack.date.tsaDisagree', { at: utc(checkedAt) ?? '' }));
    if (d.tsa.qualified) out.push(tr.t('app.pack.date.tsaQualified', { scheme: d.tsa.qualified }));
  }
  return out;
};

// ---- the lab's word -------------------------------------------------------------------------

/** A lab signature's verdict, as claim-call.ts labStands reads it. */
export type LabVerdict =
  | { readonly ok: boolean; readonly lab?: { readonly ok: boolean; readonly signer?: { readonly kind: string } } }
  | undefined;

/** One lab report about a lot, as the pack shows it. */
export type ReportLine =
  | {
      /** A laboratory stands behind the numbers (labStands): they are shown, as the lab signed them. */
      readonly kind: 'lab-signed';
      readonly record: StrainRecord;
      /** Who signed, in the signer wording every page uses (attesters.ts signerLabel). */
      readonly signer: string;
      /** The numbers as the lab signed them: slot path, value as a person reads it. */
      readonly numbers: readonly { readonly path: string; readonly value: string; readonly unit?: string }[];
    }
  | {
      /** The lab's report sealed as a document. `labSignature`: one is kept, but no lab stands behind it. */
      readonly kind: 'document';
      readonly record: StrainRecord;
      readonly labSignature: boolean;
      /**
       * A signature that checks, from a key tied to this record, whose holder nobody vetted: the
       * key's own name, in the signer wording ("signed by a key calling itself “X” (not
       * verified)"). Its numbers are not shown (security review S5).
       */
      readonly unvetted?: string;
    };

/** The potency slots, in order, with their scale (public/schemas/potency-v1.json). */
const POTENCY_SLOTS: readonly { path: string; scale: number; unit: string }[] = [
  'totalThc',
  'delta9Thc',
  'thca',
  'totalCbd',
  'cbda',
  'cbg',
  'totalCannabinoids',
  'moisture',
].map((k) => ({ path: `potency.${k}`, scale: 1000, unit: '%' }));

const shown = (stored: string, scale: number): string => {
  const places = Math.round(Math.log10(scale));
  const s = BigInt(stored)
    .toString()
    .padStart(places + 1, '0');
  return places ? `${s.slice(0, -places)}.${s.slice(-places)}` : s;
};

/**
 * A report line: the lab's numbers only when a lab stands behind them (labStands) and the lab is
 * vetted: VeilCore's operator matched its name to a public listing, or its own website lists the
 * key (attesters.ts signerLabel: `checked`, or `published` and listed). A key that registered
 * itself under any name is not enough (security review S5): its line says so, with no numbers.
 */
export const reportLine = (r: StrainRecord, verdict: LabVerdict, signer: string, vetted = false): ReportLine => {
  if (r.labSignature && r.fieldSet?.schema === POTENCY_SCHEMA && labStands(verdict) && !vetted && signer)
    return { kind: 'document', record: r, labSignature: true, unvetted: signer };
  if (r.labSignature && r.fieldSet?.schema === POTENCY_SCHEMA && labStands(verdict) && vetted)
    return {
      kind: 'lab-signed',
      record: r,
      signer,
      numbers: POTENCY_SLOTS.flatMap((s, i) => {
        const v = r.fieldSet?.values[i];
        return v === null || v === undefined || !/^\d+$/.test(v)
          ? []
          : [{ path: s.path, value: shown(v, s.scale), unit: s.unit }];
      }),
    };
  return { kind: 'document', record: r, labSignature: !!r.labSignature };
};

// ---- the pack -------------------------------------------------------------------------------

/** What the officer types when making the pack. Kept in the page only: never saved, never sent. */
export type PackForm = {
  /** Total plants and plants in flower, as the officer declares them. The batches' sums are a hint only. */
  readonly plants?: number;
  readonly inFlower?: number;
  /** The number of linked patients. A number only. */
  readonly patients?: number;
  /** The association's name and who prepared the pack, as typed: printed on it. */
  readonly association?: string;
  readonly preparedBy?: string;
  /**
   * The officer chose check links that carry each record's sealed details after the #. Off by
   * default: a link then carries the record ID and proof code only (plainCheckLink), so a PDF
   * forwarded from a government inbox doesn't show a grow site to whoever holds it (legal
   * review F-S8).
   */
  readonly linkDetails?: boolean;
};

export type Gap =
  | { readonly kind: 'chromatography'; readonly lot: string }
  | { readonly kind: 'registration'; readonly source: string }
  | { readonly kind: 'source'; readonly name: string }
  /** A linked record held only in a version a correction replaced, the correction not held: left out. */
  | { readonly kind: 'replaced'; readonly name: string }
  | { readonly kind: 'noBatches' }
  | { readonly kind: 'noLots' }
  | { readonly kind: 'plants' }
  | { readonly kind: 'inFlower' }
  | { readonly kind: 'plantsPartial'; readonly n: number }
  | { readonly kind: 'inFlowerPartial'; readonly n: number }
  | { readonly kind: 'patients' }
  | { readonly kind: 'undated'; readonly n: number }
  | { readonly kind: 'unchecked'; readonly n: number }
  /** Dated on a contract VeilCore is still testing: never counted as checked. */
  | { readonly kind: 'testing'; readonly n: number }
  /** Records left off the printed pack: not sealed, or their Midnight date didn't check. */
  | { readonly kind: 'leftOut'; readonly n: number }
  /** Records whose date on the network is later than their document date. */
  | { readonly kind: 'netLater'; readonly n: number }
  | { readonly kind: 'locked'; readonly n: number };

/**
 * The grow batches dated in the period, summed: a hint for the officer, never the declared figure.
 * Each number is summed over the batches that have it, and how many do is kept for each, so a
 * batch with plants but no in-flower count is never counted as 0 in flower.
 */
export type BatchSums = {
  readonly batches: number;
  readonly plants?: number;
  readonly plantsCounted: number;
  readonly inFlower?: number;
  readonly inFlowerCounted: number;
};

export type PackCounts = {
  /** As the officer typed them; undefined when not given. */
  readonly plants?: number;
  readonly inFlower?: number;
  readonly sums: BatchSums;
};

export type PackItem = {
  readonly record: StrainRecord;
  /**
   * On a lot sheet only (lot-sheet.ts): `document`, another document about the lot (a transfer
   * document); `origin-lot`, a lot it was combined or split from; `sender-record`, the sender's
   * own record of a lot of origin received from another holder (lot-sheet.ts originalOf);
   * `discard`, discarded plants or material sealed about the lot.
   */
  readonly role:
    | 'source'
    | 'grow-batch'
    | 'harvest-lot'
    | 'report'
    | 'document'
    | 'origin-lot'
    | 'sender-record'
    | 'discard';
  /** The document date: the date the holder wrote on the record (dayOf). */
  readonly day: string;
  readonly link?: string;
  readonly date?: DateFacts;
  /** The date on Midnight (netDate), when there is one. */
  readonly net?: { readonly at: string; readonly checked: boolean };
  /** This browser looked the date up on Midnight and it did not match: no date, and said so. */
  readonly netFailed?: true;
  /**
   * later: the date on Midnight is more than LATER_TOLERANCE_DAYS after the document date;
   * muchLater: more than MUCH_LATER_DAYS; afterPeriod: after the period's last day. Each way the
   * record shows only that it existed by its date on Midnight (security review S4). Only
   * muchLater and afterPeriod are drawn as a warning box.
   */
  readonly flag?: 'later' | 'muchLater' | 'afterPeriod';
  /**
   * A discard's flag is measured from the date discarded the holder stated, not from its
   * document date: a discard stated as August but sealed in October is flagged as late.
   */
  readonly flagFrom?: 'discarded';
};

export type AuthorityPack = {
  readonly selection: PackSelection;
  readonly madeAt: Date;
  readonly form: PackForm;
  readonly counts: PackCounts;
  readonly reports: ReadonlyMap<string, readonly ReportLine[]>;
  readonly items: readonly PackItem[];
  readonly gaps: readonly Gap[];
  /** The records the pack is made from, and those locked here (sealed with a key this browser doesn't have). */
  readonly held: number;
  /** Of those, the records that go on paper (printable). */
  readonly printed: number;
  readonly locked: number;
};

/** A grow batch's sealed plant counts, from the holder's copy: [plants, in flower]. */
export const batchCounts = (r: StrainRecord): { plants?: number; inFlower?: number } => {
  if (r.fieldSet?.schema !== GROW_BATCH_SCHEMA) return {};
  const n = (v: string | null | undefined) => (v && /^\d+$/.test(v) ? Number(v) : undefined);
  return { plants: n(r.fieldSet.values[0]), inFlower: n(r.fieldSet.values[1]) };
};

const whole = (n: number | undefined): n is number => n !== undefined && Number.isSafeInteger(n) && n >= 0;

/** The grow batches dated in the period, summed number by number (a hint: see BatchSums). */
export const batchSums = (s: PackSelection, onPaper?: (r: StrainRecord) => boolean): BatchSums => {
  const counted = s.batches
    .filter((b) => !b.outside && (!onPaper || onPaper(b.record)))
    .map((b) => batchCounts(b.record));
  const sum = (k: 'plants' | 'inFlower') => {
    const have = counted.flatMap((c) => (c[k] === undefined ? [] : [c[k]]));
    return { total: have.length ? have.reduce((a, n) => a + n, 0) : undefined, n: have.length };
  };
  const p = sum('plants');
  const f = sum('inFlower');
  return {
    batches: counted.length,
    ...(p.total !== undefined ? { plants: p.total } : {}),
    plantsCounted: p.n,
    ...(f.total !== undefined ? { inFlower: f.total } : {}),
    inFlowerCounted: f.n,
  };
};

/** Total plants and plants in flower: only what the officer typed, beside the batches' sums. */
export const countsOf = (s: PackSelection, form: PackForm, onPaper?: (r: StrainRecord) => boolean): PackCounts => ({
  ...(whole(form.plants) ? { plants: form.plants } : {}),
  ...(whole(form.inFlower) ? { inFlower: form.inFlower } : {}),
  // VeilCore's sum, over the batches that print only: the hint on paper adds what's on paper.
  sums: batchSums(s, onPaper),
});

/**
 * The most digits a sealed number may have to be read as a number and added up. The rows and the
 * totals both read slots through sealedValue, so a number shown in a row is always either in its
 * total or makes the total say it was too large to add: never silently left out.
 */
export const MAX_SEALED_DIGITS = 15;

/** A sealed slot as the pack reads it: a number, digits too large to add, or nothing. */
export type Sealed = { readonly n: number } | { readonly tooLarge: string } | undefined;

export const sealedValue = (r: StrainRecord, schema: string, i: number): Sealed => {
  if (r.fieldSet?.schema !== schema) return undefined;
  const v = r.fieldSet.values[i];
  if (!v || !/^\d+$/.test(v)) return undefined;
  const n = Number(v);
  return v.length <= MAX_SEALED_DIGITS && Number.isSafeInteger(n) ? { n } : { tooLarge: v };
};

/**
 * One total: the sum over the records that state the number, and how many of how many do.
 * `tooLarge`: a record states a number too large to add (or the sum would be), so there is no sum.
 */
export type Total = {
  readonly sum?: number;
  readonly counted: number;
  readonly of: number;
  readonly tooLarge?: true;
};

const totalOf = (values: readonly Sealed[]): Total => {
  const stated = values.filter((v): v is NonNullable<Sealed> => v !== undefined);
  const nums = stated.flatMap((v) => ('n' in v ? [v.n] : []));
  const sum = nums.reduce((a, n) => a + n, 0);
  const tooLarge = nums.length < stated.length || !Number.isSafeInteger(sum);
  return {
    ...(stated.length && !tooLarge ? { sum } : {}),
    counted: stated.length,
    of: values.length,
    ...(tooLarge ? { tooLarge: true as const } : {}),
  };
};

/**
 * The period's totals, over the records in it (and on paper, when `onPaper` is given): VeilCore's
 * arithmetic over what the holder sealed, for the cultivation plan's production record (Res. MS
 * 800/2021 art. 4 ter, Personas jurídicas, inc. h). Never a declared figure and never an
 * inventory: nothing here knows what was dispensed, moved or is in stock. A grow batch outside the
 * period (named by a lot in it) is not counted. Each number says how many records state it, so a
 * lot with no dry weight is never read as 0 g.
 *
 * Nothing is counted twice. The harvest figures (lots, plants harvested, fresh and dry weight)
 * add up only lots as harvested: a lot that is neither a part of a split lot nor combined from
 * other lots, by its sealed line (PackSelection.derived), nor about another lot without one
 * (PackSelection.aboutOtherLots, counted on its own line). A part or a combined lot holds material already counted
 * in the lot it came from, whether that lot is in this period, in another, or not held here, so
 * it is only counted on its own line ("parts of split lots", "lots combined"), never in the
 * weights. Its origins outside the period therefore never inflate this period's harvest.
 */
export type PeriodTotals = {
  readonly batches: number;
  /** Plants in the grow batches (grow-batch slot 0). */
  readonly plants: Total;
  /** Lots as harvested only: no parts of split lots and no combined lots. */
  readonly lots: number;
  /** Harvest lot slots 0 to 2 of those lots: plants harvested, fresh weight and dry weight in grams. */
  readonly harvested: Total;
  readonly wetGrams: Total;
  readonly dryGrams: Total;
  readonly discards: number;
  /** Discard slots 0 and 1: plants discarded, weight discarded in grams. */
  readonly plantsDiscarded: Total;
  readonly gramsDiscarded: Total;
  /** Lots combined from other lots, and parts of a split lot: counted, never added into the harvest. */
  readonly combined: number;
  readonly split: number;
  /** Lots about another lot with neither line (PackSelection.aboutOtherLots): counted, not added. */
  readonly unmarked: number;
};

export const HARVEST_LOT_SCHEMA = 'veilcore/schema/harvest-lot/v1';

export const periodTotals = (s: PackSelection, onPaper?: (r: StrainRecord) => boolean): PeriodTotals => {
  const keep = (r: StrainRecord) => !onPaper || onPaper(r);
  const batches = s.batches.filter((b) => !b.outside && keep(b.record)).map((b) => b.record);
  const lots = s.lots.filter(keep);
  const harvested = lots.filter((l) => !s.derived.has(l.id) && !s.aboutOtherLots.has(l.id));
  const discards = s.discards.filter(keep);
  return {
    batches: batches.length,
    plants: totalOf(batches.map((b) => sealedValue(b, GROW_BATCH_SCHEMA, 0))),
    lots: harvested.length,
    harvested: totalOf(harvested.map((l) => sealedValue(l, HARVEST_LOT_SCHEMA, 0))),
    wetGrams: totalOf(harvested.map((l) => sealedValue(l, HARVEST_LOT_SCHEMA, 1))),
    dryGrams: totalOf(harvested.map((l) => sealedValue(l, HARVEST_LOT_SCHEMA, 2))),
    discards: discards.length,
    plantsDiscarded: totalOf(discards.map((d) => sealedValue(d, DISCARD_SCHEMA, 0))),
    gramsDiscarded: totalOf(discards.map((d) => sealedValue(d, DISCARD_SCHEMA, 1))),
    combined: lots.filter((l) => s.derived.get(l.id) === 'combined').length,
    split: lots.filter((l) => s.derived.get(l.id) === 'split').length,
    unmarked: lots.filter((l) => s.aboutOtherLots.has(l.id)).length,
  };
};

/** Facts looked up for the pack, by record ID. */
export type PackFacts = {
  readonly dates: ReadonlyMap<string, DateFacts>;
  /**
   * By lab report record ID: the lab signature's verdict, who signed, and whether that signer is
   * vetted (reportLine), when it has one.
   */
  readonly labs: ReadonlyMap<
    string,
    { readonly verdict: LabVerdict; readonly signer: string; readonly vetted?: boolean }
  >;
  /** By record ID: its check link. */
  readonly links: ReadonlyMap<string, string>;
};

/**
 * Whether a record goes on paper. One not yet sealed has nothing to show an authority, and one with
 * no usable Midnight date must be dated or fixed before sending: they stay in the on-screen
 * preview, counted as a gap, and are left off the printed pack (reviews of PR #320).
 */
export const printable = (i: Pick<PackItem, 'record' | 'netFailed' | 'date'>): boolean =>
  HEX64.test(i.record.recordFingerprint ?? '') &&
  !i.netFailed &&
  // Only a record with a date on Midnight goes on paper: one waiting for its dating group, one whose
  // look-up didn't answer (make the pack again in a minute), and one dated on a contract VeilCore
  // is still testing all stay in the preview, never as an error or instruction on the signed page.
  i.date?.state === 'anchored' &&
  !dateTesting(i.date);

/**
 * Whether the pack has anything to print: a grow batch or a harvest lot that goes on paper. With
 * none, the page offers no print (a signed page about an empty period helps nobody).
 */
export const hasPaper = (pack: Pick<AuthorityPack, 'items'>): boolean =>
  pack.items.some((i) => (i.role === 'grow-batch' || i.role === 'harvest-lot') && printable(i));

/**
 * Records in the order of their date on the network (the one date nobody can type), oldest
 * first; those with none after, by their document date. Ties keep the order they had.
 */
export const byNetDate = (a: PackItem, b: PackItem): number => {
  const ta = a.net ? Date.parse(a.net.at) : NaN;
  const tb = b.net ? Date.parse(b.net.at) : NaN;
  if (!Number.isNaN(ta) && !Number.isNaN(tb)) return ta - tb;
  if (!Number.isNaN(ta)) return -1;
  if (!Number.isNaN(tb)) return 1;
  return a.day.localeCompare(b.day);
};

/**
 * A record's check link with nothing sealed in it: its ID and proof code (and the language), the
 * pack's default and what its QR code carries. Undefined for a record with no proof code.
 */
export const plainCheckLink = (origin: string, r: Pick<StrainRecord, 'id' | 'recordFingerprint'>, lang: string) =>
  HEX64.test(r.recordFingerprint ?? '')
    ? `${origin}${verifyPath(r.id, r.recordFingerprint, lang === 'en' ? {} : { lang })}`
    : undefined;

const HEX64 = /^[0-9a-f]{64}$/;

/** The pack, from the selection, what was looked up, and what the officer typed. */
export const buildPack = (
  selection: PackSelection,
  facts: PackFacts,
  form: PackForm,
  ctx: { readonly madeAt: Date; readonly locked: number; readonly lang?: string },
): AuthorityPack => {
  const lang = ctx.lang ?? 'en';
  const reports = new Map<string, ReportLine[]>();
  for (const lot of selection.lots)
    reports.set(
      lot.id,
      (selection.reports.get(lot.id) ?? []).map((r) => {
        const lab = facts.labs.get(r.id);
        return reportLine(r, lab?.verdict, lab?.signer ?? '', lab?.vetted ?? false);
      }),
    );
  const roleOf = (r: StrainRecord): PackItem['role'] =>
    selection.sources.includes(r)
      ? 'source'
      : isDiscardRecord(r)
        ? 'discard'
        : documentKindOf(r) === 'grow-batch'
          ? 'grow-batch'
          : documentKindOf(r) === 'harvest-lot'
            ? 'harvest-lot'
            : 'report';
  const items: PackItem[] = packRecords(selection)
    .map((r): PackItem => {
      const date = facts.dates.get(r.id);
      const net = netDate(date);
      const day = packDocDay(r, lang);
      const netDay = net ? packDayOf(net.at, lang) : undefined;
      const role = roleOf(r);
      // A discard is measured from the day it was discarded, as stated, when that is earlier.
      const stated = role === 'discard' ? parseDiscardDetails(r.notes).details.discarded : undefined;
      const fromDiscard = !!stated && isCalendarDay(stated) && stated < day;
      const gap = netDay === undefined ? 0 : daysBetween(fromDiscard && stated ? stated : day, netDay);
      // A plant or strain the batches are about is not flagged: it is often sealed long after the
      // date the association gave for it (a mother plant), and it is not part of the period's production.
      const flag =
        netDay === undefined || role === 'source'
          ? undefined
          : netDay > selection.period.to
            ? ('afterPeriod' as const)
            : gap > MUCH_LATER_DAYS
              ? ('muchLater' as const)
              : gap > LATER_TOLERANCE_DAYS
                ? ('later' as const)
                : undefined;
      const netFailed = date?.state === 'anchored' && date.midnight?.check?.status === 'failed';
      return {
        record: r,
        role,
        day,
        ...(facts.links.get(r.id) ? { link: facts.links.get(r.id) } : {}),
        ...(date ? { date } : {}),
        ...(net ? { net } : {}),
        ...(flag ? { flag } : {}),
        ...(netFailed ? { netFailed: true as const } : {}),
        ...(flag && flag !== 'afterPeriod' && fromDiscard ? { flagFrom: 'discarded' as const } : {}),
      };
    })
    .sort(byNetDate);
  const printedIds = new Set(items.filter((i) => printable(i)).map((i) => i.record.id));
  const counts = countsOf(selection, form, (r) => printedIds.has(r.id));

  const gaps: Gap[] = [];
  for (const lot of selection.lots)
    if (!(reports.get(lot.id) ?? []).length) gaps.push({ kind: 'chromatography', lot: lot.refId || lot.strainName });
  if (!selection.lots.length) gaps.push({ kind: 'noLots' });
  if (!selection.batches.some((b) => !b.outside)) gaps.push({ kind: 'noBatches' });
  // Only a variety with nothing written is a gap: pending or the holder's own words show, labelled, in the table.
  for (const s of selection.sources)
    if (registrationStateOf(s).kind === 'none') gaps.push({ kind: 'registration', source: s.strainName });
  for (const m of selection.missingSources) gaps.push({ kind: 'source', name: m.name });
  for (const m of selection.replaced) gaps.push({ kind: 'replaced', name: m.name });
  if (!whole(counts.plants)) gaps.push({ kind: 'plants' });
  if (!whole(counts.inFlower)) gaps.push({ kind: 'inFlower' });
  // About every batch in the period, printed or not: the officer's list, on screen.
  const sums = batchSums(selection);
  if (sums.batches > sums.plantsCounted) gaps.push({ kind: 'plantsPartial', n: sums.batches - sums.plantsCounted });
  if (sums.batches > sums.inFlowerCounted)
    gaps.push({ kind: 'inFlowerPartial', n: sums.batches - sums.inFlowerCounted });
  if (!whole(form.patients)) gaps.push({ kind: 'patients' });
  const undated = items.filter((i) => !i.date || i.date.state !== 'anchored').length;
  if (undated) gaps.push({ kind: 'undated', n: undated });
  // A date on a contract still in testing is its own gap: checked on Midnight, but not for records.
  const testing = items.filter((i) => dateTesting(i.date)).length;
  if (testing) gaps.push({ kind: 'testing', n: testing });
  // The registry's word only: not a look-up that failed (that one is left out, below).
  const unchecked = items.filter(
    (i) => i.date?.state === 'anchored' && !dateChecked(i.date) && !dateTesting(i.date) && !i.netFailed,
  ).length;
  if (unchecked) gaps.push({ kind: 'unchecked', n: unchecked });
  const out = items.filter((i) => !printable(i)).length;
  if (out) gaps.push({ kind: 'leftOut', n: out });
  const later = items.filter((i) => i.flag).length;
  if (later) gaps.push({ kind: 'netLater', n: later });
  if (ctx.locked) gaps.push({ kind: 'locked', n: ctx.locked });

  return {
    selection,
    madeAt: ctx.madeAt,
    form,
    counts,
    reports,
    items,
    gaps,
    held: items.length,
    printed: printedIds.size,
    locked: ctx.locked,
  };
};

/** A gap in the pack's language, one line. */
export const gapWords = (g: Gap, tr: Translator): string => {
  switch (g.kind) {
    case 'chromatography':
      return tr.t('app.pack.gap.chromatography', { lot: g.lot });
    case 'registration':
      return tr.t('app.pack.gap.registration', { name: g.source });
    case 'source':
      return tr.t('app.pack.gap.source', { name: g.name });
    case 'replaced':
      return tr.t('app.pack.gap.replaced', { name: g.name });
    case 'noBatches':
      return tr.t('app.pack.gap.noBatches');
    case 'noLots':
      return tr.t('app.pack.gap.noLots');
    case 'plants':
      return tr.t('app.pack.gap.plants');
    case 'inFlower':
      return tr.t('app.pack.gap.inFlower');
    case 'plantsPartial':
      return tr.tp('app.pack.gap.plantsPartial', g.n);
    case 'inFlowerPartial':
      return tr.tp('app.pack.gap.inFlowerPartial', g.n);
    case 'patients':
      return tr.t('app.pack.gap.patients');
    case 'undated':
      return tr.tp('app.pack.gap.undated', g.n);
    case 'unchecked':
      return tr.tp('app.pack.gap.unchecked', g.n);
    case 'testing':
      return tr.tp('app.pack.gap.testing', g.n);
    case 'netLater':
      return tr.tp('app.pack.gap.netLater', g.n);
    case 'leftOut':
      return tr.tp('app.pack.gap.leftOut', g.n);
    case 'locked':
      return tr.tp('app.pack.gap.locked', g.n);
  }
};
