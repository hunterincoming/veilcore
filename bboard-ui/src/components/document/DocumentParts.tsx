// What a document record's page and its check page share (docs/document-profile.md): the
// document's facts as sealed, its date, and "is this the same file?", which hashes a picked
// file in the browser and compares it with the sealed fingerprints. Nothing is uploaded.
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useId, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { oneLine } from '../../veilcore/evidence/words';
import { Alert, Box, Button, Link, Stack, Typography } from '@mui/material';
import {
  MAX_DOCUMENT_BYTES,
  fingerprintFile,
  matchFile,
  type DocumentFile,
  type DocumentType,
} from '../../veilcore/document-profile';
import { documentKindOf, type DocumentKind } from '../../veilcore/document-kind';
import {
  PLANTING_MATERIAL_KEY,
  PRODUCT_FORM_KEY,
  parseChainDetails,
  readPlantingMaterial,
  readProductForm,
} from '../../veilcore/chain-details';
import type { AboutTarget } from '../../veilcore/document-link';
import { DOCUMENT_CHAIN_ENABLED } from '../../config/network';
import { recordDateRow } from '../flow/plant-status-words';
import { proofUnreachable } from '../../veilcore/proofs';
import { useRecordDate } from '../verify/useAnchorCheck';
import { nextBatchRow, useAnchorCadence } from '../flow/dating-words';
import { proofCodeSent, waitsToBeSent } from '../../veilcore/records';
import { rich, useT } from '../../i18n/app';
import type { Translator } from '../../i18n/translate';
import type { AppKey } from '../../i18n/app/en';
import { CODE_FONT } from '../../config/theme';
import { parseFirmaNotes, sameAsSealed, type SealedFirma } from '../../veilcore/firma-digital/firma-notes';
import type { PdfCheck } from '../../veilcore/firma-digital/verify';
import { FirmaFound, checkPickedFile } from './FirmaParts';
import {
  DISCARD_MATERIAL_KEY,
  WEIGHT_HOW,
  WEIGHT_HOW_KEY,
  isDiscardRecord,
  parseDiscardDetails,
  readDiscardMaterial,
  type WeightHow,
} from '../../veilcore/discard';

export const typeWords = (t: DocumentType | undefined, tr: Translator): string =>
  tr.t(`app.doc.type.${t ?? 'other'}` as AppKey);

/** A chain link's kind in words ("Grow batch"): read from the sealed schema id (document-kind.ts). */
export const kindWords = (k: DocumentKind, tr: Translator): string => tr.t(`app.doc.chain.kind.${k}` as AppKey);

/**
 * What a document is, in words: its kind when its sealed schema id says it is a link of a
 * production chain, its type otherwise. Such a record's sealed type is `other`; the kind is
 * not a field anyone typed.
 */
export const kindOrTypeWords = (
  r: { readonly fieldSchema?: string; readonly document?: { readonly type?: DocumentType } } | undefined,
  tr: Translator,
): string => {
  const kind = DOCUMENT_CHAIN_ENABLED ? documentKindOf(r) : undefined;
  if (!kind && DOCUMENT_CHAIN_ENABLED && isDiscardRecord(r)) return tr.t('app.discard.kind');
  return kind ? kindWords(kind, tr) : typeWords(r?.document?.type, tr);
};

/** What was discarded, in the reader's language: a listed material translated, anything else as typed. */
export const discardMaterialWords = (v: string, tr: Translator): string => {
  const r = readDiscardMaterial(v);
  if ('listed' in r) return tr.t(`app.discard.material.${DISCARD_MATERIAL_KEY[r.listed]}` as AppKey);
  if ('other' in r)
    return r.other ? `${tr.t('app.discard.material.other')}: ${seen(r.other)}` : tr.t('app.discard.material.other');
  return seen(r.text);
};

const MB = Math.floor(MAX_DOCUMENT_BYTES / (1024 * 1024));

export const Fact: React.FC<{ label: string; children: React.ReactNode; mono?: boolean }> = ({
  label,
  children,
  mono,
}) => (
  <Box>
    <Typography variant="overline" sx={{ display: 'block' }}>
      {label}
    </Typography>
    <Typography variant="body2" sx={mono ? { fontFamily: CODE_FONT, wordBreak: 'break-all' } : undefined}>
      {children}
    </Typography>
  </Box>
);

/**
 * What someone else typed, shown as typed but on one line and with no invisible characters:
 * a direction mark (U+202E) could make "invoice‮fdp.exe" read as "invoiceexe.pdf", and a
 * zero-width space could make two names look alike (the evidence bundle does the same, words.ts).
 */
export const seen = oneLine;
/** Notes keep their line breaks; only the invisible characters go. */
const seenNotes = (v: string) => v.replace(/[\p{Cf}\u2028\u2029]+/gu, ' ');

/** A sealed product form in the reader's language: a listed form translated, anything else as typed. */
export const productFormWords = (v: string, tr: Translator): string => {
  const r = readProductForm(v);
  if ('listed' in r) return tr.t(`app.doc.chain.form.${PRODUCT_FORM_KEY[r.listed]}` as AppKey);
  if ('other' in r)
    return r.other ? `${tr.t('app.doc.chain.form.other')}: ${seen(r.other)}` : tr.t('app.doc.chain.form.other');
  return seen(r.text);
};

/** What a grow batch was planted from, in the reader's language: a listed material, "Other" with what was typed, or as written. */
export const plantingMaterialWords = (v: string, tr: Translator): string => {
  const r = readPlantingMaterial(v);
  if ('listed' in r) return tr.t(`app.doc.chain.prop.${PLANTING_MATERIAL_KEY[r.listed]}` as AppKey);
  if ('other' in r)
    return r.other ? `${tr.t('app.doc.chain.prop.other')}: ${seen(r.other)}` : tr.t('app.doc.chain.prop.other');
  return seen(r.text);
};

/** The document's facts as sealed. Empty ones are left out. */
export const DocumentFacts: React.FC<{
  /** Shown to a checker: "Issued by" is then the holder's statement, not "your" statement. */
  checker?: boolean;
  fields: {
    readonly title: string;
    readonly type: DocumentType;
    readonly issuer: string;
    readonly reference: string;
    readonly issued: string;
    readonly holder: string;
    readonly notes: string;
    readonly files: readonly DocumentFile[];
    readonly about: readonly { readonly name: string; readonly recordId?: string }[];
    readonly fieldSchema?: string;
  };
  /**
   * Where the link for a record an "About" entry names goes (document-link.ts aboutTarget, or
   * the holder's own answer). Without it, or for an entry that names no record, the name alone
   * is shown, as before.
   */
  aboutTarget?: (recordId: string) => AboutTarget | undefined;
}> = ({ fields: f, checker, aboutTarget }) => {
  const tr = useT();
  const { t } = tr;
  const kind = DOCUMENT_CHAIN_ENABLED ? documentKindOf(f) : undefined;
  // A batch's or lot's details that are not counts, read from the start of its notes (chain-details.ts).
  const { details, rest: chainRest } = parseChainDetails(kind, f.notes);
  // Plants or material discarded from a batch or lot: its block at the start of the notes (discard.ts).
  const discard = DOCUMENT_CHAIN_ENABLED && !kind && isDiscardRecord(f);
  const { details: dropped, rest: discardRest } = discard
    ? parseDiscardDetails(chainRest)
    : { details: {}, rest: chainRest };
  // What a signature check found in a sealed PDF, sealed at the end of the notes (firma-notes.ts).
  const { blocks: firma, rest: notes } = parseFirmaNotes(discardRest);
  const targets = f.about.map((a) => (a.recordId && aboutTarget ? aboutTarget(a.recordId) : undefined));
  const linked = targets.some(Boolean);
  return (
    <Stack spacing={1.5} data-document-facts="">
      <Fact label={t('app.doc.k.type')}>
        <span data-document-kind={kind ?? (discard ? 'discard' : '')}>
          {kind ? kindWords(kind, tr) : discard ? t('app.discard.kind') : typeWords(f.type, tr)}
        </span>
      </Fact>
      {f.issuer && <Fact label={t(checker ? 'app.doc.k.issuerHolder' : 'app.doc.k.issuer')}>{seen(f.issuer)}</Fact>}
      {f.reference && <Fact label={t('app.doc.k.reference')}>{seen(f.reference)}</Fact>}
      {f.issued && <Fact label={t('app.doc.k.issued')}>{f.issued}</Fact>}
      {dropped.discarded && (
        <Box data-discard-fact="discarded">
          <Fact label={t('app.discard.k.date')}>{dropped.discarded}</Fact>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            {t(checker ? 'app.doc.k.harvestedNoteHolder' : 'app.doc.k.harvestedNote')}
          </Typography>
        </Box>
      )}
      {dropped.material && (
        <Box data-discard-fact="material">
          <Fact label={t('app.discard.k.material')}>{discardMaterialWords(dropped.material, tr)}</Fact>
        </Box>
      )}
      {dropped.reason && (
        <Box data-discard-fact="reason">
          <Fact label={t('app.discard.k.reason')}>{seen(dropped.reason)}</Fact>
        </Box>
      )}
      {dropped.weightHow && (
        <Box data-discard-fact="weightHow">
          <Fact label={t('app.discard.k.weightHow')}>
            {(WEIGHT_HOW as readonly string[]).includes(dropped.weightHow)
              ? t(`app.discard.weightHow.${WEIGHT_HOW_KEY[dropped.weightHow as WeightHow]}` as AppKey)
              : seen(dropped.weightHow)}
          </Fact>
        </Box>
      )}
      {dropped.method && (
        <Box data-discard-fact="method">
          <Fact label={t('app.discard.k.method')}>{seen(dropped.method)}</Fact>
        </Box>
      )}
      {details.harvested && (
        <Box data-chain-fact="harvested">
          <Fact label={t('app.doc.k.harvested')}>{details.harvested}</Fact>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            {t(checker ? 'app.doc.k.harvestedNoteHolder' : 'app.doc.k.harvestedNote')}
          </Typography>
        </Box>
      )}
      {details.productForm && (
        <Box data-chain-fact="productForm">
          <Fact label={t('app.doc.k.productForm')}>{productFormWords(details.productForm, tr)}</Fact>
        </Box>
      )}
      {details.planted && (
        <Box data-chain-fact="planted">
          <Fact label={t('app.doc.k.planted')}>{details.planted}</Fact>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            {t(checker ? 'app.doc.k.harvestedNoteHolder' : 'app.doc.k.harvestedNote')}
          </Typography>
        </Box>
      )}
      {details.material && (
        <Box data-chain-fact="material">
          <Fact label={t('app.doc.k.material')}>{plantingMaterialWords(details.material, tr)}</Fact>
        </Box>
      )}
      {details.materialFrom && (
        <Box data-chain-fact="materialFrom">
          <Fact label={t('app.doc.k.materialFrom')}>{seen(details.materialFrom)}</Fact>
        </Box>
      )}
      {details.materialLot && (
        <Box data-chain-fact="materialLot">
          <Fact label={t('app.doc.k.materialLot')}>{seen(details.materialLot)}</Fact>
        </Box>
      )}
      {details.planVersion && (
        <Box data-chain-fact="planVersion">
          <Fact label={t('app.doc.k.planVersion')}>{seen(details.planVersion)}</Fact>
        </Box>
      )}
      {details.license && (
        <Box data-chain-fact="license">
          <Fact label={t('app.doc.k.license')}>{seen(details.license)}</Fact>
        </Box>
      )}
      {/* A lot combined from other lots or split from one (chain-details.ts): its lots of origin by lot ID. */}
      {details.combinedFrom && (
        <Box data-chain-fact="combinedFrom">
          <Fact label={t('app.doc.k.combinedFrom')}>{seen(details.combinedFrom)}</Fact>
        </Box>
      )}
      {details.splitFrom && (
        <Box data-chain-fact="splitFrom">
          <Fact label={t('app.doc.k.splitFrom')}>{seen(details.splitFrom)}</Fact>
        </Box>
      )}
      <Fact label={t('app.doc.k.files')}>
        {f.files.map((file) => (
          <Box component="span" key={file.sha256} sx={{ display: 'block', mb: 0.75 }} data-document-file="">
            <b>{seen(file.name)}</b> · {t('app.doc.fileSize', { size: file.size.toLocaleString(tr.locale) })}
            <Box component="span" sx={{ display: 'block', fontFamily: CODE_FONT, wordBreak: 'break-all' }}>
              SHA-256 {file.sha256}
            </Box>
          </Box>
        ))}
      </Fact>
      {/* Outside the files' line of text: an alert can't sit inside a paragraph. */}
      {f.files.map((file) => (
        <SealedFirmaLines
          key={file.sha256}
          blocks={firma.filter((x) => x.file === file.sha256)}
          checker={checker}
          name={f.files.length > 1 ? file.name : undefined}
        />
      ))}
      {f.about.length > 0 && !linked && (
        <Fact label={t('app.doc.k.about')}>{f.about.map((a) => seen(a.name)).join(' · ')}</Fact>
      )}
      {f.about.length > 0 && linked && (
        <Box data-document-about="">
          <Typography variant="overline" sx={{ display: 'block' }}>
            {t('app.doc.k.about')}
          </Typography>
          {f.about.map((a, i) => {
            const target = targets[i];
            const name = seen(a.name) || a.recordId || '';
            return (
              <Typography key={`${a.recordId ?? ''}:${i}`} variant="body2" sx={{ py: 0.5 }}>
                {target ? (
                  <Link
                    component={RouterLink}
                    to={target.to}
                    state={target.state}
                    data-about-link={target.kind}
                    data-about-id={a.recordId}
                  >
                    {name}
                  </Link>
                ) : (
                  name
                )}
              </Typography>
            );
          })}
          {/* What a link is worth, said where the links are (docs/document-chain.md). */}
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }} data-about-note="">
            {t('app.doc.chain.aboutNote')}
            {checker && targets.some((x) => x?.kind === 'document' || x?.kind === 'record')
              ? ` ${t('app.doc.chain.carried')}`
              : ''}
            {checker && targets.some((x) => x?.kind === 'id-only') ? ` ${t('app.doc.chain.idOnly')}` : ''}
            {/* The holder's own page: following a link asks the registry about that ID. */}
            {!checker ? ` ${t('app.doc.chain.aboutHolderNote')}` : ''}
          </Typography>
        </Box>
      )}
      <Fact label={t('app.doc.k.holder')}>{seen(f.holder)}</Fact>
      {notes && (
        <Fact label={t('app.doc.k.notes')}>
          <Box component="span" sx={{ whiteSpace: 'pre-wrap' }}>
            {seenNotes(notes)}
          </Box>
        </Fact>
      )}
    </Stack>
  );
};

/**
 * The record's date on Midnight, read by its proof code: the same answer every record page
 * gives. For a checker, anything short of a checked date comes with "don't rely on it".
 */
export const DocumentDate: React.FC<{ fingerprint: string; checker?: boolean; recordId?: string }> = ({
  fingerprint,
  checker,
  recordId,
}) => {
  const { proof, anchor } = useRecordDate(fingerprint);
  const tr = useT();
  const cadence = useAnchorCadence();
  // The holder's own page, once the proof code has gone: "with the next group of records" and
  // how long that usually takes (dating-words.ts nextBatchRow), as a plant's page says it. A
  // new-user run (15 Dec 2026) waited an hour on "waiting for a batch" with no idea how long.
  const sent = !!recordId && (proofCodeSent(recordId) || !waitsToBeSent(recordId));
  const nextBatch = !checker && sent ? nextBatchRow(tr, cadence) : undefined;
  return <DocumentDateView proof={proof} anchor={anchor} checker={checker} nextBatch={nextBatch} />;
};

/** DocumentDate, for a page that already looked the date up (the check page: its "what each fact rests on" box reads the same). */
export const DocumentDateView: React.FC<{
  proof: ReturnType<typeof useRecordDate>['proof'];
  anchor: ReturnType<typeof useRecordDate>['anchor'];
  checker?: boolean;
  /** While the proof code waits for its batch: what to say instead of "waiting for a batch". */
  nextBatch?: { value: string; sub?: string };
}> = ({ proof, anchor, checker, nextBatch }) => {
  const tr = useT();
  const row = recordDateRow(proof, anchor, tr, nextBatch);
  // A lookup that hasn't started yet (the first render after the proof arrives) counts as
  // running: no "rests on VeilCore's word" flash before Midnight is even asked.
  const anchorLookupPending =
    anchor === 'checking' ||
    (anchor === undefined &&
      proof !== 'checking' &&
      proof.status === 'anchor-reported' &&
      !!proof.proof.anchor?.txHash);
  return (
    <Box data-document-date={row.mark}>
      <Fact label={tr.t('app.doc.k.dated')}>{row.value}</Fact>
      {row.sub && (
        <Typography variant="caption" color="text.secondary">
          {row.sub}
        </Typography>
      )}
      {/* A date from a contract still in testing (version 2 on mainnet): its line as a warning. */}
      {row.caution && (
        <Alert severity="warning" variant="outlined" data-v2-caution="" sx={{ mt: 1 }}>
          {row.caution}
        </Alert>
      )}
      {/* Dated by VeilCore's word, not confirmed on Midnight from here: never "nothing dates it".
          Nothing while the lookup runs; "try again" only when Midnight couldn't be reached. */}
      {checker && row.mark === 'reported' && !anchorLookupPending && (
        <Alert
          severity="warning"
          variant="outlined"
          sx={{ mt: 1 }}
          data-document-not-confirmed={anchor?.status === 'unreachable' ? 'unreachable' : 'registry-only'}
        >
          {tr.t(anchor?.status === 'unreachable' ? 'app.doc.check.notConfirmed' : 'app.doc.check.registryOnly')}
        </Alert>
      )}
      {/* Not when the date couldn't be checked right now: that says nothing about the link (review of #253). */}
      {checker &&
        row.mark !== 'done' &&
        row.mark !== 'testing' &&
        row.mark !== 'reported' &&
        proof !== 'checking' &&
        !proofUnreachable(proof) && (
          <Alert severity="warning" variant="outlined" sx={{ mt: 1 }} data-document-not-dated="">
            {tr.t('app.doc.check.notDated')}
          </Alert>
        )}
    </Box>
  );
};

/**
 * What the sealer says their browser found about a file's signatures. Notes can be written by
 * anyone, so this is never drawn as a signature (no firma digital line, no green): only "the sealer
 * says …", and the line itself once the file is checked again here (FirmaAgain; review of #325, B2).
 */
const SealedFirmaLines: React.FC<{ blocks: readonly SealedFirma[]; checker?: boolean; name?: string }> = ({
  blocks,
  checker,
  name,
}) => {
  const { t } = useT();
  if (!blocks.length) return null;
  return (
    <Alert severity="info" variant="outlined" icon={false} data-firma-sealed="">
      <Stack spacing={0.75}>
        {blocks.map((b, i) => (
          <Typography key={i} variant="body2" data-firma-says={b.digital ? 'digital' : 'electronic'}>
            {name ? <b>{seen(name)} · </b> : null}
            {t('app.doc.firma.sealedSays', {
              who: seen(b.name ?? '') || '?',
              kind: b.digital ? 'firma digital' : 'firma electrónica',
              issuer: seen(b.issuer),
            })}
          </Typography>
        ))}
        <Typography variant="caption" color="text.secondary">
          {t(checker ? 'app.doc.firma.recordedPick' : 'app.doc.firma.recordedPickOwn')}
        </Typography>
      </Stack>
    </Alert>
  );
};

/** A matched PDF, checked again from its bytes, and whether that agrees with what was sealed for it. */
const FirmaAgain: React.FC<{ check: PdfCheck; name: string; sealed: readonly SealedFirma[]; file?: Blob }> = ({
  check,
  name,
  sealed,
  file,
}) => {
  const { t } = useT();
  const found = check.signatures.filter((r) => r.status === 'digital' || r.status === 'electronic');
  if (!check.signatures.length && !sealed.length) return null;
  const agrees = sealed.length === found.length && sealed.every((s) => found.some((r) => sameAsSealed(s, r)));
  return (
    <Stack spacing={1} sx={{ mt: 1.5 }} data-firma-again={!sealed.length ? 'unsealed' : agrees ? 'same' : 'differs'}>
      <Typography variant="body2" color="text.secondary">
        {t(check.signatures.length ? 'app.doc.firma.again' : 'app.doc.firma.againNone')}
      </Typography>
      <FirmaFound check={check} name={name} {...(file ? { file } : {})} />
      {sealed.length > 0 && check.signatures.length > 0 && (
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {t(agrees ? 'app.doc.firma.againSame' : 'app.doc.firma.againDiffers')}
        </Typography>
      )}
    </Stack>
  );
};

type Compared =
  | { kind: 'reading' }
  | { kind: 'match'; name: string; sealed: string; sha: string; firma?: PdfCheck; file?: Blob }
  | { kind: 'no-match'; name: string }
  | { kind: 'too-large' };

/** "Is this the same file?": the picked file is hashed here and never leaves the device. */
export const FileCompare: React.FC<{
  files: readonly DocumentFile[];
  title?: string;
  text?: string;
  /** Told whether the picked file is the sealed one (null while reading or unreadable). */
  onResult?: (matched: boolean | null) => void;
  /** The record's notes: a matched PDF's signatures are checked again and compared with what was sealed. */
  notes?: string;
}> = ({ files, title, text, onResult, notes }) => {
  const { t } = useT();
  const inputId = useId();
  const [result, setResult] = useState<Compared>();
  // Only the latest pick on this mounted compare may answer: a file still hashing when the page
  // moves on, or when another file is picked, must not report into what replaced it.
  const latest = useRef(0);
  useEffect(
    () => () => {
      latest.current = -1;
    },
    [],
  );
  const onPick = async (file: File | undefined) => {
    if (!file) return;
    const mine = ++latest.current;
    setResult({ kind: 'reading' });
    onResult?.(null);
    try {
      const f = await fingerprintFile(file);
      if (latest.current !== mine) return;
      const m = matchFile(files, f.sha256);
      setResult(
        m ? { kind: 'match', name: f.name, sealed: m.name, sha: f.sha256 } : { kind: 'no-match', name: f.name },
      );
      onResult?.(!!m);
      // A matched PDF's signatures, checked again here from its bytes (FirmaParts.tsx).
      if (m) {
        const firma = await checkPickedFile(file).catch(() => undefined);
        if (latest.current === mine && firma)
          setResult({ kind: 'match', name: f.name, sealed: m.name, sha: f.sha256, firma, file });
      }
    } catch {
      if (latest.current !== mine) return;
      setResult({ kind: 'too-large' });
    }
  };
  return (
    <Box data-file-compare="">
      {title && (
        <Typography variant="h6" component="h2" sx={{ mb: 0.5 }}>
          {title}
        </Typography>
      )}
      {text && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          {text}
        </Typography>
      )}
      <Button variant="outlined" component="label" htmlFor={inputId} sx={{ minHeight: 44 }}>
        {t('app.doc.compare.pick')}
        <input
          id={inputId}
          type="file"
          hidden
          onChange={(e) => {
            void onPick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </Button>
      {result?.kind === 'match' && (
        <Alert severity="success" variant="outlined" sx={{ mt: 1.5 }} data-compare="match">
          {/* File names go in as values, never as markup: a name can't add emphasis or tags. */}
          {rich(
            // Named once when the picked file has the sealed one's name (live walk, 18 Nov).
            t(result.name === result.sealed ? 'app.doc.compare.matchSame' : 'app.doc.compare.match'),
            { b: (c) => <b>{c}</b> },
            { name: seen(result.name), sealed: seen(result.sealed) },
          )}
        </Alert>
      )}
      {result?.kind === 'match' && result.firma && (
        <FirmaAgain
          check={result.firma}
          name={result.name}
          sealed={parseFirmaNotes(notes).blocks.filter((b) => b.file === result.sha)}
          {...(result.file ? { file: result.file } : {})}
        />
      )}
      {result?.kind === 'no-match' && (
        <Alert severity="error" variant="outlined" sx={{ mt: 1.5 }} data-compare="no-match">
          {rich(t('app.doc.compare.noMatch'), { b: (c) => <b>{c}</b> }, { name: seen(result.name) })}
        </Alert>
      )}
      {result?.kind === 'too-large' && (
        <Alert severity="warning" variant="outlined" sx={{ mt: 1.5 }}>
          {t('app.doc.compare.tooLarge', { mb: String(MB) })}
        </Alert>
      )}
    </Box>
  );
};
