// A lot sheet (ficha de lote) for one harvest lot (docs/document-chain.md, "A lot sheet"): one
// printable page laid out after the model in Argentina's hemp rules, Res. ARICCAME 69/2026,
// Anexo V art. 12 (items 12.1 to 12.21), which also carries the data Anexo V art. 6 lists for
// each lot. Anexo V art. 7 asks that a lot's origin and movements can be rebuilt from its records:
// the sheet names the records the lot links to, each with its own check link and date.
// That model binds hemp licensees only. Res. MS 1780/2025 sets no lot sheet for an association
// under REPROCANN: for one, the sheet is a practical aid to its production record (art. 4 ter
// inc. h). See docs/argentina-rules.md.
//
// Everything on it is what the holder recorded, read from the records this browser holds:
//   12.6  license number   the lot's own line (chain-details.ts), else its grow batch's
//   12.7  lot ID           the lot's reference, and the lots it was combined or split from
//                          (Anexo V, arts. 8, 9; Anexo I, arts. 82, 83); a lot of origin
//                          received from another holder also by its sender's own record
//   12.8  establishment    the "Site" line the form writes at the start of the notes
//   12.10 variety          the lot's "Variety" line, else its grow batch's, else the name of the
//                          genetics record the batch is about
//   12.11 propagation      what each grow batch was planted from, where from, its lot or label
//   12.12 planting date    each grow batch's planting date
//   12.13 harvest date     the lot's own line
//   12.14 plants harvested and 12.16 biomass (fresh and dry): the lot's sealed numbers
//   12.15 plants discarded the discard records sealed about the lot and about its grow batches
//                          (discard.ts), each by name, and the plants they state: the lot's own
//                          subtotal, and one per batch (a batch can feed several lots)
//   12.18 analytical results: lab reports and certificates of analysis sealed about the lot
//   12.19 movements        transport documents and invoices sealed about the lot
// The rest (who the licensee is, inflorescence weights, destination) is not in
// a VeilCore record: the people's names are typed when printing and never saved (gap list #13),
// the others print as a line to fill in by hand.
//
// Made on this device. Nothing about the lot is sent; making the sheet looks up each record's
// date by its proof code, as the pack for the authority does (authority-pack-gather.ts).
// SPDX-License-Identifier: Apache-2.0

import type { StrainRecord } from './records';
import { KIND_SCHEMA, documentKindOf } from './document-kind';
import { parseChainDetails, type ChainDetails } from './chain-details';
import { aboutIdsOf } from './document-chain';
import { isDocument } from './document-profile';
import { REPORT_TYPES, netDate, packDocDay, type PackFacts, type PackItem } from './authority-pack';
import { DISCARD_SCHEMA, isDiscardRecord } from './discard';
import { latestVersionOf, replacedHere } from './latest-version';

/** The labels the form writes for the site and the variety, in each of the five languages (app.doc.chain.note.*). */
const SITE_LABELS = ['Site', 'Standort', 'Sitio', '場所'];
const VARIETY_LABELS = ['Variety', 'Sorte', 'Variedad', 'Variété', '品種'];

/**
 * The site and variety lines the document form writes first in a batch's or lot's notes (after
 * the details block: document-chain.ts chainNotes), in whichever of the five languages it was
 * sealed in. Only leading lines are read; anything else is the holder's own notes.
 */
export const siteAndVarietyOf = (notesRest: string): { readonly site?: string; readonly variety?: string } => {
  const out: { site?: string; variety?: string } = {};
  for (const line of notesRest.split(/\r\n|\r|\n/)) {
    const m = /^([^:]{1,20}): (.+)$/.exec(line);
    if (!m) break;
    if (SITE_LABELS.includes(m[1]) && out.site === undefined && out.variety === undefined) out.site = m[2].trim();
    else if (VARIETY_LABELS.includes(m[1]) && out.variety === undefined) out.variety = m[2].trim();
    else break;
  }
  return out;
};

/** A batch's or lot's details (chain-details.ts) and its site and variety lines. */
export const lotFactsOf = (r: StrainRecord): ChainDetails & { readonly site?: string; readonly variety?: string } => {
  const kind = documentKindOf(r);
  const { details, rest } = parseChainDetails(kind, r.notes);
  return { ...details, ...(kind ? siteAndVarietyOf(rest) : {}) };
};

/** The lot's sealed numbers (public/schemas/harvest-lot-v1.json): plants harvested, fresh and dry weight in grams. */
export const lotNumbersOf = (
  r: StrainRecord,
): { readonly plants?: number; readonly wetGrams?: number; readonly dryGrams?: number } => {
  if (r.fieldSet?.schema !== KIND_SCHEMA['harvest-lot']) return {};
  const n = (v: string | null | undefined) =>
    v && /^\d{1,15}$/.test(v) && Number.isSafeInteger(Number(v)) ? Number(v) : undefined;
  const [plants, wetGrams, dryGrams] = [0, 1, 2].map((i) => n(r.fieldSet?.values[i]));
  return {
    ...(plants !== undefined ? { plants } : {}),
    ...(wetGrams !== undefined ? { wetGrams } : {}),
    ...(dryGrams !== undefined ? { dryGrams } : {}),
  };
};

/** The plants a discard record states (public/schemas/discard-v1.json, slot 0), whole and safe. */
export const plantsDiscardedOf = (r: StrainRecord): number | undefined => {
  if (!isDiscardRecord(r) || r.fieldSet?.schema !== DISCARD_SCHEMA) return undefined;
  const v = r.fieldSet.values[0];
  return v && /^\d{1,15}$/.test(v) && Number.isSafeInteger(Number(v)) ? Number(v) : undefined;
};

/** One lot's sheet, from the records this browser holds. */
export type LotSheet = {
  readonly lot: StrainRecord;
  /** The lot ID as the holder wrote it, else the record's name. */
  readonly lotId: string;
  readonly facts: ReturnType<typeof lotFactsOf>;
  readonly numbers: ReturnType<typeof lotNumbersOf>;
  /** The harvest lots it was combined or split from: the harvest lots it is about, held here. */
  readonly originLots: readonly StrainRecord[];
  /** The grow batches the lot is about, or its lots of origin are about, held here, with their own details. */
  readonly batches: readonly { readonly record: StrainRecord; readonly facts: ReturnType<typeof lotFactsOf> }[];
  /** The genetics the batches are about: plant or strain records, never documents. */
  readonly sources: readonly StrainRecord[];
  /**
   * Named by the lot or its batches, but not held here: by the name sealed with the link.
   * `replaced`: held only in versions a correction replaced, its latest version not found here
   * (latest-version.ts: not held, deleted, or past the limit of corrections followed); left off
   * the sheet, never printed as if it stood. `kind`: the replaced version's kind, when it is a
   * grow batch or harvest lot, so its line can say what isn't printed.
   */
  readonly missing: readonly {
    readonly id: string;
    readonly name: string;
    readonly replaced?: true;
    readonly kind?: 'grow-batch' | 'harvest-lot';
  }[];
  /**
   * Each lot of origin received from another holder, with its sender's own record: that record's
   * ID and proof code, as the registry keeps them beside the received one (originalOf).
   */
  readonly originals: readonly { readonly received: StrainRecord; readonly original: StrainRecord }[];
  /** Lab reports and certificates of analysis sealed about the lot. */
  readonly reports: readonly StrainRecord[];
  /** Transport documents and invoices sealed about the lot (docs/document-chain.md, transfer documents). */
  readonly transfers: readonly StrainRecord[];
  /** Discarded plants or material sealed about the lot (discard.ts). */
  readonly discards: readonly StrainRecord[];
  /** The plants those discards state, added up; none when no discard states a number of plants. */
  readonly plantsDiscarded?: number;
  /** Each grow batch's own discards (not about the lot too), with the plants they state: a subtotal per batch. */
  readonly batchDiscards: readonly {
    readonly batch: StrainRecord;
    readonly discards: readonly StrainRecord[];
    readonly plants?: number;
  }[];
  /** The license number: the lot's own, else the first grow batch's that has one (and which batch). */
  readonly license?: { readonly value: string; readonly batch?: StrainRecord };
  /** The variety: the lot's own line, else a batch's, else a genetics record's name. */
  readonly variety?: { readonly value: string; readonly from: 'lot' | 'batch' | 'source' };
};

/** How many lots up a chain of combined and split lots the sheet looks for grow batches: well past any real chain. */
export const MAX_LOT_DEPTH = 10;

/** The types a document about the lot is listed under as a movement (12.19). */
export const MOVEMENT_TYPES: readonly string[] = ['transport', 'invoice'];

const HEX64 = /^[0-9a-f]{64}$/;

/**
 * The sender's own record of a record received from another holder, for its proof block: its ID
 * and proof code (receivedFrom, receivedFromCommitment), with the name and date that came with it.
 * The received record is the holder's own, sealed and dated when it was received; this is the one
 * the sender sealed, so its check link and date on Midnight are the sender's. Undefined when the
 * record wasn't received, or the sender's proof code isn't known here.
 */
export const originalOf = (r: StrainRecord): StrainRecord | undefined => {
  const proof = r.receivedFromCommitment;
  if (!r.receivedFrom || r.receivedFrom === r.id || proof === undefined || !HEX64.test(proof)) return undefined;
  return {
    id: r.receivedFrom,
    strainName: r.strainName,
    bredBy: r.bredBy,
    dateCreated: r.dateCreated,
    notes: '',
    loggedAt: r.loggedAt,
    recordFingerprint: proof,
  };
};

const byDate = (a: StrainRecord, b: StrainRecord) =>
  (a.dateCreated ?? '').localeCompare(b.dateCreated ?? '') || a.loggedAt - b.loggedAt || a.id.localeCompare(b.id);

/** The plants a set of discards state, added up; none when none of them states a number of plants. */
export const plantsTotalOf = (discards: readonly StrainRecord[]): number | undefined => {
  const counted = discards.map(plantsDiscardedOf).filter((n): n is number => n !== undefined);
  const total = counted.reduce((a, b) => a + b, 0);
  return counted.length && Number.isSafeInteger(total) ? total : undefined;
};

/**
 * The sheet for a harvest lot, or undefined for any other record. Every link is followed to its
 * latest correction held here (latest-version.ts): a corrected batch or genetics record is read
 * in its corrected form, and a document sealed about a record's earlier version still counts as
 * about it. Replaced records are never listed, and a replaced lot has no sheet of its own
 * (LotSheetPage.tsx points to its latest version's). A record whose newest correction isn't held
 * here is left out and named under `missing` as replaced.
 */
export const lotSheetOf = (lot: StrainRecord, records: readonly StrainRecord[]): LotSheet | undefined => {
  if (documentKindOf(lot) !== 'harvest-lot' || lot.supersededBy) return undefined;
  const latest = latestVersionOf(records);
  const isReplaced = replacedHere(records);
  const live = records.filter((r) => !r.supersededBy);
  const now = (r: StrainRecord) => latest(r.id) ?? r;
  /** Whether a record links to `target`, or to any earlier version of it. */
  const linksTo = (r: StrainRecord, target: StrainRecord) => {
    const t = now(target).id;
    return aboutIdsOf(r).some((id) => latest(id)?.id === t);
  };
  const byId = new Map(records.map((r) => [r.id, r]));
  const missing = new Map<
    string,
    { readonly name: string; readonly replaced?: true; readonly kind?: 'grow-batch' | 'harvest-lot' }
  >();
  const gone = (id: string, name: string) => {
    if (missing.has(id)) return;
    const kind = documentKindOf(byId.get(id));
    missing.set(id, {
      name,
      ...(isReplaced(id) ? { replaced: true as const } : {}),
      ...(isReplaced(id) && (kind === 'grow-batch' || kind === 'harvest-lot') ? { kind } : {}),
    });
  };
  const nameIn = (r: StrainRecord, id: string) => r.document?.about.find((a) => a.recordId === id)?.name || id;
  const batches: StrainRecord[] = [];
  const originLots: StrainRecord[] = [];
  for (const id of aboutIdsOf(lot)) {
    const b = latest(id);
    if (!b) gone(id, nameIn(lot, id));
    else if (documentKindOf(b) === 'grow-batch' && !batches.includes(b)) batches.push(b);
    else if (documentKindOf(b) === 'harvest-lot' && b.id !== now(lot).id && !originLots.includes(b)) originLots.push(b);
  }
  // A combined or split lot: walk up through its lots of origin, and theirs, to the grow batches
  // they came from (Anexo V, art. 7: a lot's origin can be rebuilt), so a part split from a
  // combined lot still has its planting lines. At most MAX_LOT_DEPTH lots up, each lot once, so a
  // loop of links stops.
  const visited = new Set([now(lot).id, ...originLots.map((o) => o.id)]);
  let level: StrainRecord[] = originLots;
  for (let depth = 0; depth < MAX_LOT_DEPTH && level.length; depth++) {
    const next: StrainRecord[] = [];
    for (const o of level)
      for (const id of aboutIdsOf(o)) {
        const r = latest(id);
        // Replaced, its latest version not found here: named as replaced, as a direct link is.
        if (!r) {
          if (isReplaced(id)) gone(id, nameIn(o, id));
          continue;
        }
        if (documentKindOf(r) === 'grow-batch' && !batches.includes(r)) batches.push(r);
        else if (documentKindOf(r) === 'harvest-lot' && !visited.has(r.id)) {
          visited.add(r.id);
          next.push(r);
        }
      }
    level = next;
  }
  const sources = new Map<string, StrainRecord>();
  for (const b of batches)
    for (const id of aboutIdsOf(b)) {
      const s = latest(id);
      if (s && !isDocument(s)) sources.set(s.id, s);
      else if (!s) gone(id, nameIn(b, id));
    }
  const about = live.filter((r) => r.id !== now(lot).id && isDocument(r) && linksTo(r, lot)).sort(byDate);
  const facts = lotFactsOf(lot);
  const batchFacts = batches.map((record) => ({ record, facts: lotFactsOf(record) }));
  const licensed = batchFacts.find((b) => b.facts.license);
  const varietyBatch = batchFacts.find((b) => b.facts.variety);
  const firstSource = [...sources.values()][0];
  // 12.15: the lot's own discards, then each grow batch's (plants are discarded while growing,
  // against the batch). A batch can feed several lots, so its discards are a subtotal of their
  // own, never added into the lot's. Each discard is counted once, first where it is about the lot.
  const discards = about.filter((r) => isDiscardRecord(r));
  const counted = new Set(discards.map((r) => r.id));
  const batchDiscards = batches.flatMap((batch) => {
    const ds = live.filter((r) => isDiscardRecord(r) && !counted.has(r.id) && linksTo(r, batch)).sort(byDate);
    for (const d of ds) counted.add(d.id);
    const plants = plantsTotalOf(ds);
    return ds.length ? [{ batch, discards: ds, ...(plants !== undefined ? { plants } : {}) }] : [];
  });
  const plantsDiscarded = plantsTotalOf(discards);
  return {
    lot,
    lotId: lot.refId?.trim() || lot.strainName || lot.id,
    facts,
    numbers: lotNumbersOf(lot),
    originLots,
    batches: batchFacts,
    sources: [...sources.values()],
    missing: [...missing].map(([id, m]) => ({ id, ...m })),
    originals: originLots.flatMap((received) => {
      const original = originalOf(received);
      return original ? [{ received, original }] : [];
    }),
    reports: about.filter((r) => !documentKindOf(r) && REPORT_TYPES.includes(r.document?.type ?? '')),
    transfers: about.filter((r) => !documentKindOf(r) && MOVEMENT_TYPES.includes(r.document?.type ?? '')),
    discards,
    ...(plantsDiscarded !== undefined ? { plantsDiscarded } : {}),
    batchDiscards,
    ...(facts.license
      ? { license: { value: facts.license } }
      : licensed?.facts.license
        ? { license: { value: licensed.facts.license, batch: licensed.record } }
        : {}),
    ...(facts.variety
      ? { variety: { value: facts.variety, from: 'lot' as const } }
      : varietyBatch?.facts.variety
        ? { variety: { value: varietyBatch.facts.variety, from: 'batch' as const } }
        : firstSource
          ? { variety: { value: firstSource.strainName || firstSource.id, from: 'source' as const } }
          : {}),
  };
};

/** Every discard on 12.15: the lot's own, then each grow batch's. */
export const allDiscards = (s: LotSheet): StrainRecord[] => [
  ...s.discards,
  ...s.batchDiscards.flatMap((b) => b.discards),
];

/** Discards are recorded but none states a number of plants: 12.15 still needs the count by hand. */
export const discardCountMissing = (s: LotSheet): boolean =>
  allDiscards(s).length > 0 && s.plantsDiscarded === undefined && s.batchDiscards.every((b) => b.plants === undefined);

/**
 * Every record whose check link and date the sheet shows, each once: the lot first, its lots of
 * origin (a received one followed by its sender's own record), up its chain, then about it.
 */
export const sheetRecords = (s: LotSheet): StrainRecord[] => {
  const seen = new Map<string, StrainRecord>();
  for (const r of [
    s.lot,
    ...s.originLots.flatMap((o) => [o, ...s.originals.filter((x) => x.received === o).map((x) => x.original)]),
    ...s.batches.map((b) => b.record),
    ...s.sources,
    ...s.reports,
    ...s.transfers,
    ...allDiscards(s),
  ])
    seen.set(r.id, r);
  return [...seen.values()];
};

/** Each record as the sheet shows its proof: the date written on it, its date on Midnight, its check link. */
export const sheetItems = (s: LotSheet, facts: Pick<PackFacts, 'dates' | 'links'>, lang: string): PackItem[] =>
  sheetRecords(s).map((r): PackItem => {
    const date = facts.dates.get(r.id);
    const net = netDate(date);
    const netFailed = date?.state === 'anchored' && date.midnight?.check?.status === 'failed';
    const role: PackItem['role'] =
      r.id === s.lot.id
        ? 'harvest-lot'
        : s.originLots.includes(r)
          ? 'origin-lot'
          : s.originals.some((o) => o.original === r)
            ? 'sender-record'
            : documentKindOf(r) === 'grow-batch'
              ? 'grow-batch'
              : s.sources.includes(r)
                ? 'source'
                : s.reports.includes(r)
                  ? 'report'
                  : allDiscards(s).includes(r)
                    ? 'discard'
                    : 'document';
    const link = facts.links.get(r.id);
    return {
      record: r,
      role,
      day: packDocDay(r, lang),
      ...(link ? { link } : {}),
      ...(date ? { date } : {}),
      ...(net ? { net } : {}),
      ...(netFailed ? { netFailed: true as const } : {}),
    };
  });
