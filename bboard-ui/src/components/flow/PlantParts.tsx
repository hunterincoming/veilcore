// The plant page's two plain parts: where the plant stands, and a row per thing to do.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Box, ButtonBase, Paper, Stack, Typography } from '@mui/material';
import DoneIcon from '@mui/icons-material/CheckCircle';
import WaitIcon from '@mui/icons-material/RadioButtonUnchecked';
import FailIcon from '@mui/icons-material/HighlightOff';
import TestingIcon from '@mui/icons-material/WarningAmber';
import ChevronIcon from '@mui/icons-material/ChevronRight';
import { proofCodeSent, waitsToBeSent, type StrainRecord } from '../../veilcore/records';
import { nextBatchRow, useAnchorCadence } from './dating-words';
import { goesWords, instantLinesHere, sealedHereWords } from '../offline/offline-words';
import { useInstantStamp } from '../../veilcore/instant-stamp';
import { useOfflineState } from '../../offline/register';
import { useStampRetries } from '../chain/useKeyStamp';
import { useFeeServicePaused } from '../chain/useMidnightReach';
import type { RecordKeys } from '../../veilcore/record-keys';
import { useKeysCovered } from './useSealedCopyHolds';
import { REAL_CHAIN } from '../../veilcore/chain/config';
import { proofUnreachable } from '../../veilcore/proofs';
import { LAB_RESULTS_ENABLED } from '../../config/network';
import { useRecordDate } from '../verify/useAnchorCheck';
import { STAMP_WORD, stampStateFor } from '../verify/anchor-words';
import { SECTIONS, useSectionName, type Section } from './FlowFrame';
import { color } from '../../config/tokens';
import { DatedStamp } from '../DatedStamp';
import { custodyHeadline, type BreederReceipt, type LabReceipt } from '../../veilcore/custody';
import { signerLabel } from '../../veilcore/attesters';
import type { ArrivedResult } from './LabResults';
import type { SavedReport } from '../../veilcore/saved-report';
import { dnaTieRow, type DnaDate, type DnaTie } from '../../veilcore/dna-tie';
import { useDnaTie } from './useDnaTie';
import { keyStampLine, labReceiptRow, labSentRow, recordDateRow, type RowMark } from './plant-status-words';
import { useRecordT, useT } from '../../i18n/app';
import { enT, type Translator } from '../../i18n/translate';

export { keyStampLine, labReceiptRow, labSentRow, recordDateRow };

const Row: React.FC<{
  done: boolean;
  /**
   * Overrides `done`: ✓ done, ⚠ testing (dated on a contract still in testing), ○ reported (the
   * registry's word) or waiting, ⊗ failed.
   */
  mark?: RowMark;
  /** The row's English label, in every language: data-status-row, for tests and support. */
  id: string;
  label: string;
  value: string;
  sub?: string;
  /**
   * A date from a contract VeilCore is still testing (docs/contract-v2.md 7, condition 5): its
   * line, in the warning colour, always shown, beside any `sub`, never in its place.
   */
  caution?: string;
  /** The last row draws no ruled line under it. */
  last?: boolean;
  /**
   * The receipt row: whether the lab's receipt covers the delivery's sample details, as this
   * browser worked it out (custody.ts custodyView): data-custody, for tests and support.
   */
  custody?: string;
  /** Room kept on the right for the stamp pressed over the sheet's corner. */
  stampRoom?: object;
}> = ({ done, mark = done ? 'done' : 'wait', id, label, value, sub, caution, last, custody, stampRoom }) => {
  // Beside the stamp a phone has no room for label and value on one line: the value goes
  // under the label there.
  const under = Boolean(stampRoom);
  const { t } = useT();
  return (
    <Box
      sx={{
        py: 1.25,
        // The specimen sheet's ruled lines: a dashed hairline under every row but the last.
        backgroundImage: last ? 'none' : `linear-gradient(to right, ${color.rule} 50%, transparent 0)`,
        backgroundSize: '8px 1.5px',
        backgroundRepeat: 'repeat-x',
        backgroundPosition: 'left bottom',
        ...stampRoom,
      }}
      data-status-row={id}
      data-mark={mark}
      {...(custody ? { 'data-custody': custody } : {})}
    >
      <Stack
        direction="row"
        spacing={1.25}
        useFlexGap
        sx={{ alignItems: 'center', flexWrap: under ? { xs: 'wrap', sm: 'nowrap' } : 'nowrap', rowGap: 0 }}
      >
        {mark === 'done' ? (
          <DoneIcon color="success" titleAccess={t('app.plant.mark.done')} />
        ) : mark === 'testing' ? (
          <TestingIcon sx={{ color: color.warn }} titleAccess={t('app.plant.stamp.testing')} />
        ) : mark === 'failed' ? (
          <FailIcon color="error" titleAccess={t('app.plant.mark.failed')} />
        ) : (
          <WaitIcon
            sx={{ color: 'text.secondary' }}
            titleAccess={mark === 'reported' ? t('app.plant.mark.reported') : t('app.plant.mark.wait')}
          />
        )}
        {/* The label keeps its own width (up to just over half the row) and the value wraps
            beside it: a long value in any language never squeezes the label to a letter a line. */}
        <Typography
          variant="body1"
          className="vc-short"
          sx={{
            flex: '1 0 auto',
            maxWidth: '55%',
            fontWeight: mark === 'done' ? 700 : 500,
            color:
              mark === 'done' || mark === 'testing' || mark === 'reported'
                ? undefined
                : mark === 'failed'
                  ? 'error.main'
                  : 'text.secondary',
          }}
        >
          {label}
        </Typography>
        {/* The record's date, once it has one, is the one value in full ink (and stamped). */}
        <Typography
          variant="body2"
          color={id === 'Record dated' && mark === 'done' ? 'text.primary' : 'text.secondary'}
          sx={{
            flex: '0 1 auto',
            minWidth: 0,
            textAlign: 'right',
            ...(under
              ? {
                  flexBasis: { xs: '100%', sm: 'auto' },
                  textAlign: { xs: 'left', sm: 'right' },
                  pl: { xs: 4.25, sm: 0 },
                }
              : {}),
            overflowWrap: 'anywhere',
            fontWeight: id === 'Record dated' && mark === 'done' ? 700 : undefined,
          }}
        >
          {value}
        </Typography>
      </Stack>
      {sub && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', pl: 4.25, pt: 0.25 }}>
          {sub}
        </Typography>
      )}
      {caution && (
        <Typography
          variant="caption"
          sx={{ display: 'block', pl: 4.25, pt: 0.25, color: color.warn, fontWeight: 600 }}
          data-v2-caution=""
        >
          {caution}
        </Typography>
      )}
    </Box>
  );
};

/**
 * The breeder's DNA report line: whether the record is tied to the plant by a DNA report
 * (veilcore/dna-tie.ts), what ties it, and whether that report is dated. A report the lab
 * replaced or withdrew is never a tick (round 5); one that came back and isn't saved yet
 * is said, but doesn't tie anything until it is saved to the plant.
 */
export const dnaReportRow = (
  tie: DnaTie | null,
  date: DnaDate,
  arrived?: readonly ArrivedResult[] | null,
  waiting = 0,
  tr: Translator = enT,
): { done: boolean; mark: RowMark; id: string; label: string; value: string; sub?: string; caution?: string } =>
  tie === null
    ? {
        done: false,
        mark: 'wait',
        id: 'DNA report',
        label: tr.t('app.plant.dnaReport'),
        value: tr.t('app.plant.checking'),
      }
    : dnaTieRow(tie, date, { waiting, openedNotSaved: !!arrived?.some((a) => a.state === 'live') }, tr);

/**
 * The breeder's receipt line: only a receipt the lab linked to one of this plant's
 * deliveries, verified here (custody.ts breederReceipt). It names the signer plainly only
 * with a current name check, and then says what was matched, where and when
 * (attesters.ts signerLabel, round 4); never "Confirmed by a lab" (round 3). Under it, the
 * sample's chain of custody when the delivery has one: where what arrived differs from what
 * was sent, plainly, or that it matches (custody.ts custodyHeadline).
 */
export const breederReceiptRow = (
  receipt: BreederReceipt | null | undefined,
  tr: Translator = enT,
): { done: boolean; id: string; label: string; value: string; sub?: string; custody?: string } => {
  if (receipt === null || receipt === undefined)
    return { done: false, id: 'Lab receipt', label: tr.t('app.plant.labReceipt'), value: tr.t('app.plant.checking') };
  if (receipt.kind === 'signed') {
    const sub = custodyHeadline(receipt.custody, tr);
    return {
      done: true,
      id: 'Receipt signed',
      label: tr.t('app.plant.receiptSigned'),
      value: signerLabel(receipt.by, 'by', undefined, tr).text,
      ...(sub ? { sub } : {}),
      ...(receipt.custody ? { custody: receipt.custody.locked ? 'locked' : receipt.custody.signed } : {}),
    };
  }
  if (receipt.kind === 'code-used')
    return {
      done: false,
      id: 'Lab code used',
      label: tr.t('app.plant.labCodeUsed'),
      value: tr.t('app.plant.noReceiptSigned'),
    };
  return { done: false, id: 'Lab receipt', label: tr.t('app.plant.labReceipt'), value: tr.t('app.plant.notSignedYet') };
};

/** Where the plant stands, in a few plain lines. One date: the public one. */
export const PlantStatus: React.FC<{
  record: StrainRecord;
  keys?: RecordKeys;
  /** The breeder's: lab reports back on this plant (null while loading). */
  arrived?: readonly ArrivedResult[] | null;
  /** The breeder's: how many of those haven't been opened on this device. */
  waiting?: number;
  /** From verified signatures (veilcore/custody.ts); null while loading. */
  receipt?: BreederReceipt | LabReceipt | null;
  /** The lab's: lab reports it sent on this delivery that still stand. */
  labSent?: number;
  /** The lab's: every lab report it sent on this delivery, withdrawn ones too. */
  labSentEver?: number;
  /** The breeder's: where the lab report saved to this plant stands (null while loading). */
  saved?: SavedReport | null;
  /** The page's next step is getting a DNA report, and says why itself: not said twice. */
  dnaIsNext?: boolean;
}> = ({ record, keys, arrived, waiting, receipt, labSent, labSentEver, saved, dnaIsNext = false }) => {
  // The record's date, from the same look-up the "Date on Midnight" section, the History
  // and the check page use (useAnchorCheck.ts): ✓ only once this browser found the batch
  // root in the named transaction on Midnight, ○ while it is the registry's report.
  const { proof, anchor } = useRecordDate(record.recordFingerprint);
  const tr = useRecordT(record);
  const { t } = tr;
  // One answer with the key section, the next step and the stamp's gate (useSealedCopyHolds.ts).
  const covered = useKeysCovered(record, keys);
  // Whether the record is tied to the plant by a DNA report, and that report's own date.
  const dna = useDnaTie(record.receivedFrom ? undefined : record, saved, tr);

  const received = Boolean(record.receivedFrom);
  // Two different dates, never mixed (docs/identity-in-record.md): the record's own date is
  // its fingerprint's batch (which covers its key too, for a record that names one); the
  // key's date stamp, on test builds, dates the key only. Neither date is made up here:
  // the batch's comes from its inclusion proof and Midnight, the key's from its anchor.
  // Dating first (CONTRACT.md #38): the proof code goes to VeilCore the moment the record is
  // sealed, so until its batch it is "in the next batch", backup or not.
  const cadence = useAnchorCadence();
  const retry = useStampRetries()[record.id];
  // Sealed with no signal (docs/offline.md): its proof code hasn't reached VeilCore, so it has no
  // date at all yet. The line says when it was sealed by this device's own clock, and that the
  // date comes when it is sent; never a date before then.
  const sent = proofCodeSent(record.id) || !waitsToBeSent(record.id);
  const { online } = useOfflineState();
  // Its own timestamps, in seconds (veilcore/instant-stamp.ts), once its proof code is there.
  const instant = useInstantStamp(sent && !received ? record.recordFingerprint : undefined);
  const dated = recordDateRow(
    proof,
    anchor,
    tr,
    sent ? nextBatchRow(tr, cadence) : { value: sealedHereWords(record.loggedAt, tr) },
  );
  const anchoredNow = proof !== 'checking' && proof.status === 'anchor-reported';
  // Dating on Midnight is paused now (chain/midnight-reach.ts): a record still waiting for its
  // Midnight date says, calmly, that it is saved, nothing is lost, and its dates are added when
  // dating resumes. Whatever dates it already has stay on the page as they are. Never on a record
  // already dated, or one not sent yet.
  // Only on the fee service's own word (it dates the record), never the relay's alone.
  const feePaused = useFeeServicePaused();
  const awaySub =
    REAL_CHAIN && feePaused && sent && !received && proof !== 'checking' && !anchoredNow
      ? t('app.plant.date.midnightAway')
      : '';
  const instantSub = [awaySub, ...instantLinesHere(instant, anchoredNow, tr)].filter(Boolean).join(' ');
  // One plain line for the record's date (fresh-eyes review, 12 Nov): "waiting: …" until its
  // batch has a date, "dated …" once it has. The words around the value only; what the value
  // says comes from recordDateRow as before.
  // Two values say it in their own words (review of ux-polish, 13 Nov): a batch still waiting
  // for its stamp ("waiting: in a batch, waiting for …" said it twice), and a date the registry
  // reports without giving the day ("dated on date not given").
  const reportedDay = (() => {
    if (proof === 'checking' || proof.status === 'none' || proof.status === 'pending') return undefined;
    const at = proof.proof.anchor?.anchoredAt;
    return at && !Number.isNaN(Date.parse(at)) ? at : undefined;
  })();
  const datedValue =
    proof === 'checking' || dated.mark === 'failed' || !sent || proofUnreachable(proof)
      ? dated.value
      : proof.status === 'pending'
        ? t('app.plant.date.inBatch')
        : dated.mark === 'wait'
          ? t('app.plant.date.waiting', { what: dated.value })
          : dated.mark === 'reported' && !reportedDay
            ? t('app.plant.date.reportedNoDay')
            : t('app.plant.date.dated', { what: dated.value });
  const batch = {
    done: dated.mark === 'done',
    mark: dated.mark,
    value: datedValue,
    // Shown beside its own timestamp lines, never pushed out by them.
    ...(dated.caution ? { caution: dated.caution } : {}),
  };

  // And one line for proof you hold it: the key's own date stamp, on its own row, never mixed
  // into the record's date. Same facts as keyStampLine (the key's anchor, and the retry queue).
  // Shown whenever the chain features are on, as main's key-stamp line was, keys or not.
  const holdRow = (k?: RecordKeys) =>
    k?.anchor
      ? {
          done: true,
          mark: 'done' as RowMark,
          value:
            k.anchor.anchoredAt === undefined
              ? t('app.plant.done')
              : t('app.plant.hold.dated', { date: tr.date(k.anchor.anchoredAt) }),
        }
      : {
          done: false,
          mark: 'wait' as RowMark,
          value: retry
            ? retry.stopped === 'sent'
              ? t('app.plant.hold.maySent')
              : retry.stopped === 'cannot'
                ? t('app.plant.hold.cannot')
                : t('app.plant.hold.retrying')
            : t('app.plant.hold.notYet'),
        };

  const rows: {
    done: boolean;
    mark?: RowMark;
    id: string;
    label: string;
    value: string;
    sub?: string;
    caution?: string;
  }[] = [
    ...(received
      ? []
      : [
          {
            ...batch,
            id: 'Record dated',
            label: t('app.plant.recordDate'),
            ...(!sent && !online
              ? { sub: goesWords(tr) }
              : instantSub
                ? { sub: instantSub }
                : dated.sub
                  ? { sub: dated.sub }
                  : {}),
          },
          ...(REAL_CHAIN ? [{ ...holdRow(keys), id: 'Proof you hold it', label: t('app.plant.holdProof') }] : []),
          // Under the dates: a date shows a description existed; the DNA report is what ties
          // the record to the plant itself.
          {
            ...dnaReportRow(dna.tie, dna.date, arrived, waiting, tr),
            ...(dnaIsNext ? { sub: undefined } : {}),
          },
        ]),
    received
      ? labReceiptRow(receipt as LabReceipt | null | undefined, tr)
      : breederReceiptRow(receipt as BreederReceipt | null | undefined, tr),
    ...(received && LAB_RESULTS_ENABLED ? [labSentRow(labSent, labSentEver, tr)] : []),
    ...(REAL_CHAIN && keys
      ? [
          {
            // Held by a checked backup, or covered by the record's locked copy under a backed-up
            // vault key: the page's one answer (`covered`, above).
            done: covered,
            id: 'Backup checked',
            label: t('app.plant.backupChecked'),
            value: keys.backedUpAt
              ? tr.date(keys.backedUpAt)
              : covered
                ? t('app.plant.coveredByBackup')
                : t('app.plant.notYet'),
          },
        ]
      : []),
  ];
  // The specimen sheet's stamp, pressed in its top right corner: gold once the record's
  // date is checked on Midnight, a dashed PRACTICE stamp for a test network's date, and the
  // nothing before then: the record's date line says it is waiting, and a third "not dated
  // yet" beside it read as a contradiction (review, 12 Nov). Not on a record received from
  // someone else: that record's date is the sender's.
  const anchored = proof !== 'checking' && proof.status === 'anchor-reported' ? proof.proof.anchor : undefined;
  const checkedAt =
    anchor !== undefined && anchor !== 'checking' && anchor.status === 'checked' ? anchor.blockTime : undefined;
  // Gold DATED only for a date not on a test network and not from a contract still in testing.
  const stampState = stampStateFor(anchor, anchored?.network ?? '') ?? 'dated';
  const stamp = received
    ? undefined
    : checkedAt !== undefined
      ? {
          state: stampState,
          word: t(STAMP_WORD[stampState]),
          date: tr.date(checkedAt, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
        }
      : undefined;
  const STAMP = { xs: 72, sm: 92 };
  return (
    <Paper sx={{ px: { xs: 2, md: 2.5 }, py: { xs: 1, md: 1.25 }, position: 'relative' }} data-specimen-sheet="">
      {stamp && (
        <DatedStamp
          {...stamp}
          pressKey={record.id}
          size={STAMP}
          sx={{ position: 'absolute', top: { xs: 10, sm: 12 }, right: { xs: 10, sm: 16 }, zIndex: 1 }}
        />
      )}
      {rows.map((r, i) => (
        <Row
          key={r.id}
          {...r}
          last={i === rows.length - 1}
          stampRoom={
            stamp && i === 0
              ? {
                  pr: { xs: `${STAMP.xs + 4}px`, sm: `${STAMP.sm + 12}px` },
                  minHeight: { xs: STAMP.xs + 8, sm: STAMP.sm + 8 },
                }
              : undefined
          }
        />
      ))}
    </Paper>
  );
};

/** One thing to do: the section's icon, the words, and nothing else to decode. */
export const ActionRow: React.FC<{
  section: Section;
  label: string;
  hint?: string;
  tag?: string;
  last?: boolean;
  onClick: () => void;
}> = ({ section, label, hint, tag, onClick }) => {
  const s = SECTIONS[section];
  const name = useSectionName(section);
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        width: '100%',
        justifyContent: 'flex-start',
        textAlign: 'left',
        minHeight: 56,
        // Rows are told apart by their height and icon, not by a rule under each one.
        borderRadius: 2,
        px: { xs: 1, md: 1.25 },
        '&:hover, &.Mui-focusVisible': { background: color.surfaceQuiet },
      }}
    >
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', width: '100%', px: 0.5 }}>
        <s.Icon sx={{ color: s.color }} aria-label={name} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body1" className="vc-short" sx={{ fontWeight: 700 }}>
            {label}
          </Typography>
          {hint && (
            <Typography variant="caption" color="text.secondary">
              {hint}
            </Typography>
          )}
        </Box>
        {tag && (
          <Typography
            variant="caption"
            sx={{ fontWeight: 700, px: 1, py: 0.25, borderRadius: 5, background: color.warnTint, color: color.warn }}
          >
            {tag}
          </Typography>
        )}
        <ChevronIcon sx={{ color: 'text.secondary' }} />
      </Stack>
    </ButtonBase>
  );
};
