// The page that checks a lab result file (/check-lab-result; veilcore/lab-result.ts). Everything is
// checked in this browser: the statement's form, its binding into the record the lab signed, the
// call in the field set, and the signature the claims contract would accept. "Find the lab's
// name" sends the result's code (in the file) to the registry for the lab's own binding naming
// its key (claims-key.ts findBinding), printed in the wording every page uses for signers.
// The checker's own records are read only when they press "Find the record…", or by themselves
// when the lab key in this browser made the signature (signed-here.ts, worked out here with
// nothing sent): either reads them with the holder key, and the page says it is looking. Behind
// the same switch as lab signing (LAB_SIGNING_ENABLED). Several files can be chosen at once, so a
// viability result's after-sample is read beside the before-sample it names (the pair).
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useId, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, Container, Paper, Stack, Typography } from '@mui/material';
import { useT } from '../../i18n/app';
import { CheckYourself, MakeYourOwn } from '../verify/CheckParts';
import type { AppKey } from '../../i18n/app/en';
import {
  openingMatches,
  readMarkOpening,
  readResultsText,
  replacedBy,
  resultCode,
  viabilityPairs,
  type LabResultBundle,
  type MarkResult,
  type ProblemCode,
  type ViabilityPair,
  type ViabilityResult,
} from '../../veilcore/lab-result';
import type { LabSigner } from '../../veilcore/claim-link';
import { signerLabel, type ResolvedAttestation } from '../../veilcore/attesters';
import { labIdentitySeverity } from '../../veilcore/lab-identity-words';
import { NameCheckText } from '../NameCheckText';
import { createRecord, useRecords, useRecordsLoaded } from '../../veilcore/records';
import { SealConsent } from '../flow/SealConsent';
import { keyShort } from '../../veilcore/lab-key-text';
import { ResultFacts, callWords } from './ResultFacts';
import { seen } from '../document/DocumentParts';
import { withdrawnWords } from './signer-words';
import { LAB_SIGNING_ENABLED, VIABILITY_RESULTS_ENABLED } from '../../config/network';

const short = (h: string) => `${h.slice(0, 8)}…${h.slice(-6)}`;

type Read = { ok: true; bundle: LabResultBundle } | { ok: false; code: ProblemCode; message: string };

/** Whose key signed it, from the lab's own binding at the registry, checked here. */
/**
 * Whose key signed it, from the lab's own binding at the registry, checked here. Looked up only
 * when the checker asks: the lookup sends the result's code to the registry.
 */
const useSigner = (b: LabResultBundle, asked: boolean): LabSigner | undefined => {
  const [s, setS] = useState<LabSigner>();
  useEffect(() => {
    let live = true;
    setS(undefined);
    if (!asked) return;
    void (async () => {
      try {
        const [{ attestationsFor }, { findBinding }, { keyFromHex }] = await Promise.all([
          import('../../veilcore/attesters'),
          import('../../veilcore/claims-key'),
          import('../../veilcore/lab-attest'),
        ]);
        const key = keyFromHex(b.signature.key);
        const list = await attestationsFor(b.signature.record, { claimsKeyBindings: true });
        if (live)
          setS(
            key
              ? findBinding(list, b.signature.record, key, b.statement.subject, [], b.statement.bindingSalt)
              : { kind: 'none' },
          );
      } catch {
        if (live) setS({ kind: 'none' });
      }
    })();
    return () => {
      live = false;
    };
  }, [b, asked]);
  return s;
};

const Dispute: React.FC<{ seal: string }> = ({ seal }) => {
  const { t } = useT();
  const pick = useRef<HTMLInputElement>(null);
  const [answer, setAnswer] = useState<'yes' | 'no' | 'bad'>();
  const [n, setN] = useState(0);
  return (
    <Box sx={{ border: '1px dashed', borderColor: 'divider', borderRadius: 2, p: 1.5 }} data-mark-dispute="">
      <Typography variant="body2" sx={{ fontWeight: 700 }}>
        {t('app.lr.check.disputeTitle')}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        {t('app.lr.check.disputeText')}
      </Typography>
      <Button size="small" variant="outlined" onClick={() => pick.current?.click()} sx={{ minHeight: 40 }}>
        {t('app.lr.check.disputeChoose')}
      </Button>
      <input
        ref={pick}
        type="file"
        hidden
        data-opening-input=""
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          void f.text().then((text) => {
            const o = readMarkOpening(text);
            if (!o) return setAnswer('bad');
            setN(o.sequence.length);
            setAnswer(openingMatches(o, seal) ? 'yes' : 'no');
          });
        }}
      />
      {answer && (
        <Alert
          severity={answer === 'yes' ? 'success' : 'error'}
          variant="outlined"
          sx={{ mt: 1 }}
          data-mark-answer={answer}
        >
          {answer === 'yes'
            ? t('app.lr.check.disputeYes', { n: String(n) })
            : answer === 'no'
              ? t('app.lr.check.disputeNo')
              : t('app.lr.check.disputeBad')}
        </Alert>
      )}
    </Box>
  );
};

/** An after-sample beside the before-sample it names: paired only under SPEC 11.12's rules. */
const PairLine: React.FC<{ after: LabResultBundle; pair: ViabilityPair }> = ({ after, pair }) => {
  const tr = useT();
  const { t } = tr;
  if (pair.state === 'broken') {
    // A withdrawn or replaced result is no longer evidence about the other: say which, and why.
    // When one of the two replaced the other, say that, rather than name the same result twice.
    const side = pair.side === 'before' ? 'Before' : 'After';
    const k = pair.self
      ? `app.lr.check.pairSelf${side}`
      : `app.lr.check.pair${pair.reason === 'retraction' ? 'Withdrawn' : 'Replaced'}${side}`;
    return (
      <Alert
        severity="warning"
        variant="outlined"
        sx={{ mb: 2 }}
        data-viability-pair="broken"
        data-pair-side={pair.side}
        data-pair-self={pair.self ? 'yes' : undefined}
      >
        {t(k as AppKey, { code: short(pair.code), by: short(pair.by) })}
      </Alert>
    );
  }
  if (pair.state !== 'paired')
    return (
      <Alert severity="info" variant="outlined" sx={{ mb: 2 }} data-viability-pair={pair.state}>
        {t(pair.state === 'missing' ? 'app.lr.check.pairMissing' : 'app.lr.check.pairNot', { code: short(pair.code) })}
      </Alert>
    );
  const before = pair.before.statement.result as ViabilityResult;
  const ver = (m: { id: string; version: string }) => `${seen(m.id)} (${m.version})`;
  return (
    <Alert severity="info" variant="outlined" sx={{ mb: 2 }} data-viability-pair="paired">
      {t('app.lr.check.paired', {
        code: short(resultCode(pair.before)),
        batch: seen((after.statement.result as ViabilityResult).batch),
        target: seen(before.target),
        before: callWords(pair.before.statement, tr),
        after: callWords(after.statement, tr),
      })}
      <Typography variant="body2" sx={{ mt: 1 }} data-viability-pair-method={pair.methodsDiffer ? 'differ' : 'same'}>
        {pair.methodsDiffer
          ? t('app.lr.check.pairMethodsDiffer', {
              before: ver(pair.before.statement.method),
              after: ver(after.statement.method),
            })
          : t('app.lr.check.pairMethodSame', { method: ver(after.statement.method) })}
      </Typography>
      {!before.detected && (
        <Typography variant="body2" sx={{ mt: 1 }} data-viability-pair-flat="">
          {t('app.lr.check.pairBothNone')}
        </Typography>
      )}
    </Alert>
  );
};

const OneChecked: React.FC<{
  bundle: LabResultBundle;
  replaced?: { by: string; reason: string };
  inFile: Set<string>;
  pair?: ViabilityPair;
}> = ({ bundle: b, replaced, inFile, pair }) => {
  const tr = useT();
  const { t } = tr;
  const [lookUp, setLookUp] = useState(false);
  const signer = useSigner(b, lookUp);
  const all = useRecords();
  const code = resultCode(b);
  const loaded = useRecordsLoaded();
  const [asked, setAsked] = useState(false);
  const have = all.find((r) => r.labSignature?.record === code);
  // Signed with the lab key this browser holds (mainnet lab run, step 11): said at once, from
  // the key alone, and its record is looked up without a button. Records aren't loaded on this
  // page until asked, and a record's binding id is there only once its name was posted, so the
  // line used to wait on both. The lookup sends the holder key, which here is the lab's own.
  const [signedHere, setSignedHere] = useState(false);
  useEffect(() => {
    let live = true;
    setSignedHere(false);
    void import('../../veilcore/signed-here')
      .then(({ signedInThisBrowser }) => signedInThisBrowser(b.signature.key))
      .then((mine) => {
        if (live) setSignedHere(mine);
      })
      .catch(() => {
        if (live) setSignedHere(false);
      });
    return () => {
      live = false;
    };
  }, [b]);
  const mineSubject = all.find((r) => r.recordFingerprint === b.statement.subject && !r.labResult);
  const [busy, setBusy] = useState(false);
  // This page doesn't read the person's records by itself: that sends the holder key, which
  // here would tie the holder to the result being checked. It does when they ask to add it.
  const find = async () => {
    setAsked(true);
    const { startRecordSync } = await import('../../veilcore/records');
    startRecordSync();
  };
  useEffect(() => {
    if (signedHere && !loaded && !asked) void find();
  }, [signedHere, loaded, asked]);
  // The signer and its key's level (docs/lab-identity-levels.md): the box is green only for a
  // listing match, and the level is said in words under the name.
  const boundLabel =
    signer?.kind === 'bound'
      ? signerLabel(signer.attestation as ResolvedAttestation, 'Signed by', Date.now(), tr)
      : null;
  const who = !lookUp
    ? ''
    : signer === undefined
      ? t('app.lr.check.looking')
      : signer.kind === 'bound'
        ? `${boundLabel?.lead ?? ''}${t('app.common.period')}`
        : signer.kind === 'retracted'
          ? withdrawnWords(signer, true, tr)
          : signer.kind === 'conflict'
            ? t('app.claim.check.labConflict')
            : t('app.claim.check.labUnidentified');
  const rep = b.statement.replaces;
  const consentId = useId();
  const add = async () => {
    setBusy(true);
    try {
      const { recordInputFor } = await import('../../veilcore/lab-result-sign');
      // A copy (records.ts StrainRecord.copy): the lab that signed it keeps this result as a
      // record it holds, so the proof code is the lab's on VeilCore and stays inside this copy.
      createRecord({ ...(await recordInputFor(b)), copy: true });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Paper
      sx={{ p: { xs: 2, md: 3 } }}
      data-lab-result-checked=""
      data-signer={signer?.kind ?? (lookUp ? 'checking' : 'not-asked')}
    >
      <Alert
        severity={
          boundLabel
            ? labIdentitySeverity(boundLabel.identity.level)
            : signer?.kind === 'retracted'
              ? 'warning'
              : 'info'
        }
        variant="outlined"
        sx={{ mb: 2 }}
        data-lab-name={signer?.kind ?? (lookUp ? 'looking' : 'not-asked')}
      >
        {who ? `${who} ` : ''}
        {t('app.attest.signedBy', { key: keyShort(b.signature.key) })}
        {boundLabel && <NameCheckText label={boundLabel} />}
        {/* Signed before binding salts: there is no name binding this page would read (SPEC 11.12). */}
        {!b.statement.bindingSalt && (
          <Typography variant="body2" sx={{ mt: 1 }} data-lab-name-unsalted="">
            {t('app.lr.check.noSalt')}
          </Typography>
        )}
        {!lookUp && b.statement.bindingSalt && (
          <Box sx={{ mt: 1 }}>
            <Typography variant="body2" sx={{ mb: 1 }}>
              {t('app.lr.check.nameText')}
            </Typography>
            <Button
              size="small"
              variant="outlined"
              onClick={() => setLookUp(true)}
              sx={{ minHeight: 40 }}
              data-lab-name-find=""
            >
              {t('app.lr.check.nameFind')}
            </Button>
          </Box>
        )}
      </Alert>
      {replaced && (
        <Alert severity="warning" variant="outlined" sx={{ mb: 2 }} data-replaced-by="">
          {t('app.lr.check.replacedBy', {
            code: short(replaced.by),
            reason: t(`app.lr.reason.${replaced.reason}` as AppKey),
          })}
        </Alert>
      )}
      {rep && !inFile.has(rep.result) && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {t('app.lr.check.namesOther', { code: short(rep.result) })}
        </Typography>
      )}
      {pair && <PairLine after={b} pair={pair} />}
      <ResultFacts statement={b.statement} code={code} />
      {b.statement.kind === 'dna-mark' && (
        <Box sx={{ mt: 2 }}>
          <Dispute seal={(b.statement.result as MarkResult).seal} />
        </Box>
      )}
      {/* Signed with this browser's lab key: said from the key alone. "It is in your records" only
          once a record here holds it; with none (deleted, or a key restored without its
          records), the usual answers follow. */}
      {signedHere && !have && (
        <Typography variant="body2" sx={{ mt: 2 }} data-lab-result-signed-here="">
          {t('app.lr.check.signedHere')}
        </Typography>
      )}
      {signedHere && !have && !loaded && (
        <Typography variant="body2" color="text.secondary" data-lab-result-auto-finding="">
          {t('app.lr.check.autoFinding')}
        </Typography>
      )}
      {have ? (
        <Box sx={{ mt: 2 }}>
          {(signedHere || have.labResult?.bindingId) && (
            <Typography variant="body2" sx={{ mb: 0.5 }} data-lab-result-yours="">
              {t('app.lr.check.yours')}
            </Typography>
          )}
          <Button component={RouterLink} to={`/record/${have.id}`} sx={{ minHeight: 44 }}>
            {t('app.lr.check.open')}
          </Button>
        </Box>
      ) : mineSubject ? (
        <Box sx={{ mt: 2 }}>
          <Typography variant="body2" color="text.secondary">
            {t('app.lr.check.addText')}
          </Typography>
          <Button
            variant="contained"
            disabled={busy}
            onClick={() => void add()}
            sx={{ mt: 1, minHeight: 44 }}
            data-lab-result-add=""
            aria-describedby={consentId}
          >
            {t('app.lr.check.add')}
          </Button>
          <SealConsent id={consentId} mt={0.5} />
        </Box>
      ) : !loaded ? (
        // Already looking by itself when this browser's key signed it (said above).
        !signedHere && (
          <Box sx={{ mt: 2 }}>
            <Button
              variant="outlined"
              disabled={asked}
              onClick={() => void find()}
              sx={{ minHeight: 44 }}
              data-lab-result-find=""
            >
              {asked ? t('app.lr.check.finding') : t('app.lr.check.find')}
            </Button>
          </Box>
        )
      ) : (
        asked && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }} data-lab-result-not-yours="">
            {t('app.lr.check.notYours')}
          </Typography>
        )
      )}
    </Paper>
  );
};

export const LabResultCheck: React.FC = () => {
  const { t } = useT();
  const pick = useRef<HTMLInputElement>(null);
  const [read, setRead] = useState<readonly Read[]>();
  const ok = (read ?? []).filter((r): r is Extract<Read, { ok: true }> => r.ok).map((r) => r.bundle);
  const replaced = replacedBy(ok);
  const pairs = viabilityPairs(ok);
  const inFile = new Set(ok.map(resultCode));
  return (
    <Box sx={{ bgcolor: 'background.default' }} data-lab-result-check="">
      <Container component="main" maxWidth="sm" sx={{ py: { xs: 5, md: 8 }, overflowWrap: 'anywhere' }}>
        <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
          {t('app.lr.check.title')}
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
          {t('app.lr.check.intro')}
        </Typography>
        <CheckYourself sx={{ mt: -1.5, mb: 3 }} />
        {!LAB_SIGNING_ENABLED ? (
          <Alert severity="info" variant="outlined" data-lab-results-off="">
            {t('app.lr.tools.testOnly')}
          </Alert>
        ) : (
          <>
            <Button
              variant="contained"
              size="large"
              onClick={() => pick.current?.click()}
              sx={{ mb: 3, minHeight: 48 }}
            >
              {t('app.lr.check.choose')}
            </Button>
            <input
              ref={pick}
              type="file"
              multiple
              hidden
              data-result-input=""
              onChange={(e) => {
                // Several files read as one set: a before-sample and its after-sample pair up.
                const files = Array.from(e.target.files ?? []);
                e.target.value = '';
                setRead(undefined);
                if (files.length)
                  void Promise.all(files.map((f) => f.text().then(readResultsText))).then((all) =>
                    // The same result chosen twice is shown once.
                    setRead(
                      all
                        .flat()
                        .filter(
                          (r, i, a) =>
                            !r.ok || a.findIndex((x) => x.ok && resultCode(x.bundle) === resultCode(r.bundle)) === i,
                        ),
                    ),
                  );
              }}
            />
            <Stack spacing={2.5}>
              {(read ?? []).map((r, i) =>
                r.ok && r.bundle.statement.kind === 'viability' && !VIABILITY_RESULTS_ENABLED ? (
                  // Not read on a network where viability results are off (config/network.ts).
                  <Alert key={`off${i}`} severity="info" variant="outlined" data-lab-result-viability-off="">
                    {t('app.lr.check.viabilityTestOnly')}
                  </Alert>
                ) : r.ok ? (
                  <OneChecked
                    key={resultCode(r.bundle)}
                    bundle={r.bundle}
                    replaced={replaced.get(resultCode(r.bundle))}
                    inFile={inFile}
                    pair={pairs.get(resultCode(r.bundle))}
                  />
                ) : (
                  <Alert key={`bad${i}`} severity="error" variant="outlined" data-lab-result-bad={r.code}>
                    {t('app.lr.check.bad', { problem: t(`app.lr.problem.${r.code}` as AppKey) })}
                  </Alert>
                ),
              )}
            </Stack>
          </>
        )}
        <MakeYourOwn />
      </Container>
    </Box>
  );
};
