// A record's two on-chain secrets, made and kept in this browser only.
//
//   record secret    proves you hold the record (its on-chain identity is commit(secret))
//   recovery secret  moves the record to a new secret (recoverRecordSecret)
//
// Today the website keeps the recovery secret right beside the record secret, so anyone who
// copies one copies both: it helps if the record secret is lost, not if this browser's keys
// are copied. Never call it theft protection.
//
// A later step stops keeping it here. Until then a reader must already accept "none kept":
// the recovery secret is then 64 zeros (NO_RECOVERY_SECRET), never a missing field. Older
// builds accept that value (it is 64 hex characters), so an older open tab never drops the
// entry, and with it the record secret, on its next write. The contract refuses the zero
// secret's commitment (assertUsableRecovery), so an older build that tried to date stamp with
// it fails before anything is sent.
//
// They are stored under their own localStorage key, which nothing else reads or sends.
// Since round 4 (F5) a copy also goes inside the record's SEALED part (`secrets`, never a
// clear field): sealed with the vault key, which never leaves the browser, so a restore of
// the vault key brings them back with the record (sealedSecretsOf, adoptSealedSecrets).
// Before, a plant logged after the last checked backup lost them when storage was wiped,
// and with them every lab report locked to it. A test checks that no secret ever appears
// readable in a registry request (record-keys.test.ts).
//
// The record's on-chain identity and its anchor are kept here too, not on the record.
// They are public on chain, but the registry knows which holder key holds which record;
// with the identity on the record it could join a holder to their on-chain activity.
// The holder shares the identity only with the people they send a verify link to.
//
// Lose them (clear the browser, private window, new device without the backup) and
// nobody, VeilCore included, can prove the record again. So the app makes the backup
// file first and asks for it before anchoring, and warns before anything clears them.
// SPDX-License-Identifier: Apache-2.0

import { useSyncExternalStore } from 'react';
import { bindingForSecret } from './key-binding';
import { vaultBackedUpVia } from './vault';
import { isAnimal } from './animal-profile';
import { isDocument } from './document-profile';
import { isStrain } from './strain-profile';

const KEY = 'veilcore.record-keys.v1';

const HEX64 = /^[0-9a-f]{64}$/;

/**
 * The recovery secret's value when this browser keeps none (see the top of this file). Once an
 * entry has it, it keeps it: a write or a restore that carries a real one for the same record
 * secret is stored with this instead, so a secret dropped on purpose never comes back.
 */
export const NO_RECOVERY_SECRET = '0'.repeat(64);

/** Whether a recovery secret is a real one: 64 hex characters and not the placeholder. */
export const hasRecoverySecret = (recoverySecret: string): boolean =>
  HEX64.test(recoverySecret) && recoverySecret !== NO_RECOVERY_SECRET;

/** Where the record's identity was anchored. Public on chain; kept local (see above). */
export type ChainAnchor = {
  /** commit(record secret), hex. */
  readonly identity: string;
  readonly network: string;
  readonly contractAddress: string;
  readonly txId: string;
  readonly txHash: string;
  readonly blockHeight: number;
  /** Block time (ms): the chain's clock, not this device's. */
  readonly anchoredAt?: number;
};

/**
 * A bound DNA pairing (chain/pairing.ts): what went on chain is the binding, never the
 * report's fingerprint. The salt is saved BEFORE the call is sent ('sending'), and the
 * transaction once it lands ('paired'). The fingerprint and the salt are private: with
 * them anyone holding the report can recognise the pairing. Both go in the backup file:
 * without the salt the pairing can never be shown, and nothing else brings it back.
 */
export type DnaOnChain = {
  /** SHA-256 of the report file, hex. Private. */
  readonly fingerprint: string;
  /** 32 random bytes, hex. Private. */
  readonly salt: string;
  /** What was published: H("veilcore:v1:dnapair", fingerprint, identity, salt). */
  readonly binding: string;
  /** The record's on-chain identity the binding is made for. */
  readonly identity: string;
  readonly status: 'sending' | 'paired';
  readonly txId?: string;
  readonly txHash?: string;
  readonly blockHeight?: number;
  readonly at?: number;
};

const isDnaOnChain = (v: unknown): v is DnaOnChain => {
  if (typeof v !== 'object' || v === null) return false;
  const d = v as Record<string, unknown>;
  return (
    [d.fingerprint, d.salt, d.binding, d.identity].every((x) => typeof x === 'string' && HEX64.test(x)) &&
    (d.status === 'sending' || d.status === 'paired')
  );
};

export type RecordKeys = {
  readonly recordId: string;
  /** 32 bytes, hex. Secret. */
  readonly recordSecret: string;
  /** 32 bytes, hex. Secret. */
  readonly recoverySecret: string;
  readonly createdAt: number;
  /** When the backup file was last downloaded (or the keys were restored from one). */
  readonly backedUpAt?: number;
  /**
   * 'copy' when that mark came from the account copy (account-copy.ts), not a checked file
   * (security review S1): such a mark goes away when the copy or its way in does. A file's
   * mark has none, and a copy's mark never replaces it.
   */
  readonly backedUpVia?: 'copy';
  readonly anchor?: ChainAnchor;
  readonly dnaOnChain?: DnaOnChain;
};

const isKeys = (v: unknown): v is RecordKeys => {
  if (typeof v !== 'object' || v === null) return false;
  const k = v as Record<string, unknown>;
  return (
    typeof k.recordId === 'string' &&
    typeof k.recordSecret === 'string' &&
    HEX64.test(k.recordSecret) &&
    typeof k.recoverySecret === 'string' &&
    HEX64.test(k.recoverySecret) &&
    typeof k.createdAt === 'number'
  );
};

const randomHex = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');

export const hexBytes = (hex: string): Uint8Array => Uint8Array.from(hex.match(/../g) ?? [], (b) => parseInt(b, 16));

/** In memory when the browser will not store anything (private window, blocked storage). */
let sessionOnly: Record<string, RecordKeys> = {};
const listeners = new Set<() => void>();

const readAll = (): Record<string, RecordKeys> => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...sessionOnly };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, RecordKeys> = {};
    for (const [id, v] of Object.entries(parsed)) if (isKeys(v)) out[id] = v;
    // What could not be written (storage full or blocked) is newer than what was: it wins.
    return { ...out, ...sessionOnly };
  } catch {
    return { ...sessionOnly };
  }
};

/** What is stored right now, nothing from memory: what another tab wrote a moment ago included. */
const readStored = (): Record<string, RecordKeys> => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, RecordKeys> = {};
    for (const [id, v] of Object.entries(parsed)) if (isKeys(v)) out[id] = v;
    return out;
  } catch {
    return {};
  }
};

/**
 * What a write may store, given what is stored at that moment. Keys are never lost or
 * replaced by a write that didn't mean to: two tabs each read the whole set, added their own
 * record's keys and wrote the whole set back, and the later write dropped the earlier tab's
 * new key (recheck 6: two records sealed for one lab report, one left with no key). So:
 *   - an entry stored now that the write doesn't name is kept (unless it is the one being forgotten);
 *   - an entry stored now is kept, unchanged, if the write would give that record other secrets;
 *   - an entry filed under another record's id is never written.
 * Same secrets: the write's version wins (an anchor, a pairing, a backup mark). Same record
 * secret, and one side keeps no recovery secret (NO_RECOVERY_SECRET): the write's version wins,
 * with no recovery secret. So a write that drops it is kept, and a tab still holding the old
 * one in memory can't put it back.
 */
export const mergeForWrite = (
  stored: Readonly<Record<string, RecordKeys>>,
  next: Readonly<Record<string, RecordKeys>>,
  forget?: string,
): Record<string, RecordKeys> => {
  const out: Record<string, RecordKeys> = {};
  for (const [id, k] of Object.entries(next)) if (k.recordId === id && id !== forget) out[id] = k;
  for (const [id, k] of Object.entries(stored)) {
    if (id === forget) continue;
    const mine = out[id];
    if (!mine || mine.recordSecret !== k.recordSecret) out[id] = k;
    else if (mine.recoverySecret === k.recoverySecret) continue;
    else if (!hasRecoverySecret(mine.recoverySecret) || !hasRecoverySecret(k.recoverySecret))
      out[id] = { ...mine, recoverySecret: NO_RECOVERY_SECRET };
    else out[id] = k;
  }
  return out;
};

const writeAll = (all: Record<string, RecordKeys>, forget?: string): boolean => {
  try {
    localStorage.setItem(KEY, JSON.stringify(mergeForWrite(readStored(), all, forget)));
    return true;
  } catch {
    return false;
  }
};

let snapshot: Record<string, RecordKeys> = readAll();

const changed = (): void => {
  snapshot = readAll();
  listeners.forEach((l) => l());
};

/**
 * Whether this browser keeps what it is given. False in some private windows and when
 * site data is blocked; keys made then last only until the tab closes.
 */
export const storageKeeps = (): boolean => {
  try {
    const probe = `${KEY}.probe`;
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
};

/** Keys storage refused, written down once it takes them. */
export const keepPageKeys = (): void => {
  if (Object.keys(sessionOnly).length === 0 || !writeAll(readAll())) return;
  const stored = readStored();
  sessionOnly = Object.fromEntries(
    Object.entries(sessionOnly).filter(([id, k]) => stored[id]?.recordSecret !== k.recordSecret),
  );
};

/** Whether this record's keys are only in this page's memory. */
export const keysOnlyOnPage = (recordId: string): boolean => recordId in sessionOnly;

export const keysFor = (recordId: string): RecordKeys | undefined => readAll()[recordId];

/** The record's keys, made now if it has none. Never replaces existing keys. */
export const ensureKeys = (recordId: string, now = Date.now()): RecordKeys => {
  const all = readAll();
  const existing = all[recordId];
  if (existing) return existing;
  const keys: RecordKeys = { recordId, recordSecret: randomHex(), recoverySecret: randomHex(), createdAt: now };
  const next = { ...all, [recordId]: keys };
  if (!writeAll(next)) sessionOnly = { ...sessionOnly, [recordId]: keys };
  changed();
  // What is stored is what counts: never hand back keys the store didn't keep.
  return readAll()[recordId] ?? keys;
};

/**
 * Whether these keys are the ones a record named when it was sealed (key-binding.ts). A
 * record sealed before keys were named in records (no keyBinding) fits any keys.
 */
export const keysFitRecord = (keys: Pick<RecordKeys, 'recordSecret'>, record: { keyBinding?: string }): boolean =>
  record.keyBinding === undefined || bindingForSecret(keys.recordSecret).keyBinding === record.keyBinding;

/**
 * "This plant's key isn't in this browser…", naming what the record is. Each sentence is an
 * app key's English word for word (app.plant.anchor.keysNotHere, its animal and strain
 * versions, app.doc.keysNotHere), so error-words.ts says it in the visitor's language.
 */
export const keysNotThisRecords = (record: { readonly profile?: string } = {}): string => {
  const noun = isAnimal(record) ? 'animal' : isStrain(record) ? 'strain' : isDocument(record) ? 'record' : 'plant';
  return `This ${noun}’s key isn’t in this browser. Get it back from your backup file: a new key wouldn’t match the sealed record.`;
};
/** The plant's sentence (a record with no profile is a plant). */
export const KEYS_NOT_THIS_RECORDS = keysNotThisRecords();

/**
 * The record's keys for an on-chain step. A record that names its key gets only that key:
 * new keys would be a key the record never named, and every proof made with them would be
 * refused. Older records get theirs made now if they have none, as before.
 */
export const ensureKeysFor = (record: { id: string; keyBinding?: string; profile?: string }): RecordKeys => {
  if (record.keyBinding === undefined) return ensureKeys(record.id);
  const k = keysFor(record.id);
  if (!k || !keysFitRecord(k, record)) throw new Error(keysNotThisRecords(record));
  return k;
};

const update = (recordId: string, f: (k: RecordKeys) => RecordKeys): void => {
  const all = readAll();
  const k = all[recordId];
  if (!k) return;
  const next = { ...all, [recordId]: f(k) };
  if (!writeAll(next)) sessionOnly = { ...sessionOnly, [recordId]: f(k) };
  changed();
};

/** The backup file's contents. Secret: it is for the holder only. */
export const backupFile = (
  keys: RecordKeys,
  extra: { cultivar?: string; network?: string; contract?: string; identity?: string },
) =>
  JSON.stringify(
    {
      format: 'veilcore-record-keys',
      version: 1,
      warning:
        'SECRET. Anyone with this file can act as the holder of this record on chain. It also holds the salt that lets your DNA pairing be shown. VeilCore has no copy and cannot recover it. Keep it offline.',
      recordId: keys.recordId,
      cultivar: extra.cultivar,
      network: extra.network,
      contract: extra.contract,
      identity: keys.anchor?.identity ?? extra.identity,
      anchor: keys.anchor,
      dnaOnChain: keys.dnaOnChain,
      recordSecret: keys.recordSecret,
      recoverySecret: keys.recoverySecret,
      createdAt: new Date(keys.createdAt).toISOString(),
    },
    null,
    2,
  );

/** Download the backup file, and remember that it was made. */
export const downloadBackup = (keys: RecordKeys, extra: Parameters<typeof backupFile>[1]): void => {
  const blob = new Blob([backupFile(keys, extra)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${keys.recordId}.record-keys.SECRET.json`;
  a.click();
  URL.revokeObjectURL(url);
  update(keys.recordId, (k) => {
    const { backedUpVia: _v, ...rest } = k;
    void _v;
    return { ...rest, backedUpAt: Date.now() };
  });
};

/** Restore keys from a backup file (another device, or after clearing the browser). */
export const restoreBackup = async (file: File): Promise<RecordKeys> => {
  const parsed = JSON.parse(await file.text()) as Record<string, unknown>;
  if (parsed.format !== 'veilcore-record-keys') throw new Error('That is not a VeilCore record-keys file.');
  return restoreKeysEntry(parsed);
};

/**
 * Restore one record's keys from a parsed backup entry: the single-record file above, or
 * one entry of the one-file backup (backup.ts). Shared so both read keys the same way.
 */
export const restoreKeysEntry = (
  parsed: Record<string, unknown>,
  /** `mark: false`: from a passkey copy, which is not a backup file: keep this browser's mark as it was. */
  opts: { mark?: boolean } = {},
): RecordKeys => {
  const str = (v: unknown): string => (typeof v === 'string' ? v : '');
  const keys = {
    recordId: str(parsed.recordId),
    recordSecret: str(parsed.recordSecret).toLowerCase(),
    recoverySecret: str(parsed.recoverySecret).toLowerCase(),
    createdAt: Date.parse(str(parsed.createdAt)) || Date.now(),
    backedUpAt: Date.now(),
    ...(typeof parsed.anchor === 'object' && parsed.anchor !== null ? { anchor: parsed.anchor as ChainAnchor } : {}),
    ...(isDnaOnChain(parsed.dnaOnChain) ? { dnaOnChain: parsed.dnaOnChain } : {}),
  };
  if (!isKeys(keys)) throw new Error('That file is damaged: the keys in it are not readable.');
  const existing = keysFor(keys.recordId);
  if (existing && existing.recordSecret !== keys.recordSecret) {
    throw new Error('This browser already holds different keys for that record. Nothing was changed.');
  }
  // A recovery secret this browser dropped on purpose doesn't come back from an older file.
  const dropped = !!existing && !hasRecoverySecret(existing.recoverySecret);
  // Restoring an older backup must not drop what this browser saved since (a pairing's
  // salt, an anchor): keep this browser's, unless the backup has the same pairing landed.
  const dna =
    existing?.dnaOnChain &&
    !(
      keys.dnaOnChain?.binding === existing.dnaOnChain.binding &&
      keys.dnaOnChain.status === 'paired' &&
      existing.dnaOnChain.status === 'sending'
    )
      ? existing.dnaOnChain
      : keys.dnaOnChain;
  const anchor = keys.anchor ?? existing?.anchor;
  const sameAsFile =
    JSON.stringify(dna ?? null) === JSON.stringify(keys.dnaOnChain ?? null) &&
    JSON.stringify(anchor ?? null) === JSON.stringify(keys.anchor ?? null);
  const { backedUpAt: _b, ...fromFile } = keys;
  void _b;
  // Marked backed up only when the file holds everything kept: otherwise the browser holds
  // something (a newer salt, say) that no backup file has yet.
  const merged: RecordKeys = {
    ...fromFile,
    ...(dropped ? { recoverySecret: NO_RECOVERY_SECRET } : {}),
    ...(anchor ? { anchor } : {}),
    ...(dna ? { dnaOnChain: dna } : {}),
    ...(opts.mark === false
      ? existing?.backedUpAt !== undefined
        ? { backedUpAt: existing.backedUpAt, ...(existing.backedUpVia ? { backedUpVia: existing.backedUpVia } : {}) }
        : {}
      : sameAsFile
        ? { backedUpAt: Date.now() }
        : {}),
  };
  const all = readAll();
  if (!writeAll({ ...all, [keys.recordId]: merged })) sessionOnly = { ...sessionOnly, [keys.recordId]: merged };
  if (wasForgotten(keys.recordId)) {
    writeForgotten(readForgotten().filter((id) => id !== keys.recordId));
    noteRestored(keys.recordId);
  }
  changed();
  return merged;
};

/**
 * A record's secrets as they go inside its sealed part (round 4, F5): the two secrets and when
 * they were made. Never a clear field: api-store.ts seals every field but the public ones.
 */
export type SealedSecrets = {
  readonly recordSecret: string;
  readonly recoverySecret: string;
  readonly createdAt: number;
};

export const isSealedSecrets = (v: unknown): v is SealedSecrets => {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Record<string, unknown>;
  return (
    typeof s.recordSecret === 'string' &&
    HEX64.test(s.recordSecret) &&
    typeof s.recoverySecret === 'string' &&
    HEX64.test(s.recoverySecret) &&
    typeof s.createdAt === 'number'
  );
};

/** What a record's sealed part carries for these keys. */
export const sealedSecretsOf = (k: RecordKeys): SealedSecrets => ({
  recordSecret: k.recordSecret,
  recoverySecret: k.recoverySecret,
  createdAt: k.createdAt,
});

/**
 * Keys found in a record's sealed part (round 4, F5), kept here when this browser has none
 * for it: a restored vault key opens the record, and with it the record's secrets. Never
 * replaces keys this browser holds. Only keys the record names (its key binding), when it
 * names one. True when they were taken.
 */
export const adoptSealedSecrets = (record: { id: string; keyBinding?: string }, s: unknown): boolean => {
  if (!isSealedSecrets(s) || keysFor(record.id) || wasForgotten(record.id)) return false;
  if (!keysFitRecord(s, record)) return false;
  const keys: RecordKeys = {
    recordId: record.id,
    recordSecret: s.recordSecret,
    recoverySecret: s.recoverySecret,
    createdAt: s.createdAt,
    // Held in the sealed record, which the vault key in the checked backup opens: as safe as
    // that key, so a mark from the account copy (S1) goes when the vault key's does.
    backedUpAt: Date.now(),
    ...(vaultBackedUpVia() === 'copy' ? { backedUpVia: 'copy' as const } : {}),
  };
  const all = readAll();
  if (!writeAll({ ...all, [record.id]: keys })) sessionOnly = { ...sessionOnly, [record.id]: keys };
  changed();
  return true;
};

/** Every record's keys this browser holds. */
export const allKeys = (): RecordKeys[] => Object.values(readAll());

/** One backup entry for a record's keys: what the one-file backup stores per record. */
export const keysEntry = (keys: RecordKeys) => ({
  recordId: keys.recordId,
  identity: keys.anchor?.identity,
  anchor: keys.anchor,
  dnaOnChain: keys.dnaOnChain,
  recordSecret: keys.recordSecret,
  recoverySecret: keys.recoverySecret,
  createdAt: new Date(keys.createdAt).toISOString(),
});

/**
 * Mark these records as held in a backup that was checked to open (backup.ts): a file, or with
 * `via: 'copy'` the account copy (account-copy.ts). A copy's mark never replaces a file's.
 */
export const markBackedUp = (recordIds: readonly string[], at = Date.now(), via?: 'copy'): void => {
  const all = readAll();
  const next = { ...all };
  for (const id of recordIds) {
    const k = next[id];
    if (!k) continue;
    if (via === 'copy' && k.backedUpAt !== undefined && k.backedUpVia === undefined) continue;
    const { backedUpVia: _v, ...rest } = k;
    void _v;
    next[id] = via === 'copy' ? { ...rest, backedUpAt: at, backedUpVia: 'copy' } : { ...rest, backedUpAt: at };
  }
  if (!writeAll(next)) for (const id of recordIds) if (next[id]) sessionOnly = { ...sessionOnly, [id]: next[id] };
  changed();
};

/**
 * The account copy, or its last way in, is gone (security review S1): every mark it made goes,
 * so those records ask for a backup again. A file's marks stay.
 */
export const clearCopyBackedUp = (only?: ReadonlySet<string>): void => {
  const all = readAll();
  const ids = Object.keys(all).filter((id) => all[id].backedUpVia === 'copy' && (!only || only.has(id)));
  if (ids.length === 0) return;
  const next = { ...all };
  for (const id of ids) {
    const { backedUpAt: _a, backedUpVia: _v, ...rest } = next[id];
    void _a;
    void _v;
    next[id] = rest;
  }
  if (!writeAll(next)) for (const id of ids) sessionOnly = { ...sessionOnly, [id]: next[id] };
  changed();
};

/** Record where the identity was anchored (after the anchor lands). */
export const setAnchor = (recordId: string, anchor: ChainAnchor): void => update(recordId, (k) => ({ ...k, anchor }));

/** Save a bound pairing: before sending ('sending', with its salt), and once it lands. */
export const setDnaOnChain = (recordId: string, dnaOnChain: DnaOnChain): void =>
  update(recordId, (k) => {
    // A backup made before this change does not hold it (a new salt, or the transaction
    // of a pairing that has now landed): ask for a fresh one.
    const changed = k.dnaOnChain?.salt !== dnaOnChain.salt || k.dnaOnChain?.status !== dnaOnChain.status;
    const { backedUpAt, backedUpVia, ...rest } = k;
    return changed
      ? { ...rest, dnaOnChain }
      : { ...rest, backedUpAt, ...(backedUpVia ? { backedUpVia } : {}), dnaOnChain };
  });

/** Forget a pairing that was never sent (the call failed before anything left the browser). */
export const clearDnaOnChain = (recordId: string): void =>
  update(recordId, (k) => {
    const { dnaOnChain: _dropped, ...rest } = k;
    void _dropped;
    return rest;
  });

/** Keys that exist only in this browser, with no backup made. */
export const keysWithoutBackup = (): RecordKeys[] => Object.values(readAll()).filter((k) => k.backedUpAt === undefined);

/**
 * Records whose keys the holder removed from this browser (round 4, F5): their sealed copy is
 * not taken back here, or "Remove from this browser" would be undone by the next load. A
 * restore from a backup file (restoreKeysEntry) takes that record off the list.
 */
const FORGOTTEN = 'veilcore.record-keys.forgotten.v1';
const readForgotten = (): string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(FORGOTTEN) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
const writeForgotten = (ids: readonly string[]): void => {
  try {
    if (ids.length) localStorage.setItem(FORGOTTEN, JSON.stringify(ids));
    else localStorage.removeItem(FORGOTTEN);
  } catch {
    /* a browser that keeps nothing keeps no keys to take back either */
  }
};
export const wasForgotten = (recordId: string): boolean => readForgotten().includes(recordId);
/** Every record removed from this browser on purpose (the account copy carries them: review S13). */
export const forgottenIds = (): string[] => readForgotten();

/** Records brought back from a file after being removed, and when (the account copy carries them too). */
const RESTORED = 'veilcore.record-keys.restored.v1';
export const restoredIds = (): Record<string, string> => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(RESTORED) ?? '{}');
    return typeof v === 'object' && v !== null && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).filter((e): e is [string, string] => typeof e[1] === 'string'))
      : {};
  } catch {
    return {};
  }
};
/** When each record was removed on purpose, where this browser knows (review New-7). */
const FORGOTTEN_AT = 'veilcore.record-keys.forgotten-at.v1';
export const forgottenAt = (): Record<string, string> => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(FORGOTTEN_AT) ?? '{}');
    return typeof v === 'object' && v !== null && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).filter((e): e is [string, string] => typeof e[1] === 'string'))
      : {};
  } catch {
    return {};
  }
};
/**
 * Note that a record was brought back after a deletion (a file restore, "Bring them anyway", "Keep
 * it here"): the account copy then lists it as restored, and the later date wins.
 */
export const noteRestored = (recordId: string): void => {
  try {
    localStorage.setItem(RESTORED, JSON.stringify({ ...restoredIds(), [recordId]: new Date().toISOString() }));
  } catch {
    /* the copy keeps the deletion; the record stays here */
  }
};

/**
 * Told when a record's keys are deleted from this browser, with the secret they held: records.ts
 * takes the same secret out of every copy of the record this browser stores in readable form (a
 * record kept on this device only, one waiting to be sent), so the secret is in no stored value
 * afterwards (removed-keys.test.ts). Registered by records.ts, which imports this module.
 */
const forgetListeners = new Set<(recordId: string, recordSecret: string) => void>();
export const onKeysForgotten = (f: (recordId: string, recordSecret: string) => void): (() => void) => {
  forgetListeners.add(f);
  return () => forgetListeners.delete(f);
};

/** Delete a record's keys from this browser. The UI asks first, and says what is lost. */
export const forgetKeys = (recordId: string): void => {
  const secret = (readAll()[recordId] ?? sessionOnly[recordId])?.recordSecret;
  if (!wasForgotten(recordId)) writeForgotten([...readForgotten(), recordId]);
  // When, stamped now (review New-7): the account copy keeps the latest of a deletion and a restore.
  try {
    localStorage.setItem(FORGOTTEN_AT, JSON.stringify({ ...forgottenAt(), [recordId]: new Date().toISOString() }));
  } catch {
    /* the copy dates it when it next saves */
  }
  const all = readAll();
  delete all[recordId];
  const { [recordId]: _dropped, ...rest } = sessionOnly;
  void _dropped;
  sessionOnly = rest;
  writeAll(all, recordId);
  if (secret) for (const f of forgetListeners) f(recordId, secret);
  changed();
};

/**
 * Whether a record made with these keys is kept anywhere this browser knows of (records.ts says).
 * Until that is registered every key counts as in use: a key too many is harmless, one too few
 * can't be made again.
 */
let recordKept: (recordId: string) => boolean = () => true;
export const setRecordKept = (f: (recordId: string) => boolean): void => {
  recordKept = f;
};

/**
 * Undo the keys made for a record that came to nothing (sealing failed, too large, refused before
 * it was kept). Does nothing while the record is kept: a save that failed says nothing about that,
 * as a new record stays here and is sent again. Every undo uses this one; forgetKeys is only for
 * the holder's own choice, or for a record already deleted (record-key-kept.test.ts checks).
 */
export const forgetUnusedKeys = (recordId: string): void => {
  if (!recordKept(recordId)) forgetKeys(recordId);
};

const subscribe = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

// Another tab saved or forgot keys: show what is stored now.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) changed();
  });
}

/** React: the keys this browser holds, by record id. */
export const useRecordKeys = (): Record<string, RecordKeys> => useSyncExternalStore(subscribe, () => snapshot);

/** Tests only. */
export const __resetRecordKeysForTests = (): void => {
  sessionOnly = {};
  snapshot = {};
};
