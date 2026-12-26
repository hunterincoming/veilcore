// VerifyPage (/verify/:id) — the public page a stranger reaches from a link or a
// certificate's QR code. It works for a visitor who has never loaded the app.
//
// What it says is split by who stands behind it (attack round D):
//   - checked in this browser: the record's inclusion proof (bound to its fingerprint,
//     path folding to the batch root) and any signed attestations (bound to the
//     fingerprint, signatures verified here). Only these get a tick, and only when the
//     fingerprint came from the link (`?fp=`), not from the registry's answer. Checked
//     against the registry's own value, a lying registry could answer one record's id
//     with another record's fingerprint and borrow its proof and lab signature (round D
//     verification). A link whose fingerprint the registry does not report gets no
//     checks and a warning; an old link without `fp` gets the checks worded as the
//     registry's report, with no ticks;
//   - looked up on Midnight by this browser (round 2 of the 15 Oct review): the
//     transaction the registry says dated the batch root. It must be VeilCore's date stamp
//     call at the pinned contract and have written exactly that root; its block is the
//     date (veilcore/chain/anchor-check.ts). Only then is the record stamped. If no
//     indexer answers, the date is worded as the registry's report;
//   - reported by the registry: everything else — that a record with this fingerprint
//     exists, when the registry first stored it, whether a key is vetted, and the facts the
//     holder chose to share. Worded as reports, never as checks.
// The footer says exactly which of those checks ran (round 3: it used to say "nothing on
// this page could be checked" under a line saying a signature was verified here).
// A visitor can't be told which signature is a receipt, so signatures are only described.
// The holder sees the lab's receipt linked to one of their deliveries on their record's page:
// since round 6 (CONTRACT.md #36) this page makes no request with the holder key.
// The registry sends only the facts the holder granted (README "Disclosure"); a ?show=
// in the link can narrow that and never widen it. Genetics are never sent.
//
// Round 5 (CONTRACT.md #28, #29): the record's name is sealed, so the registry has none to
// send unless the holder published it on purpose. The holder's link carries it after the #
// (`n`), which a browser doesn't send when it opens the link; a link without it says so. The
// saved DNA report is published only bound with the record's pairing salt and its proof code;
// the salt is in the link too (`ds`): with the file the holder sent, this page checks the
// match in this browser.
//
// Round 6 (CONTRACT.md #33, #36, #37): the name in a link is checked against the record's
// published name code with the link's salt (`ns`): "Name matches the record", "This name does
// not match the record", or, for a link or record from before round 6, "Name given in this link
// (not checked)". A name the holder published wins; a different one in the link is flagged.
// A link without a name says "This link doesn't carry the name." No request on this page
// carries the holder key (holder.ts guardHolderRequests): the holder's own lab receipt line is
// on their record's page, not here.
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Container,
  Divider,
  Link,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { Link as RouterLink, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
// A plain dated mark, not a "verified" rosette: nothing here is a seal of approval (full review, 22 Nov).
import DatedIcon from '@mui/icons-material/EventAvailableOutlined';
import NotDatedIcon from '@mui/icons-material/EventOutlined';
import MismatchIcon from '@mui/icons-material/ErrorOutlineOutlined';
import { loadFingerprintCircuit, MAX_FINGERPRINT_BYTES, shortFingerprint } from '../veilcore/commitment';
import { withProofCode } from '../components/verify/ProofCodeText';
import { DatedNotOrigin } from '../components/verify/DatedNotOrigin';
import { AnotherRecord, CheckVerdict, MakeYourOwn, SeeTheChecks } from '../components/verify/CheckParts';
import { checkProblems, recordVerdict, VERDICT_DATE } from '../components/verify/verdict';
import { WhoVouches } from '../components/verify/WhoVouches';
import { whoVouches } from '../components/verify/who-vouches';
import { DISCLOSURE_FIELDS, LEGACY_NAME, toDisclosureKey, labelOf } from '../veilcore/disclosure';
import { proofFor, proofStatusOf, proofUnreachable, type ProofState } from '../veilcore/proofs';
import {
  attestationsFor,
  countsAsSigned,
  failedSignature,
  mergeAttestations,
  sharedAttestationsOf,
  signerLabel,
  withheldLabReports,
  type ResolvedAttestation,
} from '../veilcore/attesters';
import { isBoundLabDocument, labSaltFromLink } from '../veilcore/lab-doc';
import { LINK_SX } from '../config/theme';
import { color } from '../config/tokens';
import { DatedStamp } from '../components/DatedStamp';
import { CANONICAL_HOST, NETWORK, explorerFor, isTestNetwork } from '../config/network';
import { Fact, FactKey, SharedFacts } from '../components/verify/DisclosedFacts';
import { pairingPending, pendingReportLine, publicReportLine, withdrawnSignaturesLine } from '../veilcore/saved-report';
import {
  bindingOf,
  checkedSummary,
  linkFingerprint,
  linkParam,
  movedToFragment,
  nameCheckOf,
  nameFromLink,
  nameSaltFromLink,
  verifyHeading,
} from '../veilcore/verify-link';
import { DNA_SALT_PARAM, dnaLinkValues } from '../veilcore/dna-link';
import { displayName } from '../veilcore/display-name';
import { utcDate, utcStamp as fmt } from '../veilcore/time';
import { READS_THROUGH_RELAY, REAL_CHAIN } from '../veilcore/chain/config';
import {
  anchorCheckFailed,
  anchorConfirmed,
  anchorHeading,
  anchorLine,
  anchorSummary,
  registryDateWords,
  STAMP_WORD,
  stampStateFor,
  dateStillTesting,
  v2CautionWords,
  type AnchorState,
  type ReportedAnchor,
} from '../components/verify/anchor-words';
import { V2Caution } from '../components/verify/V2Caution';
import { useAnchorCheck, useRecordDate } from '../components/verify/useAnchorCheck';
import { useBitcoinCheck } from '../components/verify/useBitcoinCheck';
import { BitcoinCheckAction } from '../components/verify/BitcoinCheckAction';
import { evidenceLayers } from '../components/verify/evidence-layers';
import { deletedDateKey, deletedWhen } from '../components/verify/deleted-words';
import { utcSeconds, utcStamp } from '../veilcore/time';
import { useInstantStamp } from '../veilcore/instant-stamp';
import { checkPageLedger, dateRule, showsInstantHeadline } from '../veilcore/date-rule';
import { instantLines } from '../components/offline/offline-words';
import { VerifierChallengePanel } from '../components/chain/VerifierChallengePanel';
import { LicenseProofPanel } from '../components/licensing/LicenseProof';
import { LendHere } from '../components/licensing/LendHere';
import { LicenseNotices } from '../components/verify/LicenseNotices';
import { AGREEMENTS_ON_CHAIN } from '../config/copy';
import { publicCustodyLines, publicCustodyOf, unnamedCustodyOf } from '../veilcore/custody';
import { NameCheckText } from '../components/NameCheckText';
import { rich, useT } from '../i18n/app';
import { enT, forKind, type RecordKind, type Translator } from '../i18n/translate';
import { networkWords } from '../i18n/network-words';
import { batchIdWords } from '../veilcore/batch-id-rule';
import { isExampleId, looksLikeRecordId } from '../veilcore/record-id-form';

const API = import.meta.env.VITE_API_BASE ?? '';
/** The mark for a date checked on a test network: the warning's amber, never mainnet's gold stamp. */
const TEST_MARK = color.warn;

/**
 * A record id as the site makes them: VEIL- and 128 random bits in hex (records.ts). Only
 * an id of that shape is echoed back on the page; anything else in the address bar is
 * "this ID", so a crafted link cannot put its own words on VeilCore's page.
 */
const RECORD_ID = /^VEIL-[0-9A-F]{32}$/i;
const idText = (v: string | undefined, tr: Translator = enT): string =>
  v && RECORD_ID.test(v) ? v : tr.t('app.verify.thisId');

/**
 * The one line at the top (persona review, 17 Oct): the date in plain words, and whose word it
 * is. The heading used to say "Date stamp reported by the registry, not checked here" with
 * the date mid-paragraph. "Check it yourself" opens the steps to look the transaction up.
 */
const DateSummary: React.FC<{
  at: string | number;
  checked: boolean;
  network: string;
  anchor: { txHash?: string; contractAddress?: string };
  root: string;
}> = ({ at, checked, network, anchor, root }) => {
  const tr = useT();
  const { t } = tr;
  const [open, setOpen] = useState(false);
  const explorer = explorerFor(network);
  const test = isTestNetwork(network) ? t('app.plant.date.testNote') : '';
  return (
    <Box sx={{ mb: 2 }} data-date-summary={checked ? 'checked' : 'reported'}>
      <Typography variant="body1" sx={{ fontWeight: 700 }}>
        {checked
          ? t('app.verify.summary.checked', { date: fmt(at), test }) +
            (READS_THROUGH_RELAY ? ` ${t('app.verify.who.viaRelay')}` : '')
          : t('app.verify.summary.reported', { date: fmt(at), test })}{' '}
        <Link
          component="button"
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          sx={{ verticalAlign: 'baseline', fontWeight: 700 }}
        >
          {t('app.verify.summary.yourself')}
        </Link>
      </Typography>
      <Collapse in={open}>
        <Box component="ol" sx={{ pl: 2.5, my: 1, '& li': { mb: 0.5 } }} data-check-yourself="">
          <Typography component="li" variant="body2">
            {explorer
              ? t('app.verify.self.explorer', { network: networkWords(network, tr), url: explorer })
              : t('app.verify.self.anyExplorer', { network: networkWords(network, tr) })}
          </Typography>
          {anchor.txHash && (
            <Typography component="li" variant="body2" sx={{ overflowWrap: 'anywhere' }}>
              {t('app.verify.self.tx', { tx: anchor.txHash })}
            </Typography>
          )}
          <Typography component="li" variant="body2" sx={{ overflowWrap: 'anywhere' }}>
            {t('app.verify.self.contract', { contract: anchor.contractAddress ?? t('app.verify.self.noContract') })}
          </Typography>
          <Typography component="li" variant="body2" sx={{ overflowWrap: 'anywhere' }}>
            {t('app.verify.self.root', { root })}
          </Typography>
        </Box>
      </Collapse>
    </Box>
  );
};

type VerifyResult = {
  found: boolean;
  /** Its holder deleted it (registry tombstones): said so, never "not found". */
  deleted?: boolean;
  /** From a registry before 4 Dec 2026: when it was deleted, to the minute. */
  deletedAt?: string;
  /** Unused: a registry that was never deployed sent the day this way. Read as the day. */
  deletedAtPrecision?: string;
  /** From a current registry: the day it was deleted (YYYY-MM-DD), instead of deletedAt. */
  deletedOn?: string;
  /** For a deleted record: whether its anchor landed before or after the deletion. */
  anchoredRelativeToDeletion?: string;
  id?: string;
  cultivar?: string;
  /** The name's salted code (round 6, CONTRACT.md #33): checks the name in a link with its salt. */
  nameCode?: string;
  /** Who bred it, as the holder wrote it, when the holder shared it (`bred-by`, persona review). */
  bredBy?: string;
  recordFingerprint?: string;
  /** The holder saved a lab report fingerprint themselves. Not a lab's confirmation. */
  dnaPairedByHolder?: boolean;
  /**
   * Granted keys whose holder-written values the registry won't answer yet: the record
   * changed since they were sent. `dna` here (and in `disclosed`) means the lab status is
   * shared but which report is saved is not known now.
   */
  staleGrant?: unknown[];
  /**
   * Older field. From a current registry it means attestedByVettedLab; from an older one
   * it meant any valid signature, so it is never read as "a lab" on its own.
   */
  attested?: boolean;
  /** A valid, unretracted signed attestation exists. Says nothing about who signed. */
  signedAttestation?: boolean;
  /** One of them is from a key the registry operator has checked. */
  attestedByVettedLab?: boolean;
  /** The record's fingerprint is in a batch whose root is anchored on a ledger. */
  anchored?: boolean;
  /** Where the batch root was anchored, when it was. The network says whether it is a test one. */
  anchor?: { network?: string; txHash?: string; contractAddress?: string } | null;
  /** The holder's own statement of when it was logged. The app stores it as epoch ms. */
  loggedAtClaimedByHolder?: string | number | null;
  /** When the registry first received the record. The registry's word, not a ledger's. */
  registryFirstSeen?: string | null;
  /**
   * How precise registryFirstSeen is (security review S1, 3 Dec 2026): 'day' unless the holder
   * shows when it was sealed. Absent from an older registry: the exact time, shown as before.
   */
  registryFirstSeenPrecision?: 'day' | 'minute';
  /** The facts the holder granted, in the registry's older names. Always sent by a current registry. */
  disclosed?: string[];
  /** Keys the link asked for that the holder has not granted (older names). */
  notGranted?: string[];
  priorPossession?: boolean;
  sealedAt?: number | string;
  /** null when the endpoint did not check descent — not the same as false. */
  lineageIntact?: boolean | null;
  lineageNote?: string;
  /** Keys the caller asked for that the server declines to answer. */
  unavailable?: string[];
  unavailableReason?: string;
  parents?: string[];
  breedingMethod?: string | null;
  /** The registry's report that the record names its own key (key-binding.ts). */
  keyBound?: boolean;
  /**
   * The saved lab report's pairing fingerprint (commitment.ts pairingFingerprintOfSha), when
   * the holder shares whether one is saved and the registry sends it. Not the file's SHA-256.
   */
  dnaPairingFingerprint?: string | null;
  /** The saved lab report file's SHA-256, from a registry before round 5 (never sent since). */
  dnaFileSha256?: string | null;
  /**
   * The saved DNA report, bound (round 5, CONTRACT.md #29): H(dnapair, the file's SHA-256, the
   * record's identity, its pairing salt). Checkable only with the salt from the holder's link.
   */
  dnaPairBinding?: string | null;
  /**
   * Per lab receipt linked to the holder's deliveries, under the same grant: whether it covers
   * the sample details and where they differ (custody.ts publicCustodyOf). Never the details.
   */
  custody?: unknown;
  /**
   * The lab signatures the holder chose to show on this link (8 Nov 2026): the registry keeps
   * every lab report and receipt private otherwise. Served whole; verified here like the open
   * list (attesters.ts sharedAttestationsOf).
   */
  sharedAttestations?: unknown;
  /** `animal` for a record sealed under the animal profile (absent: a plant). */
  subjectKind?: string;
  /** An animal's sire and dam, under the parent-names grant. */
  sire?: { name: string; individualId: string };
  dam?: { name: string; individualId: string };
  /** An animal's individual ID and its scheme, under the individual-id grant. */
  individualId?: string;
  idScheme?: string;
  /** A strain's parent strains, under the parent-names grant: name and deposit number. */
  parentStrains?: unknown[];
};

/** A strain's parent strains as the registry sends them, keeping only well-formed ones (at most two). */
const parentStrainsOf = (v: unknown[] | undefined): { name: string; deposit: string }[] =>
  (v ?? [])
    .filter(
      (p): p is { name: string; deposit: string } =>
        typeof p === 'object' &&
        p !== null &&
        typeof (p as Record<string, unknown>).name === 'string' &&
        typeof (p as Record<string, unknown>).deposit === 'string',
    )
    .slice(0, 2)
    .map((p) => ({ name: p.name, deposit: p.deposit }));

/** A sire or dam as the registry sends it: a name and an individual ID, both text. */
const isParentLine = (x: unknown): boolean =>
  x === undefined ||
  (typeof x === 'object' &&
    x !== null &&
    !Array.isArray(x) &&
    typeof (x as Record<string, unknown>).name === 'string' &&
    typeof (x as Record<string, unknown>).individualId === 'string');

/** Whether a deleted record's link carries its own proof code (the registry still reports it). */
const deletedBound = (fp: string | null, storedFp?: string | null): boolean => !!fp && !!storedFp && fp === storedFp;

type DeletedDate = {
  anchor: AnchorState | undefined;
  network: string;
  /** The registry's report of its anchor: from its proof when looked up, else from the registry's answer. */
  reported: ReportedAnchor;
};

/** The registry's anchor as the check page reads it: only well-formed text fields. */
const reportedAnchorOf = (a: { network?: unknown; contractAddress?: unknown } | null | undefined): ReportedAnchor =>
  a
    ? {
        ...(typeof a.network === 'string' ? { network: a.network } : {}),
        ...(typeof a.contractAddress === 'string' ? { contractAddress: a.contractAddress } : {}),
      }
    : undefined;

/**
 * A deleted record's date, looked up by its proof code only when the link carries it. `registry`
 * is the registry's own report of its anchor (its answer for the deleted record), used for the
 * contract it names when there is no proof to read it from.
 */
export const useDeletedRecordDate = (
  fp: string | null,
  storedFp?: string | null,
  registry?: { network?: string; contractAddress?: string } | null,
): DeletedDate => {
  const { proof, anchor } = useRecordDate(deletedBound(fp, storedFp) ? (fp ?? undefined) : undefined, {
    checker: true,
  });
  const fromProof = proof !== 'checking' && proof.status === 'anchor-reported' ? proof.proof.anchor : undefined;
  const network = fromProof?.network ?? '';
  return { anchor, network, reported: reportedAnchorOf(fromProof ?? registry) };
};

/**
 * The "Make a record, free" box at the foot of the check page, unless the page is loading or
 * ANY date it shows (the record's, or a deleted record's) is from a contract VeilCore is still
 * testing (version 2 on mainnet, docs/contract-v2.md 7 condition 5). Fails closed with
 * dateStillTesting: any contract but version 1, by this browser's check, or by the registry's
 * report when no indexer answered. Its caution takes this invitation's place within the check
 * page's word budget.
 */
export const CheckPageInvite: React.FC<{
  loading: boolean;
  dates: readonly {
    readonly check: AnchorState | undefined;
    readonly network: string;
    readonly reported?: ReportedAnchor;
  }[];
}> = ({ loading, dates }) =>
  loading || dates.some((d) => dateStillTesting(d.check, d.network, d.reported)) ? null : <MakeYourOwn />;

/**
 * A record its holder deleted. Its date is checked on Midnight here only when the link carries
 * the record's own proof code (the registry still reports it); otherwise it is the registry's
 * word. Whether it was dated before or after the deletion is said only when known.
 */
export const DeletedRecord: React.FC<{
  id: string;
  deletedAt?: string;
  deletedAtPrecision?: string;
  anchored: boolean;
  relative?: string;
  fp: string | null;
  storedFp?: string | null;
  /**
   * Its date, looked up by the page (deletedRecordDate) so the page's "Make a record" box sees
   * the same date this card shows.
   */
  date: DeletedDate;
}> = ({ id, deletedAt, deletedAtPrecision, anchored, relative, fp, storedFp, date }) => {
  const tr = useT();
  const { t } = tr;
  const bound = deletedBound(fp, storedFp);
  const { anchor, network, reported } = date;
  const checked = bound && anchor !== undefined && anchor !== 'checking' && anchor.status === 'checked' ? anchor : null;
  const deletedMs = deletedAt ? Date.parse(deletedAt) : NaN;
  const key = deletedDateKey({
    checkedBlockTime: checked?.blockTime,
    anchored,
    relative,
    deletedAt,
    deletedAtPrecision,
  });
  const dated = checked ? t(key, { block: String(checked.blockHeight), date: utcStamp(checked.blockTime) }) : t(key);
  return (
    <Paper sx={{ p: 4, textAlign: 'center' }} data-deleted-record="" data-deleted-bound={bound ? 'yes' : 'no'}>
      <Typography variant="h6" component="h1" sx={{ mb: 1, overflowWrap: 'anywhere' }}>
        {t('app.verify.deleted.title', { id })}
      </Typography>
      {deletedAt && !Number.isNaN(deletedMs) && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {/* The day only, as the registry now gives it; an older registry's minute as before. */}
          {t('app.verify.deleted.when', {
            date: deletedAtPrecision === 'day' ? utcDate(deletedAt) : utcStamp(deletedAt),
          })}
        </Typography>
      )}
      <Typography variant="body2" color="text.secondary">
        {dated}
      </Typography>
      {/* Its date from a contract still in testing (version 2 on mainnet): the line, as a warning.
        Unchecked here, the contract the registry's report names decides. */}
      <V2Caution
        check={checked ?? undefined}
        network={network}
        reported={reported}
        tr={tr}
        sx={{ mt: 2, textAlign: 'left' }}
      />
    </Paper>
  );
};

/** The registry's first-seen date as precise as it was given: a day is never printed as midnight. */
const firstSeenDate = (r: VerifyResult): string =>
  r.registryFirstSeen
    ? r.registryFirstSeenPrecision === 'day'
      ? utcDate(r.registryFirstSeen)
      : fmt(r.registryFirstSeen)
    : '';

/**
 * The fields this page reads. Anything absent renders as not disclosed, which is
 * the same as the holder choosing not to show it, so only `found` has to be there.
 */
const isVerifyResult = (v: unknown): v is VerifyResult => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const r = v as Record<string, unknown>;
  if (typeof r.found !== 'boolean') return false;
  const str = (x: unknown) => x === undefined || x === null || typeof x === 'string';
  const num = (x: unknown) => x === undefined || typeof x === 'number';
  const bool = (x: unknown) => x === undefined || typeof x === 'boolean';
  return (
    str(r.id) &&
    str(r.cultivar) &&
    str(r.nameCode) &&
    str(r.recordFingerprint) &&
    str(r.breedingMethod) &&
    bool(r.dnaPairedByHolder) &&
    bool(r.attested) &&
    bool(r.signedAttestation) &&
    bool(r.attestedByVettedLab) &&
    bool(r.anchored) &&
    bool(r.priorPossession) &&
    // The app writes loggedAt as a number, so the registry echoes a number. Accepting
    // only a string made this guard reject every record the app had made, and the page
    // said "No record found" for a record that exists.
    (str(r.loggedAtClaimedByHolder) || num(r.loggedAtClaimedByHolder)) &&
    str(r.registryFirstSeen) &&
    (r.registryFirstSeenPrecision === undefined ||
      r.registryFirstSeenPrecision === 'day' ||
      r.registryFirstSeenPrecision === 'minute') &&
    // null is a valid answer here and means "not checked". Requiring a boolean made
    // the guard reject a well-formed response, and the page then reported no record
    // for a record that exists.
    (r.lineageIntact === null || bool(r.lineageIntact)) &&
    (r.sealedAt === undefined || typeof r.sealedAt === 'number' || typeof r.sealedAt === 'string') &&
    (r.disclosed === undefined || Array.isArray(r.disclosed)) &&
    (r.parents === undefined || Array.isArray(r.parents)) &&
    (r.parentStrains === undefined || Array.isArray(r.parentStrains)) &&
    (r.unavailable === undefined || Array.isArray(r.unavailable)) &&
    (r.notGranted === undefined || Array.isArray(r.notGranted)) &&
    (r.staleGrant === undefined || Array.isArray(r.staleGrant)) &&
    (r.anchor === undefined || r.anchor === null || (typeof r.anchor === 'object' && !Array.isArray(r.anchor))) &&
    str(r.lineageNote) &&
    str(r.unavailableReason) &&
    bool(r.keyBound) &&
    str(r.dnaPairingFingerprint) &&
    str(r.dnaFileSha256) &&
    str(r.dnaPairBinding) &&
    str(r.subjectKind) &&
    str(r.individualId) &&
    str(r.idScheme) &&
    isParentLine(r.sire) &&
    isParentLine(r.dam) &&
    bool(r.deleted) &&
    str(r.deletedAt) &&
    str(r.deletedAtPrecision) &&
    str(r.deletedOn) &&
    str(r.anchoredRelativeToDeletion)
  );
};

/**
 * The facts the holder shared, in the registry's older names. A current registry always
 * sends `disclosed`. An older one, which answered everything when the link had no
 * ?show=, did not; for it the shared set is read from which granted fields are present,
 * so a missing field is still "not shared" and never "no".
 */
const sharedOf = (r: VerifyResult): string[] => {
  const names = new Set((r.disclosed ?? []).filter((k): k is string => typeof k === 'string'));
  if (r.disclosed === undefined) {
    if (r.priorPossession !== undefined) names.add('own');
    if (r.dnaPairedByHolder !== undefined) names.add('dna');
    if (r.lineageIntact !== undefined || r.lineageNote !== undefined) names.add('lineage');
    if (r.sealedAt !== undefined) names.add('sealed');
    if (r.parents !== undefined) names.add('parents');
    if (r.breedingMethod !== undefined) names.add('method');
  }
  return DISCLOSURE_FIELDS.map((f) => LEGACY_NAME[f.key]).filter((k) => names.has(k));
};

/** Most signatures given a line each; the rest are counted. */
const SIGNATURE_LINES = 5;

/**
 * What a signature is, in plain words (its type is the signer's own statement). The footer's
 * count (verify-link.ts checkedSummary) reads the English; the lines show the visitor's language.
 */
export const signatureKind = (a: ResolvedAttestation, tr: Translator = enT): string =>
  a.type === 'chain-of-custody'
    ? tr.t('app.verify.kindReceipt')
    : a.type === 'laboratory-report'
      ? // Since round 6 a lab signs a code bound to the record (lab-doc.ts), not the file's
        // SHA-256: nothing about the file is printed for it.
        isBoundLabDocument(a)
        ? tr.t('app.verify.kindReportBound')
        : tr.t('app.verify.kindReport', { sha: `${a.documentHash.slice(0, 8)}…${a.documentHash.slice(-6)}` })
      : tr.t('app.verify.kindStatement');

const labelsOf = (keys: readonly unknown[], tr: Translator): string =>
  keys
    .map((k) => (typeof k === 'string' ? toDisclosureKey(k) : undefined))
    .map((k, i) => (k ? labelOf(k, tr) : String(keys[i])))
    .join(tr.t('app.prove.share.semicolon'));

export const VerifyPage: React.FC = () => {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  // What joins the record to its on-chain activity is read from the fragment, which never
  // reaches a server; an old link's query string too (round 4, F7).
  const linked = (name: string): string | null => linkParam(name, location.search, location.hash);
  // An old link carrying them in the query string: they move into the fragment at once, so a
  // reload or a copy of this address no longer sends them to VeilCore's web host.
  useEffect(() => {
    const next = movedToFragment(location.search, location.hash);
    if (next) void navigate({ pathname: location.pathname, ...next }, { replace: true });
  }, [location.pathname, location.search, location.hash, navigate]);
  const show = params.get('show');
  // The fingerprint the link was made for. It is not sent to the registry: it is what
  // the registry's answer is checked against.
  const fp = params.get('fp');

  const [result, setResult] = useState<VerifyResult | null>(null);
  const [loading, setLoading] = useState(true);
  // No answer from the registry, or not one this page can read: "couldn't check", never "no record".
  const [unreachable, setUnreachable] = useState(false);
  // "Try again" asks once more.
  const [attempt, setAttempt] = useState(0);
  const [proof, setProof] = useState<ProofState | 'checking'>('checking');
  const [atts, setAtts] = useState<ResolvedAttestation[] | null>(null);
  // A DNA report file the visitor chose to check against the record (round 5): read here only.
  const [chosenFile, setChosenFile] = useState<{ name: string; sha: string } | 'reading' | 'too-big' | null>(null);
  // An animal record's page says "animal" where a plant's says "plant" (translate.ts forKind).
  const tr = forKind(useT(), result?.subjectKind === 'animal' ? 'animal' : 'plant');
  // What the record is about, for the fixed line under the answer (DatedNotOrigin.tsx).
  const checkKind =
    result?.subjectKind === 'animal' || result?.subjectKind === 'strain' || result?.subjectKind === 'document'
      ? result.subjectKind
      : 'plant';
  // The words for the prove and license panels: a strain's too, not only an animal's.
  const recordKind: RecordKind = checkKind === 'animal' || checkKind === 'strain' ? checkKind : 'plant';
  const { t, tp } = tr;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setUnreachable(false);
    // Something that can't be a record ID ("abc"): no record, said at once, and nothing is sent
    // to the registry (site audit, 30 Nov 2026; record-id-form.ts says which forms are kept).
    // The example's own name, as its page shows it: its page, not a look-up.
    if (isExampleId(id)) {
      void navigate('/verify/example', { replace: true });
      return;
    }
    if (!looksLikeRecordId(id)) {
      setResult({ found: false });
      setLoading(false);
      return;
    }
    // ?show= is passed on so a link made to show less still shows less. It cannot add
    // anything: the registry answers only what the holder granted.
    const url = `${API}/verify/${encodeURIComponent(id)}${show !== null ? `?show=${encodeURIComponent(show)}` : ''}`;
    fetch(url)
      .then((r): Promise<unknown> => r.json())
      .then(async (data) => {
        // A saved lab report is matched through its binding, and a pairing saved before the
        // file's SHA-256 was kept through its pairing fingerprint, which the `commit` circuit
        // computes (publicReportLine): loaded only for such a record.
        if (isVerifyResult(data) && (data.dnaPairingFingerprint || data.dnaPairBinding)) await loadFingerprintCircuit();
        if (!cancelled) {
          // A shareable link is opened by someone who has no other way to check what
          // they are being shown. A body that is not a verdict is never rendered with blank
          // fields, because a page that looks like a verification and is not one is worse than
          // an error; and it isn't called "no record" either (easy-mode review, 19 Nov): this
          // page couldn't check, and says so.
          setResult(isVerifyResult(data) ? data : null);
          setUnreachable(!isVerifyResult(data));
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResult(null);
          setUnreachable(true);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id, show, attempt, navigate]);

  // The two things this page can check for itself. With a fingerprint in the link they
  // are checked against it (and the registry must report the same one); an old link is
  // checked against the registry's value and shown as its report; on a mismatch nothing
  // is checked.
  const binding = bindingOf(linkFingerprint(fp), result?.found ? result.recordFingerprint : undefined);
  const bound = binding.kind === 'bound';
  const fingerprint = binding.kind === 'mismatch' ? undefined : binding.fingerprint;
  // The signatures the holder chose to show (8 Nov 2026), as the registry sent them.
  const sharedRows = result?.found ? result.sharedAttestations : undefined;
  useEffect(() => {
    let live = true;
    setProof('checking');
    setAtts(null);
    if (!fingerprint) {
      setProof({ status: 'none' });
      setAtts([]);
      return;
    }
    void proofFor(fingerprint).then((p) => live && setProof(p));
    // The open list, and the lab signatures the holder chose to show here: the registry keeps
    // every other lab signature private. Both are verified here and kept only when about this
    // record, then read as one list by every line below.
    void Promise.all([attestationsFor(fingerprint), sharedAttestationsOf(sharedRows, fingerprint)]).then(
      ([open, shared]) => live && setAtts(mergeAttestations(open, shared)),
    );
    return () => {
      live = false;
    };
  }, [fingerprint, sharedRows]);

  // Once the inclusion proof leads to a batch root and the registry names the transaction
  // that wrote it, this browser looks that transaction up on Midnight itself: it must be
  // VeilCore's date stamp call, at the contract this build pins, and have written exactly
  // this root. Its block gives the date. Until then, or if no indexer answers, the date is
  // the registry's report and is worded that way. The same look-up the plant page uses
  // (chain/anchor-lookup.ts), so the two never disagree. Undefined until the inclusion
  // proof names a transaction to look up.
  const anchor = useAnchorCheck(proof);
  // A deleted record's own date, which its card shows (DeletedRecord): the page's "Make a
  // record" box is kept from beside it too when it is still in testing.
  const deletedDate = useDeletedRecordDate(
    !result?.found && result?.deleted ? fp : null,
    result?.recordFingerprint,
    !result?.found && result?.deleted ? result.anchor : null,
  );
  // The batch's Bitcoin stamp: the registry's word until the visitor asks this browser to
  // check it (useBitcoinCheck.ts; docs/bitcoin-header-check.md).
  const bitcoin = useBitcoinCheck(proof);
  // The record's own timestamps, in seconds (veilcore/instant-stamp.ts): each token checked here
  // against the proof code before it is shown.
  const instant = useInstantStamp(fingerprint);
  const instantStamped = instant?.status === 'stamped' ? instant.tokens : [];
  // Which date to rely on (veilcore/date-rule.ts; RSA review, 29 Nov 2026): the Midnight or
  // Bitcoin date. A record's own timestamp more than 24 hours before the earliest of them
  // disagrees with it: it leads nothing, and the checks list says the dates disagree and which to
  // rely on, never that the token is forged (a batch can reach Midnight or Bitcoin days late).
  // Ranked against the dates this page checked itself; the registry's report only when it checked
  // none (checkPageLedger: a registry that lied can't lower a checked date and hide a conflict).
  const instantRule = dateRule(
    checkPageLedger({
      checkedMidnight:
        anchor !== undefined && anchor !== 'checking' && anchor.status === 'checked' ? anchor.blockTime : undefined,
      checkedBitcoinSeconds: bitcoin.row?.state === 'linked' ? bitcoin.row.time : undefined,
      reportedMidnight:
        proof !== 'checking' && proof.status === 'anchor-reported' ? proof.proof.anchor?.anchoredAt : undefined,
    }),
    instantStamped.map((x) => x.at),
  );
  const instantTokens = instantStamped.map((x, i) => (instantRule.conflicts[i] ? { ...x, conflict: true } : x));

  // A tick (and the stamp) only for a check against the link's own fingerprint.
  const checked = bound && proof !== 'checking' && proof.status !== 'none';
  // Before the link's fingerprint is known to match, say whose fingerprint was used.
  const forWhom = bound ? '' : t('app.verify.forWhom');
  const reportedNetwork =
    proof !== 'checking' && proof.status === 'anchor-reported'
      ? proof.proof.anchor?.network
      : typeof result?.anchor?.network === 'string'
        ? result.anchor.network
        : undefined;
  // The registry's report of the anchor, from the same place as its network: for a date no
  // indexer confirmed, the contract it names decides whether the date is still in testing.
  const reportedAnchor = reportedAnchorOf(
    proof !== 'checking' && proof.status === 'anchor-reported' ? proof.proof.anchor : result?.anchor,
  );
  const signed = (atts ?? []).filter(countsAsSigned);
  // Round 2 of the 15 Oct review: the check page used to drop a seal mismatch the breeder's
  // own page showed. The registry's report of each receipt's sample details, by receipt.
  const publicCustody = publicCustodyOf(result?.custody);
  // Custody lines that name no receipt (8 Nov 2026): the holder didn't show that receipt, so
  // the line is said without the lab.
  const unnamedCustody = unnamedCustodyOf(result?.custody);
  // Round 5: what each signature is, said on its own line and counted the same way in the
  // footer: a lab's receipt, a lab report, or some other signed statement.
  const withdrawnLine = withdrawnSignaturesLine(atts ?? [], tr);
  const badSigs = (atts ?? []).filter(failedSignature).length;
  // Lab report signatures made before round 6, which the registry shows only to the breeder and
  // the lab (CONTRACT.md #34): said, with their dates, as the registry's report.
  const withheld = withheldLabReports(atts ?? []);
  // How someone who disagrees can check this: only what this record has (evidence-layers.ts).
  const layers = evidenceLayers(
    {
      bitcoin: !!bitcoin.row,
      timestamp: instantTokens.length > 0,
      midnight: proof !== 'checking' && proof.status === 'anchor-reported',
      path: proof !== 'checking' && proof.status !== 'none',
      signatures: signed.length > 0,
      keyBound: result?.keyBound === true,
    },
    tr,
  );
  // Round 6: which file is saved comes from the registry as it is now; the link's `rs` is
  // only a hint from when the link was made (saved-report.ts publicReportLine).
  // The lab status is shared but the holder's pairing values are stale (the registry left
  // them out): say it is not known yet, never "no report saved".
  // The DNA report's pairing salt from the link (round 5), with the link's own proof code, the
  // identity the binding names (only once the registry reports the same one), and a file the
  // visitor chose.
  const linkDna = dnaLinkValues(linked(DNA_SALT_PARAM), bound ? binding.fingerprint : null);
  const labReport = pairingPending(result)
    ? pendingReportLine(tr)
    : publicReportLine(
        {
          paired: result?.dnaPairedByHolder,
          linkSha: linked('rs'),
          binding: result?.dnaPairBinding,
          linkDna,
          chosenSha: chosenFile && typeof chosenFile === 'object' ? chosenFile.sha : null,
          labSalt: labSaltFromLink(location.hash),
          atts: atts ?? [],
          bound,
        },
        tr,
      );
  const chosenResult = 'chosen' in labReport ? labReport.chosen : undefined;
  const chooseFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_FINGERPRINT_BYTES) return setChosenFile('too-big');
    setChosenFile('reading');
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    const sha = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    setChosenFile({ name: file.name, sha });
  };
  // A verified signature against the link's own fingerprint is a check this browser made;
  // whether its name was matched is said in words on its line (round 5).
  const ticked = checked || (bound && signed.length > 0);
  // The seal: only when this page checked the record into its batch against the link's own
  // fingerprint AND found that batch root's anchor on Midnight itself. The inclusion proof
  // alone is not enough: its root could be anything until its anchor is looked up.
  const anchorCheckedOnChain = anchorConfirmed(anchor);
  // The line under the registry's report: checking, ✓, ⊗, or ○ when no indexer answered.
  // Nothing extra when this build reads no indexer for that network: the report says so.
  const reportedAt =
    proof !== 'checking' && proof.status === 'anchor-reported' ? proof.proof.anchor?.anchoredAt : undefined;
  const anchorText =
    anchor === undefined
      ? undefined
      : anchorLine(anchor, { network: reportedNetwork ?? NETWORK, bound, reportedAt }, tr);
  const anchorLooked = anchorText !== undefined;
  const v2Dated = v2CautionWords(anchor, reportedNetwork ?? NETWORK, tr) !== undefined;
  const seal = checked && anchorCheckedOnChain;
  // A date checked on a test network is practice data: its own amber mark and a PRACTICE
  // stamp, never mainnet's gold DATED stamp.
  const testSeal = seal && isTestNetwork(reportedNetwork ?? NETWORK);
  // The stamp (stampStateFor): gold DATED only for a date that is neither practice nor from a
  // contract still in testing (version 2 on mainnet: TESTING, in the warning colour).
  const stampState = stampStateFor(anchor, reportedNetwork ?? NETWORK) ?? 'dated';
  const plainSeal = seal && stampState === 'dated';
  const sealColor = plainSeal ? color.text : TEST_MARK;
  const sealedAt =
    seal && anchor !== undefined && anchor !== 'checking' && anchor.status === 'checked' ? anchor.blockTime : undefined;
  // The name (round 6): the one the holder published wins (or a record saved before names
  // were sealed); else the link's, checked against the record's name code with the link's salt.
  const nameCheck = nameCheckOf({
    linkName: nameFromLink(location.hash),
    linkSalt: nameSaltFromLink(location.hash),
    nameCode: result?.nameCode,
    proofCode: result?.recordFingerprint,
    published: result?.cultivar,
  });
  const name = nameCheck.state === 'none' ? undefined : displayName(nameCheck.name);

  // Its own timestamp leads the card until its batch has a Midnight date.
  const instantLeads = showsInstantHeadline({
    fingerprint: !!result?.recordFingerprint,
    bound,
    tokens: instantTokens.length,
    disagree: instant?.status === 'stamped' && instant.disagree,
    conflict: instantRule.conflict,
    anchorReported: proof !== 'checking' && proof.status === 'anchor-reported',
  });
  // The one line at the top (verdict.ts): never kinder than the checks under it.
  const noneVerified =
    atts !== null &&
    signed.length === 0 &&
    withheld.length === 0 &&
    (result?.signedAttestation === true || result?.attestedByVettedLab === true || result?.attested === true);
  // Everything on this page that didn't pass: a signature, the link's name (or a different name
  // beside the published one), the saved DNA report (its signature withdrawn or replaced, or a
  // chosen file that differs). A withdrawn signature is said on its own (review of PR #140).
  const { failed: someFailed, withdrawn } = checkProblems({
    badSignatures: badSigs,
    noneVerified,
    nameState: nameCheck.state,
    nameConflict: nameCheck.state === 'published' && !!nameCheck.conflict,
    savedReport: labReport.status,
    withdrawnSignatures: withdrawnLine !== null,
  });
  const verdict =
    result?.found && binding.kind !== 'mismatch'
      ? recordVerdict({
          sealed: !!result.recordFingerprint,
          bound,
          proof,
          anchor,
          signaturesChecking: atts === null,
          failed: someFailed,
          withdrawn,
          anchoredReported: result.anchored === true,
          testNetwork: isTestNetwork(reportedNetwork ?? NETWORK),
          stillTesting: v2Dated,
          reportedAt,
          ...(instantLeads ? { timestampedAt: instantTokens[0].at } : {}),
        })
      : undefined;
  // "See the checks": closed for a new record, open by itself when a check failed or the link
  // can't be checked against its own proof code, so a failure is never folded away.
  // The visitor's own choice wins once made; until then the fold follows mustOpen as the page
  // learns more, and a new record starts from its own mustOpen (review of PR #140).
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  useEffect(() => setUserOpen(null), [id]);
  const mustOpen =
    someFailed || withdrawn || anchorCheckFailed(anchor) || (!!result?.found && !!result.recordFingerprint && !bound);
  const checksOpen = userOpen ?? mustOpen;
  const setChecksOpen = (f: (v: boolean) => boolean) => setUserOpen(f(checksOpen));

  // No record found, or no answer: there is no date on the page, so no "a date like this for
  // your own records" under it (site audit, 30 Nov 2026). A deleted record can still show one.
  // A link whose proof code is not the record's shows no date either (review of PR #274).
  const noDateToShow =
    unreachable || (!result?.found && !result?.deleted) || (!!result?.found && binding.kind === 'mismatch');

  return (
    <Box sx={{ bgcolor: 'background.default' }}>
      {/* IDs, fingerprints and hashes are long unbroken strings: they wrap, the page never scrolls sideways. */}
      <Container component="main" maxWidth="sm" sx={{ py: { xs: 5, md: 8 }, overflowWrap: 'anywhere' }}>
        {/* The answer first, before anything else (easy-mode review, 19 Nov): while loading, the
            spinner; a record that can't be shown, its own card (it is the answer); a record, the
            one plain line, then what a date doesn't show, then the record. */}
        {loading ? (
          <Paper sx={{ p: 6, textAlign: 'center' }}>
            <CircularProgress size={28} sx={{ color: color.text }} aria-label={t('app.verify.checkingRecord')} />
          </Paper>
        ) : unreachable ? (
          // No answer, or not one this page can read: said as that, never as "no record".
          <Paper sx={{ p: 4, textAlign: 'center' }} data-verify-unreachable="">
            <Typography variant="h6" component="h1" sx={{ mb: 1 }}>
              {t('app.verify.unreachable.title')}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {t('app.verify.unreachable.text')}
            </Typography>
            <Button variant="outlined" onClick={() => setAttempt((n) => n + 1)} sx={{ minHeight: 44 }}>
              {t('app.verify.unreachable.retry')}
            </Button>
          </Paper>
        ) : !result?.found && result?.deleted ? (
          <DeletedRecord
            id={idText(id, tr)}
            {...deletedWhen(result)}
            anchored={!!result.anchored}
            relative={result.anchoredRelativeToDeletion}
            fp={fp}
            storedFp={result.recordFingerprint}
            date={deletedDate}
          />
        ) : !result?.found ? (
          <Paper sx={{ p: 4, textAlign: 'center' }} data-verify-not-found="">
            <Typography variant="h6" component="h1" sx={{ mb: 1, overflowWrap: 'anywhere' }}>
              {t('app.verify.notFound', { id: idText(id, tr) })}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t('app.verify.notFoundText')}
            </Typography>
            {/* A way forward (easy-mode review, 19 Nov): ask the sender again, or try another. */}
            <Typography variant="body2" sx={{ mt: 1.5, fontWeight: 600 }}>
              {t('app.verify.notFoundAsk')}
            </Typography>
            <AnotherRecord />
            <Box component={RouterLink} to="/" sx={{ ...LINK_SX, display: 'inline-block', mt: 2, py: 1 }}>
              {t('app.verify.goHome')}
            </Box>
          </Paper>
        ) : binding.kind === 'mismatch' ? (
          // The link names a record the registry does not answer for. Its answer is about
          // some other record (or none), so nothing on it is checked or shown as this one.
          <Paper sx={{ p: { xs: 3, md: 4 } }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 2 }}>
              <MismatchIcon data-checked="no" aria-hidden="true" sx={{ color: 'text.disabled', fontSize: 30 }} />
              <Typography variant="h6" component="h1" sx={{ color: 'error.main', lineHeight: 1.4 }}>
                {t('app.verify.mismatch.title')}
              </Typography>
            </Stack>
            <Alert severity="error" variant="outlined" data-mismatch="yes">
              <Typography variant="subtitle2" component="p" sx={{ mb: 0.5 }}>
                {t('app.verify.mismatch.dontRely')}
              </Typography>
              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                {t('app.verify.mismatch.text', {
                  start: binding.linked
                    ? t('app.verify.mismatch.linked', { fp: shortFingerprint(binding.linked) })
                    : t('app.verify.mismatch.invalid'),
                  reported: binding.reported
                    ? t('app.verify.mismatch.reportedFp', { fp: shortFingerprint(binding.reported) })
                    : t('app.verify.mismatch.noFp'),
                  id: idText(id, tr),
                })}
              </Typography>
            </Alert>
            <Divider sx={{ my: 2 }} />
            {/* Only a well-formed fingerprint (64 hex characters) is shown; anything else
                in the link is never echoed. */}
            {binding.linked && (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', overflowWrap: 'anywhere' }}>
                {withProofCode((fp) => t('app.verify.mismatch.inLink', { fp }), binding.linked)}
              </Typography>
            )}
            <Box sx={{ mt: 2, textAlign: 'right' }}>
              <Chip
                size="small"
                variant="outlined"
                label={t('app.verify.mismatch.chip')}
                sx={{ height: 'auto', '& .MuiChip-label': { whiteSpace: 'normal', py: 0.5 } }}
              />
            </Box>
          </Paper>
        ) : (
          <>
            {verdict && (
              <CheckVerdict tone={verdict.tone}>
                {t(verdict.key, {
                  date: verdict.date !== undefined ? tr.date(verdict.date, VERDICT_DATE) : '',
                })}
              </CheckVerdict>
            )}
            <DatedNotOrigin kind={checkKind} />
            <Paper sx={{ p: { xs: 3, md: 4 }, position: 'relative' }} data-specimen-sheet="">
              {/* Stamped only when this page found the batch root's anchor on Midnight itself
                (anchorCheckedOnChain): gold DATED on the main network, a dashed PRACTICE
                stamp on a test network. */}
              {seal && sealedAt !== undefined && (
                <DatedStamp
                  state={stampState}
                  word={t(STAMP_WORD[stampState])}
                  date={tr.date(sealedAt, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}
                  pressKey={`check:${result.id ?? ''}`}
                  size={{ xs: 72, sm: 88 }}
                  sx={{ position: 'absolute', top: { xs: -24, sm: -30 }, right: { xs: 12, sm: 20 } }}
                />
              )}
              <Stack
                direction="row"
                spacing={1.5}
                sx={{ alignItems: 'center', mb: 2, pr: seal && sealedAt !== undefined ? { xs: 7, sm: 9 } : 0 }}
              >
                {/* The mark: a dated calendar, ink on gold once dated on the main network, amber on a
                  test network, grey until then; the lines below still tick what this browser did check. */}
                {(() => {
                  const Mark = seal ? DatedIcon : NotDatedIcon;
                  return (
                    <Mark
                      aria-hidden="true"
                      data-checked={seal ? 'yes' : 'no'}
                      data-test-network={testSeal ? 'yes' : 'no'}
                      sx={{
                        color: seal ? sealColor : 'text.disabled',
                        fontSize: 30,
                        ...(plainSeal ? { bgcolor: color.accent, borderRadius: '50%', p: 0.375, fontSize: 34 } : {}),
                      }}
                    />
                  );
                })()}
                <Box>
                  <Typography
                    variant="h6"
                    component="h1"
                    sx={{ color: seal ? sealColor : 'text.primary', lineHeight: 1.4, display: 'block' }}
                  >
                    {anchorHeading(
                      verifyHeading(
                        {
                          sealed: !!result.recordFingerprint,
                          bound,
                          proof: proof === 'checking' ? 'checking' : proofStatusOf(proof),
                          ...(verdict?.key === 'app.verify.verdict.notYet'
                            ? { waiting: 'date' }
                            : verdict?.key === 'app.verify.verdict.notYetStamped'
                              ? { waiting: 'midnight' }
                              : {}),
                        },
                        tr,
                      ),
                      anchor,
                      bound,
                      reportedNetwork ?? NETWORK,
                      tr,
                    )}
                  </Typography>
                </Box>
              </Stack>

              {/* A date from contract version 2 on mainnet: the caution the evidence bundle carries
                (docs/contract-v2.md 7, condition 5), under the heading and never folded away. */}
              <V2Caution
                check={anchor}
                network={reportedNetwork ?? NETWORK}
                reported={reportedAnchor}
                tr={tr}
                sx={{ mb: 2 }}
              />

              {/* Its own timestamp, seconds after it was sealed, until its batch has a Midnight
                date (veilcore/instant-stamp.ts): the authority's time, checked here, and that the
                Midnight date follows. The checks below list each one. */}
              {/* Only against the link's own proof code (TSA-2): otherwise the proof code is the
                registry's report, and so would the line be. The checks list says it unbound. */}
              {instantLeads && (
                <Typography variant="body2" sx={{ mb: 2 }} data-instant-stamp="">
                  {instantLines(instant, false, tr)[0]}
                </Typography>
              )}

              {/* The holder's own words, labelled as such: never a heading next to the mark,
                cleaned of symbols and control characters, and capped (display-name.ts). */}
              {name && nameCheck.state === 'differs' ? (
                // Not the record's name: said first, and never shown as the holder's.
                <Alert
                  severity="error"
                  variant="outlined"
                  sx={{ mb: RECORD_ID.test(result.id ?? '') ? 0.5 : 2, overflowWrap: 'anywhere' }}
                  data-name-check="differs"
                >
                  {t('app.verify.nameDiffers', { name })}
                </Alert>
              ) : name && nameCheck.state !== 'none' ? (
                <Box sx={{ mb: RECORD_ID.test(result.id ?? '') ? 0.5 : 2 }}>
                  <Typography
                    variant="body1"
                    sx={{ overflowWrap: 'anywhere' }}
                    data-holder-name=""
                    data-name-check={nameCheck.state}
                    data-name-from={nameCheck.state === 'published' ? 'registry' : 'link'}
                  >
                    <Box component="span" sx={{ color: 'text.secondary' }}>
                      {nameCheck.state === 'published'
                        ? t('app.verify.namePublished')
                        : nameCheck.state === 'matches'
                          ? t('app.verify.nameMatches')
                          : t('app.verify.nameUnchecked')}
                    </Box>
                    {name}
                  </Typography>
                  {nameCheck.state === 'published' && nameCheck.conflict && (
                    <Alert severity="warning" variant="outlined" sx={{ mt: 1 }} data-name-conflict="">
                      {t('app.verify.nameConflict', { name: displayName(nameCheck.conflict) ?? '' })}
                    </Alert>
                  )}
                </Box>
              ) : (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mb: RECORD_ID.test(result.id ?? '') ? 0.5 : 2 }}
                  data-no-name=""
                >
                  {t('app.verify.noNameInLink')}
                </Typography>
              )}
              {RECORD_ID.test(result.id ?? '') && (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2, overflowWrap: 'anywhere' }}>
                  {t('app.verify.recordId', { id: result.id ?? '' })}
                </Typography>
              )}

              <Divider sx={{ mb: 2 }} />

              {/* What the holder shared, as the registry reports it, stays in view. The checks behind the
                answer at the top are folded under "See the checks" (easy-mode review, 19 Nov): every
                line the page showed before is there, and the fold opens by itself when a check failed
                or the link can't be checked against its own proof code. */}
              <Stack spacing={1.25}>
                <Typography variant="overline" color="text.secondary" sx={{ display: 'block' }}>
                  {t('app.verify.sharedTitle')}
                </Typography>
                <SharedFacts
                  data={{
                    disclosed: sharedOf(result),
                    anchored: result.anchored,
                    priorPossession: result.priorPossession,
                    anchorNetwork: reportedNetwork,
                    anchorCheckedOnChain,
                    dnaPairedByHolder: result.dnaPairedByHolder,
                    lineageIntact: result.lineageIntact,
                    sealedAt: result.sealedAt ?? result.loggedAtClaimedByHolder ?? undefined,
                    registryFirstSeen: result.registryFirstSeen,
                    parents: result.parents,
                    breedingMethod: result.breedingMethod,
                    name: result.cultivar ?? undefined,
                    nameInLink: nameCheck.state !== 'none' && nameCheck.state !== 'published',
                    bredBy: result.bredBy,
                    ...(result.subjectKind === 'animal'
                      ? {
                          subjectKind: 'animal',
                          ...(result.sire ? { sire: result.sire } : {}),
                          ...(result.dam ? { dam: result.dam } : {}),
                          ...(result.individualId !== undefined ? { individualId: result.individualId } : {}),
                          ...(result.idScheme !== undefined ? { idScheme: result.idScheme } : {}),
                        }
                      : result.subjectKind === 'strain'
                        ? { subjectKind: 'strain', parentStrains: parentStrainsOf(result.parentStrains) }
                        : result.subjectKind === 'document'
                          ? { subjectKind: 'document' }
                          : {}),
                    labReport,
                  }}
                />

                {/* Round 5: the saved DNA report is checked here with the file the holder sent,
                  using the pairing salt in their link; nothing leaves this browser. */}
                {sharedOf(result).includes('dna') && result.dnaPairBinding && (
                  <Box data-dna-check={linkDna ? 'ready' : 'no-salt'} sx={{ pl: 3.25 }}>
                    {linkDna ? (
                      <>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                          {t('app.verify.dnaCheck.help')}
                        </Typography>
                        <Button variant="outlined" component="label" size="small" sx={{ minHeight: 44 }}>
                          {t('app.verify.dnaCheck.button')}
                          <input
                            hidden
                            type="file"
                            data-dna-file=""
                            onChange={(e) => void chooseFile(e.target.files?.[0])}
                          />
                        </Button>
                        {chosenFile === 'reading' && (
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                            {t('app.verify.dnaCheck.reading')}
                          </Typography>
                        )}
                        {chosenFile === 'too-big' && (
                          <Typography variant="caption" color="error.main" sx={{ display: 'block', mt: 0.5 }}>
                            {t('app.verify.dnaCheck.tooBig')}
                          </Typography>
                        )}
                        {chosenFile && typeof chosenFile === 'object' && (
                          <Typography
                            variant="caption"
                            sx={{
                              display: 'block',
                              mt: 0.5,
                              color: chosenResult === 'matches' ? 'text.primary' : 'error.main',
                            }}
                            data-dna-file-result={chosenResult ?? ''}
                          >
                            {chosenResult === 'matches'
                              ? t('app.verify.dnaCheck.matches', { file: displayName(chosenFile.name) })
                              : t('app.verify.dnaCheck.differs', { file: displayName(chosenFile.name) })}
                          </Typography>
                        )}
                      </>
                    ) : (
                      <Typography variant="caption" color="text.secondary">
                        {t('app.verify.dnaCheck.noSalt')}
                      </Typography>
                    )}
                  </Box>
                )}
                {result.notGranted && result.notGranted.length > 0 && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    {t('app.verify.notGranted', { list: labelsOf(result.notGranted, tr) })}
                  </Typography>
                )}
                {result.unavailable && result.unavailable.length > 0 && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    {t('app.verify.unavailable', { list: result.unavailable.join(', ') })}
                  </Typography>
                )}
              </Stack>

              <Divider sx={{ my: 2 }} />
              <SeeTheChecks open={checksOpen} onToggle={() => setChecksOpen((v) => !v)} controls="verify-checks" />
              <Collapse in={checksOpen} id="verify-checks" data-checks={checksOpen ? 'open' : 'closed'}>
                <Box sx={{ pt: 2 }}>
                  {/* What each fact rests on, from what this page already worked out
                (who-vouches.ts): checked here, signed by a lab, the registry's report, or the
                holder's own words. */}
                  {result.recordFingerprint && proof !== 'checking' && atts !== null && (
                    <WhoVouches
                      rows={whoVouches(
                        {
                          bound,
                          proof: proofStatusOf(proof),
                          anchorConfirmed:
                            anchorCheckedOnChain && anchor !== 'checking' && anchor?.status === 'checked',
                          anchorFailed: anchorCheckFailed(anchor),
                          words:
                            nameCheck.state === 'matches'
                              ? 'matches'
                              : nameCheck.state === 'differs'
                                ? 'differs'
                                : 'unchecked',
                          testNetwork: isTestNetwork(reportedNetwork ?? NETWORK),
                          instant: instantTokens,
                          instantDisagree: instant?.status === 'stamped' && instant.disagree,
                          signers: signed.map((a) => {
                            const label = signerLabel(a, 'Signed by', undefined, tr);
                            return {
                              kind: signatureKind(a, tr),
                              who: label.who,
                              nameChecked: label.checked,
                              withdrawn: label.published?.state === 'withdrawn',
                            };
                          }),
                          max: SIGNATURE_LINES,
                          ...(bitcoin.row ? { bitcoin: bitcoin.row } : {}),
                          relay: READS_THROUGH_RELAY,
                        },
                        tr,
                      )}
                      after={
                        bitcoin.row && bitcoin.run
                          ? { bitcoin: <BitcoinCheckAction row={bitcoin.row} run={bitcoin.run} /> }
                          : undefined
                      }
                    />
                  )}

                  {/* The Midnight date in one line, and whose word it is (persona review, 17 Oct), after the
                    Bitcoin stamp and any timestamp above it: what a court trusts first comes first
                    (summit 5b item 13). */}
                  {result.recordFingerprint &&
                    proof !== 'checking' &&
                    proof.status === 'anchor-reported' &&
                    anchor !== 'checking' &&
                    anchor?.status !== 'failed' &&
                    (anchorCheckedOnChain && anchor?.status === 'checked' ? anchor.blockTime : reportedAt) !==
                      undefined && (
                      <DateSummary
                        at={
                          (anchorCheckedOnChain && anchor?.status === 'checked' ? anchor.blockTime : reportedAt) ?? ''
                        }
                        checked={anchorCheckedOnChain && anchor?.status === 'checked'}
                        network={reportedNetwork ?? NETWORK}
                        anchor={proof.proof.anchor ?? {}}
                        root={proof.proof.root}
                      />
                    )}

                  {/* How someone who disagrees can check this: what rests on tools VeilCore didn't
                    write, and what is VeilCore's own (summit 5b item 13; the judge's two layers). */}
                  {result.recordFingerprint && (
                    <Box sx={{ mb: 2 }} data-evidence-layers="">
                      <Typography variant="subtitle2" component="h2" sx={{ mb: 0.5 }}>
                        {t('app.verify.layers.title')}
                      </Typography>
                      {layers.standard && (
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }} data-layer="standard">
                          {layers.standard}
                        </Typography>
                      )}
                      <Typography variant="body2" color="text.secondary" data-layer="veilcore">
                        {layers.veilcore}
                      </Typography>
                    </Box>
                  )}

                  <Stack spacing={1.25}>
                    {/* Signers' names: said once, in the key (persona review, 17 Oct). */}
                    <FactKey anyName={signed.some((a) => !signerLabel(a, 'Signed by', undefined, tr).checked)} />
                    {!result.recordFingerprint ? (
                      <Fact ok={false}>{t('app.verify.noCommitment')}</Fact>
                    ) : bound ? (
                      <Fact ok={false}>
                        {withProofCode(
                          (fp) =>
                            t('app.verify.boundFact', {
                              fp,
                              firstSeen: result.registryFirstSeen
                                ? t('app.verify.firstStored', { date: firstSeenDate(result) })
                                : '',
                            }),
                          shortFingerprint(result.recordFingerprint),
                        )}
                      </Fact>
                    ) : (
                      <>
                        <Fact ok={false}>
                          {withProofCode(
                            (fp) =>
                              t('app.verify.unboundFact', {
                                fp,
                                firstSeen: result.registryFirstSeen
                                  ? t('app.verify.firstStored', { date: firstSeenDate(result) })
                                  : '',
                              }),
                            shortFingerprint(result.recordFingerprint),
                          )}
                        </Fact>
                        <Fact ok={false}>{t('app.verify.noFpInLink')}</Fact>
                      </>
                    )}

                    {result.recordFingerprint &&
                      (proof === 'checking' ? null : proof.status === 'none' ? (
                        <Fact ok={false}>
                          {/* The lookup failed or gave nothing usable: couldn't check, never "no date stamp yet". */}
                          {t(proofUnreachable(proof) ? 'app.verify.stampUnchecked' : 'app.verify.noStampYet')}
                        </Fact>
                      ) : (
                        <>
                          {bound ? (
                            <Fact>
                              {t('app.verify.batchBound', {
                                batch: batchIdWords(proof.proof.batchId, t('app.plant.date.batchNotGiven')),
                                root: proof.proof.root.slice(0, 16),
                              })}
                            </Fact>
                          ) : (
                            <Fact ok={false}>
                              {t('app.verify.batchUnbound', {
                                forWhom,
                                batch: batchIdWords(proof.proof.batchId, t('app.plant.date.batchNotGiven')),
                                root: proof.proof.root.slice(0, 16),
                              })}
                            </Fact>
                          )}
                          {proof.status === 'anchor-reported' ? (
                            <>
                              {/* What the registry claims, until this browser has confirmed it. */}
                              {!anchorCheckedOnChain && (
                                <Fact ok={false}>
                                  {t('app.verify.rootReported', {
                                    network: networkWords(reportedNetwork ?? NETWORK, tr),
                                    tx: proof.proof.anchor?.txHash
                                      ? t('app.verify.anchor.inTx', { tx: proof.proof.anchor.txHash })
                                      : '',
                                    date: registryDateWords(reportedAt, tr),
                                    notLooked: anchorLooked ? '' : t('app.verify.notLooked'),
                                    test: isTestNetwork(reportedNetwork ?? NETWORK) ? t('app.plant.date.testNote') : '',
                                  })}
                                </Fact>
                              )}
                              {anchorText && (
                                <Box data-anchor-check={anchor === 'checking' ? 'checking' : anchor?.status}>
                                  <Fact status={anchorText.status} testing={v2Dated}>
                                    {anchor === 'checking' ? '' : forWhom}
                                    {anchorText.text}
                                  </Fact>
                                </Box>
                              )}
                            </>
                          ) : (
                            <Fact ok={false}>{t('app.verify.batchNoStamp')}</Fact>
                          )}
                        </>
                      ))}

                    {/* The record's own timestamps: each a timestamp authority's signature on the
                  proof code, checked here; ticked only against the link's own proof code. */}
                    {result.recordFingerprint &&
                      instantTokens.map((tok, i) => (
                        <Box
                          key={`tsa-${String(i)}`}
                          data-instant-fact={tok.tsa}
                          data-instant-conflict={'conflict' in tok ? '' : undefined}
                        >
                          <Fact ok={bound && !(instant?.status === 'stamped' && instant.disagree)}>
                            {bound ? '' : forWhom}
                            {/* When the dates disagree, only what was checked: the signature, and
                              that its time is not the record's date (review of PR #259, W1). */}
                            {t('conflict' in tok ? 'app.instant.factDisagree' : 'app.instant.fact', {
                              tsa: tok.tsa,
                              time: utcSeconds(tok.at),
                            })}
                            {instant?.status === 'stamped' && instant.disagree
                              ? ` ${t('app.verify.who.tsa.disagree')}`
                              : ''}
                            {'conflict' in tok
                              ? `${t('app.common.sentenceSep')}${t('app.verify.who.tsa.ledgerDisagree')}`
                              : ''}
                          </Fact>
                        </Box>
                      ))}

                    {/* Base data: shown whatever the holder shared. Signatures are checked here;
                  who holds a key is the registry operator's word. Ticked only against the
                  link's own fingerprint. One line per signature, saying what it is. */}
                    {result.recordFingerprint && atts !== null && (
                      <>
                        {signed.slice(0, SIGNATURE_LINES).map((a) => {
                          const label = signerLabel(a, 'Signed by', undefined, tr);
                          return (
                            <Fact key={a.attestationId} status={bound ? 'checked' : 'reported'}>
                              {t('app.verify.sigLine', { forWhom, kind: signatureKind(a, tr), lead: label.lead })}
                              <NameCheckText label={label} />
                              {a.type === 'laboratory-report' && (
                                <Box
                                  component="span"
                                  sx={{ display: 'block', mt: 0.5, color: 'text.secondary' }}
                                  data-lab-sample-note=""
                                >
                                  {t('app.lr.note.sample')}
                                </Box>
                              )}
                              {a.type === 'chain-of-custody' && publicCustody.has(a.attestationId) && (
                                <Box component="span" sx={{ display: 'block', mt: 0.5 }} data-public-custody="">
                                  <Box component="span" sx={{ display: 'block', color: 'text.secondary' }}>
                                    {t('app.verify.sampleDetails')}
                                  </Box>
                                  {publicCustodyLines(publicCustody.get(a.attestationId), tr).map((l) => (
                                    <Box component="span" key={l} sx={{ display: 'block' }} data-custody-line="">
                                      {l}
                                    </Box>
                                  ))}
                                </Box>
                              )}
                            </Fact>
                          );
                        })}
                        {unnamedCustody.map((c, i) => (
                          <Fact key={`unnamed-${String(i)}`} status="reported">
                            <Box component="span" data-unnamed-custody="">
                              {t('app.verify.unnamedReceipt')}
                            </Box>
                            <Box component="span" sx={{ display: 'block', mt: 0.5 }} data-public-custody="">
                              <Box component="span" sx={{ display: 'block', color: 'text.secondary' }}>
                                {t('app.verify.sampleDetails')}
                              </Box>
                              {publicCustodyLines(c, tr).map((l) => (
                                <Box component="span" key={l} sx={{ display: 'block' }} data-custody-line="">
                                  {l}
                                </Box>
                              ))}
                            </Box>
                          </Fact>
                        ))}
                        {signed.length > SIGNATURE_LINES && (
                          <Fact status={bound ? 'checked' : 'reported'}>
                            {t('app.verify.moreSigs', { forWhom, n: signed.length - SIGNATURE_LINES })}
                          </Fact>
                        )}
                        {withheld.length > 0 && (
                          <Fact ok={false}>
                            <Box component="span" data-withheld-reports={String(withheld.length)}>
                              {tp('app.verify.withheldReports', withheld.length, {
                                dates: withheld
                                  .map((a) => `${a.issuedAt.slice(0, 10)} (UTC)`)
                                  .join(t('app.verify.sum.comma')),
                              })}{' '}
                              {t('app.verify.signerClock')}
                            </Box>
                          </Fact>
                        )}
                        {signed.length === 0 &&
                          withheld.length === 0 &&
                          (result.signedAttestation === true ||
                          result.attestedByVettedLab === true ||
                          result.attested === true ? (
                            <Fact status="failed">{t('app.verify.noneVerified')}</Fact>
                          ) : (
                            // The registry keeps lab signatures private unless the holder shows them
                            // (8 Nov 2026): "none shown", never "none signed".
                            <Fact ok={false}>
                              <Box component="span" data-none-shown="">
                                {t('app.verify.noneSigned')}
                              </Box>
                            </Fact>
                          ))}
                        {withdrawnLine && <Fact ok={false}>{withdrawnLine}</Fact>}
                        {badSigs > 0 && <Fact status="failed">{tp('app.verify.badSigs', badSigs)}</Fact>}
                      </>
                    )}
                  </Stack>

                  <Divider sx={{ my: 2 }} />
                  <Typography variant="caption" color="text.secondary">
                    {withProofCode(
                      (fp) => t('app.verify.footer', { fp }),
                      shortFingerprint(result.recordFingerprint ?? ''),
                    )}
                  </Typography>

                  <Box sx={{ mt: 2, textAlign: 'right' }}>
                    <Chip
                      size="small"
                      variant="outlined"
                      data-ticked={ticked ? 'yes' : 'no'}
                      data-anchor-checked={anchorCheckedOnChain ? 'yes' : 'no'}
                      label={anchorSummary(
                        checkedSummary(
                          {
                            bound,
                            proofChecked: proof !== 'checking' && proof.status !== 'none',
                            signaturesChecked: signed.length,
                            signatureKinds: signed.map((a) => signatureKind(a)),
                          },
                          tr,
                        ),
                        anchor,
                        tr,
                      )}
                      sx={{ height: 'auto', '& .MuiChip-label': { whiteSpace: 'normal', py: 0.5 } }}
                    />
                  </Box>
                </Box>
              </Collapse>
            </Paper>
          </>
        )}
        {/* What a date doesn't show, said under a deleted record's card too, which can show the
            record's date. Not found, no answer, or a link the registry doesn't answer for: no
            date on the page, so nothing for the line to be about (site audit, 30 Nov 2026). */}
        {!loading && !noDateToShow && !result?.found && (
          <Box sx={{ mt: 3 }}>
            <DatedNotOrigin center kind={checkKind} />
          </Box>
        )}
        {/* Real-chain builds: the holder's link may name the record's on-chain identity
            (#chain=…&anchorTx=…, in the fragment since round 4), and for a record that names
            its key, what ties the two (&ks=…&cd=…). The panel matches the key to the link's fingerprint (only when the
            registry reports the same one), then checks the proof on chain. */}
        {REAL_CHAIN && result?.found && linked('chain') && (
          <VerifierChallengePanel
            claim={{
              identity: linked('chain') ?? '',
              txId: linked('anchorTx') ?? undefined,
              keySalt: linked('ks'),
              contentHash: linked('cd'),
              fingerprint: bound ? binding.fingerprint : undefined,
              keyBound: result.keyBound === true,
            }}
            recordId={id}
            kind={recordKind}
          />
        )}
        {/* What the record's holder says about royalties on licenses from it: overdue, or revoked
            for non-payment, with a date and nothing else (veilcore/license-notices.ts). */}
        {AGREEMENTS_ON_CHAIN && result?.found && <LicenseNotices verify={result} />}
        {/* Someone says they're licensed from this record: ask them to prove it (rule 5). */}
        {REAL_CHAIN && AGREEMENTS_ON_CHAIN && result?.found && linked('chain') && (
          <LicenseProofPanel identity={linked('chain') ?? ''} recordId={id} kind={recordKind} />
        )}
        {/* Lending against this record: record a claim on it, from the key this link carries. */}
        {REAL_CHAIN && AGREEMENTS_ON_CHAIN && result?.found && linked('chain') && (
          <LendHere identity={linked('chain') ?? ''} recordId={id} />
        )}
        {/* For a stranger who arrived from a QR code or a shared link: a lookalike page looks the
        same, so the address bar is what to check (summit 5b item 15). */}
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ textAlign: 'center', mt: 4, maxWidth: 460, mx: 'auto' }}
        >
          <Box component="span" data-check-yourself="">
            {t('app.verify.addressBar', { site: CANONICAL_HOST })}
          </Box>{' '}
          {rich(t('app.verify.intro'), {
            link: (c) => (
              <Box component={RouterLink} to="/" sx={{ ...LINK_SX, whiteSpace: 'nowrap' }}>
                {c}
              </Box>
            ),
          })}
        </Typography>
        {/* Not beside any date from a contract still in testing: the record's, or a deleted
          record's. That contract is not for anyone's records yet. */}
        {!noDateToShow && (
          <CheckPageInvite
            loading={loading}
            dates={[
              { check: anchor, network: reportedNetwork ?? NETWORK, reported: reportedAnchor },
              { check: deletedDate.anchor, network: deletedDate.network, reported: deletedDate.reported },
            ]}
          />
        )}
      </Container>
    </Box>
  );
};
