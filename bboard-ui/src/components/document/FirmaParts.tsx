// An Argentine firma digital found in a PDF, in plain words (veilcore/firma-digital/;
// docs/firma-digital.md): one line for who signed, and under "Details and limits" what was
// checked and what wasn't. Shown where the file is picked to seal (DocumentNew), on the record's
// page and on its check page (DocumentParts.tsx), from what was sealed; and checked again from
// the file whenever a picked file matches (FileCompare). The check itself is loaded only when a
// PDF is picked: the pinned certificates never ride along with a page that doesn't need them.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { DetailsFold } from '../DetailsFold';
import { useT } from '../../i18n/app';
import type { Translator } from '../../i18n/translate';
import type { AppKey } from '../../i18n/app/en';
import type { FirmaResult, NotDigitalReason, PdfCheck, Revocation } from '../../veilcore/firma-digital/verify';
import { LICENSED_LIST_DATE, isLicensedName } from '../../veilcore/firma-digital/certifiers';
import { oneLine } from '../../veilcore/evidence/words';
import { download, fileSafe } from '../lab/download';

/** What a line shows: always from a check of the file in this browser, never from sealed notes. */
export type FirmaView = {
  readonly digital: boolean;
  /** Whether the certifier is on today's licensed list. */
  readonly certifierListed?: boolean;
  readonly reason?: NotDigitalReason;
  readonly name?: string;
  readonly id?: string;
  readonly org?: string;
  readonly issuer: string;
  readonly root?: string;
  readonly signingTime?: string;
  readonly timestamp?: FirmaResult['timestamp'];
  readonly whole: boolean;
  /** Not whole, but only signatures, time stamps or revocation data were added after (updates.ts). */
  readonly laterOnly?: boolean;
  /** What was added, when laterOnly. */
  readonly added?: readonly ('signature' | 'timestamp' | 'validation')[];
  readonly revocation: Revocation;
};

export const viewOfResult = (r: FirmaResult): FirmaView => ({
  digital: r.status === 'digital',
  ...(r.certifierListed !== undefined ? { certifierListed: r.certifierListed } : {}),
  ...(r.reason ? { reason: r.reason } : {}),
  ...(r.signer?.name ? { name: r.signer.name } : {}),
  ...(r.signer?.id ? { id: r.signer.id } : {}),
  ...(r.signer?.org ? { org: r.signer.org } : {}),
  issuer: r.issuer ?? '?',
  ...(r.root ? { root: r.root } : {}),
  ...(r.signingTime ? { signingTime: r.signingTime } : {}),
  ...(r.timestamp ? { timestamp: r.timestamp } : {}),
  whole: r.whole,
  ...(r.laterOnly ? { laterOnly: true, added: r.added ?? [] } : {}),
  revocation: r.revocation ?? { kind: 'not-checked', ocsp: false },
});

// tr.date is toLocaleDateString, which refuses dateStyle/timeStyle with a time: fields, spelled out.
const DAY = { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' } as const;
const when = (iso: string, tr: Translator) =>
  `${tr.date(Date.parse(iso), { ...DAY, hour: '2-digit', minute: '2-digit' })} UTC`;
const day = (iso: string, tr: Translator) => tr.date(Date.parse(iso), DAY);

/**
 * The person, as the certificate names them. Only the person: a certificate's organisation
 * doesn't make them its representative, so it is in the details, never in the line.
 */
const who = (v: { readonly name?: string }) => oneLine(v.name ?? '') || '?';

/**
 * How a line reads. Green ('digital') only for a firma digital over the whole file, from a
 * certifier on today's list: then the file is exactly what was signed. When anything was added
 * after signing, the check is of the version that was signed (which can be saved on its own),
 * never of the file a viewer shows, so it is never green (reviews of #325, B1, and of #329):
 *   - 'digital-later', blue: only signatures, time stamps or revocation data were added, proved
 *     by updates.ts and every one of its safety nets; the line says the check is of the signed
 *     version and what was added;
 *   - 'digital-not-whole', amber: anything else, or anything that couldn't be proved.
 * A certifier no longer licensed is amber too ('digital-former').
 */
export type FirmaTone = 'digital' | 'digital-later' | 'digital-not-whole' | 'digital-former' | 'electronic';
export const firmaTone = (v: FirmaView): FirmaTone =>
  !v.digital
    ? 'electronic'
    : !v.whole && !v.laterOnly
      ? 'digital-not-whole'
      : v.certifierListed === false
        ? 'digital-former'
        : v.whole
          ? 'digital'
          : 'digital-later';

/** The one line: firma digital, or what keeps it from being one. */
export const firmaHeadline = (v: FirmaView, tr: Translator): string => {
  const vars = { who: who(v), issuer: oneLine(v.issuer) };
  switch (firmaTone(v)) {
    case 'digital':
      return tr.t('app.doc.firma.digital', vars);
    case 'digital-later':
      return tr.t('app.doc.firma.digitalSigned', vars);
    case 'digital-not-whole':
      return tr.t('app.doc.firma.digitalNotWhole', vars);
    case 'digital-former':
      return tr.t('app.doc.firma.digitalFormer', vars);
    default: {
      const reason = v.reason ?? 'no-chain';
      const head =
        reason === 'no-chain' || reason === 'restricted'
          ? 'app.doc.firma.electronic'
          : 'app.doc.firma.electronicChained';
      return `${tr.t(head, vars)} ${tr.t(`app.doc.firma.why.${reason}` as AppKey)}`;
    }
  }
};

const Li: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Typography component="li" variant="body2">
    {children}
  </Typography>
);

/** What was checked and what wasn't, for one signature. */
export const FirmaDetails: React.FC<{ v: FirmaView }> = ({ v }) => {
  const tr = useT();
  const { t } = tr;
  const rev = v.revocation;
  return (
    <Stack spacing={1} data-firma-details="">
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {t('app.doc.firma.d.checked')}
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
        <Li>{t(v.whole ? 'app.doc.firma.d.unchanged' : 'app.doc.firma.d.notWhole')}</Li>
        {!v.whole && v.laterOnly && <Li>{t('app.doc.firma.d.laterOnly')}</Li>}
        {v.root && <Li>{t('app.doc.firma.d.chain', { root: v.root, issuer: oneLine(v.issuer) })}</Li>}
        {v.root && !isLicensedName(v.issuer) && (
          <Li>
            {t('app.doc.firma.d.unlisted', {
              issuer: oneLine(v.issuer),
              date: day(`${LICENSED_LIST_DATE}T00:00:00Z`, tr),
            })}
          </Li>
        )}
        {v.id && <Li>{t('app.doc.firma.d.id', { id: oneLine(v.id) })}</Li>}
        {v.org && <Li>{t('app.doc.firma.d.org', { org: oneLine(v.org) })}</Li>}
        {v.timestamp?.traced ? (
          <Li>{t('app.doc.firma.d.ts', { time: when(v.timestamp.time, tr), tsa: oneLine(v.timestamp.tsa) })}</Li>
        ) : v.signingTime ? (
          <Li>{t('app.doc.firma.d.time', { time: when(v.signingTime, tr) })}</Li>
        ) : (
          <Li>{t('app.doc.firma.d.noTime')}</Li>
        )}
        {v.timestamp && !v.timestamp.traced && (
          <Li>
            {t(v.timestamp.revoked ? 'app.doc.firma.d.tsRevoked' : 'app.doc.firma.d.tsUntraced', {
              time: when(v.timestamp.time, tr),
              tsa: oneLine(v.timestamp.tsa),
            })}
          </Li>
        )}
        {rev.kind === 'good' && <Li>{t('app.doc.firma.d.revGood', { date: when(rev.crlDate, tr) })}</Li>}
        {rev.kind === 'revoked' && (
          <Li>{t('app.doc.firma.d.revoked', { date: when(rev.at, tr), crl: when(rev.crlDate, tr) })}</Li>
        )}
      </Box>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {t('app.doc.firma.d.notChecked')}
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
        {rev.kind === 'not-checked' && <Li>{t('app.doc.firma.d.revNot')}</Li>}
        {rev.kind === 'not-checked' && rev.ocsp && <Li>{t('app.doc.firma.d.ocsp')}</Li>}
        {rev.kind === 'stale' && <Li>{t('app.doc.firma.d.revStale', { date: when(rev.crlDate, tr) })}</Li>}
        <Li>{t('app.doc.firma.d.person')}</Li>
        <Li>{t('app.doc.firma.d.content')}</Li>
      </Box>
      {!v.digital && (
        <Typography variant="body2" color="text.secondary">
          {t('app.doc.firma.d.electronic')}
        </Typography>
      )}
    </Stack>
  );
};

/** What was added after signing, in the language's own list form ("a, b and c"). */
const addedList = (v: FirmaView, tr: Translator): string =>
  new Intl.ListFormat(tr.lang, { type: 'conjunction' }).format(
    (v.added ?? []).map((k) => tr.t(`app.doc.firma.added.${k}` as AppKey)),
  );

/**
 * One signature, checked in this browser: the line, what was added after signing (when anything
 * was), a way to save the version that was signed (when the file is at hand), and the details
 * folded. Saving the signed version is what established validators offer too (Adobe's "View
 * signed version", the signed revision EU DSS reports): it is the file the signature is about.
 */
export const FirmaLine: React.FC<{ v: FirmaView; onSaveSigned?: () => void }> = ({ v, onSaveSigned }) => {
  const tr = useT();
  const { t } = tr;
  const tone = firmaTone(v);
  const severity = tone === 'digital' ? 'success' : tone === 'digital-later' ? 'info' : 'warning';
  const known = v.laterOnly && (v.added?.length ?? 0) > 0;
  return (
    <Alert severity={severity} variant="outlined" data-firma={tone}>
      <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }} data-firma-line="">
        {firmaHeadline(v, tr)}
      </Typography>
      {!v.whole && (known || tone !== 'digital-not-whole') && (
        <Typography variant="body2" sx={{ mt: 0.5 }} data-firma-added={known ? 'known' : 'unknown'}>
          {known ? t('app.doc.firma.addedKnown', { what: addedList(v, tr) }) : t('app.doc.firma.addedUnknown')}
        </Typography>
      )}
      {!v.whole && onSaveSigned && (
        <Box sx={{ mt: 1 }} data-firma-save="">
          <Button variant="outlined" size="small" onClick={onSaveSigned}>
            {t('app.doc.firma.saveSigned')}
          </Button>
          <Typography variant="caption" component="p" color="text.secondary" sx={{ mt: 0.5 }}>
            {t('app.doc.firma.saveSignedHint')}
          </Typography>
        </Box>
      )}
      <DetailsFold name="firma">
        <FirmaDetails v={v} />
      </DetailsFold>
    </Alert>
  );
};

/** A signature that couldn't be counted: changed, of a kind not checked, or unreadable. */
const FirmaProblem: React.FC<{ r: FirmaResult; name: string }> = ({ r, name }) => {
  const { t } = useT();
  if (r.status === 'doc-timestamp') return null;
  const key =
    r.status === 'broken'
      ? 'app.doc.firma.broken'
      : r.status === 'unsupported'
        ? 'app.doc.firma.unsupported'
        : 'app.doc.firma.unreadable';
  return (
    <Alert severity={r.status === 'broken' ? 'error' : 'warning'} variant="outlined" data-firma={r.status}>
      {t(key, { name: oneLine(name) })}
    </Alert>
  );
};

/** Letters without their accents, anything else outside printable ASCII as "_". */
const ascii = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]+/g, '_');

/**
 * "informe.pdf" → "informe (signed version).pdf", in the page's language where its script allows:
 * kept to plain ASCII, since a browser saves a name with other characters as just "download"
 * (Chromium does), which then has no .pdf to open with. "versión" → "version"; Japanese uses the
 * English words.
 */
export const signedFileName = (name: string, tr: Translator): string => {
  // Only letters, digits, . _ -: no path, no / \ : * ? " < > |, no control or direction marks.
  const plain = fileSafe(ascii(name.replace(/\.pdf$/i, '')).trim()).replace(/^[._]+/, '');
  const stem = /[A-Za-z0-9]/.test(plain) ? plain : 'document';
  const mine = ascii(tr.t('app.doc.firma.signedFile', { name: 'NAMEHERE' }));
  return `${mine.includes('_') ? `${stem} (signed version)` : mine.replace('NAMEHERE', stem)}.pdf`;
};

/**
 * Everything a fresh check of one PDF found. Nothing when it has no signature. With the `file`,
 * a signature that doesn't cover the whole file offers its signed version: the file's bytes up to
 * the end of what was signed, exactly, saved on this device (nothing is sent).
 */
export const FirmaFound: React.FC<{ check: PdfCheck; name: string; file?: Blob }> = ({ check, name, file }) => {
  const tr = useT();
  const save = (end: number) => async () => {
    if (!file) return;
    const bytes = new Uint8Array(await file.slice(0, end).arrayBuffer());
    download(bytes, signedFileName(name, tr), 'application/pdf');
  };
  return (
    <>
      {check.signatures.map((r, i) =>
        r.status === 'digital' || r.status === 'electronic' ? (
          <FirmaLine
            key={i}
            v={viewOfResult(r)}
            {...(file && !r.whole && r.signedEnd ? { onSaveSigned: () => void save(r.signedEnd!)() } : {})}
          />
        ) : (
          <FirmaProblem key={i} r={r} name={name} />
        ),
      )}
    </>
  );
};

/** Run the check on a picked file (loaded only now), or say it is not a PDF. */
export const checkPickedFile = async (file: Blob): Promise<PdfCheck | undefined> => {
  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  if (!String.fromCharCode(...head).includes('%PDF-')) return undefined;
  const { checkPdf } = await import('../../veilcore/firma-digital/verify');
  return checkPdf(new Uint8Array(await file.arrayBuffer()));
};
