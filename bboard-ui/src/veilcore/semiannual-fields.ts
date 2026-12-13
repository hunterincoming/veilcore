// The fields of an Argentine medical-cannabis association's six-monthly report (informe
// semestral), and where the pack for the authority (authority-pack.ts) shows each one. A map, not
// a form: the pack is supporting material the association checks, signs and sends itself;
// VeilCore files nothing.
//
// What is known (Res. MS 800/2021, art. 4 ter, sub-section "Personas jurídicas permitidas", as
// incorporated by Res. MS 1780/2025): the six-monthly sworn report "detalla la cantidad de plantas
// en total y en floración, cantidad de pacientes vinculados y la variedad genética registrada
// utilizada", beside a chromatography report per lot (inc. f). A cultivator for third parties
// files the same without the patient count (Terceros cultivadores, inc. d). Production,
// movements and storage are the Responsable Técnico's cultivation plan and production record
// (inc. h); the patients' list,
// doses and treatments are the Director Médico's own report (inc. g) and never VeilCore's. No form
// or field list is published, and documents go by email as PDFs. Sources and the reading behind
// this: docs/document-chain.md, "The six-monthly report".
//
// FIELD-LIST-PENDING: the official field list has not been published. Every entry with status
// 'awaiting-field-list' is a field the list may or may not ask for. When it arrives: set each
// entry the list names to 'known' with the list's own words in `official`, add any field it names
// that is missing here, and point `pack` at the part of the pack that shows it (or add the part).
// The test (semiannual-fields.test.ts) holds the rules below so the map can't drift.
// SPDX-License-Identifier: Apache-2.0

/** Where a field's figure comes from. */
export type FieldSource =
  /** Typed by the officer when making the pack; never saved, never sent. */
  | 'typed'
  /** Read from the association's own sealed VeilCore records. */
  | 'records'
  /** Not in VeilCore and never will be: the association fills it elsewhere. */
  | 'never';

/** The part of the pack that shows a field (PackDocument.tsx data-pack-section and data-pack-total). */
export type PackPlace = 'variety' | 'plants' | 'patients' | 'production' | 'production-totals' | 'chromatography';

export type SemiannualField = {
  readonly id: string;
  /** 'known': named by a published rule. 'awaiting-field-list': FIELD-LIST-PENDING. */
  readonly status: 'known' | 'awaiting-field-list';
  /** The rule's own words, where a published rule names it. */
  readonly official?: string;
  /** Where the rule is: article and inciso. */
  readonly rule?: string;
  readonly source: FieldSource;
  /** Where the pack shows it; none for a field VeilCore does not hold. */
  readonly pack?: PackPlace;
  /**
   * A field about patients is a single count for the period at most: never a name, an ID, a
   * dose, a treatment or anything per patient (Ley 25.326 arts. 2 and 7; Ley 26.529 art. 2).
   */
  readonly aboutPatients?: 'count-only';
};

export const SEMIANNUAL_FIELDS: readonly SemiannualField[] = [
  {
    id: 'plantsTotal',
    status: 'known',
    official: 'cantidad de plantas en total',
    rule: 'Res. MS 800/2021, art. 4 ter, Personas jurídicas permitidas, inc. f',
    source: 'typed',
    pack: 'plants',
  },
  {
    id: 'plantsInFlower',
    status: 'known',
    official: 'cantidad de plantas … en floración',
    rule: 'Res. MS 800/2021, art. 4 ter, Personas jurídicas permitidas, inc. f',
    source: 'typed',
    pack: 'plants',
  },
  {
    id: 'linkedPatients',
    status: 'known',
    official: 'cantidad de pacientes vinculados',
    rule: 'Res. MS 800/2021, art. 4 ter, Personas jurídicas permitidas, inc. f',
    source: 'typed',
    pack: 'patients',
    aboutPatients: 'count-only',
  },
  {
    id: 'registeredVariety',
    status: 'known',
    official: 'la variedad genética registrada utilizada',
    rule: 'Res. MS 800/2021, art. 4 ter, Personas jurídicas permitidas, inc. f',
    source: 'records',
    pack: 'variety',
  },
  {
    id: 'chromatographyPerLot',
    status: 'known',
    official: 'informe cromatográfico por lote',
    rule: 'Res. MS 800/2021, art. 4 ter, Personas jurídicas permitidas, inc. f',
    source: 'records',
    pack: 'chromatography',
  },
  // FIELD-LIST-PENDING from here on: what the production record (inc. h) may be asked to show in
  // the six-monthly report, and what VeilCore already holds for it.
  { id: 'growBatches', status: 'awaiting-field-list', rule: 'inc. h', source: 'records', pack: 'production-totals' },
  { id: 'lotsHarvested', status: 'awaiting-field-list', rule: 'inc. h', source: 'records', pack: 'production-totals' },
  {
    id: 'plantsHarvested',
    status: 'awaiting-field-list',
    rule: 'inc. h',
    source: 'records',
    pack: 'production-totals',
  },
  { id: 'freshWeight', status: 'awaiting-field-list', rule: 'inc. h', source: 'records', pack: 'production-totals' },
  { id: 'dryWeight', status: 'awaiting-field-list', rule: 'inc. h', source: 'records', pack: 'production-totals' },
  { id: 'lotsCombinedOrSplit', status: 'awaiting-field-list', source: 'records', pack: 'production-totals' },
  { id: 'plantsDiscarded', status: 'awaiting-field-list', source: 'records', pack: 'production-totals' },
  { id: 'weightDiscarded', status: 'awaiting-field-list', source: 'records', pack: 'production-totals' },
  // Not held: VeilCore dates records; it is not a stock or dispensing ledger.
  { id: 'stock', status: 'awaiting-field-list', rule: 'inc. h ("guarda")', source: 'never' },
  { id: 'dispensedTotal', status: 'awaiting-field-list', source: 'never', aboutPatients: 'count-only' },
];

/**
 * What the association files elsewhere and VeilCore must never hold: listed so nobody adds them
 * to the map by mistake when the field list arrives.
 */
export const NEVER_IN_VEILCORE: readonly { readonly what: string; readonly rule: string }[] = [
  { what: 'list of users with name, DNI and address', rule: 'inc. c' },
  { what: 'patients, doses, THC concentration, treatments and progress', rule: 'inc. g' },
  { what: 'anything per patient, including what each one was given', rule: 'Ley 25.326 arts. 2, 7; Ley 26.529 art. 2' },
];

/** The entries still waiting for the official field list (FIELD-LIST-PENDING). */
export const awaitingFieldList = (): readonly SemiannualField[] =>
  SEMIANNUAL_FIELDS.filter((f) => f.status === 'awaiting-field-list');
