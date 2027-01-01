// Shown when the registry refused part of a save. The app reloads what the registry
// actually holds, so what is on screen matches it; this says what did not go through.
// SPDX-License-Identifier: Apache-2.0

import React, { useSyncExternalStore } from 'react';
import { Alert, Button } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { clearSaveProblem, describeRefusals, useSaveProblem } from '../veilcore/save-status';
import { useT } from '../i18n/app';
import type { AppKey } from '../i18n/app/en';
import { SupportDetails } from './SupportDetails';
import { InterruptedProofNotice } from './chain/InterruptedProofNotice';
import { useOfflineState } from '../offline/register';
import {
  clearCopiesMade,
  copiesMadeNow,
  onCopiesMade,
  clearRemovedAsDeleted,
  linksDeletedFirst,
  onLinksDeleted,
  onRemovedAsDeleted,
  refusedOnlyOnPage,
  refusedStillKept,
  removedAsDeletedCount,
} from '../veilcore/records';

/** Records removed here because their holder deleted them elsewhere, or a restore still had them. */
const RemovedAsDeleted: React.FC = () => {
  const n = useSyncExternalStore(onRemovedAsDeleted, removedAsDeletedCount);
  const tr = useT();
  if (!n) return null;
  return (
    <Alert
      severity="info"
      variant="outlined"
      onClose={clearRemovedAsDeleted}
      sx={{ mb: 2 }}
      data-removed-as-deleted={n}
    >
      {tr.tp('app.plant.delete.goneHere', n)}
    </Alert>
  );
};

/**
 * A correction kept here that VeilCore will never take: its link names a record its holder
 * deleted. Said, with the way to its page, where it can be let go (RecordSaveNotices).
 */
const LinksDeleted: React.FC = () => {
  const id = useSyncExternalStore(onLinksDeleted, linksDeletedFirst);
  const tr = useT();
  const navigate = useNavigate();
  if (!id) return null;
  return (
    <Alert
      severity="warning"
      variant="outlined"
      sx={{ mb: 2 }}
      data-links-deleted={id}
      action={
        <Button color="inherit" onClick={() => void navigate(`/record/${id}`)} sx={{ minHeight: 44 }}>
          {tr.t('app.sealed.linksDeletedOpen')}
        </Button>
      }
    >
      {tr.t('app.sealed.linksDeletedBar')}
    </Alert>
  );
};

/**
 * A lab's result added before such results were kept as copies, made a copy at its next save
 * (records.ts asCopies): said once, until dismissed, since it can't be dated for this holder.
 */
const CopiesMade: React.FC = () => {
  const made = useSyncExternalStore(onCopiesMade, copiesMadeNow);
  const tr = useT();
  if (made.length === 0) return null;
  return (
    <Alert severity="info" variant="outlined" onClose={clearCopiesMade} sx={{ mb: 2 }} data-copies-made={made.length}>
      {made.map((m) => (
        <span key={m.id} style={{ display: 'block' }}>
          {tr.t('app.doc.copy.made', { name: m.name, lab: m.lab || tr.t('app.doc.copy.aLab') })}
        </span>
      ))}
    </Alert>
  );
};

export const SaveProblemBar: React.FC = () => (
  <>
    {/* A claim this device was proving when the page was reloaded or killed. */}
    <InterruptedProofNotice />
    <CopiesMade />
    <RemovedAsDeleted />
    <LinksDeleted />
    <SaveProblem />
  </>
);

const SaveProblem: React.FC = () => {
  const problem = useSaveProblem();
  const tr = useT();
  const { online } = useOfflineState();
  if (!problem) return null;
  // `what` is 'records' or 'agreements' (records.ts, licenses.ts); the registry's own reasons stay as it gave them.
  const what =
    problem.what === 'records'
      ? tr.t('app.home.saveProblem.records')
      : problem.what === 'agreements'
        ? tr.t('app.home.saveProblem.agreements')
        : problem.what;
  // VeilCore couldn't be reached at all: nothing was refused and nothing was put back. Said
  // as that, with what happens next (the record's own line: app.sealed.unsaved.retry). The
  // general line read "…have been put back to what it holds: …nothing was saved", which on a
  // phone with a bad signal sounded like the record just sealed was lost.
  const unreachable = problem.refused.every((r) => r.words === 'app.sealed.refuse.unknown');
  // No signal: the offline line above says it already (OfflineBar, docs/offline.md). Shown
  // again if VeilCore still can't be reached once there is signal.
  if (unreachable && !online) return null;
  // A new record VeilCore refused stays here and goes again: never said to be put back.
  const kept = problem.what === 'records' && refusedStillKept(problem.refused);
  const text: AppKey = !kept
    ? 'app.home.saveProblem.text'
    : refusedOnlyOnPage(problem.refused)
      ? 'app.home.saveProblem.onPage'
      : 'app.home.saveProblem.kept';
  return (
    <Alert
      severity="warning"
      variant="outlined"
      onClose={clearSaveProblem}
      sx={{ mb: 2 }}
      data-save-problem={unreachable ? 'unreachable' : 'refused'}
    >
      {unreachable
        ? tr.t('app.home.saveProblem.unreachable', { what })
        : tr.t(text, {
            what,
            list: describeRefusals(problem.refused, tr),
          })}
      <SupportDetails
        step={problem.what === 'agreements' ? 'agreement' : 'save to VeilCore'}
        error={describeRefusals(problem.refused)}
      />
    </Alert>
  );
};
