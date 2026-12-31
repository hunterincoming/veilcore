// The app's Home (/records): your plants and what each needs next, "Log a new plant", and
// one box for anything someone sent you. The first visit is one button.
//
// Replaced the records dashboard (13 Oct 2026): it led with export / import / start over
// and an agreement menu on every card; those are still here, under "More".
// SPDX-License-Identifier: Apache-2.0

import { PlanBox } from '../PlanBox';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Collapse, Paper, Snackbar, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import AddIcon from '@mui/icons-material/Add';
import ChevronIcon from '@mui/icons-material/ChevronRight';
import InboxIcon from '@mui/icons-material/MoveToInboxOutlined';
import BadgeIcon from '@mui/icons-material/KeyOutlined';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import {
  useRecords,
  exportRecords,
  importRecords,
  deviceOnlyBackedUp,
  isKeptOnDeviceOnly,
  labNameOf,
  proofCodeSent,
  unsavedReason,
  useSealedView,
  RECORDS_KEY,
  waitingHere,
} from '../../veilcore/records';
import { rowStateOf } from '../../veilcore/api-store';
import { holderKeyIfAny } from '../../veilcore/holder';
import { takeWipeDone } from '../../veilcore/device-wipe';
import { hasAnythingToBackUp } from '../../veilcore/backup';
import { WipeDialog } from './WipeDialog';
import { useLicenses } from '../../veilcore/licenses';
import { REAL_CHAIN } from '../../veilcore/chain/config';
import { useRecordKeys } from '../../veilcore/record-keys';
import { outboxRecords } from '../../veilcore/outbox';
import { importedRecordIds } from '../../veilcore/bulk-import-ledger';
import { importStampsOn } from '../../veilcore/bulk-import';
import { useRole, isBreeder, isLab, requestRoleChange } from '../../veilcore/role';
import { LAB_DOOR } from '../SiteHeader';
import { loadAttester } from '../../veilcore/attester-keys';
import { LAB_CHANGED_EVENT } from '../../veilcore/lab-results';
import { LAB_SIGNING_ENABLED, PAID_PLANS_ENABLED } from '../../config/network';
import { RecordFinder, matchesQuery, sortRecords, type SortKey } from '../RecordFinder';
import { AppHeader } from '../AppHeader';
import { KeyChangedNotice } from './KeyChangedNotice';
import { OPEN_RECEIVE_EVENT } from '../ClaimTransfer';
import { OPEN_SIGNING_KEY_EVENT } from '../AttesterSetup';
import { linkCard } from '../a11y';
import { color } from '../../config/tokens';
import { useT, useRecordT, rich } from '../../i18n/app';
import { recordTitle } from '../../veilcore/animal-profile';
import { isDocument } from '../../veilcore/document-profile';
import { packMadeHere, packPlacement, thisDeviceInArgentina } from '../../veilcore/pack-placement';
import { useI18n } from '../../i18n';
import { kindOrTypeWords } from '../document/DocumentParts';
import { SECTIONS, focusScreenHeading } from './FlowFrame';
import { PasteBox } from './PasteBox';
import { labCardLine, useLabCardFacts, useWaitingByRecord } from './LabResults';
import { quantityPhrase } from '../../veilcore/transfers';
import { TrustPanel } from '../TrustPanel';
import { LockedAgreements, LockedRecords, LoadNoticeBar } from '../LockedRecords';
import { UnreadableDeviceOnly } from '../document/UnreadableDeviceOnly';
import { useVaultNeedsBackup } from '../../veilcore/vault';
import { RegistryExportButton } from '../RegistryExportButton';
import { draftHeading, loadDraft } from './log-flow-state';
import { homeStatusLine, unsavedLineKey } from './plant-status-words';
import { documentHomeDate } from '../document/document-home-words';
import { useRecordDate } from '../verify/useAnchorCheck';
import { datingCardLine, datingHomeStatus, homeList, isLabReportRecord } from '../stage/record-kinds';
import { useDnaTie, useSavedReports } from './useDnaTie';
import { dnaTieParts } from '../../veilcore/dna-tie';
import type { StrainRecord } from '../../veilcore/records';
import type { SavedReport } from '../../veilcore/saved-report';
import { PickUp } from './PickUp';
import { sealedHereShort } from '../offline/offline-words';
import { InstallCard } from '../offline/InstallCard';
import { BackupNeeded, backupNeed } from './BackupNeeded';
import { AccountStatusLine, useRestoreUnlockWord } from './KeepSafe';
import type { AppKey } from '../../i18n/app/en';
import { useAccountState } from '../../veilcore/account-copy';
import { JobsOnHome } from '../ask/JobsOnHome';
import { keysOnlyHere } from './keys-only-here';
import { wantsPasteFirst } from '../site/paste-entry';
import { RecordChangesOnHome } from './RecordChanged';
import { SealConsent } from './SealConsent';
import { errorWords } from '../../i18n/error-words';

/**
 * A plant's card line: "Tied to the plant: DNA report signed by …, not dated yet." or "Not
 * tied to the plant yet: add a DNA report." Nothing while a saved report is being checked.
 */
export const TieLine: React.FC<{ record: StrainRecord; saved?: SavedReport }> = ({ record, saved }) => {
  const tr = useRecordT(record);
  const { tie, date } = useDnaTie(record, saved, tr);
  if (!tie) return null;
  const { sentence, caution } = dnaTieParts(tie, date, 'holder', tr);
  return (
    <Typography variant="body2" color="text.secondary" data-home-tie={tie.state}>
      {sentence}
      {/* Its date is from a contract still in testing (version 2 on mainnet): the line, in the warning colour. */}
      {caution && (
        <Box component="span" sx={{ display: 'block', color: color.warn, fontWeight: 600 }} data-v2-caution="">
          {caution}
        </Box>
      )}
    </Typography>
  );
};

/** What a lab's signature shows and doesn't, and how its name gets matched (a lab's home). */
const LabSignatureNote: React.FC = () => {
  const { t } = useT();
  return (
    <Paper variant="outlined" sx={{ p: 2 }} data-lab-signature-note="">
      <Typography variant="body2" sx={{ mb: 1 }}>
        {t('app.home.labShows')}
      </Typography>
      <Typography variant="body2">
        {rich(t('app.lab.key.matchHow'), { mail: (c) => <a href="mailto:hunter@veilcore.org">{c}</a> })}
      </Typography>
    </Paper>
  );
};

/**
 * Round 6 (CONTRACT.md #37, the fifth review's finding 6): a check link or QR code made before
 * 17 October 2026 got the record's name from the registry, which no longer keeps names
 * readable, so those links now show none. Holders with records from before then are told
 * once, and how to make a new link. Dismissed for good in this browser (a convenience: if the
 * browser can't keep it, the note shows again).
 */
const OLD_LINKS_NOTE = 'veilcore.note.old-links.v1';
const ROUND5_DAY = Date.UTC(2026, 9, 17);
const OldLinksNote: React.FC<{ records: readonly StrainRecord[] }> = ({ records }) => {
  const { t } = useT();
  const [gone, setGone] = useState(() => {
    try {
      return localStorage.getItem(OLD_LINKS_NOTE) === '1';
    } catch {
      return false;
    }
  });
  const older = records.some((r) => !r.receivedFrom && typeof r.loggedAt === 'number' && r.loggedAt < ROUND5_DAY);
  if (gone || !older) return null;
  return (
    <Alert
      severity="info"
      variant="outlined"
      data-old-links-note=""
      action={
        <Button
          color="inherit"
          onClick={() => {
            try {
              localStorage.setItem(OLD_LINKS_NOTE, '1');
            } catch {
              /* shown again next time */
            }
            setGone(true);
          }}
          sx={{ minHeight: 44 }}
        >
          {t('app.lab.results.gotIt')}
        </Button>
      }
    >
      {t('app.home.oldLinks')}
    </Alert>
  );
};

/**
 * A document's status on its card, after its type: dated (checked on Midnight), the registry's
 * report, or waiting for its date (document-home-words.ts). The proof is shared with its page
 * and cached briefly, and the Midnight look-up is one per batch, kept for the visit
 * (useAnchorCheck.ts, anchor-lookup.ts), so a long list doesn't ask the indexer once per row.
 */
export const DocumentDateLine: React.FC<{ fingerprint?: string; loggedAt: number }> = ({ fingerprint, loggedAt }) => {
  const tr = useT();
  const { proof, anchor } = useRecordDate(fingerprint, { list: true });
  const line = documentHomeDate(proof, anchor, loggedAt, tr);
  return (
    <span data-home-document-date={line.mark}>
      {' · '}
      {line.text}
      {/* Dated on a contract still in testing (version 2 on mainnet): the line, in the warning colour. */}
      {line.caution && (
        <Box component="span" sx={{ display: 'block', color: color.warn, fontWeight: 600 }} data-v2-caution="">
          {line.caution}
        </Box>
      )}
    </span>
  );
};

/** Whether this browser holds a lab signing key, kept up to date as one is made (AttesterSetup.tsx). */
const useHasLabKey = (): boolean => {
  const [has, setHas] = useState(() => loadAttester() !== null);
  useEffect(() => {
    const read = () => setHas(loadAttester() !== null);
    window.addEventListener(LAB_CHANGED_EVENT, read);
    return () => window.removeEventListener(LAB_CHANGED_EVENT, read);
  }, []);
  return has;
};

export const AppHome: React.FC = () => {
  const records = useRecords();
  const keys = useRecordKeys();
  const licenses = useLicenses();
  const role = useRole();
  const navigate = useNavigate();
  // Opened from "Got a lab code or a link?" on the public pages (site/paste-entry.ts): the
  // paste box comes first, with focus, for a lab or anyone else who was sent something.
  const pasteFirst = wantsPasteFirst(useLocation().search);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('recent');
  const [more, setMore] = useState(false);
  const { lang } = useI18n();
  const [why, setWhy] = useState(false);
  const [toast, setToast] = useState<string>();
  const importRef = useRef<HTMLInputElement>(null);
  const tr = useT();
  const { t, tp } = tr;
  // A plant half-logged in this browser: Home offers to finish it, not to start another.
  const [draft] = useState(() => (records.length === 0 ? loadDraft() : undefined));

  // Keys no checked backup and no locked copy on VeilCore holds (keys-only-here.ts): a returning
  // holder whose plants are all held isn't asked for a backup again.
  const unbackedIds = REAL_CHAIN ? keysOnlyHere(records) : [];
  // Records are sealed with a key only this browser has until a backup holding it is checked.
  const vaultUnbacked = useVaultNeedsBackup();
  // Records saved with VeilCore (easy mode step 2): one account line says whether they are safe.
  const accountOn = useAccountState().kind !== 'off';
  const unlockWord = useRestoreUnlockWord();
  // Records saved before locking wait for that backup before they are locked (CONTRACT.md #23).
  const legacyWaiting = records.some((r) => rowStateOf(RECORDS_KEY, r.id) === 'legacy');
  const { vaultProblem } = useSealedView();
  // Records kept here whose locked copy waits for a checked backup ("Pick up" says so).
  const waitingForBackup = Object.keys(outboxRecords()).some((id) => {
    const why = unsavedReason(id);
    return why === 'backup' || (why === 'memory' && vaultUnbacked);
  });
  const labOnly = isLab(role) && !isBreeder(role);
  // The pack for the authority: once there is a grow batch or a harvest lot to make it from; on
  // Home by name in Spanish, under More otherwise (pack-placement.ts).
  const packWhere = packPlacement(records, lang, labOnly, thisDeviceInArgentina() || packMadeHere());
  const packChain = packWhere !== 'none';
  const packOnHome = packWhere === 'home';
  const lab = isLab(role);
  const hasLabKey = useHasLabKey();
  // Plants as cards; a record that dates a lab report shows under its plant, not as a plant.
  const { cards, datingsOf } = homeList(records);
  const visible = sortRecords(
    cards.filter((r) => matchesQuery(r, query)),
    sort,
  );
  // A breeder's plants with a lab report waiting; a lab's received samples at a glance.
  const waiting = useWaitingByRecord(isBreeder(role) && records.some((r) => !r.receivedFrom));
  // Plants a collection import made: their key stamps are queued (/records/import), a few a day.
  // Only while this browser is stamping them; otherwise each waits until it's needed.
  const imported = useMemo(() => new Set(REAL_CHAIN && importStampsOn() ? importedRecordIds() : []), [records]);
  const labFacts = useLabCardFacts(visible, lab);
  // Where each plant's saved DNA report stands: a lab may have replaced or withdrawn it.
  const savedReports = useSavedReports(visible, !labOnly);

  const onImport = async (file: File | null | undefined) => {
    if (!file) return;
    try {
      const { added, alreadyHere, locked, notImported } = await importRecords(file);
      setToast(
        tp('app.home.imported', added) +
          (alreadyHere ? tp('app.home.alreadyHere', alreadyHere) : '') +
          (locked ? tp('app.sealed.importLocked', locked) : '') +
          (notImported ? tp('app.sealed.importNotImported', notImported) : ''),
      );
    } catch (e) {
      setToast(e instanceof Error ? errorWords(e, tr) : t('app.home.importFailed'));
    }
  };

  // Start over (security review B2, S9): the question says what is lost and asks for a checked
  // backup or a clear choice to go on without one (WipeDialog.tsx). Nothing is sent to the
  // registry: the old records stay there, locked, under the old keys. Nothing of the old set
  // stays in this browser, and the new set gets new keys. No key file is downloaded any more.
  const [wipe, setWipe] = useState(false);
  const onReset = () => setWipe(true);
  // Back from Start over's reload: said once.
  useEffect(() => {
    const done = takeWipeDone();
    if (done?.mode === 'start-over') {
      setToast(done.complete ? t('app.home.startedOver') : t('app.wipe.startOver.partial'));
      // The menu that held "Start over" went with the old set: focus the page's heading (round 6).
      focusScreenHeading();
    }
  }, []);
  const wipeDialog = <WipeDialog open={wipe} mode="start-over" records={records} onClose={() => setWipe(false)} />;

  const signatureButton = (variant: 'contained' | 'outlined') => (
    <Button
      variant={variant}
      startIcon={<BadgeIcon />}
      onClick={() => window.dispatchEvent(new Event(OPEN_SIGNING_KEY_EVENT))}
      sx={{ minHeight: 48 }}
      data-lab-signature-button={variant}
    >
      {hasLabKey ? t('app.home.labSignature') : t('app.home.setUpLabSignature')}
    </Button>
  );
  // The lab's panel is the page's heading when nothing has arrived yet (a real h1), and a
  // section under "Samples received" after.
  const labPanel = (heading: 'h1' | 'h2') => (
    <Paper sx={{ p: { xs: 2, md: 2.5 } }}>
      <Typography
        variant={heading === 'h1' ? 'h4' : 'subtitle1'}
        component={heading}
        sx={{ fontWeight: 700, mb: heading === 'h1' ? 0.5 : 0 }}
      >
        {t('app.home.labJobs')}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        {t('app.home.labJobsText')}
      </Typography>
      {/* Without a key, setting it up is the one solid button and comes first (21 Nov): a lab's
          receipts and reports are signed with it, and the co-founder didn't find it as the
          second, outlined one. Once there is a key, confirming a delivery is. */}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        {!hasLabKey && signatureButton('contained')}
        <Button
          variant={hasLabKey ? 'contained' : 'outlined'}
          startIcon={<InboxIcon />}
          onClick={() => window.dispatchEvent(new Event(OPEN_RECEIVE_EVENT))}
          sx={{ minHeight: 48 }}
        >
          {t('app.home.confirmDelivery')}
        </Button>
        {hasLabKey && signatureButton('outlined')}
        {LAB_SIGNING_ENABLED && (
          <Button
            component={RouterLink}
            to="/lab/results"
            variant="outlined"
            sx={{ minHeight: 48 }}
            data-lab-results-link=""
          >
            {t('app.lr.tools.open')}
          </Button>
        )}
        {/* A lab's daily export sealed at once; its columns are remembered after the first file. */}
        <Button
          component={RouterLink}
          to="/records/import"
          variant="outlined"
          sx={{ minHeight: 48 }}
          data-lab-sheet-link="home"
        >
          {t('app.home.labSheet')}
        </Button>
      </Stack>
    </Paper>
  );

  if (records.length === 0) {
    return (
      <Box sx={{ maxWidth: 560, mx: 'auto' }}>
        <AppHeader />
        <Stack spacing={2.5}>
          <KeyChangedNotice />
          {pasteFirst && <PasteBox lead />}
          {pasteFirst ? (
            // Someone who came to paste a code isn't asked to make a record first; the way to
            // make one stays, one line down.
            labOnly ? (
              labPanel('h2')
            ) : (
              <Button
                component={RouterLink}
                to="/new"
                startIcon={<AddIcon />}
                sx={{ minHeight: 44, alignSelf: 'center' }}
              >
                {t('app.home.paste.orMake')}
              </Button>
            )
          ) : labOnly ? (
            labPanel('h1')
          ) : (
            <Stack spacing={2} sx={{ textAlign: 'center', py: { xs: 2, md: 4 } }}>
              <Typography
                variant="h3"
                component="h1"
                sx={{ fontSize: { xs: '2rem', md: '2.6rem' }, overflowWrap: 'anywhere' }}
              >
                {draftHeading(draft, tr)}
              </Typography>
              <Typography variant="body1" color="text.secondary">
                {draft
                  ? t('app.home.draftKept')
                  : // Where the record goes into a batch (veilcore.org, and the demo), its public
                    // date waits for the batch to be dated on Midnight (persona review, 17 Oct),
                    // which the sponsor's job does automatically (since 8 Nov 2026).
                    REAL_CHAIN
                    ? t('app.home.aboutThreeMinutes')
                    : t('app.home.aboutThreeMinutesBatch')}
              </Typography>
              <Button
                component={RouterLink}
                to="/new"
                variant="contained"
                size="large"
                fullWidth
                startIcon={<AddIcon />}
                sx={{ py: 1.7, fontSize: '1.1rem' }}
              >
                {draft ? t('app.home.continue') : t('app.home.start')}
              </Button>
            </Stack>
          )}
          {/* A new device, or a browser that was cleared: the backup brings everything back,
              so it is the first thing offered, not a link at the bottom. Not once this
              browser has a holder key (it has been used here). */}
          {/* The account line, when it has something to say (saving was turned off elsewhere). */}
          {accountOn && <AccountStatusLine />}
          {!draft && !holderKeyIfAny() && (
            <Paper variant="outlined" sx={{ p: 2 }} data-restore-first="">
              <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 700 }}>
                {t('app.home.restoreFirstTitle')}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                {t('app.home.restoreFirstText', { how: t(`app.account.how.${unlockWord}` as AppKey) })}
              </Typography>
              <Button component={RouterLink} to="/restore" variant="outlined" sx={{ minHeight: 44 }}>
                {t('app.home.restoreFirstButton')}
              </Button>
            </Paper>
          )}
          <LoadNoticeBar />

          {/* Ask's "Do it for me" jobs: one to check, one being done, a record got ready to license. */}
          <JobsOnHome />

          {!labOnly && <OldLinksNote records={records} />}
          <LockedRecords />
          <UnreadableDeviceOnly />
          <LockedAgreements />
          {!pasteFirst && <PasteBox />}
          {/* A lab's own links (persona review, 17 Oct): no spreadsheet of plants, no "logging my plant first".
              Not here since 22 Nov: "New phone? Get your records back" while the card above says it
              (and the header). "For labs" stays beside the header's view button: on an empty Home
              it is where a first-time lab looks. */}
          <Stack spacing={1} sx={{ alignItems: 'center', pt: 1 }}>
            {!labOnly && (
              <Button component={RouterLink} to="/records/import" sx={{ minHeight: 44 }}>
                {t('app.home.spreadsheet')}
              </Button>
            )}
            {/* The restore card above is for a browser never used here; a lab's own words when it isn't shown. */}
            {(draft || holderKeyIfAny()) && (
              <Button component={RouterLink} to="/restore" sx={{ minHeight: 44 }}>
                {labOnly ? t('app.home.newPhoneLab') : t('app.home.newPhone')}
              </Button>
            )}
            {/* "For labs" goes where the header's "For labs" goes: the page for a lab owner, which
                changes nothing until its one button is pressed (review of #389: the same label led
                to two places). A lab's own "I'm a breeder too" still opens the view picker. */}
            {labOnly ? (
              <Button onClick={requestRoleChange} color="inherit" sx={{ minHeight: 44 }}>
                {t('app.home.breederToo')}
              </Button>
            ) : (
              <Button component={RouterLink} to={LAB_DOOR} color="inherit" sx={{ minHeight: 44 }} data-home-for-labs="">
                {t('app.home.imALab')}
              </Button>
            )}
            {/* Settings, where "Remove VeilCore from this device" is, once this browser holds
                anything: a lab's key, a holder key, a code being received (security review B2).
                A new device has nothing to remove, and its Home stays as it was. */}
            {(holderKeyIfAny() || hasAnythingToBackUp()) && (
              <Button
                color="inherit"
                onClick={() => void navigate('/settings')}
                sx={{ minHeight: 44 }}
                data-settings-link=""
              >
                {t('app.settings.link')}
              </Button>
            )}
            <Button
              onClick={() => setWhy(!why)}
              color="inherit"
              endIcon={why ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              sx={{ minHeight: 44 }}
            >
              {labOnly ? t('app.home.labWhatShows') : t('app.home.whatStops')}
            </Button>
          </Stack>
          <Collapse in={why}>{labOnly ? <LabSignatureNote /> : <TrustPanel />}</Collapse>
        </Stack>
        {/* "Started over", after Start over's reload: the new set is empty, so it lands here. */}
        <Snackbar
          open={!!toast}
          autoHideDuration={4000}
          onClose={() => setToast(undefined)}
          message={toast}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        />
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 680, mx: 'auto' }}>
      <AppHeader />
      <Stack spacing={2.5}>
        <KeyChangedNotice />
        {/* "Make a record" on one line at 390px: the row wraps before the button does (review of #169). */}
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="h4" component="h1">
            {labOnly ? t('app.home.samplesReceived') : t('app.home.yourRecords')}
          </Typography>
          {!labOnly && (
            <Button
              component={RouterLink}
              to="/new"
              variant="contained"
              startIcon={<AddIcon />}
              sx={{ minHeight: 48, whiteSpace: 'nowrap' }}
            >
              {t('app.home.logNew')}
            </Button>
          )}
        </Stack>

        {pasteFirst && <PasteBox focus />}

        <LoadNoticeBar />

        {/* Something about a record changed on the network that this browser didn't do (the check
            made when the app opens, record-watch.ts). Nothing when nothing changed. */}
        <RecordChangesOnHome records={records} />

        {/* Paid plans (billing.ts): off unless the build switches them on. */}
        <PlanBox waiting={PAID_PLANS_ENABLED ? waitingHere(records) : 0} />

        {/* Ask's "Do it for me" jobs: one to check, one being done, a record got ready to license. */}
        <JobsOnHome />

        {/* A backup, when one is needed: one line for the whole account, never one per record
            (BackupNeeded.tsx; easy-mode review, 19 Nov). When saving with VeilCore is on, the
            account line below says it instead (easy mode step 2). */}
        {!accountOn && (
          <BackupNeeded
            need={backupNeed({
              keysOnlyHere: unbackedIds.length,
              waitingForBackup,
              vaultUnbacked,
              legacyWaiting,
            })}
          />
        )}

        {/* What is open since last time, one line and one button each (PickUp.tsx). Nothing open,
            nothing shown. */}
        <PickUp
          records={records}
          waiting={waiting}
          labUnsigned={
            lab ? records.filter((r) => r.receivedFrom && labFacts[r.id]?.signed === false).map((r) => r.id) : []
          }
        />

        {/* Saving with VeilCore on (easy mode step 2): the account line says whether records are
            kept safe, in place of the backup line above. */}
        {accountOn && <AccountStatusLine />}

        {vaultProblem === 'cant-store' && (
          <Alert severity="warning" variant="outlined" data-vault-cant-store="">
            {t('app.sealed.cantStore')}
          </Alert>
        )}

        <LockedRecords />
        <UnreadableDeviceOnly />
        <LockedAgreements />

        {isLab(role) && labPanel('h2')}

        {/* A lab looks samples up by its own number or the breeder: search from 3. */}
        {cards.length >= (lab ? 3 : 5) && (
          <RecordFinder
            query={query}
            onQuery={setQuery}
            sort={sort}
            onSort={setSort}
            showSearch={cards.length >= (lab ? 3 : 8)}
            matched={visible.length}
            total={cards.length}
            lab={lab}
          />
        )}

        <Stack spacing={1.25}>
          {visible.map((r) => {
            const own = isLabReportRecord(r);
            const doc = isDocument(r);
            const base = own
              ? (() => {
                  const d = datingHomeStatus(r, tr);
                  return { text: `${datingCardLine(r, tr)} · ${d.text}`, unfinished: d.unfinished };
                })()
              : lab && r.receivedFrom
                ? { text: labCardLine(r, labFacts[r.id], tr), unfinished: false }
                : doc
                  ? // A document's card says its type and its date; whether it is in a backup is said
                    // once, for the whole account: the backup line (BackupNeeded.tsx, which counts its
                    // keys too, keys-only-here.ts), or the account line when saving with VeilCore is on.
                    { text: '', unfinished: false }
                  : // A record kept on this device only: its key's date stamp is the holder's own choice, not a step left to do.
                    homeStatusLine(
                      r,
                      keys[r.id],
                      { realChain: REAL_CHAIN && !isKeptOnDeviceOnly(r), queued: imported.has(r.id) },
                      tr,
                    );
            // A document says so on its card: its type, then one plain status, dated or waiting for
            // its date (DocumentDateLine), never its key's date stamp (that is under "Technical
            // details" on its page).
            // A copy of a result a lab keeps (records.ts StrainRecord.copy): the date is the lab's,
            // never shown as this holder's.
            const copy = r.copy === true && !!r.labSignature;
            const docDated = doc && !base.unfinished && !copy;
            const s = doc
              ? {
                  ...base,
                  text: copy
                    ? `${t('app.doc.homeLine', { type: kindOrTypeWords(r, tr) })} · ${t('app.doc.copy.homeLine', { lab: labNameOf(r) || t('app.doc.copy.aLab') })}`
                    : docDated
                      ? t('app.doc.homeLine', { type: kindOrTypeWords(r, tr) })
                      : `${t('app.doc.homeLine', { type: kindOrTypeWords(r, tr) })} · ${base.text}`,
                }
              : base;
            const datings = (datingsOf.get(r.id) ?? []).map((d) => ({
              id: d.id,
              ...datingHomeStatus(d, tr),
            }));
            const unfinished = s.unfinished || datings.some((d) => d.unfinished);
            const reportWaiting = (waiting[r.id]?.length ?? 0) > 0;
            return (
              // Each plant is drawn as a plant tag, the object on the landing page: a cut
              // end and an eyelet. The eyelet's ring is amber while something is left to do
              // (the line under the name says what), Wash when nothing is.
              <Paper
                key={r.id}
                {...linkCard(() => void navigate(`/record/${r.id}`), t('app.home.openPlant', { name: recordTitle(r) }))}
                data-unfinished={unfinished ? 'yes' : undefined}
                sx={{
                  p: 2,
                  pl: { xs: 5.5, sm: 6.5 },
                  cursor: 'pointer',
                  position: 'relative',
                  borderRadius: 0,
                  clipPath: 'polygon(18px 0, 100% 0, 100% 100%, 18px 100%, 0 calc(100% - 18px), 0 18px)',
                  '&:hover': { bgcolor: color.surfaceQuiet },
                  // The cut corners would clip an outline: the focus ring is drawn inside.
                  '&:focus-visible': {
                    outline: 'none',
                    bgcolor: color.surfaceQuiet,
                    boxShadow: `inset 0 0 0 2px ${color.text}, inset 0 0 0 5px ${color.accent}`,
                  },
                }}
              >
                <Box
                  aria-hidden="true"
                  sx={{
                    position: 'absolute',
                    left: { xs: 16, sm: 20 },
                    top: '50%',
                    width: 16,
                    height: 16,
                    mt: '-8px',
                    borderRadius: '50%',
                    bgcolor: color.ground,
                    border: '4px solid',
                    borderColor: unfinished ? 'warning.main' : color.surfaceQuiet,
                    boxSizing: 'border-box',
                  }}
                />
                <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="h6" noWrap>
                      {recordTitle(r)}
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{
                        color: s.unfinished ? 'warning.main' : 'text.secondary',
                        fontWeight: s.unfinished ? 700 : 400,
                      }}
                    >
                      {s.text}
                      {docDated && <DocumentDateLine fingerprint={r.recordFingerprint} loggedAt={r.loggedAt} />}
                    </Typography>
                    {/* Kept on this device only: said on its card. Whether a downloaded copy holds it
                        is said once, on the account line (easy mode step 2). */}
                    {isKeptOnDeviceOnly(r) &&
                      (deviceOnlyBackedUp(r) || accountOn ? (
                        <Typography variant="body2" color="text.secondary" data-home-device-only={r.id}>
                          {t('app.doc.local.homeLine')}
                        </Typography>
                      ) : (
                        <Typography
                          variant="body2"
                          sx={{ color: 'warning.main', fontWeight: 700 }}
                          data-home-device-only={r.id}
                        >
                          {t('app.doc.local.homeNotBacked')}
                        </Typography>
                      ))}
                    {/* Kept in this browser, not on VeilCore yet (round 3, L1, L12). */}
                    {/* Not for a backup: Home's one backup line says that (unsavedLineKey). */}
                    {(() => {
                      const k = unsavedLineKey(unsavedReason(r.id));
                      return k ? (
                        <Typography
                          variant="body2"
                          sx={{ color: 'warning.main', fontWeight: 700 }}
                          data-home-unsaved={r.id}
                        >
                          {/* Sealed with no signal: when, and that it's dated when sent (docs/offline.md). */}
                          {!proofCodeSent(r.id) && r.loggedAt > 0 ? sealedHereShort(r.loggedAt, tr) : t(k)}
                        </Typography>
                      ) : null;
                    })()}
                    {/* The breeder's own plant: whether a DNA report ties the record to it. */}
                    {!own && !doc && !r.receivedFrom && <TieLine record={r} saved={savedReports[r.id]} />}
                    {datings.map((d) => (
                      <Typography
                        key={d.id}
                        variant="body2"
                        data-home-dated={d.id}
                        sx={{
                          color: d.unfinished ? 'warning.main' : 'text.secondary',
                          fontWeight: d.unfinished ? 700 : 400,
                        }}
                      >
                        {d.text}
                      </Typography>
                    ))}
                    {lab && r.receivedFrom && (r.quantity || r.deliveryNote) && (
                      <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                        {[quantityPhrase(r.quantity), r.deliveryNote && t('app.home.quoted', { v: r.deliveryNote })]
                          .filter(Boolean)
                          .join(' · ')}
                      </Typography>
                    )}
                  </Box>
                  {reportWaiting && (
                    <Typography
                      variant="caption"
                      sx={{
                        fontWeight: 700,
                        px: 1,
                        py: 0.25,
                        borderRadius: 5,
                        // A report has come in: news, marked in pollen under ink.
                        background: color.accent,
                        color: color.onAccent,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {t('app.home.labReportWaiting')}
                    </Typography>
                  )}
                  <ChevronIcon sx={{ color: 'text.secondary' }} />
                </Stack>
              </Paper>
            );
          })}
        </Stack>

        {/* Once there is a record to keep: VeilCore on the Home Screen, so it opens with no
            signal, worded so the iPhone's separate storage is no surprise (docs/offline.md).
            Under the records, never above them (site audit, 14 Dec 2026: after a first seal the
            record itself was pushed below three cards). */}
        {records.length > 0 && <InstallCard />}

        {!pasteFirst && <PasteBox />}

        {/* My agreements: once there is one (22 Nov). Before that it is a line under "More", and
            every record's page has "License it". */}
        {!labOnly && licenses.length > 0 && (
          <Paper
            {...linkCard(() => void navigate('/licenses'), t('app.home.openAgreements'))}
            sx={{
              p: 2,
              cursor: 'pointer',
              '&:hover': { bgcolor: color.surfaceQuiet },
            }}
          >
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <SECTIONS.license.Icon sx={{ color: SECTIONS.license.color }} />
              <Typography variant="body1" sx={{ flex: 1, fontWeight: 700 }}>
                {t('app.home.myAgreements', { n: licenses.length })}
              </Typography>
              {t('app.copy.practiceLabel') && (
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 700,
                    px: 1,
                    py: 0.25,
                    borderRadius: 5,
                    background: color.warnTint,
                    color: color.warn,
                  }}
                >
                  {t('app.copy.practiceLabel')}
                </Typography>
              )}
              <ChevronIcon sx={{ color: 'text.secondary' }} />
            </Stack>
          </Paper>
        )}

        <Stack spacing={0.5} sx={{ alignItems: 'center', pt: 2 }}>
          {/* The pack for the authority (authority-pack.ts): offered once there is a production
              chain to make it from, a grow batch or a harvest lot. REPROCANN / SEDRONAR are
              Argentina's, so Home names them only in Spanish on a device in Argentina (pack-placement.ts);
              anyone else finds it under More as "Pack for an authority" (global summit, 5b item 1). */}
          {packOnHome && (
            <Button component={RouterLink} to="/records/authority-pack" sx={{ minHeight: 44 }} data-pack-link="">
              {t('app.pack.home')}
            </Button>
          )}
          {/* The spreadsheet import and "New phone?" are under "More" once there are records (22 Nov):
              this device already has them, and Home was twelve things to tap. */}
          <Button
            color="inherit"
            onClick={() => setMore(!more)}
            endIcon={more ? <ExpandLessIcon /> : <ExpandMoreIcon />}
            sx={{ minHeight: 44 }}
          >
            {t('app.home.more')}
          </Button>
          <Collapse in={more}>
            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', justifyContent: 'center', gap: 1 }}>
              <Button variant="text" onClick={() => void navigate('/settings')} data-settings-link="">
                {t('app.settings.link')}
              </Button>
              {!labOnly && licenses.length === 0 && (
                <Button variant="text" component={RouterLink} to="/licenses" data-agreements-link="">
                  {t('app.home.myAgreements', { n: 0 })}
                </Button>
              )}
              {packChain && !packOnHome && (
                <Button variant="text" component={RouterLink} to="/records/authority-pack" data-pack-link="">
                  {t('app.pack.more')}
                </Button>
              )}
              {!labOnly && (
                <Button variant="text" component={RouterLink} to="/records/import" data-spreadsheet-link="">
                  {t('app.home.spreadsheet')}
                </Button>
              )}
              <Button variant="text" component={RouterLink} to="/restore" data-new-phone-link="">
                {labOnly ? t('app.home.newPhoneLab') : t('app.home.newPhone')}
              </Button>
              <Button variant="text" onClick={exportRecords}>
                {t('app.home.exportAll')}
              </Button>
              <Button variant="text" color="inherit" onClick={onReset}>
                {t('app.log.startOver')}
              </Button>
              <RegistryExportButton />
              <input
                ref={importRef}
                type="file"
                accept="application/json"
                hidden
                onChange={(e) => {
                  void onImport(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </Stack>
            {/* Importing puts the file's records on VeilCore's server: the consent line by its button. */}
            <Stack spacing={0.5} sx={{ alignItems: 'center', textAlign: 'center', mt: 1 }} data-import-records="">
              <Button variant="text" onClick={() => importRef.current?.click()} aria-describedby="seal-consent-import">
                {t('app.home.importRecords')}
              </Button>
              <SealConsent id="seal-consent-import" mt={0} action="import" />
            </Stack>
          </Collapse>
        </Stack>
      </Stack>

      {wipeDialog}
      <Snackbar
        open={!!toast}
        autoHideDuration={2500}
        onClose={() => setToast(undefined)}
        message={toast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Box>
  );
};
