// The pack for the authority (authority-pack.ts, authority-pack-gather.ts): which records it
// covers, the plant counts and where they come from, missing chromatography found and listed
// first, a lab's numbers shown only when a lab stands behind them (claim-call.ts labStands), the
// dates worded as the check pages word them, the variety registration number sealed in a plant's
// notes, and the number of linked patients never in any request.
// SPDX-License-Identifier: Apache-2.0
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  REGISTRATION_SEALED_FROM,
  batchSums,
  buildPack,
  byNetDate,
  hasPaper,
  netDate,
  packDay,
  packMoment,
  plainCheckLink,
  printable,
  countsOf,
  dateChecked,
  dateLines,
  dateTesting,
  dayOf,
  gapWords,
  isChromatographyReport,
  lastSixMonths,
  localDay,
  monthsBefore,
  packRecords,
  periodTotals,
  permitYear,
  registrationOf,
  reportLine,
  selectPack,
  type DateFacts,
  type PackFacts,
} from './authority-pack';
import { dateFactsOf, gatherPackFacts } from './authority-pack-gather';
import { checkProof, proofFor } from './proofs';
import { buildBatch } from 'veilcore-records';
import { KIND_SCHEMA_ID } from './document-kind';
import { DISCARD_SCHEMA, DISCARD_SCHEMA_ID } from './discard';
import { DOCUMENT_PROFILE } from './document-profile';
import { emptyOrigin, originNotes, parseOriginBlock } from './origin-notes';
import { emptyDraft, sealInputOf, parseDraft } from '../components/flow/log-flow-state';
import { stageNotes } from '../components/stage/stage-notes';
import type { StrainRecord } from './records';
import { enT, makeTranslator, type Translator } from '../i18n/translate';
import { appEs } from '../i18n/app/es';
import { appDe } from '../i18n/app/de';
import { appFr } from '../i18n/app/fr';
import { appJa } from '../i18n/app/ja';
import React from 'react';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  PACK_PRINT_STYLES,
  PackDocument,
  filesToAttach,
  filesToAttachOnPaper,
} from '../components/authority-pack/PackDocument';

// A pack in any language but Spanish is on this device's clock (authority-pack.ts packOffset): the
// tests run on UTC, so their expected times don't depend on the machine.
process.env.TZ = 'UTC';

const es = makeTranslator('es', appEs);
/** Sealed after, and before, the plant form started writing "Variety registration:" lines. */
const AFTER = Date.parse('2026-11-20T12:00:00Z');
const BEFORE = Date.parse('2026-10-01T12:00:00Z');
const PERIOD = { from: '2026-05-19', to: '2026-11-18' };
const PATIENTS = 7349;

/** 64 hex with no 7, so the patient number can't turn up inside one by chance. */
const fp = (n: number): string => n.toString(16).padStart(64, 'b').replace(/7/g, 'c');

const plant = (id: string, over: Partial<StrainRecord> = {}): StrainRecord => {
  const r: StrainRecord = {
    id,
    strainName: `Plant ${id}`,
    bredBy: 'E2E association (test data)',
    dateCreated: '2025-01-10',
    notes: '',
    loggedAt: Date.parse('2025-01-10T12:00:00Z'),
    recordFingerprint: fp(id.length * 97 + id.charCodeAt(id.length - 1)),
    ...over,
  };
  return r;
};

const doc = (
  id: string,
  over: Partial<StrainRecord> & { type?: string; about?: string[]; kind?: 'grow-batch' | 'harvest-lot' } = {},
): StrainRecord => {
  const { type = 'other', about = [], kind, ...rest } = over;
  return plant(id, {
    profile: DOCUMENT_PROFILE,
    strainName: `Doc ${id}`,
    refId: id,
    document: { type, issuer: '', files: [], about: about.map((a) => ({ name: `Named ${a}`, recordId: a })) },
    ...(kind
      ? {
          fieldSchema: KIND_SCHEMA_ID[kind],
          fieldSetRoot: 'cd'.repeat(32),
          fieldSet: {
            schema: kind === 'grow-batch' ? 'veilcore/schema/grow-batch/v1' : 'veilcore/schema/harvest-lot/v1',
            values: [null, null, null],
            fieldSecret: '',
          },
        }
      : {}),
    ...rest,
  } as Partial<StrainRecord>);
};

const counted = (r: StrainRecord, values: (string | null)[]): StrainRecord => {
  if (!r.fieldSet) throw new Error('not a chain record');
  return { ...r, fieldSet: { ...r.fieldSet, values } };
};

/** A small production chain: a plant with a registration, one without, batches, lots and reports. */
const chain = () => {
  // Sealed once the plant form wrote registration lines (REGISTRATION_SEALED_FROM).
  const source = plant('VEIL-SRC1', {
    notes: originNotes({ ...emptyOrigin(), registration: 'INASE RNC 12345' }, 'Mother room.'),
    loggedAt: AFTER,
  });
  const bare = plant('VEIL-SRC2', { strainName: 'Unregistered line' });
  const b1 = counted(doc('B-0042', { kind: 'grow-batch', about: [source.id], dateCreated: '2026-06-02' }), [
    '120',
    '80',
    '1250',
  ]);
  const b2 = counted(doc('B-0043', { kind: 'grow-batch', about: [bare.id], dateCreated: '2026-07-15' }), [
    '30',
    '12',
    null,
  ]);
  // Before the period, but a lot in the period is about it.
  const old = counted(doc('B-0010', { kind: 'grow-batch', about: [source.id], dateCreated: '2026-04-01' }), [
    '50',
    '0',
    null,
  ]);
  // Out of the period altogether.
  const later = counted(doc('B-0099', { kind: 'grow-batch', about: [source.id], dateCreated: '2026-12-01' }), [
    '999',
    '999',
    null,
  ]);
  const lot1 = counted(doc('L-0007', { kind: 'harvest-lot', about: [b1.id], dateCreated: '2026-09-10' }), [
    '118',
    '51200',
    '10400',
  ]);
  const lot2 = counted(doc('L-0008', { kind: 'harvest-lot', about: [old.id], dateCreated: '2026-06-20' }), [
    '48',
    null,
    null,
  ]);
  const lot3 = counted(doc('L-0009', { kind: 'harvest-lot', about: [b2.id], dateCreated: '2026-10-01' }), [
    '30',
    null,
    null,
  ]);
  const coa = doc('COA-7', { type: 'certificate-of-analysis', about: [lot1.id], dateCreated: '2026-09-20' });
  // Not chromatography: a lab result v2, and a report of genetic numbers.
  const pathogen = doc('LR-2', { type: 'lab-report', about: [lot3.id], labResult: {} as never });
  const genetic = doc('LR-3', {
    type: 'lab-report',
    about: [lot3.id],
    fieldSchema: 'ef'.repeat(32),
    fieldSet: { schema: 'veilcore/schema/variety-identity/v1', values: [], fieldSecret: '' },
  });
  // A corrected original is left out; its later version stands in.
  const superseded = {
    ...doc('COA-OLD', { type: 'certificate-of-analysis', about: [lot3.id] }),
    supersededBy: 'COA-NEW',
  };
  return { source, bare, b1, b2, old, later, lot1, lot2, lot3, coa, pathogen, genetic, superseded };
};

const all = (c: ReturnType<typeof chain>) => Object.values(c);

const noFacts: PackFacts = { dates: new Map(), labs: new Map(), links: new Map() };
const ctx = { madeAt: new Date('2026-11-18T15:00:00Z'), locked: 0 };

describe('the period', () => {
  it('six months back includes both ends, and a short month is not overrun', () => {
    expect(lastSixMonths('2026-11-18')).toEqual({ from: '2026-05-19', to: '2026-11-18' });
    expect(monthsBefore('2026-08-31', 6)).toBe('2026-03-01');
    expect(monthsBefore('2028-08-31', 6)).toBe('2028-03-01');
  });
  it('a permit runs one year from its start, the anniversary not included (art. 10, Res. MS 800/2021 as replaced by Res. MS 1780/2025)', () => {
    expect(permitYear('2026-03-10')).toEqual({ from: '2026-03-10', to: '2027-03-09' });
    expect(permitYear('2028-02-29')).toEqual({ from: '2028-02-29', to: '2029-02-28' });
  });
  it('a record’s day is the date written on it, else the day it was sealed', () => {
    expect(dayOf({ dateCreated: '2026-06-02', loggedAt: 0 })).toBe('2026-06-02');
    expect(dayOf({ dateCreated: '', loggedAt: Date.parse('2026-07-01T12:00:00Z') })).toBe('2026-07-01');
  });
  it('a record sealed in the evening in Argentina is on that day, not the next UTC day', () => {
    const tz = process.env.TZ;
    process.env.TZ = 'America/Argentina/Buenos_Aires';
    try {
      // 22:30 in Buenos Aires on 18 November is 01:30 UTC on the 19th.
      const evening = Date.parse('2026-11-19T01:30:00Z');
      expect(localDay(evening)).toBe('2026-11-18');
      expect(dayOf({ dateCreated: '', loggedAt: evening })).toBe('2026-11-18');
      // So a period ending on the officer's "today" still holds it.
      const lot = doc('L-EVE', { kind: 'harvest-lot', dateCreated: '', loggedAt: evening });
      expect(selectPack([lot], { from: '2026-05-19', to: '2026-11-18' }).lots.map((r) => r.id)).toEqual(['L-EVE']);
    } finally {
      if (tz === undefined) delete process.env.TZ;
      else process.env.TZ = tz;
    }
  });
});

describe('which records a pack covers', () => {
  it('takes the batches and lots of the period, the batch an in-period lot names, and their sources', () => {
    const c = chain();
    const s = selectPack(all(c), PERIOD);
    expect(s.lots.map((r) => r.id)).toEqual(['L-0008', 'L-0007', 'L-0009']);
    expect(s.batches.map((b) => [b.record.id, b.outside])).toEqual([
      ['B-0010', true],
      ['B-0042', false],
      ['B-0043', false],
    ]);
    expect(s.sources.map((r) => r.id).sort()).toEqual(['VEIL-SRC1', 'VEIL-SRC2']);
    expect(packRecords(s).map((r) => r.id)).not.toContain('B-0099');
  });

  it('a lot’s chromatography is a lab report or COA about it; a lab result v2, genetic numbers and a corrected original are not', () => {
    const c = chain();
    expect(isChromatographyReport(c.coa)).toBe(true);
    expect(isChromatographyReport(c.pathogen)).toBe(false);
    expect(isChromatographyReport(c.genetic)).toBe(false);
    const s = selectPack(all(c), PERIOD);
    expect(s.reports.get('L-0007')?.map((r) => r.id)).toEqual(['COA-7']);
    expect(s.reports.get('L-0009')).toEqual([]);
    expect(s.reports.get('L-0008')).toEqual([]);
  });

  it('follows a corrected batch and lot to their corrections: a report about the lot’s earlier version still counts', () => {
    const c = chain();
    // B-0010 (before the period, named by L-0008) was corrected; L-0009 was corrected too.
    const oldBatch = { ...c.old, supersededBy: 'B-0010c' };
    const newBatch = { ...c.old, id: 'B-0010c', dateCreated: '2026-04-02' };
    const oldLot = { ...c.lot3, supersededBy: 'L-0009c' };
    const newLot = { ...c.lot3, id: 'L-0009c' };
    const coa = doc('COA-9', { type: 'certificate-of-analysis', about: [oldLot.id], dateCreated: '2026-10-05' });
    const s = selectPack([c.source, c.bare, c.b2, oldBatch, newBatch, c.lot2, oldLot, newLot, coa], PERIOD);
    expect(s.lots.map((r) => r.id)).toEqual(['L-0008', 'L-0009c']);
    expect(s.batches.map((b) => [b.record.id, b.outside])).toEqual([
      ['B-0010c', true],
      ['B-0043', false],
    ]);
    expect(s.reports.get('L-0009c')?.map((r) => r.id)).toEqual(['COA-9']);
    expect(packRecords(s).map((r) => r.id)).not.toContain('B-0010');
  });

  it('a correction not in this browser: the replaced batch and source are left out and listed as replaced, never printed as current', () => {
    const c = chain();
    // B-0010 (named by L-0008) and VEIL-SRC2 (named by B-0043) were corrected; the corrections aren't here.
    const oldBatch = { ...c.old, supersededBy: 'B-0010c' };
    const oldSource = { ...c.bare, supersededBy: 'VEIL-SRC2c' };
    const s = selectPack([c.source, oldSource, c.b2, oldBatch, c.lot2], PERIOD);
    expect(s.batches.map((b) => b.record.id)).toEqual(['B-0043']);
    expect(s.sources).toEqual([]);
    expect(s.missingSources).toEqual([]);
    expect(s.replaced).toEqual([
      { id: 'B-0010', name: 'Named B-0010' },
      { id: 'VEIL-SRC2', name: 'Named VEIL-SRC2' },
    ]);
    expect(packRecords(s).map((r) => r.id)).not.toContain('B-0010');
    expect(packRecords(s).map((r) => r.id)).not.toContain('VEIL-SRC2');
    const p = buildPack(s, noFacts, {}, ctx);
    expect(p.gaps).toContainEqual({ kind: 'replaced', name: 'Named B-0010' });
    expect(gapWords({ kind: 'replaced', name: 'Named B-0010' }, enT)).toBe(
      'Named B-0010: replaced by a correction, and its latest version can’t be found in this browser, so the pack leaves it out.',
    );
  });

  it('lists a source a batch names but this browser doesn’t hold, by the name sealed in the batch', () => {
    const lone = counted(doc('B-0050', { kind: 'grow-batch', about: ['VEIL-GONE'], dateCreated: '2026-06-01' }), [
      '5',
      '5',
      null,
    ]);
    const s = selectPack([lone], PERIOD);
    expect(s.missingSources).toEqual([{ id: 'VEIL-GONE', name: 'Named VEIL-GONE' }]);
    const p = buildPack(s, noFacts, {}, ctx);
    expect(p.gaps).toContainEqual({ kind: 'source', name: 'Named VEIL-GONE' });
  });
});

describe('plant counts: typed by the officer, the batches summed as a hint only', () => {
  it('sums each number over the batches that have it, never one from outside the period', () => {
    const c = chain();
    expect(batchSums(selectPack(all(c), PERIOD))).toEqual({
      batches: 2,
      plants: 150,
      plantsCounted: 2,
      inFlower: 92,
      inFlowerCounted: 2,
    });
  });
  it('the declared figures are only what was typed: the sums never fill them', () => {
    const c = chain();
    const s = selectPack(all(c), PERIOD);
    const untyped = buildPack(s, noFacts, {}, ctx);
    expect(untyped.counts.plants).toBeUndefined();
    expect(untyped.counts.inFlower).toBeUndefined();
    expect(untyped.gaps).toContainEqual({ kind: 'plants' });
    expect(untyped.gaps).toContainEqual({ kind: 'inFlower' });
    const typed = buildPack(s, noFacts, { plants: 140, inFlower: 90 }, ctx);
    // VeilCore's sum on paper adds only batches that print: none here, with no date on Midnight.
    expect(typed.counts).toMatchObject({ plants: 140, inFlower: 90, sums: { batches: 0 } });
    expect(batchSums(s)).toMatchObject({ plants: 150, inFlower: 92 });
    expect(typed.gaps.map((g) => g.kind)).not.toContain('plants');
    expect(typed.gaps.map((g) => g.kind)).not.toContain('inFlower');
    // Half typed: the other half is a gap of its own.
    const half = buildPack(s, noFacts, { plants: 140 }, ctx);
    expect(half.gaps).toContainEqual({ kind: 'inFlower' });
    expect(half.gaps.map((g) => g.kind)).not.toContain('plants');
    expect(countsOf(s, { plants: 0 })).toMatchObject({ plants: 0 });
  });
  it('a batch with plants but no in-flower count is never counted as 0 in flower, and the reverse', () => {
    const c = chain();
    const plantsOnly = counted(c.b1, ['120', null, null]);
    const flowerOnly = counted(c.b2, [null, '12', null]);
    const s = selectPack([c.source, c.bare, plantsOnly, flowerOnly], PERIOD);
    expect(batchSums(s)).toEqual({ batches: 2, plants: 120, plantsCounted: 1, inFlower: 12, inFlowerCounted: 1 });
    const p = buildPack(s, noFacts, { plants: 1, inFlower: 1 }, ctx);
    expect(p.gaps).toContainEqual({ kind: 'plantsPartial', n: 1 });
    expect(p.gaps).toContainEqual({ kind: 'inFlowerPartial', n: 1 });
    expect(gapWords({ kind: 'inFlowerPartial', n: 1 }, es)).toBe(
      'Un lote de cultivo del período no tiene sellado el recuento de plantas en floración.',
    );
    // No counts sealed at all: no sums.
    expect(batchSums(selectPack([c.source, counted(c.b1, [null, null, null])], PERIOD))).toEqual({
      batches: 1,
      plantsCounted: 0,
      inFlowerCounted: 0,
    });
  });
});

describe('gaps, listed before anything else', () => {
  it('finds every lot with no chromatography report, and the source with no registration number', () => {
    const c = chain();
    const p = buildPack(selectPack(all(c), PERIOD), noFacts, { patients: PATIENTS }, ctx);
    const kinds = p.gaps.map((g) => g.kind);
    expect(p.gaps.filter((g) => g.kind === 'chromatography')).toEqual([
      { kind: 'chromatography', lot: 'L-0008' },
      { kind: 'chromatography', lot: 'L-0009' },
    ]);
    expect(p.gaps).toContainEqual({ kind: 'registration', source: 'Unregistered line' });
    expect(p.gaps).not.toContainEqual({ kind: 'registration', source: 'Plant VEIL-SRC1' });
    expect(kinds).not.toContain('patients');
    // "Made from N VeilCore records": the ones the pack covers, not everything in the browser.
    expect(p.held).toBe(packRecords(p.selection).length);
    // No dates were looked up here: every record is "not dated yet", and says so.
    expect(p.gaps).toContainEqual({ kind: 'undated', n: packRecords(p.selection).length });
    expect(gapWords({ kind: 'chromatography', lot: 'L-0008' }, es)).toBe(
      'Lote L-0008: falta el informe cromatográfico.',
    );
  });
  it('a pack with no patient count says it is missing; one with every report has no chromatography gap', () => {
    const c = chain();
    const p = buildPack(selectPack([c.source, c.b1, c.lot1, c.coa], PERIOD), noFacts, {}, ctx);
    expect(p.gaps.map((g) => g.kind)).toContain('patients');
    expect(p.gaps.some((g) => g.kind === 'chromatography')).toBe(false);
  });
  it('counts records locked in this browser, which a pack leaves out', () => {
    const c = chain();
    const p = buildPack(selectPack(all(c), PERIOD), noFacts, {}, { ...ctx, locked: 2 });
    expect(p.gaps).toContainEqual({ kind: 'locked', n: 2 });
    expect(gapWords({ kind: 'locked', n: 2 }, enT)).toMatch(/^2 VeilCore records in this browser are locked/);
  });
});

describe('a lab’s numbers, only when a lab stands behind them (labStands)', () => {
  const signed = (): StrainRecord =>
    doc('COA-S', {
      type: 'certificate-of-analysis',
      about: ['L-0007'],
      labSignature: { key: 'k', record: 'r', about: 'a' } as never,
      fieldSchema: 'aa'.repeat(32),
      fieldSet: {
        schema: 'veilcore/schema/potency/v1',
        values: ['21500', null, null, '700', null, null, '24100', '9800'],
        fieldSecret: '',
      },
    });
  const bound = { ok: true, lab: { ok: true, signer: { kind: 'bound' } } };

  it('shows the numbers, as the lab signed them, for a lab that is identified and hasn’t withdrawn', () => {
    const line = reportLine(signed(), bound, 'Signed by Example Lab.', true);
    expect(line.kind).toBe('lab-signed');
    if (line.kind !== 'lab-signed') return;
    expect(line.numbers).toEqual([
      { path: 'potency.totalThc', value: '21.500', unit: '%' },
      { path: 'potency.totalCbd', value: '0.700', unit: '%' },
      { path: 'potency.totalCannabinoids', value: '24.100', unit: '%' },
      { path: 'potency.moisture', value: '9.800', unit: '%' },
    ]);
  });

  it('a key nobody vetted (it named itself): no numbers, and the pack says so in print (security review S5)', () => {
    const who = 'Signed by a key named “Laboratorio Central” (name not checked)';
    const line = reportLine(signed(), bound, who, false);
    expect(line).toMatchObject({ kind: 'document', labSignature: true, unvetted: who });
    expect('numbers' in line).toBe(false);
    const c = chain();
    const r = signed();
    const s = selectPack([c.source, c.b1, c.lot1, r], PERIOD);
    const facts: PackFacts = { ...noFacts, labs: new Map([[r.id, { verdict: bound, signer: who, vetted: false }]]) };
    const html = renderToStaticMarkup(
      React.createElement(PackDocument, { pack: buildPack(s, facts, {}, ctx), tr: enT }),
    );
    // In the printed part of the pack (nothing around it is data-no-print), with no number.
    const at = html.indexOf('data-lab-unvetted');
    expect(at).toBeGreaterThan(html.indexOf('data-pack-section="chromatography"'));
    expect(html.slice(at, at + 400)).toContain(
      `${who}. VeilCore has not verified who holds that key, so its numbers are not shown here.`,
    );
    expect(html).not.toContain('21.500');
    // Vetted: the numbers.
    const vetted: PackFacts = { ...noFacts, labs: new Map([[r.id, { verdict: bound, signer: who, vetted: true }]]) };
    expect(buildPack(s, vetted, {}, ctx).reports.get('L-0007')?.[0].kind).toBe('lab-signed');
  });

  it('shows the sealed document and no numbers for every other verdict', () => {
    for (const v of [
      undefined,
      { ok: false, lab: { ok: true, signer: { kind: 'bound' } } },
      { ok: true, lab: { ok: false, signer: { kind: 'bound' } } },
      { ok: true, lab: { ok: true, signer: { kind: 'none' } } },
      { ok: true, lab: { ok: true, signer: { kind: 'retracted' } } },
      { ok: true, lab: { ok: true, signer: { kind: 'conflict' } } },
      { ok: true, lab: { ok: true } },
    ]) {
      const line = reportLine(signed(), v, 'Signed by Example Lab.');
      expect(line).toMatchObject({ kind: 'document', labSignature: true });
      expect('numbers' in line).toBe(false);
    }
  });

  it('through the pack: the lot’s line follows the lab verdict that was looked up', () => {
    const c = chain();
    const r = signed();
    const s = selectPack([c.source, c.b1, c.lot1, r], PERIOD);
    const facts = (verdict: unknown): PackFacts => ({
      ...noFacts,
      labs: new Map([[r.id, { verdict: verdict as never, signer: 'Signed by Example Lab.', vetted: true }]]),
    });
    expect(buildPack(s, facts(bound), {}, ctx).reports.get('L-0007')?.[0].kind).toBe('lab-signed');
    expect(
      buildPack(s, facts({ ok: true, lab: { ok: true, signer: { kind: 'none' } } }), {}, ctx).reports.get('L-0007')?.[0]
        .kind,
    ).toBe('document');
    // A signed report still covers the lot: it is there, only its numbers aren't shown.
    expect(buildPack(s, noFacts, {}, ctx).gaps.some((g) => g.kind === 'chromatography')).toBe(false);
  });
});

describe('what each date rests on', () => {
  const tx = 'ab'.repeat(32);
  /** A date checked on Midnight; version 1, the public contract, unless said. */
  const checked = (network: string, version: string | undefined = 'v1'): DateFacts => ({
    state: 'anchored',
    midnight: {
      network,
      txHash: tx,
      reportedAt: '2026-09-21T10:00:00Z',
      check: {
        status: 'checked',
        txHash: tx,
        blockHeight: 4242,
        blockTime: Date.parse('2026-09-21T10:02:00Z'),
        indexers: 2,
        ...(version ? { contract: { version, address: 'cd'.repeat(32) } } : {}),
      } as never,
    },
  });
  const reported: DateFacts = {
    state: 'anchored',
    midnight: {
      network: 'mainnet',
      txHash: tx,
      reportedAt: '2026-09-21T10:00:00Z',
      check: { status: 'unreachable', reason: 'x' },
    },
  };

  it('says "checked" only when this browser found the batch root on Midnight', () => {
    expect(dateChecked(checked('mainnet'))).toBe(true);
    expect(dateChecked(checked('preview'))).toBe(false);
    expect(dateChecked(reported)).toBe(false);
    expect(dateLines(checked('mainnet'), enT)[0]).toMatch(/^On Midnight’s main network: checked by this browser/);
    const r = dateLines(reported, enT).join(' ');
    expect(r).toContain('2026-09-21 10:00 UTC, as VeilCore’s registry reports it. Not checked by this browser');
    expect(r).not.toMatch(/checked by this browser when/);
    expect(dateLines(reported, es)[0]).toContain('según informa el servidor de registros de VeilCore. No comprobado');
  });

  it('a test network is practice data; a failed look-up says not to rely on the date', () => {
    expect(dateLines(checked('preview'), enT)[0]).toContain('A test network: practice data, not a real date.');
    const failed: DateFacts = {
      state: 'anchored',
      midnight: { network: 'mainnet', check: { status: 'failed', reason: 'no such transaction' } },
    };
    const line = dateLines(failed, enT)[0];
    expect(line).toContain('not confirmed.');
    expect(line).toContain('Don’t rely on that date');
    // The look-up's reason is English and technical: never put into the pack's language.
    expect(line).not.toContain('no such transaction');
    expect(dateLines(failed, es)[0]).not.toContain('no such transaction');
  });

  it('a timestamp more than 24 hours before the Midnight date this browser checked: the dates disagree, in five languages', () => {
    // checked('mainnet') is Midnight block time 2026-09-21 10:02 UTC.
    const withToken = (genTime: string, d: DateFacts = checked('mainnet')): DateFacts => ({
      ...d,
      tsa: { genTime, tsa: 'https://tsa.example/' },
    });
    const early = withToken('2026-09-19T10:00:00Z');
    const en = dateLines(early, enT).join(' ');
    expect(en).toContain(
      'The dates disagree: this timestamp is more than 24 hours before the Midnight date this browser checked (2026-09-21 10:02 UTC). Rely on the Midnight date: a timestamp can’t make the record’s date earlier.',
    );
    expect(en).not.toMatch(/forg|conflict/i);
    const words: [Translator, string][] = [
      [makeTranslator('de', appDe), 'Die Daten weichen ab'],
      [es, 'Las fechas no coinciden'],
      [makeTranslator('fr', appFr), 'Les dates ne concordent pas'],
      [makeTranslator('ja', appJa), '日付が食い違っています'],
    ];
    for (const [tr, w] of words) {
      const line = dateLines(early, tr).join(' ');
      expect(line).toContain(w);
      // A Spanish pack is in Argentina's time (UTC−3), dd/mm/aaaa; the others in UTC.
      expect(line).toContain(tr.lang === 'es' ? '21/09/2026 07:02 (hora de Argentina, UTC−3)' : '2026-09-21 10:02 UTC');
    }
    // Within 24 hours, or later: no line.
    expect(dateLines(withToken('2026-09-20T10:03:00Z'), enT).join(' ')).not.toContain('The dates disagree');
    expect(dateLines(withToken('2026-11-06T00:39:00Z'), enT).join(' ')).not.toContain('The dates disagree');
    // A batch dated late is said plainly, never as a wrong or forged timestamp.
    expect(en).toContain('A batch is sometimes dated on Midnight or Bitcoin days late');
    // A Midnight check that failed: the timestamp wasn't compared, in every language.
    const failed = withToken('2026-09-19T10:00:00Z', {
      state: 'anchored',
      midnight: { network: 'mainnet', check: { status: 'failed', reason: 'x' } },
    });
    const notCompared: [Translator, string][] = [
      [enT, 'wasn’t compared with the Midnight date'],
      [makeTranslator('de', appDe), 'nicht mit dem Datum auf Midnight verglichen'],
      [es, 'no se comparó con la fecha en Midnight'],
      [makeTranslator('fr', appFr), 'n’a pas été comparé à la date sur Midnight'],
      [makeTranslator('ja', appJa), 'その日付と比較していません'],
    ];
    for (const [tr, w] of notCompared) {
      expect(dateLines(failed, tr).join(' ')).toContain(w);
      expect(dateLines(early, tr).join(' ')).not.toContain(w);
    }
    // Only against a date this browser checked: the registry's report is never used.
    expect(dateLines(withToken('2026-09-01T00:00:00Z', reported), enT).join(' ')).not.toContain('The dates disagree');
  });

  it('not dated, in a batch, or not sealed: said plainly, with no date', () => {
    expect(dateLines({ state: 'none' }, enT)).toEqual(['Not dated on any network yet.']);
    expect(dateLines({ state: 'pending' }, enT)).toEqual([
      'In a batch. When the pack was made, this browser had no usable Midnight transaction for the batch.',
    ]);
    expect(dateLines({ state: 'unsealed' }, enT)).toEqual(['Not sealed, so nothing dates it.']);
  });

  it('a batch whose anchor the registry gave out of its form: no usable transaction, never "not dated"', async () => {
    // The batch may well be on Midnight; only the registry's answer was unusable (PR #242), so the
    // pack says what this browser had, not that the batch is undated.
    const fp = 'ab'.repeat(32);
    const { proofs } = await buildBatch([fp, 'cd'.repeat(32)], 'B-20261126-35C4');
    const anchor = {
      chain: 'midnight',
      network: 'Mainnet',
      txHash: 'ef'.repeat(32),
      contractAddress: 'a0'.repeat(32),
      blockHeight: 9999,
      anchoredAt: '2026-11-27T12:00:00.000Z',
    };
    const st = await checkProof(fp, { ...proofs[fp], anchor, anchors: [{ kind: 'ledger', ...anchor }] });
    const d = await dateFactsOf(plant('VEIL-D', { recordFingerprint: fp }), {
      proof: () => Promise.resolve(st),
      anchor: () => undefined,
    });
    expect(d.state).toBe('pending');
    expect(dateLines(d, enT)).toEqual([
      'In a batch. When the pack was made, this browser had no usable Midnight transaction for the batch.',
    ]);
    const ja = makeTranslator('ja', appJa);
    expect(dateLines(d, ja)[0]).toContain('について使えるMidnightのトランザクションがありませんでした');
    expect(enT.tp('app.pack.gap.undated', 1)).toBe('One VeilCore record has no Midnight date in this pack.');
    for (const tr of [enT, es, ja, makeTranslator('de', appDe), makeTranslator('fr', appFr)])
      expect([...dateLines(d, tr), tr.tp('app.pack.gap.undated', 2)].join(' ')).not.toMatch(
        /not dated on any network|aún no (está )?fechad|pas encore daté|noch in keinem Netzwerk|まだどのネットワーク/,
      );
  });

  it('Bitcoin and RFC 3161 are the batch root’s, and a qualified authority is the registry’s statement to check', () => {
    const lines = dateLines(
      {
        ...reported,
        bitcoin: { status: 'bitcoin', blockHeight: 921000, blockTime: '2026-09-21T11:00:00Z' },
        tsa: { genTime: '2026-09-21T10:00:05Z', tsa: 'Example TSA', qualified: 'eIDAS' },
      },
      enT,
    );
    expect(lines[1]).toContain('VeilCore’s registry reports the batch root in Bitcoin block 921000');
    expect(lines[2]).toContain('the batch root carries a timestamp from Example TSA');
    expect(lines[2]).toContain('this VeilCore record’s inclusion proof links it to that root');
    // The Midnight date wasn't checked here, so the timestamp wasn't compared, and the pack says so.
    expect(lines[3]).toBe(
      'This timestamp wasn’t compared with the Midnight date, because this browser couldn’t check that date. Once the Midnight or Bitcoin date is checked, rely on it: a timestamp can’t make the record’s date earlier.',
    );
    expect(lines[4]).toContain('Check the trusted list yourself');
    // Never that the record itself has a qualified timestamp.
    expect(lines.join(' ')).not.toMatch(/record (has|carries) a qualified/i);
  });

  it('dates checked on Midnight’s main network leave no gap; reported ones are counted as not checked', () => {
    const c = chain();
    const s = selectPack([c.source, c.b1, c.lot1, c.coa], PERIOD);
    const dates = new Map(packRecords(s).map((r, i) => [r.id, i === 0 ? reported : checked('mainnet')]));
    const p = buildPack(s, { ...noFacts, dates }, { patients: 1 }, ctx);
    expect(p.gaps.filter((g) => g.kind === 'undated' || g.kind === 'unchecked')).toEqual([{ kind: 'unchecked', n: 1 }]);
  });
});

// Condition 5 of docs/contract-v2.md 7: a date on a contract VeilCore is still testing (version 2
// on mainnet, or any contract but version 1) is never "checked" in the pack. It is a gap of its
// own, so "Before sending: what is missing" never says nothing is missing, and its line under the
// record is a warning that reads on a black-and-white printout too.
describe('a date on a contract still in testing, in the pack for the authority', () => {
  const tx = 'ab'.repeat(32);
  const dated = (version: string | undefined): DateFacts => ({
    state: 'anchored',
    midnight: {
      network: 'mainnet',
      txHash: tx,
      reportedAt: '2026-11-21T10:00:00Z',
      check: {
        status: 'checked',
        txHash: tx,
        blockHeight: 4242,
        blockTime: Date.parse('2026-11-21T10:02:00Z'),
        indexers: 2,
        ...(version ? { contract: { version, address: 'cd'.repeat(32) } } : {}),
      } as never,
    },
  });
  const LANGS = {
    en: enT,
    de: makeTranslator('de', appDe),
    es,
    fr: makeTranslator('fr', appFr),
    ja: makeTranslator('ja', appJa),
  };
  /** A pack with no other gap: every record dated on `version`, but one on `other`. */
  const pack = (other: string | undefined, version = 'v1') => {
    const c = chain();
    // Each written on the day it was dated on Midnight, so no date is flagged as later.
    const onTheDay = (r: StrainRecord): StrainRecord => ({ ...r, dateCreated: '2026-11-21' });
    const s = selectPack([c.source, c.b1, c.lot1, c.coa].map(onTheDay), { from: '2026-05-19', to: '2026-11-30' });
    const dates = new Map(packRecords(s).map((r, i) => [r.id, dated(i === 0 ? other : version)]));
    return buildPack(s, { ...noFacts, dates }, { patients: 1, plants: 120, inFlower: 80 }, ctx);
  };
  const draw = (p: ReturnType<typeof pack>, tr = enT) =>
    renderToStaticMarkup(React.createElement(PackDocument, { pack: p, tr }));

  it('version 2, a later version or none named: not checked, and its own gap; version 1 unchanged', () => {
    for (const v of ['v2', 'v3', undefined]) {
      expect(dateChecked(dated(v)), String(v)).toBe(false);
      expect(dateTesting(dated(v)), String(v)).toBe(true);
      const p = pack(v);
      // Off paper too (a testing contract's date never prints), so also left out.
      expect(p.gaps, String(v)).toEqual([
        { kind: 'testing', n: 1 },
        { kind: 'leftOut', n: 1 },
      ]);
    }
    expect(dateChecked(dated('v1'))).toBe(true);
    expect(dateTesting(dated('v1'))).toBe(false);
    expect(pack('v1').gaps).toEqual([]);
  });

  it('the gap says it plainly, in all five languages', () => {
    for (const [lang, tr] of Object.entries(LANGS)) {
      const one = gapWords({ kind: 'testing', n: 1 }, tr);
      const two = gapWords({ kind: 'testing', n: 2 }, tr);
      expect(one, lang).toMatch(/2/);
      expect(one, lang).not.toMatch(/\{|\}|app\.pack/);
      expect(two, lang).toContain('2');
      expect(one, lang).not.toBe(gapWords({ kind: 'unchecked', n: 1 }, tr));
    }
    expect(gapWords({ kind: 'testing', n: 1 }, enT)).toBe(
      'One VeilCore record was dated with VeilCore contract version 2, which is for VeilCore’s testing only and not for records, so its date can’t be relied on.',
    );
  });

  it('the printed pack never says "Nothing missing" beside a v2 date, and marks it in black and white', () => {
    for (const [lang, tr] of Object.entries(LANGS)) {
      const html = draw(pack('v2'), tr);
      expect(html, lang).toContain('data-pack-gaps="some"');
      expect(html, lang).not.toContain(tr.t('app.pack.doc.gapsNone'));
      // The gap, with the ⚠ mark in bold.
      expect(html, lang).toMatch(/data-gap="testing"><strong>⚠ /);
      // Its line under the record: the ⚠ mark, bold, in a bordered box (class warn-line).
      expect(html, lang).toMatch(/class="warn-line" data-v2-caution=""><strong>⚠ /);
      expect(html, lang).toContain(tr.t('app.verify.anchor.v2Caution').replace(/'/g, '&#x27;'));
    }
    const v1 = draw(pack('v1'));
    expect(v1).toContain('data-pack-gaps="none"');
    expect(v1).toContain(enT.t('app.pack.doc.gapsNone'));
    expect(v1).not.toContain('class="warn-line"');
    expect(v1).not.toContain('data-v2-caution');
    expect(v1).not.toContain('⚠');
  });

  it('the warning look is not colour alone: a border and bold', () => {
    const src = readFileSync(new URL('../components/authority-pack/PackDocument.tsx', import.meta.url), 'utf8');
    expect(src).toMatch(/'& \.warn-line': \{[^}]*fontWeight: 700[^}]*border: `1\.5px solid \$\{WARN\}`/s);
  });
});

describe('the variety registration number', () => {
  const at = (notes: string, loggedAt = AFTER) => registrationOf({ notes, loggedAt });
  it('is read from the labelled block sealed in the notes, after a stage header too', () => {
    expect(at('Variety registration: INASE RNC 12345')).toBe('INASE RNC 12345');
    expect(at(stageNotes('F3', '', 'Variety registration: RNC 9\n\nMy notes'))).toBe('RNC 9');
    // The holder's own notes can't pose as it.
    expect(at('Watered.\nVariety registration: forged')).toBe('');
  });

  it('an older record’s own notes that start with those words are never read as one', () => {
    // Sealed before the form wrote these lines: unguarded notes of the holder's own.
    expect(at('Variety registration: maybe next year', BEFORE)).toBe('');
    expect(at('Variety registration: INASE RNC 1', REGISTRATION_SEALED_FROM - 1)).toBe('');
    expect(at('Variety registration: INASE RNC 1', REGISTRATION_SEALED_FROM)).toBe('INASE RNC 1');
  });

  it('a typed line break is flattened, and new notes that start like the label are guarded', () => {
    const notes = originNotes({ registration: 'RNC 1\nSMTA: forged' }, '');
    expect(notes).toBe('Variety registration: RNC 1 SMTA: forged');
    expect(at(notes)).toBe(''); // not a number in the granted shape: shown as written, never as a number
    expect(parseOriginBlock(notes).origin).toEqual({ registration: 'RNC 1 SMTA: forged' });
    // Free notes that start with the label are sealed after a "Notes:" line, so they are never one.
    const free = sealInputOf({
      ...emptyDraft(),
      strainName: 'Line 7',
      bredBy: 'Us',
      notes: 'Variety registration: not really',
    }).notes;
    expect(free).toBe('Notes:\nVariety registration: not really');
    expect(at(free)).toBe('');
    const both = sealInputOf({
      ...emptyDraft(),
      strainName: 'Line 7',
      bredBy: 'Us',
      registration: 'RNC 2',
      notes: 'Variety registration: not really',
    }).notes;
    expect(at(both)).toBe('RNC 2');
  });

  it('is sealed from the plant form whoever bred it, and kept in the draft', () => {
    const d = {
      ...emptyDraft(),
      strainName: 'Line 7',
      bredBy: 'Us',
      registration: ' INASE RNC 12345 ',
      notes: 'Notes.',
    };
    expect(sealInputOf(d).notes).toBe('Variety registration: INASE RNC 12345\n\nNotes.');
    expect(sealInputOf({ ...d, registration: '' }).notes).toBe('Notes.');
    // Received material: after the origin lines, in the one block.
    const received = sealInputOf({ ...d, source: 'received', origin: { ...emptyOrigin(), permit: 'P-1' } });
    expect(received.notes).toBe('Permit: P-1\nVariety registration: INASE RNC 12345\n\nNotes.');
    expect(at(received.notes)).toBe('INASE RNC 12345');
    expect(parseDraft(JSON.stringify(d))?.registration).toBe(' INASE RNC 12345 ');
  });
});

describe('the number of linked patients is never in any request', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('the look-ups are given the records only, and the pack is built without a request', async () => {
    const c = chain();
    const s = selectPack(all(c), PERIOD);
    const sent: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string | URL, init?: RequestInit) => {
        sent.push(`${url.toString()}\n${typeof init?.body === 'string' ? init.body : ''}`);
        return Promise.resolve(new Response(JSON.stringify({ error: 'not in a batch yet' }), { status: 404 }));
      }),
    );
    // Its only inputs: the selection and how to look things up. No form.
    expect(gatherPackFacts.length).toBe(2);
    const facts = await gatherPackFacts(s, {
      proof: (f) => proofFor(f),
      anchor: () => undefined,
      lab: async () => {
        await fetch('/attestations/subject/x');
        return { verdict: undefined, signer: '' };
      },
      link: (r) => `https://veilcore.org/verify/${r.id}?fp=${r.recordFingerprint}`,
      deviceOnly: () => false,
    });
    const before = sent.length;
    expect(before).toBe(packRecords(s).length);
    const p = buildPack(s, facts, { patients: PATIENTS, plants: 150, inFlower: 92 }, ctx);
    expect(sent.length).toBe(before);
    expect(p.form.patients).toBe(PATIENTS);
    for (const req of sent) expect(req).not.toContain(String(PATIENTS));
    // And the check links carry nothing typed into the form either.
    for (const link of facts.links.values()) expect(link).not.toContain(String(PATIENTS));
  });

  it('a record with no proof code is looked up nowhere', async () => {
    const proof = vi.fn();
    expect(await dateFactsOf(plant('VEIL-X', { recordFingerprint: '' }), { proof, anchor: () => undefined })).toEqual({
      state: 'unsealed',
    });
    expect(proof).not.toHaveBeenCalled();
  });

  it('never asks about a lab signature on a record kept on this device only', async () => {
    const c = chain();
    const r = { ...c.coa, labSignature: { key: 'k', record: 'r', about: 'a' } as never };
    const s = selectPack([c.source, c.b1, c.lot1, r], PERIOD);
    const lab = vi.fn(() => Promise.resolve({ verdict: undefined, signer: '' }));
    await gatherPackFacts(s, {
      proof: () => Promise.resolve({ status: 'none' }),
      anchor: () => undefined,
      lab,
      link: () => undefined,
      deviceOnly: (x) => x.id === r.id,
    });
    expect(lab).not.toHaveBeenCalled();
  });
});

// The legal, security and walkthrough reviews of the pack for Argentina (3 Dec 2026): what
// prints and what stays on screen, what the signature covers, the two dates, the links.
describe('the pack an association signs and sends (Argentina review, 3 Dec 2026)', () => {
  const tx = 'ab'.repeat(32);
  /** Dated on Midnight's main network at `at`, checked by this browser. */
  const on = (at: string): DateFacts => ({
    state: 'anchored',
    midnight: {
      network: 'mainnet',
      txHash: tx,
      reportedAt: at,
      check: {
        status: 'checked',
        txHash: tx,
        blockHeight: 4242,
        blockTime: Date.parse(at),
        indexers: 2,
        contract: { version: 'v1', address: 'cd'.repeat(32) },
      } as never,
    },
  });
  const ORIGIN = 'https://veilcore.org';
  /** The chain, each record with a file, dated on Midnight as given, links as the page makes them. */
  const made = (when: Record<string, string>, opts: { details?: boolean; lang?: string } = {}) => {
    const c = chain();
    const withFile = (r: StrainRecord, name: string): StrainRecord => ({
      ...r,
      document: {
        ...(r.document as NonNullable<StrainRecord['document']>),
        files: [{ name, sha256: 'ef'.repeat(32), size: 10 }],
      },
    });
    const recs = [
      c.source,
      withFile(c.b1, 'grow-batch-B-0042.txt'),
      withFile(c.lot1, 'harvest-lot-L-0007.txt'),
      withFile(c.coa, 'coa.pdf'),
    ];
    const s = selectPack(recs, PERIOD);
    const lang = opts.lang ?? 'es';
    const dates = new Map(packRecords(s).flatMap((r) => (when[r.id] ? [[r.id, on(when[r.id])] as const] : [])));
    const links = new Map(
      packRecords(s).map((r) => [
        r.id,
        opts.details ? `${ORIGIN}/check-document?lang=${lang}#d=SEALEDFIELDS` : (plainCheckLink(ORIGIN, r, lang) ?? ''),
      ]),
    );
    return buildPack(
      s,
      { ...noFacts, dates, links },
      { patients: 3, plants: 120, inFlower: 80, ...(opts.details ? { linkDetails: true } : {}) },
      { ...ctx, lang },
    );
  };
  const html = (p: ReturnType<typeof made>, tr: Translator = es) =>
    renderToStaticMarkup(React.createElement(PackDocument, { pack: p, tr }));
  const ALL = {
    'VEIL-SRC1': '2026-01-10T12:00:00Z',
    'B-0042': '2026-06-02T15:00:00Z',
    'L-0007': '2026-09-10T15:00:00Z',
    'COA-7': '2026-09-20T15:00:00Z',
  };

  it('the list of what is missing is on screen only: never printed', () => {
    const p = made({}); // nothing dated: gaps
    expect(p.gaps.length).toBeGreaterThan(0);
    const h = html(p);
    expect(h).toMatch(/<section class="gaps" data-pack-gaps="some" data-no-print="">/);
    expect(h).toContain('Lista interna antes de enviar (no se imprime)');
    // And the print styles hide everything marked so.
    expect(Object.keys(PACK_PRINT_STYLES['@media print'])[0]).toContain('[data-no-print]');
  });

  it('the signature covers only what the association declares, and VeilCore is not linked to the authorities', () => {
    const h = html(made(ALL));
    const scope = h.indexOf('data-pack-sign-scope');
    expect(scope).toBeGreaterThan(0);
    expect(scope).toBeLessThan(h.indexOf('data-pack-sign=""'));
    expect(h).toContain(
      'Con esta firma, la asociación declara, bajo su responsabilidad, que la cantidad total de plantas, las plantas en floración y la cantidad de pacientes vinculados que figuran en esta documentación, y los datos que escribió en sus registros VeilCore, son correctos. Los cálculos de referencia de VeilCore, las fechas en Midnight, los códigos de prueba y los enlaces de comprobación los genera VeilCore y cualquiera puede comprobarlos; no son una declaración de la asociación.',
    );
    expect(h).toContain(
      'VeilCore no está vinculado con el Ministerio de Salud, el REPROCANN ni la SEDRONAR, y no presenta nada en nombre de la asociación.',
    );
  });

  it('cites the sub-section and the SEDRONAR delegation, and says what it does not cover', () => {
    const h = html(made(ALL));
    expect(h).toContain('apartado «Personas jurídicas permitidas», inc. f');
    expect(h).toContain('Facultades delegadas en la SEDRONAR por la Res. MS 376/2026, art. 17.');
    expect(h).toContain(
      'No cubre: la nómina de usuarios, el informe del Director Médico, los movimientos y el almacenamiento del plan de cultivo, los domicilios de cultivo ni la documentación de traslado.',
    );
  });

  it('links carry the record ID and proof code only by default, printed whole, with a QR code of that link', () => {
    const p = made(ALL);
    for (const i of p.items) {
      expect(i.link).toMatch(new RegExp(`^${ORIGIN}/verify/${i.record.id}\\?lang=es&fp=[0-9a-f]{64}$`));
      expect(i.link).not.toContain('#');
    }
    const h = html(p);
    for (const i of p.items) {
      // The whole link is the visible text: never cut.
      expect(h).toContain(`data-check-link="">${(i.link ?? '').replace(/&/g, '&amp;')}</a>`);
      expect(h).toContain(`data-pack-qr="${(i.link ?? '').replace(/&/g, '&amp;')}"`);
    }
    expect(h).toContain('data-pack-links-kind="plain"');
    expect(h).toContain('<svg');
  });

  it('with the sealed details chosen, the link carries them, but the QR code is still the short link', () => {
    const p = made(ALL, { details: true });
    const h = html(p);
    expect(h).toContain('#d=SEALEDFIELDS</a>');
    const lot = p.items.find((i) => i.record.id === 'L-0007');
    expect(h).toContain(`data-pack-qr="${(plainCheckLink(ORIGIN, lot!.record, 'es') ?? '').replace(/&/g, '&amp;')}"`);
    expect(h).toContain('data-pack-links-kind="details"');
  });

  it('two dates, never one word for both: the document date and the date on the network, in Argentina’s time', () => {
    const p = made(ALL);
    const h = html(p);
    expect(h).toContain('Fecha del documento: 02/06/2026');
    expect(h).toContain('Fecha en Midnight: 02/06/2026 12:00 (hora de Argentina, UTC−3)');
    // A plant's date is the one the association gave.
    expect(h).toContain('Fecha indicada por la asociación: 10/01/2025');
    expect(h).toContain('Período: del 19/05/2026 al 18/11/2026');
    expect(h).not.toMatch(/fechad/i);
    expect(packDay('2026-06-02', 'es')).toBe('02/06/2026');
    expect(packDay('2026-06-02', 'en')).toBe('2026-06-02');
    // 01:30 UTC on the 3rd is still the 2nd in Argentina.
    expect(packMoment('2026-06-03T01:30:00Z', es)).toBe('02/06/2026 22:30 (hora de Argentina, UTC−3)');
    expect(packMoment('2026-06-03T01:30:00Z', enT)).toBe('2026-06-03 01:30 UTC');
  });

  it('sorted by the date on the network, and a later one is flagged in print', () => {
    // Typed June, but dated on Midnight in November: backdating shows.
    const p = made({ ...ALL, 'B-0042': '2026-11-30T15:00:00Z', 'L-0007': '2026-07-01T15:00:00Z' });
    expect(p.items.map((i) => i.record.id)).toEqual(['VEIL-SRC1', 'L-0007', 'COA-7', 'B-0042']);
    const batch = p.items.find((i) => i.record.id === 'B-0042');
    expect(batch?.flag).toBe('afterPeriod');
    // A source plant is never flagged, though dated on Midnight a year after the date the association gave.
    expect(p.items.find((i) => i.record.id === 'VEIL-SRC1')?.flag).toBeUndefined();
    // Dated on the day typed (in Argentina): no flag.
    expect(p.items.find((i) => i.record.id === 'COA-7')?.flag).toBeUndefined();
    expect(p.gaps).toContainEqual({ kind: 'netLater', n: 1 });
    const h = html(p);
    expect(h).toContain(
      '>La fecha en Midnight es posterior al fin del período: este registro VeilCore solo muestra que ya existía el 30/11/2026 12:00 (hora de Argentina, UTC−3).<',
    );
    expect(h).toContain('data-date-flag="afterPeriod"');
    expect(h).not.toContain('data-date-flag="muchLater"');
    // And never "fecha del documento" on a line that gives the association's date.
    expect(h).not.toMatch(/Fecha indicada por la asociación[^<]*<br\/>[^<]*<br\/><span class="flag/);
    expect(byNetDate).toBeTypeOf('function');
  });

  it('a date this browser found wrong is no date on the network; the registry’s word is said as such', () => {
    expect(
      netDate({ state: 'anchored', midnight: { network: 'mainnet', check: { status: 'failed', reason: 'x' } } }),
    ).toBe(undefined);
    expect(
      netDate({ state: 'anchored', midnight: { network: 'mainnet', reportedAt: '2026-06-02T15:00:00Z' } }),
    ).toEqual({
      at: '2026-06-02T15:00:00Z',
      checked: false,
    });
  });

  it('a check link does not show whose record it is; how the association shows it holds it', () => {
    const h = html(made(ALL));
    expect(h).toContain('No muestra quién lo tiene');
    expect(h).toContain('el archivo sellado y los datos sellados de cada registro VeilCore');
  });

  it('lists the sealed files to attach, in print, and tells the officer on screen', () => {
    const p = made(ALL);
    expect(filesToAttach(p).map((f) => f.name)).toEqual(
      expect.arrayContaining(['grow-batch-B-0042.txt', 'harvest-lot-L-0007.txt', 'coa.pdf']),
    );
    const h = html(p);
    expect(h).toMatch(/\d\. Archivos adjuntos/);
    expect(h).toContain('data-pack-file="coa.pdf"');
  });

  it('lab signatures are electronic signatures, never digital ones', () => {
    expect(html(made(ALL))).toContain('es una firma electrónica (Ley 25.506, art. 5); no es una firma digital');
  });
});

// Re-review of PR #320 (3 Dec 2026): nothing about what is missing on paper, a tolerance before a
// date is flagged, one clock, a failed check said as such, file names only when chosen.
describe('the printed pack, re-reviewed', () => {
  const tx = 'ab'.repeat(32);
  const on = (at: string, failed = false): DateFacts => ({
    state: 'anchored',
    midnight: failed
      ? { network: 'mainnet', check: { status: 'failed', reason: 'x' } }
      : {
          network: 'mainnet',
          txHash: tx,
          reportedAt: at,
          check: {
            status: 'checked',
            txHash: tx,
            blockHeight: 1,
            blockTime: Date.parse(at),
            indexers: 2,
            contract: { version: 'v1', address: 'cd'.repeat(32) },
          } as never,
        },
  });
  /** Every record in the selection dated on Midnight the day after it was written: all print. */
  const allOn = (sel: ReturnType<typeof selectPack>): PackFacts => ({
    ...noFacts,
    dates: new Map(packRecords(sel).map((r) => [r.id, on(`${dayOf(r)}T12:00:00Z`)])),
  });
  const withFile = (r: StrainRecord): StrainRecord => ({
    ...r,
    document: {
      ...(r.document as NonNullable<StrainRecord['document']>),
      files: [{ name: 'Juana Pérez lote.txt', sha256: 'ef'.repeat(32), size: 1 }],
    },
  });
  /** Every element marked data-no-print removed: what reaches paper. */
  const paper = (html: string): string => {
    let out = html;
    for (;;) {
      const m = /<(\w+)[^>]*data-no-print=""[^>]*>/.exec(out);
      if (!m) return out;
      // Remove the element and its contents, counting the same tag nested inside it.
      const tag = m[1];
      const re = new RegExp(`<${tag}[\\s>/]|</${tag}>`, 'g');
      re.lastIndex = m.index + m[0].length;
      let depth = 1;
      let end = out.length;
      for (let t = re.exec(out); t; t = re.exec(out)) {
        depth += t[0].startsWith('</') ? -1 : 1;
        if (depth === 0) {
          end = t.index + t[0].length;
          break;
        }
      }
      out = out.slice(0, m.index) + out.slice(end);
    }
  };

  it('a lot with no report, a variety with no number, a figure not given: none of it on paper', () => {
    const c = chain();
    const s = selectPack([c.source, c.bare, c.b1, c.b2, c.lot1, c.lot3, c.coa], PERIOD);
    const p = buildPack(s, allOn(s), {}, { ...ctx, lang: 'es' });
    const h = renderToStaticMarkup(React.createElement(PackDocument, { pack: p, tr: es }));
    // On screen, it is all there.
    expect(h).toContain('No hay ningún informe cromatográfico');
    expect(h).toContain(es.t('app.pack.doc.regNone'));
    const onPaper = paper(h);
    for (const w of [
      'No hay ningún informe cromatográfico',
      'falta el informe',
      es.t('app.pack.doc.regNone'),
      es.t('app.pack.doc.notGiven'),
      'Lista interna',
    ])
      expect(onPaper, w).not.toContain(w);
    expect(onPaper).not.toContain('data-lot="L-0009"');
    expect(onPaper).toContain('data-lot="L-0007"');
    // No red on paper: nothing printed carries the missing style.
    expect(onPaper).not.toContain('class="missing"');
  });

  it('within a week of the document date, no flag; a plain line up to a month; boxed past that', () => {
    const c = chain();
    const s = selectPack([c.b1], PERIOD);
    const at = (iso: string) =>
      buildPack(s, { ...noFacts, dates: new Map([['B-0042', on(iso)]]) }, {}, { ...ctx, lang: 'es' });
    expect(at('2026-06-08T15:00:00Z').items[0].flag).toBeUndefined();
    expect(at('2026-06-20T15:00:00Z').items[0].flag).toBe('later');
    expect(at('2026-08-20T15:00:00Z').items[0].flag).toBe('muchLater');
    const plain = renderToStaticMarkup(React.createElement(PackDocument, { pack: at('2026-06-20T15:00:00Z'), tr: es }));
    expect(plain).toContain('class="flag-plain"');
    expect(plain).not.toContain('class="flag"');
  });

  it('one clock: Argentina in Spanish, this device’s zone otherwise', () => {
    const tz = process.env.TZ;
    process.env.TZ = 'America/New_York';
    try {
      expect(packMoment('2026-06-03T01:30:00Z', enT)).toBe('2026-06-02 21:30 UTC−4');
      expect(packMoment('2026-06-03T01:30:00Z', es)).toBe('02/06/2026 22:30 (hora de Argentina, UTC−3)');
    } finally {
      process.env.TZ = tz;
    }
  });

  it('a date this browser found wrong: "not confirmed", never "none yet"', () => {
    const c = chain();
    const s = selectPack([c.b1], PERIOD);
    const p = buildPack(s, { ...noFacts, dates: new Map([['B-0042', on('', true)]]) }, {}, { ...ctx, lang: 'es' });
    expect(p.items[0].netFailed).toBe(true);
    const h = renderToStaticMarkup(React.createElement(PackDocument, { pack: p, tr: es }));
    expect(h).toContain('Fecha en Midnight: no confirmada');
    expect(h).not.toContain('Aún sin fecha en Midnight');
    // On screen it's there, as a must-fix; on paper the record is left out, its "don't rely on it" line too.
    expect(p.gaps).toContainEqual({ kind: 'leftOut', n: 1 });
    expect(h).toContain('data-left-out=""');
    expect(paper(h)).not.toContain('No confíe');
    expect(paper(h)).not.toContain('data-pack-item="B-0042"');
  });

  it('sealed file names reach paper only when the officer chose the sealed details; codes always', () => {
    const c = chain();
    const s = selectPack([c.source, withFile(c.b1)], PERIOD);
    const draw = (linkDetails: boolean) =>
      renderToStaticMarkup(
        React.createElement(PackDocument, {
          pack: buildPack(s, allOn(s), linkDetails ? { linkDetails } : {}, { ...ctx, lang: 'es' }),
          tr: es,
        }),
      );
    expect(draw(false)).toContain('Juana Pérez lote.txt');
    // (The row's data attribute names the file, but an attribute never prints.)
    expect(paper(draw(false))).not.toContain('<strong>Juana Pérez lote.txt</strong>');
    expect(paper(draw(false))).toContain('ef'.repeat(32));
    expect(paper(draw(true))).toContain('<strong>Juana Pérez lote.txt</strong>');
  });

  it('figures grouped as in Argentina in a Spanish pack', () => {
    const c = chain();
    const p = buildPack(selectPack([c.b1], PERIOD), noFacts, { patients: 1379, plants: 12000 }, { ...ctx, lang: 'es' });
    const h = renderToStaticMarkup(React.createElement(PackDocument, { pack: p, tr: es }));
    expect(h).toContain('data-pack-patients="">1.379<');
    expect(h).toContain('data-pack-plants-total="">12.000<');
  });

  it('an unsealed record is left off the paper entirely', () => {
    const c = chain();
    const unsealed = { ...c.lot1, recordFingerprint: '' } as StrainRecord;
    const s = selectPack([c.source, c.b1, unsealed, c.coa], PERIOD);
    // The others are sealed, waiting for their date; the unsealed one has nothing to look up.
    const dates = new Map<string, DateFacts>(
      packRecords(s).map((r) => [r.id, r === unsealed ? { state: 'unsealed' } : on(`${dayOf(r)}T12:00:00Z`)]),
    );
    const p = buildPack(s, { ...noFacts, dates }, {}, { ...ctx, lang: 'es' });
    expect(p.gaps).toContainEqual({ kind: 'leftOut', n: 1 });
    const h = renderToStaticMarkup(React.createElement(PackDocument, { pack: p, tr: es }));
    expect(h).toContain('No está sellado, así que nada lo fecha.');
    const onPaper = paper(h);
    for (const w of [
      'No está sellado',
      'Código de prueba: <span class="mono">—',
      'data-production="L-0007"',
      'data-pack-item="L-0007"',
    ])
      expect(onPaper, w).not.toContain(w);
    // Its lot is not in section 5, and its lab report (about that lot only) is off paper too.
    expect(onPaper).not.toContain('data-lot="L-0007"');
    expect(onPaper).not.toContain('data-pack-item="COA-7"');
  });

  it('section 4 figures grouped, "no counts" and a figure not given never on paper, section 5 gone with no lots', () => {
    const c = chain();
    const big = counted(c.b1, ['1379', '1200', null]);
    const none = counted(c.b2, [null, null, null]);
    const p = buildPack(selectPack([c.source, c.bare, big, none], PERIOD), noFacts, {}, { ...ctx, lang: 'es' });
    const h = renderToStaticMarkup(React.createElement(PackDocument, { pack: p, tr: es }));
    expect(h).toContain('1.379 plantas, 1.200 en floración');
    const onPaper = paper(h);
    expect(onPaper).not.toContain(es.t('app.pack.doc.batchNoFigures'));
    expect(onPaper).not.toContain(es.t('app.pack.doc.plantsTotal'));
    expect(onPaper).not.toContain(es.t('app.pack.doc.chromatography'));
  });

  it('warning boxes and ⚠ print in black', () => {
    const rule = Object.entries(PACK_PRINT_STYLES['@media print']).find(([k]) => k.includes('.flag'));
    expect(rule?.[0]).toContain('.warn-line');
    expect(rule?.[1]).toMatchObject({ color: '#000 !important', borderColor: '#000 !important' });
  });

  it('selection and the printed day use one clock: a Spanish pack puts a late-evening seal on Argentina’s day', () => {
    // 22:30 in Argentina on 18 November is 01:30 UTC on the 19th; this machine is on UTC.
    const evening = Date.parse('2026-11-19T01:30:00Z');
    const lot = doc('L-EVE', { kind: 'harvest-lot', dateCreated: '', loggedAt: evening });
    const period = { from: '2026-05-19', to: '2026-11-18' };
    const s = selectPack([lot], period, 'es');
    expect(s.lots.map((r) => r.id)).toEqual(['L-EVE']);
    expect(buildPack(s, noFacts, {}, { ...ctx, lang: 'es' }).items[0].day).toBe('2026-11-18');
    // On this device's calendar (UTC) it is the 19th: out of the period, the same day either way.
    expect(selectPack([lot], period, 'en').lots).toEqual([]);
    expect(selectPack([lot], { ...period, to: '2026-11-19' }, 'en').lots.map((r) => r.id)).toEqual(['L-EVE']);
  });
});

// Third review of PR #320: only records with a date on Midnight print; VeilCore's sum adds only
// what prints; numbering follows what prints; nothing to print is said, not printed.
describe('the printed pack, third review', () => {
  const tx = 'ab'.repeat(32);
  const on = (at: string, version = 'v1'): DateFacts => ({
    state: 'anchored',
    midnight: {
      network: 'mainnet',
      txHash: tx,
      reportedAt: at,
      check: {
        status: 'checked',
        txHash: tx,
        blockHeight: 1,
        blockTime: Date.parse(at),
        indexers: 2,
        contract: { version, address: 'cd'.repeat(32) },
      } as never,
    },
  });
  const strip = (html: string): string => {
    let out = html;
    for (;;) {
      const m = /<(\w+)[^>]*data-no-print=""[^>]*>/.exec(out);
      if (!m) return out;
      const re = new RegExp(`<${m[1]}[\\s>/]|</${m[1]}>`, 'g');
      re.lastIndex = m.index + m[0].length;
      let depth = 1;
      let end = out.length;
      for (let t = re.exec(out); t; t = re.exec(out)) {
        depth += t[0].startsWith('</') ? -1 : 1;
        if (depth === 0) {
          end = t.index + t[0].length;
          break;
        }
      }
      out = out.slice(0, m.index) + out.slice(end);
    }
  };
  const draw = (p: ReturnType<typeof buildPack>) =>
    renderToStaticMarkup(React.createElement(PackDocument, { pack: p, tr: es }));

  it('waiting, unchecked or testing-contract dates stay off paper, with no instruction or error on it', () => {
    const c = chain();
    const s = selectPack([c.source, c.b1, c.b2, c.lot1, c.coa], PERIOD);
    const dates = new Map<string, DateFacts>([
      [c.source.id, on('2026-06-01T12:00:00Z')],
      [c.b1.id, on('2026-06-03T12:00:00Z')],
      [c.b2.id, { state: 'pending' }],
      [c.lot1.id, { state: 'unchecked' }],
      [c.coa.id, on('2026-09-21T12:00:00Z', 'v2')],
    ]);
    const p = buildPack(s, { ...noFacts, dates }, {}, { ...ctx, lang: 'es' });
    expect(
      p.items
        .filter((i) => printable(i))
        .map((i) => i.record.id)
        .sort(),
    ).toEqual(['B-0042', 'VEIL-SRC1']);
    const onPaper = strip(draw(p));
    for (const w of [
      'No se pudo comprobar la fecha',
      'Vuelva a armarla',
      'utilizable para el grupo',
      'Aún sin fecha en Midnight',
      'data-v2-caution',
      'data-pack-item="B-0043"',
    ])
      expect(onPaper, w).not.toContain(w);
    // The header counts what prints.
    expect(onPaper).toContain('a partir de 2 registros VeilCore');
  });

  it('VeilCore’s reference sum adds only the batches that print, and says whose arithmetic it is', () => {
    const c = chain();
    const s = selectPack([c.source, c.bare, c.b1, c.b2], PERIOD);
    const dates = new Map<string, DateFacts>([
      [c.source.id, on('2026-06-01T12:00:00Z')],
      [c.b1.id, on('2026-06-03T12:00:00Z')],
      [c.b2.id, { state: 'pending' }],
    ]);
    const p = buildPack(s, { ...noFacts, dates }, {}, { ...ctx, lang: 'es' });
    expect(p.counts.sums.plants).toBe(120);
    expect(strip(draw(p))).toContain('Cálculo de VeilCore, solo como referencia: los lotes de cultivo impresos');
  });

  it('parts are numbered by what prints, with no gaps, and the short flag points to the right one', () => {
    const c = chain();
    // No lot: no section about chromatography on paper; no patients given: no part 3 either.
    const s = selectPack([c.source, c.b1], PERIOD);
    const dates = new Map<string, DateFacts>([
      [c.source.id, on('2026-06-01T12:00:00Z')],
      [c.b1.id, on('2026-08-03T12:00:00Z')],
    ]);
    const onPaper = strip(draw(buildPack(s, { ...noFacts, dates }, { plants: 3 }, { ...ctx, lang: 'es' })));
    const numbers = [...onPaper.matchAll(/<h2>(\d+)\. /g)].map((m) => Number(m[1]));
    expect(numbers).toEqual(numbers.map((_, i) => i + 1));
    expect(onPaper).toContain('3. Registro de producción');
    expect(onPaper).toContain('4. Códigos de prueba');
    // The production table says it plainly beside the date: no sign, no box, no cross-reference.
    expect(onPaper).toContain(
      'Fecha en Midnight: 03/08/2026</span><span class="flag-plain" data-date-flag="muchLater"> (posterior a la fecha del documento)',
    );
    expect(onPaper).not.toContain('⚠');
  });

  it('nothing to print: no batch or lot with a date on Midnight', () => {
    const c = chain();
    const s = selectPack([c.source, c.b1], PERIOD);
    expect(hasPaper(buildPack(s, noFacts, {}, { ...ctx, lang: 'es' }))).toBe(false);
    const dates = new Map<string, DateFacts>([[c.b1.id, on('2026-06-03T12:00:00Z')]]);
    expect(hasPaper(buildPack(s, { ...noFacts, dates }, {}, { ...ctx, lang: 'es' }))).toBe(true);
  });

  it('a variety with nothing written prints a blank to complete by hand; pending prints as such', () => {
    const c = chain();
    // Sealed before the plant form wrote registration lines: its notes are never read.
    const old = plant('VEIL-OLD', { notes: 'Variety registration: INASE RNC 9', loggedAt: BEFORE });
    const b = counted(doc('B-0050', { kind: 'grow-batch', about: [old.id], dateCreated: '2026-06-02' }), [
      '5',
      '1',
      null,
    ]);
    const dates = new Map<string, DateFacts>([
      [old.id, on('2026-06-01T12:00:00Z')],
      [b.id, on('2026-06-03T12:00:00Z')],
    ]);
    const h = draw(buildPack(selectPack([old, b], PERIOD), { ...noFacts, dates }, {}, { ...ctx, lang: 'es' }));
    expect(h).toContain('class="print-only" data-reg-by-hand="">______________ (completar a mano)');
    expect(strip(h)).not.toContain(es.t('app.pack.doc.regNone'));
    void c;
  });

  it('a lot naming a batch that is not on paper names it by its VeilCore ID', () => {
    const c = chain();
    const s = selectPack([c.source, c.b1, c.lot1], PERIOD);
    const dates = new Map<string, DateFacts>([
      [c.source.id, on('2026-06-01T12:00:00Z')],
      [c.b1.id, { state: 'pending' }],
      [c.lot1.id, on('2026-09-11T12:00:00Z')],
    ]);
    const onPaper = strip(draw(buildPack(s, { ...noFacts, dates }, {}, { ...ctx, lang: 'es' })));
    expect(onPaper).toMatch(/data-production="L-0007"[\s\S]*?ID VeilCore B-0042/);
  });

  it('the Bitcoin line has no parentheses inside parentheses', () => {
    const line = dateLines(
      { state: 'anchored', bitcoin: { status: 'bitcoin', blockHeight: 9, blockTime: '2026-06-03T12:00:00Z' } },
      es,
    ).join(' ');
    expect(line).not.toMatch(/\([^)]*\(/);
  });

  it('the list on screen does not count a failed check under the server-date line', () => {
    const c = chain();
    const s = selectPack([c.b1], PERIOD);
    const failed: DateFacts = {
      state: 'anchored',
      midnight: { network: 'mainnet', check: { status: 'failed', reason: 'x' } },
    };
    const p = buildPack(s, { ...noFacts, dates: new Map([[c.b1.id, failed]]) }, {}, { ...ctx, lang: 'es' });
    expect(p.gaps.find((g) => g.kind === 'unchecked')).toBeUndefined();
    expect(p.gaps).toContainEqual({ kind: 'leftOut', n: 1 });
  });
});

// Fourth review of PR #320.
describe('the printed pack, fourth review', () => {
  const tx = 'ab'.repeat(32);
  const on = (at: string): DateFacts => ({
    state: 'anchored',
    midnight: {
      network: 'mainnet',
      txHash: tx,
      reportedAt: at,
      check: {
        status: 'checked',
        txHash: tx,
        blockHeight: 1,
        blockTime: Date.parse(at),
        indexers: 2,
        contract: { version: 'v1', address: 'cd'.repeat(32) },
      } as never,
    },
  });
  const withFile = (r: StrainRecord, name: string): StrainRecord => ({
    ...r,
    document: {
      ...(r.document as NonNullable<StrainRecord['document']>),
      files: [{ name, sha256: 'ef'.repeat(32), size: 1 }],
    },
  });

  it('a date on Midnight far after the document date is said plainly: no ⚠, no box, in either part', () => {
    const c = chain();
    const s = selectPack([c.source, c.b1], PERIOD);
    const dates = new Map<string, DateFacts>([
      [c.source.id, on('2026-06-01T12:00:00Z')],
      [c.b1.id, on('2026-09-03T12:00:00Z')],
    ]);
    const p = buildPack(s, { ...noFacts, dates }, {}, { ...ctx, lang: 'es' });
    expect(p.items.find((i) => i.record.id === 'B-0042')?.flag).toBe('muchLater');
    const h = renderToStaticMarkup(React.createElement(PackDocument, { pack: p, tr: es }));
    expect(h).not.toContain('⚠');
    expect(h).not.toContain('class="flag"');
    expect(h).toContain('(posterior a la fecha del documento)');
  });

  it('the files to attach are only those of records that print', () => {
    const c = chain();
    const b1 = withFile(c.b1, 'hoja-B-0042.txt');
    const b2 = withFile(c.b2, 'hoja-B-0043.txt');
    const s = selectPack([c.source, c.bare, b1, b2], PERIOD);
    const dates = new Map<string, DateFacts>([[b1.id, on('2026-06-03T12:00:00Z')]]);
    const p = buildPack(s, { ...noFacts, dates }, {}, { ...ctx, lang: 'es' });
    expect(filesToAttachOnPaper(p).map((f) => f.name)).toEqual(['hoja-B-0042.txt']);
  });

  it('the variety help line covers a number completed by hand; the signature names the dates on Midnight', () => {
    expect(es.t('app.pack.doc.varietyHelp')).toContain('completado a mano en esta hoja');
    expect(es.t('app.pack.doc.signScope')).toContain('las fechas en Midnight');
  });
});

// The period's totals in the production record, and discards in the pack (13 Dec 2026): the lots'
// weights, the discards about a batch or lot dated in the period, and the lots combined or split,
// each summed over the records that state it, never as a declared figure.
describe('the period’s totals: harvests, weights and discards', () => {
  const discard = (id: string, about: string[], values: (string | null)[], over: Partial<StrainRecord> = {}) =>
    doc(id, {
      about,
      fieldSchema: DISCARD_SCHEMA_ID,
      fieldSetRoot: 'cd'.repeat(32),
      fieldSet: { schema: DISCARD_SCHEMA, values, fieldSecret: '' },
      ...over,
    });
  const records = () => {
    const c = chain();
    // A lot combined from two others, and a part of a split lot.
    const combined = counted(
      doc('L-0010', {
        kind: 'harvest-lot',
        about: [c.lot1.id, c.lot3.id],
        dateCreated: '2026-10-20',
        notes: 'Combined from lots: L-0007, L-0009',
      }),
      [null, null, '900'],
    );
    const part = counted(
      doc('L-0007-A', {
        kind: 'harvest-lot',
        about: [c.lot1.id],
        dateCreated: '2026-10-21',
        notes: 'Split from lot: L-0007',
      }),
      [null, '1000', null],
    );
    // Sealed in December, discarded in August as stated: in the period by its stated date.
    const dBatch = discard('D-1', [c.b1.id], ['2', '450'], {
      dateCreated: '2026-12-02',
      notes: 'Discard date: 2026-08-01\nDiscarded material: Whole plants\nWeight: Weighed',
    });
    const dLot = discard('D-2', [c.lot1.id], [null, '1200'], { dateCreated: '2026-09-15' });
    // Discarded after the period, about nothing that is a batch or lot, and a corrected original.
    const dLate = discard('D-3', [c.b1.id], ['5', null], { dateCreated: '2026-12-05' });
    const dLoose = discard('D-4', [c.coa.id], ['1', null], { dateCreated: '2026-09-01' });
    const dOld = { ...discard('D-5', [c.b1.id], ['99', null], { dateCreated: '2026-09-01' }), supersededBy: 'D-6' };
    return { c, all: [...all(c), combined, part, dBatch, dLot, dLate, dLoose, dOld] };
  };

  it('takes the discards about a batch or lot dated in the period, by the date discarded when stated', () => {
    const { all: recs } = records();
    const s = selectPack(recs, PERIOD);
    expect(s.discards.map((r) => r.id)).toEqual(['D-2', 'D-1']);
    expect(packRecords(s).map((r) => r.id)).toEqual(expect.arrayContaining(['D-1', 'D-2']));
    const p = buildPack(s, noFacts, {}, ctx);
    expect(
      p.items
        .filter((i) => i.role === 'discard')
        .map((i) => i.record.id)
        .sort(),
    ).toEqual(['D-1', 'D-2']);
  });

  it('sums each number over the records that state it, says how many do, and leaves out a batch outside the period', () => {
    const { all: recs } = records();
    const t = periodTotals(selectPack(recs, PERIOD));
    expect(t.batches).toBe(2);
    expect(t.plants).toEqual({ sum: 150, counted: 2, of: 2 });
    // The three original lots only: L-0010 (combined from L-0007 and L-0009) and L-0007-A (a part
    // of L-0007) hold material already counted in them, so they are counted on their own lines.
    expect(t.lots).toBe(3);
    expect(t.harvested).toEqual({ sum: 196, counted: 3, of: 3 });
    expect(t.wetGrams).toEqual({ sum: 51200, counted: 1, of: 3 });
    expect(t.dryGrams).toEqual({ sum: 10400, counted: 1, of: 3 });
    expect([t.combined, t.split]).toEqual([1, 1]);
    expect(t.discards).toBe(2);
    expect(t.plantsDiscarded).toEqual({ sum: 2, counted: 1, of: 2 });
    expect(t.gramsDiscarded).toEqual({ sum: 1650, counted: 2, of: 2 });
  });

  it('over the records on paper only, when asked', () => {
    const { all: recs } = records();
    const t = periodTotals(selectPack(recs, PERIOD), (r) => r.id !== 'D-2' && r.id !== 'L-0007');
    expect(t.discards).toBe(1);
    expect(t.gramsDiscarded).toEqual({ sum: 450, counted: 1, of: 1 });
    // L-0007 is off paper: its part's 1000 g fresh is still never added in its place.
    expect(t.wetGrams).toEqual({ counted: 0, of: 2 });
    expect(t.split).toBe(1);
  });

  // A lot split into two parts, and the parts combined again: the harvest is the original lot's.
  const lotOf = (id: string, values: (string | null)[], over: Partial<StrainRecord> & { about?: string[] } = {}) =>
    counted(doc(id, { kind: 'harvest-lot', dateCreated: '2026-07-01', ...over }), values);
  it('A split into A-1 and A-2, combined back into C: one lot of 1.000 g harvested, two parts, one combined', () => {
    const a = lotOf('A', ['10', '5000', '1000']);
    const a1 = lotOf('A-1', [null, null, '600'], {
      about: ['A'],
      notes: 'Split from lot: A',
      dateCreated: '2026-07-02',
    });
    const a2 = lotOf('A-2', [null, null, '400'], {
      about: ['A'],
      notes: 'Split from lot: A',
      dateCreated: '2026-07-02',
    });
    const c = lotOf('C', [null, null, '1000'], {
      about: ['A-1', 'A-2'],
      notes: 'Combined from lots: A-1, A-2',
      dateCreated: '2026-07-03',
    });
    const s = selectPack([a, a1, a2, c], PERIOD);
    expect([...s.derived]).toEqual([
      ['A-1', 'split'],
      ['A-2', 'split'],
      ['C', 'combined'],
    ]);
    const t = periodTotals(s);
    expect(t.lots).toBe(1);
    expect(t.dryGrams).toEqual({ sum: 1000, counted: 1, of: 1 });
    expect(t.harvested).toEqual({ sum: 10, counted: 1, of: 1 });
    expect([t.split, t.combined]).toEqual([2, 1]);
    expect(t.unmarked).toBe(0);
    // Without the sealed lines nothing is guessed: never parts or combined, never added either.
    const bare = [a, { ...a1, notes: '' }, { ...a2, notes: '' }, { ...c, notes: '' }];
    const b = periodTotals(selectPack(bare, PERIOD));
    expect(b).toMatchObject({ lots: 1, split: 0, combined: 0, unmarked: 3 });
    expect(b.dryGrams).toEqual({ sum: 1000, counted: 1, of: 1 });
  });

  // A lot about its grow batch and an earlier lot (a re-harvest, or a reference), with no
  // combined or split line: not guessed at, not added, and said on its own line.
  const batchB = counted(doc('B-RE', { kind: 'grow-batch', dateCreated: '2026-06-01' }), ['40', null, null]);
  const e1 = lotOf('L-E1', ['20', null, '500'], { about: ['B-RE'] });
  const e2 = lotOf('L-E2', ['15', null, '300'], { about: ['B-RE'] });
  it('an ordinary lot about its batch and an earlier lot: on its own line, not added', () => {
    const re = lotOf('L-RE', ['10', null, '800'], { about: ['B-RE', 'L-E1'], dateCreated: '2026-08-01' });
    const s = selectPack([batchB, e1, re], PERIOD);
    expect([...s.derived]).toEqual([]);
    expect([...s.aboutOtherLots]).toEqual(['L-RE']);
    const t = periodTotals(s);
    expect(t).toMatchObject({ lots: 1, split: 0, combined: 0, unmarked: 1 });
    expect(t.dryGrams).toEqual({ sum: 500, counted: 1, of: 1 });
    // On the page, on paper too: the line and its count.
    const dates = new Map(packRecords(s).map((r) => [r.id, on('2026-08-02T15:00:00Z')] as const));
    const p = buildPack(selectPack([batchB, e1, re], PERIOD, 'es'), { ...noFacts, dates }, {}, { ...ctx, lang: 'es' });
    const h = renderToStaticMarkup(React.createElement(PackDocument, { pack: p, tr: es }));
    expect(h).toContain(
      '<tr data-pack-total="unmarked"><th scope="row">Lotes que se refieren a otro lote sin estar marcados como integrados ni como fracción (no se suman)</th><td>1</td></tr>',
    );
    // And in every language.
    for (const tr of [enT, makeTranslator('de', appDe), makeTranslator('fr', appFr), makeTranslator('ja', appJa)])
      expect(renderToStaticMarkup(React.createElement(PackDocument, { pack: p, tr })), tr.lang).toContain(
        tr.t('app.pack.doc.total.unmarked'),
      );
  });

  it('an earlier lot replaced by a correction that isn’t held: still on the not-added line, never in the harvest totals', () => {
    const re = lotOf('L-RE', ['10', null, '800'], { about: ['B-RE', 'L-E1'], dateCreated: '2026-08-01' });
    const oldE1 = { ...e1, supersededBy: 'L-E1c' };
    const s = selectPack([batchB, oldE1, re], PERIOD);
    expect(s.lots.map((r) => r.id)).toEqual(['L-RE']);
    expect([...s.aboutOtherLots]).toEqual(['L-RE']);
    expect(s.replaced).toEqual([{ id: 'L-E1', name: 'Named L-E1' }]);
    const t = periodTotals(s);
    expect(t).toMatchObject({ lots: 0, split: 0, combined: 0, unmarked: 1 });
    expect(t.dryGrams).toMatchObject({ counted: 0, of: 0 });
  });

  it('a discard about a batch whose correction isn’t held: still listed and counted, the batch named as replaced', () => {
    const c = chain();
    const oldB1 = { ...c.b1, supersededBy: 'B-0042c' };
    const d1 = discard('D-1', [c.b1.id], ['2', '450'], { dateCreated: '2026-07-01' });
    // A lot names the batch.
    const s = selectPack([c.source, oldB1, c.lot1, d1], PERIOD);
    expect(s.discards.map((r) => r.id)).toEqual(['D-1']);
    expect(s.batches).toEqual([]);
    expect(s.replaced).toEqual([{ id: 'B-0042', name: 'Named B-0042' }]);
    const t = periodTotals(s);
    expect(t.discards).toBe(1);
    expect(t.plantsDiscarded).toEqual({ sum: 2, counted: 1, of: 1 });
    expect(t.gramsDiscarded).toEqual({ sum: 450, counted: 1, of: 1 });
    expect(buildPack(s, noFacts, {}, ctx).gaps).toContainEqual({ kind: 'replaced', name: 'Named B-0042' });
    // No lot names the batch: the discard is counted all the same, and the gap is still said.
    const alone = selectPack([c.source, oldB1, d1], PERIOD);
    expect(alone.discards.map((r) => r.id)).toEqual(['D-1']);
    expect(alone.replaced).toEqual([{ id: 'B-0042', name: 'Named B-0042' }]);
    expect(periodTotals(alone).plantsDiscarded).toEqual({ sum: 2, counted: 1, of: 1 });
    expect(buildPack(alone, noFacts, {}, ctx).gaps).toContainEqual({ kind: 'replaced', name: 'Named B-0042' });
    expect(packRecords(alone).map((r) => r.id)).not.toContain('B-0042');
  });

  it('the same with two earlier lots: still not read as a combined lot', () => {
    const re = lotOf('L-RE', ['10', null, '800'], { about: ['B-RE', 'L-E1', 'L-E2'], dateCreated: '2026-08-01' });
    const t = periodTotals(selectPack([batchB, e1, e2, re], PERIOD));
    expect(t).toMatchObject({ lots: 2, split: 0, combined: 0, unmarked: 1 });
    expect(t.dryGrams).toEqual({ sum: 800, counted: 2, of: 2 });
  });

  it('only a part in the period, its lot harvested before it or not held here: no harvest added', () => {
    const a = lotOf('A', ['10', '5000', '1000'], { dateCreated: '2026-03-01' });
    const a1 = lotOf('A-1', [null, null, '600'], { about: ['A'], notes: 'Split from lot: A' });
    const t = periodTotals(selectPack([a, a1], PERIOD));
    expect(t.lots).toBe(0);
    expect(t.dryGrams).toEqual({ counted: 0, of: 0 });
    expect(t.split).toBe(1);
    // Its lot not held at all: the sealed line still says it is a part.
    const orphan = lotOf('B-1', [null, null, '700'], { about: ['NOT-HELD'], notes: 'Split from lot: B' });
    expect(periodTotals(selectPack([orphan], PERIOD))).toMatchObject({ lots: 0, split: 1 });
  });

  it('a number too large to add shows in its row as sealed, and its total says so instead of leaving it out', () => {
    const big = lotOf('L-BIG', ['5', null, '1234567890123456']);
    const small = lotOf('L-SMALL', ['5', null, '100']);
    const t = periodTotals(selectPack([big, small], PERIOD));
    expect(t.dryGrams).toEqual({ counted: 2, of: 2, tooLarge: true });
    expect(t.harvested).toEqual({ sum: 10, counted: 2, of: 2 });
    const facts = {
      ...noFacts,
      dates: new Map([
        ['L-BIG', on('2026-07-01T15:00:00Z')],
        ['L-SMALL', on('2026-07-01T15:00:00Z')],
      ]),
    };
    const p = buildPack(selectPack([big, small], PERIOD, 'es'), facts, {}, { ...ctx, lang: 'es' });
    const h = renderToStaticMarkup(React.createElement(PackDocument, { pack: p, tr: es }));
    expect(h).toContain('1234567890123456 g en seco');
    expect(h).toMatch(/data-pack-total="dry"><th scope="row">Peso en seco<\/th><td>Demasiado grande para sumar<\/td>/);
  });

  it('a discard sealed long after the date discarded is flagged from the date discarded', () => {
    const lot = lotOf('L-1', ['5', null, '100']);
    const late = discard('D-L', ['L-1'], ['1', null], {
      dateCreated: '2026-10-15',
      notes: 'Discard date: 2026-08-01\nDiscarded material: Whole plants',
    });
    const prompt = discard('D-P', ['L-1'], ['1', null], {
      dateCreated: '2026-10-15',
      notes: 'Discard date: 2026-10-14',
    });
    const s = selectPack([lot, late, prompt], PERIOD, 'es');
    const dates = new Map(packRecords(s).map((r) => [r.id, on('2026-10-16T15:00:00Z')] as const));
    const p = buildPack(s, { ...noFacts, dates }, {}, { ...ctx, lang: 'es' });
    const item = (id: string) => p.items.find((i) => i.record.id === id);
    expect(item('D-L')).toMatchObject({ flag: 'muchLater', flagFrom: 'discarded' });
    expect(item('D-P')?.flag).toBeUndefined();
    const h = renderToStaticMarkup(React.createElement(PackDocument, { pack: p, tr: es }));
    expect(h).toContain('posterior a la fecha del descarte');
  });

  it('no number stated: no sum, never 0', () => {
    const lot = counted(doc('L-X', { kind: 'harvest-lot', dateCreated: '2026-07-01' }), [null, null, null]);
    const t = periodTotals(selectPack([lot], PERIOD));
    expect(t.dryGrams).toEqual({ counted: 0, of: 1 });
  });

  const tx = 'ab'.repeat(32);
  const on = (at: string): DateFacts => ({
    state: 'anchored',
    midnight: {
      network: 'mainnet',
      txHash: tx,
      reportedAt: at,
      check: {
        status: 'checked',
        txHash: tx,
        blockHeight: 4242,
        blockTime: Date.parse(at),
        indexers: 2,
        contract: { version: 'v1', address: 'cd'.repeat(32) },
      } as never,
    },
  });
  const render = (tr: Translator, undated: string[] = []) => {
    const { all: recs } = records();
    const s = selectPack(recs, PERIOD, tr.lang);
    const dates = new Map(
      packRecords(s)
        .filter((r) => !undated.includes(r.id))
        .map((r) => [r.id, on(`${r.dateCreated || '2026-07-01'}T15:00:00Z`)] as const),
    );
    const links = new Map(packRecords(s).map((r) => [r.id, plainCheckLink('https://veilcore.org', r, tr.lang) ?? '']));
    const p = buildPack(
      s,
      { ...noFacts, dates, links },
      { plants: 150, inFlower: 92, patients: 3 },
      { ...ctx, lang: tr.lang },
    );
    return renderToStaticMarkup(React.createElement(PackDocument, { pack: p, tr }));
  };

  it('in Spanish: each lot’s weights, each discard with its date and its check link, and the totals, as VeilCore’s sums', () => {
    const h = render(es);
    expect(h).toContain('118 plantas cosechadas, 51.200 g en fresco, 10.400 g en seco');
    expect(h).toMatch(/data-production="D-1" data-role="discard"/);
    expect(h).toContain('2 plantas descartadas, 450 g descartados');
    expect(h).toContain('Fecha del descarte declarada: 01/08/2026');
    expect(h).toContain('Material descartado: Plantas enteras');
    expect(h).toContain('Peso: pesado');
    expect(h).toMatch(/data-pack-item="D-1"/);
    expect(h).toContain('Totales del período');
    expect(h).toMatch(
      /data-pack-total="dry"><th scope="row">Peso en seco<\/th><td>10\.400 g<span class="small muted" data-pack-total-partial=""> \(lo indican 1 de 3 registros VeilCore\)/,
    );
    expect(h).toMatch(/data-pack-total="gramsDiscarded"><th scope="row">Peso descartado<\/th><td>1\.650 g<\/td>/);
    expect(h).toMatch(
      /data-pack-total="combined"><th scope="row">Lotes integrados a partir de otros lotes<\/th><td>1</,
    );
    expect(h).toContain('no es un inventario: nada de esto muestra lo dispensado, lo trasladado ni el stock.');
    // The holder's reason and method stay in the record, never on the pack.
    expect(h).not.toContain('Discard date:');
    // VeilCore's sums are not the association's statement.
    expect(h).toContain('Los cálculos de referencia de VeilCore');
  });

  it('a total no record on paper states is on screen only, and so is a discard not dated on Midnight', () => {
    // D-1 (2 plants) is not dated: off paper. D-2, on paper, states grams but no plants.
    const h = render(es, ['D-1']);
    expect(h).toMatch(/data-production="D-1" data-role="discard" data-no-print=""/);
    expect(h).toMatch(/<tr data-pack-total="plantsDiscarded" data-no-print="">/);
    expect(h).toMatch(/data-pack-total="gramsDiscarded"><th scope="row">Peso descartado<\/th><td>1\.200 g<\/td>/);
    // Nothing on paper at all: no line.
    expect(render(es, ['D-1', 'D-2'])).not.toContain('data-pack-total="discards"');
  });

  it('in all five languages', () => {
    const want: Record<string, string> = {
      en: 'Totals for the period',
      es: 'Totales del período',
      de: 'Summen für den Zeitraum',
      fr: 'Totaux de la période',
      ja: 'この期間の合計',
    };
    const trs: Translator[] = [
      enT,
      es,
      makeTranslator('de', appDe),
      makeTranslator('fr', appFr),
      makeTranslator('ja', appJa),
    ];
    for (const tr of trs) {
      const h = render(tr);
      expect(h, tr.lang).toContain(want[tr.lang]);
      expect(h, tr.lang).toContain(tr.t('app.pack.doc.totalsRule'));
      expect(h, tr.lang).not.toMatch(/app\.pack\./);
    }
  });
});
