// /settings/hand-over: change the locks (veilcore/hand-over.ts, docs/change-keys.md). Reached from
// Settings, where it is listed with a button of its own (security review B1, 3 Dec 2026).
//
// Two steps, in this order: save the new backup file and open it again (the new locks are in a
// checked file before anything uses them), then change the locks, with progress. It says first
// what it does and what it can't undo, and the change is confirmed once before it runs.
// SPDX-License-Identifier: Apache-2.0

import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Paper, Stack, TextField, Typography } from '@mui/material';
import DoneIcon from '@mui/icons-material/CheckCircle';
import { AppHeader } from '../AppHeader';
import { FlowFrame, ScreenHeading } from './FlowFrame';
import { useT } from '../../i18n/app';
import { errorWords } from '../../i18n/error-words';
import type { AppKey } from '../../i18n/app/en';
import { holderKeyIfAny } from '../../veilcore/holder';
import { vaultKeyIfAny } from '../../veilcore/vault';
import { downloadBackupAll } from '../../veilcore/backup';
import {
  HandOverProblem,
  canStop,
  isShownChange,
  stopHandOver,
  checkNewKeysBackup,
  confirmHandOver,
  newKeysBackupText,
  pendingHandOver,
  runHandOver,
  startHandOver,
  storedFormOf,
  type Finished,
  type Pending,
  type Step,
} from '../../veilcore/hand-over';
import { MIN_BACKUP_PASSWORD } from './BackupStep';

const problemKey = (e: unknown): AppKey =>
  e instanceof HandOverProblem
    ? e.words === 'onHold' && e.until
      ? 'app.handover.problem.onHoldUntil'
      : (`app.handover.problem.${e.words}` as AppKey)
    : 'app.handover.problem.refused';

export const HandOverPage: React.FC = () => {
  const tr = useT();
  const { t } = tr;
  const [pending, setPending] = useState<Pending | undefined>(() => pendingHandOver());
  const hasKeys = !!holderKeyIfAny() && !!vaultKeyIfAny();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<string>();
  const [checkPw, setCheckPw] = useState('');
  const [problem, setProblem] = useState<string>();
  const [checkProblem, setCheckProblem] = useState<string>();
  const [step, setStep] = useState<Step>();
  const [finished, setFinished] = useState<Finished>();
  const [codes, setCodes] = useState<{ old: string; new: string }>();
  const fileInput = useRef<HTMLInputElement>(null);
  const started = !!pending;
  const backedUp = pending?.backedUpAt !== undefined;

  const pwShort = pw.length > 0 && pw.length < MIN_BACKUP_PASSWORD;
  const pwReady = pw.length >= MIN_BACKUP_PASSWORD && pw === pw2;

  /**
   * VeilCore already refuses the old key (someone else changed the locks first, or VeilCore holds
   * them after a reversal): the new keys are made anyway, and the two codes VeilCore needs to
   * reverse it and name the new key are shown, now and whenever the page opens again.
   */
  const showBlocked = async (p: Pending) => {
    setProblem(t(p.blocked === 'onHold' ? 'app.handover.problem.heldNewKey' : 'app.handover.problem.elsewhere'));
    setCodes({ old: await storedFormOf(p.from), new: await storedFormOf(p.to) });
  };
  useEffect(() => {
    if (pending?.blocked) void showBlocked(pending);
    // Once, for the change kept from before.
  }, []);

  const save = async () => {
    setProblem(undefined);
    setSaving(true);
    try {
      // Nothing is made or saved for a server that can't change keys (an older one).
      const { pending: p } = await startHandOver();
      setPending(p);
      const text = await newKeysBackupText(p, pw);
      setSaved(downloadBackupAll(Date.now(), text, t('app.backup.shareTitle')));
      if (p.blocked) await showBlocked(p);
    } catch (e) {
      setProblem(problemText(e));
    } finally {
      setSaving(false);
    }
  };

  const check = async (file: File) => {
    const p = pendingHandOver();
    if (!p) return;
    setCheckProblem(undefined);
    // Typed again, as the backup step asks: the file is checked with what the person typed now.
    const r = await checkNewKeysBackup(p, file, checkPw);
    if (r.ok) setPending(pendingHandOver());
    else setCheckProblem(r.reason);
  };

  /** Another tab changed which change this browser keeps: show that one instead (eighth review). */
  const notShownAnyMore = (): boolean => {
    if (isShownChange(pending)) return false;
    window.location.reload();
    return true;
  };

  const run = async () => {
    if (notShownAnyMore()) return;
    if (!window.confirm(t('app.handover.confirm'))) return;
    // Again after the question, which can sit open for a while.
    if (notShownAnyMore()) return;
    setProblem(undefined);
    // While VeilCore refuses the old key, the codes stay up (fifth review).
    if (!pendingHandOver()?.blocked) setCodes(undefined);
    confirmHandOver();
    try {
      setFinished(await runHandOver(setStep));
      setPending(undefined);
    } catch (e) {
      // Waiting while VeilCore puts records back: said by its own notice below, kept on the change.
      setProblem(e instanceof HandOverProblem && e.words === 'keptCopies' ? undefined : problemText(e));
      // Changed by someone else, or held by VeilCore (runHandOver keeps that on the change): the
      // codes VeilCore needs to reverse it and name the new key.
      const p = pendingHandOver();
      setPending(p);
      if (p?.blocked) setCodes({ old: await storedFormOf(p.from), new: await storedFormOf(p.to) });
    } finally {
      setStep(undefined);
    }
  };

  const stop = () => {
    if (notShownAnyMore()) return;
    // Read again: another tab may have confirmed the change, or been refused, since this one
    // opened (then there is no Stop; seventh review).
    if (!canStop(pendingHandOver())) {
      setPending(pendingHandOver());
      return;
    }
    // One plain question first (sixth review): the saved file won't open anything after this.
    if (!window.confirm(t('app.handover.stopConfirm'))) return;
    // And again after the question, which can sit open for a while.
    if (notShownAnyMore()) return;
    if (!stopHandOver(pending)) {
      setPending(pendingHandOver());
      return;
    }
    setPending(undefined);
    setSaved(undefined);
    setPw('');
    setPw2('');
  };

  // A change's own problems in its own words; anything else (making the file, say) as it happened.
  const problemText = (e: unknown): string =>
    e instanceof HandOverProblem
      ? t(problemKey(e), {
          time: e.until ? tr.date(e.until, { dateStyle: 'medium', timeStyle: 'short' }) : '',
        })
      : errorWords(e, tr);

  const progress = (s: Step): string =>
    s.kind === 'sealing' || s.kind === 'sending'
      ? t(`app.handover.progress.${s.kind}`, { done: tr.num(s.done), of: tr.num(s.of) })
      : t(`app.handover.progress.${s.kind}`);

  if (finished) {
    return (
      <Box>
        <AppHeader />
        <FlowFrame section="log">
          <Stack spacing={2} data-handover-done="">
            <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
              <DoneIcon color="success" aria-hidden="true" sx={{ mt: 0.5 }} />
              <ScreenHeading>{t('app.handover.done.title')}</ScreenHeading>
            </Stack>
            <Typography variant="body1">{t('app.handover.done.text')}</Typography>
            {finished.copyDeleted === true && <Typography variant="body2">{t('app.handover.done.copy')}</Typography>}
            {finished.copyDeleted === false && (
              <Alert severity="warning" variant="outlined">
                {t('app.handover.done.copyFailed')}
              </Alert>
            )}
            <Typography variant="body2" color="text.secondary">
              {t('app.handover.others')}
            </Typography>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
              {/* A full load: everything this page knew was read with the old locks. */}
              <Button variant="contained" href="/records" sx={{ minHeight: 48 }} data-handover-records="">
                {t('app.handover.done.records')}
              </Button>
              <Button variant="outlined" color="inherit" href="/settings" sx={{ minHeight: 48 }}>
                {t('app.handover.done.settings')}
              </Button>
            </Stack>
          </Stack>
        </FlowFrame>
      </Box>
    );
  }

  return (
    <Box>
      <AppHeader />
      <FlowFrame section="log">
        <Stack spacing={2.5}>
          <ScreenHeading>{t('app.handover.title')}</ScreenHeading>
          <Typography variant="body1">{t('app.handover.lead')}</Typography>
          <Typography variant="body2">{t('app.handover.what')}</Typography>
          <Typography variant="body2" color="text.secondary" data-handover-cant="">
            {t('app.handover.cant')}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('app.handover.others')}
          </Typography>
          <Typography variant="body2" data-handover-first="">
            {t('app.handover.first')}
          </Typography>

          {!hasKeys && !started ? (
            <Alert severity="info" variant="outlined">
              {t('app.handover.problem.noKeys')}
            </Alert>
          ) : (
            <>
              {started && !saved && (
                <Alert severity="info" variant="outlined" data-handover-resume="">
                  {t('app.handover.resume')}
                </Alert>
              )}

              <Paper variant="outlined" sx={{ p: 2 }} data-handover-backup={backedUp ? 'checked' : 'waiting'}>
                <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
                  {t('app.handover.step.backup')}
                </Typography>
                {backedUp ? (
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }} role="status">
                    <DoneIcon color="success" fontSize="small" aria-hidden="true" />
                    <Typography variant="body2">{t('app.handover.checked')}</Typography>
                  </Stack>
                ) : (
                  <Stack spacing={1.25}>
                    <Typography variant="body2" color="text.secondary">
                      {t('app.handover.step.backupText')}
                    </Typography>
                    {!saved ? (
                      <>
                        <TextField
                          type="password"
                          label={t('app.backup.pw.label')}
                          value={pw}
                          onChange={(e) => setPw(e.target.value)}
                          error={pwShort}
                          helperText={pwShort ? t('app.backup.pw.short', { n: MIN_BACKUP_PASSWORD }) : undefined}
                          autoComplete="new-password"
                        />
                        <TextField
                          type="password"
                          label={t('app.backup.pw.again')}
                          value={pw2}
                          onChange={(e) => setPw2(e.target.value)}
                          error={pw2.length > 0 && pw2 !== pw}
                          helperText={pw2.length > 0 && pw2 !== pw ? t('app.backup.pw.mismatch') : undefined}
                          autoComplete="new-password"
                        />
                        <Typography variant="caption" color="text.secondary">
                          {t('app.backup.pw.keep')}
                        </Typography>
                        <Box>
                          <Button
                            variant="contained"
                            disabled={!pwReady || saving}
                            onClick={() => void save()}
                            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
                            sx={{ minHeight: 48 }}
                            data-handover-save=""
                          >
                            {saving ? t('app.handover.saving') : t('app.handover.save')}
                          </Button>
                        </Box>
                      </>
                    ) : (
                      <>
                        <Typography variant="body2" role="status">
                          {t('app.backup.pw.savedSub', { file: saved })}
                        </Typography>
                        <Typography variant="body2">{t('app.handover.checkText')}</Typography>
                        <TextField
                          type="password"
                          label={t('app.backup.pw.checkLabel')}
                          value={checkPw}
                          onChange={(e) => setCheckPw(e.target.value)}
                          autoComplete="off"
                        />
                        <input
                          ref={fileInput}
                          type="file"
                          accept="application/json,.json"
                          hidden
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) void check(f);
                          }}
                        />
                        <Box>
                          <Button
                            variant="contained"
                            disabled={checkPw.length === 0}
                            onClick={() => fileInput.current?.click()}
                            sx={{ minHeight: 48 }}
                            data-handover-check=""
                          >
                            {t('app.backup.openCopy')}
                          </Button>
                        </Box>
                        {checkProblem && (
                          <Alert severity="warning" variant="outlined">
                            {errorWords(checkProblem, tr)}
                          </Alert>
                        )}
                      </>
                    )}
                  </Stack>
                )}
                {started && !saved && !backedUp && (
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    {t('app.handover.problem.notBackedUp')}
                  </Typography>
                )}
              </Paper>

              <Paper variant="outlined" sx={{ p: 2 }} data-handover-change="">
                <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
                  {t('app.handover.step.change')}
                </Typography>
                {step ? (
                  <Stack spacing={1} role="status" aria-live="polite">
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <CircularProgress size={18} />
                      <Typography variant="body2" data-handover-step={step.kind}>
                        {progress(step)}
                      </Typography>
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      {t('app.handover.progress.keepOpen')}
                    </Typography>
                  </Stack>
                ) : (
                  <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
                    <Button
                      variant="contained"
                      color="error"
                      disabled={!backedUp}
                      onClick={() => void run()}
                      sx={{ minHeight: 48 }}
                      data-handover-run=""
                    >
                      {started && backedUp ? t('app.handover.resumeButton') : t('app.handover.start')}
                    </Button>
                    {/* Only before the new file is checked: nothing has been sent until then. */}
                    {/* Only while nothing was sent and no codes shown (hand-over.ts canStop). */}
                    {canStop(pending) && (
                      <Button
                        variant="outlined"
                        color="inherit"
                        onClick={stop}
                        sx={{ minHeight: 48 }}
                        data-handover-stop=""
                      >
                        {t('app.handover.stop')}
                      </Button>
                    )}
                  </Stack>
                )}
              </Paper>
            </>
          )}

          {/* Whenever the move waits for VeilCore to put records back, with or without the codes
              (eleventh review: it was hidden when the codes showed, the main case). */}
          {pending?.keptCopies && (
            <Alert severity="info" variant="outlined" data-handover-wait="">
              {t('app.handover.problem.keptCopies')}
            </Alert>
          )}
          {problem && (
            <Alert severity="warning" variant="outlined" data-handover-problem="">
              {problem}
              {codes && (
                <Typography variant="body2" sx={{ mt: 1, wordBreak: 'break-all' }} data-handover-codes="">
                  {t('app.handover.codes', { old: codes.old, new: codes.new })}
                </Typography>
              )}
            </Alert>
          )}
        </Stack>
      </FlowFrame>
    </Box>
  );
};
