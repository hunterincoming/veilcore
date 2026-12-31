// Server-backed Store, and the one place records and licences cross to VeilCore's registry.
//
// Sealed records (CONTRACT.md): every row is sealed here before a save and opened here
// after a load, with this browser's vault key (vault.ts), which never leaves it. The
// registry keeps a record's public fields in the clear (its name, profile, fingerprints,
// supersede links and what the registry itself writes on a claim) and everything else
// only as ciphertext. A licence is only its id and ciphertext. Genetics and DNA report
// files never leave the browser at all.
//
// On load each row is one of:
//   open    sealed, and this browser's key opens it;
//   legacy  saved in plain text before sealing; records.ts saves it again, sealed;
//   locked  sealed with a key this browser doesn't have (or emptied by the registry's
//           purge): shown as locked, never sent back by a save;
//   stub    what a claim leaves for its recipient before their browser seals it;
//   dating  only the record's proof code, sent the moment it was sealed (dating first,
//           CONTRACT.md #38): the record is the copy this browser keeps until its locked
//           copy can be saved (a checked backup), and it is in the next batch already.
//           For a record kept on this device only (docs/device-only-records.md) this is
//           where it stays: its locked copy is never made or sent.
//
// The registry no longer checks a record's fingerprint against its contents (it can't
// read them), so the browser does: each opened record is fingerprinted again
// (commitment.ts), the result kept beside it (integrityOf), and a record whose contents
// don't match its fingerprint is never sent.
//
// Round 2 (CONTRACT.md #16, #20, #21, #23):
//   - `attestation` is read from the registry (it writes it on a claim) and never sent;
//   - each sealed payload carries `rev`, one more on every change. This browser keeps the
//     highest `rev` it has seen per row; a lower one from the registry is an older copy and
//     never replaces the newer one (state 'older'), nor is it sent back;
//   - a row whose padded plaintext is over 256 KiB is refused here, before it is sent;
//   - rows saved in plain text before sealing are sealed only once the vault key is in a
//     backup the app has checked; until then a save leaves them as they are;
//   - a vault key is made only inside the tab lock, after asking the registry afresh whether
//     any row is sealed already, and only if this browser can keep it. A registry that can't
//     answer is "unknown", never "none".
//
// Round 3 (the third attack review):
//   - nothing is sealed and sent under a key until that key is in a backup the app has
//     checked (L1): a key that died before its first backup used to own the holder's rows
//     for good. A save before then sends nothing and says which rows it held (`held`);
//     records.ts keeps them in this browser until the backup is checked;
//   - only rows whose contents changed are sent (L2): re-sending the whole set put stale
//     copies over newer ones. An older copy from the registry is kept, so the holder can
//     choose to use it (takeOlderCopy), instead of being hidden for good;
//   - a changed agreement saved before sealing is refused like a record (L3), not dropped;
//   - an agreement the purge emptied is locked by `contentsRemoved` (L5);
//   - a row that opens with this browser's key marks the key in use (L13);
//   - from a claim's stub only the registry's own fields are kept, and from any row saved
//     before sealing the fields that only ever live sealed are dropped (P1, P2): a server
//     could otherwise hand the lab its own lock for lab reports, or a grant as the holder's;
//   - the high-water marks go in the backup (P4: revMarks, raiseRevMarks).
//
// Round 4 (the fourth attack review):
//   - agreements carry the public `rev` too, and an "older copy" refusal from the registry is
//     handled for them exactly as for records (F1): two tabs or devices used to replace each
//     other's changes to an agreement, a revocation included, without a word;
//   - a row this browser has ever seen sealed (its id has a high-water mark, kept in the
//     backup) is never taken in plain-text, stub or emptied form (F2): the server could send
//     an old copy from before locking, and this browser took it as current and locked the old
//     contents again over the newer ones. It is shown as an older copy, never converted.
//
// Round 5 (CONTRACT.md #28): the record's name is sealed too. A row saved before carries it in
// the clear beside its box (and its box doesn't have it): it is taken from there, and the row
// is saved again at once, with the name inside the box and none in the clear (nameInClear).
//
// Every request carries the holder key, and the server returns only that holder's rows.
// SPDX-License-Identifier: Apache-2.0

import { inTime } from './in-time';
import type { Store, SaveRefusal, SaveResult } from './store';
import { holderKey, holderKeyIfAny } from './holder';
import { KEY_CHANGED_CODE, ON_HOLD_CODE, clearOnHold, noteKeyChanged, noteOnHold } from './key-changed';
import { hasAllOf } from './kept-copy';
import { enT } from '../i18n/translate';
import { readJson, isObject, isString } from './json';
import { nameCodeOf } from './verify-link';
import { fingerprintRecord, type CommittedRecordInput } from './commitment';
import { withTabLock } from './tab-lock';
import { keptOnDeviceOnly, namesDeviceOnly, neverSend } from './outbox';
import {
  canStoreVault,
  isSealedRow,
  markVaultSealed,
  mintVault,
  noteSealedRowsSeen,
  openRow,
  sealRow,
  sealedSizeOf,
  SEALED_MAX_BYTES,
  stableStringify,
  vaultKeyIfAny,
  vaultMadeAt,
  vaultNeedsBackup,
  type RowKind,
} from './vault';

const BASE = import.meta.env.VITE_API_BASE ?? '';

/** Collection keys map to REST paths. */
const kindFor = (key: string): RowKind => (key.includes('license') ? 'licenses' : 'records');
const pathFor = (key: string): string => `/api/${kindFor(key)}`;

// ---- the wire shape of a record row (CONTRACT.md #4) ---------------------------------------

/**
 * Fields a record row carries in the clear, as this browser sends it. Everything else is
 * sealed, the record's name included (round 5, CONTRACT.md #28: the registry refuses a save
 * that carries `strainName` in the clear).
 */
const PUBLIC_FIELDS = [
  'id',
  'profile',
  'recordFingerprint',
  'keyBinding',
  'supersededBy',
  'receivedFrom',
  'receivedFromCommitment',
  'receivedAt',
  'transferId',
] as const;
/**
 * Fields only the registry writes (CONTRACT.md #16): read from a loaded row, never sent and
 * never sealed. An old record could carry a holder-typed `attestation.lab`; sending the
 * stored copy back kept it readable.
 */
const REGISTRY_FIELDS = ['attestation'] as const;
const READ_FIELDS = [...PUBLIC_FIELDS, ...REGISTRY_FIELDS] as const;
const PUBLIC = new Set<string>(READ_FIELDS);

/** Fields only a plaintext (pre-sealing) row has: a row with any of them is legacy. */
const PRIVATE_MARKERS = [
  'nonce',
  'bredBy',
  'dateCreated',
  'notes',
  'loggedAt',
  'parents',
  'breedingMethod',
  'taxon',
  'animal',
  'photoFingerprints',
  'refId',
  'dnaFingerprint',
  'dnaFileName',
  'licenseIds',
  'quantity',
  'deliveryNote',
];

/**
 * Fields that only ever live inside this browser's sealed copy of a record: the holder's
 * share choice and the question about one, the names given to recipients, where the lab
 * report lock came from, each delivery's offer key (CONTRACT.md #27) and the record's own
 * secrets (round 4, F5: record-keys.ts sealedSecretsOf). A row the registry
 * holds in plain text (saved before sealing) or a claim's stub never legitimately has them,
 * so any it carries are the server's, and dropped (round 3, P1 and P2): an offer key from
 * the server would have the lab seal its arrival details with a key the server knows.
 */
const SEALED_ONLY = [
  'grant',
  'grantToConfirm',
  'sharedAttestations',
  'sentTo',
  'resultLockFrom',
  'offerKeys',
  'sampleNumbers',
  'secrets',
  'senderName',
  'agreementsLeftOut',
] as const;
/**
 * A record saved before sealing is the server's row: its lock for lab reports could be the
 * server's own (round 3, P1). Not taken: the lab's lock comes from the lab code it pasted
 * (kept in this browser and its backup) or from the sender's sealed offer.
 */
const NOT_FROM_SERVER_ROWS = [...SEALED_ONLY, 'resultLock'] as const;
/**
 * What a claim's stub may carry (CONTRACT.md #8): the registry's own fields, nothing else (P1).
 * A stub written before round 5 has the sender's name; since then the name comes only from
 * the sealed offer (records.ts receivedFields).
 */
const STUB_FIELDS = [
  'id',
  'strainName',
  'profile',
  'receivedFrom',
  'receivedFromCommitment',
  'receivedAt',
  'transferId',
] as const;
/**
 * Fields kept only in this browser (records.ts) that a save of a record saved before sealing
 * can carry without being a change to it: the name given to a recipient while the record
 * waits for the backup (L11), the delivery's offer key (CONTRACT.md #27), the sample number it
 * went out under, and the record's secrets (round 4, F5).
 */
const LOCAL_ONLY = ['sentTo', 'offerKeys', 'sampleNumbers', 'secrets'] as const;
const withoutKeys = (r: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r)) if (!keys.includes(k)) out[k] = v;
  return out;
};

/**
 * A copy of a lab's signed result the lab keeps (records.ts StrainRecord.copy): its proof code is
 * the lab's on VeilCore, so the copy carries it inside its sealed part only. It is kept out of the
 * clear, out of a name code and away from dating, so the first-holder rule is untouched. Only a
 * record with a lab's signature is taken as a copy, and only the `copy` mark inside the sealed
 * part says so, which only this holder's vault key can write: the registry can't make a row a
 * copy, or stop it being one.
 */
const isCopy = (r: Record<string, unknown>): boolean =>
  r.copy === true && typeof r.labSignature === 'object' && r.labSignature !== null;

/** A record's sealed part: every field but the public ones, the full `supersedes` included; a copy's proof code too. */
export const privatePart = (r: Record<string, unknown>): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  const copy = isCopy(r);
  for (const [k, v] of Object.entries(r))
    if ((!PUBLIC.has(k) || (copy && k === 'recordFingerprint')) && k !== 'sealed' && k !== 'rev' && v !== undefined)
      out[k] = v;
  return out;
};

/** A licence's sealed part: everything but its id (CONTRACT.md #5). */
const licensePart = (r: Record<string, unknown>): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r))
    if (k !== 'id' && k !== 'sealed' && k !== 'rev' && v !== undefined) out[k] = v;
  return out;
};

/**
 * What a record gains between being made and being saved: its keys (records.ts withSealedSecrets) and
 * its name's salt. Counted from the start, or a record that just fits when it is made is too large
 * at its first save, when nobody can shorten it any more.
 */
const ADDED_AT_SAVE = {
  secrets: { recordSecret: '0'.repeat(64), recoverySecret: '0'.repeat(64), createdAt: 1_000_000_000_000 },
  nameSalt: '0'.repeat(64),
};

/**
 * The padded size of a record's sealed plaintext (CONTRACT.md #21), as a save would seal
 * it. The forms use it to say so before anything typed is lost.
 */
export const recordSealedBytes = (r: Record<string, unknown>): number =>
  sealedSizeOf({ ...ADDED_AT_SAVE, ...privatePart(r), rev: Number.MAX_SAFE_INTEGER });
export { SEALED_MAX_BYTES };

/** A record's clear part: the public fields, and of `supersedes` only the pointer and public facts. */
export const publicPart = (r: Record<string, unknown>): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  const copy = isCopy(r);
  for (const k of PUBLIC_FIELDS) if (r[k] !== undefined && !(copy && k === 'recordFingerprint')) out[k] = r[k];
  const s = r.supersedes;
  if (isObject(s)) {
    out.supersedes = {
      recordId: s.recordId,
      ...(s.changedFields !== undefined ? { changedFields: s.changedFields } : {}),
      ...(s.effectiveAt !== undefined ? { effectiveAt: s.effectiveAt } : {}),
    };
  }
  return out;
};

/**
 * A record's public name code (round 6, CONTRACT.md #33): { nameCode } when the record has a
 * name, a proof code and a name salt; {} otherwise.
 */
const nameCodeField = (r: Record<string, unknown>): { nameCode?: string } => {
  const code =
    !isCopy(r) && isString(r.strainName) && isString(r.recordFingerprint) && isString(r.nameSalt)
      ? nameCodeOf(r.strainName, r.recordFingerprint, r.nameSalt)
      : undefined;
  return code ? { nameCode: code } : {};
};

/**
 * A row sealed before round 5: its name is in the clear beside the box, and not in the box
 * (CONTRACT.md #28). The name is taken from the row, and the row is saved again.
 */
const nameOnlyInClear = (row: Record<string, unknown>, sealed: Record<string, unknown>): boolean =>
  !isString(sealed.strainName) && isString(row.strainName);

/** The record a row stands for, once opened: the sealed fields, with the registry's public ones on top. */
const merged = (row: Record<string, unknown>, sealed: Record<string, unknown>): Record<string, unknown> => {
  const out: Record<string, unknown> = { ...sealed };
  // A copy's proof code is the sealed one, whatever the row says (isCopy).
  const copy = isCopy(sealed);
  for (const k of READ_FIELDS) {
    if (copy && k === 'recordFingerprint') continue;
    if (row[k] !== undefined) out[k] = row[k];
    else if (k !== 'id') delete out[k];
  }
  // The name is the box's (round 5); a row sealed before has it only in the clear.
  if (nameOnlyInClear(row, sealed)) out.strainName = row.strainName;
  // The full correction (reason, severity) is in the sealed part; the row has only the pointer.
  if (sealed.supersedes === undefined && row.supersedes !== undefined) out.supersedes = row.supersedes;
  return out;
};

// ---- what the last load found -----------------------------------------------------------

/**
 * 'dating': the registry holds only the record's proof code, sent the moment it was sealed
 * (dating first, CONTRACT.md #38); its locked copy waits in this browser for a checked backup.
 */
export type RowState = 'open' | 'legacy' | 'locked' | 'stub' | 'older' | 'dating';
export type IntegrityCheck = 'match' | 'mismatch' | 'unsealed' | 'no-nonce';

/** A row this browser can't open: what the registry shows anyone, and nothing more. */
export type LockedRow = {
  readonly id: string;
  readonly strainName?: string;
  readonly profile?: string;
  /** The key it was sealed with, by id. Absent for a row the registry's purge emptied. */
  readonly kid?: string;
  /** Its public fingerprint, when the registry gives one (an import may put the contents back, L4). */
  readonly recordFingerprint?: string;
  /**
   * When the vault key it was sealed with was made, when this browser made it (vault.ts
   * vaultMadeAt): any backup saved after it holds that key. A received or corrected date
   * says nothing about the key, so none is used.
   */
  readonly since?: number;
  /**
   * The registry sent an older copy of this row than this browser has seen (CONTRACT.md #20).
   * Not shown as the record and never sent back; this browser has no newer copy to show.
   */
  readonly older?: true;
  /**
   * The older copy is from before the row was locked: plain text, a claim's stub or emptied
   * by the purge, for a row this browser has seen sealed (round 4, F2). It is never used,
   * converted or locked again; the holder can only delete it.
   */
  readonly beforeLocking?: true;
};

export type LoadNotice = {
  /** The registry sent only part of the set and the rest could not be fetched. */
  readonly truncated: boolean;
  /** Rows that came back but could not be read at all, so aren't shown. */
  readonly unreadable: number;
  /** Rows the registry sent an older copy of, where this browser kept its newer copy. */
  readonly olderKept?: number;
  /**
   * Sealed records whose public `rev` (the number the registry checks, round 3 L2) is not the
   * one locked inside them: the server's number was changed. This browser goes by the sealed
   * one and saves them again, so the two agree.
   */
  readonly revMismatch?: number;
  /**
   * Sealed records saved before round 5, whose name is still in the clear on the registry
   * (CONTRACT.md #28). This browser saves them again at once, with the name inside the box.
   */
  readonly nameInClear?: number;
};

type Loaded = {
  holder: string;
  states: Map<string, RowState>;
  locked: LockedRow[];
  /** Whether any row the registry holds for this holder in this collection is sealed. */
  anySealed: boolean;
  notice: LoadNotice;
  /** Each plain-text row as it loaded, so a save can tell one this browser changed. */
  legacy: Map<string, string>;
  /** Locked rows an import put the holder's own contents back into (L4): sent by the next save. */
  replace: Set<string>;
};

const loaded = new Map<RowKind, Loaded>();
/** The registry's older copy of each row it sent one of, opened (L2): the holder may choose to use it. */
const olderCopies = new Map<string, { value: Record<string, unknown>; rev: number }>();
const integrity = new Map<string, IntegrityCheck>();
/** Integrity worked out for a record object, so a save of an unchanged set doesn't redo it. */
const checkedObjects = new WeakMap<object, IntegrityCheck>();
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

/** Called after every load (records.ts copies the locked rows and the notice for the UI). */
export const onSealedStateChange = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const current = (kind: RowKind): Loaded | undefined => {
  const l = loaded.get(kind);
  return l && l.holder === holderKeyIfAny() ? l : undefined;
};

export const rowStateOf = (key: string, id: string): RowState | undefined => current(kindFor(key))?.states.get(id);
/** Whether this browser has read the registry's rows of this kind for the current holder key. */
export const registryReadFor = (key: string): boolean => current(kindFor(key)) !== undefined;
/**
 * Whether VeilCore holds this row's contents. Not when it holds the proof code alone ('dating'):
 * then the only copy of the record, its nonce included, is the one kept in this browser.
 */
export const registryHasContents = (key: string, id: string): boolean => {
  const s = rowStateOf(key, id);
  return s !== undefined && s !== 'dating';
};
export const lockedRowsOf = (key: string): readonly LockedRow[] => current(kindFor(key))?.locked ?? [];
export const loadNoticeOf = (key: string): LoadNotice =>
  current(kindFor(key))?.notice ?? { truncated: false, unreadable: 0 };
/** Whether this browser has seen any sealed row of this holder's (open or locked) this session. */
export const hasSealedRows = (): boolean => [...loaded.keys()].some((k) => current(k)?.anySealed);

/** The record's fingerprint check, as worked out in this browser when it was loaded or saved. */
export const integrityOf = (id: string): IntegrityCheck | undefined => integrity.get(id);

/** Recompute a record's fingerprint from its fields and compare. Never throws. */
export const checkRecordIntegrity = async (r: Record<string, unknown>): Promise<IntegrityCheck> => {
  const hit = checkedObjects.get(r);
  if (hit) return hit;
  let out: IntegrityCheck;
  if (!isString(r.recordFingerprint) || !r.recordFingerprint) out = 'unsealed';
  else if (!isString(r.nonce) || !r.nonce) out = 'no-nonce';
  else {
    try {
      out =
        (await fingerprintRecord(r as unknown as CommittedRecordInput)) === r.recordFingerprint ? 'match' : 'mismatch';
    } catch {
      out = 'mismatch'; // a field the fingerprint can't be made from (a malformed animal record)
    }
  }
  checkedObjects.set(r, out);
  return out;
};

/** Forget what the last load found (this browser stopped using the holder key). */
export const clearSealedState = (): void => {
  loaded.clear();
  integrity.clear();
  lastSealed.clear();
  publicRevs.clear();
  sentHere.clear();
  takenHere.clear();
  replaceAbove.clear();
  marksAtLoad.clear();
  unanswered.clear();
  olderCopies.clear();
  datedHere.clear();
  datingPrints.clear();
  lastFull.clear();
  unchangedLast.clear();
  noteSealedRowsSeen(false);
  changed();
};

/** The next save of this row replaces the registry's copy: above the mark and the rev it showed at the last load. */
const goAbove = (kind: RowKind, id: string): void => {
  const rk = revKey(kind, id);
  replaceAbove.set(rk, Math.max(marksAtLoad.get(kind)?.[rk] ?? 0, publicRevs.get(rk) ?? 0));
};

/** Ids the registry sent an older copy of on the last load (CONTRACT.md #20). */
export const olderRowsOf = (key: string): readonly string[] =>
  (current(kindFor(key))?.locked ?? []).filter((l) => l.older).map((l) => l.id);

/**
 * This browser still has the newer copy of a row the registry sent an older copy of: keep
 * it, and send it again with the next save (records.ts hydrate). The registry's older copy
 * is never shown.
 */
export const keepNewerCopy = (key: string, id: string): void => {
  const kind = kindFor(key);
  const l = current(kind);
  if (!l || l.states.get(id) !== 'older') return;
  l.states.set(id, 'open');
  l.locked = l.locked.filter((r) => r.id !== id);
  l.notice = { ...l.notice, olderKept: (l.notice.olderKept ?? 0) + 1 };
  // Only changed rows are sent (L2): forget what was last sealed, so the newer copy goes again.
  lastSealed.delete(revKey(kind, id));
  goAbove(kind, id);
  olderCopies.delete(revKey(kind, id));
  changed();
};

/** The registry's older copy of a row, opened, when it sent one this browser has no newer copy of. */
export const olderCopyOf = (key: string, id: string): Record<string, unknown> | undefined =>
  current(kindFor(key))?.states.get(id) === 'older' ? olderCopies.get(revKey(kindFor(key), id))?.value : undefined;

/**
 * "Use this copy" (L2): the holder takes the registry's older copy as the record. The
 * high-water mark goes back to that copy's rev, so it is shown again in this browser and the
 * next change to it is saved one rev above it. Returns the row, or undefined when there is no
 * older copy of it.
 */
export const takeOlderCopy = (key: string, id: string): Record<string, unknown> | undefined => {
  const kind = kindFor(key);
  const l = current(kind);
  const copy = olderCopies.get(revKey(kind, id));
  if (!l || l.states.get(id) !== 'older' || !copy) return undefined;
  setRev(kind, id, copy.rev);
  goAbove(kind, id);
  lastSealed.delete(revKey(kind, id));
  olderCopies.delete(revKey(kind, id));
  l.states.set(id, 'open');
  l.locked = l.locked.filter((r) => r.id !== id);
  changed();
  return kind === 'records' ? { ...copy.value, rev: copy.rev } : copy.value;
};

/**
 * An import puts the holder's own contents back into a locked or emptied row (L4): only when
 * the file's fingerprint is the row's public one. The next save sends it; the registry still
 * decides whether to take it.
 */
export const allowReplace = (key: string, id: string, recordFingerprint: string): boolean => {
  const kind = kindFor(key);
  const l = current(kind);
  const row = l?.locked.find((r) => r.id === id);
  if (!l || !row || row.older || !row.recordFingerprint || row.recordFingerprint !== recordFingerprint) return false;
  l.replace.add(id);
  goAbove(kind, id);
  lastSealed.delete(revKey(kind, id));
  return true;
};

/**
 * Whether the registry holds exactly this row now, as this browser last opened or saved it:
 * a copy kept in this browser (records.ts) that matches needs keeping no longer.
 */
export const isStoredAsIs = async (key: string, item: Record<string, unknown>): Promise<boolean> => {
  const kind = kindFor(key);
  if (!isString(item.id) || current(kind)?.states.get(item.id) !== 'open') return false;
  const prev = lastSealed.get(revKey(kind, item.id));
  return !!prev && !sentSince(revKey(kind, item.id), prev.rev) && prev.hash === (await contentHash(kind, item));
};

// ---- rev: the high-water mark (CONTRACT.md #20) -------------------------------------------

const REV_STORAGE_KEY = 'veilcore.rev.v1';
const revKey = (kind: RowKind, id: string) => `${kind}:${id}`;

const readRevs = (): Record<string, number> => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(REV_STORAGE_KEY) ?? '{}');
    return isObject(v)
      ? (Object.fromEntries(
          Object.entries(v).filter((e) => typeof e[1] === 'number' && Number.isSafeInteger(e[1])),
        ) as Record<string, number>)
      : {};
  } catch {
    return {};
  }
};

/** Raise the high-water marks; never lowers one. */
const raiseRevs = (seen: readonly (readonly [RowKind, string, number])[]): void => {
  if (seen.length === 0) return;
  const revs = readRevs();
  let changedAny = false;
  for (const [kind, id, rev] of seen) {
    // A mark of 0 is kept too (a row sealed before revs): it says this browser has seen the
    // row sealed, so a plain-text copy of it is never taken again (round 4, F2).
    if ((revs[revKey(kind, id)] ?? -1) < rev) {
      revs[revKey(kind, id)] = rev;
      changedAny = true;
    }
  }
  if (!changedAny) return;
  try {
    localStorage.setItem(REV_STORAGE_KEY, JSON.stringify(revs));
  } catch {
    /* a browser that keeps nothing has no mark to keep: each load starts afresh */
  }
};

/** Set one mark to exactly this rev, lower or higher ("Use this copy", L2). */
const setRev = (kind: RowKind, id: string, rev: number): void => {
  const revs = readRevs();
  revs[revKey(kind, id)] = rev;
  try {
    localStorage.setItem(REV_STORAGE_KEY, JSON.stringify(revs));
  } catch {
    /* nothing kept */
  }
};

/**
 * Every high-water mark this browser keeps, for the backup file (round 3, P4). A row with a
 * mark is one this browser has seen sealed (round 4, F2), so the list also keeps a restored
 * browser from taking a plain-text copy of it.
 */
export const revMarks = (): Record<string, number> => readRevs();

/**
 * Take the high-water marks from a backup file (P4): each only raises a mark here, never
 * lowers one. Without them a restored browser took any older copy the registry served as
 * current. Returns how many marks were raised.
 */
export const raiseRevMarks = (marks: unknown): number => {
  if (!isObject(marks)) return 0;
  const here = readRevs();
  const seen: [RowKind, string, number][] = [];
  for (const [k, v] of Object.entries(marks)) {
    const m = /^(records|licenses):(.+)$/.exec(k);
    if (!m || typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0) continue;
    if ((here[k] ?? -1) < v) seen.push([m[1] as RowKind, m[2], v]);
  }
  raiseRevs(seen);
  return seen.length;
};

/** The `rev` a sealed payload carries; 0 for one sealed before revs. */
const revOf = (v: unknown): number => (typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : 0);

/**
 * A row's contents as the registry holds them, hashed: for a record its sealed part and its
 * clear part both (a correction changes only the original's `supersededBy`, which is clear),
 * for a licence its sealed part. What "changed" means for a save (round 3, L2).
 */
const contentHash = (kind: RowKind, item: Record<string, unknown>): Promise<string> =>
  hashOf(kind === 'records' ? { sealed: privatePart(item), clear: publicPart(item) } : licensePart(item));

/** What each row was last sealed (or opened) as here: its contents' hash and its rev. */
const lastSealed = new Map<string, { hash: string; rev: number }>();
/**
 * The public `rev` the registry holds for each record (round 3, L2: it refuses a save below
 * it), as last loaded or refused here. A save goes above it, so a number the server changed
 * can't keep a holder's saves refused for good.
 */
const publicRevs = new Map<string, number>();
/**
 * What this page put on the wire for each row, whatever the answer: a save whose answer was lost,
 * or one still on its way, may already be stored. A registry copy that opens to one of them is
 * this page's own, never "a newer copy" (round 3, L2). The same rev can be here more than once: a
 * save that failed takes no number (baseOf).
 */
type Sent = { readonly rev: number; readonly hash: string; readonly item: Record<string, unknown> };
const sentHere = new Map<string, Sent[]>();
const noteSent = (rk: string, rev: number, hash: string, item: Record<string, unknown>): void => {
  const were = (sentHere.get(rk) ?? []).filter((s) => s.rev !== rev || s.hash !== hash);
  sentHere.set(rk, [...were.slice(-31), { rev, hash, item }]);
};
/** What the registry took from this page for each row, by rev: a copy that has it all is built on it. */
const takenHere = new Map<string, Map<number, Record<string, unknown>>>();
const noteTaken = (kind: RowKind, id: string, rev: number, item: Record<string, unknown>): void => {
  const rk = revKey(kind, id);
  // The latest few: a copy changed here meanwhile is at most a few saves behind.
  takenHere.set(rk, new Map([...(takenHere.get(rk) ?? []), [rev, item] as const].slice(-8)));
};
/**
 * A row the holder's copy here is to replace although it wasn't built on the registry's (an older
 * copy the registry sent, a locked row put back from a file): its save goes above this rev.
 */
const replaceAbove = new Map<string, number>();
/** The marks as they were just before the last read of the registry was asked for. */
const marksAtLoad = new Map<RowKind, Record<string, number>>();

/**
 * The rev of the registry's copy this one was built on: 0 for a record it never had. A save is
 * always one above it, whatever was tried and failed since. The registry refuses a rev it already
 * holds, so a copy built on anything but its newest is refused, never taken over the newer one. (The
 * number used to go up with every try, so an older copy that had failed a few times outranked a
 * newer one another tab had saved.)
 *
 * A record carries it as `rev` (records.ts StrainRecord.rev): set by the load, kept through every
 * change made here, raised when the registry takes a save. Agreements don't: the rev last opened or
 * taken on this page stands for it.
 */
const baseOf = (kind: RowKind, id: string, item: Record<string, unknown>): number => {
  const rk = revKey(kind, id);
  const known = kind === 'records' ? revIfAny(item.rev) : lastSealed.get(rk)?.rev;
  // Not at the registry when it was last read, though this browser has seen it saved (a registry
  // put back from an old copy): above what was seen then, or it would look like an older copy.
  const gone = current(kind)?.states.get(id) === undefined ? marksAtLoad.get(kind)?.[rk] : undefined;
  let base = Math.max(known ?? gone ?? 0, replaceAbove.get(rk) ?? 0);
  // Saves of this page since taken, which this copy has all of (it was changed further before the
  // answer came).
  for (;;) {
    const next = takenHere.get(rk)?.get(base + 1);
    if (!next || (kind === 'records' && !hasAllOf(item, next))) return base;
    base++;
  }
};
const revIfAny = (v: unknown): number | undefined =>
  Number.isSafeInteger(v) && (v as number) >= 0 ? (v as number) : undefined;

/** Saves of each row on their way, so the next one is built on what this page is about to have saved. */
const onTheWay = new Map<string, Promise<unknown>>();
/** How long a save waits for an earlier one of the same row. Past it, it goes on: at worst it is refused as older. */
export const ROW_WAIT = { ms: 4_000 };
const earlierAnswered = async (rk: string): Promise<void> => {
  const p = onTheWay.get(rk);
  if (!p) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    p,
    new Promise<void>((r) => {
      timer = setTimeout(r, ROW_WAIT.ms);
    }),
  ]).finally(() => clearTimeout(timer));
};
/**
 * Revs of each row this page sent whose answer hasn't said the registry took them or refused
 * them: on their way, or lost (offline, an error, an answer that couldn't be read). Each may
 * end up stored, over the copy last saved here. While one above the last saved copy is out,
 * that copy says nothing about what the registry will hold, so a row is sent even when it
 * matches it: a holder who changed a record and changed it back before the first answer came
 * used to have the change-back skipped, and the registry kept the change.
 */
const unanswered = new Map<string, Set<number>>();
const sentSince = (rk: string, rev: number): boolean => [...(unanswered.get(rk) ?? [])].some((r) => r > rev);
const answered = (rk: string, rev: number): void => {
  const s = unanswered.get(rk);
  if (!s) return;
  s.delete(rev);
  // Nothing at or below the copy last saved here can land over it (the registry refuses lower revs).
  const saved = lastSealed.get(rk)?.rev ?? -1;
  for (const r of [...s]) if (r <= saved) s.delete(r);
  if (s.size === 0) unanswered.delete(rk);
};
/** The code the registry gives a row it refused as an older copy than the one it holds. */
export const OLDER_COPY = 'older-copy';
/**
 * The code the registry gives a second correction of a record it holds a correction of already
 * (veilcore-api corrections.js: one correction per holder and record, a unique index).
 */
export const ALREADY_CORRECTED_CODE = 'already-corrected';
/**
 * The code the registry gives a row that would remove or change a record's `supersededBy` it
 * holds already: a correction is permanent, so the link to it is too (veilcore-api, PR #8).
 */
export const SUPERSEDED_BY_LOCKED_CODE = 'supersededby-locked';
/**
 * The code the registry gives a correction it didn't store because the record it corrects,
 * in the same save, was refused: the two are kept together or not at all (veilcore-api PR #8).
 */
export const RECORD_REFUSED_CODE = 'record-refused';
/** The registry's refusal of an id its holder deleted (veilcore-api tombstones.js). */
export const DELETED_CODE = 'deleted';
/**
 * The registry's refusal of an id it keeps aside while a change of keys is being reversed
 * (veilcore-api holder-move.js holder_move_reserved, at most 30 days).
 */
export const RESERVED_CODE = 'reserved';
/** A live row whose correction link names a deleted id (veilcore-api tombstones.js). */
export const LINKS_DELETED_CODE = 'links-deleted';
const linkField = (f: unknown): 'supersedes' | 'supersededBy' | undefined =>
  f === 'supersedes' || f === 'supersededBy' ? f : undefined;

const hashOf = async (v: Record<string, unknown>): Promise<string> =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(stableStringify(v)) as unknown as BufferSource),
    ),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('');

// ---- reading -----------------------------------------------------------------------------

const PAGE = 100;
const MAX_PAGES = 500;

/** The rest of a cut whole-set read, a page at a time (the registry's ?limit=&cursor=). */
const fetchAllPages = async (kind: RowKind, k: string): Promise<unknown[] | null> => {
  const out: unknown[] = [];
  let cursor = '';
  for (let i = 0; i < MAX_PAGES; i++) {
    const res = await fetch(
      `${BASE}/api/${kind}?limit=${String(PAGE)}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
      { headers: { 'x-holder-key': k } },
    );
    if (!res.ok) return null;
    const body = await readJson(res);
    if (!isObject(body) || !Array.isArray(body[kind])) return null;
    out.push(...(body[kind] as unknown[]));
    if (!isString(body.nextCursor) || !body.nextCursor) return out;
    cursor = body.nextCursor;
  }
  return null;
};

// ---- reading only what changed (mobile data, mobile-data review 3 Dec 2026) ------------------
//
// The app reads the holder's whole set again while it is open (records.ts startRecordSync). For
// a few hundred records that is about 1 MB a read, which costs real money on prepaid mobile data.
// The registry answers each whole-set read with an HTTP entity tag (Express's default weak ETag:
// W/"<length in hex>-<first 27 characters of the base64 SHA-1 of the body>"), and answers
// 304 Not Modified, with no body, to a read that sends the same tag back in If-None-Match. Its
// CORS setup doesn't let a page read the ETag header, so this browser works the same tag out
// from the body it received. If the registry ever tags differently, the tags just never match
// and every read is a full one, as before: nothing can be taken as unchanged by mistake, since a
// 304 only ever comes from the registry itself comparing against what it holds now.

/** The tag the registry gave the last full answer, and that answer's rows, per collection and holder key. */
const lastFull = new Map<string, { readonly tag: string; readonly text: string }>();
/** Whether the last read of each collection found nothing changed since the one before. */
const unchangedLast = new Map<RowKind, boolean>();

/** Express's weak ETag for a response body (the `etag` package, `weak: true`). */
export const weakEtagOf = async (body: string): Promise<string> => {
  const bytes = new TextEncoder().encode(body);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', bytes));
  let bin = '';
  for (const b of digest) bin += String.fromCharCode(b);
  return `W/"${bytes.length.toString(16)}-${btoa(bin).slice(0, 27)}"`;
};

/**
 * True when the last read of this collection (records.ts RECORDS_KEY and the rest) found the
 * registry's set the same as on the read before: a 304, or the same body. records.ts reads less
 * often while nothing changes.
 */
export const lastLoadUnchanged = (key: string): boolean => unchangedLast.get(kindFor(key)) === true;

const hasAny = (row: Record<string, unknown>, keys: readonly string[]) => keys.some((k) => row[k] !== undefined);

/**
 * A plain-text row as it loaded, to tell whether this browser changed it. A record's name
 * kept for a recipient, or an offer key (LOCAL_ONLY), is not a change; an agreement saved before types existed
 * is a license agreement (licenses.ts reads it that way).
 */
const legacySnapshot = (kind: RowKind, row: Record<string, unknown>): string =>
  stableStringify(kind === 'records' ? withoutKeys(row, LOCAL_ONLY) : { type: 'license', ...row });

/**
 * A claim's stub as a record the app can show until its recipient seals it. Only the
 * registry's own fields are kept (round 3, P1): anything else a server put on it, a lock for
 * lab reports or a share choice above all, would be sealed into the recipient's record as
 * though the recipient had it from the sender.
 */
const stubRecord = (row: Record<string, unknown>): Record<string, unknown> => {
  const out: Record<string, unknown> = {
    // No name until the offer is opened (round 5: the stub has none).
    strainName: '',
    bredBy: '',
    dateCreated: '',
    notes: '',
    loggedAt: typeof row.receivedAt === 'number' ? row.receivedAt : 0,
  };
  for (const k of STUB_FIELDS) if (row[k] !== undefined) out[k] = row[k];
  return out;
};

export const apiStore: Store = {
  async load<T>(key: string, isValid: (v: unknown) => v is T): Promise<T[]> {
    // No key means this browser has never saved anything: nothing to load, and no
    // reason to mint an identifier and send it to the registry (attack round D).
    const k = holderKeyIfAny();
    if (!k) return [];
    const kind = kindFor(key);
    // A refusal (rate limit, server error) or no network is NOT an empty set: throw, so the
    // caller keeps what it shows instead of blanking the holder's records.
    // The last full answer's tag, sent back: the registry answers 304 and no body when its set
    // is the same (see weakEtagOf). Never for a set that came cut (truncated): its tag covers
    // only the first part. `Cache-Control: max-age=0` is sent with it because a browser that
    // sees a page set If-None-Match may otherwise add `Cache-Control: no-cache` itself (the Fetch
    // standard says to; Chrome does with its cache off), and the registry (Express's `fresh`)
    // never answers 304 to a request that says no-cache.
    const cacheKey = `${kind}:${k}`;
    const prev = lastFull.get(cacheKey);
    const marksBefore = readRevs();
    const res = await fetch(`${BASE}${pathFor(key)}`, {
      headers: prev
        ? { 'x-holder-key': k, 'If-None-Match': prev.tag, 'Cache-Control': 'max-age=0' }
        : { 'x-holder-key': k },
    });
    if (res.status === 410) {
      // Handed over to new keys on another device (hand-over.ts): said as such, never "an error".
      const body: unknown = await readJson(res).catch(() => undefined);
      if (isObject(body) && body.code === KEY_CHANGED_CODE) {
        noteKeyChanged();
        throw new Error(enT.t('app.handover.keyChanged'));
      }
    }
    if (res.status === 423) {
      const body: unknown = await readJson(res).catch(() => undefined);
      if (isObject(body) && body.code === ON_HOLD_CODE) {
        noteOnHold();
        throw new Error(enT.t('app.handover.heldHome'));
      }
    }
    let parsed: unknown;
    if (res.status === 304 && prev) {
      // Parsed afresh from the text kept, so nothing done to the last answer's rows carries over.
      parsed = JSON.parse(prev.text) as unknown;
      unchangedLast.set(kind, true);
    } else {
      if (!res.ok) throw new Error(`the registry answered ${String(res.status)}`);
      // A new set: the last one's text is let go before this one is read, so only one is held.
      lastFull.delete(cacheKey);
      const text = await res.text();
      try {
        parsed = JSON.parse(text) as unknown;
      } catch {
        throw new Error('unexpected response from the registry');
      }
      if (!Array.isArray(parsed)) throw new Error('unexpected response from the registry');
      const tag = await weakEtagOf(text).catch(() => undefined);
      unchangedLast.set(kind, prev !== undefined && tag === prev.tag);
      if (tag && res.headers.get('X-VeilCore-Truncated') !== 'true') lastFull.set(cacheKey, { tag, text });
      else lastFull.delete(cacheKey);
    }
    if (!Array.isArray(parsed)) throw new Error('unexpected response from the registry');
    let rows: unknown[] = parsed;
    // The whole-set read stops at about 4 MB and says so; the rest comes by paging. A set
    // the page can't finish is shown as far as it got, and the holder is told.
    let truncated = res.status !== 304 && res.headers.get('X-VeilCore-Truncated') === 'true';
    if (truncated) {
      const all = await fetchAllPages(kind, k).catch(() => null);
      if (all) {
        const have = new Set(rows.map((r) => (isObject(r) ? r.id : undefined)));
        rows = [...rows, ...all.filter((r) => !(isObject(r) && have.has(r.id)))];
        truncated = false;
      }
    }

    const states = new Map<string, RowState>();
    const locked: LockedRow[] = [];
    const legacy = new Map<string, string>();
    const revsSeen: [RowKind, string, number][] = [];
    // The marks from before the read was asked for: another tab can have saved a newer copy since,
    // and what the registry sent isn't an older one for that.
    const revs = marksBefore;
    const out: T[] = [];
    let unreadable = 0;
    let revMismatch = 0;
    let nameInClear = 0;
    let openedHere = false;
    const publicOf = (raw: Record<string, unknown>) => ({
      ...(isString(raw.strainName) ? { strainName: raw.strainName } : {}),
      ...(isString(raw.profile) ? { profile: raw.profile } : {}),
      ...(isString(raw.recordFingerprint) ? { recordFingerprint: raw.recordFingerprint } : {}),
    });
    for (const k of [...olderCopies.keys()]) if (k.startsWith(`${kind}:`)) olderCopies.delete(k);
    if (kind === 'records') datingPrints.clear();
    for (const raw of rows) {
      if (!isObject(raw) || !isString(raw.id)) {
        unreadable++;
        continue;
      }
      const id = raw.id;
      let value: Record<string, unknown>;
      let state: RowState;
      // A record kept on this device only (docs/device-only-records.md): the registry's row for
      // its id is only noted, as of this load. The proof code alone ('dating') is what should be
      // there; anything else is 'locked' here, which the record's page says (records.ts
      // deviceOnlyConflict). Nothing of the row is opened, shown, kept, or remembered past this
      // load (no rev mark, no older copy, no locked row to delete or put back), so the next
      // answer is judged on its own and a wrong one leaves nothing behind.
      if (kind === 'records' && keptOnDeviceOnly(id)) {
        const stub = raw.bodyPending === true && !isSealedRow(raw);
        states.set(id, stub ? 'dating' : 'locked');
        if (stub && isString(raw.recordFingerprint)) datingPrints.set(id, raw.recordFingerprint);
        continue;
      }
      // A row this browser has seen sealed (it has a high-water mark, from this browser or a
      // restored backup) is never taken in plain text, as a claim's stub or emptied (round 4,
      // F2): that is an older copy from before locking, which the server (or a database
      // restored from an old backup) sent in place of the sealed one. Taken as current, it
      // was locked again over the newer copy, losing what was added since. Shown as an older
      // copy, never converted, never sent back; it can only be deleted.
      if (!isSealedRow(raw) && revs[revKey(kind, id)] !== undefined) {
        states.set(id, 'older');
        locked.push({ id, ...publicOf(raw), older: true, beforeLocking: true });
        continue;
      }
      // Dated first (CONTRACT.md #38): only the proof code is there. The record itself is the
      // copy this browser keeps (outbox.ts), which records.ts puts back and saves once it can.
      if (kind === 'records' && raw.bodyPending === true && !isSealedRow(raw)) {
        states.set(id, 'dating');
        if (isString(raw.recordFingerprint)) datingPrints.set(id, raw.recordFingerprint);
        continue;
      }
      if (isSealedRow(raw)) {
        const shownRev = revIfAny(raw.rev);
        if (shownRev === undefined) publicRevs.delete(revKey(kind, id));
        else publicRevs.set(revKey(kind, id), shownRev);
        const opened = await openRow(kind, id, raw.sealed);
        if (!opened.ok) {
          states.set(id, 'locked');
          locked.push({
            id,
            ...publicOf(raw),
            ...(opened.kid ? { kid: opened.kid } : {}),
            ...(opened.kid && vaultMadeAt(opened.kid) !== undefined ? { since: vaultMadeAt(opened.kid) } : {}),
          });
          // Seen sealed (round 4, F2): a plain-text copy of it is never taken later.
          revsSeen.push([kind, id, 0]);
          continue;
        }
        openedHere = true;
        const { rev: sealedRev, ...inner } = opened.value;
        const rev = revOf(sealedRev);
        const asOpened = kind === 'records' ? merged(raw, inner) : { ...inner, id };
        // An older copy than this browser has seen: not shown as the record, never sent
        // back; kept so the holder can choose to use it (L2).
        if (rev < (revs[revKey(kind, id)] ?? 0)) {
          states.set(id, 'older');
          olderCopies.set(revKey(kind, id), { value: asOpened, rev });
          locked.push({ id, ...publicOf(raw), older: true });
          continue;
        }
        value = kind === 'records' ? { ...asOpened, rev: Math.max(rev, revIfAny(raw.rev) ?? 0) } : asOpened;
        // The public `rev` the registry checks saves against must be the one sealed inside the
        // row (round 3, L2). One that isn't was changed on the server: the sealed one is what
        // counts, and the row is saved again (it isn't marked as saved here), above both.
        // Records and, since round 4 (F1), agreements.
        const publicRev = raw.rev !== undefined && raw.rev !== null ? raw.rev : undefined;
        // A name still in the clear (round 5): saved again, so it goes inside the box and the
        // registry drops the clear copy.
        const nameMoves = kind === 'records' && nameOnlyInClear(raw, inner);
        if (nameMoves) nameInClear++;
        if (publicRev !== undefined && publicRev !== rev) {
          revMismatch++;
          lastSealed.delete(revKey(kind, id));
        } else if (nameMoves) {
          lastSealed.delete(revKey(kind, id));
        } else {
          lastSealed.set(revKey(kind, id), {
            hash: await contentHash(kind, value),
            rev,
          });
        }
        revsSeen.push([kind, id, rev]);
        state = 'open';
      } else if (kind === 'licenses') {
        if (raw.contentsRemoved === true || Object.keys(raw).length <= 1) {
          // Emptied by the registry's purge ({ id, contentsRemoved: true }): nothing left to
          // open (L5: it used to load as an agreement with no terms, and blank the page).
          states.set(id, 'locked');
          locked.push({ id });
          continue;
        }
        value = withoutKeys(raw, SEALED_ONLY);
        state = 'legacy';
        legacy.set(id, legacySnapshot(kind, value));
      } else if (raw.contentsRemoved !== true && hasAny(raw, PRIVATE_MARKERS)) {
        value = withoutKeys(raw, NOT_FROM_SERVER_ROWS);
        state = 'legacy';
        legacy.set(id, legacySnapshot(kind, value));
      } else if (raw.contentsRemoved === true || !isString(raw.transferId)) {
        // The purge left only the public fields: the contents are gone from the registry.
        states.set(id, 'locked');
        locked.push({ id, ...publicOf(raw) });
        continue;
      } else {
        value = stubRecord(raw);
        state = 'stub';
      }
      // "Kept on this device only" is this browser's word, never the registry's: a row it sent
      // doesn't carry the mark into the app (docs/device-only-records.md).
      if ('deviceOnly' in value) value = withoutKeys(value, ['deviceOnly']);
      // Malformed rows are counted, not silently dropped: one bad row should not blank a
      // holder's records, and the holder is told some could not be read.
      if (!isValid(value)) {
        unreadable++;
        continue;
      }
      states.set(id, state);
      if (kind === 'records' && state !== 'stub') integrity.set(id, await checkRecordIntegrity(value));
      out.push(value);
    }
    raiseRevs(revsSeen);
    marksAtLoad.set(kind, marksBefore);
    loaded.set(kind, {
      holder: k,
      states,
      locked,
      anySealed: rows.some(isSealedRow),
      notice: {
        truncated,
        unreadable,
        ...(revMismatch ? { revMismatch } : {}),
        ...(nameInClear ? { nameInClear } : {}),
      },
      legacy,
      replace: new Set(),
    });
    // A row the registry holds opened with this browser's key: the key is in use, whether or
    // not this browser heard the answer to the save that put it there (L13). A restore then
    // asks the registry before replacing it.
    if (openedHere) markVaultSealed();
    noteSealedRowsSeen(hasSealedRows());
    changed();
    return out;
  },

  /**
   * Seal and save, and report what the registry actually stored. The response used to be
   * thrown away, so an item the registry refused looked saved (attack round 11).
   *
   * With no vault key here, one is made first, and the key-making, the first seal and the
   * save run inside the tab lock (CONTRACT.md #23): two tabs opening at once used to make a
   * key each, and the registry kept one while this browser's storage kept the other.
   */
  async save<T>(key: string, value: T[]): Promise<SaveResult> {
    const k = holderKey();
    if (vaultKeyIfAny()) return sealAndSave(key, value, k);
    return withTabLock(VAULT_LOCK, async () => {
      const made = await makeVaultInLock(k);
      if (made !== 'have' && made !== 'made') return { ok: false, refused: [vaultRefusal(made)] };
      return sealAndSave(key, value, k);
    });
  },
};

/**
 * Saves of one kind are sealed one at a time, in the order they were started. A save's revs are
 * taken while it is sealed, after awaits (the integrity check, the content hash), and those
 * finish in any order: an earlier save of an older copy of a row could take a higher rev than a
 * later save of the newer copy, and the registry then kept the older copy (CONTRACT.md #20 works
 * the other way). A record's DNA pairing and its sealed secrets were lost that way when they
 * were saved just after the record was made. Only the sealing waits: the request and its answer
 * don't hold up the next save.
 */
const sealing = new Map<RowKind, Promise<unknown>>();
const inTurn = <T>(kind: RowKind, f: () => Promise<T>): Promise<T> => {
  const p = (sealing.get(kind) ?? Promise.resolve()).then(f);
  sealing.set(
    kind,
    p.catch(() => undefined),
  );
  return p;
};

type Sealed =
  | { readonly done: SaveResult }
  | {
      readonly wire: Record<string, unknown>[];
      readonly pending: { id: string; hash: string; rev: number; item: Record<string, unknown> }[];
      readonly refused: SaveRefusal[];
      readonly state: Loaded | undefined;
    };

const sealAndSave = async (key: string, value: readonly unknown[], k: string, again = false): Promise<SaveResult> => {
  const kind = kindFor(key);
  const sealed = await inTurn(kind, () => sealForSave(kind, value));
  if ('done' in sealed) return sealed.done;
  const result = await sent(kind, sealed, sendSealed(key, kind, k, sealed));
  // Refused only because an earlier save of this page's own is there, its answer lost, and this copy
  // has all of it: straight on top of it.
  const onTop = again
    ? []
    : sealed.pending.filter(
        (p) =>
          result.refused.some((r) => r.own && r.id === p.id) &&
          (kind === 'licenses' ||
            [...(takenHere.get(revKey(kind, p.id))?.values() ?? [])].every((t) => hasAllOf(p.item, t))),
      );
  if (onTop.length === 0) return result;
  const ids = new Set(onTop.map((p) => p.id));
  const more = await sealAndSave(
    key,
    onTop.map((p) => p.item),
    k,
    true,
  );
  const refused = [...result.refused.filter((r) => !ids.has(r.id)), ...more.refused];
  return {
    ...more,
    ok: refused.length === 0 && more.ok,
    refused,
    pending: [...new Set([...(result.pending ?? []), ...(more.pending ?? [])])],
    accepted: [...(result.accepted ?? []), ...(more.accepted ?? [])],
    revs: { ...result.revs, ...more.revs },
  };
};
/** Marks the save's rows as on their way until it is answered. */
const sent = (
  kind: RowKind,
  sealed: Exclude<Sealed, { readonly done: SaveResult }>,
  p: Promise<SaveResult>,
): Promise<SaveResult> => {
  const over = p.then(
    () => undefined,
    () => undefined,
  );
  for (const { id } of sealed.pending) {
    const rk = revKey(kind, id);
    onTheWay.set(rk, over);
    void over.then(() => {
      if (onTheWay.get(rk) === over) onTheWay.delete(rk);
    });
  }
  return p;
};

const sealForSave = async (kind: RowKind, value: readonly unknown[]): Promise<Sealed> => {
  const refused: SaveRefusal[] = [];
  const state = current(kind);
  // Nothing is sealed and sent under a key that isn't in a checked backup yet (round 3, L1):
  // plain-text rows wait for it, and so do new and changed ones.
  const backupFirst = vaultNeedsBackup();
  const wire: Record<string, unknown>[] = [];
  const pending: { id: string; hash: string; rev: number; item: Record<string, unknown> }[] = [];
  const held: string[] = [];
  for (const item of value) {
    if (!isObject(item) || !isString(item.id)) continue;
    const id = item.id;
    // A record kept on this device only (docs/device-only-records.md) is never sealed for the
    // registry and never sent: not now, not held for the backup, not queued. Decided first, by
    // id from this browser's own store and by the record's mark, before anything the registry
    // said about the row is looked at (an emptied or locked row an import may replace, an older
    // copy kept): none of that can make it sendable. records.ts takes these out before a save;
    // this is the last place one could pass.
    if (kind === 'records' && neverSend(item)) continue;
    // Nor is a record that names one (its "About", its parents): the named record's title and
    // ID are in what would be sealed and sent. Refused here whoever asks, and said.
    if (kind === 'records' && namesDeviceOnly(item)) {
      refused.push({ id, reason: NAMES_KEPT_REASON, words: 'app.sealed.refuse.namesKept' });
      continue;
    }
    const was = state?.states.get(id);
    // A locked row is never sent back: this browser can't know what is in it. Nor is a row
    // the registry sent an older copy of, which this browser has no newer copy of. An import
    // that put the holder's own contents back (L4) is the one exception.
    if ((was === 'locked' && !state?.replace.has(id)) || was === 'older') continue;
    if (was === 'legacy' && backupFirst) {
      // Left as the registry holds it until the backup is checked. A change made to it here
      // can't be kept until then, and is said: for agreements too (L3), whose changes used
      // to look saved and were gone on reload. A name kept for a recipient is not a change
      // to the row (records.ts keeps it in this browser until then, L11).
      if (state?.legacy.get(id) !== legacySnapshot(kind, item)) {
        refused.push({ id, reason: BACKUP_FIRST_REASON, words: 'app.sealed.refuse.backupFirst' });
      }
      continue;
    }
    let part: Record<string, unknown>;
    if (kind === 'licenses') {
      // A licence is only its id in the clear (CONTRACT.md #5).
      part = licensePart(item);
    } else {
      // A claim's stub is the registry's own row until its recipient seals it.
      if (was === 'stub' && !isString(item.nonce) && !isString(item.recordFingerprint)) continue;
      const check = await checkRecordIntegrity(item);
      if (check === 'mismatch') {
        // Loaded that way: never sent, said on its page. Changed that way here: refused, and said now.
        if (integrity.get(id) !== 'mismatch') {
          refused.push({ id, reason: MISMATCH_REASON, words: 'app.sealed.refuse.mismatch' });
        }
        integrity.set(id, 'mismatch');
        continue;
      }
      integrity.set(id, check);
      part = privatePart(item);
    }
    // Only a row whose contents changed since this browser last opened or saved it is sent
    // (round 3, L2): every save used to send the whole set again, so a slow or stale save put
    // older copies over newer ones on the registry. A changed row goes one rev above the copy it was
    // built on (baseOf).
    const hash = await contentHash(kind, item);
    const rk = revKey(kind, id);
    const unchanged = (): boolean => {
      const prev = lastSealed.get(rk);
      return !!prev && prev.hash === hash && !sentSince(rk, prev.rev);
    };
    if (unchanged()) continue;
    // An earlier save of this row is on its way: this one is built on its answer.
    await earlierAnswered(rk);
    if (unchanged()) continue;
    const rev = baseOf(kind, id, item) + 1;
    noteSent(rk, rev, hash, item);
    const plain = { ...part, rev };
    if (sealedSizeOf(plain) > SEALED_MAX_BYTES) {
      refused.push({ id, reason: TOO_LARGE_REASON, words: 'app.sealed.refuse.tooLarge' });
      continue;
    }
    if (backupFirst) {
      // Not sealed, not sent: the key isn't in a checked backup yet (L1). Said as held.
      held.push(id);
      continue;
    }
    let sealed: Awaited<ReturnType<typeof sealRow>>;
    try {
      sealed = await sealRow(kind, id, plain);
    } catch {
      // The key went while this save was being made (Start over in this tab, or a restore):
      // nothing is sent, and nothing is sealed under another key.
      return { done: { ok: false, refused: [...refused, vaultRefusal('locked')], pending: pending.map((p) => p.id) } };
    }
    // The rev goes in the clear too, the same number as inside the box, so the registry can
    // refuse an older copy than the one it holds (round 3, L2; for agreements round 4, F1).
    // Otherwise a licence is only its id and box (CONTRACT.md #5).
    // A record's name code goes in the clear too (round 6, CONTRACT.md #33): made here from the
    // name, the proof code and the record's sealed name salt, so it always fits what is sealed.
    wire.push(kind === 'licenses' ? { id, rev, sealed } : { ...publicPart(item), ...nameCodeField(item), rev, sealed });
    pending.push({ id, hash, rev, item });
  }
  if (held.length) return { done: { ok: false, refused, held, pending: held, accepted: [] } };
  if (wire.length === 0) return { done: { ok: refused.length === 0, refused, pending: [], accepted: [] } };
  // Out from now, before the next save is sealed: that one sees them (unanswered above).
  for (const p of pending) {
    const s = unanswered.get(revKey(kind, p.id)) ?? new Set<number>();
    s.add(p.rev);
    unanswered.set(revKey(kind, p.id), s);
  }
  return { wire, pending, refused, state };
};

const sendSealed = async (
  key: string,
  kind: RowKind,
  k: string,
  { wire, pending, refused, state }: Exclude<Sealed, { readonly done: SaveResult }>,
): Promise<SaveResult> => {
  const sent = pending.map((p) => p.id);

  let res: Response;
  try {
    res = await fetch(`${BASE}${pathFor(key)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-holder-key': k },
      body: JSON.stringify(wire),
    });
  } catch {
    /* offline — in-memory state stays authoritative for this session */
    return { ok: false, refused, offline: true, pending: sent, accepted: [] };
  }
  let body: unknown = null;
  try {
    body = await readJson(res);
  } catch {
    /* not JSON — handled below */
  }
  if (!res.ok) {
    // Handed over elsewhere, or held by VeilCore after a reversal (hand-over.ts): Home says so.
    if (isObject(body) && body.code === KEY_CHANGED_CODE) noteKeyChanged();
    if (res.status === 423 && isObject(body) && body.code === ON_HOLD_CODE) {
      noteOnHold();
      return {
        ok: false,
        refused: [...refused, { id: '*', reason: enT.t('app.handover.heldHome'), words: 'app.handover.heldHome' }],
        pending: sent,
        accepted: [],
      };
    }
    // The free number used up (the registry's billing.js): said in the site's words, so the
    // holder reads what to do, not the registry's sentence.
    if (isObject(body) && body.code === PLAN_LIMIT) {
      return {
        ok: false,
        refused: [...refused, { id: '*', reason: PLAN_FULL_REASON, words: 'app.plan.full' }],
        pending: sent,
        accepted: [],
      };
    }
    const reason = isObject(body) && isString(body.error) ? body.error : `the registry answered ${String(res.status)}`;
    // A 5xx (a gateway, a restart mid-request) may come after the registry stored the save.
    return {
      ok: false,
      refused: [...refused, { id: '*', reason, ...(res.status >= 500 ? { maybeStored: true as const } : {}) }],
      pending: sent,
      accepted: [],
    };
  }
  // A save went through: the records aren't held (any more).
  clearOnHold();
  if (!isObject(body))
    return {
      ok: false,
      // A 200 this page can't read: the registry took the save, and what it said is lost.
      refused: [...refused, { id: '*', reason: 'unexpected response from the registry', maybeStored: true }],
      pending: sent,
      accepted: [],
    };
  const olderOnServer: (readonly [RowKind, string, number])[] = [];
  /** Rows the registry has as sent here, at another rev: an earlier try of the same, whose answer was lost. */
  const alreadyThere = new Map<string, number>();
  if (Array.isArray(body.rejected)) {
    for (const r of body.rejected) {
      if (!isObject(r) || !isString(r.id) || !isString(r.reason)) continue;
      // The registry holds a newer copy than this save (another tab or device saved it): the
      // change made here wasn't saved, and the next load shows the registry's copy. Said as
      // an older copy, as when the registry sends one (CONTRACT.md #20), the other way round.
      if (r.code === OLDER_COPY) {
        const storedRev =
          typeof r.storedRev === 'number' && Number.isSafeInteger(r.storedRev) ? r.storedRev : undefined;
        // The copy the registry holds may be this page's own: one whose answer was lost. The same
        // contents: saved, then. Others: what was sent now goes again, on top of them (`own`).
        const ours = (sentHere.get(revKey(kind, r.id)) ?? []).filter((x) => x.rev === storedRev);
        const there = ours.length
          ? await registryHolds(
              kind,
              k,
              r.id,
              ours.map((x) => x.hash),
            )
          : undefined;
        if (there !== undefined) {
          noteTaken(kind, r.id, storedRev!, ours.find((x) => x.hash === there)!.item);
          lastSealed.set(revKey(kind, r.id), { hash: there, rev: storedRev! });
        }
        if (there !== undefined && there === pending.find((p) => p.id === r.id)?.hash) {
          alreadyThere.set(r.id, storedRev!);
          continue;
        }
        if (storedRev !== undefined) olderOnServer.push([kind, r.id, storedRev]);
        refused.push({
          id: r.id,
          reason: r.reason,
          words: 'app.sealed.refuse.olderCopy',
          ...(there !== undefined ? { own: true as const } : {}),
        });
        continue;
      }
      // A record is corrected once: another tab or device saved a correction of it first.
      // Said as that, in the page's language (records.ts issueCorrection reads `words`).
      if (r.code === ALREADY_CORRECTED_CODE) {
        refused.push({ id: r.id, reason: r.reason, words: 'app.sealed.alreadyCorrected' });
        continue;
      }
      // This copy of the record drops or changes the link to its correction, which the registry
      // keeps for good. Said as that; the save is answered by reading the set again (records.ts
      // saveAll), which shows the record corrected, with its latest version.
      if (r.code === SUPERSEDED_BY_LOCKED_CODE) {
        refused.push({ id: r.id, reason: r.reason, words: 'app.sealed.refuse.supersededByLocked' });
        continue;
      }
      // A new record past the free number (the registry refuses only those rows; the rest of the
      // save, edits included, was stored). Said in the site's words.
      if (r.code === PLAN_LIMIT) {
        // New content under a record VeilCore already holds, or a correction (a new version):
        // said as a change that wasn't made, not as a new record.
        const row = wire.find((w) => w.id === r.id);
        const change = registryHasContents(key, r.id) || (isObject(row) && isObject(row.supersedes));
        refused.push(
          change
            ? { id: r.id, reason: PLAN_CHANGE_REASON, words: 'app.plan.changeFull' }
            : { id: r.id, reason: PLAN_FULL_REASON, words: 'app.plan.full' },
        );
        continue;
      }
      // A correction not stored because its record was refused in the same save: nothing was
      // kept, and the set is read again (records.ts issueCorrection), to correct again.
      if (r.code === RECORD_REFUSED_CODE) {
        refused.push({ id: r.id, reason: r.reason, words: 'app.sealed.refuse.recordRefused' });
        continue;
      }
      if (r.code === DELETED_CODE) {
        refused.push({ id: r.id, reason: r.reason, words: 'app.plant.delete.gone', deleted: true });
        continue;
      }
      // Kept aside while a change of keys is sorted out: said in the page's language (ninth review).
      if (r.code === RESERVED_CODE) {
        refused.push({ id: r.id, reason: r.reason, words: 'app.sealed.refuse.reserved' });
        continue;
      }
      if (r.code === LINKS_DELETED_CODE && linkField(r.field)) {
        refused.push({ id: r.id, reason: r.reason, linksDeleted: linkField(r.field) });
        continue;
      }
      refused.push({ id: r.id, reason: r.reason });
    }
  }
  // The registry's copy is the newer one: taken as current on the next load, never kept out
  // as an "older copy" of what was refused here.
  raiseRevs(olderOnServer);
  if (Array.isArray(body.notWritten)) {
    const reason = isString(body.reason) ? body.reason : 'this id already belongs to another holder';
    for (const id of body.notWritten) if (isString(id)) refused.push({ id, reason });
  }
  // What the registry accepted is sealed now, under this key: only now is the key in use
  // (vault.ts markVaultSealed), and only now are the revs this browser's high-water marks.
  const no = new Set(refused.map((r) => r.id));
  const accepted = pending
    .filter((p) => !no.has(p.id))
    .map((p) => (alreadyThere.has(p.id) ? { ...p, rev: alreadyThere.get(p.id)! } : p));
  // Answers can come back in any order: what was last sealed is the highest rev taken, never
  // an older copy's whose answer came in later.
  for (const p of accepted)
    if ((lastSealed.get(revKey(kind, p.id))?.rev ?? -1) < p.rev)
      lastSealed.set(revKey(kind, p.id), { hash: p.hash, rev: p.rev });
  // Answered, taken or refused by id. A save with no answer for its rows (offline, an error for
  // the whole save) leaves them unanswered: they may be stored, and the next save sends the row.
  for (const p of pending) answered(revKey(kind, p.id), p.rev);
  raiseRevs(accepted.map((p) => [kind, p.id, p.rev] as const));
  for (const p of accepted) {
    noteTaken(kind, p.id, p.rev, p.item);
    replaceAbove.delete(revKey(kind, p.id));
  }
  if (accepted.length) markVaultSealed();
  if (state) {
    for (const p of accepted) {
      state.states.set(p.id, 'open');
      state.legacy.delete(p.id);
      state.replace.delete(p.id);
      state.locked = state.locked.filter((l) => l.id !== p.id);
    }
    if (accepted.length) state.anySealed = true;
  }
  if (accepted.length) noteSealedRowsSeen(true);
  return {
    ok: body.ok === true && refused.length === 0,
    refused,
    pending: sent,
    accepted: accepted.map((p) => p.id),
    revs: Object.fromEntries(accepted.map((p) => [p.id, p.rev])),
  };
};

/**
 * Which of these contents (their hashes) the registry's copy of a row opens to here, if any: a
 * save whose answer was lost was this browser's own (round 3, L2).
 */
const registryHolds = async (
  kind: RowKind,
  k: string,
  id: string,
  hashes: readonly string[],
): Promise<string | undefined> => {
  const rows = await readWholeSet(kind, k);
  const raw = rows?.find((r) => isObject(r) && r.id === id);
  if (!isObject(raw) || !isSealedRow(raw)) return undefined;
  const opened = await openRow(kind, id, raw.sealed);
  if (!opened.ok) return undefined;
  const { rev: _rev, ...inner } = opened.value;
  void _rev;
  const hash = await contentHash(kind, kind === 'records' ? merged(raw, inner) : { ...inner, id });
  return hashes.includes(hash) ? hash : undefined;
};

// ---- dating first (CONTRACT.md #38) ----------------------------------------------------------

/** What PUT /api/records/dating takes: the proof code alone, nothing typed, no vault key id. */
export type DatingRow = { readonly id: string; readonly recordFingerprint: string; readonly keyBinding?: string };

const HEX64 = /^[0-9a-f]{64}$/;

/** A record's dating row, or undefined when it has no proof code to date (or it is a copy: isCopy). */
export const datingRowOf = (r: Record<string, unknown>): DatingRow | undefined =>
  !isCopy(r) && isString(r.id) && isString(r.recordFingerprint) && HEX64.test(r.recordFingerprint)
    ? {
        id: r.id,
        recordFingerprint: r.recordFingerprint,
        ...(isString(r.keyBinding) && HEX64.test(r.keyBinding) ? { keyBinding: r.keyBinding } : {}),
      }
    : undefined;

/** Proof codes the registry took from this page (id → proof code). */
const datedHere = new Map<string, string>();
/** The proof code each dating row carried at the last load (id → proof code), as the registry sent it. */
const datingPrints = new Map<string, string>();
/** The proof code the registry's dating row holds for this id, as of the last load. */
export const datedProofCodeOf = (id: string): string | undefined => datingPrints.get(id);

/**
 * Send records' proof codes to be dated now, before their locked copies (which wait for a
 * checked backup, L1). Only `{ id, recordFingerprint, keyBinding? }` leaves the browser: no box,
 * so no vault key id, and nothing typed. Returns the ids the registry holds a proof code for.
 */
export const sendDatingRows = async (
  rows: readonly DatingRow[],
): Promise<{ dated: string[]; refused: SaveRefusal[] } | { error: string }> => {
  const k = holderKeyIfAny();
  if (!k) return { error: 'this browser has no holder key' };
  const wire = rows
    .filter((r) => datedHere.get(r.id) !== r.recordFingerprint)
    .slice(0, 100)
    .map((r) => ({
      id: r.id,
      recordFingerprint: r.recordFingerprint,
      ...(r.keyBinding ? { keyBinding: r.keyBinding } : {}),
    }));
  if (wire.length === 0) return { dated: rows.map((r) => r.id).filter((id) => datedHere.has(id)), refused: [] };
  let res: Response;
  try {
    res = await fetch(`${BASE}/api/records/dating`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-holder-key': k },
      body: JSON.stringify(wire),
    });
  } catch {
    return { error: 'could not reach the registry' };
  }
  const body = await readJson(res).catch(() => null);
  if (!res.ok || !isObject(body)) {
    return {
      error: isObject(body) && isString(body.error) ? body.error : `the registry answered ${String(res.status)}`,
    };
  }
  const dated = Array.isArray(body.dated) ? body.dated.filter(isString) : [];
  const state = current('records');
  for (const id of dated) {
    const row = wire.find((w) => w.id === id);
    if (row) datedHere.set(id, row.recordFingerprint);
    if (state && !state.states.has(id)) state.states.set(id, 'dating');
  }
  const refused: SaveRefusal[] = [];
  if (Array.isArray(body.rejected))
    for (const r of body.rejected)
      if (isObject(r) && isString(r.id) && isString(r.reason))
        refused.push(
          r.code === PLAN_LIMIT
            ? { id: r.id, reason: PLAN_FULL_REASON, words: 'app.plan.full' }
            : r.code === DELETED_CODE
              ? { id: r.id, reason: r.reason, words: 'app.plant.delete.gone', deleted: true }
              : r.code === LINKS_DELETED_CODE && linkField(r.field)
                ? { id: r.id, reason: r.reason, linksDeleted: linkField(r.field) }
                : { id: r.id, reason: r.reason },
        );
  if (Array.isArray(body.notWritten))
    for (const id of body.notWritten)
      if (isString(id))
        refused.push({ id, reason: isString(body.reason) ? body.reason : 'this id already belongs to another holder' });
  if (dated.length) changed();
  return { dated, refused };
};

/**
 * Whether VeilCore has this record's proof code, so it is in the next batch: its locked copy
 * is there, or the proof code was dated first (this page sent it, or the last load found it).
 */
export const registryHasProofCode = (id: string): boolean => {
  const s = current('records')?.states.get(id);
  return s === 'open' || s === 'dating' || s === 'legacy' || s === 'stub' || datedHere.has(id);
};

// ---- the vault key: made once, safely (CONTRACT.md #23) ------------------------------------

const VAULT_LOCK = 'veilcore.vault';

/** Every row of one collection the registry holds for this holder, or null when it can't say. */
const readWholeSet = async (kind: RowKind, k: string): Promise<unknown[] | null> => {
  try {
    const res = await fetch(`${BASE}/api/${kind}`, { headers: { 'x-holder-key': k } });
    if (!res.ok) return null;
    const rows: unknown = await readJson(res);
    if (!Array.isArray(rows)) return null;
    const first: unknown[] = rows;
    if (res.headers.get('X-VeilCore-Truncated') !== 'true') return first;
    const rest = await fetchAllPages(kind, k).catch(() => null);
    return rest ? [...first, ...rest] : null;
  } catch {
    return null;
  }
};

/**
 * The vault key ids the registry's rows for this holder are sealed with, asked afresh, or
 * 'unknown' when it can't answer (a refusal, a rate limit, no network): never "none".
 */
export const registryKids = async (k: string): Promise<Set<string> | 'unknown'> => {
  const kids = new Set<string>();
  for (const kind of ['records', 'licenses'] as const) {
    const rows = await readWholeSet(kind, k);
    if (!rows) return 'unknown';
    for (const r of rows) {
      if (!isSealedRow(r)) continue;
      const kid = (r as { sealed: { kid?: unknown } }).sealed.kid;
      kids.add(isString(kid) ? kid : '?');
    }
  }
  return kids;
};

/**
 * The records the registry holds for this holder, asked afresh: each id with its proof code, or
 * 'unknown' when it can't answer. Asked only about records sent from here before, so no holder
 * key here (lost, or a private window's) is never "none": it is 'no-key', and nothing is asked
 * (verification W7); the backup brings the key back.
 */
export const registryRecordCodes = async (): Promise<Map<string, string> | 'unknown' | 'no-key'> => {
  const k = holderKeyIfAny();
  if (!k) return 'no-key';
  const rows = await readWholeSet('records', k);
  if (!rows) return 'unknown';
  const out = new Map<string, string>();
  for (const r of rows)
    if (isObject(r) && isString(r.id)) out.set(r.id, isString(r.recordFingerprint) ? r.recordFingerprint : '');
  return out;
};

export type VaultOutcome = 'have' | 'made' | 'locked' | 'unknown' | 'cant-store';

/** Inside the lock: re-read the key, ask the registry afresh, and make one only if that is safe. */
const makeVaultInLock = async (k: string | null): Promise<VaultOutcome> => {
  if (vaultKeyIfAny()) return 'have';
  if (!canStoreVault()) return 'cant-store';
  if (k) {
    const kids = await registryKids(k);
    if (kids === 'unknown') return 'unknown';
    // Some row is sealed already: its key is in a backup. A new key would not open it.
    if (kids.size > 0) return 'locked';
  }
  // Another tab may have made it while this one asked.
  if (vaultKeyIfAny()) return 'have';
  return mintVault() ? 'made' : 'cant-store';
};

/**
 * Make this browser's vault key if none is here and that is safe: no row of this holder's
 * is sealed yet (asked afresh), and this browser can keep a key. Inside the tab lock.
 */
export const makeVaultIfSafe = (): Promise<VaultOutcome> =>
  vaultKeyIfAny() ? Promise.resolve('have') : withTabLock(VAULT_LOCK, () => makeVaultInLock(holderKeyIfAny()));

export type VaultReadiness = 'have' | 'can-make' | 'locked' | 'unknown' | 'cant-store';

/**
 * Whether a save from this browser could be sealed, without making anything: checked before
 * a claim (CONTRACT.md #22), which can't be undone, so the received record can be saved.
 */
export const vaultReadiness = async (): Promise<VaultReadiness> => {
  if (vaultKeyIfAny()) return 'have';
  if (!canStoreVault()) return 'cant-store';
  const k = holderKeyIfAny();
  if (!k) return 'can-make';
  const kids = await registryKids(k);
  if (kids === 'unknown') return 'unknown';
  return kids.size > 0 ? 'locked' : 'can-make';
};

const vaultRefusal = (o: Exclude<VaultOutcome, 'have' | 'made'>): SaveRefusal =>
  o === 'locked'
    ? { id: '*', reason: NO_KEY_REASON, words: 'app.sealed.refuse.noKey' }
    : o === 'unknown'
      ? { id: '*', reason: UNKNOWN_REASON, words: 'app.sealed.refuse.unknown' }
      : { id: '*', reason: CANT_STORE_REASON, words: 'app.sealed.refuse.cantStore' };

/** Said when a record's contents don't match its fingerprint (the words key translates it). */
export const MISMATCH_REASON = 'it doesn’t match its proof code, so it wasn’t saved';
/** Said when this browser has no key for the holder's sealed rows. */
export const NO_KEY_REASON =
  'this browser doesn’t have the key for your records, so nothing was saved. Restore your backup file first.';
/** Said when the registry couldn't be asked whether this holder's rows are sealed already. */
export const UNKNOWN_REASON =
  'VeilCore couldn’t be reached to check your records, so nothing was saved. Try again soon.';
/** The registry's code for a save past the free number (paid plans, its billing.js). */
const PLAN_LIMIT = 'plan-limit';
/** Said when the registry refused a record for the free number. */
export const PLAN_FULL_REASON =
  'Your free records are used up, so no new record was made. Everything you already have keeps verifying. Choose a plan on your records page to add more.';
/** Said when the registry refused new content under a held record, or a correction, for the free number. */
export const PLAN_CHANGE_REASON =
  'This change would date a new version, and your free dated records are used up, so nothing was changed. Choose a plan on your records page to date more.';
/** Said when this browser can't keep a vault key (a private window, blocked site data). */
export const CANT_STORE_REASON =
  'this browser can’t keep the key that locks your records (a private window, or blocked site data), so nothing was saved';
/** Said when a change to a record saved before locking waits for a checked backup. */
export const BACKUP_FIRST_REASON =
  'it was saved before records were locked. Save a backup and check it first; then changes to it can be saved';
/** Said when a record that would leave names a record kept on this device only (outbox.ts namesDeviceOnly). */
export const NAMES_KEPT_REASON =
  'it names a record kept on this device only, so it wasn’t saved. Its locked copy would carry that record’s name and ID';
/** Said when a record is over the size limit. */
export const TOO_LARGE_REASON = 'it’s too large to save. Make a new one with shorter notes';

/**
 * How long a delete, and the look-up that checks one, wait for the registry. One that is let in
 * and never answered would otherwise say "Deleting…" until the browser gives up. As long as a
 * deal channel request (deal-client.ts POST_MS): the registry removes a record's row, locked
 * copy, grants and notices together. An object, so a test can shorten it.
 */
export const DELETE_WAIT = { ms: 30_000 };

/**
 * A delete with no answer in time, for logs and tests only. It is never shown: every caller
 * checks `unanswered` and says it in the page's language (records.ts deleteRecord,
 * deleteLockedRecord, abandonLostKey; licenses.ts deleteLockedLicense).
 */
export const UNANSWERED_REASON = 'no answer in time; it may or may not have been deleted';

/**
 * Remove records (DELETE /api/records) or licences (DELETE /api/licenses) from the registry.
 * For a locked row: it can't be opened here, edited or sent, but its holder can still take
 * it off VeilCore. `unanswered`: sent, and no answer within DELETE_WAIT. It may have been
 * deleted, so it is never said as "nothing changed"; asking again tells (records.ts deleteRecord).
 */
const deleteRows = async (
  kind: RowKind,
  ids: readonly string[],
): Promise<
  { removed: string[]; refused?: { id: string; code: string }[] } | { error: string; offline?: true; unanswered?: true }
> => {
  const k = holderKeyIfAny();
  if (!k) return { error: 'this browser has no holder key' };
  try {
    const answer = await inTime(DELETE_WAIT.ms, async (signal) => {
      const res = await fetch(`${BASE}/api/${kind}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', 'x-holder-key': k },
        body: JSON.stringify({ ids }),
        signal,
      });
      return { res, body: await readJson(res).catch(() => null) };
    });
    if (answer === 'late') return { error: UNANSWERED_REASON, unanswered: true };
    const { res, body } = answer;
    if (!res.ok) {
      return { error: isObject(body) && isString(body.error) ? body.error : `the registry answered ${res.status}` };
    }
    const removed = isObject(body) && Array.isArray(body.removed) ? body.removed.filter(isString) : [];
    // A refusal by code (e.g. "linked": a correction of it still exists).
    const refused =
      isObject(body) && Array.isArray(body.refused)
        ? body.refused.flatMap((r) =>
            isObject(r) && isString(r.id) && isString(r.code) ? [{ id: r.id, code: r.code }] : [],
          )
        : [];
    return refused.length ? { removed, refused } : { removed };
  } catch {
    return { error: 'could not reach the registry', offline: true };
  }
};

/**
 * Whether the registry has this id as deleted by its holder, with this proof code (its /verify
 * answer for a tombstone): 'unknown' when it can't say (out of reach, no answer within
 * DELETE_WAIT, or an answer that is neither the record nor "not found"). Never taken as deleted,
 * or as not deleted, on a guess.
 */
export const deleteStateOnRegistry = async (
  id: string,
  fingerprint?: string,
  /**
   * A locked row this browser can't open: any tombstone for its id is its own, whether or not the
   * row or the tombstone names a proof code. Record ids are unique across the registry, the id
   * came from this holder's own rows, and only its holder deletes one. Matching proof codes here
   * once read a tombstone that named none as "not deleted", and a retry said "no such record".
   */
  opts: { anyProofCode?: boolean } = {},
): Promise<'deleted' | 'not-deleted' | 'unknown'> => {
  try {
    const answer = await inTime(DELETE_WAIT.ms, async (signal) => {
      const res = await fetch(`${BASE}/verify/${encodeURIComponent(id)}?show=`, { cache: 'no-store', signal });
      return { status: res.status, body: (await res.json()) as unknown };
    });
    if (answer === 'late') return 'unknown';
    const { status, body } = answer;
    if (!isObject(body)) return 'unknown';
    if (body.deleted !== true) return status === 200 || status === 404 ? 'not-deleted' : 'unknown';
    // A tombstone with a proof code must be this record's; one without says nothing either way.
    const mine = opts.anyProofCode
      ? true
      : isString(body.recordFingerprint)
        ? body.recordFingerprint === fingerprint
        : fingerprint === undefined;
    return mine ? 'deleted' : 'not-deleted';
  } catch {
    return 'unknown';
  }
};

export const deleteRecords = (
  ids: readonly string[],
): Promise<
  { removed: string[]; refused?: { id: string; code: string }[] } | { error: string; offline?: true; unanswered?: true }
> => deleteRows('records', ids);
export const deleteLicenses = (
  ids: readonly string[],
): Promise<{ removed: string[] } | { error: string; unanswered?: true }> => deleteRows('licenses', ids);

/**
 * Whether this holder's own set on the registry still has this licence, read afresh: 'gone' once
 * it has been deleted (an earlier delete whose answer was lost). Licences have no public look-up
 * like /verify, so the holder's own list is asked. 'unknown' when it can't be read in time.
 */
export const licenseStateOnRegistry = async (id: string): Promise<'there' | 'gone' | 'unknown'> => {
  const k = holderKeyIfAny();
  if (!k) return 'unknown';
  const rows = await inTime(DELETE_WAIT.ms, () => readWholeSet('licenses', k));
  if (rows === 'late' || rows === null) return 'unknown';
  return rows.some((r) => isObject(r) && r.id === id) ? 'there' : 'gone';
};
