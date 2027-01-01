// VeilCore record store — persisted to localStorage so a breeder's proof survives a
// browser refresh. Real hashing lives in commitment.ts; this only holds records and
// their status. Simulated settlement in demo mode.
// SPDX-License-Identifier: Apache-2.0

import { recordWithHashes } from './tx-rename';
import { PAID_PLANS_ENABLED } from '../config/network';
import { currentPlan, freeLeft, planGate, readPlan, refreshPlan, waitingCount } from './billing';
import { useSyncExternalStore } from 'react';
import { store, type SaveRefusal, type SaveResult } from './store';
import { exportEnvelopeFor, toEnvelope, sealEnvelope } from './envelope';
import { holderPartyId, forgetHolderKey } from './holder';
import { proofFor } from './proofs';
import { reportSave, describeRefusals } from './save-status';
import { newNonce, fingerprintRecord, committedRecordFields } from './commitment';
import {
  adoptSealedSecrets,
  ensureKeys,
  ensureKeysFor,
  forgetKeys,
  forgetUnusedKeys,
  keysFitRecord,
  keysFor,
  keysOnlyOnPage,
  keepPageKeys,
  sealedSecretsOf,
  hasRecoverySecret,
  onKeysForgotten,
  setRecordKept,
  wasForgotten,
  type SealedSecrets,
} from './record-keys';
import { bindingForSecret } from './key-binding';
import { isObject, isString } from './json';
import { withPairSalt } from './dna-link';
import { newNameSalt } from './verify-link';
import { isAnimal, type AnimalDetails, type ParentRole } from './animal-profile';
import { isStrain, STRAIN_GROUPS, type StrainDetails } from './strain-profile';
import { PLANT_VARIETY_PROFILE } from './envelope';
import { isDocument, type DocumentDetails } from './document-profile';
import type { HeldFieldSet } from './field-set';
import type { MadeClaim } from './claim-link';
import type { HeldTwoClaim } from './two-record-claims';
import type { LabSignature } from './lab-attest';
import type { LabResultStatement } from './lab-result';
import {
  allowReplace,
  checkRecordIntegrity,
  clearSealedState,
  datedProofCodeOf,
  revMarks,
  datingRowOf,
  deleteLicenses,
  deleteRecords,
  deleteStateOnRegistry,
  UNANSWERED_REASON,
  integrityOf as storedIntegrityOf,
  isOwnCopy,
  isStoredAsIs,
  needsResave,
  onRowsFree,
  OVERTAKE,
  OLDER_COPY_WORDS,
  keepNewerCopy,
  loadNoticeOf,
  lockedRowsOf,
  makeVaultIfSafe,
  olderCopyOf,
  olderRowsOf,
  onSealedStateChange,
  recordSealedBytes,
  registryHasContents,
  registryHasProofCode,
  registryReadFor,
  lastLoadUnchanged,
  rowStateOf,
  savedSinceRead,
  SEALED_MAX_BYTES,
  sendDatingRows,
  takeOlderCopy,
  type IntegrityCheck as StoredIntegrityCheck,
  type LoadNotice,
  type LockedRow,
} from './api-store';
import { nextSyncDelay, SYNC_BASE_MS, SYNC_MIN_GAP_MS } from './sync-schedule';
import { forgetVault, onVaultChange, vaultKeyIfAny, vaultNeedsBackup, vaultKid } from './vault';
import {
  disclosureFrom,
  forgetLink,
  linkNotes,
  keysOn,
  listGrants,
  registerGrantKeeper,
  registerRecordLookup,
  sendGrant,
  syncGrants,
  VALUELESS_KEYS,
  type DisclosureKey,
} from './disclosure';
import {
  dropNames,
  dropOfferKeys,
  dropSampleNumbers,
  deviceOnlyInBackup,
  deviceOnlyRaw,
  deviceOnlyRecords,
  dropFromDevice,
  inOutbox,
  isDeviceOnly,
  keepOnDevice,
  keepRawOnDevice,
  keptOnDeviceOnly,
  markDeviceOnlyInBackup,
  neverSend,
  joinWaiting,
  knownCopy,
  noteHeld,
  noteKnown,
  setWaiting,
  stillStored,
  discardFromOutbox,
  isDiscarded,
  undiscard,
  onlyOnPage,
  purgeDeviceOnlyFromOutbox,
  keepName,
  keepOfferKey,
  keepSampleNumber,
  outboxNames,
  outboxOfferKeys,
  outboxSampleNumbers,
  outboxRecords,
  putInOutbox,
  scrubBeforeKeeping,
  takeFromOutbox,
  takeUnchanged,
  namesDeviceOnly,
} from './outbox';
import { holderKey, holderKeyIfAny, holderRequestsPaused } from './holder';
import { mirrorDatingQueue } from '../offline/dating-mirror';
import { enT, type Translator } from '../i18n/translate';
import type { AppKey } from '../i18n/app/en';
import { originNotes, type Origin } from './origin-notes';
import { joinCopies, joinOnto, same, sameContents } from './kept-copy';
import { hasOriginStep, originFromOffer, receivedOrigin } from './origin-travels';
import { sampleNumbersOf } from './sample-number';

/**
 * A second party confirming they received this material.
 *
 * Written by the registry when a recipient claims a transfer — never set by the holder,
 * because a confirmation you give yourself is not evidence. The identity is the
 * recipient's own handle and key, so the claim points at someone.
 */
export type Attestation = {
  /** Legacy name for addressedTo — kept so records written before the rename still render. */
  readonly attesterHandle?: string;
  /** The handle the sender addressed. Not a party this attestation confirms. */
  readonly addressedTo?: string;
  /** What the claim establishes, in words. */
  readonly confirms?: string;
  readonly attesterKey?: string;
  readonly type?: string;
  readonly transferId?: string;
  readonly attestedAt: number;
  /** Legacy, from before an attestation had to be earned. */
  readonly lab?: string;
};

/**
 * A parent: linked to a logged record (recordId set) or free-typed (name only). An animal
 * record's parents are its sire and dam: each has a role, and an individual ID ('' if none),
 * sealed with it (animal-profile.ts).
 */
export type ParentRef = {
  readonly recordId?: string;
  readonly name: string;
  readonly role?: ParentRole;
  readonly individualId?: string;
};

export type StrainRecord = {
  readonly id: string; // VEIL-XXXX
  /**
   * The number of VeilCore's copy this one was built on (api-store.ts baseOf): a save goes one above
   * it, so VeilCore refuses a copy built on anything but its newest. This browser's own note: never
   * sealed as part of the record, never in a file. Absent on a record VeilCore hasn't stored.
   */
  readonly rev?: number;
  /** Committed with the record and stored so the commitment can be recomputed. */
  readonly nonce?: string;
  readonly strainName: string;
  readonly bredBy: string;
  readonly dateCreated: string; // breeder's self-asserted claim (not cryptographically proven)
  readonly notes: string;
  readonly loggedAt: number; // when it was sealed, by this device's clock (not a trusted time until anchored)
  readonly recordFingerprint: string;
  /**
   * The record names its own key (key-binding.ts, SPEC 3.6.1): H(keybind, key, salt), sealed
   * and inside the fingerprint. Says nothing about the key without the salt, which stays
   * in this browser's record keys. Absent on records sealed before 14 October 2026.
   */
  readonly keyBinding?: string;
  readonly parents?: ParentRef[];
  readonly breedingMethod?: string;
  /**
   * The profile this record was sealed under. Absent on records sealed before
   * 3 October 2026, which keep the profile they were exported under (see envelope.ts).
   */
  readonly profile?: string;
  /** Species or other taxon, as the holder entered it. Optional for a plant, needed for an animal. */
  readonly taxon?: string;
  /**
   * An animal record's own details: breed, ID scheme, sex, herd (animal-profile.ts). Only on
   * records sealed under the animal profile, where refId is the individual ID and dateCreated
   * the date of birth.
   */
  readonly animal?: AnimalDetails;
  /**
   * A strain or line record's own details: group, deposit numbers, generation (strain-profile.ts).
   * Only on records sealed under the strain profile.
   */
  readonly strain?: StrainDetails;
  /**
   * A document record's own details: type, issuer, files (fingerprints only), the records it is
   * about (document-profile.ts). Only on records sealed under the document profile, where
   * strainName is the title, refId the reference and dateCreated the date on the document.
   */
  readonly document?: DocumentDetails;
  /**
   * Kept on this device and in the backup file only (docs/device-only-records.md): a document or
   * plant record whose holder chose, when sealing it, that nothing typed leaves the device. Only its
   * proof code is sent, to be dated. Outside the proof code; never sealed for the registry,
   * never sent. Set once, when the record is made, and never taken off here.
   */
  readonly deviceOnly?: true;
  /**
   * A copy of a lab's signed result that the lab keeps and dated, added from the lab's file
   * (LabResultCheck.tsx). The lab keeps every result it signs, so its proof code is the lab's on
   * VeilCore, and VeilCore refuses it from anyone else ("already registered by another holder").
   * This copy keeps the proof code out of the clear and away from dating (api-store.ts
   * publicPart, datingRowOf), so the first-holder rule is untouched and VeilCore keeps the copy,
   * with the claims made on it. Its date is the lab's, not this holder's: its page says so, and
   * offers nothing that would present it as dated by this holder (DocumentDetail.tsx). Sealed;
   * set when it is added (or by asCopies), never taken off; a correction of it is the holder's
   * own record and isn't a copy (issueCorrection).
   */
  readonly copy?: true;
  /** A document's field set (SPEC 4.5), sealed: the schema's id and the set's root (field-set.ts). */
  readonly fieldSchema?: string;
  readonly fieldSetRoot?: string;
  /** The numbers behind them and the secret their salts come from: the holder's copy only, never sealed. */
  readonly fieldSet?: HeldFieldSet;
  /** Claims this holder made about the record's numbers (claim-link.ts): outside the fingerprint. */
  readonly claims?: readonly MadeClaim[];
  /**
   * Claims this holder made about this record and another of theirs (two-record-claims.ts: the
   * two are different, or a correction only changed what it says), kept on both: outside the
   * fingerprint, like a claim.
   */
  readonly twoClaims?: readonly HeldTwoClaim[];
  /**
   * A laboratory's signature on the record's numbers (lab-attest.ts), checked when it was added:
   * outside the fingerprint, like a claim. `labOnChain` is the proveAttested call that published
   * it on Midnight; claim links carry it so a checker reads both.
   */
  readonly labSignature?: LabSignature;
  readonly labOnChain?: LabOnChain;
  /**
   * A lab result v2's statement (lab-result.ts): what the lab signed about the sample, the method
   * and the call, bound into the record through its lab-result.json file entry. The holder's
   * copy only, sealed like the rest of it; never public. `bindingId` is the lab's attestation
   * naming its key on this result, kept by the lab that signed it so a later result can withdraw it.
   */
  readonly labResult?: HeldLabResult;
  readonly photoFingerprints?: string[]; // photos hashed locally, never uploaded
  readonly refId?: string; // breeder's own reference / lot ID
  /**
   * The pairing fingerprint: the contract's `commit` over the report file's SHA-256
   * (commitment.ts fingerprintFile), so the pairing can be dated on the network. It is NOT
   * the file's SHA-256; a lab signs the SHA-256 (dnaFileSha256).
   */
  readonly dnaFingerprint?: string;
  readonly dnaFileName?: string;
  readonly dnaPairedAt?: number;
  /** The saved report file's plain SHA-256, hex: what a lab's signature names. Absent on pairings saved before 15 October 2026. */
  readonly dnaFileSha256?: string;
  /** The lab report (registry result id) the saved file came from, when it was saved from one. */
  readonly dnaResultId?: string;
  /**
   * The record's own pairing salt (round 5, CONTRACT.md #29; dna-link.ts): what a shared lab
   * report is published as is H(dnapair, the file's SHA-256, the record's proof code, this
   * salt), never the SHA-256. It travels only in the holder's check link, after the #. Sealed
   * with the record, outside its fingerprint; made once and kept.
   */
  readonly dnaPairSalt?: string;
  /**
   * The record's name salt (round 6, CONTRACT.md #33; verify-link.ts nameCodeOf): 32 random
   * bytes, hex. The record publishes the name's salted code (`nameCode`, a clear field made at
   * each save from the name, the proof code and this salt); the holder's check links carry the
   * salt after the # (`ns`), so a check page can tell whether the name in a link is the
   * record's. Sealed with the record, outside its fingerprint; made once and kept.
   */
  readonly nameSalt?: string;
  readonly attestation?: Attestation; // Phase 2.4

  // Set by the registry when a record arrives through a transfer. The recipient holds
  // material descended from the source, not a copy of the source's evidence.
  /** The source record's id. */
  /** Set on a correcting record: the record it supersedes, and how severely. */
  readonly supersedes?: {
    recordId: string;
    reason: string;
    descentSeverity: 'cosmetic' | 'material';
    termsSeverity: 'cosmetic' | 'material';
    effectiveAt: string;
    changedFields: string[];
  };
  /** Set on a superseded record: the correction that replaced it. */
  readonly supersededBy?: string;

  readonly receivedFrom?: string;
  /** The source record's commitment — what an attestation about the source points at. */
  readonly receivedFromCommitment?: string;
  readonly receivedAt?: number;
  readonly transferId?: string;
  readonly quantity?: string;
  readonly licenseIds?: string[]; // Phase 3

  // The receiver's own notes on a received record. None of these is in the record's
  // fingerprint (commitment.ts committedRecordFields), so writing them never changes what
  // the lab signed; they are kept in the receiver's own set, not shown publicly.
  /** The sender's note that came with the delivery (the claim gives it to the receiver only). */
  readonly deliveryNote?: string;
  /**
   * Who sent it, as the sender typed it in their sealed offer (persona review, 17 Oct): the
   * page says "From <name> · their record VEIL-…" instead of two ids. Only from a sealed
   * offer opened with the code's key; kept in the sealed copy only, never a clear field.
   */
  readonly senderName?: string;
  /**
   * The sender holds agreement lines for it (origin-travels.ts AGREEMENT_FIELDS: a permit, a country,
   * a registration) and didn't send them.
   * Only that; from inside the sealed offer, kept in the sealed copy only.
   */
  readonly agreementsLeftOut?: true;
  /** The lab's own reference or accession number. Not refId: refId is in the fingerprint. */
  readonly labRef?: string;
  /** The breeder's lock for lab reports, from the delivery code (a public key). */
  readonly resultLock?: string;
  /** The lab turned the sample away: nothing was signed. */
  readonly receiptRejected?: { readonly reason: 'damaged' | 'wrong-sample'; readonly at: number };

  // The holder's own choices, kept sealed with the record (outside the fingerprint).
  /**
   * What the holder chose to publish about this record (disclosure.ts): the only source of
   * what is published (CONTRACT.md #19). The registry's list of grants is a hint that one
   * may need sending again, never a choice.
   */
  readonly grant?: DisclosureKey[];
  /**
   * Keys the registry listed for this record before it was locked, which publish values
   * (round 3, P2). Not taken as the holder's choice: the app asks the holder first
   * (confirmGrant). Only `existence` and `descent-clean`, which publish nothing, are kept
   * without asking.
   */
  readonly grantToConfirm?: DisclosureKey[];
  /**
   * The lab signatures (lab reports and receipts) the holder chose to show on their check
   * link (8 Nov 2026, disclosure.ts GrantValues.sharedAttestations): the registry keeps them
   * private otherwise. Off unless the holder turns one on.
   */
  readonly sharedAttestations?: string[];
  /**
   * Where `resultLock` came from: the lab code (pasted here), or the sender's sealed offer
   * (round 3, P1). A lock without this was put on the record before either was required, and
   * is used only when it matches the lock this browser kept from the code (lab-results.ts
   * reportLockFor).
   */
  readonly resultLockFrom?: 'code' | 'offer';
  /**
   * The name the holder gave each delivery's recipient, by transfer id (CONTRACT.md #15).
   * The registry gets only a tag for it; the name is shown from here.
   */
  readonly sentTo?: Readonly<Record<string, string>>;
  /**
   * Each delivery's offer key, by transfer id (CONTRACT.md #27): on the sender's source record
   * for every lab code made from it, on a lab's received record for its own delivery. It opens
   * the delivery's sealed offer and sample details, which the registry stores locked. Kept
   * here, sealed with the vault key, so a restore from the backup file brings it back.
   */
  readonly offerKeys?: Readonly<Record<string, string>>;
  /**
   * The sample number each delivery of this record went out under, by transfer id
   * (sample-number.ts): the only place that says which number was which record. Kept here,
   * locked with the record, so a restore from the backup file brings it back.
   */
  readonly sampleNumbers?: Readonly<Record<string, string>>;
  /**
   * The record's own secrets (record-keys.ts), sealed with the record (round 4, F5): its lab
   * reports are locked to the record secret, which used to live only in this browser and the
   * backup file, so a plant logged after the last checked backup lost it, and its lab reports,
   * when storage was wiped. Every save adds it to a record this browser holds keys for; a
   * load gives it back to a browser that has none (a restored vault key). Never a clear field,
   * never taken from a row the server holds in plain text, never in an export.
   */
  readonly secrets?: SealedSecrets;
};

/** The receiver's own notes on a received record: outside the fingerprint, so safe to change. */
export type ReceivedNotes = Partial<
  Pick<
    StrainRecord,
    | 'deliveryNote'
    | 'labRef'
    | 'resultLock'
    | 'resultLockFrom'
    | 'receiptRejected'
    | 'offerKeys'
    | 'senderName'
    | 'agreementsLeftOut'
  >
>;

/**
 * A stored record, checked on the way in.
 *
 * Deliberately loose about which fields must be present and strict about the type
 * of any that are. A guard that demanded every field would silently drop a
 * breeder's older records from their own set, and losing someone's evidence to a
 * schema change is a worse failure than carrying a record with a missing note.
 * The id has to be there, because everything else keys off it.
 */
export const isStrainRecord = (v: unknown): v is StrainRecord => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const r = v as Record<string, unknown>;
  if (typeof r.id !== 'string') return false;
  const str = (x: unknown) => x === undefined || typeof x === 'string';
  const num = (x: unknown) => x === undefined || typeof x === 'number';
  return (
    str(r.strainName) &&
    str(r.bredBy) &&
    str(r.dateCreated) &&
    str(r.notes) &&
    str(r.recordFingerprint) &&
    str(r.nonce) &&
    str(r.dnaFingerprint) &&
    str(r.dnaFileSha256) &&
    str(r.dnaResultId) &&
    str(r.dnaPairSalt) &&
    str(r.nameSalt) &&
    str(r.profile) &&
    str(r.taxon) &&
    str(r.keyBinding) &&
    str(r.fieldSchema) &&
    str(r.fieldSetRoot) &&
    (r.fieldSet === undefined ||
      (typeof r.fieldSet === 'object' && r.fieldSet !== null && !Array.isArray(r.fieldSet))) &&
    (r.claims === undefined || Array.isArray(r.claims)) &&
    (r.twoClaims === undefined || Array.isArray(r.twoClaims)) &&
    (r.labSignature === undefined ||
      (typeof r.labSignature === 'object' && r.labSignature !== null && !Array.isArray(r.labSignature))) &&
    (r.labOnChain === undefined ||
      (typeof r.labOnChain === 'object' && r.labOnChain !== null && !Array.isArray(r.labOnChain))) &&
    (r.labResult === undefined ||
      (typeof r.labResult === 'object' && r.labResult !== null && !Array.isArray(r.labResult))) &&
    num(r.loggedAt) &&
    num(r.dnaPairedAt) &&
    (r.parents === undefined || Array.isArray(r.parents)) &&
    (r.animal === undefined || (typeof r.animal === 'object' && r.animal !== null && !Array.isArray(r.animal))) &&
    (r.strain === undefined || (typeof r.strain === 'object' && r.strain !== null && !Array.isArray(r.strain))) &&
    (r.document === undefined ||
      (typeof r.document === 'object' && r.document !== null && !Array.isArray(r.document))) &&
    (r.deviceOnly === undefined || r.deviceOnly === true) &&
    (r.copy === undefined || r.copy === true)
  );
};

export type NewRecordInput = {
  /** Made with newRecordId() when the record's key had to exist before sealing. */
  id?: string;
  keyBinding?: string;
  nonce?: string;
  strainName: string;
  bredBy: string;
  dateCreated: string;
  notes: string;
  loggedAt: number;
  recordFingerprint: string;
  parents?: ParentRef[];
  breedingMethod?: string;
  profile?: string;
  taxon?: string;
  photoFingerprints?: string[];
  refId?: string;
  animal?: AnimalDetails;
  strain?: StrainDetails;
  document?: DocumentDetails;
  /** Keep it on this device and in the backup only (documents and plants; StrainRecord.deviceOnly). */
  deviceOnly?: true;
  /** A copy of a record another holder dated (StrainRecord.copy). */
  copy?: true;
  fieldSchema?: string;
  fieldSetRoot?: string;
  fieldSet?: HeldFieldSet;
  labSignature?: LabSignature;
  labResult?: HeldLabResult;
  /** The name's salt (round 6): made when the record is sealed (seal-record.ts). */
  nameSalt?: string;
};

/** Records whose id is referenced as a parent by the given record (its children). */
export const childrenOf = (id: string): StrainRecord[] =>
  records.filter((r) => (r.parents ?? []).some((p) => p.recordId === id));

/** The registry's records collection: the holder's whole set is saved and read under it. */
export const RECORDS_KEY = 'veilcore.records.v1';

let records: StrainRecord[] = [];

/**
 * Records here that the free plan will count once VeilCore stores them (billing.ts waitingCount):
 * a row VeilCore has answered for (any row state) is already in the registry's own count.
 */
export const waitingHere = (rs: readonly StrainRecord[] = records): number =>
  waitingCount(rs, (id) => rowStateOf(RECORDS_KEY, id) !== undefined);
const listeners = new Set<() => void>();
/**
 * Whether a load from the registry has finished once on this page (with records or without,
 * or failed). A page opened straight on a record's address waits for it before saying the
 * record isn't in this browser (final review, L1).
 */
let loadedOnce = false;

const notify = () => {
  listeners.forEach((l) => l());
  mirrorForWorker();
};

/**
 * Draw the pages showing records again when only where a record is kept has changed: the same
 * records, as a new list, or useRecords sees no change.
 */
const redraw = () => {
  records = [...records];
  notify();
};

/**
 * A record's keys removed from this browser (record-keys.ts forgetKeys): the same secret comes
 * out of every copy of the record this browser stores readable, so it is in no stored value
 * afterwards (removed-keys.test.ts):
 *   - a record kept on this device only (its store, outbox.ts keepOnDevice), and
 *   - a record not yet saved at the registry, or with a change waiting to be sent (the outbox,
 *     which keeps what this page holds, so this page's copy loses them too).
 * A record whose locked copy the registry holds, with nothing waiting, keeps them in that copy,
 * which this browser stores nowhere readable: another device gets the keys back from it. Only
 * secrets equal to the removed ones are taken: a record's own other secrets are never touched.
 */
const withoutSecrets = <T extends Record<string, unknown>>(r: T): T => {
  const { secrets: _gone, ...rest } = r;
  void _gone;
  return rest as T;
};
const holds = (r: unknown, secret: string): boolean =>
  isObject(r) && isObject(r.secrets) && r.secrets.recordSecret === secret;
onKeysForgotten((id, secret) => {
  const kept = deviceOnlyRecords()[id];
  const waiting = outboxRecords()[id];
  const here = records.find((r) => r.id === id);
  const savedThere = !kept && !waiting && !isDeviceOnly(here) && rowStateOf(RECORDS_KEY, id) === 'open';
  if (holds(kept, secret)) keepOnDevice([withoutSecrets(kept)]);
  if (holds(waiting, secret)) putInOutbox([withoutSecrets(waiting)]);
  if (!savedThere && holds(here, secret)) {
    records = records.map((r) => (r.id === id ? withoutSecrets(r) : r));
    notify();
  }
  // A record waiting on a correction's answer (UnsureEntry) is kept readable in this browser too,
  // as it was before the correction and with any change since: rewritten without them (keepUnsure).
  if (isObject(unsureStore()[holderKeyIfAny()?.toLowerCase() ?? '']?.[id]) || unsure.has(id)) keepUnsure();
});
// Where a record can be kept, for undoing the keys of one that came to nothing (record-keys.ts
// forgetUnusedKeys): on this page, waiting to be sent, on this device only, a correction whose
// answer was lost, or at VeilCore (its locked copy, or its proof code alone).
setRecordKept(
  (id) =>
    records.some((r) => r.id === id) ||
    inOutbox(id) ||
    keptOnDeviceOnly(id) ||
    [...unsureNow().values()].some((e) => e.correctionId === id) ||
    rowStateOf(RECORDS_KEY, id) !== undefined ||
    registryHasProofCode(id),
);
// And whatever is kept for this record afterwards: a change to it that waits to be sent carries
// the page's copy, which holds them again once read from the record's locked copy at VeilCore.
scrubBeforeKeeping((r) => (isString(r.id) && isObject(r.secrets) && keysRemovedHere(r.id) ? withoutSecrets(r) : r));

/**
 * The offline worker's copy of what waits to be dated (offline/dating-mirror.ts): the dating rows
 * of records kept here whose proof code hasn't reached VeilCore, the same ones dateFirst sends.
 */
const mirrorForWorker = (): void => {
  try {
    const rows = [...Object.values(outboxRecords()), ...Object.values(deviceOnlyRecords())]
      .filter((r) => isString(r.id) && !deleting.has(r.id) && !registryHasProofCode(r.id))
      .map(datingRowOf)
      .filter((r): r is NonNullable<typeof r> => r !== undefined);
    mirrorDatingQueue(holderKeyIfAny(), rows);
  } catch {
    /* the worker's copy is only a help: the page still sends */
  }
};

/**
 * What the last load found besides the records it could open (api-store.ts): records
 * sealed with a key this browser doesn't have, and whether the set came back whole.
 */
export type SealedView = {
  readonly locked: readonly LockedRow[];
  readonly notice: LoadNotice;
  /**
   * Why older records aren't locked yet, when it isn't a backup: this browser can't keep a
   * key (a private window, blocked site data), so none was made and nothing was changed.
   */
  readonly vaultProblem?: 'cant-store';
};
let sealedView: SealedView = { locked: [], notice: { truncated: false, unreadable: 0 } };
let vaultProblem: 'cant-store' | undefined;
const refreshSealedView = () => {
  sealedView = {
    // Never a record kept on this device only: whatever the registry sent under its id, the
    // record is here, and is not offered as a locked row to delete or restore.
    locked: lockedRowsOf(RECORDS_KEY).filter((l) => !keptOnDeviceOnly(l.id)),
    notice: loadNoticeOf(RECORDS_KEY),
    ...(vaultProblem ? { vaultProblem } : {}),
  };
  notify();
};
onSealedStateChange(refreshSealedView);

/**
 * Records this browser can't open (CONTRACT.md #11): sealed with a vault key it doesn't
 * have. Shown by their public name, never sent back by a save, never edited or sent; they
 * can be deleted. The backup file holding the key opens them again.
 */
export const lockedRecords = (): readonly LockedRow[] => sealedView.locked;

/**
 * A record's fingerprint check, worked out in this browser when it was loaded or saved:
 * the registry can't read a record, so it no longer checks one. 'mismatch' means the
 * contents don't match the fingerprint; such a record is never saved again or sent.
 */
export const integrityOf = (id: string): StoredIntegrityCheck | undefined => storedIntegrityOf(id);

/** Ids whose plain-text (pre-sealing) row this session already tried to save sealed. */
const converted = new Set<string>();
let syncedOnce = false;
let converting: Promise<void> | null = null;

/**
 * Save again, sealed, the records the registry still holds in plain text (saved before
 * sealing), CONTRACT.md #23. Only under the key the holder's other rows use, and only once
 * that key is in a backup the app has checked: until then the plain-text rows stay as they
 * are (the registry still serves them to their holder, so waiting loses nothing), and a v2
 * backup made before still opens them.
 *
 * With no key here and no sealed row anywhere, one is made now (api-store.ts
 * makeVaultIfSafe), so there is something to back up; the app asks for the backup
 * (vault.ts vaultNeedsBackup), and conversion runs once it is checked. A browser that can't
 * keep a key makes none and converts nothing (sealedView.vaultProblem says why).
 *
 * The registry's grants for these records are its word, not the holder's (round 3, P2): a
 * server could list keys the holder never chose, and from then on the browser would publish
 * values the server never had (a DNA report's hash, the parents of a correction). So only the
 * keys that publish nothing (existence, descent-clean) are taken into the sealed copy; any
 * other key listed waits in `grantToConfirm`, and the app asks the holder (confirmGrant)
 * before it is shared again. After the save the kept grant is sent once (CONTRACT.md #19, L6).
 */
const convertLegacy = (): Promise<void> => {
  converting ??= (async () => {
    // Never a record kept on this device only, whatever state the registry's row for its id is in.
    const legacy = records.filter(
      (r) => rowStateOf(RECORDS_KEY, r.id) === 'legacy' && !converted.has(r.id) && !neverSend(r),
    );
    if (legacy.length === 0) return;
    if (!vaultKeyIfAny()) {
      if (lockedRecords().some((l) => l.kid)) return; // the key is in a backup; restore it first
      const made = await makeVaultIfSafe();
      vaultProblem = made === 'cant-store' ? 'cant-store' : undefined;
      refreshSealedView();
      return; // nothing is converted until the new key is in a checked backup
    }
    if (vaultNeedsBackup()) return;
    const listed = await listGrants();
    if (listed === null) return; // the registry couldn't list them now: tried again at the next sync
    const ids = new Set(legacy.map((r) => r.id));
    for (const id of ids) converted.add(id);
    const listedKeys = new Map(listed.map((g) => [g.recordId, keysOn(disclosureFrom(g.show))]));
    records = records.map((r) => {
      const keys = listedKeys.get(r.id);
      if (!ids.has(r.id) || r.grant !== undefined || !keys) return r;
      const ask = keys.filter((k) => !VALUELESS_KEYS.includes(k));
      return {
        ...r,
        grant: keys.filter((k) => VALUELESS_KEYS.includes(k)),
        ...(ask.length ? { grantToConfirm: ask } : {}),
      };
    });
    await saveAll();
    for (const id of ids) {
      const r = getRecord(id);
      if (r?.grant && rowStateOf(RECORDS_KEY, id) === 'open' && integrityOf(id) !== 'mismatch') {
        await sendGrant(r, r.grant);
      }
    }
  })().finally(() => {
    converting = null;
  });
  return converting;
};

// A checked backup (or a restored key) is what conversion waits for, and what records kept
// in this browser for the registry wait for (round 3, L1): they are read in again (another
// tab may have kept some) and sent.
let waitingForBackup = !vaultKeyIfAny() || vaultNeedsBackup();
onVaultChange(() => {
  const waiting = !vaultKeyIfAny() || vaultNeedsBackup();
  const justBackedUp = waitingForBackup && !waiting;
  waitingForBackup = waiting;
  if (waiting) return;
  if (records.some((r) => rowStateOf(RECORDS_KEY, r.id) === 'legacy')) void convertLegacy();
  else if (justBackedUp && Object.keys(outboxRecords()).length) void hydrate();
});

/** This page's saves of the record set still on their way to the registry. */
const savesOnTheWay = new Set<Promise<SaveResult>>();
/** How many records were removed here because their holder deleted them elsewhere (said once). */
const removedAsDeleted = new Set<string>();
const removedListeners = new Set<() => void>();
export const removedAsDeletedCount = (): number => removedAsDeleted.size;
export const onRemovedAsDeleted = (l: () => void): (() => void) => {
  removedListeners.add(l);
  return () => removedListeners.delete(l);
};
export const clearRemovedAsDeleted = (): void => {
  removedAsDeleted.clear();
  removedListeners.forEach((l) => l());
};

/**
 * Corrections kept here whose link names a record its holder deleted (dropDeletedLinks): the
 * registry will never take them, so they are said as that, with the way to let them go.
 */
const linksDeletedHere = new Set<string>();
const linksDeletedListeners = new Set<() => void>();
/** The first such correction kept here, if any (SaveProblemBar links to its page). */
export const linksDeletedFirst = (): string | undefined => {
  for (const id of linksDeletedHere) if (records.some((r) => r.id === id)) return id;
  return undefined;
};
export const onLinksDeleted = (l: () => void): (() => void) => {
  linksDeletedListeners.add(l);
  return () => linksDeletedListeners.delete(l);
};

/** Ids being deleted now (deleteRecord): no save or dating row carries them meanwhile. */
const deleting = new Set<string>();

/**
 * A live record whose correction link names a deleted record (code "links-deleted"): a stale
 * copy from before the correction was taken back. Never dropped, and its keys stay. A record
 * pointing at a deleted correction loses that link and is saved again; a correction of a
 * deleted record the registry never took is let go (it can't be saved, ever).
 */
const dropDeletedLinks = (result: SaveResult): SaveResult => {
  const links = result.refused.filter((r) => r.linksDeleted);
  if (!links.length) return result;
  let changed = false;
  for (const ref of links) {
    if (ref.linksDeleted === 'supersededBy') {
      records = records.map((r) => {
        if (r.id !== ref.id || !r.supersededBy) return r;
        changed = true;
        const { supersededBy: _gone, ...rest } = r;
        void _gone;
        return rest;
      });
    } else if (
      rowStateOf(RECORDS_KEY, ref.id) === undefined &&
      // Its proof code already dated: kept, keys and all, so the holder can still prove it.
      !registryHasProofCode(ref.id) &&
      records.some((r) => r.id === ref.id)
    ) {
      records = records.filter((r) => r.id !== ref.id);
      takeFromOutbox([ref.id]);
      forgetKeys(ref.id);
      forgetLink(ref.id);
      changed = true;
      // Said like any record removed because of a deletion elsewhere (SaveProblemBar).
      const was = removedAsDeleted.size;
      removedAsDeleted.add(ref.id);
      if (removedAsDeleted.size > was) removedListeners.forEach((l) => l());
    } else if (records.some((r) => r.id === ref.id)) {
      // Kept (its proof code is dated, or VeilCore holds an earlier copy): the registry will
      // refuse it every time, so it is said, never resent in silence (unsavedReason).
      if (!linksDeletedHere.has(ref.id)) {
        linksDeletedHere.add(ref.id);
        linksDeletedListeners.forEach((l) => l());
      }
    }
  }
  if (changed) {
    notify();
    persist();
  }
  // Out of the save's own refusals either way: a dropped link is saved again, and a kept
  // correction stays kept (its page and the save bar say why: unsavedReason, linksDeletedFirst).
  const refused = result.refused.filter((r) => !r.linksDeleted);
  return { ...result, refused, ok: result.ok || (refused.length === 0 && !result.offline && !result.held?.length) };
};

/**
 * Records the registry says their holder deleted (another tab or device, or a restored backup
 * that still had them): gone from here too, and not reported as a save problem. Only the
 * row's own id refused as "deleted"; a refused link never drops a record (dropDeletedLinks).
 */
const dropDeleted = (result: SaveResult): SaveResult => {
  result = dropDeletedLinks(result);
  const gone = new Set(result.refused.filter((r) => r.deleted).map((r) => r.id));
  if (!gone.size) return result;
  records = records.filter((r) => !gone.has(r.id));
  takeFromOutbox([...gone]);
  for (const id of gone) {
    forgetKeys(id);
    forgetLink(id);
  }
  notify();
  // Saved here too, or the copy came back on every reload until the next refused save.
  persist();
  // Counted by id: a restore can lose the row through a reload before its refusal arrives.
  const was = removedAsDeleted.size;
  for (const id of gone) removedAsDeleted.add(id);
  if (removedAsDeleted.size > was) removedListeners.forEach((l) => l());
  const refused = result.refused.filter((r) => !r.deleted);
  return { ...result, refused, ok: result.ok || (refused.length === 0 && !result.offline && !result.held?.length) };
};

/**
 * Records whose correction's save lost its answer (records.ts issueCorrection): the registry may
 * hold the correction, with the record pointing to it, or neither. Until a read of the registry
 * says which, the record is not saved: this page's copy, put back as it was before the
 * correction, would go out above the registry's and drop the link to a correction it holds (a
 * record cut off from its correction, never correctable again). `before`: the record as it was
 * then; `here`: as this browser has it now, with any change made meanwhile (settleUnsure keeps
 * it). Kept in this browser (UNSURE_KEY), like the outbox, so a reload doesn't lose that change;
 * shown meanwhile as not saved yet (unsavedReason).
 */
type UnsureEntry = {
  correctionId: string;
  before: StrainRecord;
  here?: StrainRecord;
  at?: number;
  /** When this browser first found its holder key no longer in use here (sweepUnsure). */
  leftAt?: number;
};
const UNSURE_KEY = 'veilcore.unsure.v1';
const unsure = new Map<string, UnsureEntry>();
/** Entries this tab settled since it last wrote the set (id → the entry's `at`), to take out of the kept set. */
const settledHere = new Map<string, number>();
let unsureLoadedFor: string | null | undefined;

/** This holder's unsure records, as kept in this browser: { holder key → { id → entry } }. */
const unsureStore = (): Record<string, Record<string, UnsureEntry>> => {
  try {
    const raw = localStorage.getItem(UNSURE_KEY);
    const v: unknown = raw ? JSON.parse(raw) : {};
    return v && typeof v === 'object' ? (v as Record<string, Record<string, UnsureEntry>>) : {};
  } catch {
    return {};
  }
};

/**
 * How long an entry of a holder key not in use in this browser is kept. For the key in use,
 * every read of the registry settles every entry (refresh, settleUnsure), and the app reads it on
 * start and at each sync: an entry lasts only while the registry can't be reached, and it is
 * shown meanwhile as not saved yet, so it is never dropped by age. An entry of another key (left
 * by Start over) can only be settled if that key comes back with its backup: it is kept this
 * long from when its key stopped being used here, as long as a deal message waiting to be sent
 * (deal-client.ts KEEP_MS), and Start over says so before it happens.
 */
export const UNSURE_KEEP_MS = 30 * 86_400_000;

/**
 * Drop from this browser what no read of the registry can settle here any more: entries of a
 * holder key that hasn't been in use here for UNSURE_KEEP_MS, and entries that can't be read.
 * The window starts the first time this finds the key not in use (`leftAt`), and a key that
 * comes back (restored from its backup) loses that mark. The key in use is never dropped by
 * age. Run on load (unsureNow) and by Start over.
 */
export const sweepUnsure = (now = Date.now()): void => {
  const h = holderKeyIfAny()?.toLowerCase() ?? null;
  try {
    const all = unsureStore();
    let changed = false;
    for (const [key, entries] of Object.entries(all)) {
      const kept: Record<string, UnsureEntry> = {};
      for (const [id, e] of Object.entries(entries && typeof entries === 'object' ? entries : {})) {
        if (!e || typeof e.correctionId !== 'string' || !isStrainRecord(e.before)) {
          changed = true;
          continue;
        }
        if (key === h) {
          if (e.leftAt === undefined) kept[id] = e;
          else {
            const { leftAt: _back, ...rest } = e;
            void _back;
            kept[id] = rest;
            changed = true;
          }
        } else if (typeof e.leftAt !== 'number') {
          kept[id] = { ...e, leftAt: now };
          changed = true;
        } else if (now - e.leftAt > UNSURE_KEEP_MS) changed = true;
        else kept[id] = e;
      }
      if (Object.keys(kept).length) all[key] = kept;
      else {
        delete all[key];
        changed = true;
      }
    }
    if (!changed) return;
    if (Object.keys(all).length) localStorage.setItem(UNSURE_KEY, JSON.stringify(all));
    else localStorage.removeItem(UNSURE_KEY);
  } catch {
    /* blocked storage: nothing kept to sweep */
  }
};

/**
 * How many records of the holder key in use wait on a correction's answer (UnsureEntry). Start
 * over says first that it deletes them (device-wipe.ts deletes the whole store).
 */
export const unsureCount = (): number => unsureNow().size;

/** The unsure set, read from this browser once per holder key. */
const unsureNow = (): Map<string, UnsureEntry> => {
  const h = holderKeyIfAny()?.toLowerCase() ?? null;
  if (unsureLoadedFor !== h) {
    unsureLoadedFor = h;
    unsure.clear();
    sweepUnsure();
    if (h)
      for (const [id, e] of Object.entries(unsureStore()[h] ?? {}))
        if (e && typeof e.correctionId === 'string' && isStrainRecord(e.before)) unsure.set(id, e);
  }
  return unsure;
};

/** This record's keys were removed from this browser on purpose and haven't come back. */
const keysRemovedHere = (id: string): boolean => wasForgotten(id) && keysFor(id) === undefined;

const withoutUnsureSecrets = (e: UnsureEntry): UnsureEntry => ({
  ...e,
  before: withoutSecrets(e.before),
  ...(e.here ? { here: withoutSecrets(e.here) } : {}),
});

/**
 * Keep the unsure set in this browser, merged with what is kept there already: every tab of this
 * browser writes it, so another tab's entries stay. By record id, the newer entry (`at`) is kept;
 * one this tab settled goes, unless the kept one is newer (another tab's since).
 */
const keepUnsure = (): void => {
  const h = holderKeyIfAny()?.toLowerCase();
  if (!h) return;
  try {
    const all = unsureStore();
    const merged: Record<string, UnsureEntry> = { ...(all[h] ?? {}) };
    for (const [id, at] of settledHere) if (merged[id] && (merged[id].at ?? 0) <= at) delete merged[id];
    for (const [id, e] of unsure) if (!merged[id] || (merged[id].at ?? 0) <= (e.at ?? 0)) merged[id] = e;
    // Never the keys of a record removed from this browser ("Remove from this browser"): the
    // registry's copy keeps them, and settleUnsure compares the two kept copies, so taking them
    // out of both changes nothing it does.
    for (const [id, e] of Object.entries(merged)) if (keysRemovedHere(id)) merged[id] = withoutUnsureSecrets(e);
    settledHere.clear();
    if (Object.keys(merged).length) all[h] = merged;
    else delete all[h];
    if (Object.keys(all).length) localStorage.setItem(UNSURE_KEY, JSON.stringify(all));
    else localStorage.removeItem(UNSURE_KEY);
  } catch {
    /* blocked storage: kept for this page only */
  }
};

/**
 * A record kept on this device only (docs/device-only-records.md) is never given to a save: every
 * save of the record set goes through saveRecords, which takes these out first (api-store.ts
 * sealForSave skips one too, should any reach it). A change made to one here (its name salt, its
 * secrets) is kept in this browser instead, where the record lives.
 */
const withoutDeviceOnly = (rows: readonly StrainRecord[]): StrainRecord[] => {
  // By the record's mark or by its id in this browser's own store (outbox.ts neverSend): a row
  // in the registry's shape under such an id, without the mark, is not sent either.
  const mine = rows.filter(neverSend);
  if (mine.length === 0) return rows as StrainRecord[];
  const kept = deviceOnlyRecords();
  // Only a marked copy of a record already kept here replaces the kept copy.
  const changed = mine.filter(
    (r) => isDeviceOnly(r) && r.id in kept && JSON.stringify(kept[r.id]) !== JSON.stringify(r),
  );
  if (changed.length) keepOnDevice(changed);
  return rows.filter((r) => !neverSend(r));
};

/**
 * Send what waits in the queue (and the rows the registry needs again as they are), and take in the
 * answer (settle). `extra`: rows sent as given, not as the page has them: what may be shown only once
 * it is stored. `now`: ids sent whatever is on its way for them. Never an unsure record, and never one
 * kept on this device only.
 */
const saveRecords = (extra: readonly StrainRecord[] = [], now: readonly string[] = []): Promise<SaveResult> => {
  const given = new Set(extra.map((r) => r.id));
  const all = withoutDeviceOnly([...extra, ...records.filter((r) => !given.has(r.id))]);
  const held = unsureNow();
  if (held.size) {
    // Not sent; this browser keeps the change made to it, for when it is settled.
    let kept = false;
    for (const r of all) {
      const e = held.get(r.id);
      if (e && e.here !== r) {
        e.here = r;
        e.at = Date.now();
        kept = true;
      }
    }
    if (kept) keepUnsure();
  }
  const queue = outboxRecords();
  const sent = all.filter(
    (r) =>
      !deleting.has(r.id) && !held.has(r.id) && (given.has(r.id) || r.id in queue || needsResave(RECORDS_KEY, r.id)),
  );
  const p = store.save(RECORDS_KEY, sent, now).then((answer) => {
    settle(answer, sent);
    return dropDeleted(answer);
  });
  savesOnTheWay.add(p);
  const done = () => void savesOnTheWay.delete(p);
  p.then(done, done);
  return p;
};
// A row with something newer than its request on the way: sent as it is once that is over.
onRowsFree(RECORDS_KEY, () => void saveAll());

/**
 * After a save. What VeilCore has now leaves the queue, if nothing was added to it since; the page's
 * copy is built on it from here. What it refused by name, of a record it has, is its answer: not kept to
 * send again (its copy is read back). Everything else stays in the queue: offline, a refusal of the
 * whole save, an older copy (joined and sent again, saveAll), and a new record whatever the answer.
 */
const settle = (result: SaveResult, sent: readonly StrainRecord[]): void => {
  const has = new Set([...(result.accepted ?? []), ...(result.stored ?? [])]);
  // One VeilCore had already as it is: at the number it was taken at, not the one this copy left with.
  const revOf = (r: StrainRecord): number =>
    result.revs?.[r.id] ?? Math.max(r.rev ?? 0, (knownCopy(r.id)?.rev as number | undefined) ?? 0);
  const stored = new Map(sent.filter((r) => has.has(r.id)).map((r) => [r.id, { ...r, rev: revOf(r) }]));
  const before = Object.keys(outboxRecords()).length;
  records = records.map((r) => {
    const s = stored.get(r.id);
    if (!s || (r.rev ?? 0) > s.rev) return r;
    // `extra` can hold what the page doesn't show yet, and the page what was changed since.
    return joinCopies(knownCopy(r.id), r, s) as StrainRecord;
  });
  takeUnchanged([...stored.values()]);
  noteKnown([...stored.values()], inOutbox);
  for (const id of has) cantSave.delete(id);
  for (const r of result.refused) {
    const why = r.words === 'app.sealed.refuse.tooLarge' ? 'tooLarge' : OTHER_KEY.test(r.reason) ? 'key' : undefined;
    if (why) cantSave.set(r.id, why);
    else cantSave.delete(r.id);
  }
  const answered = new Set(
    result.refused
      .filter((r) => r.id !== '*' && r.words !== OLDER_COPY_WORDS)
      .map((r) => r.id)
      .filter((id) => registryHasContents(RECORDS_KEY, id) && rowStateOf(RECORDS_KEY, id) !== 'locked'),
  );
  takeUnchanged(sent.filter((r) => answered.has(r.id)));
  // Not stored now: said as not saved yet, without waiting to see (unsavedReason).
  if (!result.ok) for (const r of sent) if (!has.has(r.id) && justChanged.has(r.id)) justChanged.set(r.id, 0);
  const left = outboxRecords();
  for (const id of justChanged.keys()) if (!(id in left)) justChanged.delete(id);
  // No longer "not saved yet", or "not dated yet".
  if (Object.keys(left).length !== before || !result.ok) redraw();
  joinQueue();
};

/** How long a correction waits for this page's saves on their way (savesSettled). Changed by tests. */
export const SAVES_WAIT = { ms: 15_000 };

/** savesSettled, or false when they are still on their way after SAVES_WAIT (a save that never answers). */
const savesSettledInTime = async (): Promise<boolean> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<false>((r) => {
    timer = setTimeout(() => r(false), SAVES_WAIT.ms);
  });
  try {
    return await Promise.race([savesSettled().then(() => true as const), late]);
  } finally {
    clearTimeout(timer);
  }
};

/** This page's dating request on its way (dateFirst), settled within SAVES_WAIT; true when there is none. */
const datingSettledInTime = async (): Promise<boolean> => {
  const on = dating;
  if (!on) return true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<false>((r) => {
    timer = setTimeout(() => r(false), SAVES_WAIT.ms);
  });
  try {
    return await Promise.race([
      on.then(
        () => true as const,
        () => true as const,
      ),
      late,
    ]);
  } finally {
    clearTimeout(timer);
  }
};

const savesSettled = async (): Promise<void> => {
  for (let i = 0; i < 5 && savesOnTheWay.size; i++) await Promise.allSettled([...savesOnTheWay]);
};

/** savesSettled, for a test's teardown: nothing of this page's still on its way when its stubs go. */
export const recordSavesSettled = (): Promise<void> => savesSettled();

/**
 * After a read of the registry (refresh): every unsure record is settled by what it holds. Its
 * copy says whether the correction arrived: pointing to it if so, as before if not; taken as
 * it is. A change this page made to the record meanwhile (any field but the link) goes on top
 * of it, to be saved. True when there is such a change.
 */
const settleUnsure = (mine: readonly StrainRecord[]): boolean => {
  let changed = false;
  const held = unsureNow();
  for (const [id, { before, here: kept, at }] of held) {
    held.delete(id);
    settledHere.set(id, at ?? 0);
    const theirs = records.find((r) => r.id === id);
    // This page's copy, or (after a reload) the one this browser kept.
    const here = mine.find((r) => r.id === id) ?? kept;
    if (!theirs || !here) continue;
    const a = before as unknown as Record<string, unknown>;
    const b = here as unknown as Record<string, unknown>;
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
      (k) => k !== 'supersededBy' && k !== 'rev' && JSON.stringify(a[k]) !== JSON.stringify(b[k]),
    );
    if (!keys.length) continue;
    const next: Record<string, unknown> = { ...theirs };
    for (const k of keys)
      if (b[k] === undefined) delete next[k];
      else next[k] = b[k];
    records = records.map((r) => (r.id === id ? (next as StrainRecord) : r));
    changed = true;
  }
  keepUnsure();
  return changed;
};

/**
 * After a full read of the registry: every record's link to its correction as the set says it.
 *   - A record with no link, and one correction in the set naming it: linked to that one. The
 *     registry can hold a correction whose record's link never arrived (a save whose record half
 *     was refused while its correction half was stored, and whose answer was lost); without the
 *     link the record could never be corrected again, and the correction not reached from it.
 *   - A link to a correction the registry no longer holds (deleted): let go, or moved to the one
 *     correction in the set naming the record. The registry lets such a link go, and takes a new
 *     correction then.
 * Never on a cut-off read (truncated), where "not in the set" proves nothing. True when a
 * record changed, to be saved.
 */
const relinkCorrections = (): boolean => {
  if (loadNoticeOf(RECORDS_KEY).truncated) return false;
  const naming = new Map<string, string[]>();
  for (const r of records) {
    const of = r.supersedes?.recordId;
    if (of) naming.set(of, [...(naming.get(of) ?? []), r.id]);
  }
  let changed = false;
  records = records.map((r) => {
    const held = r.supersededBy !== undefined && rowStateOf(RECORDS_KEY, r.supersededBy) !== undefined;
    if (held) return r;
    const only = naming.get(r.id)?.length === 1 ? naming.get(r.id)![0] : undefined;
    if (only === undefined && r.supersededBy === undefined) return r;
    if (only === r.supersededBy) return r;
    changed = true;
    if (only !== undefined) return { ...r, supersededBy: only };
    const { supersededBy: _gone, ...rest } = r;
    void _gone;
    return rest;
  });
  return changed;
};

/**
 * After a full read of the registry: a note that a record's link wasn't saved (disclosure.ts
 * forgetLink) goes when the record was deleted in another browser. `notes` are the ones there were
 * before the read was asked for, so a record made meanwhile keeps its note. Nothing goes after a read
 * that was cut off or had a row that couldn't be read, nor for a record this browser still has:
 * waiting to be sent, or kept on this device only.
 */
const dropLinkNotes = (notes: readonly string[]): void => {
  const { truncated, unreadable } = loadNoticeOf(RECORDS_KEY);
  if (!notes.length || truncated || unreadable) return;
  for (const id of notes)
    if (rowStateOf(RECORDS_KEY, id) === undefined && !keptOnDeviceOnly(id) && !inOutbox(id) && !getRecord(id))
      forgetLink(id);
};

/** Re-fetch from the registry. Used on start, after a claim, and by the sync below. */
export const hydrate = async (opts: { resave?: boolean } = {}): Promise<void> => {
  await refresh(opts);
};

/**
 * hydrate, saying whether the registry answered: true when what is shown is its set now; false
 * when what is shown is only this browser's copy (refresh). After a claim, the lab view is
 * judged on the first only (ClaimTransfer.tsx, role.ts roleAfterReceiving).
 */
export const hydrateAnswered = (): Promise<boolean> => refresh();

/**
 * hydrate, saying whether the registry answered: true when what is shown is its set now; false
 * when it couldn't, and what is shown is this browser's copy. A correction needs the first
 * (issueCorrection), and so does saving IDs (ask-job/save-ids.ts).
 */
export const refresh = async (opts: { resave?: boolean } = {}): Promise<boolean> => {
  const before = records;
  const key = holderKeyIfAny();
  const notes = linkNotes();
  // The plan for this key, read alongside (billing.ts): known before the holder makes a record.
  void refreshPlan();
  // What storage had no room for is tried again at every sync, with or without a connection.
  joinPage();
  let loaded: StrainRecord[];
  try {
    for (let again = 0; ; again++) {
      const waited = Object.keys(outboxRecords());
      loaded = await store.load(RECORDS_KEY, isStrainRecord);
      // One that waited here when VeilCore was asked and no longer does: another tab's save of it
      // landed meanwhile, so it can be in neither this answer nor the queue. Asked again, twice at most.
      const landed = waited.some((id) => !inOutbox(id) && !isDiscarded(id) && !savedSinceRead(RECORDS_KEY, id));
      if (!landed || again === 2) break;
    }
  } catch {
    // The registry could not answer now: keep what is shown, try again at the next sync. A
    // first load still shows what this browser keeps for the registry (outbox.ts).
    const first = !loadedOnce;
    loadedOnce = true;
    if (records.length === 0) {
      records = [...Object.values(outboxRecords()), ...Object.values(deviceOnlyRecords())].filter(isStrainRecord);
      noteHeld(records);
    }
    if (first || (before.length === 0 && records.length)) notify();
    return false;
  }
  // What changed on this page while the answer was on its way is in the queue before the page's list
  // is replaced, and what VeilCore took meanwhile is newer than what it answered.
  joinPage();
  const since = records.flatMap((r) => {
    const k = savedSinceRead(RECORDS_KEY, r.id) ? knownCopy(r.id) : undefined;
    return k && (k.rev as number) > (loaded.find((x) => x.id === r.id)?.rev ?? 0) ? [k as StrainRecord] : [];
  });
  records = [...since, ...loaded.filter((r) => !since.some((x) => x.id === r.id))];
  const bases = new Map(Object.keys(outboxRecords()).map((id) => [id, knownCopy(id)] as const));
  noteKnown(records);
  // A record's secrets sealed with it (round 4, F5): kept here when this browser has none for
  // it, as after restoring the vault key on a new device or a wiped browser.
  for (const r of records) if (r.secrets && rowStateOf(RECORDS_KEY, r.id) === 'open') adoptSealedSecrets(r, r.secrets);
  // The registry sent an older copy of a record than this browser has seen (CONTRACT.md
  // #20): the newer copy this page holds stays, and is sent again.
  let kept = 0;
  for (const id of olderRowsOf(RECORDS_KEY)) {
    if (keptOnDeviceOnly(id)) continue; // its own copy is put back below, and nothing is sent again
    const mine = before.find((r) => r.id === id) ?? (outboxRecords()[id] as StrainRecord | undefined);
    if (!mine || !isStrainRecord(mine)) continue;
    records = [...records, mine];
    putInOutbox([mine]);
    keepNewerCopy(RECORDS_KEY, id);
    kept++;
  }
  // What this browser keeps for the registry: shown, and sent with the next save (L1, L12).
  const merged = mergeOutbox(bases);
  // The registry has answered: what it holds settles every record left unsure by a correction
  // whose answer was lost, and a change made to one meanwhile is sent now.
  const settledChanges = unsureNow().size ? settleUnsure(before) : false;
  // Each record's link to its correction as the set says (relinkCorrections): after the unsure
  // ones are settled, so a correction the registry holds is never taken as one that didn't arrive.
  const relinked = relinkCorrections();
  // Records kept on this device only: shown, never sent (docs/device-only-records.md).
  mergeDeviceOnly();
  if (key && key === holderKeyIfAny()) dropLinkNotes(notes);
  // A record whose public rev isn't the one sealed inside it (round 3, L2): sent again, so
  // the registry checks saves against the right number.
  const revFix = (loadNoticeOf(RECORDS_KEY).revMismatch ?? 0) > 0;
  // A saved DNA report with no pairing salt yet (round 5): one is made and saved, so the
  // report is published only bound with it.
  const saltFix = withPairSalts();
  // A record without a name salt yet (round 6): one is made, and its name code saved with it.
  const nameSaltFix = withNameSalts();
  // A record sealed before round 5 whose name is still in the clear on the registry
  // (CONTRACT.md #28): saved again, with the name inside the box only.
  const nameFix = (loadNoticeOf(RECORDS_KEY).nameInClear ?? 0) > 0;
  loadedOnce = true;
  notify();
  // Sent again with the next save; not straight after a refusal (saveAll reads the set back
  // with resave off), so a registry that keeps refusing is asked once per sync, not in a loop.
  if (
    settledChanges ||
    relinked ||
    ((kept || merged || revFix || nameFix || saltFix || nameSaltFix) && opts.resave !== false)
  )
    void saveAll();
  // Kept here and not on VeilCore yet: its proof code is dated now (CONTRACT.md #38).
  else void dateFirst();
  await convertLegacy();
  if (!syncedOnce) {
    syncedOnce = true;
    void resendGrants();
  }
  return true;
};

/** disclosure.ts syncGrants over this set: never from a record that doesn't match its fingerprint. */
const resendGrants = (force: readonly string[] = []): Promise<number> =>
  syncGrants(getRecord, force, (id) => integrityOf(id) !== 'mismatch' && !neverSend(getRecord(id) ?? { id }));

/**
 * Keep the holder's grant choice in the record's sealed copy before anything is published
 * (disclosure.ts saveGrant, CONTRACT.md #19). Awaited: a choice the registry didn't store
 * with the record is not published. A record saved before locking can't be changed until
 * the backup is checked; the registry holds it in plain text, so its grant is taken into the
 * sealed copy when it is converted (convertLegacy).
 */
const keepGrant = async (
  id: string,
  show: DisclosureKey[],
  shared?: readonly string[],
): Promise<StrainRecord | { error: string }> => {
  // Not on the page until VeilCore has it, so nothing else sends it or shows it as shared, and there
  // is nothing to take back. It goes on top of whatever VeilCore has: refused as an older copy, or its
  // answer lost, VeilCore is read and the same choice made on that.
  for (let tries = 0; ; tries++) {
    joinQueue();
    const r = getRecord(id);
    if (!r) return { error: 'that record isn’t in this browser' };
    if (integrityOf(id) === 'mismatch') return { error: enT.t('app.sealed.mismatch') };
    // Sharing by link publishes values on VeilCore's server; a record kept on this device only
    // sends nothing but its proof code. Its own check link carries its fields instead.
    if (neverSend(r)) return { error: enT.t('app.doc.local.staysHere') };
    // A choice made on the share screen answers the question about the grant listed before
    // locking too (P2).
    const { grantToConfirm: _ask, sharedAttestations: before, ...rest } = r;
    void _ask;
    // The lab signatures chosen to show on the check link (8 Nov 2026): the new choice when one
    // is given, else the earlier one; none at all leaves the field out.
    const sharedNow = shared === undefined ? before : [...new Set(shared)];
    // A saved DNA report is published only bound with the record's own pairing salt (round 5):
    // made now if it has none, and kept with the choice, before anything is published.
    const next: StrainRecord = withPairSalt({
      ...rest,
      grant: [...show],
      ...(sharedNow?.length ? { sharedAttestations: [...sharedNow] } : {}),
    });
    if (rowStateOf(RECORDS_KEY, id) === 'legacy') return next;
    const result = await saveRecords([next], [id]);
    const refusedHere = result.refused.filter((x) => x.id === '*' || x.id === id);
    if ([...(result.accepted ?? []), ...(result.stored ?? [])].includes(id)) {
      reportSave('records', result);
      if (inOutbox(id)) void saveAll();
      return getRecord(id) ?? next;
    }
    const again = result.offline || refusedHere.every((x) => x.maybeStored === true || x.words === OLDER_COPY_WORDS);
    if (result.held?.includes(id)) return { error: enT.t('app.sealed.backupFirstAction') };
    if (again && tries < OLDER_TRIES && (await refresh({ resave: false }))) {
      const now = getRecord(id);
      if (now && SHARING.every((k) => same(now[k], next[k]))) return now;
      continue;
    }
    reportSave('records', result);
    await hydrate();
    return { error: result.offline || again ? 'could not reach the registry' : describeRefusals(refusedHere) };
  }
};
/** A record's sharing choice. */
const SHARING = ['grant', 'sharedAttestations', 'grantToConfirm'] as const;
registerGrantKeeper(keepGrant);
registerRecordLookup((id) => getRecord(id));

/**
 * Keep the name the holder gave a delivery's recipient, sealed with the source record
 * (CONTRACT.md #15): the registry has only a tag for it.
 */
export const noteSentTo = (
  recordId: string,
  transferId: string,
  name: string,
  offerKey?: string,
  sampleNumber?: string,
): void => {
  const label = name.normalize('NFC').trim();
  if ((!label && !offerKey) || !getRecord(recordId)) return;
  records = records.map((r) =>
    r.id === recordId
      ? {
          ...r,
          ...(label ? { sentTo: { ...(r.sentTo ?? {}), [transferId]: label } } : {}),
          // The delivery's offer key, sealed with the record (CONTRACT.md #27).
          ...(offerKey ? { offerKeys: { ...(r.offerKeys ?? {}), [transferId]: offerKey } } : {}),
          // Which number this record went out under (sample-number.ts).
          ...(sampleNumber ? { sampleNumbers: { ...(r.sampleNumbers ?? {}), [transferId]: sampleNumber } } : {}),
        }
      : r,
  );
  // A record saved before locking can't be changed until the backup is checked; the name
  // isn't a change to it, so it waits in this browser and goes with the record when it is
  // locked (L11). It used to be refused as a change, and lost.
  if (rowStateOf(RECORDS_KEY, recordId) === 'legacy') {
    if (label) keepName(recordId, transferId, label);
    if (offerKey) keepOfferKey(recordId, transferId, offerKey);
    if (sampleNumber) keepSampleNumber(recordId, transferId, sampleNumber);
    notify();
    return;
  }
  persist();
};

/**
 * A delivery's offer key from this browser's records (the sender's source record or a lab's
 * received record keep it sealed, CONTRACT.md #27), if any has it.
 */
export const offerKeyInRecords = (transferId: string): string | undefined => {
  const id = transferId.toUpperCase();
  for (const r of records) {
    const k = r.offerKeys?.[id] ?? r.offerKeys?.[transferId];
    if (typeof k === 'string') return k;
  }
  return undefined;
};

/** Every sample number this holder's records went out under, so none is given twice. */
export const sampleNumbersUsed = (): string[] => records.flatMap((r) => sampleNumbersOf(r).map(([, n]) => n));

/** The name the holder gave a delivery's recipient, if this browser's records have it. */
export const sentToName = (sourceRecordId: string | undefined, transferId: string): string | undefined =>
  sourceRecordId
    ? getRecord(sourceRecordId)?.sentTo?.[transferId]
    : records.find((r) => r.sentTo?.[transferId])?.sentTo?.[transferId];

// Records change on the server without this browser doing anything — an attestation
// lands when a recipient confirms receipt, which happens on someone else's machine.
// Polling is the honest simple answer; a socket would be better and is not worth the
// complexity until someone is actually waiting on it.
//
// Started by the app pages, not on import (attack round D): importing this module used
// to load and poll from every page, the landing page and a QR-scanned verify page
// included. It asks only when the tab is visible, and the store asks the registry only
// when this browser holds a key.
//
// Never on a prove page or the public check page (round 6, CONTRACT.md #36): the sync sends
// the holder key, and there it would tie the holder to the on-chain key the page names. The
// first sync waits for the next app page (App.tsx calls this on every app page).
//
// Light on mobile data (mobile-data review, 3 Dec 2026): it used to read the whole set every 30 s,
// about 70 to 140 MB an hour for 300 records. Now (sync-schedule.ts):
//   - only while the tab is on screen and the device has signal; nothing at all otherwise;
//   - 30 s after a change, then 1, 2 and at most 3 minutes while the set stays the same;
//   - at once when the tab comes back on screen, gets focus, or signal returns, and back to 30 s
//     after anything this browser saves, since that is when an answer is most likely;
//   - each read sends the last answer's tag, so an unchanged set costs a few hundred bytes
//     instead of the whole set (api-store.ts weakEtagOf).
let syncTimer: ReturnType<typeof setTimeout> | undefined;
let syncStarted = false;
let firstSync = false;
let syncDelay = SYNC_BASE_MS;
let lastSyncAt = 0;
/** The first wait between reads (kept for callers that name it). */
export const SYNC_INTERVAL_MS = SYNC_BASE_MS;
const onScreen = (): boolean => typeof document === 'undefined' || document.visibilityState === 'visible';
const hasSignal = (): boolean => typeof navigator === 'undefined' || navigator.onLine !== false;
const scheduleSync = (): void => {
  if (syncTimer !== undefined) clearTimeout(syncTimer);
  syncTimer = undefined;
  if (!syncStarted || !onScreen() || !hasSignal()) return;
  syncTimer = setTimeout(() => {
    syncTimer = undefined;
    void syncNow();
  }, syncDelay);
};
const syncNow = async (opts: { anyway?: boolean } = {}): Promise<void> => {
  // Paused (a check or prove page, which never sends the holder key): nothing is read now, but
  // the next try stays scheduled, so sync carries on when the visitor is back on an app page.
  if (holderRequestsPaused()) {
    scheduleSync();
    return;
  }
  if (!opts.anyway && (!onScreen() || !hasSignal())) return;
  lastSyncAt = Date.now();
  try {
    await hydrate();
  } finally {
    syncDelay = nextSyncDelay(syncDelay, lastLoadUnchanged(RECORDS_KEY));
    scheduleSync();
  }
};
/** Back to the shortest wait: this browser just saved, or came back. */
const syncSoon = (): void => {
  syncDelay = SYNC_BASE_MS;
  scheduleSync();
};
/** Back on screen or focused: read now unless a read has just been made (both fire together). */
const syncOnReturn = (): void => {
  syncDelay = SYNC_BASE_MS;
  if (onScreen() && Date.now() - lastSyncAt >= SYNC_MIN_GAP_MS) void syncNow();
  else scheduleSync();
};
export const startRecordSync = (): void => {
  if (typeof window === 'undefined') return;
  if (!syncStarted) {
    syncStarted = true;
    // The common case is a breeder switching back to check.
    window.addEventListener('focus', syncOnReturn);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', syncOnReturn);
    // And the moment signal comes back, or the offline worker says Background Sync fired
    // (offline/register.ts SEND_NOW_EVENT): records sealed with no signal are sent and dated now,
    // on screen or not.
    for (const ev of ['online', 'veilcore-send-now'])
      window.addEventListener(ev, () => {
        syncDelay = SYNC_BASE_MS;
        void syncNow({ anyway: true });
      });
    window.addEventListener('offline', scheduleSync);
    // Storage full or blocked: a record VeilCore hasn't saved is only on this page, so the
    // browser asks before closing or reloading it.
    window.addEventListener('beforeunload', (e) => {
      if (Object.keys(outboxRecords()).some(isOnlyOnPage)) e.preventDefault();
    });
    scheduleSync();
  } else if (syncTimer === undefined) scheduleSync();
  if (!firstSync && !holderRequestsPaused()) {
    firstSync = true;
    void syncNow({ anyway: true });
  }
};

/**
 * Save the whole set and act on what the registry says. A refusal used to be ignored,
 * so a record the registry never stored stayed on screen as though it had been. On a
 * refusal the set is reloaded from the registry — the rollback — and the holder is told.
 */
const saveAll = async (grantsToResend: readonly string[] = [], tries = 0): Promise<SaveResult> => {
  keepPageKeys();
  withSealedSecrets();
  const before = outboxRecords();
  joinQueue();
  noteJustChanged(before);
  let result = await saveRecords();
  // A lab's result added before copies were kept as copies: refused only because the lab holds
  // its proof code. Made a copy, said once (copiesMade), and saved again (asCopies).
  if (await asCopies(result.refused)) return saveAll(grantsToResend, tries);
  // VeilCore has a newer copy than this one was built on (another tab's, another device's, or this
  // page's own, its answer lost). It is read, what waits here goes on top of it (mergeOutbox), and that
  // is sent, a few times at most.
  const older = new Set(result.refused.filter((r) => r.words === OLDER_COPY_WORDS).map((r) => r.id));
  if (older.size > 0) {
    result = { ...result, refused: result.refused.filter((r) => !older.has(r.id)) };
    if (tries < OLDER_TRIES && (await refresh({ resave: false }))) {
      const more = await saveAll(grantsToResend, tries + 1);
      const first = result.refused.filter((r) => !more.refused.some((x) => x.id === r.id));
      const both: SaveResult = {
        ...more,
        ok: more.ok && first.length === 0,
        refused: [...first, ...more.refused],
        accepted: [...new Set([...(result.accepted ?? []), ...(more.accepted ?? [])])],
      };
      if (first.length) reportSave('records', both);
      return both;
    }
    // VeilCore can't be read now, or other saves keep getting there first: they wait in the queue and
    // go with the next save, so they aren't said to be lost.
  }
  const gaveWay = [...clashes].filter((id) => !result.refused.some((r) => r.id === id));
  clashes.clear();
  if (gaveWay.length)
    result = {
      ...result,
      ok: false,
      refused: [
        ...result.refused,
        ...gaveWay.map((id) => ({ id, reason: enT.t(OLDER_COPY_WORDS), words: OLDER_COPY_WORDS })),
      ],
    };
  reportSave('records', result);
  // Whatever waits in this browser for its locked copy is dated now (CONTRACT.md #38).
  void dateFirst(result.accepted ?? []);
  // Rows held for the backup aren't refused: nothing to read back for them.
  if (!result.ok && !result.offline && !older.size && result.refused.length > gaveWay.length) {
    await hydrate({ resave: false });
  }
  // A grant's published values were read from the record as it was: send them again for
  // the records whose fingerprint has changed since (disclosure.ts syncGrants).
  if (!result.offline) void resendGrants(grantsToResend);
  return result;
};

/**
 * Records another tab's holder let go of for good (discardUnsaved: "it can't be brought back"), still
 * shown here: they go from this tab too, with anything added to them here since, and that is said
 * (SaveProblemBar). Never one VeilCore holds.
 */
const dropDiscarded = (): void => {
  const gone = records.filter((r) => isDiscarded(r.id));
  if (gone.length === 0) return;
  const there = gone.filter((r) => rowStateOf(RECORDS_KEY, r.id) !== undefined).map((r) => r.id);
  if (there.length) undiscard(there);
  const ids = new Set(gone.map((r) => r.id).filter((id) => !there.includes(id)));
  if (ids.size === 0) return;
  records = records.filter((r) => !ids.has(r.id));
  for (const id of ids) {
    forgetKeys(id);
    forgetLink(id);
    removedAsDeleted.add(id);
  }
  removedListeners.forEach((l) => l());
  notify();
};

/** How often a save is joined and sent again when others get there first, before it waits for the next. */
const OLDER_TRIES = 3;
/** Records where a change made here gave way to VeilCore's newer copy (mergeOutbox): said with the next save. */
const clashes = new Set<string>();

/**
 * Changes to records VeilCore has, put in the queue a moment ago: nothing is said about them while
 * they are on their way, and "not saved yet" once OVERTAKE has passed or the save has failed.
 */
const justChanged = new Map<string, number>();
const noteJustChanged = (before: Record<string, unknown>): void => {
  const fresh = Object.keys(outboxRecords()).filter((id) => !(id in before));
  if (fresh.length === 0) return;
  for (const id of fresh) justChanged.set(id, Date.now());
  setTimeout(() => {
    if (fresh.some((id) => justChanged.has(id))) redraw();
  }, OVERTAKE.ms + 50);
};

/** What changed on the page goes in the queue, and what waits there on the page (outbox.ts joinWaiting). */
const joinQueue = (): void => {
  dropDiscarded();
  joinPage();
};
const joinPage = (): void => {
  // A row saved before locking, or a claim's stub: VeilCore's own row stands (mergeOutbox).
  const next = joinWaiting(records, (id) => {
    const state = rowStateOf(RECORDS_KEY, id);
    return state === 'legacy' || state === 'stub';
  });
  if (next === records) return;
  records = next;
  notify();
};

const persist = () => {
  void saveAll();
  // Something just changed here: an answer (a recipient, a lab) is likeliest soon after.
  if (syncStarted) syncSoon();
  notify();
};

/**
 * Give each opened record with a saved DNA report its own pairing salt, if it has none yet
 * (round 5, CONTRACT.md #29; dna-link.ts withPairSalt): a report shared on a check link is
 * published only bound with it. Only records this browser opened (never one held in plain
 * text, a stub or a locked row); they go with the next save. True when any was added.
 */
/**
 * A name salt for each record that has a name and none yet (round 6, CONTRACT.md #33): a
 * record made before round 6 gets one, and its name code goes with its next save. Only rows
 * this browser has opened (or made): never a row saved before locking, a claim's stub or a
 * locked row.
 */
const withNameSalts = (): boolean => {
  let added = false;
  const next = records.map((r) => {
    const state = rowStateOf(RECORDS_KEY, r.id);
    if (state !== undefined && state !== 'open') return r;
    const salted = withNameSalt(r);
    if (salted !== r) added = true;
    return salted;
  });
  if (added) records = next;
  return added;
};

const withPairSalts = (): boolean => {
  let added = false;
  const next = records.map((r) => {
    if (!r.dnaFingerprint || rowStateOf(RECORDS_KEY, r.id) !== 'open') return r;
    const salted = withPairSalt(r);
    if (salted !== r) added = true;
    return salted;
  });
  if (added) records = next;
  return added;
};

/**
 * Put each record's secrets into its sealed part (round 4, F5) where this browser holds keys
 * that fit the record and the record doesn't carry them yet: a record made before this goes
 * with them on its next save. Changes `records` only where something was added.
 */
const withSealedSecrets = (): void => {
  withPairSalts();
  withNameSalts();
  let added = false;
  const next = records.map((r) => {
    const k = keysFor(r.id);
    if (!k || !keysFitRecord(k, r)) return r;
    const same = r.secrets?.recordSecret === k.recordSecret;
    // A recovery secret this browser no longer keeps (record-keys.ts NO_RECOVERY_SECRET) goes
    // from the sealed copy too, on its next save; nothing else about the secrets changes.
    const drop = same && !hasRecoverySecret(k.recoverySecret) && hasRecoverySecret(r.secrets?.recoverySecret ?? '');
    if (same && !drop) return r;
    // Secrets the record already carries that fit it are its own: never replaced from here.
    if (!same && r.secrets && keysFitRecord(r.secrets, r)) return r;
    added = true;
    return { ...r, secrets: sealedSecretsOf(k) };
  });
  if (added) records = next;
};

/**
 * Before a lab code is made (round 4, F5): the record's secret, which its lab reports are
 * locked to, must be in the record's sealed copy on VeilCore, so a restore of the vault key
 * brings it back. Makes the keys if the record has none (as before), saves the record with
 * them, and answers ok only once the registry holds that sealed copy. Otherwise no lab code
 * is made, and the reason is given.
 */
export const recordSecretSaved = async (
  id: string,
): Promise<{ ok: true; recordSecret: string } | { error: string }> => {
  const r = getRecord(id);
  if (!r) return { error: 'that record isn’t in this browser' };
  let k;
  try {
    k = ensureKeysFor(r);
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  const held = (): boolean => getRecord(id)?.secrets?.recordSecret === k.recordSecret;
  const stored = async (): Promise<boolean> => {
    const now = getRecord(id);
    return (
      !!now &&
      held() &&
      !inOutbox(id) &&
      rowStateOf(RECORDS_KEY, id) === 'open' &&
      (await isStoredAsIs(RECORDS_KEY, now))
    );
  };
  if (vaultNeedsBackup() || !vaultKeyIfAny()) return { error: enT.t('app.sealed.backupFirstAction') };
  // What the registry holds is known only after a load: read it first on a page that hasn't.
  if (rowStateOf(RECORDS_KEY, id) === undefined) await hydrate();
  if (await stored()) return { ok: true, recordSecret: k.recordSecret };
  let result = await saveAll();
  // An earlier save of it is still on its way: this one goes once that has its answer.
  for (let i = 0; i < 3 && result.waiting?.includes(id); i++) {
    await savesSettledInTime();
    result = await saveAll();
  }
  if ((held() && [...(result.accepted ?? []), ...(result.stored ?? [])].includes(id)) || (await stored()))
    return { ok: true, recordSecret: k.recordSecret };
  const refusedHere = result.refused.filter((x) => x.id === '*' || x.id === id);
  return {
    error: result.offline
      ? 'could not reach the registry'
      : refusedHere.length
        ? describeRefusals(refusedHere)
        : 'VeilCore hasn’t saved it yet',
  };
};

// ---- what this browser keeps for the registry (outbox.ts; round 3, L1, L11, L12) -------------

/** The registry's words for a row locked with another vault key than the holder's rows there. */
const OTHER_KEY = /different vault key/;
/** Kept records whose last refusal sending again can't change by itself (unsavedReason says which). */
const cantSave = new Map<string, 'key' | 'tooLarge'>();

/**
 * Put back what this browser keeps for the registry into the set just loaded, on top of VeilCore's
 * copy where it sent one (kept-copy.ts joinOnto). `bases`: VeilCore's copies as the page knew them
 * before the read; none after a reload, where the copy just read is taken as the base only if the
 * waiting one was built on that very one. A kept copy VeilCore has as it is goes; one of a row the
 * registry sent an older copy of stays, as the newer one; one of an emptied or locked row stays only
 * when its fingerprint is the row's public one (it is the holder's own, L4). Names kept for
 * recipients (L11) go back on their records. True when anything kept needs sending.
 */
const mergeOutbox = (bases: ReadonlyMap<string, Record<string, unknown> | undefined>): boolean => {
  let needsSave = false;
  for (const [id, kept] of Object.entries(outboxRecords())) {
    if (!isStrainRecord(kept)) {
      takeFromOutbox([id]);
      continue;
    }
    const state = rowStateOf(RECORDS_KEY, id);
    if (state === 'legacy' || state === 'stub') continue; // never kept for these; the registry's row stands
    if (state === 'locked' && !allowReplace(RECORDS_KEY, id, kept.recordFingerprint)) continue;
    if (state === 'older') keepNewerCopy(RECORDS_KEY, id);
    const theirs = records.find((r) => r.id === id);
    if (!theirs || theirs.recordFingerprint !== kept.recordFingerprint) {
      records = theirs ? records.map((r) => (r.id === id ? kept : r)) : [kept, ...records];
      noteHeld([kept]);
      needsSave = true;
      continue;
    }
    // Nobody else changed VeilCore's copy since this page sent it: what changed here since goes on top.
    const own = isOwnCopy(RECORDS_KEY, id) || (kept.rev ?? 0) === (theirs.rev ?? 0);
    const { joined, clash } = joinOnto(own ? theirs : bases.get(id), kept, theirs);
    if (clash) clashes.add(id);
    const needed = !sameContents(joined, theirs);
    records = records.map((r) => (r.id === id ? (joined as StrainRecord) : r));
    setWaiting(id, joined, needed);
    if (needed || clash) needsSave = true;
  }
  joinQueue();
  for (const [id, names] of Object.entries(outboxNames())) {
    const r = getRecord(id);
    if (!r) continue;
    const has = r.sentTo ?? {};
    if (Object.entries(names).every(([t, n]) => has[t] === n)) {
      if (rowStateOf(RECORDS_KEY, id) === 'open') dropNames(id);
      continue;
    }
    records = records.map((x) => (x.id === id ? { ...x, sentTo: { ...names, ...has } } : x));
    if (rowStateOf(RECORDS_KEY, id) === 'open') needsSave = true;
  }
  // The same for offer keys kept beside a record saved before sealing (CONTRACT.md #27).
  for (const [id, keys] of Object.entries(outboxOfferKeys())) {
    const r = getRecord(id);
    if (!r) continue;
    const has = r.offerKeys ?? {};
    if (Object.entries(keys).every(([t, k]) => has[t] === k)) {
      if (rowStateOf(RECORDS_KEY, id) === 'open') dropOfferKeys(id);
      continue;
    }
    records = records.map((x) => (x.id === id ? { ...x, offerKeys: { ...keys, ...has } } : x));
    if (rowStateOf(RECORDS_KEY, id) === 'open') needsSave = true;
  }
  // And for the sample numbers it went out under.
  for (const [id, keys] of Object.entries(outboxSampleNumbers())) {
    const r = getRecord(id);
    if (!r) continue;
    const has = r.sampleNumbers ?? {};
    if (Object.entries(keys).every(([t, k]) => has[t] === k)) {
      if (rowStateOf(RECORDS_KEY, id) === 'open') dropSampleNumbers(id);
      continue;
    }
    records = records.map((x) => (x.id === id ? { ...x, sampleNumbers: { ...keys, ...has } } : x));
    if (rowStateOf(RECORDS_KEY, id) === 'open') needsSave = true;
  }
  return needsSave;
};

/**
 * Put the records kept on this device only (outbox.ts deviceOnlyRecords) into the set just loaded.
 * This device's copy always wins: whatever the registry answered under that id (the proof code
 * alone, as it should; or an emptied row, a locked box, a plain row, a claim's stub, nothing),
 * the copy kept here is what is shown and what goes in the backup. The registry's row is never
 * merged into it, never shown in its place, and never a reason to send anything
 * (docs/device-only-records.md, "Fail closed"). An answer that isn't the expected one is said on
 * the record's page (deviceOnlyConflict). Nothing here asks for a save.
 */
const mergeDeviceOnly = (): void => {
  // Before anything else: nothing stays in the send queue under one of their ids.
  purgeDeviceOnlyFromOutbox();
  for (const [id, kept] of Object.entries(deviceOnlyRecords())) {
    if (!isStrainRecord(kept)) continue;
    const at = records.findIndex((r) => r.id === id);
    records = at >= 0 ? records.map((r, i) => (i === at ? kept : r)) : [kept, ...records];
  }
};

/** Whether this record is kept on this device and in the backup only (never sent to VeilCore). */
export const isKeptOnDeviceOnly = (r: StrainRecord | undefined): boolean => !!r && neverSend(r);

/**
 * Whether the registry's answer for a record kept on this device only is something other than
 * what this device sent: its proof code alone. True for any other row under its id, and for a
 * dating row with another proof code. The record's page says so; nothing is done about it.
 */
export const deviceOnlyConflict = (id: string): boolean => {
  const kept = deviceOnlyRecords()[id];
  if (!kept) return false;
  const state = rowStateOf(RECORDS_KEY, id);
  if (state === undefined) return false;
  if (state !== 'dating') return true;
  const theirs = datedProofCodeOf(id);
  return theirs !== undefined && theirs !== kept.recordFingerprint;
};

/**
 * Entries in this browser's device-only store that can't be read as a record (damaged storage).
 * Never sent (their ids are kept here: outbox.ts keptOnDeviceOnly), never a reason to stop a
 * backup or another record's save. Home lists them by id, with the raw entry to save to a file
 * and a way to delete it; the backup file carries each one as it is (backup.ts).
 */
export const damagedDeviceOnly = (): { id: string; raw: unknown }[] => {
  const readable = deviceOnlyRecords();
  return Object.entries(deviceOnlyRaw())
    .filter(([id]) => !(id in readable) || !isStrainRecord(readable[id]))
    .map(([id, raw]) => ({ id, raw }));
};

/** The damaged entries, by id, as a backup file carries them. */
export const unreadableForBackup = (): Record<string, unknown> =>
  Object.fromEntries(damagedDeviceOnly().map((d) => [d.id, d.raw]));

/** The damaged entries a backup file does not carry exactly as they are here. */
export const unreadableMissingFrom = (inFile: unknown): string[] =>
  damagedDeviceOnly()
    .filter((d) => !isObject(inFile) || JSON.stringify(inFile[d.id]) !== JSON.stringify(d.raw))
    .map((d) => d.id);

/** A restore: the file's damaged entries go back as they were, never over anything already here. */
export const restoreUnreadable = (inFile: unknown): void => {
  if (!isObject(inFile) || Object.keys(inFile).length === 0) return;
  // Only what really can't be read as a record, and never under the id of a record this
  // browser knows as an ordinary one. An entry here that reads as a record is not "unreadable":
  // it is left out (a record comes back through `recordData`, with every check an import makes),
  // or a hand-made file could mark any record "on this device only" and show its own words for
  // it. Known as ordinary: in the send queue, locked on the registry by this holder (a rev mark
  // above zero), or open from the registry now.
  const seenLocked = revMarks();
  const entries = Object.fromEntries(
    Object.entries(inFile).filter(
      ([id, raw]) =>
        !(isObject(raw) && raw.id === id && isStrainRecord(raw)) &&
        !keptOnDeviceOnly(id) &&
        !inOutbox(id) &&
        !((seenLocked[`records:${id}`] ?? 0) > 0) &&
        rowStateOf(RECORDS_KEY, id) !== 'open',
    ),
  );
  if (Object.keys(entries).length === 0) return;
  keepRawOnDevice(entries);
  records = [...records];
  notify();
};

// ---- a device-only record and the backup file ------------------------------------------------

/**
 * Whether a backup row holds exactly the sealed fields of a record kept here (a plant: its proof
 * code is worked out from these, so a row that doesn't hold them can't put the record back).
 */
const sameSealedFields = (row: Record<string, unknown>, kept: StrainRecord): boolean => {
  try {
    return (
      isStrainRecord(row) &&
      JSON.stringify(committedRecordFields(row as never)) === JSON.stringify(committedRecordFields(kept as never))
    );
  } catch {
    return false;
  }
};

/**
 * The rows of a backup's `recordData` that are these very records: same id, proof code, nonce and
 * mark, and for a document its own details (part of what its proof code is worked out from). A
 * plant has none: its sealed fields are the plant fields every row carries.
 */
const heldInFile = (recordData: unknown): Record<string, string> => {
  const rows: unknown[] = Array.isArray(recordData) ? (recordData as unknown[]) : [];
  const out: Record<string, string> = {};
  for (const [id, kept] of Object.entries(deviceOnlyRecords())) {
    if (!isStrainRecord(kept)) continue; // a damaged entry: carried raw, not as a record
    const row: unknown = rows.find((r) => isObject(r) && r.id === id);
    if (
      isObject(row) &&
      isString(kept.recordFingerprint) &&
      row.recordFingerprint === kept.recordFingerprint &&
      row.nonce === kept.nonce &&
      row.deviceOnly === true &&
      (isDocument(kept) ? isObject(row.document) : sameSealedFields(row, kept))
    )
      out[id] = kept.recordFingerprint;
  }
  return out;
};

/** The records kept on this device only that a backup's `recordData` does not hold (backup.ts). */
export const deviceOnlyMissingFrom = (recordData: unknown): string[] => {
  const held = heldInFile(recordData);
  return Object.entries(deviceOnlyRecords())
    .filter(([id, r]) => isStrainRecord(r) && !(id in held))
    .map(([id]) => id);
};

/** A file holding these records was checked (or restored from): they are in a backup now. */
export const markDeviceOnlyBackedUp = (recordData: unknown): void => {
  const held = heldInFile(recordData);
  if (Object.keys(held).length === 0) return;
  markDeviceOnlyInBackup(held);
  // The same records, as a new list, so the pages showing them are drawn again.
  records = [...records];
  notify();
};

/**
 * Whether a record kept on this device only is in a backup file the holder has checked. Until
 * it is, this browser holds its only copy. A backup saved before it was sealed doesn't count,
 * and neither does a passkey copy (it holds keys, never records).
 */
export const deviceOnlyBackedUp = (r: StrainRecord | undefined): boolean =>
  !!r && deviceOnlyInBackup(r.id, r.recordFingerprint);

/** Whether any record kept on this device only is not in a checked backup yet. */
export const deviceOnlyNeedsBackup = (): boolean =>
  Object.values(deviceOnlyRecords()).some(
    (r) => !deviceOnlyInBackup(r.id as string, isString(r.recordFingerprint) ? r.recordFingerprint : undefined),
  );

/**
 * Delete a record kept on this device only from this device: the holder's choice, after a
 * warning (DocumentDetail.tsx). Its keys go with it. Nothing is sent: the registry keeps what it
 * was sent when the record was sealed (the id, the proof code and the key binding), so the date
 * still stands for anyone holding the check link. A backup file that holds the record still does.
 */
export const deleteDeviceOnly = (id: string): boolean => {
  if (!keptOnDeviceOnly(id)) return false;
  // dropFromDevice empties the send queue of this id first, so nothing under it is left to send
  // once the id is no longer kept here. A damaged entry is deleted the same way.
  dropFromDevice(id);
  records = records.filter((r) => r.id !== id);
  forgetKeys(id);
  forgetLink(id);
  notify();
  return true;
};

/** Whether VeilCore has neither this record's locked copy nor (yet) its proof code. */
export const waitsToBeSent = (id: string): boolean => inOutbox(id) || keptOnDeviceOnly(id);

// ---- dating first (CONTRACT.md #38) ---------------------------------------------------------

/**
 * Send the proof codes of records VeilCore doesn't hold yet (kept in this browser: a new
 * record whose locked copy waits for a checked backup, or one a save couldn't send), so each
 * goes into the next batch now. Only `{ id, recordFingerprint, keyBinding? }` is sent: nothing
 * typed, and no vault key id, so it ties no key to the holder (round 3, L1 stays as it was).
 * The locked copy follows, unchanged, once it can be saved; the registry takes it only with
 * the same proof code. Tried again on every save and sync until the registry has it.
 */
let dating: Promise<void> | null = null;
const dateFirst = (skip: readonly string[] = []): Promise<void> => {
  dating ??= (async () => {
    // A record kept on this device only is dated the same way: its proof code is all that is sent.
    const rows = [...Object.values(outboxRecords()), ...Object.values(deviceOnlyRecords())]
      .filter((r) => isString(r.id) && !skip.includes(r.id) && !deleting.has(r.id) && !registryHasProofCode(r.id))
      .map(datingRowOf)
      .filter((r): r is NonNullable<typeof r> => r !== undefined);
    if (rows.length === 0) return;
    const out = await sendDatingRows(rows);
    if ('error' in out) return; // offline or refused now: tried again with the next save or sync
    dropDeleted({ ok: true, refused: out.refused });
    if (await asCopies(out.refused)) notify();
    if (out.dated.length) redraw();
  })().finally(() => {
    dating = null;
  });
  return dating;
};

/** The registry's words when a proof code belongs to another holder (PUT /api/records and /api/records/dating). */
const HELD_ELSEWHERE = /already registered by another holder/;

/**
 * A lab's signed result this holder added before such results were kept as copies (StrainRecord
 * copy): the lab holds its proof code, so every save of it was refused, and anything kept on it
 * was put back at the next read. Made a copy once the registry has refused it for exactly that,
 * and said so once (copiesMade, SaveProblemBar). Only a record that:
 *   - carries a lab's result and signature;
 *   - VeilCore has never held under its id for this holder (no row as of the last read), so a
 *     record whose proof code VeilCore holds for this holder never loses it from the clear;
 *   - isn't signed by this browser's own lab key: a lab's own result is never made a copy.
 * Any other record refused so is left as it was, and the refusal shown as before. True when any
 * was made a copy.
 */
const asCopies = async (refused: readonly SaveRefusal[]): Promise<boolean> => {
  const ids = new Set(refused.filter((r) => HELD_ELSEWHERE.test(r.reason)).map((r) => r.id));
  if (ids.size === 0) return false;
  const own = await ownLabKey();
  const made: StrainRecord[] = [];
  records = records.map((r) => {
    if (!ids.has(r.id) || r.copy || !r.labResult || !r.labSignature || rowStateOf(RECORDS_KEY, r.id) !== undefined)
      return r;
    if (own !== undefined && r.labSignature.key === own) return r;
    const copy: StrainRecord = { ...r, copy: true };
    made.push(copy);
    return copy;
  });
  if (made.length === 0) return false;
  putInOutbox(made);
  for (const r of made) copiesMade.set(r.id, { name: r.strainName || r.id, lab: labNameOf(r) });
  copiesMadeListeners.forEach((l) => l());
  return true;
};

/** The claims key text of this browser's own lab key (attester-keys.ts), or undefined when it has none. */
// Loaded only when needed: claims-key brings the claims contract's WebAssembly, which the check
// page (and everything else that imports this file) must not download (load-split.test.ts).
const ownLabKey = async (): Promise<string | undefined> => {
  try {
    const [{ loadAttester }, { claimsKeyFor }] = await Promise.all([import('./attester-keys'), import('./claims-key')]);
    const a = loadAttester();
    return a ? claimsKeyFor(a.keypair.privateKey).keyText : undefined;
  } catch {
    return undefined;
  }
};

/** The lab's name as the lab wrote it into its result (not checked: a checked name is on the record's page). */
export const labNameOf = (r: Pick<StrainRecord, 'document' | 'bredBy'>): string =>
  r.document?.issuer.trim() || r.bredBy.trim() || '';

/** Records just made copies by asCopies, said once (SaveProblemBar) until dismissed. */
const copiesMade = new Map<string, { readonly name: string; readonly lab: string }>();
const copiesMadeListeners = new Set<() => void>();
let copiesMadeList: readonly { readonly id: string; readonly name: string; readonly lab: string }[] = [];
export const copiesMadeNow = (): readonly { readonly id: string; readonly name: string; readonly lab: string }[] => {
  if (copiesMadeList.length !== copiesMade.size) copiesMadeList = [...copiesMade].map(([id, v]) => ({ id, ...v }));
  return copiesMadeList;
};
export const onCopiesMade = (l: () => void): (() => void) => {
  copiesMadeListeners.add(l);
  return () => copiesMadeListeners.delete(l);
};
export const clearCopiesMade = (): void => {
  copiesMade.clear();
  copiesMadeList = [];
  copiesMadeListeners.forEach((l) => l());
};

/** Whether VeilCore has this record's proof code, so it is in the next batch (CONTRACT.md #38). */
export const proofCodeSent = (id: string): boolean => registryHasProofCode(id);

/** Whether this record's proof code is still only here, so it waits for no batch and has no date coming yet. */
export const notSentToDate = (id: string): boolean => waitsToBeSent(id) && !registryHasProofCode(id);

/**
 * Whether anything a save refused is still kept here to be sent again (settle): then the save
 * bar can't say it was put back to what VeilCore holds.
 */
export const refusedStillKept = (refused: readonly SaveRefusal[]): boolean => {
  const here = outboxRecords();
  return refused.some((r) => (r.id === '*' ? Object.keys(here).length > 0 : r.id in here));
};

/** The same, when one of them is only on this open page (storage full or blocked): never said to stay in this browser. */
export const refusedOnlyOnPage = (refused: readonly SaveRefusal[]): boolean => {
  const here = Object.keys(outboxRecords()).filter(isOnlyOnPage);
  return refused.some((r) => (r.id === '*' ? here.length > 0 : here.includes(r.id)));
};

/** Why a record is shown but not on the registry yet, or undefined when it is. */
export type UnsavedReason = 'backup' | 'key' | 'retry' | 'linksDeleted' | 'tooLarge' | 'memory';
/** Whether closing this page would lose the waiting record or its key (storage full or blocked). */
const isOnlyOnPage = (id: string): boolean => onlyOnPage(id) || keysOnlyOnPage(id);
export const unsavedReason = (id: string): UnsavedReason | undefined => {
  // A correction of a record its holder deleted: VeilCore will never take it.
  if (linksDeletedHere.has(id) && records.some((r) => r.id === id)) return 'linksDeleted';
  // A record left unsure by a correction whose answer was lost: kept here, sent once the
  // registry is read again (settleUnsure).
  if (unsureNow().has(id)) return 'retry';
  if (!inOutbox(id)) return undefined;
  const backupFirst = vaultKeyIfAny() && vaultNeedsBackup();
  // A change to a record VeilCore has, being sent now.
  if (
    !backupFirst &&
    registryHasContents(RECORDS_KEY, id) &&
    Date.now() - (justChanged.get(id) ?? 0) < OVERTAKE.ms &&
    hasSignal()
  )
    return undefined;
  if (isOnlyOnPage(id)) return 'memory';
  if (backupFirst) return 'backup';
  if (!vaultKeyIfAny() && lockedRecords().some((l) => l.kid)) return 'key';
  return cantSave.get(id) ?? 'retry';
};

/**
 * How a record kept here but not saved on VeilCore is let go:
 *   - 'undo': VeilCore holds an earlier copy; the change here is dropped and that copy shown again.
 *   - 'delete': its proof code reached VeilCore (dated, or waiting to be); only deleteRecord, with
 *     its waits and a fresh date read, may take it, because its keys are what prove that date.
 *   - 'discard': VeilCore never held it and its proof code never left this browser.
 *   - 'unknown': the registry hasn't been read for this holder key and this page didn't see the
 *     proof code reach it, so 'undo' and 'discard' can't be told apart; nothing is let go.
 */
export type LetGo = 'undo' | 'delete' | 'discard' | 'unknown';
export const letGoOf = (id: string): LetGo => {
  const row = rowStateOf(RECORDS_KEY, id);
  if (registryHasContents(RECORDS_KEY, id)) return 'undo';
  // A proof code this page saw reach VeilCore needs no read to know it must not be discarded.
  if (row === 'dating' || registryHasProofCode(id)) return 'delete';
  if (!registryReadFor(RECORDS_KEY)) return 'unknown';
  return 'discard';
};

/**
 * Let go of a change kept here to a record VeilCore holds (its copy is shown again), or of a
 * record VeilCore never held whose proof code never left this browser. A record whose proof code
 * reached VeilCore is never let go here (letGoOf 'delete': deleteRecord).
 */
/**
 * letGoOf once this page's saves and dating requests on their way have their answers (a record
 * still being sent or dated is neither "never sent" nor settled yet); 'busy' when they don't
 * settle in time. Worked out when the holder clicks, not when the page drew the button.
 */
export const letGoNow = async (id: string): Promise<LetGo | 'busy'> => {
  if (deleting.has(id)) return 'busy';
  return letGoSettled(id);
};

// The decision itself, once nothing for this id may still be on its way. A caller about to act on
// it holds the id in `deleting` first, so the read below can't start a new dating request for it.
const letGoSettled = async (id: string): Promise<LetGo | 'busy'> => {
  if (!(await savesSettledInTime())) return 'busy';
  if (!(await datingSettledInTime())) return 'busy';
  const how = letGoOf(id);
  if (how !== 'discard') return how;
  // A send whose answer was lost may still have landed, and the read behind letGoOf can be older
  // than it: nothing is discarded on anything but a read made now.
  if (!(await hydrateAnswered())) return 'unknown';
  return letGoOf(id);
};

/** What discardUnsaved did: let it go, or why nothing changed. */
export type DiscardOutcome = 'ok' | 'busy' | 'unknown' | 'changed' | 'reload-failed' | 'full';

/** `confirmed`: what the holder agreed to; anything else now and nothing is done ('changed'). */
export const discardUnsaved = async (id: string, confirmed: 'undo' | 'discard'): Promise<DiscardOutcome> => {
  if (deleting.has(id)) return 'busy';
  // Held for the whole let-go: the registry read inside starts dateFirst for records still waiting,
  // and dateFirst and saves skip ids in `deleting`, so nothing for this id is sent while its keys
  // may be about to go.
  const shown = getRecord(id);
  deleting.add(id);
  try {
    return await discardHeld(id, confirmed, shown);
  } finally {
    deleting.delete(id);
  }
};

/** What this page adds to a record by itself: not something its holder typed or chose. */
const MADE_HERE = ['secrets', 'nameSalt', 'dnaPairSalt', 'rev'] as const;
const typedIn = (r: object): object =>
  Object.fromEntries(Object.entries(r).filter(([k]) => !MADE_HERE.includes(k as 'rev')));

const discardHeld = async (
  id: string,
  confirmed: 'undo' | 'discard',
  shown: StrainRecord | undefined,
): Promise<DiscardOutcome> => {
  const how = await letGoSettled(id);
  if (how === 'busy' || how === 'unknown') return how;
  if (how !== confirmed) return 'changed';
  const queued = outboxRecords()[id];
  // Storage full, and its copy still in it: that one would come back with a reload, so nothing is done.
  if (queued && how === 'discard' && !discardFromOutbox(id)) return 'full';
  if (queued && how === 'undo') {
    // Another tab added to it, which the holder hasn't seen here: shown now, and asked again.
    if (shown && !same(typedIn(shown), typedIn(queued))) {
      joinQueue();
      return 'changed';
    }
    takeFromOutbox([id]);
    if (stillStored(id)) {
      putInOutbox([queued]);
      return 'full';
    }
  }
  const deadLink = linksDeletedHere.delete(id);
  if (deadLink) linksDeletedListeners.forEach((l) => l());
  if (!queued && !deadLink) return 'ok';
  if (how === 'discard') {
    records = records.filter((r) => r.id !== id);
    forgetKeys(id);
    forgetLink(id);
    notify();
    await hydrate();
    return 'ok';
  }
  // Undo: VeilCore's copy has to be read back to be shown. If it can't be, the change goes back
  // in the outbox so it never looks saved when it isn't.
  if (await hydrateAnswered()) return 'ok';
  if (queued) putInOutbox([queued]);
  if (deadLink) {
    linksDeletedHere.add(id);
    linksDeletedListeners.forEach((l) => l());
  }
  notify();
  return 'reload-failed';
};

/**
 * Why deleting a record didn't happen; RecordDetail says each in the page's language.
 * 'unanswered' is the one that isn't "nothing changed": VeilCore got the delete, or may have, and
 * no answer came in time (api-store.ts DELETE_WAIT). Deleting again tells which.
 */
export type DeleteFailure =
  | 'busy'
  | 'offline'
  | 'refused'
  | 'not-removed'
  | 'device-only'
  | 'missing'
  | 'linked'
  | 'unanswered';

/**
 * How long the list's reload after a delete is waited for. The registry has already said it
 * removed the record, and it is gone from this browser, so a reload that hangs only leaves the
 * list as this browser has it; it goes on by itself.
 */
export const RELOAD_WAIT = { ms: 15_000 };

/** hydrate, waited for at most RELOAD_WAIT; past it, it goes on by itself. */
export const reloadInTime = async (): Promise<void> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    hydrate(),
    new Promise<void>((r) => {
      timer = setTimeout(r, RELOAD_WAIT.ms);
    }),
  ]).finally(() => clearTimeout(timer));
};

/**
 * Delete one of the holder's records, from this browser and from VeilCore's registry (its row,
 * locked copy, grants and notices). The registry keeps the id as deleted for good, so a save
 * from another tab or device, or a restored backup, can't bring it back. The record stays on the
 * list until the registry answers, so a failure leaves everything as it was. A record kept on
 * this device only has its own delete (deleteDeviceOnly). RecordDetail checks licences,
 * corrections and links first.
 */
export const deleteRecord = async (id: string): Promise<{ ok: true } | { error: DeleteFailure }> => {
  const r = getRecord(id);
  if (!r) return { error: 'missing' };
  if (neverSend(r)) return { error: 'device-only' };
  if (deleting.has(id)) return { error: 'busy' };
  deleting.add(id);
  try {
    // A save already on its way that still carries it must land first, or the delete could
    // overtake it. If they don't finish in time, nothing is deleted.
    if (!(await savesSettledInTime())) return { error: 'busy' };
    // Its proof code may be on its way alone (dateFirst, started before this delete): it must land
    // first, or the delete would find nothing and the dating row would add the record back.
    if (!(await datingSettledInTime())) return { error: 'busy' };
    // Only kept here, never taken by VeilCore (not even its proof code): nothing to delete there.
    const neverReachedRegistry = inOutbox(id) && rowStateOf(RECORDS_KEY, id) === undefined && !registryHasProofCode(id);
    const out = await deleteRecords([id]);
    if ('error' in out) return { error: out.unanswered ? 'unanswered' : out.offline ? 'offline' : 'refused' };
    // A correction of it exists on the registry (perhaps made on another device).
    if (out.refused?.some((x) => x.id === id && x.code === 'linked')) return { error: 'linked' };
    // Only what the registry says it removed counts; a record it never had is removed here only.
    // An earlier try whose answer was lost may have deleted it already: the registry then has it
    // as deleted by its holder, with this record's proof code. If that can't be looked up, nobody
    // knows, and it is said that way, never as "nothing changed".
    // A copy's row never had the proof code in the clear (StrainRecord.copy), so its tombstone has none.
    if (!out.removed.includes(id) && !neverReachedRegistry) {
      const state = await deleteStateOnRegistry(id, r.copy ? undefined : r.recordFingerprint);
      if (state === 'unknown') return { error: 'unanswered' };
      if (state === 'not-deleted') return { error: 'not-removed' };
    }
    records = records.filter((x) => x.id !== id);
    takeFromOutbox([id]);
    forgetKeys(id);
    forgetLink(id);
    if (linksDeletedHere.delete(id)) linksDeletedListeners.forEach((l) => l());
    notify();
  } finally {
    deleting.delete(id);
  }
  persist();
  await reloadInTime();
  return { ok: true };
};

/**
 * The holder answers the question about keys listed before the record was locked (P2):
 * share them again (they go through saveGrant, read from the record here), or not.
 */
export const confirmGrant = async (id: string, share: boolean): Promise<{ ok: true } | { error: string }> => {
  const r = getRecord(id);
  if (!r?.grantToConfirm?.length) return { ok: true };
  if (share) {
    const { saveGrant } = await import('./disclosure');
    const out = await saveGrant(r, disclosureFrom([...(r.grant ?? []), ...r.grantToConfirm]));
    return 'error' in out ? out : { ok: true };
  }
  const { grantToConfirm: _ask, ...rest } = r;
  void _ask;
  records = records.map((x) => (x.id === id ? (rest as StrainRecord) : x));
  notify();
  const result = await saveAll();
  return result.ok || inOutbox(id) ? { ok: true } : { error: describeRefusals(result.refused) };
};

/**
 * "Use this copy" (L2): the registry sent an older copy of a record than this browser had
 * seen, and this browser has no newer one. The holder takes the registry's copy as the
 * record; from then on it is shown, and changes to it are saved.
 */
export const adoptOlderCopy = (id: string): boolean => {
  // Never over a record kept on this device only: the registry's row is not taken in its place.
  if (keptOnDeviceOnly(id)) return false;
  const v = takeOlderCopy(RECORDS_KEY, id);
  if (!v || !isStrainRecord(v)) return false;
  records = [v, ...records.filter((r) => r.id !== id)];
  void checkRecordIntegrity(v);
  notify();
  return true;
};

/** The registry's older copy of a record, for the page that offers to use it. */
export const olderCopyOfRecord = (id: string): StrainRecord | undefined => {
  const v = olderCopyOf(RECORDS_KEY, id);
  return v && isStrainRecord(v) ? v : undefined;
};

/**
 * "I don't have that backup" (L1). The holder's rows sealed with a key nobody here has can
 * never be opened again, and while they are on the registry no other key is accepted for
 * this holder. With the holder's word, they are deleted (records and agreements), and a new
 * key is made for what comes next (it waits for a checked backup like any new key). Rows the
 * purge emptied and older copies are not this key's, and stay.
 */
export const abandonLostKey = async (): Promise<{ removed: number } | { error: string; unanswered?: true }> => {
  const kid = await vaultKid();
  const dead = (rows: readonly LockedRow[]) => rows.filter((l) => l.kid && l.kid !== kid && !l.older).map((l) => l.id);
  const recordIds = dead(lockedRecords());
  const licenseIds = dead(lockedRowsOf('veilcore.licenses.v1'));
  if (recordIds.length + licenseIds.length === 0) return { error: enT.t('app.sealed.lost.nothing') };
  let removed = 0;
  // No answer in time: some may have gone, so it is said as not known yet (LockedRecords.tsx), never
  // as "nothing was deleted". Pressing again deletes what is left.
  if (recordIds.length) {
    const out = await deleteRecords(recordIds);
    if ('error' in out) return out.unanswered ? { error: out.error, unanswered: true } : { error: out.error };
    removed += out.removed.length;
  }
  if (licenseIds.length) {
    const out = await deleteLicenses(licenseIds);
    if ('error' in out) return out.unanswered ? { error: out.error, unanswered: true } : { error: out.error };
    removed += out.removed.length;
  }
  await reloadInTime();
  if (!vaultKeyIfAny()) await makeVaultIfSafe();
  if (Object.keys(outboxRecords()).length) void saveAll();
  return { removed };
};

/**
 * 128 random bits. Ids were 24 bits (and corrections were the original id plus four
 * clock characters), so an attacker could store the next id first: the victim's save
 * was refused for that id and, for a correction, the original ended up pointing at the
 * attacker's record (attack round 11). Older short ids stay valid; only new ones change.
 */
export const newRecordId = (): string =>
  'VEIL-' +
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();

/** Whether a record is over the size a sealed record may be (CONTRACT.md #21). */
export const tooLargeToSave = (r: Record<string, unknown>): boolean => recordSealedBytes(r) > SEALED_MAX_BYTES;
/** How full a record is, of the most a sealed record may be: 0 to 1 and over. */
export const sizeShare = (r: Record<string, unknown>): number => recordSealedBytes(r) / SEALED_MAX_BYTES;

/** What a record being typed would add beside its fields, so an estimate is never low. */
const SEALING_PLACEHOLDER = {
  id: `VEIL-${'0'.repeat(32)}`,
  nonce: '0'.repeat(64),
  keyBinding: '0'.repeat(64),
  recordFingerprint: '0'.repeat(64),
  loggedAt: 1_000_000_000_000,
  licenseIds: [],
};
/** sizeShare of fields still being typed (a form's draft), with what sealing adds. */
export const draftSizeShare = (fields: Record<string, unknown>): number =>
  sizeShare({ ...SEALING_PLACEHOLDER, ...fields });

/**
 * The live counter for a form (CONTRACT.md #21): nothing until a record is near the limit,
 * then how much is used, then that it is too large. Said while typing, so nothing typed is
 * lost to a refusal after.
 */
export const sizeWords = (share: number, tr: Translator = enT): string | undefined => {
  if (share < 0.9) return undefined;
  if (share > 1) return tr.t('app.sealed.size.over');
  return tr.t('app.sealed.size.near', {
    used: String(Math.ceil(share * (SEALED_MAX_BYTES / 1024))),
    max: String(SEALED_MAX_BYTES / 1024),
  });
};

/** A record's name salt (round 6): made with the record, so its first check link carries it. */
const withNameSalt = <T extends StrainRecord>(r: T): T =>
  r.nameSalt || !r.strainName?.trim() ? r : { ...r, nameSalt: newNameSalt() };

/**
 * The first record kept in this browser: ask the browser to keep this site's data rather than
 * clear it to make room (Safari can also clear it after 7 days without a visit; the backup screen
 * says to keep the backup). The browser decides, and may ask the person; nothing is sent.
 */
//
// Asked again on a later record when the browser said no the first time, but only where the
// browser decides by itself without asking the person (Chrome and the other Chromium browsers,
// Safari): Chrome says no to a site it hardly knows yet, so a first visit's answer is usually
// no, and yes once the site is used more or added to the Home Screen. Android clears a site's
// data first when space runs low unless it was kept, and the record keys live there (mobile-data
// review, 3 Dec 2026). Firefox asks the person, so there it is asked only once, with the first
// record, as before. At most once a page load; nothing is shown.
let askedThisLoad = false;
type StorageManagerLike = { persist?: () => Promise<boolean>; persisted?: () => Promise<boolean> };
export const browserAsksPerson = (ua: string): boolean => /\bFirefox\//.test(ua);
const keepDataIfFirst = (before: number): void => {
  try {
    const nav = (globalThis as { navigator?: { storage?: StorageManagerLike; userAgent?: string } }).navigator;
    const storage = nav?.storage;
    if (!storage?.persist) return;
    if (before === 0) {
      askedThisLoad = true;
      void storage.persist().catch(() => false);
      return;
    }
    if (askedThisLoad || browserAsksPerson(nav?.userAgent ?? '') || !storage.persisted) return;
    askedThisLoad = true;
    void storage
      .persisted()
      .then((kept) => (kept ? true : storage.persist!()))
      .catch(() => false);
  } catch {
    /* not offered here */
  }
};

/**
 * Which records may be kept on this device only (docs/device-only-records.md): a document, whose
 * check link carries its fields, and since 3 Dec 2026 a plant of the holder's own (a variety, a
 * selection), whose page offers only what works without VeilCore's copy and says why for the
 * rest. Never an animal, a strain or line, received material, a correction or a lab's copy: those
 * lean on the locked copy VeilCore keeps (lab hand-overs, the receiver's attestations, the chain
 * of corrections).
 */
export const canKeepOnDeviceOnly = (
  r: Pick<StrainRecord, 'profile' | 'receivedFrom' | 'supersedes' | 'copy'> & { document?: unknown },
): boolean => {
  if (isDocument(r)) return true;
  if (isAnimal(r) || isStrain(r)) return false;
  if (r.profile !== undefined && r.profile !== PLANT_VARIETY_PROFILE) return false;
  return r.receivedFrom === undefined && r.supersedes === undefined && r.copy === undefined;
};

export const createRecord = (input: NewRecordInput): StrainRecord => {
  const record: StrainRecord = withNameSalt({ licenseIds: [], ...input, id: input.id ?? newRecordId() });
  // Refused before it is shown or sent: the caller still has what was typed.
  if (tooLargeToSave(record)) throw new Error(enT.t('app.sealed.tooLarge'));
  // Only a document or a plant of the holder's own can be kept on this device only
  // (canKeepOnDeviceOnly). Other kinds rely on the locked copy VeilCore keeps.
  if (record.deviceOnly && !canKeepOnDeviceOnly(record))
    throw new Error('only a document or a plant record can be kept on this device only');
  // A record that leaves can't name one kept on this device only: what it names is sealed into
  // its locked copy (outbox.ts namesDeviceOnly). One that is itself kept here may.
  if (namesDeviceOnly(record)) throw new Error(enT.t('app.doc.local.aboutStaysHere'));
  // The free number used up, or the plan not known (paid plans, billing.ts): refused before
  // anything is sealed or shown, so no record is made that the registry would refuse to date.
  const refusal = planGate(1, waitingHere());
  if (refusal) throw new Error(enT.t(refusal));
  keepDataIfFirst(records.length);
  records = [record, ...records];
  // Kept in this browser until the registry has it (L12): a refused or held save never
  // takes away what was typed.
  holderKey();
  if (record.deviceOnly) {
    // Kept here until the holder deletes it, under a key of its own (outbox.ts), and never given to a save: only
    // its proof code is sent (dateFirst, from saveAll).
    keepOnDevice([record]);
  } else putInOutbox([record]);
  persist();
  return record;
};

/**
 * createRecord, with the save awaited: for a caller that must know the registry has the
 * record before it lets another tab go on (lab-report-date.ts). Shown at once, as
 * createRecord does; one the registry refused stays in this browser, with its key, and is sent
 * again (settle, mergeOutbox).
 */
export const createRecordSaved = async (
  input: NewRecordInput,
): Promise<{ readonly record: StrainRecord; readonly result: SaveResult }> => {
  // This caller needs the registry to hold the record: refused for one marked to stay on this
  // device, never made without the mark.
  if (neverSend(input)) throw new Error(enT.t('app.doc.local.staysHere'));
  if (namesDeviceOnly(input)) throw new Error(enT.t('app.doc.local.aboutStaysHere'));
  if (PAID_PLANS_ENABLED) await readPlan();
  const refusal = planGate(1, waitingHere());
  if (refusal) throw new Error(enT.t(refusal));
  const record: StrainRecord = withNameSalt({ licenseIds: [], ...input, id: input.id ?? newRecordId() });
  if (tooLargeToSave(record)) throw new Error(enT.t('app.sealed.tooLarge'));
  keepDataIfFirst(records.length);
  records = [record, ...records];
  holderKey();
  putInOutbox([record]);
  notify();
  const result = await saveAll();
  return { record, result };
};

/**
 * Save many new records in one save, awaited: a whole collection is sent in batches
 * (bulk-import.ts), and one save per record would pass the registry's write limits. The
 * batch goes first in the set, then every record already here that is not in it, as every
 * save in the app sends the whole set. A record already sent (same id) is sent again as
 * the same record: the registry stores by id. Unlike createRecord, nothing is shown
 * before the registry has it: the set is read back after the save, unless the registry
 * could not be reached or refused the whole save, and the caller words what happened.
 */
export const createRecords = async (inputs: readonly NewRecordInput[]): Promise<SaveResult> => {
  // A bulk save shows nothing until the registry holds it: refused for a record marked to stay
  // on this device, never made without the mark.
  if (inputs.some(neverSend)) throw new Error(enT.t('app.doc.local.staysHere'));
  if (inputs.some((r) => namesDeviceOnly(r))) throw new Error(enT.t('app.doc.local.aboutStaysHere'));
  if (PAID_PLANS_ENABLED) await readPlan();
  const refusal = planGate(inputs.length, waitingHere());
  if (refusal) throw new Error(enT.t(refusal));
  const batch: StrainRecord[] = inputs.map((input) =>
    withNameSalt({ licenseIds: [], ...input, id: input.id ?? newRecordId() }),
  );
  keepDataIfFirst(records.length);
  joinQueue();
  const result = await saveRecords(batch);
  // Held for the backup (L1): nothing was sent, and the importer stops and says why.
  if (result.held?.length) {
    return {
      ok: false,
      refused: [
        { id: '*', reason: enT.t('app.sealed.refuse.backupFirstNew'), words: 'app.sealed.refuse.backupFirstNew' },
      ],
    };
  }
  if (!result.offline && !result.refused.some((r) => r.id === '*')) await hydrate();
  return result;
};

/**
 * Pair a DNA report's fingerprint with a record.
 *
 * The pairing is a note beside the sealed record, not part of it: the record fingerprint
 * (what the registry stores and anchors) does not cover it, and re-sealing would not
 * change that, because the registry's commitment has no field for it. So it is dated
 * with when it happened, and an export puts it under that date and says the registered
 * fingerprint does not cover it (envelope.ts exportEnvelopeFor), rather than under the
 * original sealing date.
 */
export const pairDna = (
  id: string,
  dnaFingerprint: string,
  dnaFileName: string,
  /** The file's plain SHA-256, and the lab report it came from (round 5): what a lab's signature is matched on. */
  extra: { fileSha256?: string; resultId?: string } = {},
): StrainRecord | undefined => {
  let updated: StrainRecord | undefined;
  joinQueue();
  const next = records.map((r) => {
    if (r.id !== id) return r;
    // A new pairing replaces the old one whole: never the new file with the old lab report's id.
    const { dnaFileSha256: _s, dnaResultId: _r, ...rest } = r;
    void _s;
    void _r;
    // The record's own pairing salt (round 5): kept if it has one, made now if not.
    updated = withPairSalt({
      ...rest,
      dnaFingerprint,
      dnaFileName,
      dnaPairedAt: Date.now(),
      ...(extra.fileSha256 ? { dnaFileSha256: extra.fileSha256.toLowerCase() } : {}),
      ...(extra.resultId ? { dnaResultId: extra.resultId } : {}),
    });
    return updated;
  });
  // Refused before anything changes: saved, it would be too large to send, and VeilCore would
  // then get the record without the report.
  if (updated && tooLargeToSave(updated)) throw new Error(enT.t('app.sealed.tooLargeForReport'));
  records = next;
  if (updated) {
    // The pairing is outside the fingerprint, so a grant naming the report has to be sent
    // again even though the fingerprint is unchanged.
    void saveAll([id]);
    notify();
  }
  return updated;
};

/** Phase 2.4 — record a second-party (lab) attestation. */
// attestRecord removed deliberately.
//
// An attestation is a second party confirming they received material. It is created
// when a lab claims a transfer, recorded against their key. A client-side function that
// sets one is a way to manufacture the exact evidence this system exists to produce —
// a back door whether or not anything calls it.

/**
 * Recompute a record's fingerprint from its stored fields and compare it with the one it
 * was sealed with. This is the integrity check a certificate shows: it is computed, not
 * asserted. A record with no stored nonce (very early records) cannot be recomputed.
 */
export type IntegrityCheck = StoredIntegrityCheck;
export const checkIntegrity = (r: StrainRecord): Promise<IntegrityCheck> => checkRecordIntegrity(r);

export const getRecord = (id: string): StrainRecord | undefined => records.find((r) => r.id === id);

export const allRecords = (): StrainRecord[] => records;

/** Backs prove-ownership: does any record's paired DNA fingerprint match this one? */
export const findByDnaFingerprint = (dnaFingerprint: string): StrainRecord | undefined =>
  records.find((r) => r.dnaFingerprint === dnaFingerprint);

/** Conflict detection (Phase 2.3): other records already paired to this same fingerprint. */
export const conflictsFor = (dnaFingerprint: string, exceptId: string): StrainRecord[] =>
  records.filter((r) => r.id !== exceptId && r.dnaFingerprint === dnaFingerprint);

/**
 * Export a record in envelope form — the wire format other implementations read.
 *
 * The internal shape is convenient for this app; the envelope is what leaves it. Kept
 * separate on purpose: the internal model can change freely, the wire format changes
 * only by version.
 */
export const exportEnvelope = async (id: string): Promise<void> => {
  const r = getRecord(id);
  if (!r) return;
  // A copy of a lab's result: the envelope would name this holder beside the lab's date.
  if (r.copy) throw new Error(enT.t('app.doc.copy.noExport'));
  const env = await exportEnvelopeFor(
    r,
    await holderPartyId(),
    await checkIntegrity(r),
    await proofFor(r.recordFingerprint),
  );
  const blob = new Blob([JSON.stringify(env, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${r.id}.veilcore.json`;
  a.click();
  URL.revokeObjectURL(url);
};

// ---- demo data portability ----

/**
 * A record's fields that are the holder's alone, never in a file the holder may hand on:
 * its secrets (round 4, F5: they are in the backup file, which says it is secret), the keys
 * that open its deliveries' sealed offers, the sample numbers it went out under, the names given to
 * recipients, the holder's
 * sharing choices, a delivery's private notes, and its agreements (sealed terms; a count at
 * most, said by whoever builds the file).
 */
export const HOLDER_ONLY_FIELDS = [
  'rev',
  'secrets',
  'offerKeys',
  'sampleNumbers',
  'sentTo',
  'senderName',
  'agreementsLeftOut',
  'deliveryNote',
  'labRef',
  'resultLock',
  'resultLockFrom',
  'grant',
  'grantToConfirm',
  'sharedAttestations',
  'licenseIds',
] as const;

/** The record as a file someone else may read: everything but HOLDER_ONLY_FIELDS. */
export const shareableRecord = (r: StrainRecord): Omit<StrainRecord, (typeof HOLDER_ONLY_FIELDS)[number]> => {
  const out: Record<string, unknown> = { ...r };
  for (const k of HOLDER_ONLY_FIELDS) delete out[k];
  return out as Omit<StrainRecord, (typeof HOLDER_ONLY_FIELDS)[number]>;
};

export const exportRecords = (): void => {
  // An export file is the kind people share: nothing only the holder should have.
  const out = records.map(shareableRecord);
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `veilcore-records-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
};

/** The largest records file read for import. An export of the per-holder maximum is far smaller. */
export const MAX_IMPORT_BYTES = 20 * 1024 * 1024;

/**
 * The fields a holder writes. Everything else on a stored record is written by the
 * registry (the delivery confirmation, where a received record came from) or lives in
 * another store (licence ids), and an import file is not a source for any of it: a
 * "restore" carrying a typed-in lab confirmation used to be imported and uploaded as is
 * (attack round D).
 */
const IMPORTABLE = [
  'id',
  'nonce',
  'strainName',
  'bredBy',
  'dateCreated',
  'notes',
  'loggedAt',
  'recordFingerprint',
  'keyBinding',
  'parents',
  'breedingMethod',
  'profile',
  'taxon',
  'animal',
  'strain',
  'photoFingerprints',
  'refId',
  'dnaFingerprint',
  'dnaFileName',
  'dnaPairedAt',
  'dnaFileSha256',
  'dnaResultId',
  'dnaPairSalt',
  'nameSalt',
  'supersedes',
  'supersededBy',
  // A document's own details and its numbers: part of what its proof code is worked out from
  // (commitment.ts), so a backup without them could not put a document back.
  'document',
  'fieldSchema',
  'fieldSetRoot',
  'fieldSet',
  // "Kept on this device only" travels with the record in the backup file, so a restore on
  // another device keeps it there too (docs/device-only-records.md).
  'deviceOnly',
] as const;

const importable = (r: StrainRecord): StrainRecord => {
  const src = r as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of IMPORTABLE) if (src[k] !== undefined) out[k] = src[k];
  return out as unknown as StrainRecord;
};

export type ImportResult = {
  added: number;
  alreadyHere: number;
  /** Rows the file has sealed with a key this browser lacks, or emptied: skipped, not imported (L8). */
  locked?: number;
  /**
   * Records locked or emptied on the registry that the file couldn't put back: the file's
   * fingerprint isn't the row's public one, or the registry wouldn't take it (round 3, L4).
   */
  notImported?: number;
};

/** A row of an opened registry export this browser couldn't open: still sealed, or emptied by the purge. */
const isLockedRow = (v: unknown): boolean =>
  typeof v === 'object' &&
  v !== null &&
  !Array.isArray(v) &&
  ((typeof (v as { sealed?: unknown }).sealed === 'object' && (v as { sealed?: unknown }).sealed !== null) ||
    (v as { contentsRemoved?: unknown }).contentsRemoved === true);

/**
 * Restore records from an export.
 *
 * All or nothing, and additive: a file with any entry this version cannot read, or any
 * sealed entry whose fingerprint does not recompute from its fields, imports nothing.
 * Records already in this set are kept as they are, never overwritten by the file, so
 * an import cannot replace a holder's set with someone else's.
 */
export const importRecords = async (file: File): Promise<ImportResult> => {
  if (file.size > MAX_IMPORT_BYTES) throw new Error('That file is larger than 20 MB. Nothing was imported.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error('That file is not a VeilCore records export. Nothing was imported.');
  }
  if (!Array.isArray(parsed)) throw new Error('That file is not a VeilCore records export.');
  return importRecordRows(parsed);
};

/**
 * The records this browser holds open, as the backup file carries them (backup.ts): every
 * field the holder wrote, the holder-only salts included (the backup is the holder's own
 * secret file). With them, a backup is enough to show a record and recompute its proof code
 * even if VeilCore's registry is gone; keys alone would prove a key and nothing it stands for.
 */
export const recordsForBackup = async (): Promise<StrainRecord[]> => {
  // What this page shows is what is backed up; a page opened straight on /backup loads first.
  if (records.length === 0) await hydrate();
  // The records kept on this device only, straight from this browser's own store: in the file
  // whatever this page shows and whatever the registry answered. One that can't be read as a
  // record is not in this list: the file carries it raw instead (unreadableForBackup), and it
  // never stops the backup of everything else.
  const mine = deviceOnlyRaw();
  const local = Object.values(deviceOnlyRecords()).filter(isStrainRecord);
  return [...local, ...records.filter((r) => !(r.id in mine))].map(importable);
};

/** Why a backup file wasn't made: a record kept on this device only couldn't be put in it. */
export const DEVICE_ONLY_BACKUP_FAILED = (): string => enT.t('app.doc.local.backupFailed');

/** importRecords, from rows already read (an export file, or a backup's `recordData`). Same rules. */
export const importRecordRows = async (parsed: readonly unknown[]): Promise<ImportResult> => {
  // Rows still sealed with a key this browser doesn't have (an opened export keeps them as
  // the registry holds them) are skipped and counted, not a reason to import nothing.
  const lockedRows = parsed.filter(isLockedRow).length;
  const rows = parsed.filter((v) => !isLockedRow(v));
  const valid = rows.filter(isStrainRecord);
  // Refuse a file with unreadable entries rather than importing the rest. A partial
  // import looks like a success and leaves the holder believing they restored
  // records that are not there.
  if (valid.length !== rows.length) {
    throw new Error(
      `That file has ${String(rows.length - valid.length)} entries this version cannot read. Nothing was imported.`,
    );
  }
  const cleaned = valid.map(importable);
  // "Kept on this device only" is for documents and plants (createRecord, canKeepOnDeviceOnly). A
  // file that marks anything else is refused whole, as any file with an entry this version can't
  // take: never imported without the mark, which would upload it.
  for (const r of cleaned) {
    if (r.deviceOnly && !canKeepOnDeviceOnly(r)) {
      throw new Error(
        `${r.id}: only a document or a plant record can be kept on this device only. Nothing was imported.`,
      );
    }
  }
  for (const r of cleaned) {
    const check = await checkIntegrity(r);
    if (check === 'mismatch') {
      throw new Error(`${r.id}: its proof code does not match its fields. Nothing was imported.`);
    }
    if (check === 'no-nonce') {
      throw new Error(`${r.id}: it has a proof code but no nonce, so it cannot be checked. Nothing was imported.`);
    }
  }
  // Compared against what the registry holds now, not whatever this page last loaded:
  // a save is an upsert per id, so an id missed here would be overwritten there.
  await hydrate();
  const have = new Set(records.map((r) => r.id));
  // A record the registry holds locked or emptied (the purge, a lost key) is put back only
  // from the holder's own copy: its fingerprint must be the row's public one (L4). Anything
  // else for those ids is not imported, and counted, rather than said to be added and then
  // gone on the next load.
  const lockedHere = new Map(lockedRecords().map((l) => [l.id, l]));
  // A record marked "kept on this device only" in the file goes to this device's own store and
  // nowhere else, decided from the file and this browser alone. Nothing the registry holds or
  // says under its id is asked: it is never put back over a registry row, never merged with one,
  // and never uploaded (a registry that emptied the row, or says it holds something else, would
  // otherwise get the record's locked copy). The mark is never taken off here. A record already
  // kept on this device is left as it is.
  //
  // And the mark is never put ON here for a record this browser knows as an ordinary one: it is
  // set when a record is sealed, and by nothing after. A marked row for an id that waits in the
  // send queue, or whose locked copy this browser has opened or saved (a rev mark above zero,
  // which only a box made with this holder's vault key gives; kept in this browser and its backup), is refused and counted (`notImported`): shown as "on this device
  // only" while an unmarked copy of it sat in the queue, its locked copy went up later. Judged
  // from this browser's own storage, never from what the registry says now.
  //
  // One answer of the registry's is taken, because it can't be made up: a locked box under that
  // id that this browser's vault key opens ('open'). Only this holder's key, which is never
  // sent, makes such a box, so the record's locked copy was saved from one of this holder's
  // browsers. The mark can't be put on it now (that copy has left; calling it "on this device
  // only" would be false): it stays the ordinary record it is, and nothing new is sent.
  const uploadedAlready = (r: StrainRecord): boolean =>
    !keptOnDeviceOnly(r.id) && rowStateOf(RECORDS_KEY, r.id) === 'open' && have.has(r.id);
  const seenLocked = revMarks();
  const knownOrdinary = (r: StrainRecord): boolean =>
    !keptOnDeviceOnly(r.id) && (inOutbox(r.id) || (seenLocked[`records:${r.id}`] ?? 0) > 0);
  const refusedMark = cleaned.filter((r) => r.deviceOnly && !uploadedAlready(r) && knownOrdinary(r));
  const local = cleaned.filter((r) => r.deviceOnly && !uploadedAlready(r) && !knownOrdinary(r));
  const localNew = local.filter((r) => !keptOnDeviceOnly(r.id));
  // The rest: records saved on VeilCore as always. Never one whose id is kept on this device.
  // And never one that names a record kept on this device (here already, or by this very file):
  // its locked copy would carry that record's title and ID. Not imported, and counted.
  const keptByFile = new Set(local.map((r) => r.id));
  const namesKept = cleaned.filter((r) => !r.deviceOnly && namesDeviceOnly(r, keptByFile));
  const sendable = cleaned.filter((r) => !r.deviceOnly && !keptOnDeviceOnly(r.id) && !namesDeviceOnly(r, keptByFile));
  const fresh = sendable.filter((r) => !have.has(r.id) && !lockedHere.has(r.id));
  const replacing = sendable.filter(
    (r) => lockedHere.has(r.id) && allowReplace(RECORDS_KEY, r.id, r.recordFingerprint),
  );
  const mismatched = sendable.filter((r) => lockedHere.has(r.id)).length - replacing.length;
  // New to the registry, past the free number (paid plans): the file is refused whole, before
  // anything is stored here, rather than imported in part.
  const newThere = fresh.length + localNew.filter((r) => !have.has(r.id)).length;
  if (PAID_PLANS_ENABLED) await readPlan();
  const refusal = planGate(newThere, waitingHere());
  if (refusal === 'app.plan.unknown') throw new Error(enT.t(refusal));
  if (refusal) {
    const left = freeLeft(currentPlan(), waitingHere()) ?? 0;
    throw new Error(enT.t('app.plan.importFull', { n: String(newThere), left: String(left) }));
  }
  let refusedBack: string[] = [];
  if (localNew.length > 0) {
    holderKey();
    keepOnDevice(localNew);
    const ids = new Set(localNew.map((r) => r.id));
    records = [...localNew, ...records.filter((r) => !ids.has(r.id))];
    notify();
    // Their proof codes are dated if the registry doesn't have them yet; nothing else is sent.
    void dateFirst();
  }
  const adding = [...fresh, ...replacing];
  if (adding.length > 0) {
    // Let go of here before, and put back on purpose now.
    undiscard(adding.map((r) => r.id));
    records = [...adding, ...records.filter((r) => !replacing.some((x) => x.id === r.id))];
    holderKey();
    putInOutbox(adding);
    notify();
    const result = await saveAll();
    // A replacement the registry refused is not imported (kept rows wait for the backup).
    const taken = new Set([...(result.accepted ?? []), ...(result.held ?? [])]);
    refusedBack = result.offline ? [] : replacing.filter((r) => !taken.has(r.id)).map((r) => r.id);
    if (refusedBack.length) {
      takeFromOutbox(refusedBack);
      await hydrate();
    }
  }
  return {
    added: adding.length - refusedBack.length + localNew.length,
    alreadyHere:
      sendable.filter((r) => have.has(r.id)).length +
      (local.length - localNew.length) +
      cleaned.filter((r) => (r.deviceOnly ? uploadedAlready(r) : keptOnDeviceOnly(r.id))).length,
    ...(lockedRows ? { locked: lockedRows } : {}),
    ...(mismatched + refusedBack.length + refusedMark.length + namesKept.length
      ? { notImported: mismatched + refusedBack.length + refusedMark.length + namesKept.length }
      : {}),
  };
};

/**
 * Start over in this browser: stop using the current holder key and clear what is shown.
 *
 * Nothing is sent to the registry. "Clear all records on this device" used to save an
 * empty set to the registry under the holder's key, which a registry that treats a save
 * as the whole set would read as delete-all (attack round D). The records stay on the
 * registry under the old key; the caller makes sure a checked backup holds it, or that the
 * holder chose to go on without one.
 *
 * This resets what this page holds in memory. The home page's Start over then deletes what
 * the old set left in this browser's storage and reloads (device-wipe.ts), so nothing of it is
 * reused by the new set.
 */
export const startOver = (): void => {
  forgetHolderKey();
  // Records of the old key still waiting on a correction's answer stay for UNSURE_KEEP_MS, from
  // now (the Start over question says so), in case that key comes back with its backup.
  sweepUnsure();
  // The keys kept to save the copy with VeilCore go too (account-copy.ts, review S5): this
  // device stops saving it. The copy itself stays at the registry for the person's other devices.
  void import('./account-copy').then((m) => m.forgetAccountOnThisDevice());
  // The vault key goes too, used or not (security review B2, S9): the new set gets its own, so
  // the registry can't link the two sets by the key id every sealed row carries. The caller has
  // made sure a checked backup holds it, or the holder chose to go on without one.
  forgetVault();
  records = [];
  clearSealedState();
  converted.clear();
  syncedOnce = false;
  loadedOnce = false;
  vaultProblem = undefined;
  refreshSealedView();
};

/**
 * Delete a locked record from VeilCore's registry (CONTRACT.md #11). The only thing a
 * locked record allows: this browser can't open, edit or send it.
 */
export const deleteLockedRecord = async (id: string): Promise<{ ok: true } | { error: string; unanswered?: true }> => {
  const row = lockedRecords().find((l) => l.id === id);
  if (!row) return { error: 'that record isn’t locked' };
  const out = await deleteRecords([id]);
  if ('error' in out) return out.unanswered ? { error: out.error, unanswered: true } : { error: out.error };
  // Not removed now: an earlier try whose answer was lost may have deleted it already. Only the
  // registry saying "deleted by its holder" counts; if it can't say, nobody knows.
  if (!out.removed.includes(id)) {
    const state = await deleteStateOnRegistry(id, row.recordFingerprint, { anyProofCode: true });
    if (state === 'unknown') return { error: UNANSWERED_REASON, unanswered: true };
    if (state === 'not-deleted') return { error: 'no such record under this holder key' };
  }
  await reloadInTime();
  return { ok: true };
};

const subscribe = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useRecords = (): StrainRecord[] => useSyncExternalStore(subscribe, () => records);

/** Whether the records have finished loading once on this page (see loadedOnce). */
export const recordsLoadedOnce = (): boolean => loadedOnce;

/** recordsLoadedOnce, for a component: re-renders when the first load finishes. */
export const useRecordsLoaded = (): boolean => useSyncExternalStore(subscribe, () => loadedOnce);

/** What useSealedView gives, outside a component. */
export const sealedViewNow = (): SealedView => sealedView;

/** The locked records and whether the last load came back whole, for the pages that show them. */
export const useSealedView = (): SealedView => useSyncExternalStore(subscribe, () => sealedView);

/**
 * What the sender's offer says about the material (CONTRACT.md #8): opened in the
 * recipient's browser with the key from the delivery code, or, for a code made before
 * offers were sealed, as the registry gave it with the claim (offerPlain).
 */
export type OfferFields = {
  readonly strainName?: string;
  readonly bredBy?: string;
  readonly dateCreated?: string;
  readonly profile?: string;
  readonly taxon?: string;
  readonly refId?: string;
  readonly animal?: { readonly breed?: string; readonly idScheme?: string; readonly sex?: string };
  readonly strain?: { readonly group?: string; readonly deposits?: readonly string[]; readonly generation?: string };
  readonly quantity?: string;
  readonly note?: string;
  /** The sender left out agreement lines they hold for it (origin-travels.ts AGREEMENT_FIELDS). */
  readonly agreementsLeftOut?: true;
  /** The sender's name, as they typed it (sealed offers made since 17 Oct). */
  readonly from?: string;
  /**
   * The plant's "Where it came from" lines, as the sender sent them (summit 5b.4,
   * origin-travels.ts). Only from a sealed offer opened with the code's key (receive.ts).
   */
  readonly origin?: Partial<Origin>;
  /**
   * The breeder's lock for lab reports, inside the sealed offer (round 3, P1): only a
   * sealed offer opened with the code's key is a source for it, never the registry.
   */
  readonly resultLock?: string;
};

/** An age X25519 recipient (lab-results.ts RECIPIENT; repeated so this module needn't load it). */
const LOCK = /^age1[02-9ac-hj-np-z]{58}$/;

const text = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

/** An offer's fields, keeping only strings where strings belong. */
export const offerFieldsOf = (v: unknown): OfferFields => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return {};
  const o = v as Record<string, unknown>;
  const a = typeof o.animal === 'object' && o.animal !== null ? (o.animal as Record<string, unknown>) : undefined;
  const out: Record<string, unknown> = {};
  for (const k of [
    'strainName',
    'bredBy',
    'dateCreated',
    'profile',
    'taxon',
    'refId',
    'quantity',
    'note',
    'from',
  ] as const) {
    const s = text(o[k]);
    if (s !== undefined) out[k] = s;
  }
  if (a) out.animal = { breed: text(a.breed) ?? '', idScheme: text(a.idScheme) ?? '', sex: text(a.sex) ?? 'unknown' };
  const st = typeof o.strain === 'object' && o.strain !== null ? (o.strain as Record<string, unknown>) : undefined;
  if (st)
    out.strain = {
      group: text(st.group) ?? '',
      deposits: Array.isArray(st.deposits)
        ? st.deposits.filter((d): d is string => typeof d === 'string').slice(0, 8)
        : [],
      generation: text(st.generation) ?? '',
    };
  const lock = text(o.resultLock)?.toLowerCase();
  if (lock && LOCK.test(lock)) out.resultLock = lock;
  const origin = originFromOffer(o.origin);
  if (origin) out.origin = origin;
  if (o.agreementsLeftOut === true) out.agreementsLeftOut = true;
  return out;
};

/**
 * The received record, built in the recipient's browser from the claim's stub and the
 * sender's offer. What crosses is what names the material and where it came from, as the
 * registry's claim used to build it: the name, breeder, date, profile and taxon, and for
 * an animal its individual ID, scheme, breed and sex. For a plant, the "Where it came from"
 * lines the sender chose to send are sealed in its notes, exactly as sent (origin-travels.ts
 * receivedOrigin). The sender's own notes, parents, method and DNA report stay with the sender.
 */
const receivedFields = (r: StrainRecord, offer: OfferFields): StrainRecord => {
  // Only the registry's own fields of the stub (CONTRACT.md #8): anything else on it is the
  // server's, and would be sealed into the record as the recipient's own (round 3, P1).
  const stub: Record<string, unknown> = {};
  for (const k of ['id', 'strainName', 'profile', 'receivedFrom', 'receivedFromCommitment', 'receivedAt', 'transferId'])
    if ((r as unknown as Record<string, unknown>)[k] !== undefined)
      stub[k] = (r as unknown as Record<string, unknown>)[k];
  const base: Record<string, unknown> = {
    ...stub,
    strainName: offer.strainName ?? r.strainName,
    bredBy: offer.bredBy ?? (r.bredBy || ''),
    dateCreated: offer.dateCreated ?? (r.dateCreated || ''),
    notes: '',
    breedingMethod: '',
    parents: [],
    photoFingerprints: [],
    refId: '',
    licenseIds: [],
    loggedAt: r.receivedAt ?? Date.now(),
  };
  const profile = offer.profile ?? r.profile;
  if (profile !== undefined) base.profile = profile;
  if (offer.taxon !== undefined) base.taxon = offer.taxon;
  if (offer.quantity) base.quantity = offer.quantity;
  // A plant's origin lines, as the sender sent them, so the next holder (and the one after)
  // still has them (summit 5b.4). Not for an animal, a strain or a document: they have no
  // "Where it came from" step yet.
  if (hasOriginStep(base)) {
    const origin = receivedOrigin(offer.origin);
    if (origin) base.notes = originNotes(origin, '');
  }
  if (isAnimal(base)) {
    base.refId = offer.refId ?? '';
    base.animal = {
      breed: offer.animal?.breed ?? '',
      idScheme: offer.animal?.idScheme ?? '',
      sex: offer.animal?.sex ?? 'unknown',
      herd: '',
    };
  }
  // A strain's group, deposit numbers and generation name the material, like an animal's ID.
  if (isStrain(base)) {
    base.refId = offer.refId ?? '';
    const g = offer.strain?.group;
    base.strain = {
      group: (STRAIN_GROUPS as readonly string[]).includes(g ?? '') ? g : 'other',
      deposits: offer.strain?.deposits ?? [],
      generation: offer.strain?.generation ?? '',
    };
  }
  return base as StrainRecord;
};

/** What finishing a received record did: the record as the registry accepted it, or why not. */
export type ReceiveOutcome = { readonly record: StrainRecord } | { readonly error: string };

/**
 * Seal a record received through a transfer, and wait for the registry to accept it.
 *
 * The recipient did not produce the sender's evidence and cannot claim it, so a
 * received record arrives with no commitment. This creates theirs: a commitment over
 * what they actually received — the material, the quantity, the date, the source. The
 * claim leaves only a stub on the registry; with `offer`, the record is built here from it
 * and the sender's offer, then fingerprinted and saved sealed.
 *
 * Only a record the registry accepted is returned (CONTRACT.md #22): a receipt is never
 * signed over a fingerprint it didn't store. A record that can't be fingerprinted (an animal
 * whose offer didn't open has no species) or saved stays a stub, and the reason is returned.
 */
export const finishReceived = async (
  id: string,
  notes: ReceivedNotes = {},
  offer?: OfferFields,
): Promise<ReceiveOutcome> => {
  const r = getRecord(id);
  if (!r) return { error: 'that record isn’t in this browser' };
  // A delivery can't be received into a record kept on this device only, whatever id the
  // registry names for it: the record here is left exactly as it is.
  if (neverSend(r)) return { error: enT.t('app.doc.local.staysHere') };
  if (r.recordFingerprint && rowStateOf(RECORDS_KEY, id) !== 'stub') {
    if (Object.keys(notes).length) updateReceivedNotes(id, notes);
    return { record: getRecord(id) ?? r };
  }
  const built = offer || rowStateOf(RECORDS_KEY, id) === 'stub' ? receivedFields(r, offer ?? {}) : r;
  const nonce = newNonce();
  let recordFingerprint: string;
  try {
    recordFingerprint = await fingerprintRecord({ ...built, nonce });
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  const sealedRecord: StrainRecord = { ...built, ...notes, nonce, recordFingerprint };
  records = records.map((x) => (x.id === id ? sealedRecord : x));
  notify();
  const result = await saveRecords([sealedRecord]);
  reportSave('records', result);
  const refusedHere = result.refused.filter((x) => x.id === '*' || x.id === id);
  if (result.offline || refusedHere.length || rowStateOf(RECORDS_KEY, id) !== 'open') {
    // Not stored: the registry's stub comes back, and nothing is signed over this fingerprint.
    await hydrate();
    return {
      error: result.offline
        ? 'could not reach the registry'
        : refusedHere.length
          ? describeRefusals(refusedHere)
          : 'the registry didn’t store it',
    };
  }
  void resendGrants();
  return { record: getRecord(id) ?? sealedRecord };
};

/** finishReceived, as the record the registry accepted, or undefined. */
export const sealReceived = async (
  id: string,
  notes: ReceivedNotes = {},
  offer?: OfferFields,
): Promise<StrainRecord | undefined> => {
  const out = await finishReceived(id, notes, offer);
  return 'record' in out ? out.record : undefined;
};

/**
 * Keep a claim this holder just made on Midnight about one of the record's numbers, so the page
 * can show it again, give its link, and say what earlier claims on that number already published
 * (SPEC 4.5, disclosure accounting). Outside the fingerprint, like any note.
 */
export const addClaim = (id: string, claim: MadeClaim): StrainRecord | undefined => {
  let updated: StrainRecord | undefined;
  records = records.map((r) => {
    if (r.id !== id) return r;
    updated = { ...r, claims: [...(r.claims ?? []), claim] };
    return updated;
  });
  if (updated) persist();
  return updated;
};

/**
 * Keep a claim about two of this holder's records on both (two-record-claims.ts), so each one's
 * page can show it again and give its link. Outside the fingerprint, like any note.
 */
export const addTwoClaim = (claim: HeldTwoClaim): void => {
  let changed = false;
  records = records.map((r) => {
    if (!claim.ids.includes(r.id)) return r;
    changed = true;
    return { ...r, twoClaims: [...(r.twoClaims ?? []), claim] };
  });
  if (changed) persist();
};

/** A lab result v2 on a record (lab-result.ts): the statement, and the lab's binding id when this browser signed it. */
export type HeldLabResult = { readonly statement: LabResultStatement; readonly bindingId?: string };

/** Keep the lab's binding id on a result this browser signed. */
export const setLabResultBinding = (id: string, bindingId: string): StrainRecord | undefined => {
  let updated: StrainRecord | undefined;
  records = records.map((r) => {
    if (r.id !== id || !r.labResult) return r;
    updated = { ...r, labResult: { ...r.labResult, bindingId } };
    return updated;
  });
  if (updated) persist();
  return updated;
};

/** The proveAttested call that published a record's laboratory signature on Midnight. */
export type LabOnChain = {
  readonly contract: string;
  readonly txId: string;
  readonly blockHeight?: number;
  readonly blockTime?: number;
};

/**
 * Keep a laboratory's signature on a record's numbers, already checked against the record
 * (lab-attest.ts readLabSignature). A new signature replaces the old one and forgets the old
 * one's Midnight call, which was about another key.
 */
export const setLabSignature = (id: string, sig: LabSignature): StrainRecord | undefined => {
  let updated: StrainRecord | undefined;
  records = records.map((r) => {
    if (r.id !== id) return r;
    const { labOnChain: _gone, ...rest } = r;
    void _gone;
    updated = { ...rest, labSignature: sig };
    return updated;
  });
  if (updated) persist();
  return updated;
};

/**
 * Rename saved transactions by their hash (link-hashes.ts): an older build kept the 66-hex
 * identifier in claims, the lab signature's call and claims about two records. `map` is
 * identifier to hash; anything not in it is left as it is. Saved once, so a link is never asked
 * to look the same one up again.
 */
export const renameTransactions = (map: ReadonlyMap<string, string>): void => {
  if (map.size === 0) return;
  let changed = false;
  records = records.map((r) => {
    const renamed = recordWithHashes(r, map);
    if (!renamed) return r;
    changed = true;
    return renamed;
  });
  if (changed) persist();
};

/** Keep the Midnight call that published the record's laboratory signature. */
export const setLabOnChain = (id: string, on: LabOnChain): StrainRecord | undefined => {
  let updated: StrainRecord | undefined;
  records = records.map((r) => {
    if (r.id !== id) return r;
    updated = { ...r, labOnChain: on };
    return updated;
  });
  if (updated) persist();
  return updated;
};

/**
 * Change the receiver's own notes on a received record (a note, an accession number, the
 * breeder's lock, a rejection). Only fields outside the fingerprint; `undefined` clears one.
 */
export const updateReceivedNotes = (id: string, notes: ReceivedNotes): StrainRecord | undefined => {
  let updated: StrainRecord | undefined;
  records = records.map((r) => {
    if (r.id !== id || !r.receivedFrom) return r;
    const next: Record<string, unknown> = { ...r, ...notes };
    for (const k of Object.keys(notes)) if (next[k] === undefined) delete next[k];
    updated = next as StrainRecord;
    return updated;
  });
  if (updated) persist();
  return updated;
};

/**
 * Whether a correction of this record must wait for a checked backup (L7): the record was
 * saved before locking, or the key isn't in a checked backup yet. The page says so before
 * anything is typed.
 */
export const correctionWaitsForBackup = (id: string): boolean =>
  rowStateOf(RECORDS_KEY, id) === 'legacy' || (!!vaultKeyIfAny() && vaultNeedsBackup());

/**
 * A correction refused before anything was kept or sent, in words the page shows in its own
 * language (`key`). `latestId`: the record's latest version, the one to open (and to correct),
 * when it was corrected already.
 */
export class CorrectionRefused extends Error {
  constructor(
    readonly key: AppKey,
    readonly latestId?: string,
  ) {
    super(enT.t(key));
    this.name = 'CorrectionRefused';
  }
}

/** Said when a record has been corrected already: its correction is the one to correct. */
export const ALREADY_CORRECTED = (): string => enT.t('app.sealed.alreadyCorrected');
/** Said when the same change was made already, with another reason: this one's wasn't saved. */
export const CORRECTED_SAME_WAY = (): string => enT.t('app.sealed.correctedSameWay');
/** Said when the registry can't be asked first: a correction is made only after it answers. */
export const CORRECT_NEEDS_CONNECTION = (): string => enT.t('app.sealed.correctNeedsConnection');
/** Said when the record half was refused (changed elsewhere meanwhile), so nothing was stored. */
export const CORRECTION_NOT_STORED = (): string => enT.t('app.sealed.correctionNotStored');
/** Said when the connection went while a correction was being saved: nothing is kept to send. */
export const CORRECTION_CONNECTION_LOST = (): string => enT.t('app.sealed.correctionConnectionLost');

/**
 * Whether `existing`, a correction of `before`, is the very correction these edits would make:
 * its whole sealed body, not just the fields a form sends. The would-be correction is
 * fingerprinted with the existing one's nonce, key binding and time, so the two proof codes are
 * equal exactly when every sealed field is (commitment.ts committedRecordFields).
 */
const isSameCorrection = async (
  before: StrainRecord,
  existing: StrainRecord,
  edits: Partial<StrainRecord>,
): Promise<boolean> => {
  if (!existing.recordFingerprint || !existing.nonce) return false;
  const { nonce, keyBinding, loggedAt } = existing;
  try {
    const would = await fingerprintRecord({ ...before, ...edits, nonce, keyBinding, loggedAt });
    return would === existing.recordFingerprint;
  } catch {
    return false;
  }
};

/**
 * A record is corrected once (another tab, another device, or an earlier try whose answer was
 * lost corrected it already). The very same correction with the same reason is that one,
 * nothing new and nothing lost: its latest version is returned. The same change with another
 * reason is said as such (the reason given here was not saved). Anything else is refused.
 */
const correctedAlready = async (
  before: StrainRecord,
  edits: Partial<StrainRecord>,
  reason: string,
): Promise<StrainRecord> => {
  const latestId = latestVersionOf(before.id);
  const existing = before.supersededBy ? getRecord(before.supersededBy) : undefined;
  if (existing && (await isSameCorrection(before, existing, edits))) {
    const latest = getRecord(latestId);
    if (existing.supersedes?.reason === reason && latest) return latest;
    throw new CorrectionRefused('app.sealed.correctedSameWay', latestId);
  }
  throw new CorrectionRefused('app.sealed.alreadyCorrected', latestId);
};

/**
 * The latest version of a record this browser has: the end of its corrections (each record is
 * corrected once, so a chain), or the record itself. Never loops on a bad chain.
 */
export const latestVersionOf = (id: string): string => {
  const seen = new Set<string>();
  let at = id;
  for (;;) {
    seen.add(at);
    const link = getRecord(at)?.supersededBy;
    // Its link, or else the one correction in the set naming it (a link that never arrived,
    // relinkCorrections).
    const of = at;
    const naming = link ? [] : records.filter((r) => r.supersedes?.recordId === of);
    const next = link ?? (naming.length === 1 ? naming[0].id : undefined);
    if (!next || seen.has(next) || !getRecord(next)) return at;
    at = next;
  }
};

/**
 * Issue a correction.
 *
 * The original is not edited and not deleted — it is marked as superseded and stays on
 * file. A record that can be quietly changed is not evidence, and a record that can be
 * deleted is worse.
 *
 * Severity comes from the SDK, classified by which field changed. It is not a parameter
 * here, deliberately: a caller who could set it would set it to cosmetic.
 */
export const issueCorrection = async (
  originalId: string,
  edits: Partial<StrainRecord>,
  reason: string,
): Promise<StrainRecord | undefined> => {
  if (!getRecord(originalId)) return undefined;
  // Made from the original's fields, so never from ones that don't match its fingerprint.
  if (integrityOf(originalId) === 'mismatch') throw new Error(enT.t('app.sealed.mismatch'));
  // A correction is linked to its record on the registry, from the two locked copies. A record
  // kept on this device only has none there: a changed document is sealed as a new one.
  if (keptOnDeviceOnly(originalId) || isDeviceOnly(getRecord(originalId)))
    throw new Error(enT.t('app.doc.local.noCorrect'));
  // A correction is two saves the registry must both take: never of a record saved before
  // locking, nor under a key that isn't in a checked backup yet (round 3, L7, L1). Said up
  // front; it used to leave a correction on the registry while saying nothing had changed.
  if (correctionWaitsForBackup(originalId)) throw new Error(enT.t('app.sealed.backupFirstAction'));
  // A record's one correction doesn't count on the free plan (the registry's billing.js); a
  // correction of a correction, or of a received record, does: only those are checked first.
  const original = getRecord(originalId);
  if (original?.supersedes || original?.receivedFrom) {
    if (PAID_PLANS_ENABLED) await readPlan();
    const refusal = planGate(1, waitingHere());
    if (refusal) throw new CorrectionRefused(refusal);
  }
  // A record is corrected once. Whether another tab or device corrected it is known only from
  // the registry, so it is asked now, and a correction is made only when it answered: one made
  // from this browser's copy alone, offline, would be the second live correction of a record
  // corrected elsewhere meanwhile. A correction is permanent, so it waits for a connection.
  if (!(await savesSettledInTime())) throw new CorrectionRefused('app.sealed.correctNeedsConnection');
  if (!(await refresh({ resave: false }))) throw new CorrectionRefused('app.sealed.correctNeedsConnection');
  const before = getRecord(originalId);
  if (!before) return undefined;
  if (before.supersededBy) return correctedAlready(before, edits, reason);

  const { supersedesFor } = await import('veilcore-records');

  const nonce = newNonce();
  // A correction is a new record, so it names a key of its own, made now (never the
  // original's binding, which is about the original's key).
  const id = newRecordId();
  const { keyBinding } = bindingForSecret(ensureKeys(id).recordSecret);
  // The draft is not sealed yet, so it has no commitment. Typed loosely here for that
  // reason; the sealed record below has one.
  // Never the original's share choice (round 3, P2): what the correction publishes is the
  // holder's to choose again, so a grant the registry lists for the new id gets nothing.
  const draft = {
    ...before,
    ...edits,
    id,
    // New to VeilCore: built on no copy of it.
    rev: undefined,
    nonce,
    keyBinding,
    loggedAt: Date.now(),
    supersededBy: undefined,
    grant: undefined,
    grantToConfirm: undefined,
    sharedAttestations: undefined,
    // Its own secrets go in with its first save (round 4, F5), never the original's.
    secrets: undefined,
    // A correction of a copy of a lab's result (StrainRecord.copy) is the holder's own record, with
    // its own proof code: dated as theirs, never kept as a copy.
    copy: undefined,
  } as StrainRecord;

  const holder = await holderPartyId();
  const supersedes = supersedesFor(toEnvelope(before, holder), await sealEnvelope(draft, holder), reason, 'holder');

  const corrected: StrainRecord = {
    ...draft,
    recordFingerprint: await fingerprintRecord({ ...draft, nonce }),
    supersedes,
  };
  if (tooLargeToSave(corrected)) {
    forgetUnusedKeys(id);
    throw new Error(enT.t('app.sealed.tooLarge'));
  }

  // Awaited, not fire-and-forget: a correction only exists once the registry holds both
  // halves. If it refused either, put everything back as it was — locally and on the
  // registry — and say why, rather than showing a correction nobody can verify.
  // Neither is on the page before then, so nothing else sends one without the other.
  joinQueue();
  const linked: StrainRecord = { ...(getRecord(originalId) ?? before), supersededBy: corrected.id };
  const result = await saveRecords([corrected, linked], [originalId]);
  // Offline (the connection went after the registry was asked): never kept to send later,
  // where it could become a second correction of a record corrected elsewhere meanwhile.
  // Not sent again. The registry may have it all the same (a save whose
  // answer was lost): its keys stay, and trying again finds it there (correctedAlready).
  if (result.offline) {
    // Unsure until the registry is read: never saved before then (saveRecords), where its
    // copy here, without the link, could drop a link the registry holds.
    unsureNow().set(originalId, { correctionId: corrected.id, before, at: Date.now() });
    keepUnsure();
    notify();
    throw new CorrectionRefused('app.sealed.correctionConnectionLost');
  }
  const refusedHere = result.refused.filter((x) => x.id === '*' || x.id === corrected.id || x.id === originalId);
  if (refusedHere.length || result.held?.length) {
    // The registry may have taken one half: a correction it stored is deleted before its
    // keys go (L7), so no orphan correction is left behind.
    if (result.accepted?.includes(corrected.id)) {
      const del = await deleteRecords([corrected.id]);
      if ('error' in del || !del.removed.includes(corrected.id)) {
        await hydrate();
        throw new Error(enT.t('app.sealed.correctionLeft', { id: corrected.id }));
      }
    }
    // Read again: a link to a correction that isn't there goes (relinkCorrections), and is saved so.
    const answered = await refresh({ resave: false });
    await saveAll();
    // The keys made for the correction above go only when nothing is sealed under them. After an
    // error answer the registry may have stored it all the same (maybeStored): they stay.
    if (!refusedHere.some((x) => x.maybeStored)) forgetUnusedKeys(id);
    // Another tab or device saved a correction of this record first: the registry refuses this
    // one ("already-corrected", one correction per record) and the record's new link to it
    // ("supersededby-locked", a link it holds is kept for good), both in the one save. Read
    // again above, so the record points to the correction the registry holds; said as that,
    // with the way to the latest version.
    if (
      refusedHere.some(
        (x) => x.words === 'app.sealed.alreadyCorrected' || x.words === 'app.sealed.refuse.supersededByLocked',
      )
    ) {
      const now = getRecord(originalId);
      if (answered && now?.supersededBy) return correctedAlready(now, edits, reason);
      throw new CorrectionRefused('app.sealed.alreadyCorrected', answered ? latestVersionOf(originalId) : undefined);
    }
    // The registry holds a correction of this record all the same (read again above, and linked
    // there: relinkCorrections). Never said as one that didn't arrive.
    const now = getRecord(originalId);
    if (answered && now?.supersededBy) return correctedAlready(now, edits, reason);
    // The record half was refused (another tab or device saved a change to it meanwhile:
    // "older-copy"), so the correction half wasn't kept either ("record-refused", or deleted
    // above). Nothing was changed; the record is shown as it is now, to correct again.
    if (
      refusedHere.some(
        (x) =>
          x.words === 'app.sealed.refuse.recordRefused' ||
          (x.id === originalId && x.words === 'app.sealed.refuse.olderCopy'),
      )
    )
      throw new CorrectionRefused('app.sealed.correctionNotStored');
    throw new Error(`The registry refused this correction, so nothing was changed. ${describeRefusals(refusedHere)}`);
  }
  const stored: StrainRecord = { ...corrected, rev: result.revs?.[corrected.id] };
  noteKnown([stored]);
  records = records.some((r) => r.id === stored.id) ? records : [stored, ...records];
  notify();
  reportSave('records', result);
  if (!result.ok) await hydrate();
  return getRecord(stored.id) ?? stored;
};
