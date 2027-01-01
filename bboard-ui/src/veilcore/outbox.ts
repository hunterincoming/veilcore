// Records this browser has and VeilCore's registry doesn't yet (round 3, L1, L11, L12).
//
// Nothing is sealed and sent under a vault key until that key is in a backup the app has
// checked: a key that died before its first backup (a private window closed, site data
// cleared) used to become the only key the registry accepted for the holder, and lock them
// out everywhere. So a record made, or changed, before the backup is checked waits here,
// in this browser's storage, and is shown as "not saved yet". So does a new record the
// registry couldn't take just now (offline, a rate limit, a key it won't accept): it used to
// be shown, then reloaded away, with everything typed into it.
//
// Also kept here: the name given to a delivery's recipient while the record it went from
// was saved before sealing and waits for the backup (L11). A change to such a record can't
// be saved until then; the name isn't a change to it, so it waits beside it instead of being
// refused and lost.
//
// Kept per holder key, so Start over (a new key) doesn't show another set's drafts, and
// restoring the key brings them back. What is kept is what this browser already shows; it
// never leaves the browser except in the save it waits for.
// SPDX-License-Identifier: Apache-2.0

import { holderKeyIfAny } from './holder';
import { isObject, isString } from './json';
import { joinCopies, same, sameContents } from './kept-copy';

const OUTBOX = 'veilcore.outbox.v1';
const NAMES = 'veilcore.outbox-names.v1';
const OFFER_KEYS = 'veilcore.outbox-offer-keys.v1';
const SAMPLE_NUMBERS = 'veilcore.outbox-sample-numbers.v1';

type PerHolder<T> = Record<string, Record<string, T>>;

/**
 * What storage refused (full): what this page added or changed since, and what it let go, joined
 * with what storage holds at each read (kept-copy.ts; `base`: what storage held when it refused),
 * so neither is lost from sight and another tab's writes stay. `removed` goes only while storage
 * still has the copy that was to go.
 */
type Unsaved = {
  readonly set: PerHolder<unknown>;
  readonly base: PerHolder<unknown>;
  readonly removed: ReadonlySet<string>;
};
const unsaved = new Map<string, Unsaved>();

/**
 * In the queue in place of a record its holder let go of for good (records.ts discardUnsaved), so
 * another tab still showing it neither keeps nor sends it, and says so. It holds no id, so a tab
 * running an older build passes over it.
 */
type Discard = { readonly discarded: number };
const isDiscard = (v: unknown): v is Discard => isObject(v) && typeof v.discarded === 'number' && v.id === undefined;
/** How long it is kept: a tab left open longer than this without a sync is not expected. */
const DISCARD_KEPT_MS = 30 * 24 * 60 * 60 * 1000;

/** Two values kept under one id: a record is joined, a map by delivery has both sides' entries. */
const joinValues = (base: unknown, mine: unknown, theirs: unknown): unknown => {
  if (!isObject(mine) || !isObject(theirs)) return mine;
  if (isDiscard(mine)) return mine;
  // Put back on purpose over the mark that was there (undiscard), or let go of by another tab since.
  if (isDiscard(theirs)) return same(base, theirs) ? mine : theirs;
  if (isString(mine.id) && isString(theirs.id)) return joinCopies(isObject(base) ? base : undefined, mine, theirs);
  return { ...theirs, ...mine };
};

const onDisk = <T>(storageKey: string): PerHolder<T> => {
  try {
    const raw = localStorage.getItem(storageKey);
    const v: unknown = raw === null ? {} : JSON.parse(raw);
    return isObject(v) ? (v as PerHolder<T>) : {};
  } catch {
    return {};
  }
};

const readAll = <T>(storageKey: string): PerHolder<T> => {
  const all = onDisk<T>(storageKey);
  const u = unsaved.get(storageKey);
  if (!u) return all;
  for (const [h, m] of Object.entries(u.set)) {
    const there: Record<string, T> = isObject(all[h]) ? all[h] : {};
    all[h] = there;
    for (const [id, v] of Object.entries(m)) there[id] = joinValues(u.base[h]?.[id], v, there[id]) as T;
  }
  for (const entry of u.removed) {
    const [h, id] = entry.split('\n');
    // Only the copy that was to go: another tab may have added to it since.
    if (all[h] && same(all[h][id], u.base[h]?.[id])) delete all[h][id];
  }
  return all;
};

const writeAll = <T>(storageKey: string, all: PerHolder<T>): void => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(all));
    unsaved.delete(storageKey);
  } catch {
    const disk = onDisk<T>(storageKey);
    const set: PerHolder<unknown> = {};
    const removed = new Set<string>();
    for (const [h, m] of Object.entries(all))
      for (const [id, v] of Object.entries(m)) if (!same(disk[h]?.[id], v)) (set[h] ??= {})[id] = v;
    for (const [h, m] of Object.entries(disk))
      for (const id of Object.keys(m)) if (!(all[h] && id in all[h])) removed.add(`${h}\n${id}`);
    unsaved.set(storageKey, { set, base: disk, removed });
  }
};

/** Whether the waiting copy of this record is only in this page's memory: closing the page loses it. */
export const onlyOnPage = (id: string): boolean => {
  const h = holderKeyIfAny()?.toLowerCase();
  return !!h && !!unsaved.get(OUTBOX)?.set[h] && id in unsaved.get(OUTBOX)!.set[h];
};

/** The per-holder stores of this module, by storage name (all keyed by holder key, lower case). */
const DEVICE_ONLY_NAME = 'veilcore.device-only.v1';
const DEVICE_ONLY_BACKED_NAME = 'veilcore.device-only-backup.v1';
/** Corrections being checked (records.ts UNSURE_KEY): kept per holder key too, in localStorage only. */
const UNSURE_NAME = 'veilcore.unsure.v1';

/**
 * Everything this browser keeps per holder key, moved from one key to another: documents kept on
 * this device only and their backup marks, records waiting to be sent with the names and delivery
 * keys beside them, and corrections still being checked. Used when the locks were changed
 * (hand-over.ts) and when a device on the old key opens the new backup (backup.ts restoreAny).
 * In a browser that keeps nothing (storage full or blocked), this page's memory copy moves too.
 * Another key's entries are left as they are; an entry already under the new key is kept and the
 * old one merged under it.
 */
export const moveHolderStores = (from: string, to: string): void => {
  const f = from.toLowerCase();
  const t = to.toLowerCase();
  if (f === t) return;
  for (const name of [DEVICE_ONLY_NAME, DEVICE_ONLY_BACKED_NAME, OUTBOX, NAMES, OFFER_KEYS, SAMPLE_NUMBERS]) {
    const all = readAll<unknown>(name);
    if (!(f in all)) continue;
    const moved: Record<string, unknown> = isObject(all[f]) ? { ...all[f] } : {};
    for (const [id, v] of Object.entries(isObject(all[t]) ? all[t] : {}))
      moved[id] = id in moved ? joinValues(undefined, v, moved[id]) : v;
    delete all[f];
    all[t] = moved;
    writeAll(name, all);
  }
  try {
    const raw = localStorage.getItem(UNSURE_NAME);
    const all: unknown = raw ? JSON.parse(raw) : null;
    if (isObject(all) && f in all) {
      const next: Record<string, unknown> = {
        ...all,
        [t]: { ...(isObject(all[f]) ? all[f] : {}), ...(isObject(all[t]) ? all[t] : {}) },
      };
      delete next[f];
      localStorage.setItem(UNSURE_NAME, JSON.stringify(next));
    }
  } catch {
    /* unreadable or blocked: left as it is */
  }
};

const mine = <T>(storageKey: string): Record<string, T> => {
  const h = holderKeyIfAny();
  if (!h) return {};
  const v = readAll<T>(storageKey)[h.toLowerCase()];
  return isObject(v) ? v : {};
};

const setMine = <T>(storageKey: string, next: Record<string, T>): void => {
  const h = holderKeyIfAny();
  if (!h) return;
  const all = readAll<T>(storageKey);
  if (Object.keys(next).length) all[h.toLowerCase()] = next;
  else delete all[h.toLowerCase()];
  writeAll(storageKey, all);
};

/**
 * The records waiting here for this holder, by id. Never one whose id is kept on this device
 * only (below), whatever is stored under it here: the queue's reader checks again each time it
 * is read, so nothing that got into the queue under such an id is ever handed to a save.
 */
export const outboxRecords = (): Record<string, Record<string, unknown>> => {
  const local = mine<unknown>(DEVICE_ONLY);
  const out: Record<string, Record<string, unknown>> = {};
  for (const [id, r] of Object.entries(mine<unknown>(OUTBOX)))
    if (isObject(r) && r.id === id && !(id in local) && !isDeviceOnly(r)) out[id] = r;
  return out;
};

/** Write the queue's records, with the marks of those let go of beside them. */
const writeQueue = (here: Record<string, Record<string, unknown>>): void => {
  const marks = Object.entries(mine<unknown>(OUTBOX)).filter(
    ([id, v]) => isDiscard(v) && !(id in here) && Date.now() - v.discarded < DISCARD_KEPT_MS,
  );
  setMine<unknown>(OUTBOX, { ...Object.fromEntries(marks), ...here });
};

/** Whether the holder let go of this record for good in this browser. */
export const isDiscarded = (id: string): boolean => isDiscard(mine<unknown>(OUTBOX)[id]);

/** Whether storage itself still has a copy of this record waiting, so a reload would bring it back. */
export const stillStored = (id: string): boolean => {
  const v = waitingInStorage()?.[id];
  return v !== undefined && !isDiscard(v);
};

/**
 * Take a record out of the queue for good. False, and nothing is changed, when storage is full and
 * still holds it: a mark kept only in this page's memory could later take away a record put back on
 * purpose in another tab, and wouldn't outlive this page.
 */
export const discardFromOutbox = (id: string): boolean => {
  const before = mine<unknown>(OUTBOX);
  setMine(OUTBOX, { ...before, [id]: { discarded: Date.now() } satisfies Discard });
  if (stillStored(id)) {
    setMine(OUTBOX, before);
    return false;
  }
  seenWaiting.delete(id);
  if (!unsaved.has(OUTBOX)) return true;
  // Never stored, so no other tab took it from there and there is nothing to mark.
  delete before[id];
  setMine(OUTBOX, before);
  return true;
};

/** The holder put these back on purpose (a backup file): kept and sent again like any other. */
export const undiscard = (ids: readonly string[]): void => {
  const here = mine<unknown>(OUTBOX);
  const hit = ids.filter((id) => isDiscard(here[id]));
  for (const id of hit) delete here[id];
  if (hit.length) setMine(OUTBOX, here);
};

/** Take these ids out of the queue as stored, readable there or not. */
const purgeFromOutbox = (ids: readonly string[]): void => {
  const stored = mine<unknown>(OUTBOX);
  const hit = ids.filter((id) => id in stored);
  if (hit.length === 0) return;
  for (const id of hit) {
    delete stored[id];
    seenWaiting.delete(id);
  }
  setMine(OUTBOX, stored);
};

/**
 * Whatever sits in the send queue under the id of a record kept on this device only is taken
 * out of it. Run before anything is done with such a record (shown, kept, deleted): a copy left
 * in the queue would be sent the moment the id stopped being kept here.
 */
export const purgeDeviceOnlyFromOutbox = (): void => purgeFromOutbox(Object.keys(mine<unknown>(DEVICE_ONLY)));

export const inOutbox = (id: string): boolean => id in outboxRecords();

/**
 * Keep these records here until the registry has them, joined with any copy kept already
 * (kept-copy.ts). Never a record kept on this device only (below): this is the queue of what waits
 * to be sent.
 */
/**
 * What a record is kept as here (records.ts sets it): never with the secrets of a record whose
 * keys were removed from this browser. The page's copy can hold them again, read from the record's
 * locked copy at VeilCore; the readable copy kept here never does (clear-really-clears.test.ts).
 */
type Scrub = (r: Record<string, unknown>) => Record<string, unknown>;
let scrub: Scrub = (r) => r;
export const scrubBeforeKeeping = (f: Scrub): void => {
  scrub = f;
};

export const putInOutbox = (records: readonly Record<string, unknown>[]): void => {
  const sendable = records.filter(
    (r) => !neverSend(r) && !namesDeviceOnly(r) && !(isString(r.id) && isDiscarded(r.id)),
  );
  if (sendable.length === 0) return;
  const here = outboxRecords();
  for (const r of sendable)
    if (isString(r.id)) here[r.id] = scrub(here[r.id] ? joinCopies(held.get(r.id), r, here[r.id]) : r);
  writeQueue(here);
  noteWaiting();
};

// The queue is the one place a change not yet on VeilCore is kept. It is written before anything is
// sent, only what is in it is sent, and it leaves when VeilCore has exactly that (records.ts
// settle). Two copies beside it say what "a change" is:

/** Each record as VeilCore has it, as far as this page knows: last read from it, or taken by it. */
const known = new Map<string, Record<string, unknown>>();
/** Each record as this page last had it in step with the queue, or with VeilCore when none waits. */
const held = new Map<string, Record<string, unknown>>();
/** Ids this page has seen waiting in storage, which it hasn't taken out itself. */
const seenWaiting = new Set<string>();

/** VeilCore's copy of a record as this page knows it: what a change made here is joined from. */
export const knownCopy = (id: string): Record<string, unknown> | undefined => known.get(id);

/** What waits in storage itself for this holder; undefined when storage can't be read, which says nothing. */
const waitingInStorage = (): Record<string, unknown> | undefined => {
  const h = holderKeyIfAny()?.toLowerCase();
  if (!h) return undefined;
  try {
    const all: unknown = JSON.parse(localStorage.getItem(OUTBOX) ?? '{}');
    const mine = isObject(all) ? all[h] : undefined;
    return isObject(mine) ? mine : {};
  } catch {
    return undefined;
  }
};
const noteWaiting = (): void => {
  for (const [id, v] of Object.entries(waitingInStorage() ?? {})) if (!isDiscard(v)) seenWaiting.add(id);
};

/** The page shows these copies now, from this browser's storage. */
export const noteHeld = (records: readonly Record<string, unknown>[]): void => {
  for (const r of records) if (isString(r.id)) held.set(r.id, r);
  noteWaiting();
};

/** VeilCore has these copies; `waiting`: ids the queue has something newer for, which stays what the page is in step with. */
export const noteKnown = (
  records: readonly Record<string, unknown>[],
  waiting: (id: string) => boolean = () => false,
): void => {
  for (const r of records)
    if (isString(r.id)) {
      known.set(r.id, r);
      if (!waiting(r.id)) held.set(r.id, r);
    }
};

/**
 * Bring the page and the queue in step, before every save: what this page changed since goes into
 * the queue, joined with what waits there (kept-copy.ts), and the result is the page's copy too. So a
 * change is in this browser's storage before it is sent, and the next tab to write here joins it.
 * (Two tabs writing in the very same instant can still miss each other, as browser storage has no lock
 * for this: the one overwritten is written again with that tab's next save.) `skip`: ids whose row at
 * VeilCore stands as it is. The same list when nothing changed.
 */
export const joinWaiting = <T extends Record<string, unknown>>(records: T[], skip: (id: string) => boolean): T[] => {
  const here = outboxRecords();
  const stored = waitingInStorage();
  let write = unsaved.has(OUTBOX); // refused before: tried again, there may be room now
  let changed = false;
  const next = records.map((r) => {
    if (!isString(r.id) || neverSend(r) || skip(r.id) || isDiscarded(r.id)) return r;
    const id = r.id;
    const was = held.get(id);
    const waiting = here[id];
    if (!waiting) {
      // It waited, and another tab's save of it landed: VeilCore has what this page last had in step.
      if (was && stored && seenWaiting.delete(id)) known.set(id, was);
      if (!was || r === was) return r;
      if (!sameContents(was, r) && !namesDeviceOnly(r)) {
        here[id] = scrub(r);
        write = true;
      }
      held.set(id, r);
      return r;
    }
    if (waiting.recordFingerprint !== r.recordFingerprint) return r;
    const joined = joinCopies(was, r, waiting) as T;
    const keep = scrub(joined);
    if (!same(keep, waiting)) {
      here[id] = keep;
      write = true;
    }
    const mine = same(joined, r) ? r : joined;
    if (mine !== r) changed = true;
    held.set(id, mine);
    return mine;
  });
  if (write) writeQueue(here);
  noteWaiting();
  return changed ? next : records;
};

/** What waits for this record, as it is now that VeilCore was read: `copy`, or nothing when that is VeilCore's own. */
export const setWaiting = (id: string, copy: Record<string, unknown>, needed: boolean): void => {
  const here = outboxRecords();
  held.set(id, copy);
  if (!needed) return takeFromOutbox([id]);
  const keep = scrub(copy);
  if (same(keep, here[id])) return;
  here[id] = keep;
  writeQueue(here);
  noteWaiting();
};

/** takeFromOutbox, only for copies still as they were sent. */
export const takeUnchanged = (sent: readonly Record<string, unknown>[]): void => {
  const here = outboxRecords();
  takeFromOutbox(
    sent.flatMap((r) => (isString(r.id) && here[r.id] && sameContents(here[r.id], scrub(r)) ? [r.id] : [])),
  );
};

/** The registry has these now (or they were let go): no longer kept here. */
export const takeFromOutbox = (ids: readonly string[]): void => {
  const here = outboxRecords();
  let changed = false;
  for (const id of ids) {
    seenWaiting.delete(id);
    if (id in here) {
      delete here[id];
      changed = true;
    }
  }
  if (changed) writeQueue(here);
};

// ---- records kept on this device only (docs/device-only-records.md) ----------------------------
//
// A document record its holder chose to keep here and in the backup file only. Its proof code is
// dated like any record's (the dating row: id, proof code, key binding); its fields are never
// sealed for the registry and never sent, by any save. It is NOT kept in the outbox above, on
// purpose: the outbox is the queue of what waits to be sent, and a tab still running an older
// build of the site sends whatever it finds there. These live under a key of their own, which
// only code that knows never to send them reads.

const DEVICE_ONLY = 'veilcore.device-only.v1';

/** Whether a record is marked as kept on this device only (`deviceOnly: true`, set when it is sealed). */
export const isDeviceOnly = (r: unknown): boolean => isObject(r) && r.deviceOnly === true;

/** The records kept on this device only, for this holder, by id. */
export const deviceOnlyRecords = (): Record<string, Record<string, unknown>> => {
  const out: Record<string, Record<string, unknown>> = {};
  for (const [id, r] of Object.entries(mine<unknown>(DEVICE_ONLY)))
    if (isObject(r) && r.id === id && isDeviceOnly(r)) out[id] = r;
  return out;
};

/**
 * Every entry kept under the device-only key for this holder, as stored: readable as a record
 * or not (records.ts damagedDeviceOnly). An entry that can't be read is still never sent.
 */
export const deviceOnlyRaw = (): Record<string, unknown> => ({ ...mine<unknown>(DEVICE_ONLY) });

/** By id alone, from this browser's own store: so a damaged entry's id is never sendable either. */
export const keptOnDeviceOnly = (id: string): boolean => id in mine<unknown>(DEVICE_ONLY);

/** Put a stored entry back as it was (a restore of one that couldn't be read): never over one already here. */
export const keepRawOnDevice = (entries: Readonly<Record<string, unknown>>): void => {
  const here = mine<unknown>(DEVICE_ONLY);
  const fresh = Object.entries(entries).filter(([id]) => !(id in here) && !(id in mine<unknown>(OUTBOX)));
  if (fresh.length === 0) return;
  for (const [id, raw] of fresh) here[id] = raw;
  setMine(DEVICE_ONLY, here);
};

/**
 * Whether this id is a record kept on this device only. This is the test every outgoing path
 * uses, by id and from this browser's own store: never from what a record object says about
 * itself (a row the registry sent could say anything), and never from the registry's answer.
 */
export const neverSend = (r: unknown): boolean =>
  isDeviceOnly(r) || (isObject(r) && isString(r.id) && keptOnDeviceOnly(r.id));

/** The record ids a record names: what a document says it is about, and a plant's or animal's parents. */
const namedIds = (r: Record<string, unknown>): string[] => {
  const ids = (list: unknown): unknown[] =>
    Array.isArray(list) ? list.map((x: unknown) => (isObject(x) ? x.recordId : undefined)) : [];
  return [...ids(isObject(r.document) ? r.document.about : undefined), ...ids(r.parents)].filter(isString);
};

/**
 * Whether a record that leaves this device names a record kept on this device only
 * (docs/device-only-records.md, "Named by another record"). What a record names is sealed into
 * its locked copy, which goes to the registry: the named record's title and ID would go with
 * it. So such a record is never made, queued or sent. A record that is itself kept on this
 * device may name one: nothing of it leaves. `alsoKept` adds ids about to be kept here (a
 * restore that brings both records in one file).
 */
export const namesDeviceOnly = (r: unknown, alsoKept?: ReadonlySet<string>): boolean =>
  isObject(r) && !neverSend(r) && namedIds(r).some((id) => keptOnDeviceOnly(id) || alsoKept?.has(id) === true);

/** Take a record off this device (the holder's own choice: records.ts deleteDeviceOnly). */
export const dropFromDevice = (id: string): void => {
  // First, while the id is still kept here: nothing under it stays in the send queue.
  purgeFromOutbox([id]);
  const here = mine<unknown>(DEVICE_ONLY);
  if (id in here) {
    delete here[id];
    setMine(DEVICE_ONLY, here);
  }
  const backed = mine<unknown>(DEVICE_ONLY_BACKED);
  if (id in backed) {
    delete backed[id];
    setMine(DEVICE_ONLY_BACKED, backed);
  }
};

// Which of them are in a backup file the holder has checked, by id and proof code. Until one
// is, this browser holds its only copy, and its page says so.
const DEVICE_ONLY_BACKED = 'veilcore.device-only-backup.v1';

export const deviceOnlyInBackup = (id: string, recordFingerprint: string | undefined): boolean =>
  !!recordFingerprint && mine<unknown>(DEVICE_ONLY_BACKED)[id] === recordFingerprint;

export const markDeviceOnlyInBackup = (prints: Readonly<Record<string, string>>): void => {
  if (Object.keys(prints).length === 0) return;
  setMine(DEVICE_ONLY_BACKED, { ...mine<unknown>(DEVICE_ONLY_BACKED), ...prints });
};

/** Keep these records on this device (replacing any kept copy). Only records marked `deviceOnly`. */
export const keepOnDevice = (records: readonly Record<string, unknown>[]): void => {
  const marked = records.filter((r) => isDeviceOnly(r) && isString(r.id));
  if (marked.length === 0) return;
  const here = mine<unknown>(DEVICE_ONLY);
  for (const r of marked) here[r.id as string] = scrub(r);
  setMine(DEVICE_ONLY, here);
  purgeFromOutbox(marked.map((r) => r.id as string));
};

/** A map per record id of strings per transfer id, as kept under storageKey. */
const pairsIn = (storageKey: string): Record<string, Record<string, string>> => {
  const out: Record<string, Record<string, string>> = {};
  for (const [id, m] of Object.entries(mine<unknown>(storageKey))) {
    if (!isObject(m)) continue;
    const pairs = Object.fromEntries(Object.entries(m).filter((e): e is [string, string] => isString(e[1])));
    if (Object.keys(pairs).length) out[id] = pairs;
  }
  return out;
};

const keepPair = (storageKey: string, recordId: string, transferId: string, value: string): void => {
  const here = pairsIn(storageKey);
  here[recordId] = { ...(here[recordId] ?? {}), [transferId]: value };
  setMine(storageKey, here);
};

const dropPairs = (storageKey: string, recordId: string): void => {
  const here = pairsIn(storageKey);
  if (!(recordId in here)) return;
  delete here[recordId];
  setMine(storageKey, here);
};

/** Names given to recipients, by record id and transfer id, waiting for their record (L11). */
export const outboxNames = (): Record<string, Record<string, string>> => pairsIn(NAMES);

export const keepName = (recordId: string, transferId: string, name: string): void =>
  keepPair(NAMES, recordId, transferId, name);

/** These names are in the record's sealed copy now. */
export const dropNames = (recordId: string): void => dropPairs(NAMES, recordId);

/**
 * Each delivery's offer key (CONTRACT.md #27), by record id and transfer id, waiting the same
 * way for a record saved before sealing: it goes into the record's sealed copy (offerKeys)
 * when the record is locked. Until then the lab code kept in this browser and the backup
 * file (transfers.ts rememberSentCode) has it too.
 */
export const outboxOfferKeys = (): Record<string, Record<string, string>> => pairsIn(OFFER_KEYS);

export const keepOfferKey = (recordId: string, transferId: string, offerKey: string): void =>
  keepPair(OFFER_KEYS, recordId, transferId, offerKey);

/** These offer keys are in the record's sealed copy now. */
export const dropOfferKeys = (recordId: string): void => dropPairs(OFFER_KEYS, recordId);

/** The sample number each delivery went out under (sample-number.ts), waiting the same way. */
export const outboxSampleNumbers = (): Record<string, Record<string, string>> => pairsIn(SAMPLE_NUMBERS);

export const keepSampleNumber = (recordId: string, transferId: string, sampleNumber: string): void =>
  keepPair(SAMPLE_NUMBERS, recordId, transferId, sampleNumber);

/** These sample numbers are in the record's sealed copy now. */
export const dropSampleNumbers = (recordId: string): void => dropPairs(SAMPLE_NUMBERS, recordId);

/**
 * Calls sent from this browser whose sending couldn't be confirmed (chain/pending-calls.ts), by
 * transaction identifier: kept beside the outbox so a reload keeps watching for them, and keeps
 * the same call from being sent twice while it can still land. For this browser, not per holder:
 * a transaction sent from here is pending whoever opens the app next. What is kept is what the
 * page already showed (the transaction, its lifetime, which records); it never leaves the browser.
 */
const UNCONFIRMED = 'veilcore.outbox-unconfirmed.v1';

/** The list as last saved in storage, without this page's unsaved changes. */
const unconfirmedCallsOnDisk = (): Record<string, unknown> => {
  try {
    const raw = localStorage.getItem(UNCONFIRMED);
    if (raw === null) return {};
    const v: unknown = JSON.parse(raw);
    return isObject(v) ? v : {};
  } catch {
    return {};
  }
};

/**
 * This page's changes to the list that storage refused (full): the calls it added or changed, and
 * the ones it let go. Never a copy of the whole list: what other tabs save meanwhile stays
 * visible here and is kept by this page's next write.
 */
type UnsavedCalls = { readonly set: Record<string, unknown>; readonly removed: ReadonlySet<string> };
let unsavedCalls: UnsavedCalls | undefined;

const withChanges = (
  saved: Readonly<Record<string, unknown>>,
  u: UnsavedCalls | undefined,
): Record<string, unknown> => {
  const out: Record<string, unknown> = { ...saved };
  if (!u) return out;
  for (const id of u.removed) delete out[id];
  return Object.assign(out, u.set);
};

/**
 * The list this page goes by: what storage holds now (whichever tab saved it), with this page's
 * unsaved changes over it. A failed write never makes this page forget a call that may still land,
 * and never hides one another tab saved.
 */
export const unconfirmedCallsStored = (): Record<string, unknown> =>
  withChanges(unconfirmedCallsOnDisk(), unsavedCalls);

/** Whether this call is in the list as saved in storage, so a reload still has it (proof-underway.ts). */
export const unconfirmedCallSaved = (identifier: string): boolean =>
  Object.hasOwn(unconfirmedCallsOnDisk(), identifier);

/**
 * Save the list as this page wants it (`all`, made from unconfirmedCallsStored). Only what this page
 * changed is applied, over the list as storage holds it at this moment: read, merge, write, never a
 * copy from memory written over another tab's calls. If storage refuses, the changes are kept to
 * be applied with the next write.
 */
export const storeUnconfirmedCalls = (all: Readonly<Record<string, unknown>>): void => {
  const before = unconfirmedCallsStored();
  const set: Record<string, unknown> = { ...(unsavedCalls?.set ?? {}) };
  const removed = new Set(unsavedCalls?.removed ?? []);
  for (const [id, v] of Object.entries(all))
    if (!Object.hasOwn(before, id) || !same(before[id], v)) {
      set[id] = v;
      removed.delete(id);
    }
  for (const id of Object.keys(before))
    if (!Object.hasOwn(all, id)) {
      delete set[id];
      removed.add(id);
    }
  const saved = unconfirmedCallsOnDisk();
  const next = withChanges(saved, { set, removed });
  try {
    if (Object.keys(next).length) localStorage.setItem(UNCONFIRMED, JSON.stringify(next));
    else localStorage.removeItem(UNCONFIRMED);
    unsavedCalls = undefined;
  } catch {
    // Keep only what still differs from storage: a removal of something storage doesn't hold, or
    // an entry it already holds as is, is nothing to apply later.
    for (const id of [...removed]) if (!Object.hasOwn(saved, id)) removed.delete(id);
    for (const id of Object.keys(set)) if (Object.hasOwn(saved, id) && same(saved[id], set[id])) delete set[id];
    unsavedCalls = Object.keys(set).length || removed.size ? { set, removed } : undefined;
  }
};
