// Seal a document (/documents/new; docs/document-profile.md). The files are hashed here, in
// the browser, and only their SHA-256, name and size are sealed: the bytes never leave the
// device. One page, not the plant flow's steps: a document has no parents, photos or DNA.
//
// "Grow batch" and "Harvest lot" (docs/document-chain.md) are the same record with a guided
// start: the form of its numbers is chosen for the holder, the reference is its batch or lot ID,
// and it says what it is about. Its sealed type is `other`; what kind it is is read back from
// the sealed schema id (veilcore/document-kind.ts). A file is still needed: the holder's own
// batch sheet, or a plain-text sheet made here from the details that are not counts.
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useId, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  FormControlLabel,
  Link,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import {
  DOCUMENT_ABOUT_MAX,
  DOCUMENT_FILES_MAX,
  DOCUMENT_TYPES,
  MAX_DOCUMENT_BYTES,
  fingerprintFile,
  isDocument,
  type DocumentFile,
  type DocumentType,
} from '../../veilcore/document-profile';
import { sealDocumentRecord } from '../../veilcore/seal-record';
import { createRecord, isKeptOnDeviceOnly, tooLargeToSave, useRecords } from '../../veilcore/records';
import { makeVaultIfSafe } from '../../veilcore/api-store';
import { vaultNeedsBackup } from '../../veilcore/vault';
import { forgetUnusedKeys } from '../../veilcore/record-keys';
import { isLabReportRecord } from '../stage/lab-report-notes';
import { DEVICE_ONLY_RECORDS_ENABLED, DOCUMENT_CHAIN_ENABLED, DOCUMENT_RECORDS_ENABLED } from '../../config/network';
import { DetailsFold } from '../DetailsFold';
import { AppHeader } from '../AppHeader';
import { useT } from '../../i18n/app';
import type { AppKey } from '../../i18n/app/en';
import { kindOrTypeWords, typeWords } from './DocumentParts';
import {
  DOCUMENT_KINDS,
  KIND_SCHEMA,
  TRANSFER_QUERY,
  documentKindOf,
  kindFromQuery,
  type DocumentKind,
} from '../../veilcore/document-kind';
import {
  canBeOriginLot,
  formedValue,
  lotIdUsedBy,
  originLotsOf,
  splitIdFor,
  type LotFormed,
} from '../../veilcore/lot-id';
import { batchSheetFile, batchSheetText, chainNotes } from '../../veilcore/document-chain';
import {
  CHAIN_DETAIL_MAX,
  PRODUCT_FORMS,
  PRODUCT_FORM_KEY,
  PRODUCT_FORM_OTHER,
  PLANTING_MATERIALS,
  PLANTING_MATERIAL_KEY,
  chainDetailNotes,
  harvestDateOk,
  localDay,
  plantedDateOk,
  plantingMaterialValue,
  productFormValue,
} from '../../veilcore/chain-details';
import { NumbersFields, slotWords } from './NumbersFields';
import { FillFromFile, FilledLine, type Filled } from './FillFromFile';
import { mergeFill, type LastFill } from '../../veilcore/fill-from-file';
import { PersonalDataWarning } from '../PersonalDataWarning';
import { BackupStep } from '../flow/BackupStep';
import { FlowFrame } from '../flow/FlowFrame';
import { SealConsent } from '../flow/SealConsent';
import { SCHEMAS, makeFieldSet, type TypedNumbers } from '../../veilcore/field-set';
import {
  UNITS,
  numbersWithUnits,
  rememberUnits,
  startingUnits,
  type PickedUnits,
  type Unit,
  type Units,
} from '../../veilcore/units';
import { errorWords } from '../../i18n/error-words';
import type { PdfCheck } from '../../veilcore/firma-digital/verify';
import {
  firmaBlocksToSeal,
  firmaNotes,
  hasFirmaToSeal,
  FIRMA_BLOCKS_MAX,
  firmaBlocksNoFit,
  type FirmaNoFit,
} from '../../veilcore/firma-digital/firma-notes';
import { FirmaFound, checkPickedFile } from './FirmaParts';
import {
  DISCARD_MATERIALS,
  DISCARD_MATERIAL_KEY,
  DISCARD_OTHER,
  DISCARD_DETAIL_MAX,
  DISCARD_QUERY,
  DISCARD_SCHEMA,
  WEIGHT_HOW,
  WEIGHT_HOW_KEY,
  discardDateOk,
  discardFromKind,
  discardMaterialValue,
  allZero,
  discardBeforeSource,
  discardNotes,
  statedDayOf,
} from '../../veilcore/discard';

const MB = Math.floor(MAX_DOCUMENT_BYTES / (1024 * 1024));
/** A one-line field as sealed: trimmed, no line breaks or tabs. */
const line = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 200).trim();

/** What to say when not every signature's details would be sealed (firma-notes.ts firmaBlocksNoFit). */
const FIRMA_NO_FIT: Record<FirmaNoFit, AppKey> = {
  notes: 'app.doc.firma.noRoom',
  count: 'app.doc.firma.tooMany',
  'count-one-file': 'app.doc.firma.tooManyOne',
  'count-each-file': 'app.doc.firma.tooManyEach',
};

export const DocumentNew: React.FC = () => {
  const tr = useT();
  const { t } = tr;
  const navigate = useNavigate();
  const records = useRecords();
  const inputId = useId();
  // Where each "Still needed" line goes when tapped.
  const FILE_ID = `${inputId}-file`;
  const TITLE_ID = `${inputId}-title`;
  const HOLDER_ID = `${inputId}-holder`;
  const REFERENCE_ID = `${inputId}-reference`;
  const NUMBERS_ID = `${inputId}-numbers`;
  const DISCARD_DATE_ID = `${inputId}-discard-date`;
  const DISCARD_REASON_ID = `${inputId}-discard-reason`;
  const [files, setFiles] = useState<DocumentFile[]>([]);
  const [reading, setReading] = useState<string>();
  const [fileProblem, setFileProblem] = useState<string>();
  // A PDF's signatures, checked in this browser when it is picked (veilcore/firma-digital/), by the file's SHA-256.
  const [firma, setFirma] = useState<Readonly<Record<string, PdfCheck>>>({});
  /** The picked signed PDFs themselves, kept here so their signed version can be saved. */
  const [firmaFiles, setFirmaFiles] = useState<Readonly<Record<string, Blob>>>({});
  const [checkingFirma, setCheckingFirma] = useState<string>();
  // Whether to write what a signature says (the signer's name and CUIL or CUIT among it) into the
  // record's notes. The holder's choice, off until ticked: the notes travel in every check link.
  const [writeSigner, setWriteSigner] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<DocumentType>('other');
  // The guided start (docs/document-chain.md): '' is any other document, exactly as before.
  const [kind, setKind] = useState<DocumentKind | ''>('');
  const [site, setSite] = useState('');
  const [variety, setVariety] = useState('');
  // Details that are not counts (chain-details.ts): optional, under their own fold.
  const [moreOpen, setMoreOpen] = useState(false);
  const [harvested, setHarvested] = useState('');
  const [formChoice, setFormChoice] = useState('');
  const [formOther, setFormOther] = useState('');
  const [planVersion, setPlanVersion] = useState('');
  // What a batch was planted from (chain-details.ts): for hemp licensees, Res. ARICCAME 69/2026 Anexo I art. 78, Anexo V.
  const [planted, setPlanted] = useState('');
  const [materialChoice, setMaterialChoice] = useState('');
  const [materialOther, setMaterialOther] = useState('');
  const [materialFrom, setMaterialFrom] = useState('');
  const [materialLot, setMaterialLot] = useState('');
  // The license a batch or lot is grown under (chain-details.ts): for hemp licensees, Res. ARICCAME 69/2026 Anexo V arts. 6, 12.
  const [license, setLicense] = useState('');
  // A harvest lot combined from other lots or split from one (lot-id.ts): for hemp licensees, Res. ARICCAME 69/2026 Anexo I, arts. 82 and 83; Anexo V, arts. 8 and 9.
  const [formed, setFormed] = useState<LotFormed>('');
  // Arriving from a lot's "Seal a transfer document for this lot": the lot it is for (hemp licensees: Res. ARICCAME 69/2026 Anexo I art. 53; an association moves material with a Carta de Porte, Res. MS 1780/2025 Anexo IV).
  const [transferFor, setTransferFor] = useState<{ readonly id: string; readonly lotId: string }>();
  // Arriving from a batch's or lot's "Record discarded plants or material" (discard.ts): what it came from.
  const [discardFor, setDiscardFor] = useState<{
    readonly id: string;
    readonly refId: string;
    readonly kind: DocumentKind;
    /** A date the holder wrote on the batch or lot (discard.ts statedDayOf): a discard dated before it gets a warning. */
    readonly day?: string;
    /** Its title, to name it in that warning and under "What it's about". */
    readonly name: string;
    /** Kept on this device only: so is the discard, and the box can't be unticked (it couldn't name the lot). */
    readonly local: boolean;
  }>();
  const [discarded, setDiscarded] = useState('');
  const [discardReason, setDiscardReason] = useState('');
  const [discardMaterial, setDiscardMaterial] = useState('');
  const [discardMaterialOther, setDiscardMaterialOther] = useState('');
  const [discardWeightHow, setDiscardWeightHow] = useState('');
  const [discardMethod, setDiscardMethod] = useState('');
  const [sheet, setSheet] = useState<string>();
  // The numbers on it (field-set.ts): a published schema and what was typed into its slots.
  const [schema, setSchema] = useState('');
  const [typed, setTyped] = useState<TypedNumbers>({});
  // The units an area or a weight is typed in (units.ts): sq ft and lb in US English, metric
  // elsewhere, or what was picked last in this browser. Converted before sealing; never sealed.
  // Each box keeps its own unit: setting one never changes another. The last one picked of each
  // kind is remembered in this browser, as where the next new box starts.
  const [units] = useState<Units>(() => startingUnits(tr.lang));
  const [picked, setPicked] = useState<PickedUnits>({});
  // The file the numbers were last filled from (FillFromFile.tsx): its name only, for the line under them.
  const [filledFrom, setFilledFrom] = useState<string>();
  // What that fill put in each box: a second fill clears what the first set and this one doesn't.
  const lastFill = useRef<LastFill | undefined>(undefined);
  const pickUnit = (slot: number, u: Unit) => {
    setPicked((was) => ({ ...was, [slot]: u }));
    rememberUnits({ ...startingUnits(tr.lang), [(UNITS.area as readonly Unit[]).includes(u) ? 'area' : 'weight']: u });
  };
  const [issuer, setIssuer] = useState('');
  const [reference, setReference] = useState('');
  const [issued, setIssued] = useState('');
  const [about, setAbout] = useState<string[]>([]);
  const [holder, setHolder] = useState('');
  const [notes, setNotes] = useState('');
  // Keep it on this device and in the backup only (docs/device-only-records.md). Off unless ticked.
  const [deviceOnly, setDeviceOnly] = useState(false);
  // A document just sealed that way: the backup step comes next, before its page. Until a
  // backup that holds it is saved and checked, this browser has the only copy. Also the first
  // document sealed in a browser whose vault key is in no checked backup yet (vault.ts
  // vaultNeedsBackup): its locked copy waits for that backup (records.ts), and without it a
  // cleared browser loses the record's keys. Asked after every seal until a backup holding the vault key is checked; not after that.
  const [backupFor, setBackupFor] = useState<{ readonly id: string; readonly local: boolean }>();
  const formRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [tried, setTried] = useState(false);

  // Arriving from "A grow batch or a harvest lot" or from a record's "Next in its chain": the
  // kind and what it is about are already set, once. Only one of this browser's own records that
  // could be picked by hand is accepted, and a record kept on this device only makes this one
  // kept here too (it could not name that record otherwise). Nothing in the address is trusted
  // beyond that, and everything stays editable.
  const [query] = useSearchParams();
  const fromLink = useRef(false);
  const linkKind = kindFromQuery(query.get('kind'));
  const linkAbout = query.get('about');
  const linkTransfer = query.get('for') === TRANSFER_QUERY;
  const linkDiscard = query.get('for') === DISCARD_QUERY;
  useEffect(() => {
    if (fromLink.current || !DOCUMENT_RECORDS_ENABLED || !DOCUMENT_CHAIN_ENABLED) return;
    if (linkAbout && records.length === 0) return; // the records are still loading
    fromLink.current = true;
    if (linkKind) {
      setKind(linkKind);
      setSchema(KIND_SCHEMA[linkKind]);
      setType('other');
    }
    const target = linkAbout
      ? records.find((r) => r.id === linkAbout && !isLabReportRecord(r) && !r.supersededBy)
      : undefined;
    if (!target) return;
    if (isKeptOnDeviceOnly(target)) {
      if (!DEVICE_ONLY_RECORDS_ENABLED) return;
      setDeviceOnly(true);
    }
    setAbout([target.id]);
    // A transfer document for a harvest lot: a plain document, about the lot, typed as transport
    // (a delivery note or guide; the holder can pick invoice instead). Only for a harvest lot.
    if (linkTransfer && !linkKind && documentKindOf(target) === 'harvest-lot') {
      setType('transport');
      setTransferFor({ id: target.id, lotId: line(target.refId ?? '') || line(target.strainName) || target.id });
    }
    // Plants or material discarded from a grow batch or a harvest lot: a document about it, its
    // count and weight under their own form (discard.ts). Only for a batch or a lot.
    const fromKind = discardFromKind(target);
    if (linkDiscard && !linkKind && fromKind) {
      setType('other');
      setSchema(DISCARD_SCHEMA);
      setDiscardFor({
        id: target.id,
        refId: line(target.refId ?? '') || line(target.strainName) || target.id,
        kind: fromKind,
        day: statedDayOf(target),
        name: line(target.strainName) || target.id,
        local: isKeptOnDeviceOnly(target),
      });
    }
  }, [records, linkKind, linkAbout, linkTransfer, linkDiscard]);

  if (!DOCUMENT_RECORDS_ENABLED) return <Navigate to="/new" replace />;

  // What it can be about: the holder's records, another document among them (a harvest lot is
  // about its grow batch: docs/document-chain.md), never a record that dates a lab report. A new
  // record has no id yet, so it can't be picked for itself (and seal-record.ts refuses that).
  // A combined or split lot's lots of origin (lot-id.ts canBeOriginLot): a lot received from
  // another holder is offered, a copy or a receipt not yet finished is not.
  const aboutOptions = records.filter(
    (r) =>
      (DOCUMENT_CHAIN_ENABLED || !isDocument(r)) &&
      !isLabReportRecord(r) &&
      !r.supersededBy &&
      !(kind === 'harvest-lot' && formed && documentKindOf(r) === 'harvest-lot' && !canBeOriginLot(r)),
  );
  // A record kept on this device only can be picked only for a record that is kept here too:
  // what a record is about is sealed into its locked copy, which an ordinary record sends
  // (records.ts createRecord refuses it as well).
  const keptHere = DEVICE_ONLY_RECORDS_ENABLED && deviceOnly;
  const blocked = (r: (typeof records)[number]) => !keptHere && isKeptOnDeviceOnly(r);
  const anyBlocked = aboutOptions.some(blocked);
  const aboutNames = about
    .map((rid) => records.find((r) => r.id === rid))
    .filter((r): r is NonNullable<typeof r> => !!r)
    .map((r) => line(r.strainName) || r.id);

  const startAs = (k: DocumentKind | '', fromBox = false) => {
    setKind(k);
    setDiscardFor(undefined);
    // The choice sits under the form, so the form it changes is brought back into view.
    if (fromBox) formRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    setTyped({});
    setPicked({});
    setFilledFrom(undefined);
    lastFill.current = undefined;
    setSchema(k ? KIND_SCHEMA[k] : '');
    if (k) setType('other');
    setSheet(undefined);
    setHarvested('');
    setFormChoice('');
    setFormOther('');
    setPlanVersion('');
    setFormed('');
  };
  /** The title a batch or lot gets when the holder writes none: its kind and its ID. Never a count. */
  const sealedTitle = () =>
    line(title) ||
    (kind && line(reference) ? line(t(`app.doc.chain.titleFor.${kind}`, { id: line(reference) })) : '') ||
    (discardFor ? line(t('app.discard.titleFor', { id: discardFor.refId })) : '');
  const sheetInput = () => ({
    kind: kind as DocumentKind,
    reference: line(reference),
    issued,
    site: line(site),
    variety: line(variety),
    holder: line(holder),
    about: aboutNames,
  });
  /** No file of their own: a plain-text sheet from what was typed, downloaded and added as the file. */
  const makeSheet = async () => {
    if (!kind) return;
    setFileProblem(undefined);
    const file = batchSheetFile(sheetInput());
    const f = await fingerprintFile(file);
    if (files.some((x) => x.sha256 === f.sha256)) {
      setFileProblem(t('app.doc.f.duplicate', { name: f.name }));
      return;
    }
    if (files.length >= DOCUMENT_FILES_MAX) {
      setFileProblem(t('app.doc.f.full', { max: String(DOCUMENT_FILES_MAX) }));
      return;
    }
    const { download } = await import('../lab/download');
    download(batchSheetText(sheetInput()), f.name, 'text/plain');
    setFiles([...files, f]);
    setSheet(f.name);
  };

  const addFiles = async (picked: FileList | readonly File[] | null) => {
    if (!picked) return;
    setFileProblem(undefined);
    let next = files;
    for (const file of Array.from(picked)) {
      if (next.length >= DOCUMENT_FILES_MAX) {
        setFileProblem(t('app.doc.f.full', { max: String(DOCUMENT_FILES_MAX) }));
        break;
      }
      setReading(file.name);
      try {
        const f = await fingerprintFile(file);
        if (next.some((x) => x.sha256 === f.sha256)) setFileProblem(t('app.doc.f.duplicate', { name: f.name }));
        else {
          next = [...next, f];
          // A signed PDF: its signatures are checked here, before anything is sealed. Nothing is sent.
          setCheckingFirma(f.name);
          const found = await checkPickedFile(file).catch(() => undefined);
          setCheckingFirma(undefined);
          if (found?.signatures.length) {
            setFirma((was) => ({ ...was, [f.sha256]: found }));
            setFirmaFiles((was) => ({ ...was, [f.sha256]: file }));
          }
        }
      } catch {
        setFileProblem(t('app.doc.f.tooLarge', { name: file.name, mb: String(MB) }));
      }
    }
    setReading(undefined);
    setFiles(next);
    // The title starts as the first file's name, without its extension, until the holder writes one.
    // Not for a discard: its title is "Discarded from <lot>" unless the holder writes one.
    if (!kind && !discardFor && !title && next[0]) setTitle(line(next[0].name.replace(/\.[^.]{1,8}$/, '')));
  };

  /**
   * Numbers filled from the grower's own export, read on this device (FillFromFile.tsx): only the
   * boxes the file had a number for change, each box's unit picker is set to the file's unit, and
   * everything stays editable. A box an earlier fill set, and nobody changed since, is cleared when
   * this fill has nothing for it (mergeFill), so another lot's number is never left behind. The
   * file is added to the record's files only when they ticked it.
   */
  const fillNumbers = (filled: Filled, name: string, file?: File) => {
    const next = mergeFill(typed, picked, lastFill.current, filled);
    lastFill.current = next.last;
    setTyped(next.typed);
    setPicked(next.picked);
    setFilledFrom(name);
    if (file) void addFiles([file]);
  };

  const numbers = schema ? numbersWithUnits(schema, typed, tr.lang, units, picked) : undefined;
  // A harvest date can't be later than today, the day the record is sealed (chain-details.ts).
  const today = localDay();
  // The same ID on another of this kind here (lot-id.ts): a warning, never a refusal. Nothing is sent.
  const idUsedBy = kind ? lotIdUsedBy(kind, reference, records) : [];
  const harvestBad = kind === 'harvest-lot' && harvested !== '' && !harvestDateOk(harvested, today);
  const plantedBad = kind === 'grow-batch' && planted !== '' && !plantedDateOk(planted, today);
  // Combined or split: the lots of origin are the harvest lots picked under "About" (lot-id.ts).
  const origins = kind === 'harvest-lot' && formed ? originLotsOf(about, records) : [];
  const formedLine = kind === 'harvest-lot' ? formedValue(formed, origins) : {};
  const formedBad = kind === 'harvest-lot' && !!formed && !formedLine;
  // A part of a split lot: its lot's ID with the next free suffix, offered until the ID is one.
  const splitId = formed === 'split' && origins.length === 1 ? splitIdFor(origins[0].refId ?? '', records) : undefined;
  const moreShown = moreOpen || (tried && (harvestBad || plantedBad)) || (tried && formedBad);
  // Everything still needed before sealing, in the order the form asks for it. It shows above the Seal button from
  // the start, so nobody has to press Seal to find out what is missing. Each line names the box and, tapped, goes
  // to it (`to`: the id of what to scroll to and focus; `slot`: for a number typed wrong, that number's own box
  // inside it, not the list of forms above it); pressing Seal goes to the first one.
  type Need = { readonly text: string; readonly to?: string; readonly slot?: number };
  const needs: Need[] = [];
  const need = (text: string, to?: string, slot?: number) =>
    needs.push({ text, ...(to ? { to } : {}), ...(slot !== undefined ? { slot } : {}) });
  if (!files.length) need(t('app.doc.need.file', { field: t('app.doc.f.add') }), FILE_ID);
  // A batch or lot takes its title from its ID when none is typed, so the ID is the only one of the two to ask for.
  if (kind && !line(reference)) need(t('app.doc.chain.need.reference'), REFERENCE_ID);
  else if (!sealedTitle()) need(t('app.doc.need.title', { field: t('app.doc.f.title') }), TITLE_ID);
  // Any other document asks for its holder right after its numbers (the form's own order); a batch or lot further down.
  const holderNeed = () => {
    if (!line(holder)) need(t('app.doc.need.holder', { field: t('app.doc.f.holder') }), HOLDER_ID);
  };
  if (kind) holderNeed();
  if (harvestBad) need(t('app.doc.chain.need.harvested'));
  if (plantedBad) need(t('app.doc.chain.need.planted'));
  if (formedBad) need(t(formed === 'combined' ? 'app.doc.chain.need.combined' : 'app.doc.chain.need.split'));
  if (numbers?.bad.length)
    need(
      t('app.doc.need.numbers', {
        fields: numbers.bad
          .map((n) => SCHEMAS[schema]?.slots.find((sl) => sl.slot === n))
          .map((sl) => (sl ? slotWords(sl.path, tr) : ''))
          .filter(Boolean)
          .join(t('app.pii.sep')),
      }),
      NUMBERS_ID,
      numbers.bad[0],
    );
  else if (schema && !numbers?.any)
    need(
      kind || discardFor
        ? t('app.doc.chain.need.aNumber')
        : t('app.doc.need.aNumber', { field: t('app.doc.nums.which'), none: t('app.doc.nums.none') }),
      NUMBERS_ID,
    );
  // A discard (discard.ts): the day, not after today, and why.
  const discarding = !!discardFor && !kind;
  // Nothing discarded is nothing to record: 0 plants and 0 g are refused like no number at all.
  if (discarding && numbers?.any && !numbers.bad.length && allZero(numbers.values))
    need(t('app.discard.need.zero'), NUMBERS_ID);
  const discardDateBad = discarding && !discardDateOk(discarded, today);
  if (discardDateBad) need(t('app.discard.need.date'), DISCARD_DATE_ID);
  // Dated before the batch or lot it came from: a warning only (it may have been sealed late).
  const discardEarly = discarding && !discardDateBad && discardBeforeSource(discarded, discardFor?.day);
  if (discardFor && !kind && !line(discardReason)) need(t('app.discard.need.reason'), DISCARD_REASON_ID);
  if (!kind) holderNeed();
  const missing = needs[0];
  /** Brings a box into view and puts the cursor in it (or on the button, for the file). */
  const goTo = (n: Need | undefined) => {
    const box = n?.to ? document.getElementById(n.to) : null;
    if (!box) return;
    // A number typed wrong: its own box (NumbersFields.tsx marks each with data-slot).
    const el = (n?.slot !== undefined && box.querySelector<HTMLElement>(`input[data-slot="${n.slot}"]`)) || box;
    el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    const focusable = el.matches('input, textarea, button, [tabindex]')
      ? el
      : el.querySelector<HTMLElement>('input:not([type=hidden]):not([aria-hidden=true]), [role=combobox], button');
    focusable?.focus({ preventScroll: true });
  };

  // A signed PDF among the files: only then is there anything to choose.
  const signedPicked = hasFirmaToSeal(files, firma);
  /** What each picked PDF's signatures were found to be, one block per signature: only if the holder ticked it. */
  const firmaBlocks = (): string[] =>
    firmaBlocksToSeal(writeSigner && signedPicked, files, firma, new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'));

  const seal = async () => {
    setTried(true);
    if (missing) goTo(missing);
    if (missing || busy) return;
    setBusy(true);
    setError(undefined);
    let id: string | undefined;
    let created = false;
    try {
      const typed = kind
        ? chainDetailNotes(
            kind,
            kind === 'harvest-lot'
              ? { harvested, productForm: productFormValue(formChoice, formOther), license, ...formedLine }
              : {
                  planVersion,
                  planted,
                  material: plantingMaterialValue(materialChoice, materialOther),
                  materialFrom,
                  materialLot,
                  license,
                },
            chainNotes(
              { site: t('app.doc.chain.note.site'), variety: t('app.doc.chain.note.variety') },
              site,
              variety,
              notes,
            ),
          )
        : discardFor
          ? discardNotes(
              {
                discarded,
                material: discardMaterialValue(discardMaterial, discardMaterialOther),
                reason: discardReason,
                weightHow: discardWeightHow,
                method: discardMethod,
              },
              notes,
            )
          : notes.trim();
      // Ticked, but not every signature's block fits in the notes: said, and nothing is sealed
      // (a sealed record can't change, so it is never sealed short of what was chosen).
      const blocks = firmaBlocks();
      // The message names the box (on a phone it is not the nearest one) and says what helps:
      // shorter notes only when it is the notes that are in the way.
      const noFit = firmaBlocksNoFit(typed, blocks);
      if (noFit) {
        setError(t(FIRMA_NO_FIT[noFit], { box: t('app.doc.firma.write'), max: FIRMA_BLOCKS_MAX }));
        setBusy(false);
        return;
      }
      const sealed = await sealDocumentRecord({
        title: sealedTitle(),
        type: kind ? 'other' : type,
        issuer: line(issuer),
        reference: line(reference),
        issued,
        files,
        deviceOnly: keptHere,
        about: about
          .map((rid) => records.find((r) => r.id === rid))
          .filter((r): r is NonNullable<typeof r> => !!r && !blocked(r))
          .map((r) => ({ recordId: r.id, name: line(r.strainName) || r.id })),
        holder: line(holder),
        notes: firmaNotes(typed, blocks),
        ...(numbers?.any ? { fieldSet: await makeFieldSet(schema, numbers.values) } : {}),
      });
      id = sealed.id;
      if (tooLargeToSave(sealed)) {
        forgetUnusedKeys(id);
        setError(t('app.sealed.tooLarge'));
        setBusy(false);
        return;
      }
      // Chosen here, once: the record is made with the mark, and no save ever sends it.
      const record = createRecord(DEVICE_ONLY_RECORDS_ENABLED && deviceOnly ? { ...sealed, deviceOnly: true } : sealed);
      created = true;
      if (record.deviceOnly) {
        setBackupFor({ id: record.id, local: true });
        setBusy(false);
        return;
      }
      // The vault key is made with the first save (records.ts convertLegacy, api-store.ts
      // makeVaultIfSafe): made here first, so whether it needs a backup is known now. Not waited
      // on for long: a registry that doesn't answer leaves it to the records list's reminder.
      await Promise.race([makeVaultIfSafe().catch(() => undefined), new Promise((r) => setTimeout(r, 5000))]);
      if (vaultNeedsBackup()) {
        setBackupFor({ id: record.id, local: false });
        setBusy(false);
        return;
      }
      void navigate(`/record/${record.id}`);
    } catch (e) {
      if (id && !created) forgetUnusedKeys(id);
      setError(errorWords(e, tr));
      setBusy(false);
    }
  };

  if (backupFor)
    return (
      <Box {...(backupFor.local ? { 'data-device-only-backup-step': '' } : { 'data-document-backup-step': '' })}>
        <AppHeader />
        <FlowFrame section="log">
          <Alert severity="warning" variant="outlined" sx={{ mb: 2 }}>
            {t(backupFor.local ? 'app.doc.local.backupNow' : 'app.doc.backupFirst')}
          </Alert>
          <BackupStep
            title={t('app.backup.title')}
            finishLabel={t('app.doc.local.toRecord')}
            // A document kept on this device only needs the file: the account copy never holds it.
            wayBackFor={backupFor.local ? undefined : [backupFor.id]}
            onDone={() => void navigate(`/record/${backupFor.id}`)}
          />
        </FlowFrame>
      </Box>
    );

  const holderField = (
    <TextField
      id={HOLDER_ID}
      label={t('app.doc.f.holder')}
      required
      error={tried && !line(holder)}
      helperText={t('app.doc.f.holderHelp')}
      value={holder}
      onChange={(e) => setHolder(e.target.value)}
      slotProps={{ htmlInput: { maxLength: 200 } }}
      fullWidth
    />
  );

  return (
    <Box sx={{ maxWidth: 680, mx: 'auto' }} data-document-new="">
      <AppHeader />
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        {t('app.doc.new.title')}
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 0.5 }} data-document-intro="">
        {t('app.doc.new.intro')}
      </Typography>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 3 }}>
        {t('app.doc.new.introTech')}
      </Typography>
      <Paper sx={{ p: { xs: 2.5, md: 3 } }} ref={formRef}>
        <Stack spacing={2.5}>
          {transferFor && !kind && (
            <Alert severity="info" variant="outlined" data-transfer-guide={transferFor.id}>
              <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                {t('app.doc.transfer.title', { id: transferFor.lotId })}
              </Typography>
              <Typography variant="body2" sx={{ mb: 0.5 }}>
                {t('app.doc.transfer.text', { id: transferFor.lotId })}
              </Typography>
              <Typography variant="body2">{t('app.doc.transfer.not')}</Typography>
            </Alert>
          )}
          {discardFor && !kind && (
            <Alert severity="info" variant="outlined" data-discard-guide={discardFor.id}>
              <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                {t(`app.discard.guide.title.${discardFor.kind}`, { id: discardFor.refId })}
              </Typography>
              <Typography variant="body2" sx={{ mb: 0.5 }}>
                {t('app.discard.guide.text', { id: discardFor.refId })}
              </Typography>
              <Typography variant="body2">{t('app.discard.guide.not')}</Typography>
            </Alert>
          )}
          <Box>
            <Typography variant="overline" sx={{ display: 'block' }}>
              {t('app.doc.f.files')}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {t('app.doc.f.filesHelp', { max: String(DOCUMENT_FILES_MAX) })}
            </Typography>
            <Stack spacing={0.75} sx={{ mb: 1 }}>
              {files.map((f) => (
                <Chip
                  key={f.sha256}
                  label={`${f.name} · ${t('app.doc.fileSize', { size: f.size.toLocaleString(tr.locale) })}`}
                  onDelete={() => setFiles(files.filter((x) => x.sha256 !== f.sha256))}
                  deleteIcon={undefined}
                  aria-label={t('app.doc.f.remove', { name: f.name })}
                  sx={{ justifyContent: 'space-between', maxWidth: '100%' }}
                  data-picked-file=""
                />
              ))}
            </Stack>
            <Button
              id={FILE_ID}
              variant={files.length ? 'text' : 'contained'}
              component="label"
              htmlFor={inputId}
              disabled={!!reading || files.length >= DOCUMENT_FILES_MAX}
              sx={{ minHeight: 44 }}
            >
              {files.length ? t('app.doc.f.addMore') : t('app.doc.f.add')}
              <input
                id={inputId}
                type="file"
                multiple
                hidden
                onChange={(e) => {
                  void addFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </Button>
            {files.map((f) =>
              firma[f.sha256] ? (
                <Stack key={f.sha256} spacing={1} sx={{ mb: 1 }} data-firma-picked="">
                  <FirmaFound check={firma[f.sha256]} name={f.name} file={firmaFiles[f.sha256]} />
                </Stack>
              ) : null,
            )}
            {/* The signer's name and CUIL or CUIT are personal data, and the notes travel in every
                check link: written only if the holder ticks this, which starts unticked. The check
                above is shown either way. Only here once a signed PDF is picked. */}
            {signedPicked && (
              <Box sx={{ mb: 1 }} data-firma-write="">
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={writeSigner}
                      onChange={(e) => setWriteSigner(e.target.checked)}
                      disabled={busy}
                      slotProps={{ input: { 'aria-describedby': `${inputId}-firma-write` } }}
                    />
                  }
                  label={t('app.doc.firma.write')}
                />
                <Typography
                  id={`${inputId}-firma-write`}
                  variant="body2"
                  color="text.secondary"
                  sx={{ pl: 4 }}
                  data-firma-write-help=""
                >
                  {t('app.doc.firma.writeHelp')}
                </Typography>
              </Box>
            )}
            {checkingFirma && (
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
                <CircularProgress size={16} />
                <Typography variant="body2">{t('app.doc.firma.checking', { name: checkingFirma })}</Typography>
              </Stack>
            )}
            {reading && (
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: 1 }}>
                <CircularProgress size={16} />
                <Typography variant="body2">{t('app.doc.f.reading', { name: reading })}</Typography>
              </Stack>
            )}
            {fileProblem && (
              <Alert severity="warning" variant="outlined" sx={{ mt: 1 }}>
                {fileProblem}
              </Alert>
            )}
          </Box>
          <TextField
            id={TITLE_ID}
            label={t('app.doc.f.title')}
            required={!kind && !discardFor}
            error={tried && !kind && !sealedTitle()}
            helperText={t(kind || discardFor ? 'app.doc.chain.f.titleHelp' : 'app.doc.f.titleHelp')}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 200 } }}
            fullWidth
          />
          {!kind && !discardFor && (
            <TextField
              select
              label={t('app.doc.f.type')}
              value={type}
              onChange={(e) => setType(e.target.value as DocumentType)}
              fullWidth
            >
              {DOCUMENT_TYPES.map((d) => (
                <MenuItem key={d} value={d}>
                  {typeWords(d, tr)}
                </MenuItem>
              ))}
            </TextField>
          )}
          {kind && (
            <Box data-chain-numbers="" id={NUMBERS_ID}>
              <Typography variant="overline" sx={{ display: 'block' }}>
                {t('app.doc.chain.f.numbers')}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                {t('app.doc.chain.f.numbersHelp')}
              </Typography>
              {/* Secondary, beside the numbers: the grower's tracking-system export, read on this device. */}
              <Box sx={{ mb: 1 }}>
                <FillFromFile kind={kind} disabled={busy} onFill={fillNumbers} />
              </Box>
              <NumbersFields
                schema={schema}
                onSchema={() => undefined}
                typed={typed}
                onTyped={setTyped}
                bad={tried ? (numbers?.bad ?? []) : []}
                why={numbers?.why}
                bare
                fixed
                units={units}
                picked={picked}
                onPick={pickUnit}
              />
              {filledFrom && <FilledLine name={filledFrom} />}
            </Box>
          )}
          {discardFor && !kind && (
            <Stack spacing={2} data-discard-fields="">
              <Box data-discard-numbers="" id={NUMBERS_ID}>
                <Typography variant="overline" sx={{ display: 'block' }}>
                  {t('app.discard.f.numbers')}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                  {t('app.doc.chain.f.numbersHelp')}
                </Typography>
                <NumbersFields
                  schema={schema}
                  onSchema={() => undefined}
                  typed={typed}
                  onTyped={setTyped}
                  bad={tried ? (numbers?.bad ?? []) : []}
                  why={numbers?.why}
                  bare
                  fixed
                  units={units}
                  picked={picked}
                  onPick={pickUnit}
                />
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }} data-discard-weight-help="">
                  {t('app.discard.f.weightHelp')}
                </Typography>
              </Box>
              <TextField
                id={DISCARD_DATE_ID}
                label={t('app.discard.f.date')}
                type="date"
                required
                value={discarded}
                onChange={(e) => setDiscarded(e.target.value)}
                error={tried && discardDateBad}
                helperText={t(tried && discardDateBad ? 'app.discard.need.date' : 'app.discard.f.dateHelp')}
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today, 'data-discard-date': '' } }}
                fullWidth
              />
              {discardEarly && discardFor && (
                <Alert severity="warning" variant="outlined" data-discard-early="">
                  {t('app.discard.beforeSource', { name: discardFor.name, day: discardFor.day ?? '' })}
                </Alert>
              )}
              <TextField
                id={DISCARD_REASON_ID}
                label={t('app.discard.f.reason')}
                required
                value={discardReason}
                onChange={(e) => setDiscardReason(e.target.value)}
                error={tried && !line(discardReason)}
                helperText={t('app.discard.f.reasonHelp')}
                slotProps={{ htmlInput: { maxLength: DISCARD_DETAIL_MAX, 'data-discard-reason': '' } }}
                fullWidth
              />
              <TextField
                select
                label={t('app.discard.f.material')}
                value={discardMaterial}
                onChange={(e) => setDiscardMaterial(e.target.value)}
                fullWidth
                data-discard-material=""
              >
                <MenuItem value="">{t('app.doc.chain.form.none')}</MenuItem>
                {DISCARD_MATERIALS.map((m) => (
                  <MenuItem key={m} value={m} data-discard-material-option={m}>
                    {t(`app.discard.material.${DISCARD_MATERIAL_KEY[m]}` as AppKey)}
                  </MenuItem>
                ))}
                <MenuItem value={DISCARD_OTHER} data-discard-material-option={DISCARD_OTHER}>
                  {t('app.discard.material.other')}
                </MenuItem>
              </TextField>
              {discardMaterial === DISCARD_OTHER && (
                <TextField
                  label={t('app.discard.f.materialOther')}
                  value={discardMaterialOther}
                  onChange={(e) => setDiscardMaterialOther(e.target.value)}
                  slotProps={{ htmlInput: { maxLength: DISCARD_DETAIL_MAX - 10, 'data-discard-material-other': '' } }}
                  fullWidth
                />
              )}
              <TextField
                select
                label={t('app.discard.f.weightHow')}
                value={discardWeightHow}
                onChange={(e) => setDiscardWeightHow(e.target.value)}
                fullWidth
                data-discard-weight-how=""
              >
                <MenuItem value="">{t('app.doc.chain.form.none')}</MenuItem>
                {WEIGHT_HOW.map((w) => (
                  <MenuItem key={w} value={w} data-discard-weight-how-option={w}>
                    {t(`app.discard.weightHow.${WEIGHT_HOW_KEY[w]}` as AppKey)}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label={t('app.discard.f.method')}
                helperText={t('app.discard.f.methodHelp')}
                value={discardMethod}
                onChange={(e) => setDiscardMethod(e.target.value)}
                slotProps={{ htmlInput: { maxLength: DISCARD_DETAIL_MAX, 'data-discard-method': '' } }}
                fullWidth
              />
            </Stack>
          )}
          {!kind && !discardFor && (type === 'certificate-of-analysis' || type === 'lab-report' || schema) && (
            <NumbersFields
              id={NUMBERS_ID}
              schema={schema}
              onSchema={(id) => {
                setSchema(id);
                setTyped({});
              }}
              typed={typed}
              onTyped={setTyped}
              bad={tried ? (numbers?.bad ?? []) : []}
              why={numbers?.why}
            />
          )}
          {/* Any other document: who holds it comes right after what it is and its numbers, so
              everything it needs is asked before the optional extras (a batch or lot: further down). */}
          {!kind && holderField}
          {!kind && !discardFor && (
            <TextField
              label={t('app.doc.f.issuer')}
              helperText={t('app.doc.f.issuerHelp')}
              value={issuer}
              onChange={(e) => setIssuer(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 200 } }}
              fullWidth
            />
          )}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <Box sx={{ flex: 1, minWidth: 0 }} data-document-reference="">
              <TextField
                id={REFERENCE_ID}
                label={t(
                  kind
                    ? `app.doc.chain.f.reference.${kind}`
                    : discardFor
                      ? 'app.discard.f.reference'
                      : 'app.doc.f.reference',
                )}
                required={!!kind}
                error={tried && !!kind && !line(reference)}
                helperText={t(
                  kind === 'harvest-lot'
                    ? 'app.doc.chain.f.lotIdHelp'
                    : kind
                      ? 'app.doc.chain.f.referenceHelp'
                      : discardFor
                        ? 'app.discard.f.referenceHelp'
                        : 'app.doc.f.referenceHelp',
                )}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 200, 'data-chain-reference': '' } }}
                fullWidth
              />
              {/* The hemp rules for a lot ID (Argentina): not every grower's, so folded right under
                  the box they are about, behind a button that names them. */}
              {kind === 'harvest-lot' && (
                <Box data-lot-id-rules="">
                  <DetailsFold name="lot-id" label={t('app.doc.chain.f.lotIdRules')}>
                    <Typography variant="body2" color="text.secondary">
                      {t('app.doc.chain.f.lotIdHint')}
                    </Typography>
                  </DetailsFold>
                </Box>
              )}
            </Box>
            <TextField
              label={t(!kind && discardFor ? 'app.discard.f.issued' : 'app.doc.f.issued')}
              type="date"
              value={issued}
              onChange={(e) => setIssued(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              fullWidth
              // Shares the row with the reference box: without its own flex, its width of 100% took the
              // whole row on a wide screen and squeezed the reference to one letter per line.
              sx={{ flex: 1, minWidth: 0 }}
              data-document-issued=""
            />
          </Stack>
          {kind && idUsedBy.length > 0 && (
            <Alert severity="warning" variant="outlined" data-lot-id-reused={idUsedBy.length}>
              {t(`app.doc.chain.idReused.${kind}`, {
                name: idUsedBy.map((r) => line(r.strainName) || r.id).join(t('app.pii.sep')),
              })}
            </Alert>
          )}
          {kind && (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label={t('app.doc.chain.f.site')}
                helperText={t('app.doc.chain.f.siteHelp')}
                value={site}
                onChange={(e) => setSite(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 200, 'data-chain-site': '' } }}
                fullWidth
              />
              <TextField
                label={t('app.doc.chain.f.variety')}
                helperText={t('app.doc.chain.f.varietyHelp')}
                value={variety}
                onChange={(e) => setVariety(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 200, 'data-chain-variety': '' } }}
                fullWidth
              />
            </Stack>
          )}
          {/* Optional details that are not counts, folded until asked for: the button names what is inside. */}
          {kind && (
            <Box data-chain-more="">
              <Button
                variant="text"
                onClick={() => setMoreOpen(!moreShown)}
                aria-expanded={moreShown}
                endIcon={moreShown ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                aria-controls={`${inputId}-chain-more`}
                sx={{ minHeight: 44, px: 1, ml: -1 }}
                data-chain-more-toggle=""
              >
                {t(`app.doc.chain.more.${kind}`)}
              </Button>
              {moreShown && (
                <Stack id={`${inputId}-chain-more`} spacing={2} sx={{ mt: 1 }}>
                  {kind === 'harvest-lot' && (
                    <>
                      <TextField
                        label={t('app.doc.chain.f.harvested')}
                        type="date"
                        value={harvested}
                        onChange={(e) => setHarvested(e.target.value)}
                        error={harvestBad}
                        helperText={t(harvestBad ? 'app.doc.chain.need.harvested' : 'app.doc.chain.f.harvestedHelp')}
                        slotProps={{
                          inputLabel: { shrink: true },
                          htmlInput: { max: today, 'data-chain-harvested': '' },
                        }}
                        fullWidth
                      />
                      <TextField
                        select
                        label={t('app.doc.chain.f.form')}
                        helperText={t('app.doc.chain.f.formHelp')}
                        value={formChoice}
                        onChange={(e) => setFormChoice(e.target.value)}
                        fullWidth
                      >
                        <MenuItem value="">{t('app.doc.chain.form.none')}</MenuItem>
                        {PRODUCT_FORMS.map((f) => (
                          <MenuItem key={f} value={f} data-chain-form-option={f}>
                            {t(`app.doc.chain.form.${PRODUCT_FORM_KEY[f]}` as AppKey)}
                          </MenuItem>
                        ))}
                        <MenuItem value={PRODUCT_FORM_OTHER} data-chain-form-option={PRODUCT_FORM_OTHER}>
                          {t('app.doc.chain.form.other')}
                        </MenuItem>
                      </TextField>
                      {formChoice === PRODUCT_FORM_OTHER && (
                        <TextField
                          label={t('app.doc.chain.f.formOther')}
                          value={formOther}
                          onChange={(e) => setFormOther(e.target.value)}
                          slotProps={{ htmlInput: { maxLength: CHAIN_DETAIL_MAX - 10, 'data-chain-form-other': '' } }}
                          fullWidth
                        />
                      )}
                      {/* Combined from other lots, or split from one (lot-id.ts): the lots are picked under
                          "About"; their lot IDs are sealed on one line, filled in from those picks. */}
                      <TextField
                        select
                        label={t('app.doc.chain.f.formed')}
                        helperText={t(`app.doc.chain.formed.help.${formed || 'none'}`)}
                        value={formed}
                        onChange={(e) => setFormed(e.target.value as LotFormed)}
                        error={tried && formedBad}
                        slotProps={{ htmlInput: { 'data-chain-formed': '' } }}
                        fullWidth
                      >
                        <MenuItem value="">{t('app.doc.chain.formed.none')}</MenuItem>
                        <MenuItem value="combined" data-chain-formed-option="combined">
                          {t('app.doc.chain.formed.combined')}
                        </MenuItem>
                        <MenuItem value="split" data-chain-formed-option="split">
                          {t('app.doc.chain.formed.split')}
                        </MenuItem>
                      </TextField>
                      {formed && (
                        <Alert
                          severity={formedBad ? 'warning' : 'info'}
                          variant="outlined"
                          data-chain-formed-line={formedBad ? 'missing' : 'ok'}
                        >
                          {formedLine?.combinedFrom
                            ? t('app.doc.chain.formed.sealedCombined', { lots: formedLine.combinedFrom })
                            : formedLine?.splitFrom
                              ? t('app.doc.chain.formed.sealedSplit', { lot: formedLine.splitFrom })
                              : t(formed === 'combined' ? 'app.doc.chain.need.combined' : 'app.doc.chain.need.split')}
                          {splitId &&
                            !line(reference)
                              .toUpperCase()
                              .startsWith(`${origins[0].refId ?? ''}-`.toUpperCase()) && (
                              <Box sx={{ mt: 1 }}>
                                <Button
                                  variant="outlined"
                                  size="small"
                                  onClick={() => setReference(splitId)}
                                  sx={{ minHeight: 44 }}
                                  data-chain-split-id={splitId}
                                >
                                  {t('app.doc.chain.formed.useId', { id: splitId })}
                                </Button>
                              </Box>
                            )}
                        </Alert>
                      )}
                    </>
                  )}
                  {kind === 'grow-batch' && (
                    <>
                      <TextField
                        label={t('app.doc.chain.f.planted')}
                        type="date"
                        value={planted}
                        onChange={(e) => setPlanted(e.target.value)}
                        error={plantedBad}
                        helperText={t(plantedBad ? 'app.doc.chain.need.planted' : 'app.doc.chain.f.plantedHelp')}
                        slotProps={{
                          inputLabel: { shrink: true },
                          htmlInput: { max: today, 'data-chain-planted': '' },
                        }}
                        fullWidth
                      />
                      <TextField
                        select
                        label={t('app.doc.chain.f.material')}
                        value={materialChoice}
                        onChange={(e) => setMaterialChoice(e.target.value)}
                        fullWidth
                        data-chain-material=""
                      >
                        <MenuItem value="">{t('app.doc.chain.form.none')}</MenuItem>
                        {PLANTING_MATERIALS.map((m) => (
                          <MenuItem key={m} value={m} data-chain-material-option={m}>
                            {t(`app.doc.chain.prop.${PLANTING_MATERIAL_KEY[m]}` as AppKey)}
                          </MenuItem>
                        ))}
                        <MenuItem value={PRODUCT_FORM_OTHER} data-chain-material-option={PRODUCT_FORM_OTHER}>
                          {t('app.doc.chain.prop.other')}
                        </MenuItem>
                      </TextField>
                      {materialChoice === PRODUCT_FORM_OTHER && (
                        <TextField
                          label={t('app.doc.chain.f.materialOther')}
                          value={materialOther}
                          onChange={(e) => setMaterialOther(e.target.value)}
                          slotProps={{
                            htmlInput: { maxLength: CHAIN_DETAIL_MAX - 10, 'data-chain-material-other': '' },
                          }}
                          fullWidth
                        />
                      )}
                      <TextField
                        label={t('app.doc.chain.f.materialFrom')}
                        helperText={t('app.doc.chain.f.materialFromHelp')}
                        value={materialFrom}
                        onChange={(e) => setMaterialFrom(e.target.value)}
                        slotProps={{ htmlInput: { maxLength: CHAIN_DETAIL_MAX, 'data-chain-material-from': '' } }}
                        fullWidth
                      />
                      <TextField
                        label={t('app.doc.chain.f.materialLot')}
                        helperText={t('app.doc.chain.f.materialLotHelp')}
                        value={materialLot}
                        onChange={(e) => setMaterialLot(e.target.value)}
                        slotProps={{ htmlInput: { maxLength: CHAIN_DETAIL_MAX, 'data-chain-material-lot': '' } }}
                        fullWidth
                      />
                      <TextField
                        label={t('app.doc.chain.f.plan')}
                        helperText={t('app.doc.chain.f.planHelp')}
                        value={planVersion}
                        onChange={(e) => setPlanVersion(e.target.value)}
                        slotProps={{ htmlInput: { maxLength: CHAIN_DETAIL_MAX, 'data-chain-plan': '' } }}
                        fullWidth
                      />
                    </>
                  )}
                  <TextField
                    label={t('app.doc.chain.f.license')}
                    helperText={t('app.doc.chain.f.licenseHelp')}
                    value={license}
                    onChange={(e) => setLicense(e.target.value)}
                    slotProps={{ htmlInput: { maxLength: CHAIN_DETAIL_MAX, 'data-chain-license': '' } }}
                    fullWidth
                  />
                </Stack>
              )}
            </Box>
          )}
          {aboutOptions.length > 0 && (
            <TextField
              select
              // A batch says what it was grown from, a lot which batch (or, combined or split, which lots) it came from.
              label={t(
                discardFor && !kind
                  ? 'app.discard.f.about'
                  : kind === 'grow-batch'
                    ? 'app.doc.chain.about.grow-batch'
                    : kind === 'harvest-lot'
                      ? formed
                        ? 'app.doc.chain.about.lots'
                        : 'app.doc.chain.about.harvest-lot'
                      : 'app.doc.f.about',
              )}
              helperText={t(
                kind
                  ? 'app.doc.chain.aboutHelpKind'
                  : DOCUMENT_CHAIN_ENABLED
                    ? 'app.doc.chain.aboutHelp'
                    : 'app.doc.f.aboutHelp',
              )}
              value={about}
              onChange={(e) => {
                const v = e.target.value as unknown as string[] | string;
                const picked = typeof v === 'string' ? v.split(',') : v;
                // A discard stays linked to the batch or lot it came from: that link can't be unpicked.
                const kept =
                  discardFor && !kind && !picked.includes(discardFor.id) ? [discardFor.id, ...picked] : picked;
                setAbout(kept.slice(0, DOCUMENT_ABOUT_MAX));
              }}
              slotProps={{ select: { multiple: true } }}
              fullWidth
            >
              {aboutOptions.map((r) => (
                <MenuItem key={r.id} value={r.id} disabled={blocked(r)} data-about-option={blocked(r) ? 'blocked' : ''}>
                  {r.strainName || r.id}
                  {isDocument(r) ? ` · ${kindOrTypeWords(r, tr)}` : ''}
                  {isKeptOnDeviceOnly(r) ? ` · ${t('app.doc.local.homeLine')}` : ''}
                </MenuItem>
              ))}
            </TextField>
          )}
          {discardFor && !kind && about.includes(discardFor.id) && (
            <Typography variant="body2" color="text.secondary" data-discard-about-locked="">
              {t('app.discard.aboutLocked', { name: discardFor.name })}
            </Typography>
          )}
          {/* Why only in "Details and limits" right under the line (DetailsFold.tsx): what to do stays in view. */}
          {anyBlocked && (
            <Box data-about-local-only="">
              <Typography variant="body2" color="text.secondary">
                {t('app.doc.chain.aboutLocalOnly')}
              </Typography>
              <DetailsFold name="about-local-only">
                <Typography variant="body2" color="text.secondary">
                  {t('app.doc.chain.aboutLocalOnlyWhy')}
                </Typography>
              </DetailsFold>
            </Box>
          )}
          {kind && holderField}
          <TextField
            label={t('app.doc.f.notes')}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            multiline
            minRows={2}
            fullWidth
          />
          {/* After the fields it is made from (its text says "above"): it was under the file
              box, above the ID, date and holder it needs, so it read as done before them. */}
          {kind && (
            <Box data-chain-sheet="">
              <Typography variant="subtitle2" component="h3">
                {t('app.doc.chain.sheet.title')}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {t('app.doc.chain.sheet.text')}
              </Typography>
              <Button
                variant="outlined"
                onClick={() => void makeSheet()}
                disabled={busy || !!reading || !line(reference) || !line(holder)}
                sx={{ minHeight: 44 }}
                data-chain-sheet-make=""
              >
                {t('app.doc.chain.sheet.make')}
              </Button>
              {sheet && (
                <Alert severity="info" variant="outlined" sx={{ mt: 1 }} data-chain-sheet-made="">
                  {t('app.doc.chain.sheet.made', { name: sheet })}
                </Alert>
              )}
            </Box>
          )}
          <Typography variant="body2" color="text.secondary">
            {t('app.doc.new.proves')}
          </Typography>
          {DEVICE_ONLY_RECORDS_ENABLED && (
            <Box data-device-only-choice="">
              <FormControlLabel
                control={
                  <Checkbox
                    checked={deviceOnly}
                    onChange={(e) => {
                      setDeviceOnly(e.target.checked);
                      // Unticked: a record kept on this device only can no longer be named.
                      if (!e.target.checked)
                        setAbout(about.filter((id) => !isKeptOnDeviceOnly(records.find((r) => r.id === id))));
                    }}
                    // A discard of a batch or lot kept here must be kept here too, to stay linked to it.
                    disabled={busy || (!!discardFor && !kind && discardFor.local && deviceOnly)}
                    slotProps={{ input: { 'aria-describedby': `${inputId}-device-only` } }}
                  />
                }
                label={t('app.doc.local.choice')}
              />
              {/* The trade-offs, before the choice is made: one tap away under "Details and limits"
                  right under the box (components/DetailsFold.tsx), word for word, and opened by
                  ticking it, so they are in view above the Seal button whenever they apply. Folded,
                  they stay in the page, so the box's description still reads them. */}
              <Box sx={{ pl: 4 }}>
                <DetailsFold name="device-only" openWhen={deviceOnly}>
                  <Box id={`${inputId}-device-only`}>
                    <Typography variant="body2" color="text.secondary">
                      {t('app.doc.local.before')}
                    </Typography>
                    <Box component="ul" sx={{ m: 0, pl: 2.5, color: 'text.secondary' }}>
                      {(['p1', 'p2', 'p3', 'p4', 'p5', 'p6'] as const).map((k) => (
                        <Typography key={k} component="li" variant="body2">
                          {t(`app.doc.local.${k}`)}
                        </Typography>
                      ))}
                    </Box>
                  </Box>
                </DetailsFold>
              </Box>
            </Box>
          )}
          {/* What travels in the check link, read for a person's details: a warning, never a refusal. */}
          <PersonalDataWarning
            texts={[
              title,
              issuer,
              reference,
              holder,
              notes,
              site,
              variety,
              formOther,
              planVersion,
              materialOther,
              materialFrom,
              materialLot,
              license,
              discardReason,
              discardMaterialOther,
              discardMethod,
              ...aboutNames,
            ]}
          />
          {needs.length > 0 && (
            <Alert
              severity={tried ? 'warning' : 'info'}
              variant="outlined"
              data-document-needs=""
              {...(tried ? { 'data-document-missing': '' } : {})}
            >
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {t('app.doc.need.heading')}
              </Typography>
              {/* No bullets: each line is a link of its own, one under the other (a bullet sat by a link's last line). */}
              <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
                {needs.map((n) => (
                  <Typography key={n.text} component="li" variant="body2" sx={{ mt: 0.75 }}>
                    {n.to ? (
                      <Link
                        component="button"
                        type="button"
                        variant="body2"
                        onClick={() => goTo(n)}
                        sx={{ display: 'block', textAlign: 'start', py: 0.5 }}
                        data-need-to={n.to}
                      >
                        {n.text}
                      </Link>
                    ) : (
                      n.text
                    )}
                  </Typography>
                ))}
              </Box>
            </Alert>
          )}
          {error && (
            <Alert severity="error" variant="outlined">
              {error}
            </Alert>
          )}
          <Box>
            <Button
              variant="contained"
              size="large"
              disabled={busy || !!reading}
              onClick={() => void seal()}
              aria-describedby="doc-seal-consent"
            >
              {busy ? t('app.doc.sealing') : t('app.doc.seal')}
            </Button>
            <SealConsent id="doc-seal-consent" mt={1.5} />
          </Box>
        </Stack>
      </Paper>
      {/* Below the form (secretary walkthrough, 18 Nov): above the file picker it was the first
          thing on the page and pulled attention from the file, for anyone not recording a crop. */}
      {DOCUMENT_CHAIN_ENABLED && (
        <Paper sx={{ p: { xs: 2.5, md: 3 }, mt: 2.5 }} data-chain-start={kind || 'plain'}>
          <Typography variant="subtitle1" component="h2">
            {t('app.doc.chain.start.title')}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            {t('app.doc.chain.start.text')}
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            {DOCUMENT_KINDS.map((k) => (
              <Button
                key={k}
                variant={kind === k ? 'contained' : 'outlined'}
                aria-pressed={kind === k}
                onClick={() => startAs(k, true)}
                disabled={busy}
                sx={{ minHeight: 44 }}
                data-chain-start-kind={k}
              >
                {t(`app.doc.chain.kind.${k}`)}
              </Button>
            ))}
            <Button
              // Not shown as chosen while recording a discard: that is its own start, from a batch or lot.
              variant={kind === '' && !discardFor ? 'contained' : 'outlined'}
              aria-pressed={kind === '' && !discardFor}
              onClick={() => startAs('', true)}
              disabled={busy}
              sx={{ minHeight: 44 }}
              data-chain-start-kind="plain"
            >
              {t('app.doc.chain.start.plain')}
            </Button>
          </Stack>
        </Paper>
      )}
    </Box>
  );
};
