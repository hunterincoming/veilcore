// What the logging flow keeps between visits, and how it words a failed date stamp.
//
// The draft: everything typed on the first screen is kept in this browser as it is typed,
// so "Home. Your progress is saved." is true before sealing too. Photos are kept as their
// fingerprints (only the fingerprints are ever sealed), so nothing large or private is
// stored. The draft goes once the plant is sealed.
// SPDX-License-Identifier: Apache-2.0

import type { ParentRef, StrainRecord } from '../../veilcore/records';
import type { SealInput } from '../../veilcore/seal-record';
import { parseStageHeader, stageNotes } from '../stage/stage-notes';
import { enT, type Translator } from '../../i18n/translate';
import { errorDetail, errorReason, errorWords, isKnownError } from '../../i18n/error-words';
import { unconfirmedTxOf } from '../../veilcore/chain/unconfirmed';
import { RELAY_PAUSED_TEXT, isMidnightPaused } from '../../veilcore/chain/midnight-reach';
import { keptOnDeviceOnly } from '../../veilcore/outbox';
import {
  answerNotSent,
  outcomeOf,
  pastItsTime,
  pendingCalls,
  settledWords,
  stillUnchecked,
  type Outcome,
} from '../../veilcore/chain/pending-calls';
import { animalDraftHasContent, parseAnimalDraft, type AnimalDraft, type LogKind } from './animal-draft';
import { parseStrainDraft, strainDraftHasContent, type StrainDraft } from './strain-draft';
import {
  LANDRACE_METHOD,
  ORIGIN_MAX,
  emptyOrigin,
  originHasContent,
  originNotes,
  parseOrigin,
  parseOriginBlock,
  sealedRegistration,
  type Origin,
  type OriginSource,
} from '../../veilcore/origin-notes';

export const DRAFT_KEY = 'veilcore.log-draft.v1';

export type DraftPhoto = { readonly name: string; readonly fingerprint: string };

export type Draft = {
  strainName: string;
  bredBy: string;
  dateCreated: string;
  parents: ParentRef[];
  taxon: string;
  breedingMethod: string;
  refId: string;
  notes: string;
  photos: DraftPhoto[];
  /**
   * The next generation or selection of this record (components/stage): its first screen
   * says a record dates nothing earlier than its sealing, and asks the two questions below.
   */
  stageOf?: string;
  /** "What stage is this?": sealed as the notes' "Stage:" line (stage-notes.ts). */
  stage?: string;
  /** "What did you select for?": sealed as the notes' "Selected for:" line. */
  selectedFor?: string;
  /**
   * The holder ticked "Keep this record on this device and in my backup only" (a plant:
   * docs/device-only-records.md). Only the box sets it: a link or Ask never does. Not sealed: the
   * record is made with the mark (records.ts createRecord), and a parent kept here forces it.
   */
  deviceOnly?: true;
  /**
   * A parent kept on this device only was picked for this plant (device-only-plant.ts
   * withParents). The mark it forced stays when the parent's chip is taken off: only the holder
   * unticking the box, after the same question as for a next generation, turns it off.
   */
  fromKeptHere?: true;
  /** "A plant" or "An animal" on the first screen (animal-draft.ts). Absent: a plant. */
  kind?: LogKind;
  /** What was typed on the animal form, kept apart from the plant's fields above. */
  animal?: AnimalDraft;
  /** What was typed on the strain form (strain-draft.ts). */
  strain?: StrainDraft;
  /**
   * "Where is it from?": bred by the holder, selected from plants they got, received, or a
   * landrace or heirloom. Absent: worked out from "How it was made" (originSourceOf). Anything
   * but 'bred' makes "Bred by" optional and opens the "Where it came from" step.
   */
  source?: OriginSource;
  /**
   * A next stage's origin lines came from its parent record (nextStageDraft): the step says so.
   * Kept with the draft only; nothing about it is sealed.
   */
  originFromParent?: string;
  /** What the "Where it came from" step holds (veilcore/origin-notes.ts): sealed in the notes. */
  origin?: Origin;
  /**
   * The variety's registration number (origin-notes.ts `registration`), typed on the first
   * screen under "More details" whoever bred it: sealed in the notes' labelled block.
   */
  registration?: string;
  /**
   * Ticked when the registration is applied for and not granted yet: `registration` then holds
   * the application's file number, sealed under its own label (origin-notes.ts
   * `registrationPending`), never as a registration number.
   */
  registrationPending?: boolean;
};

/** Where the plant is from: as chosen, else a landrace when "How it was made" says so, else bred. */
export const originSourceOf = (d: Pick<Draft, 'source' | 'breedingMethod'>): OriginSource =>
  d.source ?? (d.breedingMethod === LANDRACE_METHOD ? 'landrace' : 'bred');

/** "Bred by" is needed only for the holder's own breeding: a landrace or received material has none to give. */
export const breederRequired = (d: Pick<Draft, 'source' | 'breedingMethod'>): boolean => originSourceOf(d) === 'bred';

/**
 * Whether the "Where it came from" step is offered, and its answers sealed: for anything but the
 * holder's own cross. A next stage too: it inherits its parent's answer (nextStageDraft), so a
 * selection from a landrace or from received material keeps saying where it came from.
 *
 * Lines carried over from a parent are kept whatever the answer, "I bred it" too (review of
 * #210): an F2 the holder really crossed from a landrace selection still came from that
 * landrace. The step stays, so the holder can remove a line only where they can see it.
 */
export const originApplies = (d: Pick<Draft, 'source' | 'breedingMethod' | 'originFromParent'>): boolean =>
  !!d.originFromParent || originSourceOf(d) !== 'bred';

/** What the first screen needs before "Next": a name, and who bred it when the holder did. */
export const plantReady = (d: Draft): boolean =>
  Boolean(d.strainName.trim() && (!breederRequired(d) || d.bredBy.trim()));

/** Today on the person's own calendar, not UTC: at 9pm in New Jersey it is still today. */
export const today = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const emptyDraft = (): Draft => ({
  strainName: '',
  bredBy: '',
  // Empty, never today (full review, 22 Nov): a years-old cultivar would read as "stated
  // today" to an examiner. The holder fills in their own date, or leaves it unstated.
  dateCreated: '',
  parents: [],
  taxon: '',
  breedingMethod: '',
  refId: '',
  notes: '',
  photos: [],
});

/** Anything typed beyond the date that is filled in for them. */
export const draftHasContent = (d: Draft): boolean =>
  Boolean(
    (d.animal && animalDraftHasContent(d.animal)) ||
    (d.strain && strainDraftHasContent(d.strain)) ||
    d.strainName.trim() ||
    d.bredBy.trim() ||
    d.parents.length ||
    d.taxon.trim() ||
    d.breedingMethod ||
    d.refId.trim() ||
    d.registration?.trim() ||
    d.notes.trim() ||
    d.stage?.trim() ||
    d.selectedFor?.trim() ||
    d.photos.length ||
    (d.source && d.source !== 'bred') ||
    originHasContent(d.origin),
  );

const str = (v: unknown, max = 2000): string => (typeof v === 'string' ? v.slice(0, max) : '');
const HEX64 = /^[0-9a-f]{64}$/;

/** Home's first-visit heading: a draft in this browser is named, so it is finished, not started again. */
export const draftHeading = (draft: Draft | undefined, tr: Translator = enT): string => {
  if (!draft) return tr.t('app.home.firstRecord');
  const name =
    draft.kind === 'animal' && draft.animal
      ? draft.animal.name.trim() || draft.animal.individualId.trim()
      : draft.kind === 'strain' && draft.strain
        ? draft.strain.name.trim() || draft.strain.designation.trim()
        : draft.strainName.trim();
  return name ? tr.t('app.home.continueDraftNamed', { name }) : tr.t('app.home.continueDraft');
};

/** Read a stored draft back, keeping only well-formed fields. */
export const parseDraft = (raw: string | null): Draft | undefined => {
  if (!raw) return undefined;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    if (!v || typeof v !== 'object') return undefined;
    const base = emptyDraft();
    const list = (x: unknown): Record<string, unknown>[] =>
      Array.isArray(x)
        ? (x as unknown[]).filter((p): p is Record<string, unknown> => !!p && typeof p === 'object')
        : [];
    const parents = list(v.parents)
      .filter((p) => typeof p.name === 'string')
      .map((p) => ({ name: str(p.name, 200), ...(typeof p.recordId === 'string' ? { recordId: p.recordId } : {}) }))
      .slice(0, 20);
    const photos = list(v.photos)
      .map((p) => ({ name: str(p.name, 200), fingerprint: str(p.fingerprint, 64) }))
      .filter((p) => HEX64.test(p.fingerprint))
      .slice(0, 50);
    const d: Draft = {
      strainName: str(v.strainName, 200),
      bredBy: str(v.bredBy, 200),
      // Left empty on purpose (a landrace or received material): kept empty, never today.
      dateCreated:
        v.dateCreated === ''
          ? ''
          : /^\d{4}-\d{2}-\d{2}$/.test(str(v.dateCreated))
            ? str(v.dateCreated)
            : base.dateCreated,
      parents,
      taxon: str(v.taxon, 200),
      breedingMethod: str(v.breedingMethod, 100),
      refId: str(v.refId, 200),
      notes: str(v.notes),
      photos,
      ...(typeof v.stageOf === 'string' && v.stageOf ? { stageOf: str(v.stageOf, 100) } : {}),
      ...(typeof v.stage === 'string' ? { stage: str(v.stage, 200) } : {}),
      ...(typeof v.selectedFor === 'string' ? { selectedFor: str(v.selectedFor, 500) } : {}),
      ...(v.deviceOnly === true ? { deviceOnly: true as const } : {}),
      ...(v.fromKeptHere === true ? { fromKeptHere: true as const } : {}),
      ...(v.kind === 'animal' || v.kind === 'plant' || v.kind === 'strain' ? { kind: v.kind } : {}),
      ...(v.animal !== undefined && parseAnimalDraft(v.animal) ? { animal: parseAnimalDraft(v.animal) } : {}),
      ...(v.strain !== undefined && parseStrainDraft(v.strain) ? { strain: parseStrainDraft(v.strain) } : {}),
      ...(v.source === 'bred' || v.source === 'selected' || v.source === 'received' || v.source === 'landrace'
        ? { source: v.source }
        : {}),
      ...(typeof v.originFromParent === 'string' && v.originFromParent
        ? { originFromParent: str(v.originFromParent, 200) }
        : {}),
      ...(parseOrigin(v.origin) ? { origin: parseOrigin(v.origin) } : {}),
      ...(typeof v.registration === 'string' ? { registration: str(v.registration, ORIGIN_MAX) } : {}),
      ...(v.registrationPending === true ? { registrationPending: true } : {}),
    };
    return draftHasContent(d) ? d : undefined;
  } catch {
    return undefined;
  }
};

/**
 * What a draft is sealed as (seal-record.ts): text trimmed, photos as their fingerprints only.
 * A next stage's two answers go first in the notes, one line each (stage-notes.ts); for a
 * landrace or received material, the "Where it came from" lines next (origin-notes.ts). What the
 * step held is sealed only while the step is offered: switching back to "I bred it" drops it.
 * The variety registration number is sealed in that block whoever bred it; a pending application
 * under its own line (sealedRegistration), never as a number.
 */
export const sealInputOf = (draft: Draft): SealInput => ({
  strainName: draft.strainName.trim(),
  bredBy: draft.bredBy.trim(),
  dateCreated: draft.dateCreated,
  notes: stageNotes(
    draft.stage,
    draft.selectedFor,
    originNotes(
      {
        ...(originApplies(draft) ? draft.origin : {}),
        ...sealedRegistration(draft.registration, draft.registrationPending),
      },
      draft.notes,
    ),
  ),
  parents: draft.parents,
  breedingMethod: draft.breedingMethod,
  photoFingerprints: draft.photos.map((p) => p.fingerprint),
  refId: draft.refId.trim(),
  taxon: draft.taxon.trim(),
});

/**
 * The origin lines a next stage inherits from its parent: the parent's sealed "Where it came
 * from" block, read back from its notes (after a stage header), without the variety
 * registration number, which belongs to the registered variety and not to a new stage.
 */
export const inheritedOrigin = (notes: unknown): Origin | undefined => {
  const { origin } = parseOriginBlock(parseStageHeader(notes).rest);
  const out = { ...emptyOrigin(), ...origin, registration: '', registrationPending: '' };
  return originHasContent(out) ? out : undefined;
};

/**
 * The first screen of the next generation or selection of a plant: this plant as its linked
 * parent (the way the parents box links a logged plant), its breeder and species carried
 * over to edit, and no date (the holder states one, 22 Nov). The name, "How it was made" and the stage questions start
 * empty: they are this stage's, not the parent's. The name box suggests one as a
 * placeholder only (nextStageNamePlaceholder), never as text that would be sealed unread.
 *
 * Where it came from travels down the line (summit, 25 Nov 2026): a parent sealed with origin
 * lines, or with no breeder, makes this stage a selection from it (a landrace's stays a
 * landrace), its "Where it came from" step offered and filled in with the parent's lines to
 * check and change. A parent the holder bred, with no origin lines, starts a stage the holder
 * bred too: no extra step.
 */
export const nextStageDraft = (
  parent: Pick<StrainRecord, 'id' | 'strainName' | 'bredBy' | 'taxon'> & {
    readonly breedingMethod?: string;
    readonly notes?: string;
    readonly deviceOnly?: true;
  },
): Draft => {
  // The next stage of a plant kept on this device only is kept here too, by the draft's own mark,
  // not only by the linked parent: taking the parent off must not make it an ordinary record.
  // Only the holder unticking the box turns it off, after saying what would then be sent
  // (DeviceOnlyPlantChoice.tsx; docs/device-only-records.md).
  const keptHere = parent.deviceOnly === true || keptOnDeviceOnly(parent.id);
  const origin = inheritedOrigin(parent.notes);
  const landrace = parent.breedingMethod === LANDRACE_METHOD;
  // A parent logged with no breeder (a landrace, or received material): the next stage asks for
  // none either, rather than nudging the holder to name someone.
  const notBred = landrace || !!origin || !parent.bredBy.trim();
  return {
    ...emptyDraft(),
    bredBy: parent.bredBy,
    ...(notBred ? { source: landrace ? 'landrace' : 'selected' } : {}),
    ...(origin ? { origin, originFromParent: parent.strainName } : {}),
    taxon: parent.taxon ?? '',
    parents: [{ recordId: parent.id, name: parent.strainName }],
    stageOf: parent.id,
    stage: '',
    selectedFor: '',
    ...(keptHere ? { deviceOnly: true as const } : {}),
  };
};

/**
 * The name box's placeholder for a next stage: "e.g. Harbour Pippin F3" when the parent's
 * generation is known (its sealed "Stage: F2", or a name ending in F2), else
 * "e.g. Harbour Pippin, next selection".
 */
export const nextStageNamePlaceholder = (
  parent: Pick<StrainRecord, 'strainName' | 'notes'>,
  tr: Translator = enT,
): string => {
  const name = parent.strainName.trim();
  const fromStage = /^F(\d{1,2})$/i.exec(parseStageHeader(parent.notes).stage ?? '');
  const fromName = /^(.*?)\s*\bF(\d{1,2})$/i.exec(name);
  if (fromStage) {
    const base = fromName ? fromName[1] : name;
    return tr.t('app.log.eg', { v: `${base} F${Number(fromStage[1]) + 1}` });
  }
  if (fromName) return tr.t('app.log.eg', { v: `${fromName[1]} F${Number(fromName[2]) + 1}` });
  return tr.t('app.log.egNextSelection', { name });
};

/**
 * Where a draft is kept. A plant logged from scratch (/new) and the next stage of a plant
 * (/new?next=<its id>) are kept apart, each next stage under its parent's id: starting a next
 * stage never replaces a plant half-logged (recheck 6: "Add the next generation" silently
 * replaced an unsaved draft).
 */
export const draftKeyFor = (nextOf?: string): string => (nextOf ? `${DRAFT_KEY}.next.${nextOf}` : DRAFT_KEY);

export const loadDraft = (nextOf?: string): Draft | undefined => {
  try {
    return parseDraft(localStorage.getItem(draftKeyFor(nextOf)));
  } catch {
    return undefined;
  }
};

export const saveDraft = (d: Draft, nextOf?: string): void => {
  try {
    if (draftHasContent(d)) localStorage.setItem(draftKeyFor(nextOf), JSON.stringify(d));
    else localStorage.removeItem(draftKeyFor(nextOf));
  } catch {
    /* a browser that keeps nothing: the draft lives only on this screen */
  }
};

export const clearDraft = (nextOf?: string): void => {
  try {
    localStorage.removeItem(draftKeyFor(nextOf));
  } catch {
    /* nothing kept, nothing to clear */
  }
};

/**
 * How the next stage of `parent` starts:
 *   - its own draft, if one is kept (picking up where they left off);
 *   - the plain draft, if that already is this plant's next stage (kept by an older version
 *     of the site under the plain key): it moves to its own key (`adopt`);
 *   - a fresh one. If a different plant is half-logged, `conflict` names it: the screen asks
 *     before going on, and that draft is never touched.
 */
export const nextStageStart = (
  parent: Pick<StrainRecord, 'id' | 'strainName' | 'bredBy' | 'taxon'> & {
    readonly breedingMethod?: string;
    readonly notes?: string;
  },
  plain: Draft | undefined,
  own: Draft | undefined,
): { draft: Draft; resumed: boolean; adopt?: true; conflict?: Draft } => {
  if (own) return { draft: own, resumed: true };
  if (plain?.stageOf === parent.id) return { draft: plain, resumed: true, adopt: true };
  const fresh = nextStageDraft(parent);
  if (plain && draftHasContent(plain)) return { draft: fresh, resumed: false, conflict: plain };
  return { draft: fresh, resumed: false };
};

/** The question when a different plant is half-logged: its name, or that it has none yet. */
export const unsavedPlantLine = (d: Draft, tr: Translator = enT): string =>
  d.kind === 'animal' && d.animal
    ? tr.t('app.animal.unsaved', {
        name: d.animal.name.trim() || d.animal.individualId.trim() || tr.t('app.log.noNameYet'),
      })
    : d.kind === 'strain' && d.strain
      ? tr.t('app.strain.unsaved', {
          name: d.strain.name.trim() || d.strain.designation.trim() || tr.t('app.log.noNameYet'),
        })
      : tr.t('app.log.unsavedPlant', { name: d.strainName.trim() || tr.t('app.log.noNameYet') });

// ---------------------------------------------------------------------------------------

/**
 * What a failed date stamp says. Plain, one sentence each, and never the plumbing (the fee
 * service, error codes): the plant is saved either way and the date stamp can wait.
 * The one thing that is never hidden: a transaction that WAS sent. Trying again then
 * could send it twice, so `retry` is false and the words say to check first.
 */
const UNREACHABLE =
  /reach|not answering|not configured|is configured|Failed to fetch|NetworkError|Load failed|timed? ?out|ECONN|ENOTFOUND|fetch failed/i;

/** "in about 3 minutes" when the error said how long, else "in a few minutes". */
const waitFor = (e: string, tr: Translator): string => {
  const minutes = /try again in about (\d+) min/i.exec(e)?.[1];
  return minutes ? tr.tp('app.chain.inAboutMinutes', Number(minutes)) : tr.t('app.chain.inAFewMinutes');
};

/** " (transaction abc…)" after "may already have gone out", when the error named it. */
const txWords = (tx: string | undefined, tr: Translator): string => (tx ? tr.t('app.chain.txParen', { tx }) : '');

/**
 * What any other failed network call says (pairing, proving you hold a record, a
 * verifier's check, a holder answering a request). The same rules as a date stamp: plain
 * words, never the plumbing (the fee service), and a transaction that WAS sent is never
 * hidden. Otherwise the first sentence of what went wrong, cut short if it is long.
 * The raw error is for the element's data-error attribute, not the screen.
 */
/**
 * "The contract …" reads as "That didn't go through: the contract …", and "A proving file …" as
 * "…: a proving file …"; acronyms (VeilCore, DNA) and "I" are kept.
 */
const lowerLead = (s: string): string =>
  /^(?:[A-Z][a-z]|A\s)/.test(s) ? `${s.charAt(0).toLowerCase()}${s.slice(1)}` : s;

/**
 * A call handed to the fee service with no answer back (veilcore/chain/unconfirmed.ts): its own
 * words, whole, since they say when it can no longer land. Retrying is only offered once Midnight
 * says it can't (pending-calls.ts): a "couldn't confirm" this page has since had Midnight's answer
 * for is said as that answer (it can't land any more, or it landed after all).
 */
const UNCONFIRMED =
  /^We couldn’t confirm whether this went through|^It hadn’t reached Midnight by |^Something sent from this browser may still reach Midnight|^It reached Midnight after all|^We still can’t reach Midnight to check|^Midnight couldn’t be checked for a day|^Your answer reached Midnight after all|^It reached Midnight \(transaction /;
/** Midnight's answer for it offers a retry: it can't land, it failed, a day passed, or an answer must be sent again. */
const RETRY_AFTER: ReadonlySet<Outcome> = new Set(['cannot-land', 'failed', 'unknown']);
const unconfirmedProblem = (e: string, tr: Translator): { text: string; retry: boolean } | undefined => {
  if (!UNCONFIRMED.test(e)) return undefined;
  const tx = unconfirmedTxOf(e);
  if (tx) {
    const settled = outcomeOf(tx);
    const kept = pendingCalls()[tx];
    const answer = settled ?? (kept && kept.state !== 'checking' ? { outcome: kept.state, call: kept } : undefined);
    if (answer) {
      const words = settledWords(answer.call, answer.outcome, settled?.status);
      const retry = RETRY_AFTER.has(answer.outcome) || words === answerNotSent(tx);
      return { text: errorWords(words, tr), retry };
    }
    if (kept?.state === 'checking' && pastItsTime(kept))
      return { text: errorWords(stillUnchecked(tx), tr), retry: false };
  }
  return {
    text: errorWords(e, tr),
    retry:
      /^It hadn’t reached Midnight by |^Midnight couldn’t be checked for a day|^Your answer reached Midnight after all/.test(
        e,
      ),
  };
};

/** Refused because dating on Midnight is paused now (chain/midnight-reach.ts): nothing was sent. */
export { isMidnightPaused };

/** The paused refusal's own key: dating paused, or (the relay alone) sending paused. */
const pausedKey = (e: string) =>
  e.trim().endsWith(RELAY_PAUSED_TEXT)
    ? ('app.err.chain.relayPaused' as const)
    : ('app.err.chain.midnightPaused' as const);

export const chainProblem = (error: string, tr: Translator = enT): { text: string; retry: boolean } => {
  // Paused while dating on Midnight is paused: said calmly, as it is. Nothing to retry by hand.
  if (isMidnightPaused(error)) return { text: tr.t(pausedKey(error)), retry: false };
  const e = error.trim().replace(/^(Error|SponsorRefusal):\s*/, '');
  const unsure = unconfirmedProblem(e, tr);
  if (unsure) return unsure;
  if (/WAS sent/.test(e)) {
    const tx = /WAS sent \(([^)]+)\)/.exec(e)?.[1];
    return { text: tr.t('app.chain.mayHaveGoneOut', { tx: txWords(tx, tr) }), retry: false };
  }
  const when = waitFor(e, tr);
  const nothingSent = /nothing was sent/i.test(e) ? tr.t('app.chain.nothingSent') : '';
  if (UNREACHABLE.test(e)) return { text: tr.t('app.chain.unreachable', { nothingSent, when }), retry: true };
  // The fee service's own reasons name it: say only that it didn't go through.
  if (/sponsor|fee service|ticket|proof of work/i.test(e)) {
    return { text: tr.t('app.chain.didntGoThrough', { nothingSent, when }), retry: true };
  }
  // One of the app's own sentences: said in the visitor's language, as a whole.
  const whole = e.replace(/\s*\(try again in about \d+ min\)/i, '');
  if (tr.lang !== 'en' && isKnownError(whole)) {
    const said = errorReason(whole, tr).replace(/[.!?。]+$/, '');
    const lead = tr.lang === 'de' || tr.lang === 'ja' ? said : said.charAt(0).toLowerCase() + said.slice(1);
    return { text: tr.t('app.chain.didntGoThroughBecause', { reason: lead, nothingSent: '' }), retry: true };
  }
  // One of the app's own sentences that ends "Try again in a few minutes." (the proving files,
  // proof-files.ts) is said whole, as the other languages say it, so the advice isn't cut off.
  if (isKnownError(whole) && /\.\s+Try again in a few minutes\.$/.test(whole)) {
    const said = whole.replace(/[.!?]+$/, '');
    return { text: tr.t('app.chain.didntGoThroughBecause', { reason: lowerLead(said), nothingSent: '' }), retry: true };
  }
  let reason = (/^(.+?[.!?])(\s|$)/.exec(e)?.[1] ?? e).replace(/\s*\(try again in about \d+ min\)/i, '');
  reason = reason.replace(/[.!?]+$/, '');
  if (reason.length > 160) reason = `${reason.slice(0, 157).trimEnd()}…`;
  if (!reason) return { text: tr.t('app.chain.didntGoThrough', { nothingSent, when }), retry: true };
  // Anything else, in another language: a translated sentence with the technical words, marked as English.
  if (tr.lang !== 'en') {
    return {
      text: tr.t('app.chain.didntGoThroughBecause', { reason: errorReason(e, tr), nothingSent }),
      retry: true,
    };
  }
  return { text: tr.t('app.chain.didntGoThroughBecause', { reason: lowerLead(reason), nothingSent }), retry: true };
};

// The first sentence of an error, for "Details": i18n/error-words.ts, where errors are worded.
export { errorDetail };

/**
 * A stamp stopped because this page's contract or proving files don't match the contract on
 * Midnight (chain/actions.ts). Both are pinned in the build this page was loaded from, and pages
 * come from the network first (docs/offline.md), so a page left open across a release is fixed
 * by reloading it. If the release itself doesn't match, reloading can't help: then it's for us.
 */
export const reloadMayFix = (error: string): boolean =>
  /The contract on the network is not the one this site was built for|This site’s proving files are not the ones the contract on the network uses/.test(
    error,
  );

export const stampProblem = (
  error: string,
  tr: Translator = enT,
): { text: string; retry: boolean; detail?: string } => {
  const e = error.trim();
  if (isMidnightPaused(e)) return { text: tr.t(pausedKey(e)), retry: false };
  if (/WAS sent/.test(e)) {
    const tx = /WAS sent \(([^)]+)\)/.exec(e)?.[1];
    return { text: tr.t('app.chain.stampMayHaveGoneOut', { tx: txWords(tx, tr) }), retry: false };
  }
  const unsure = unconfirmedProblem(e.replace(/^(Error|SponsorRefusal):\s*/, ''), tr);
  if (unsure) return unsure;
  const when = waitFor(e, tr);
  if (UNREACHABLE.test(e)) return { text: tr.t('app.chain.stampUnreachable', { when }), retry: true };
  // The friendly sentence, and under "Details" what actually went wrong, for reporting it.
  const detail = errorDetail(e);
  return {
    text: tr.t('app.chain.stampDidntGoThrough', { when }),
    retry: true,
    ...(detail ? { detail } : {}),
  };
};
