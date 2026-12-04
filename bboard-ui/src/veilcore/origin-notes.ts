// "Where it came from": what a holder knows about material they did not breed (a landrace, an
// heirloom, seed from a genebank or another breeder), written into the record's notes.
//
// Why the notes. A plant record seals exactly the fields in commitment.ts plantRecordFields, and
// every implementation (this app, the registry, the SDKs in three languages) computes the same
// fingerprint from them. A new sealed field would need a new profile version and all of them
// changed together; the notes are already sealed, locked and committed, and change nothing about
// how any record hashes. So, like the stage header (components/stage/stage-notes.ts), these go in
// the notes as a block of labelled lines, then a blank line, then the holder's own notes:
//
//   Where it came from: Sierra Mazateca, seed from a community seed bank
//   Collection or community: Banco Comunitario de Semillas
//   Country of origin: MEX
//   Received on: 2019-03-04
//   SMTA: 00AB12
//   DOI or PUID: 10.18730/ABC123
//
//   <anything else the holder wrote>
//
// The labels are always this English, whatever language the screen is in, so every record reads
// the same; the screens show them in the visitor's language. Each value is flattened to one line
// when it is written (control characters and bidirectional overrides too), so a value can never
// start a line of its own and be read as another label. And the holder's own notes can't pose as
// a block: when they would start with one of these labels (or a batch's, or the stage header's),
// they are sealed after a "Notes:" line, which no reader takes for a label (guardNotes).
// The MCPD codes (FAO/Bioversity Multi-Crop Passport Descriptors v2.1) come from a genebank's
// passport sheet through the bulk import, kept as the sheet wrote them, with the code's meaning
// in brackets for SAMPSTAT, COLLSRC and MLSSTAT.
//
// Every line is the holder's own statement: nobody checked it. A record with these lines still
// says nothing about who bred the material: the date shows the holder had the record by then,
// not who bred it or where it came from (the check page says so).
// SPDX-License-Identifier: Apache-2.0

/**
 * One line: every line break, control character, line or paragraph separator and bidirectional
 * override or isolate becomes a space (an override could make a value display as another).
 */
export const flattenAnswer = (s: string | undefined): string =>
  (s ?? '')
    .replace(/[\p{Cc}\u2028\u2029\u202A-\u202E\u2066-\u2069]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Who the material is from: bred by the holder (they made a cross), selected by the holder from
 * plants they got, received, or a community's landrace or heirloom. "Selected" is its own answer
 * (summit, 25 Nov 2026): picking plants out of someone else's material, a landrace above all, is
 * not the holder's own breeding, so it goes to "Where it came from" like received material.
 */
export type OriginSource = 'bred' | 'selected' | 'received' | 'landrace';
export const ORIGIN_SOURCES: readonly OriginSource[] = ['bred', 'selected', 'received', 'landrace'];

/** The breeding method a landrace or heirloom is sealed with (breeding-methods.ts, always this English). */
export const LANDRACE_METHOD = 'Landrace / heirloom';

export type Origin = {
  /** Free text: a community, a place, a seed bank, the person it came from. */
  readonly from: string;
  readonly collection: string;
  /** As written: a name, or an ISO 3166-1 three-letter code (MCPD ORIGCTY). */
  readonly country: string;
  /** When the holder received it: YYYY-MM-DD from the form, or as a passport sheet wrote it. */
  readonly received: string;
  readonly permit: string;
  readonly smta: string;
  readonly ircc: string;
  /** A GLIS DOI or another permanent unique identifier (MCPD PUID). */
  readonly doi: string;
  /** MCPD SAMPSTAT (biological status, 300 = traditional cultivar / landrace), from an import. */
  readonly sampStat: string;
  /** MCPD COLLSRC (collecting or acquisition source), from an import. */
  readonly collSrc: string;
  /** MCPD DONORNAME and DONORCODE: who it was received from, from an import. */
  readonly donor: string;
  /** MCPD INSTCODE: the institute holding the accession, from an import. */
  readonly instCode: string;
  /** MCPD COLLSITE: where it was collected, from an import. */
  readonly collSite: string;
  /** MCPD MLSSTAT: whether it is in the Plant Treaty's Multilateral System, from an import. */
  readonly mlsStat: string;
  /** MCPD ANCEST: the pedigree as the sheet wrote it, from an import. */
  readonly ancest: string;
  /**
   * The variety's registration number where a national register lists it, as the holder wrote
   * it ("INASE RNC 12345"): typed on the plant's first screen, for a variety the holder bred or
   * received alike (an Argentine association's six-monthly statement names "la variedad genética
   * registrada utilizada": authority-pack.ts). The holder's statement; nobody checked it.
   */
  readonly registration: string;
  /**
   * A registration applied for and not granted yet: the file number the application got, as the
   * holder wrote it ("EX-2026-01234567-APN-DRV#INASE"). Sealed under its own label, never under
   * "Variety registration:", so nothing that reads a registration number can take a pending
   * application for one (Argentina review, 3 Dec 2026: most cannabis varieties there are pending).
   */
  readonly registrationPending: string;
};
export type OriginField = keyof Origin;

/** The label each value is sealed under, in this order. Never translated: see the top of this file. */
export const ORIGIN_LABELS: readonly (readonly [OriginField, string])[] = [
  ['from', 'Where it came from: '],
  ['collection', 'Collection or community: '],
  ['country', 'Country of origin: '],
  ['received', 'Received on: '],
  ['permit', 'Permit: '],
  ['smta', 'SMTA: '],
  ['ircc', 'IRCC: '],
  ['doi', 'DOI or PUID: '],
  ['sampStat', 'MCPD SAMPSTAT: '],
  ['collSrc', 'MCPD COLLSRC: '],
  ['donor', 'Donor: '],
  ['instCode', 'Holding institute (INSTCODE): '],
  ['collSite', 'Collecting site: '],
  ['mlsStat', 'MCPD MLSSTAT: '],
  ['ancest', 'Pedigree (ANCEST): '],
  ['registration', 'Variety registration: '],
  // Added 3 Dec 2026, last so a record sealed before reads exactly as it did. An app from before
  // then doesn't know the label, stops there, and shows the block as the holder's own notes: the
  // file number is never read as a registration number, by any version.
  ['registrationPending', 'Variety registration pending: '],
];

/**
 * Labels other notes headers start with: the stage header (stage-notes.ts) and a batch's lines
 * (ask/batch.ts). Kept here so the holder's own notes can never begin like any of them.
 */
const OTHER_LABELS = ['Stage: ', 'Selected for: ', 'Sire semen code: ', 'Lot: ', 'Lot size: '];

/** The line put before the holder's own notes when they would start like a label. */
export const NOTES_GUARD = 'Notes:';

/**
 * The holder's own notes, trimmed, sealed so they can't pose as a labelled block: when the first
 * line starts with any label, a "Notes:" line goes first. Notes that don't are unchanged.
 */
export const guardNotes = (notes: string): string => {
  const rest = notes.trim();
  const first = rest.split(/\r\n|\r|\n/, 1)[0] ?? '';
  const looks = [...ORIGIN_LABELS.map(([, l]) => l), ...OTHER_LABELS].some((l) => first.startsWith(l));
  return looks ? `${NOTES_GUARD}\n${rest}` : rest;
};

/** The most characters kept per value (a draft keeps no more than it would seal). */
export const ORIGIN_MAX = 200;

export const emptyOrigin = (): Origin => ({
  from: '',
  collection: '',
  country: '',
  received: '',
  permit: '',
  smta: '',
  ircc: '',
  doi: '',
  sampStat: '',
  collSrc: '',
  donor: '',
  instCode: '',
  collSite: '',
  mlsStat: '',
  ancest: '',
  registration: '',
  registrationPending: '',
});

export const originHasContent = (o: Partial<Origin> | undefined): boolean =>
  !!o && ORIGIN_LABELS.some(([k]) => flattenAnswer(o[k]) !== '');

/** A stored origin read back: strings only, each cut to ORIGIN_MAX. */
export const parseOrigin = (v: unknown): Origin | undefined => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  const out = { ...emptyOrigin() } as Record<OriginField, string>;
  for (const [k] of ORIGIN_LABELS) if (typeof o[k] === 'string') out[k] = o[k].slice(0, ORIGIN_MAX);
  return out;
};

/** The labelled lines, one per value given, in ORIGIN_LABELS order. */
export const originLines = (o: Partial<Origin> | undefined): string[] =>
  o
    ? ORIGIN_LABELS.flatMap(([k, label]) => {
        const v = flattenAnswer(o[k]).slice(0, ORIGIN_MAX);
        return v ? [`${label}${v}`] : [];
      })
    : [];

/**
 * The notes a record is sealed with: the origin block first, a blank line, then the rest as
 * written; with no block, the holder's notes guarded so they can't pose as one (guardNotes).
 */
export const originNotes = (o: Partial<Origin> | undefined, notes: string): string => {
  const lines = originLines(o);
  const rest = guardNotes(notes);
  if (!lines.length) return rest;
  return rest ? `${lines.join('\n')}\n\n${rest}` : lines.join('\n');
};

/**
 * Read the block originNotes writes, at the start of `notes` (after a stage header, pass what
 * parseStageHeader leaves as `rest`). Only labelled lines, in any order, ended by a blank line or
 * the end; anything else is the holder's own notes, returned whole.
 */
export const parseOriginBlock = (notes: unknown): { origin: Partial<Origin>; rest: string } => {
  if (typeof notes !== 'string' || !notes) return { origin: {}, rest: '' };
  const lines = notes.split(/\r\n|\r|\n/);
  const origin: Partial<Record<OriginField, string>> = {};
  let i = 0;
  for (; i < lines.length; i++) {
    const hit = ORIGIN_LABELS.find(([, label]) => lines[i].startsWith(label));
    if (!hit || origin[hit[0]] !== undefined) break;
    origin[hit[0]] = lines[i].slice(hit[1].length).trim();
  }
  const ended = i === lines.length || lines[i] === '';
  if (i === 0 || !ended) return { origin: {}, rest: notes.trim() };
  return {
    origin,
    rest: lines
      .slice(i + 1)
      .join('\n')
      .trim(),
  };
};

/**
 * An Argentine electronic file number, as TAD issues them ("EX-2022-53140190--APN-DA#INASE"),
 * however it was typed: lower case, spaces or no dash ("EX 2026 01234567", "EX2026-01234567"),
 * en or em dashes ("EX–2026–01234567").
 */
const FILE_NUMBER = /(?<![\p{L}\p{N}])ex[\s\-–—]*\d{4}[\s\-–—]*\d{4,}/iu;

/** Words that say a registration is applied for and not granted, anywhere in the value. */
//   Short forms a holder copies from a receipt count too (review of #316, round 4): "Exp." or
//   "Exp" before a number, "Expdte.", "Sol.", "Trám.", "provisorio", "en proceso". "Sol" and
//   "Trám" only with their full stop, and "Exp" only with a full stop or a number after it, so a
//   variety called "Sol" or a word like "Experimental" is not taken for one.
const PENDING_WORDS =
  /(?<![\p{L}])(?:en\s+tr[aá]mite|tr[aá]mite|tr[aá]m\.|pendiente|solicitud|solicitad[ao]|sol\.|presentad[ao]|provisori[ao]|en\s+proceso|expte|expdte|exp(?:\.|(?=\s*\d))|expediente|pending|applied|application|in\s+bearbeitung|beantragt|antrag|en\s+cours|demande|demandée)(?![\p{L}])|申請|出願/iu;

/** Whether a value mentions an Argentine file number anywhere (the form says so). */
export const mentionsFile = (v: string | undefined): boolean => FILE_NUMBER.test(flattenAnswer(v));

/**
 * Whether a value says the registration is pending: a pending word anywhere ("en trámite",
 * "Solicitada", "Presentada ante INASE", "expte. 1234/2019") or a file number. Used to seal it
 * under its own line; a reader never needs it to keep a value out of the number column, since
 * only the strict granted shape goes there (grantedNumber).
 */
export const looksPending = (v: string | undefined): boolean => {
  const s = flattenAnswer(v);
  return PENDING_WORDS.test(s) || FILE_NUMBER.test(s);
};

/**
 * The only values read as a granted registration number (review of #316, round 3: list what is
 * granted, never guess what is pending). The whole value is an optional prefix and one number:
 *   - "RNC" or "RNPC" (optionally after "INASE", optionally with "N°", "Nº", "n.º", "Nro.", "No.",
 *     "Nr."), then digits, which may carry a thousands dot or a year ("1234", "1.234", "1234/2019"),
 *     or the same digits written the Japanese way, "第1234号";
 *   - or "Registro" and/or "N°", "Nº", "n.º", "Nro.", "No.", "Nr.", or nothing, then plain digits
 *     only (or "第1234号").
 * "Nr." and 第…号 are what the German and Japanese hints show (review of #316, round 4); they
 * change only how the number is introduced, so a pending word or file number still wins.
 * Spaces around it and one trailing full stop are allowed; nothing else. INASE's own notices
 * name a registration by its resolution and file number and print no separate RNC number
 * (Boletín Oficial, e.g. Res. INASE 315/2024 and 260/2022), so the shape is kept to what a
 * holder would copy from a constancia, and anything else is shown as typed, never as a number.
 */
const NUMERO = String.raw`(?:N\s?[°º]|n\.?\s?[º°]\.?|Nro\.?|Nr\.?|No\.?|N\.)`;
const RNC_DIGITS = String.raw`\d{1,6}(?:\.\d{3})?(?:/\d{2,4})?`;
const GRANTED = new RegExp(
  String.raw`^(?:(?:INASE\s+)?RN(?:P)?C\s*(?:(?:${NUMERO}\s*)?${RNC_DIGITS}|第\s*${RNC_DIGITS}\s*号)|(?:Registro\s*)?(?:(?:${NUMERO}\s*)?\d{1,6}|第\s*\d{1,6}\s*号))\s*\.?$`,
  'iu',
);
export const grantedNumber = (v: string | undefined): string | undefined => {
  const s = flattenAnswer(v);
  return s && GRANTED.test(s) && !looksPending(s) ? s : undefined;
};

/**
 * The registration lines to seal from what the holder typed: ticked as pending, or saying so
 * (looksPending), it goes under "Variety registration pending"; otherwise under "Variety
 * registration" exactly as typed. What a reader shows is decided by registrationState.
 */
export const sealedRegistration = (
  typed: string | undefined,
  pending: boolean | undefined,
): Pick<Origin, 'registration' | 'registrationPending'> => {
  const v = typed ?? '';
  return pending || looksPending(v)
    ? { registration: '', registrationPending: v }
    : { registration: v, registrationPending: '' };
};

/**
 * What a sealed block says about the variety's registration, for every reader (the pack, the
 * review screen, the origin lines):
 *   - registered: the "Variety registration" value has the strict granted shape (grantedNumber),
 *     and no pending line says otherwise. The only kind printed as a registration number.
 *   - pending: a pending line, or a "Variety registration" value that says pending or names a
 *     file number. Shown as "en trámite (…)".
 *   - stated: anything else the holder wrote. Shown as written, labelled as their statement.
 */
export type RegistrationState =
  | { readonly kind: 'registered'; readonly number: string }
  | { readonly kind: 'pending'; readonly file: string }
  | { readonly kind: 'stated'; readonly text: string }
  | { readonly kind: 'none' };
export const registrationState = (o: Partial<Origin> | undefined): RegistrationState => {
  const value = flattenAnswer(o?.registration);
  const file = flattenAnswer(o?.registrationPending);
  if (file) return { kind: 'pending', file: value ? `${file}; ${value}` : file };
  if (!value) return { kind: 'none' };
  const number = grantedNumber(value);
  if (number) return { kind: 'registered', number };
  if (looksPending(value)) return { kind: 'pending', file: value };
  return { kind: 'stated', text: value };
};

/** How a line is labelled on screen: an origin field, or a registration as the holder wrote it. */
export type ShownOriginField = OriginField | 'registrationStated';

/**
 * The origin lines as a reader shows them, in ORIGIN_LABELS order, with the registration read
 * through registrationState: a number only in the strict granted shape; pending as pending;
 * anything else as the holder's statement.
 */
export const shownOriginLines = (o: Partial<Origin> | undefined): (readonly [ShownOriginField, string])[] => {
  const out: (readonly [ShownOriginField, string])[] = [];
  for (const [k] of ORIGIN_LABELS) {
    if (k === 'registration' || k === 'registrationPending') continue;
    const v = flattenAnswer(o?.[k]);
    if (v) out.push([k, v]);
  }
  const r = registrationState(o);
  if (r.kind === 'registered') out.push(['registration', r.number]);
  else if (r.kind === 'pending') out.push(['registrationPending', r.file]);
  else if (r.kind === 'stated') out.push(['registrationStated', r.text]);
  return out;
};

/**
 * An MCPD ACQDATE (YYYYMMDD, unknown parts as dashes: "1968----") as it is sealed: a full date as
 * YYYY-MM-DD, anything else exactly as the sheet wrote it.
 */
export const acqDateOf = (v: string): string => {
  const s = v.trim();
  const m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : s;
};

/** What an MCPD code's group means, in plain English (sealed) and as a key for the screens. */
export type McpdField = 'sampStat' | 'collSrc' | 'mlsStat';
const MCPD_GROUPS: Record<McpdField, readonly [RegExp, string, string][]> = {
  sampStat: [
    [/^1\d\d$/, 'wild', 'wild'],
    [/^2\d\d$/, 'weedy', 'weedy'],
    [/^300$/, 'landrace', 'traditional cultivar or landrace'],
    [/^4\d\d$/, 'research', 'breeding or research material'],
    [/^500$/, 'improved', 'advanced or improved cultivar'],
    [/^600$/, 'gmo', 'genetically modified'],
    [/^999$/, 'other', 'other'],
  ],
  collSrc: [
    [/^1\d$/, 'wild', 'wild habitat'],
    [/^2\d$/, 'farm', 'farm or cultivated habitat'],
    [/^30$/, 'market', 'market or shop'],
    [/^40$/, 'institute', 'institute, research station or genebank'],
    [/^50$/, 'seedCompany', 'seed company'],
    [/^6\d$/, 'weedy', 'weedy or disturbed habitat'],
    [/^99$/, 'other', 'other'],
  ],
  mlsStat: [
    [/^0$/, 'out', 'not in the Multilateral System'],
    [/^1$/, 'in', 'in the Multilateral System'],
  ],
};

/** The group an MCPD code belongs to ('landrace', 'farm'…), or undefined for a code not in the list. */
export const mcpdGroup = (field: McpdField, code: string): string | undefined =>
  MCPD_GROUPS[field].find(([re]) => re.test(code.trim()))?.[1];

/** A code as it is sealed: "300 (traditional cultivar or landrace)", or as written when unknown. */
export const mcpdWithMeaning = (field: McpdField, code: string): string => {
  const c = code.trim();
  const hit = MCPD_GROUPS[field].find(([re]) => re.test(c));
  return hit ? `${c} (${hit[2]})` : c;
};

/** MCPD SAMPSTAT codes for wild, weedy and traditional material: nobody's own breeding. */
export const isTraditionalOrWild = (sampStat: string): boolean => /^(1\d\d|2\d\d|300)$/.test(sampStat.trim());
