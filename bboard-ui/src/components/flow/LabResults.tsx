// Lab reports on a plant's page, both sides (veilcore/lab-results.ts).
//
// The breeder: lab reports the lab sent back, opened here with the plant's own secret,
// and called the lab's only when the key that signed that exact file is the key that
// signed for the sample (veilcore/custody.ts reportSigner).
// The lab: what came with the delivery, its own reference number, the lab reports it
// sent (withdraw one, or send a corrected file), and sending one: checked first, then
// signed, locked and sent, and the signature withdrawn again if the file didn't arrive.
// SPDX-License-Identifier: Apache-2.0

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControl,
  FormControlLabel,
  FormLabel,
  Paper,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import LockIcon from '@mui/icons-material/LockOutlined';
import VerifiedIcon from '@mui/icons-material/VerifiedOutlined';
import SignedIcon from '@mui/icons-material/DrawOutlined';
import {
  RECORDS_KEY,
  createRecord,
  newRecordId,
  updateReceivedNotes,
  useRecords,
  type StrainRecord,
} from '../../veilcore/records';
import type { LabNumbers } from '../../veilcore/lab-numbers';
import { SCHEMAS, shownNumberIn } from '../../veilcore/field-set';
import { schemaWords, slotWords } from '../document/NumbersFields';
import { rowStateOf } from '../../veilcore/api-store';
import type { RecordKeys } from '../../veilcore/record-keys';
import {
  custodyOf,
  hasDetails,
  offerKeyForDelivery,
  sentByMe,
  parseShareCode,
  publicFingerprintOf,
  quantityPhrase,
  recipientName,
  type DeliveryCustody,
  type SentTransfer,
} from '../../veilcore/transfers';
import { attestationsFor, countsAsSigned, signerLabel, type ResolvedAttestation } from '../../veilcore/attesters';
import { loadAttester, attestRecord, retract } from '../../veilcore/attester-keys';
import { LAB_DOC_ID_SUFFIX, labDocSaltOf, labDocument, labSaltsOf, signsReport } from '../../veilcore/lab-doc';
import {
  arrivalLine,
  breederReceipt,
  custodyDifferences,
  differenceWords,
  labReceipt,
  sampleLine,
  reportSigner,
  type BreederReceipt,
  type ReportSigner,
} from '../../veilcore/custody';
import { LAB_RESULTS_ENABLED, LAB_SIGNING_ENABLED, viabilityNotRead } from '../../config/network';
import { asSentNumber, breederWords, isNumberOnly, isSampleNumber } from '../../veilcore/sample-number';
import { ResultForm } from '../lab/ResultForm';
import { ResultFacts, ViabilityNotRead, kindWords } from '../lab/ResultFacts';
import { emptyDraft, tryDraft, type ResultDraft } from '../../veilcore/lab-result-draft';
import type { LabResultBundle, ProblemCode } from '../../veilcore/lab-result';
import type { AppKey } from '../../i18n/app/en';
import { OPEN_SIGNING_KEY_EVENT } from '../AttesterSetup';
import { NameCheckText } from '../NameCheckText';
import { labIdentitySeverity, labIdentityTone } from '../../veilcore/lab-identity-words';
import { focusScreenHeading } from './FlowFrame';
import { SealConsent } from './SealConsent';
import {
  deleteResult,
  deliveryForRecord,
  fetchLockedResult,
  LAB_CHANGED_EVENT,
  labChanged,
  listResults,
  liveResults,
  localStamp,
  lockReport,
  markOpened,
  openReportWithKind,
  REPORT_KINDS,
  type ReportKind,
  rememberDelivery,
  reportLockFor,
  reportFileName,
  reportFileType,
  type ReportFileType,
  reportFingerprint,
  resultState,
  sendLockedResult,
  labKeyProof,
  sentRowWords,
  sendRefusal,
  shortResultId,
  wasOpened,
  rememberBinding,
  bindingFor,
  rememberResultCode,
  resultCodeFor,
  type ResultState,
  type ResultSummary,
} from '../../veilcore/lab-results';
import { correctionWithdrawn, savedReportStatus, type SavedReport } from '../../veilcore/saved-report';
import { DateLabReport } from '../stage/DateLabReport';
import { labSentPhrase } from './plant-status-words';
import { rich, useRecordT, useT } from '../../i18n/app';
import { enT, type Translator } from '../../i18n/translate';
import { errorWords } from '../../i18n/error-words';
import { useWayBack } from './useWayBack';

const short = (h: string) => `${h.slice(0, 8)}…${h.slice(-6)}`;
/** Every time on a lab report screen: local, with the zone's short name (round 5). */
const when = (t: number, locale?: string) => localStamp(t, locale);
const day = (t: number | string, locale?: string) => new Date(t).toLocaleDateString(locale, { dateStyle: 'medium' });
const mb = (n: number) =>
  n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;

/** A counter that moves whenever LAB_CHANGED_EVENT fires, for hooks to reload on. */
const useLabVersion = (): number => {
  const [v, setV] = useState(0);
  useEffect(() => {
    const bump = () => setV((x) => x + 1);
    window.addEventListener(LAB_CHANGED_EVENT, bump);
    return () => window.removeEventListener(LAB_CHANGED_EVENT, bump);
  }, []);
  return v;
};

const download = (bytes: Uint8Array, name: string, mime = 'application/octet-stream') => {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// --- the breeder's deliveries ------------------------------------------------------------

export type ArrivedResult = {
  transfer: SentTransfer;
  result: ResultSummary;
  state: ResultState;
  /** The record the lab's claim made, when the registry says. */
  receivedRecord?: string;
  /** The lab's receipt tied to this delivery, when there is one (custody.ts reportSigner). */
  receiptAttestationId?: string;
};

export type Deliveries = {
  /** Every delivery of this plant (for the receipt: custody.ts breederReceipt). */
  sent: SentTransfer[];
  /** Codes made for this plant that nobody has used yet. */
  open: SentTransfer[];
  /** Every lab report sent back on this plant's deliveries, withdrawn and replaced ones included. */
  arrived: ArrivedResult[];
};

const arrivedOn = async (transfers: readonly SentTransfer[]): Promise<ArrivedResult[]> => {
  const all: ArrivedResult[] = [];
  for (const transfer of transfers) {
    const r = await listResults(transfer.id);
    if ('error' in r) continue;
    const receivedRecord = r.receivedRecord ?? transfer.received_record;
    const receiptAttestationId = r.receiptAttestationId ?? transfer.receipt_attestation_id ?? undefined;
    for (const result of r.results) {
      all.push({
        transfer,
        result,
        state: resultState(result, r.results),
        ...(receivedRecord ? { receivedRecord } : {}),
        ...(receiptAttestationId ? { receiptAttestationId } : {}),
      });
    }
  }
  return all.sort((a, b) => b.result.createdAt - a.result.createdAt);
};

/**
 * A plant's deliveries: open codes, and lab reports that came back. null while loading.
 * With lab reports off (config/network.ts LAB_RESULTS_ENABLED) nothing is asked about
 * them and `arrived` is empty, so no lab report panel shows.
 */
export const useDeliveries = (recordId: string | undefined, enabled: boolean): Deliveries | null => {
  const [out, setOut] = useState<Deliveries | null>(null);
  const version = useLabVersion();
  useEffect(() => {
    if (!enabled || !recordId) return;
    let live = true;
    void (async () => {
      const mine = (await sentByMe()).filter((t) => t.source_record === recordId);
      const arrived = LAB_RESULTS_ENABLED ? await arrivedOn(mine.filter((t) => t.claimed_at)) : [];
      if (live) setOut({ sent: mine, open: mine.filter((t) => !t.claimed_at), arrived });
    })();
    return () => {
      live = false;
    };
  }, [recordId, enabled, version]);
  return out;
};

/** Lab reports a breeder hasn't opened on this device yet. */
export const waitingReports = (arrived: readonly ArrivedResult[] | undefined): ArrivedResult[] =>
  (arrived ?? []).filter((a) => a.state === 'live' && !wasOpened(a.result.id));

/** Home: for each of the breeder's plants, the lab reports waiting to be opened. */
export const useWaitingByRecord = (enabled: boolean): Record<string, ArrivedResult[]> => {
  const [out, setOut] = useState<Record<string, ArrivedResult[]>>({});
  const version = useLabVersion();
  useEffect(() => {
    if (!enabled || !LAB_RESULTS_ENABLED) return;
    let live = true;
    void (async () => {
      // The most recent deliveries that were received: older ones rarely get new reports.
      const claimed = (await sentByMe()).filter((t) => t.claimed_at).slice(0, 40);
      const waiting = waitingReports(await arrivedOn(claimed));
      const by: Record<string, ArrivedResult[]> = {};
      for (const a of waiting) {
        const id = a.transfer.source_record;
        if (id) (by[id] ??= []).push(a);
      }
      if (live) setOut(by);
    })();
    return () => {
      live = false;
    };
  }, [enabled, version]);
  return out;
};

// --- receipt, from signatures checked here (veilcore/custody.ts) --------------------------

/** Signatures about a commitment, reloaded when lab work changes here. null while loading. */
export const useAttestations = (commitment: string | undefined): ResolvedAttestation[] | null => {
  const [out, setOut] = useState<ResolvedAttestation[] | null>(null);
  const version = useLabVersion();
  useEffect(() => {
    let live = true;
    // As the holder (round 6): a lab report signed before round 6 comes back whole for the
    // delivery's sender and lab. These hooks run on the app's own pages only.
    void attestationsFor(commitment, { asHolder: true }).then((a) => {
      if (live) setOut(a);
    });
    return () => {
      live = false;
    };
  }, [commitment, version]);
  return out;
};

/**
 * `sent`: lab reports that still stand. `sentEver`: every one sent on the delivery, withdrawn
 * and replaced ones too, so a lab whose reports were all withdrawn is told that, not "not yet"
 * (round 6).
 */
export type LabCardFacts = { signed: boolean; sent: number; sentEver: number };

/** Home, for a lab: per received plant, whether its receipt is signed and how many lab reports went back. */
export const useLabCardFacts = (records: readonly StrainRecord[], enabled: boolean): Record<string, LabCardFacts> => {
  const [out, setOut] = useState<Record<string, LabCardFacts>>({});
  const version = useLabVersion();
  const ids = records
    .filter((r) => r.receivedFrom)
    .slice(0, 40)
    .map((r) => r.id)
    .join(',');
  useEffect(() => {
    if (!enabled || !ids) return;
    let live = true;
    void (async () => {
      const me = loadAttester()?.keypair.publicKey;
      const facts: Record<string, LabCardFacts> = {};
      for (const r of records.filter((x) => ids.split(',').includes(x.id))) {
        const atts = await attestationsFor(r.receivedFromCommitment, { asHolder: true });
        const list = r.transferId && LAB_RESULTS_ENABLED ? await listResults(r.transferId) : { results: [] };
        facts[r.id] = {
          signed: labReceipt(r, atts, me).kind === 'signed',
          // Only reports that still stand: not withdrawn, not replaced by a correction.
          sent: 'error' in list ? 0 : liveResults(list.results).length,
          sentEver: 'error' in list ? 0 : list.results.length,
        };
        if (live) setOut({ ...facts });
      }
    })();
    return () => {
      live = false;
    };
    // `records` changes identity on every sync; the ids are what matter (deps: ids).
  }, [ids, enabled, version]);
  return out;
};

/** The holder's own deliveries (GET /transfers/sent), reloaded when lab work changes here. null while loading. */
const useSent = (enabled: boolean): SentTransfer[] | null => {
  const [out, setOut] = useState<SentTransfer[] | null>(null);
  const version = useLabVersion();
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void sentByMe().then((t) => {
      if (live) setOut(t);
    });
    return () => {
      live = false;
    };
  }, [enabled, version]);
  return out;
};

/**
 * The breeder's receipt line, for the plant's status, the certificate and the check page:
 * only a receipt the lab tied to one of the breeder's own deliveries (custody.ts).
 */
export const useBreederReceipt = (record: StrainRecord | undefined, enabled: boolean): BreederReceipt | null => {
  const on = enabled && !!record;
  const atts = useAttestations(on ? record?.recordFingerprint : undefined);
  const sent = useSent(on);
  return atts === null || sent === null || !record ? null : breederReceipt(record, atts, sent);
};

/** The lab's own receipt line for a received plant. */
export const useLabReceipt = (record: StrainRecord | undefined, enabled: boolean) => {
  const atts = useAttestations(enabled ? record?.receivedFromCommitment : undefined);
  return atts === null || !record
    ? null
    : labReceipt(record, atts, loadAttester()?.keypair.publicKey, deliveryForRecord(record.id)?.receiptLinked);
};

// --- the lab report saved to the plant (veilcore/saved-report.ts) ------------------------

/**
 * Where the lab report saved to this plant stands, for the plant page, next step,
 * certificate and Show someone. null while loading. Pass `arrived` when the page already
 * has it; otherwise it is loaded here.
 */
export const useSavedReport = (
  record: StrainRecord | undefined,
  arrived?: readonly ArrivedResult[] | null,
): SavedReport | null => {
  const own = !!record && !record.receivedFrom;
  const loaded = useDeliveries(record?.id, own && arrived === undefined);
  const atts = useAttestations(own && record?.dnaFingerprint ? record.recordFingerprint : undefined);
  if (!record || !own) return null;
  if (!record.dnaFingerprint) return { kind: 'none' };
  const list = arrived === undefined ? (loaded?.arrived ?? null) : arrived;
  if (list === null || atts === null) return null;
  return savedReportStatus(record, list, atts);
};

/** What the breeder is told about a saved report the lab replaced or withdrew. */
export const SavedReportAlert: React.FC<{ saved: SavedReport | null; onOpen?: (resultId: string) => void }> = ({
  saved,
  onOpen,
}) => {
  const { t } = useT();
  if (!saved || (saved.kind !== 'replaced' && saved.kind !== 'withdrawn')) return null;
  const newer = saved.newer;
  return (
    <Alert
      severity="warning"
      variant="outlined"
      action={
        newer && onOpen ? (
          <Button color="inherit" onClick={() => onOpen(newer.result.id)} sx={{ minHeight: 40 }}>
            {saved.kind === 'replaced' ? t('app.plant.next.corrected.action') : t('app.plant.next.labWithdrew.action')}
          </Button>
        ) : undefined
      }
    >
      {saved.kind === 'replaced'
        ? rich(
            newer ? t('app.lab.results.replacedNewer') : t('app.lab.results.replacedNone'),
            { b: (c) => <b>{c}</b> },
            { lab: saved.lab === 'the lab' ? t('app.lab.theLab') : saved.lab },
          )
        : rich(t(newer ? 'app.lab.results.withdrawnNewer' : 'app.lab.results.withdrawn'), { b: (c) => <b>{c}</b> })}
    </Alert>
  );
};

// --- the breeder's side ------------------------------------------------------------------

type Opened = {
  bytes: Uint8Array;
  name: string;
  sha: string;
  signer: ReportSigner;
  type: ReportFileType;
  /** What kind of report the lab said it is (inside the locked file); absent on older reports. */
  kind?: ReportKind;
  /** Numbers the lab signed with this report (lab-numbers.ts), checked; or why they can't be used. */
  numbers?: LabNumbers | LabResultBundle;
  numbersProblem?: string;
};

/**
 * What the breeder is told once, when a lab report first arrives: what others can see. v2
 * (12 Nov 2026): v1 said the lab's signature was public; lab signatures are private now, so a
 * breeder who dismissed that note is told once again.
 */
const SEEN_VISIBILITY = 'veilcore.lab-visibility-seen.v2';
const seenVisibility = (): boolean => {
  try {
    return localStorage.getItem(SEEN_VISIBILITY) === '1';
  } catch {
    return false;
  }
};

/** What a stranger with a link sees about a lab report (VerifyPage.tsx), in English (app.lab.results.whatOthersSee). */
export const PUBLIC_REPORT_WORDS =
  'The lab’s signature on this report is private, like the report: only you and the lab see it. To show it, choose Show someone and turn it on under “Lab signatures”. Anyone with that link then sees that the lab signed a report about this plant, and the name the lab’s key is registered under: marked “name not checked” unless VeilCore’s operator has matched it to a public license or accreditation listing. If it is a DNA report and you save it to this plant, the page can also say the lab signed that file.';

const SignerLine: React.FC<{ signer: ReportSigner }> = ({ signer }) => {
  const tr = useT();
  const { t } = tr;
  const b = (c: React.ReactNode) => <b>{c}</b>;
  if (signer.kind === 'unsigned') {
    return (
      <Alert severity="warning" variant="outlined">
        {t('app.lab.results.unsigned')}
      </Alert>
    );
  }
  if (signer.kind === 'other-key' || signer.kind === 'no-receipt') {
    const who = signerLabel(signer.report, undefined, undefined, tr).who;
    return (
      <Alert severity="warning" variant="outlined">
        {rich(
          t(signer.kind === 'no-receipt' ? 'app.lab.results.noReceipt' : 'app.lab.results.otherKey'),
          { b },
          { who },
        )}
        <NameCheckText label={signerLabel(signer.report, undefined, undefined, tr)} />
      </Alert>
    );
  }
  const a = signer.report;
  // One label for every screen (attesters.ts signerLabel), with the key's level in words.
  const label = signerLabel(a, 'Signed by', undefined, tr);
  // The box takes the key's level (lab-identity-words.ts): green only for a listing match, never
  // for a key nobody has verified; the level itself is said in words below.
  return (
    // The rosette only for a real listing match; any other key gets a plain signature mark.
    <Alert
      severity={labIdentitySeverity(label.identity.level)}
      variant="outlined"
      icon={labIdentityTone(label.identity.level) === 'listing' ? <VerifiedIcon /> : <SignedIcon />}
    >
      {rich(t('app.lab.results.signed'), { b }, { lead: label.lead, key: short(a.attester.publicKey) })}
      <NameCheckText label={label} />
      <Box component="span" sx={{ display: 'block', mt: 0.75 }} data-lab-sample-note="">
        {t('app.lr.note.sample')}
      </Box>
    </Alert>
  );
};

/**
 * Numbers the lab signed with its report (lab-numbers.ts): shown, and added as a document
 * record the breeder holds, with the lab's signature kept on it. Added once: a record already
 * carrying this signature is linked instead.
 */
const SignedNumbers: React.FC<{ numbers?: LabNumbers | LabResultBundle; problem?: string; about: string }> = ({
  numbers,
  problem,
  about,
}) => {
  const tr = useT();
  const { t } = tr;
  const all = useRecords();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const consentId = useId();
  if (!numbers)
    return (
      <Alert severity="warning" variant="outlined" data-lab-numbers-problem="">
        {t('app.labnums.cantUse', { reason: problem ?? '' })}
      </Alert>
    );
  const have = all.find((r) => r.labSignature?.record === numbers.signature.record);
  const schema = SCHEMAS[numbers.record.fieldSet.schema];
  const add = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const { fingerprintRecord } = await import('../../veilcore/commitment');
      createRecord({
        ...numbers.record,
        id: newRecordId(),
        recordFingerprint: await fingerprintRecord(numbers.record),
        labSignature: { ...numbers.signature, about },
        ...(numbers.v === 2 ? { labResult: { statement: numbers.statement } } : {}),
        parents: [],
        photoFingerprints: [],
      } as never);
    } catch (e) {
      setError(errorWords(e, tr));
    } finally {
      setBusy(false);
    }
  };
  // A viability result is not read where those are off (mainnet): not shown, not added here.
  // The report it came with is untouched.
  if (numbers.v === 2 && viabilityNotRead({ kind: numbers.statement.kind })) return <ViabilityNotRead />;
  return (
    <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 1.5 }} data-lab-numbers-in="">
      <Typography variant="body2" sx={{ fontWeight: 700 }}>
        {numbers.v === 2
          ? t('app.lr.inReport', { kind: kindWords(numbers.statement.kind, tr) })
          : t('app.labnums.inReport', { form: schemaWords(numbers.record.fieldSet.schema, tr) })}
      </Typography>
      {numbers.v === 2 && (
        <Box sx={{ my: 1 }}>
          <ResultFacts statement={numbers.statement} code={numbers.signature.record} />
        </Box>
      )}
      {(numbers.v === 1 || numbers.statement.kind === 'numbers' ? (schema?.slots ?? []) : [])
        .filter((s) => s.type === 'uint' && numbers.record.fieldSet.values[s.slot] != null)
        .map((s) => (
          <Typography key={s.slot} variant="body2">
            {slotWords(s.path, tr)}:{' '}
            <b>{shownNumberIn(numbers.record.fieldSet.values[s.slot] as string, s.scale ?? 1, tr.lang)}</b>{' '}
            {s.unit ?? ''}
          </Typography>
        ))}
      {have ? (
        <Button component={RouterLink} to={`/record/${have.id}`} sx={{ mt: 1, minHeight: 44 }}>
          {t('app.labnums.openRecord')}
        </Button>
      ) : (
        <>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {t('app.labnums.addText')}
          </Typography>
          <Button
            variant="contained"
            disabled={busy}
            onClick={() => void add()}
            sx={{ mt: 1, minHeight: 44 }}
            data-lab-numbers-add=""
            aria-describedby={consentId}
          >
            {t('app.labnums.add')}
          </Button>
          <SealConsent id={consentId} mt={0.5} />
        </>
      )}
      {error && (
        <Alert severity="error" variant="outlined" sx={{ mt: 1 }}>
          {error}
        </Alert>
      )}
    </Box>
  );
};

/** The breeder's side: lab reports back on this plant. `autoOpen` opens one straight away. */
export const LabResultsPanel: React.FC<{
  record: StrainRecord;
  keys?: RecordKeys;
  arrived: ArrivedResult[] | null;
  autoOpen?: string;
  /** Where the lab report saved to this plant stands (useSavedReport). */
  saved?: SavedReport | null;
  onPair: (file: File, from: { resultId: string; sha: string }) => void;
}> = ({ record, keys, arrived, autoOpen, saved, onPair }) => {
  const [opened, setOpened] = useState<Record<string, Opened>>({});
  const [busy, setBusy] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [toldVisibility, setToldVisibility] = useState(seenVisibility);
  const tried = useRef(false);
  const tr = useRecordT(record);
  const { t } = tr;

  const open = useCallback(
    async ({ transfer, result, receiptAttestationId }: ArrivedResult) => {
      if (!keys) return;
      setBusy(result.id);
      setProblem(undefined);
      try {
        const locked = await fetchLockedResult(transfer.id, result.id);
        if ('error' in locked) throw new Error(locked.error);
        const { bytes, kind, numbers: numbersBytes } = await openReportWithKind(locked, keys.recordSecret, transfer.id);
        // Numbers the lab signed: checked here, and only for this plant.
        let numbers: LabNumbers | LabResultBundle | undefined;
        let numbersProblem: string | undefined;
        if (numbersBytes && LAB_SIGNING_ENABLED) {
          try {
            const text = new TextDecoder().decode(numbersBytes);
            const { readLabNumbers } = await import('../../veilcore/lab-numbers');
            numbers = await readLabNumbers(text);
            // A v2 result names the record it was tested from inside what the lab signed.
            const about = numbers.v === 2 ? numbers.statement.subject : (JSON.parse(text) as { about?: unknown }).about;
            if (about !== record.recordFingerprint) throw new Error(t('app.labnums.otherPlant'));
            if (numbers.record.document?.files?.[0]?.sha256 !== reportFingerprint(bytes))
              throw new Error(t('app.labnums.otherReport'));
          } catch (e) {
            numbers = undefined;
            numbersProblem = errorWords(e, tr);
          }
        }
        const sha = reportFingerprint(bytes);
        const atts = await attestationsFor(record.recordFingerprint, { asHolder: true });
        // A lab report signed since round 6 names the file bound with s from this delivery's
        // offer key (lab-doc.ts), which the breeder's record keeps.
        const salt = labDocSaltOf(offerKeyForDelivery(transfer.id));
        const signer = reportSigner(atts, {
          sha,
          attestationId: result.attestationId,
          subject: record.recordFingerprint,
          receiptAttestationId,
          salts: salt ? [salt] : labSaltsOf(record),
        });
        markOpened(result.id);
        setOpened((o) => ({
          ...o,
          [result.id]: {
            bytes,
            sha,
            name: reportFileName(bytes, result.createdAt, result.id),
            signer,
            type: reportFileType(bytes),
            ...(kind ? { kind } : {}),
            ...(numbers ? { numbers } : {}),
            ...(numbersProblem ? { numbersProblem } : {}),
          },
        }));
      } catch (e) {
        setProblem(errorWords(e, tr));
      } finally {
        setBusy(undefined);
      }
    },
    [keys, record.recordFingerprint, t],
  );

  // One tap from the plant page lands on the opened lab report, not on another Open.
  useEffect(() => {
    if (tried.current || !autoOpen || !arrived || !keys) return;
    const a = arrived.find((x) => x.result.id === autoOpen && x.state === 'live');
    tried.current = true;
    if (a) void open(a);
  }, [autoOpen, arrived, keys, open]);

  const savedSha = saved && saved.kind !== 'none' ? saved.sha : undefined;
  const savedId = record.dnaResultId ?? (saved?.kind === 'lab' ? saved.resultId : undefined) ?? undefined;
  // Deliveries where nothing from the lab stands: the original replaced, the correction withdrawn.
  const emptied = arrived
    ? [...new Map(arrived.map((a) => [a.transfer.id, a.transfer])).values()].filter((t) =>
        correctionWithdrawn(arrived.filter((a) => a.transfer.id === t.id).map((a) => a.result)),
      )
    : [];

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h5" component="h2">
          {t('app.plant.action.labReports')}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {t('app.lab.results.locked')}
        </Typography>
      </Box>
      {!keys && (
        <Alert severity="info" variant="outlined">
          {rich(t('app.lab.results.noKey'), { link: (c) => <RouterLink to="/restore">{c}</RouterLink> })}
        </Alert>
      )}
      {arrived && arrived.length > 0 && !toldVisibility && (
        <Alert
          severity="info"
          variant="outlined"
          action={
            <Button
              color="inherit"
              onClick={() => {
                try {
                  localStorage.setItem(SEEN_VISIBILITY, '1');
                } catch {
                  /* private window: it shows again next time, which is harmless */
                }
                setToldVisibility(true);
              }}
              sx={{ minHeight: 40, whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              {t('app.lab.results.gotIt')}
            </Button>
          }
        >
          {rich(t('app.lab.results.whatOthersSee'), { b: (c) => <b>{c}</b> })}
        </Alert>
      )}
      {saved && (saved.kind === 'replaced' || saved.kind === 'withdrawn') && <SavedReportAlert saved={saved} />}
      {emptied.map((t) => (
        <Alert key={t.id} severity="warning" variant="outlined">
          {tr.t('app.lab.results.noCurrent', { lab: recipientName(t, tr) })}
        </Alert>
      ))}
      {arrived === null ? (
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
          <CircularProgress size={18} />
          <Typography variant="body2">{t('app.lab.results.looking')}</Typography>
        </Stack>
      ) : arrived.length === 0 ? (
        <Typography variant="body1">{t('app.lab.results.nothingYet')}</Typography>
      ) : (
        arrived.map((a) => {
          const o = opened[a.result.id];
          const gone = a.state !== 'live';
          const isSaved = savedId ? savedId === a.result.id : !!o && !!savedSha && o.sha === savedSha;
          return (
            <Box
              key={a.result.id}
              sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2, opacity: gone ? 0.8 : 1 }}
            >
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <LockIcon fontSize="small" color={o || gone ? 'disabled' : 'inherit'} />
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  {t('app.lab.results.from', { lab: recipientName(a.transfer, tr), id: shortResultId(a.result.id) })}
                </Typography>
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {t('app.lab.results.sent', { when: when(a.result.createdAt, tr.locale) })}
                {gone ? '' : ` · ${mb(a.result.size)}`}
                {a.result.replaces ? t('app.lab.results.corrects', { id: shortResultId(a.result.replaces) }) : ''}
                {isSaved ? t('app.lab.results.savedHere') : ''}
              </Typography>
              {a.state === 'withdrawn' ? (
                <Typography variant="body2" sx={{ mt: 1, fontWeight: 700 }}>
                  {t('app.lab.results.withdrawnOn', {
                    date: day(a.result.withdrawnAt ?? a.result.createdAt, tr.locale),
                  })}
                  {isSaved ? t('app.lab.results.stillSaved') : ''}
                </Typography>
              ) : a.state === 'replaced' ? (
                <Typography variant="body2" sx={{ mt: 1, fontWeight: 700 }}>
                  {t('app.lab.results.replacedByNewer')}
                  {isSaved ? t('app.lab.results.stillSaved') : ''}
                </Typography>
              ) : !o ? (
                <Button
                  variant="contained"
                  sx={{ mt: 1.5, minHeight: 44 }}
                  disabled={!keys || busy === a.result.id}
                  onClick={() => void open(a)}
                  startIcon={busy === a.result.id ? <CircularProgress size={16} color="inherit" /> : undefined}
                >
                  {busy === a.result.id ? t('app.lab.results.opening') : t('app.plant.open')}
                </Button>
              ) : (
                <Stack spacing={1.25} sx={{ mt: 1.5 }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }} data-report-kind={o.kind ?? 'unknown'}>
                    {o.kind
                      ? t('app.lab.results.kindLine', { kind: t(`app.lab.kind.${o.kind}`) })
                      : t('app.lab.results.kindUnknown')}
                  </Typography>
                  <SignerLine signer={o.signer} />
                  <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                    {t('app.lab.results.fileLine', { type: o.type.label, sha: short(o.sha), name: o.name })}
                  </Typography>
                  <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                    <Button
                      variant="outlined"
                      onClick={() => download(o.bytes, o.name, o.type.mime)}
                      sx={{ minHeight: 44 }}
                    >
                      {t('app.lab.results.download')}
                    </Button>
                    {/* Only a DNA report ties a record to the plant: another kind isn't saved as its DNA report. */}
                    {!isSaved && (o.kind === undefined || o.kind === 'dna') && (
                      <Button
                        variant="contained"
                        onClick={() =>
                          onPair(new File([o.bytes as BlobPart], o.name, { type: o.type.mime }), {
                            resultId: a.result.id,
                            sha: o.sha,
                          })
                        }
                        sx={{ minHeight: 44 }}
                      >
                        {t('app.plant.next.save.action')}
                      </Button>
                    )}
                  </Stack>
                  {!isSaved && record.dnaFingerprint && (o.kind === undefined || o.kind === 'dna') && (
                    <Typography variant="caption" color="text.secondary">
                      {t('app.lab.results.replacesSaved')}
                    </Typography>
                  )}
                  {(o.numbers || o.numbersProblem) && (
                    <SignedNumbers numbers={o.numbers} problem={o.numbersProblem} about={record.recordFingerprint} />
                  )}
                  {o.kind !== undefined && o.kind !== 'dna' && (
                    <Typography variant="body2" color="text.secondary" data-report-not-tie="">
                      {t('app.lab.results.notTie')}
                    </Typography>
                  )}
                </Stack>
              )}
              {/* The saved lab report: date it, or where it was dated (components/stage). */}
              {isSaved && !gone && <DateLabReport record={record} saved={saved} variant="card" />}
            </Box>
          );
        })
      )}
      {problem && (
        <Alert severity="error" variant="outlined">
          {problem}
        </Alert>
      )}
    </Stack>
  );
};

// --- the lab's side ----------------------------------------------------------------------

/** The delivery's sample details (GET /transfers/:id/custody), reloaded when lab work changes here. */
const useDeliveryCustody = (transferId: string | undefined): DeliveryCustody | null => {
  const [out, setOut] = useState<DeliveryCustody | null>(null);
  const version = useLabVersion();
  useEffect(() => {
    if (!transferId) return;
    let live = true;
    void custodyOf(transferId).then((c) => {
      if (live) setOut('error' in c ? null : c);
    });
    return () => {
      live = false;
    };
  }, [transferId, version]);
  return out;
};

/** What came with the delivery, and the lab's own reference for it. */
export const ReceivedFacts: React.FC<{ record: StrainRecord }> = ({ record }) => {
  const [ref, setRef] = useState(record.labRef ?? '');
  const [saved, setSaved] = useState(false);
  useEffect(() => setRef(record.labRef ?? ''), [record.labRef]);
  const custody = useDeliveryCustody(record.transferId ?? deliveryForRecord(record.id)?.transferId);
  const differs = custody && hasDetails(custody.arrival) ? custodyDifferences(custody.sample, custody.arrival) : [];
  const qty = quantityPhrase(record.quantity);
  const tr = useT();
  const wayBack = useWayBack();
  const { t } = tr;
  const b = (c: React.ReactNode) => <b>{c}</b>;
  const save = () => {
    updateReceivedNotes(record.id, { labRef: ref.trim() || undefined });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };
  return (
    <Paper sx={{ p: { xs: 2, md: 2.5 } }}>
      <Stack spacing={1}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
          {t('app.lab.facts.title')}
        </Typography>
        <Typography variant="body2">
          {isNumberOnly(record)
            ? t('app.lab.facts.numberOnly', { name: record.strainName })
            : t('app.lab.facts.labelled', {
                name: record.strainName,
                by: breederWords(record, tr) || t('app.lab.facts.unknown'),
              })}
          {record.transferId ? t('app.lab.facts.code', { code: record.transferId }) : ''}
          {record.receivedAt ? t('app.lab.facts.arrived', { date: day(record.receivedAt, tr.locale) }) : ''}
        </Typography>
        <Typography variant="body2">
          {rich(t('app.lab.facts.quantity'), { b }, { qty: qty ?? t('app.lab.facts.notGiven') })}
        </Typography>
        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
          {rich(t('app.lab.facts.note'), { b }, { note: record.deliveryNote ?? t('app.lab.facts.none') })}
        </Typography>
        {record.agreementsLeftOut && (
          <Typography variant="body2" data-agreements-left-out="">
            {t('app.origin.travel.receivedWithout')}
          </Typography>
        )}
        {custody?.locked && (
          <Typography variant="body2" color="text.secondary" data-custody-locked="">
            {wayBack.say('app.lab.custody.locked')}
          </Typography>
        )}
        {custody && hasDetails(custody.sample) && (
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }} data-sample-details="">
            {rich(t('app.lab.recv.breederWrote'), { b }, { line: sampleLine(custody.sample, tr) })}
          </Typography>
        )}
        {custody && hasDetails(custody.arrival) && (
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }} data-arrival-details="">
            {rich(t('app.lab.facts.onArrival'), { b }, { line: arrivalLine(custody.arrival, tr) })}
          </Typography>
        )}
        {differs.map((d) => (
          <Typography key={d} variant="body2" data-custody-line="">
            {t('app.lab.custody.line', { v: differenceWords(d, tr) })}
          </Typography>
        ))}
        <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start', pt: 1 }}>
          <TextField
            size="small"
            label={t('app.lab.facts.ref')}
            value={ref}
            onChange={(e) => setRef(e.target.value.slice(0, 200))}
            fullWidth
            helperText={t('app.lab.facts.refHelp')}
          />
          <Button
            variant="outlined"
            onClick={save}
            disabled={ref.trim() === (record.labRef ?? '')}
            sx={{ minHeight: 40 }}
          >
            {saved ? t('app.backup.saved') : t('app.lab.facts.save')}
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
};

type MySent = { list: ResultSummary[]; signed: Map<string, string>; retracted: Set<string> };

/** The lab's view of what it sent on a delivery: the list, and its own signatures over each. */
const loadMySent = async (transferId: string, subject: string): Promise<MySent | { error: string }> => {
  const [list, atts] = await Promise.all([listResults(transferId), attestationsFor(subject, { asHolder: true })]);
  if ('error' in list) return list;
  const me = loadAttester()?.keypair.publicKey;
  const mine = atts.filter((a) => a.type === 'laboratory-report' && a.attester.publicKey === me && a.signatureValid);
  return {
    list: list.results,
    signed: new Map(mine.filter(countsAsSigned).map((a) => [a.attestationId, a.documentHash])),
    retracted: new Set(mine.filter((a) => a.retraction).map((a) => a.attestationId)),
  };
};

/** The lab's side: what it sent, and sending a lab report back on a delivery it received. */
export const SendResultsPanel: React.FC<{
  record: StrainRecord;
  onSignReceipt: () => void;
}> = ({ record, onSignReceipt }) => {
  const stored = deliveryForRecord(record.id);
  // Only a lock from the lab code, or from the sender's sealed offer, ever locks a report
  // (round 3, P1); one that can't be vouched for waits until the code is pasted again.
  const vouched = reportLockFor(record, rowStateOf(RECORDS_KEY, record.id) === 'open');
  const [lock, setLock] = useState('lock' in vouched ? vouched.lock : undefined);
  const lockConflict = 'conflict' in vouched && !lock;
  const [code, setCode] = useState('');
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array; sha: string }>();
  // What kind of report the lab sends (persona review, 17 Oct): the lab chooses; nothing is assumed.
  const [kind, setKind] = useState<ReportKind>();
  // A signed result with the report (lab-result.ts, v2), behind LAB_SIGNING_ENABLED: bound to
  // this delivery's record, with the method and the sample. Off until the lab turns it on.
  const [withResult, setWithResult] = useState(false);
  const [res, setRes] = useState<ResultDraft>(() => emptyDraft('numbers'));
  const [resProblem, setResProblem] = useState<ProblemCode>();
  const [sampleId, setSampleId] = useState('');
  const [sentId, setSentId] = useState<string>();
  const [busy, setBusy] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [note, setNote] = useState<string>();
  const [sent, setSent] = useState(false);
  const [mySent, setMySent] = useState<MySent | null>(null);
  const [replacing, setReplacing] = useState<ResultSummary>();
  const [confirm, setConfirm] = useState<string>();
  // Moves when the screen changes under the person (sent, withdrawn, a file chosen): focus
  // then goes to the new screen's heading, so a screen reader says where they are.
  const [screen, setScreen] = useState(0);
  const pick = useRef<HTMLInputElement>(null);
  const attester = loadAttester();
  const receipt = useLabReceipt(record, true);
  const transferId = record.transferId ?? stored?.transferId;
  const subject = record.receivedFromCommitment ?? stored?.sourceCommitment;
  const tr = useT();
  const { t } = tr;

  // The sender's sample ID, for the result's statement (the lab can change it).
  useEffect(() => {
    if (!transferId || !LAB_SIGNING_ENABLED) return;
    let live = true;
    void custodyOf(transferId).then((c) => {
      if (!live || 'error' in c) return;
      setSentId(c.sample.sampleId);
      // What this lab read on the tube, or the label the breeder typed. Never a number VeilCore filled
      // in that nobody has read on anything: the lab types it (ClaimTransfer.tsx arrivalStart).
      const id = c.arrival.sampleId || (isSampleNumber(c.sample.sampleId) ? undefined : c.sample.sampleId);
      if (id) setSampleId(id);
    });
    return () => {
      live = false;
    };
  }, [transferId]);

  const reload = useCallback(async () => {
    if (!transferId || !subject) return;
    const r = await loadMySent(transferId, subject);
    if ('error' in r) setProblem(tr.t('app.lab.out.couldntLoad', { error: r.error }));
    else setMySent(r);
  }, [transferId, subject, tr]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (screen > 0) return focusScreenHeading();
  }, [screen]);

  if (!LAB_RESULTS_ENABLED) {
    return (
      <Alert severity="info" variant="outlined">
        {t('app.lab.out.offHere')}
      </Alert>
    );
  }

  if (!transferId || !subject) {
    return (
      <Alert severity="info" variant="outlined">
        {t('app.lab.out.noDelivery')}
      </Alert>
    );
  }

  const useCode = () => {
    const p = parseShareCode(code);
    if (p.transferId !== transferId) return setProblem(t('app.lab.out.otherDelivery'));
    if (!p.resultLock) return setProblem(t('app.lab.out.noLock'));
    rememberDelivery({
      transferId,
      receivedRecordId: record.id,
      ...(record.receivedFrom ? { sourceRecordId: record.receivedFrom } : {}),
      sourceCommitment: subject,
      recipient: p.resultLock,
      receivedAt: record.receivedAt ?? Date.now(),
      // Pasted by the lab: settles a record whose own lock differed (round 3, P1).
      lockConfirmed: true,
    });
    updateReceivedNotes(record.id, { resultLock: p.resultLock, resultLockFrom: 'code' });
    setProblem(undefined);
    setLock(p.resultLock);
  };

  const choose = async (f: File) => {
    setProblem(undefined);
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (bytes.length > 14 * 1024 * 1024) return setProblem(t('app.lab.out.tooBig'));
    setFile({ name: f.name, bytes, sha: reportFingerprint(bytes) });
    setScreen((n) => n + 1);
  };

  /** Withdraw: the signature first (so it never stands for a file that's gone), then the file. */
  const withdraw = async (r: ResultSummary) => {
    if (!attester) return;
    setBusy(r.id);
    setProblem(undefined);
    setNote(undefined);
    try {
      if (r.attestationId && !mySent?.retracted.has(r.attestationId)) {
        const out = await retract(attester, r.attestationId, 'issued-in-error');
        if (out.error) throw new Error(t('app.lab.out.withdrawFailed', { error: out.error }));
      }
      // The numbers signed with that report go with it (lab-numbers.ts).
      const numbersBinding = r.attestationId ? bindingFor(transferId, r.attestationId) : undefined;
      if (numbersBinding) {
        const out = await retract(attester, numbersBinding, 'issued-in-error');
        if (out.error) throw new Error(t('app.lab.out.withdrawFailed', { error: out.error }));
      }
      const del = await deleteResult(transferId, r.id);
      if ('error' in del) {
        throw new Error(t('app.lab.out.fileStillThere', { error: del.error }));
      }
      setNote(
        t('app.lab.out.withdrawnNote', {
          extra: r.replaces ? t('app.lab.out.spaced', { v: t('app.lab.out.correctionWarning') }) : '',
        }),
      );
    } catch (e) {
      setProblem(errorWords(e, tr));
    } finally {
      setConfirm(undefined);
      setBusy(undefined);
      labChanged();
      await reload();
      setScreen((n) => n + 1);
    }
  };

  const send = async () => {
    if (!file || !lock || !attester || !kind) return;
    setBusy('send');
    setProblem(undefined);
    setNote(undefined);
    try {
      // Checked before anything is signed: the cap, the same file sent twice, a stale correction.
      const fresh = await loadMySent(transferId, subject);
      if ('error' in fresh) throw new Error(t('app.lab.out.couldntCheck', { error: fresh.error }));
      setMySent(fresh);
      // What the lab signs (round 6, CONTRACT.md #34): the report bound with the record's proof
      // code and s from the delivery's offer key, so the signature says nothing about the file
      // to anyone without s. A delivery with no offer key (a code made before offer keys) gets
      // the plain SHA-256, which the registry shows only to the sender and this lab.
      const salt = transferId ? labDocSaltOf(offerKeyForDelivery(transferId)) : undefined;
      const doc = salt ? labDocument(file.sha, subject, salt) : file.sha;
      // The same file sent before, under either form.
      const signedAsFile = new Map(
        [...fresh.signed].map(([id, d]) => [
          id,
          signsReport({ attestationId: id, subjectCommitment: subject, documentHash: d }, file.sha, salt ? [salt] : [])
            ? file.sha
            : d,
        ]),
      );
      const refusal = sendRefusal(file.sha, fresh.list, signedAsFile, replacing?.id, tr);
      if (refusal) throw new Error(refusal);
      // Sign only about the record this delivery really came from (same check as receipt).
      if (record.receivedFrom && (await publicFingerprintOf(record.receivedFrom)) !== subject) {
        throw new Error(t('app.lab.out.notConfirmed'));
      }
      // The registry links the signature when the file arrives, so the signature comes
      // first; if the file then doesn't arrive, the signature is withdrawn at once.
      const signed = await attestRecord(attester, subject, doc, 'laboratory-report', salt ? LAB_DOC_ID_SUFFIX : '');
      if (signed.error || !signed.attestationId)
        throw new Error(t('app.lab.out.notRecorded', { error: signed.error ?? t('app.lab.out.noAnswer') }));
      // A signed result with the report (lab-result.ts, v2): the lab writes the record, its
      // statement names this delivery's record, the sample and the method, and the lab signs it
      // with the claims key its own attester key makes, then binds that key to the result.
      let numbersBytes: Uint8Array | undefined;
      let bindingId: string | undefined;
      let resultCode: string | undefined;
      // Everything between posting the signature and sending the file is in here, so a throw
      // anywhere (the result, locking the report, the key's proof) withdraws what was posted
      // rather than leave a signature with no report behind it.
      let locked: Awaited<ReturnType<typeof lockReport>>;
      let keyProof: Awaited<ReturnType<typeof labKeyProof>>;
      try {
        if (LAB_SIGNING_ENABLED && withResult) {
          // Only a report signature bound to the record can be checked by anyone (lab-doc.ts).
          if (!salt) throw new Error(t('app.labnums.oldCode'));
          // A corrected report's result names the result it corrects (SPEC 11.12, replaces).
          const earlier =
            replacing?.attestationId && !res.replaces.trim()
              ? resultCodeFor(transferId, replacing.attestationId)
              : undefined;
          const d = tryDraft(
            {
              ...res,
              subject,
              // The sent number, however the lab spaced it, is that number.
              sampleId: asSentNumber(res.sampleId, sentId),
              ...(earlier ? { replaces: earlier, reason: 'correction' as const } : {}),
            },
            attester.displayName ?? '',
            undefined,
            tr.lang,
          );
          if (!d.ok) {
            setResProblem(d.code);
            throw new Error(t(`app.lr.problem.${d.code}` as AppKey));
          }
          setResProblem(undefined);
          const { makeLabResult } = await import('../../veilcore/lab-result');
          const { bindResult } = await import('../../veilcore/lab-result-sign');
          const made = await makeLabResult(attester.keypair.privateKey, {
            ...d.input,
            title: d.input.title || file.name,
            report: { name: file.name, sha256: file.sha, size: file.bytes.length },
          });
          const bound = await bindResult(attester, made.commitment, made.bundle.statement);
          if (bound.error || !bound.attestationId)
            throw new Error(t('app.lab.out.notRecorded', { error: bound.error ?? t('app.lab.out.noAnswer') }));
          bindingId = bound.attestationId;
          resultCode = made.commitment;
          numbersBytes = new TextEncoder().encode(JSON.stringify({ ...made.bundle, about: subject }));
        }
        locked = await lockReport(file.bytes, lock, kind, numbersBytes);
        keyProof = await labKeyProof(attester.keypair.privateKey, transferId, signed.attestationId);
      } catch (e) {
        if (bindingId) await retract(attester, bindingId, 'issued-in-error');
        await retract(attester, signed.attestationId, 'issued-in-error');
        throw e;
      }
      const out = await sendLockedResult(transferId, locked, signed.attestationId, replacing?.id, keyProof);
      if ('error' in out) {
        if (bindingId) await retract(attester, bindingId, 'issued-in-error');
        const undo = await retract(attester, signed.attestationId, 'issued-in-error');
        throw new Error(
          undo.error
            ? t('app.lab.out.didntSendUndoFailed', { error: out.error, undo: undo.error })
            : t('app.lab.out.didntSend', { error: out.error }),
        );
      }
      // The old report goes as a whole (round 3): its signature withdrawn as replaced, and
      // its file withdrawn at the registry too, so the breeder can't open the wrong one.
      if (replacing) {
        const left: string[] = [];
        if (replacing.attestationId && fresh.signed.has(replacing.attestationId)) {
          const old = await retract(attester, replacing.attestationId, 'superseded');
          if (old.error) left.push(t('app.lab.out.oldSigLeft', { error: old.error }));
        }
        const oldNumbers = replacing.attestationId ? bindingFor(transferId, replacing.attestationId) : undefined;
        if (oldNumbers) {
          const old = await retract(attester, oldNumbers, 'superseded');
          if (old.error) left.push(t('app.lab.out.oldSigLeft', { error: old.error }));
        }
        const gone = await deleteResult(transferId, replacing.id);
        if ('error' in gone) left.push(t('app.lab.out.oldFileLeft', { error: gone.error }));
        if (left.length) {
          setNote(t('app.lab.out.oldLeft', { left: left.join(t('app.lab.out.andJoin')) }));
        }
      }
      if (bindingId) rememberBinding(transferId, signed.attestationId, bindingId);
      if (resultCode) rememberResultCode(transferId, signed.attestationId, resultCode);
      setSent(true);
      setScreen((n) => n + 1);
      labChanged();
    } catch (e) {
      setProblem(errorWords(e, tr));
    } finally {
      setBusy(undefined);
    }
  };

  if (sent && file) {
    return (
      <Stack spacing={2}>
        <Typography variant="h5" component="h2" tabIndex={-1} data-screen-heading="">
          {t('app.lab.out.sent')}
        </Typography>
        <Typography variant="body1">{t('app.lab.out.sentText')}</Typography>
        <Typography variant="body2" color="text.secondary">
          {t('app.lab.out.sentName', { name: attester?.displayName ?? t('app.lab.out.yourLab') })}
        </Typography>
        {note && (
          <Alert severity="warning" variant="outlined">
            {note}
          </Alert>
        )}
      </Stack>
    );
  }

  const list = mySent?.list ?? [];

  return (
    <Stack spacing={2.5}>
      {list.length > 0 && (
        <Box>
          <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
            {t('app.lab.out.youSent')}
          </Typography>
          <Stack spacing={1}>
            {list.map((r) => {
              const state = resultState(r, list);
              return (
                <Box key={r.id} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 1.5 }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {t('app.lab.out.rowHead', { id: shortResultId(r.id), when: when(r.createdAt, tr.locale) })}
                    {r.replaces ? t('app.lab.results.corrects', { id: shortResultId(r.replaces) }) : ''}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {sentRowWords(state, r, mySent, tr)}
                  </Typography>
                  {state === 'live' && attester && (
                    <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: 'wrap', gap: 1 }}>
                      {confirm === r.id ? (
                        <>
                          <Button
                            color="error"
                            variant="contained"
                            size="small"
                            disabled={!!busy}
                            onClick={() => void withdraw(r)}
                            sx={{ minHeight: 40 }}
                          >
                            {busy === r.id ? t('app.lab.out.withdrawing') : t('app.lab.out.yesWithdraw')}
                          </Button>
                          <Button size="small" onClick={() => setConfirm(undefined)} sx={{ minHeight: 40 }}>
                            {t('app.lab.out.keepIt')}
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            size="small"
                            variant="outlined"
                            disabled={!!busy}
                            onClick={() => setConfirm(r.id)}
                            sx={{ minHeight: 40 }}
                          >
                            {t('app.lab.out.withdraw')}
                          </Button>
                          <Button
                            size="small"
                            variant="outlined"
                            disabled={!!busy}
                            onClick={() => {
                              setReplacing(r);
                              setFile(undefined);
                              setScreen((n) => n + 1);
                            }}
                            sx={{ minHeight: 40 }}
                          >
                            {t('app.lab.out.sendCorrected')}
                          </Button>
                        </>
                      )}
                    </Stack>
                  )}
                  {confirm === r.id && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                      {t('app.lab.out.confirmText')}
                      {r.replaces && <b>{t('app.lab.out.spaced', { v: t('app.lab.out.correctionWarning') })}</b>}
                    </Typography>
                  )}
                </Box>
              );
            })}
          </Stack>
        </Box>
      )}
      {note && (
        <Alert severity="success" variant="outlined">
          {note}
        </Alert>
      )}

      <Box>
        <Typography variant="h5" component="h2" tabIndex={-1} data-screen-heading="">
          {replacing ? t('app.lab.out.sendCorrected') : t('app.plant.action.sendResults')}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {replacing
            ? t('app.lab.out.replacesIntro', {
                id: shortResultId(replacing.id),
                when: when(replacing.createdAt, tr.locale),
              })
            : t('app.lab.out.intro')}
        </Typography>
        {replacing && (
          <Button size="small" onClick={() => setReplacing(undefined)} sx={{ mt: 0.5 }}>
            {t('app.lab.out.cancelCorrection')}
          </Button>
        )}
      </Box>

      {record.receiptRejected ? (
        <Alert severity="info" variant="outlined">
          {t('app.lab.out.turnedAway')}
        </Alert>
      ) : !attester ? (
        <Alert severity="info" variant="outlined">
          {t('app.lab.out.setUpFirst')}{' '}
          <Button size="small" onClick={() => window.dispatchEvent(new CustomEvent(OPEN_SIGNING_KEY_EVENT))}>
            {t('app.plant.next.setup.action')}
          </Button>
        </Alert>
      ) : !lock ? (
        <Stack spacing={1.25}>
          <Typography variant="body1" {...(lockConflict ? { 'data-lock-conflict': '' } : {})}>
            {t(lockConflict ? 'app.lab.out.pasteAgain' : 'app.lab.out.noLockHere')}
          </Typography>
          <TextField
            label={t('app.lab.recv.codeLabel')}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            fullWidth
          />
          <Button variant="outlined" onClick={useCode} disabled={!code.trim()} sx={{ alignSelf: 'flex-start' }}>
            {t('app.lab.out.useCode')}
          </Button>
        </Stack>
      ) : (
        <>
          {receipt?.kind === 'not-signed' && (
            <Alert
              severity="warning"
              variant="outlined"
              action={
                <Button color="inherit" onClick={onSignReceipt} sx={{ minHeight: 40 }}>
                  {t('app.plant.action.signReceipt')}
                </Button>
              }
            >
              {t('app.lab.out.notSignedReceipt')}
            </Alert>
          )}
          {receipt?.kind === 'signed' && !receipt.linked && (
            <Alert
              severity="warning"
              variant="outlined"
              action={
                <Button color="inherit" onClick={onSignReceipt} sx={{ minHeight: 40 }}>
                  {t('app.plant.next.link.action')}
                </Button>
              }
            >
              {t('app.lab.out.notLinked')}
            </Alert>
          )}
          {file ? (
            <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                {file.name}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t('app.lab.out.fileFp', { size: mb(file.bytes.length), fp: short(file.sha) })}
              </Typography>
              <Button size="small" onClick={() => setFile(undefined)} sx={{ mt: 0.5 }}>
                {t('app.lab.out.differentFile')}
              </Button>
            </Box>
          ) : (
            <Button variant="outlined" size="large" onClick={() => pick.current?.click()} sx={{ py: 1.3 }}>
              {replacing ? t('app.lab.out.chooseCorrected') : t('app.lab.out.chooseReport')}
            </Button>
          )}
          <input
            ref={pick}
            type="file"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void choose(f);
            }}
          />
          <FormControl data-report-kind-choice="">
            <FormLabel id="report-kind-label" sx={{ fontWeight: 700, color: 'text.primary' }}>
              {t('app.lab.out.kindTitle')}
            </FormLabel>
            <RadioGroup
              aria-labelledby="report-kind-label"
              value={kind ?? ''}
              onChange={(e) => setKind(e.target.value as ReportKind)}
            >
              {REPORT_KINDS.map((k) => (
                <FormControlLabel
                  key={k}
                  value={k}
                  control={<Radio />}
                  label={t(`app.lab.kind.${k}`)}
                  sx={{ minHeight: 44 }}
                />
              ))}
            </RadioGroup>
            <Typography variant="caption" color="text.secondary">
              {t('app.lab.out.kindHelp')}
            </Typography>
          </FormControl>
          {LAB_SIGNING_ENABLED && file && kind && (
            <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2 }} data-lab-numbers="">
              <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>
                {t('app.lr.out.title')}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                {t('app.lr.out.text')}
              </Typography>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={withResult}
                    onChange={(e) => {
                      setWithResult(e.target.checked);
                      if (e.target.checked)
                        setRes((r) => ({
                          ...r,
                          kind: kind === 'pathogen' ? 'pathogen' : r.kind,
                          accession: r.accession || record.labRef || '',
                          sampleId: r.sampleId || sampleId,
                        }));
                    }}
                  />
                }
                label={t('app.lr.tools.single')}
                sx={{ minHeight: 44, mb: withResult ? 1 : 0 }}
                data-with-result=""
              />
              {withResult && (
                <ResultForm
                  draft={res}
                  onDraft={setRes}
                  kinds={['numbers', 'pathogen', 'viability']}
                  fixedSubject
                  problem={resProblem}
                />
              )}
            </Box>
          )}
          <Button
            variant="contained"
            size="large"
            disabled={!file || !kind || !!busy}
            onClick={() => void send()}
            startIcon={busy === 'send' ? <CircularProgress size={18} color="inherit" /> : <LockIcon />}
            sx={{ py: 1.5 }}
          >
            {busy === 'send' ? t('app.lab.out.signing') : t('app.lab.out.signLockSend')}
          </Button>
        </>
      )}
      {problem && (
        <Alert severity="warning" variant="outlined">
          {problem}
        </Alert>
      )}
    </Stack>
  );
};

/** One line for a lab's Home card: who it's from, when, receipt, lab reports sent. */
export const labCardLine = (r: StrainRecord, facts?: LabCardFacts, tr: Translator = enT): string =>
  [
    isNumberOnly(r) ? tr.t('app.lab.card.numberOnly') : breederWords(r, tr) || tr.t('app.lab.card.unknownBreeder'),
    r.receivedAt ? tr.t('app.lab.card.received', { date: day(r.receivedAt, tr.locale) }) : undefined,
    r.receiptRejected
      ? tr.t('app.lab.card.turnedAway')
      : facts === undefined
        ? undefined
        : facts.signed
          ? tr.t('app.lab.card.signed')
          : tr.t('app.lab.card.notSigned'),
    labSentPhrase(facts, tr),
    r.labRef ? tr.t('app.lab.card.ref', { ref: r.labRef }) : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
