// An offspring royalty on chain (docs/agreements-live.md, 6).
//
// A license whose terms carry a royalty on offspring becomes an obligation on Midnight
// against the licensee's own record of the genetics (a plant, an animal or a strain): the licensee names that record over the
// deal's channel, the breeder proposes the obligation, the licensee accepts it, and only the
// breeder can release it. From then on every record both holders confirm as its descendant
// shows it when anyone checks the line (verify.ts, rule 3).
//
// The obligation is the agreement's fingerprint: it names nothing, and only the two parties
// can say which agreement it is.
// SPDX-License-Identifier: Apache-2.0

import React, { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { hexBytes, useRecordKeys } from '../../veilcore/record-keys';
import { useRecords, type StrainRecord } from '../../veilcore/records';
import { recordTitle } from '../../veilcore/animal-profile';
import { say, type DealEntry, type DealParty } from '../../veilcore/deal-client';
import { useChainCall } from '../chain/useChainCall';
import { ChainStatusLine } from '../chain/ChainStatusLine';
import { ConfirmInline } from './DealSteps';
import { rich, useT } from '../../i18n/app';
import type { AppKey } from '../../i18n/app/en';
import { forKind, type RecordKind } from '../../i18n/translate';
import type { LicenseTerms } from '../../veilcore/licenses';
import { currencyOf, isControlledTerms, offspringOf, ruleText } from '../../veilcore/royalty-terms';
import { DisclosureReceipt } from '../chain/DisclosureReceipt';
import type { ReceiptCircuit } from '../../veilcore/onchain-receipt';
import { CODE_FONT } from '../../config/theme';

/** The steps each side can send from here, by the obligation's status. */
const RECEIPT_FOR: Record<string, readonly ReceiptCircuit[]> = {
  'issuer:none': ['proposeObligation'],
  'issuer:proposed': ['withdrawObligation'],
  'issuer:in-force': ['discharge'],
  'licensee:proposed': ['acceptObligation', 'rejectObligation'],
};

type Status = 'none' | 'proposed' | 'in-force';

/** What the licensee's picker calls a record: what its own page calls it (an animal's name, or its ID). */
export const pickerName = (records: readonly StrainRecord[], recordId: string): string => {
  const r = records.find((x) => x.id === recordId);
  return (r && recordTitle(r)) || recordId;
};

/**
 * The words of the obligation line. The licensee's own page says "Your record", and that a
 * proposal is theirs to answer; the licensor's says "Their record", or after a hand-on, whose
 * record it was before.
 */
export const obligationWords = (
  side: 'issuer' | 'licensee',
  fromEarlier: boolean,
  status: Status | undefined,
  holdsRecord: boolean,
): { line: AppKey; state: AppKey } => ({
  line:
    side === 'licensee'
      ? 'app.lic.off.ownRecord'
      : fromEarlier
        ? 'app.lic.off.earlierRecord'
        : 'app.lic.off.theirRecord',
  state:
    status === 'in-force'
      ? 'app.lic.off.inForce'
      : status === 'proposed'
        ? side === 'licensee' && holdsRecord
          ? 'app.lic.off.proposedYou'
          : fromEarlier
            ? 'app.lic.off.proposedEarlier'
            : 'app.lic.off.proposed'
        : status === 'none'
          ? 'app.lic.off.notYet'
          : 'app.lic.off.checking',
});

const statusOf = async (record: string, obligation: string, beneficiary: string): Promise<Status> => {
  const { latestLedger } = await import('../../veilcore/license-invites');
  const { obligationKeyOf } = await import('../../veilcore/chain/actions');
  const l = await latestLedger();
  const k = hexBytes(obligationKeyOf(record, obligation, beneficiary));
  return l.openObligations.member(k) ? 'in-force' : l.pendingObligations.member(k) ? 'proposed' : 'none';
};

export const OffspringRoyalty: React.FC<{
  side: 'issuer' | 'licensee';
  party: DealParty;
  entries: readonly DealEntry[] | undefined;
  refresh: () => void;
  /** The agreement's terms: the royalty on offspring is worded from them. */
  terms: LicenseTerms;
  /** The agreement's fingerprint: the obligation itself. */
  obligation: string;
  /** The breeder's record identity: the beneficiary. */
  beneficiary: string;
  /** The breeder's record secret (issuer side only). */
  issuerSecret?: string;
  /** What the licensed record is about (the terms' subject), for its words. */
  kind?: RecordKind;
  /**
   * The licensor's side after a hand-on: the deal with the holder it was handed on from. The
   * obligation stays on that holder's record until the breeder releases it, so it still shows
   * here while the new holder hasn't named a record of their own.
   */
  earlier?: { holder: string; entries: readonly DealEntry[] | undefined };
}> = ({ side, party, entries, refresh, terms, obligation, beneficiary, issuerSecret, kind = 'plant', earlier }) => {
  const tr = forKind(useT(), kind);
  const rule = offspringOf(terms)?.rule;
  const pct = rule ? ruleText(rule, currencyOf(terms), tr, isControlledTerms(terms)) : '';
  const allKeys = useRecordKeys();
  const named = (es: readonly DealEntry[] | undefined) =>
    [...(es ?? [])].reverse().find((e) => e.type === 'plant-record' && e.from === 'licensee') as
      | Extract<DealEntry, { type: 'plant-record' }>
      | undefined;
  const current = named(entries);
  const before = side === 'issuer' && !current ? named(earlier?.entries) : undefined;
  const plant = current ?? before;
  const [status, setStatus] = useState<Status>();
  const [pick, setPick] = useState('');
  const call = useChainCall<unknown>({ about: [obligation] });

  const check = useCallback(() => {
    if (!plant) return;
    void statusOf(plant.recordIdentity, obligation, beneficiary)
      .then(setStatus)
      .catch(() => undefined);
  }, [plant, obligation, beneficiary]);
  useEffect(() => {
    check();
    const t = setInterval(check, 30_000);
    return () => clearInterval(t);
  }, [check]);

  // The licensee's own anchored records held here: what it can name. Called what the record's
  // own page calls it (an animal's name, or its individual ID), read as the records load.
  const records = useRecords();
  const mine = Object.values(allKeys)
    .filter((k) => k.anchor)
    .map((k) => ({ identity: k.anchor!.identity, name: pickerName(records, k.recordId), secret: k.recordSecret }));
  const myPlant = plant ? mine.find((m) => m.identity === plant.recordIdentity) : undefined;
  const words = obligationWords(side, Boolean(before), status, Boolean(myPlant));

  const after = async <T,>(p: Promise<T>) => {
    const out = await p;
    check();
    return out;
  };

  // What the button below puts on Midnight, by whose turn it is (DisclosureReceipt).
  const receiptCircuits: readonly ReceiptCircuit[] | undefined =
    side === 'issuer'
      ? issuerSecret
        ? RECEIPT_FOR[`issuer:${status}`]
        : undefined
      : myPlant
        ? RECEIPT_FOR[`licensee:${status}`]
        : undefined;
  return (
    <Stack spacing={1.25}>
      <Box>
        <Typography variant="subtitle2">{tr.t('app.lic.off.title', { pct })}</Typography>
        <Typography variant="body2" color="text.secondary">
          {tr.t('app.lic.off.intro')}
        </Typography>
      </Box>

      {!plant &&
        side === 'licensee' &&
        (mine.length === 0 ? (
          <Alert severity="info" variant="outlined">
            {tr.t('app.lic.off.dateFirst')} <RouterLink to="/new">{tr.t('app.lic.off.datePlant')}</RouterLink>
          </Alert>
        ) : (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField
              select
              size="small"
              label={tr.t('app.lic.off.yourRecord')}
              value={pick}
              onChange={(e) => setPick(e.target.value)}
              sx={{ minWidth: 240 }}
            >
              {mine.map((m) => (
                <MenuItem key={m.identity} value={m.identity}>
                  {m.name}
                </MenuItem>
              ))}
            </TextField>
            <Button
              variant="outlined"
              disabled={!pick || call.busy}
              onClick={() =>
                void call.run(async () => {
                  const m = mine.find((x) => x.identity === pick)!;
                  await say(party, { type: 'plant-record', recordIdentity: m.identity, name: m.name });
                  refresh();
                  return true;
                })
              }
            >
              {tr.t('app.lic.off.nameIt')}
            </Button>
          </Stack>
        ))}
      {(!plant || (before && status === 'none')) && side === 'issuer' && (
        <Typography variant="body2" color="text.secondary">
          {tr.t('app.lic.off.waitName')}
        </Typography>
      )}

      {plant && !(before && status === 'none') && (
        <Typography variant="body2" data-obligation-line="">
          {rich(
            tr.t(words.line),
            { b: (c) => <b>{c}</b> },
            {
              holder: earlier?.holder ?? '',
              // On the licensee's own page, the name this device knows the record by.
              name: (side === 'licensee' && myPlant?.name) || plant.name,
              key: <span style={{ fontFamily: CODE_FONT }}>{plant.recordIdentity.slice(0, 8)}…</span>,
              state: tr.t(words.state, { holder: earlier?.holder ?? '' }),
            },
          )}
        </Typography>
      )}

      {plant && receiptCircuits && !(before && status === 'none') && (
        <DisclosureReceipt circuits={receiptCircuits} dense />
      )}
      {plant && !before && side === 'issuer' && issuerSecret && status === 'none' && (
        <Button
          variant="contained"
          disabled={call.busy}
          sx={{ alignSelf: 'flex-start' }}
          onClick={() =>
            void call.run(async (progress) => {
              const { proposeObligationOnChain } = await import('../../veilcore/chain/actions');
              return after(
                proposeObligationOnChain(hexBytes(issuerSecret), plant.recordIdentity, obligation, {
                  progress,
                  about: call.about,
                }),
              );
            })
          }
        >
          {tr.t('app.lic.off.put')}
        </Button>
      )}
      {plant && side === 'issuer' && issuerSecret && status === 'proposed' && (
        <Button
          color="inherit"
          disabled={call.busy}
          sx={{ alignSelf: 'flex-start' }}
          onClick={() =>
            void call.run(async (progress) => {
              const { withdrawObligationOnChain } = await import('../../veilcore/chain/actions');
              return after(
                withdrawObligationOnChain(hexBytes(issuerSecret), plant.recordIdentity, obligation, {
                  progress,
                  about: call.about,
                }),
              );
            })
          }
        >
          {tr.t('app.lic.off.takeBack')}
        </Button>
      )}
      {plant && side === 'issuer' && issuerSecret && status === 'in-force' && (
        <ConfirmInline
          label={tr.t('app.lic.off.release')}
          question={tr.t('app.lic.off.releaseQ')}
          confirmLabel={tr.t('app.lic.off.releaseYes')}
          disabled={call.busy}
          onConfirm={() =>
            void call.run(async (progress) => {
              const { dischargeOnChain } = await import('../../veilcore/chain/actions');
              return after(
                dischargeOnChain(hexBytes(issuerSecret), plant.recordIdentity, obligation, {
                  progress,
                  about: call.about,
                }),
              );
            })
          }
        />
      )}

      {plant && side === 'licensee' && status === 'proposed' && myPlant && (
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <Button
            variant="contained"
            disabled={call.busy}
            onClick={() =>
              void call.run(async (progress) => {
                const { acceptObligationOnChain } = await import('../../veilcore/chain/actions');
                return after(
                  acceptObligationOnChain(hexBytes(myPlant.secret), obligation, beneficiary, {
                    progress,
                    about: call.about,
                  }),
                );
              })
            }
          >
            {tr.t('app.lic.off.accept')}
          </Button>
          <ConfirmInline
            label={tr.t('app.lic.off.decline')}
            question={tr.t('app.lic.off.declineQ')}
            confirmLabel={tr.t('app.lic.off.declineYes')}
            disabled={call.busy}
            onConfirm={() =>
              void call.run(async (progress) => {
                const { rejectObligationOnChain } = await import('../../veilcore/chain/actions');
                return after(
                  rejectObligationOnChain(hexBytes(myPlant.secret), obligation, beneficiary, {
                    progress,
                    about: call.about,
                  }),
                );
              })
            }
          />
        </Stack>
      )}
      <ChainStatusLine
        pending={call.pending}
        busy={call.busy}
        progress={call.progress}
        error={call.error}
        step="agreement"
      />
    </Stack>
  );
};
