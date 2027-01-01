// VeilCore licensing store — a license is a first-class instrument with a lifecycle,
// attached to a cultivar record and its report fingerprint. Saved to the registry.
// Records obligations; never moves money. Signing here records a time, not a
// cryptographic signature, and in the demo settlement is simulated.
// SPDX-License-Identifier: Apache-2.0

import { useSyncExternalStore } from 'react';
import { encumberWithAnswer, discharge as dischargeRecord } from './lineage';
import { getRecord } from './records';
import { keptOnDeviceOnly } from './outbox';
import { store, type SaveResult } from './store';
import { reportSave } from './save-status';
import { holderPartyId, holderRequestsPaused } from './holder';
import { canonicalise, newNonce } from './commitment';
import { sameContents, same } from './kept-copy';
import {
  deleteLicenses,
  isOwnCopy,
  OLDER_COPY_WORDS,
  onRowsFree,
  licenseStateOnRegistry,
  UNANSWERED_REASON,
  lockedRowsOf,
  makeVaultIfSafe,
  onSealedStateChange,
  rowStateOf,
  savedSinceRead,
  takeOlderCopy,
  type LockedRow,
} from './api-store';
import { beneficiaryId, onVaultChange, useVaultNeedsBackup, vaultKeyIfAny, vaultNeedsBackup } from './vault';
import { BACKUP_FIRST_REASON } from './api-store';
import { enT, forKind, labelOr, type RecordKind, type Translator } from '../i18n/translate';
import type { AppKey } from '../i18n/app/en';
import {
  currencyOf,
  hasOffspringRoyalty,
  isControlledTerms,
  isNewTerms,
  offspringOf,
  ruleOf,
  ruleText,
  scheduleOf,
  periodLabel,
  type RoyaltyTermsFields,
} from './royalty-terms';
import { formatMoney } from './money';

export type LicenseState = 'draft' | 'sent' | 'active' | 'expired' | 'revoked';

// An agreement is always the same instrument (same lifecycle, same hash-binding, same
// hub) — `type` only changes which terms it carries and whether money is in play.
export type AgreementType = 'license' | 'lab-transfer' | 'breeder-share';

// What the licensee may do, and what a royalty is charged per, depend on what the record is
// about: a plant is cultivated and propagated from cuttings or seed; an animal is bred, and its
// semen or embryos collected and sold; a strain (a microbe, a cell line) is used, subcultured,
// and the source of derived strains. Each kind gets its own words (RIGHTS_FOR, BASES_FOR), so a
// cattle deal never says "cultivate" and a yeast deal never says "per plant". The terms are
// sealed as written, so an agreement made before this keeps the values it had.
export type Rights =
  | 'cultivate'
  | 'cultivate+propagate'
  | 'breed'
  | 'breed+collect'
  | 'breed+sell'
  | 'use'
  | 'use+subculture'
  | 'use+derive'
  | 'full-transfer';
export type UnitBasis = 'per-plant' | 'per-harvest' | 'per-dose' | 'per-offspring' | 'per-batch' | 'per-unit-sold';

/** The rights a license on each kind of record can grant, narrowest first. */
export const RIGHTS_FOR: Record<RecordKind, readonly Rights[]> = {
  plant: ['cultivate', 'cultivate+propagate', 'full-transfer'],
  animal: ['breed', 'breed+collect', 'breed+sell', 'full-transfer'],
  strain: ['use', 'use+subculture', 'use+derive', 'full-transfer'],
};

/** What a royalty on each kind of record can be charged per. */
export const BASES_FOR: Record<RecordKind, readonly UnitBasis[]> = {
  plant: ['per-plant', 'per-harvest', 'per-unit-sold'],
  animal: ['per-dose', 'per-offspring', 'per-unit-sold'],
  strain: ['per-batch', 'per-unit-sold'],
};

const ALL_BASES: readonly string[] = [...new Set(Object.values(BASES_FOR).flat())];

/** The kind of record an agreement's terms are about (absent: a plant). */
export const subjectOf = (t: Pick<LicenseTerms, 'subject'> | undefined): RecordKind => t?.subject ?? 'plant';
export type LabPurpose = 'tissue-culture' | 'propagation' | 'dna-testing' | 'storage';

export type LicenseTerms = RoyaltyTermsFields & {
  /**
   * What the record is about, sealed with the terms so the licensee's page (which doesn't hold
   * the record) words them the same way. Absent means a plant: every agreement made before
   * animals and strains could be licensed, unchanged.
   */
  subject?: Exclude<RecordKind, 'plant'>;
  /**
   * The licensor's answer to "Is this cannabis, hemp or another controlled plant?", sealed with
   * the terms so the licensee's page shows the same warnings. Absent on terms made before it was
   * asked (the record's species then decides, royalty-terms.ts isControlledTerms).
   */
  controlled?: boolean;
  // shared across every agreement type
  licensee: string; // the counterparty (licensee / receiving lab / receiving breeder)
  startDate: string;
  endDate: string;
  extraTerms: string;
  // license agreement (commercial deal)
  rights: Rights;
  territory: string;
  royaltyType: 'percent' | 'flat';
  royaltyAmount: string; // percent value or flat fee
  unitBasis: UnitBasis;
  sublicensable: boolean;
  exclusive: boolean;
  // lab transfer (custody, not commerce)
  labPurpose?: LabPurpose;
  noPropagationBeyondPurpose?: boolean;
  onCompletion?: 'return' | 'destroy';
  confidentiality?: boolean;
  // breeder share (sharing material with another breeder)
  mayBreed?: boolean;
  mayDistribute?: boolean;
  attributionRequired?: boolean;
  offspringRoyaltyPct?: string;
};

export type RoyaltyEntry = { at: number; input: number; note: string; amountOwed: number };

export type License = {
  id: string; // LIC-XXXX
  /** The number of VeilCore's copy this one was built on (records.ts StrainRecord.rev); never sealed as part of it. */
  rev?: number;
  type: AgreementType;
  recordId: string;
  recordFingerprint: string;
  dnaFingerprint?: string;
  terms: LicenseTerms;
  agreementFingerprint: string;
  /**
   * The random salt in the agreement fingerprint (AGREEMENT_FINGERPRINT_V2). Absent on
   * agreements made before it existed, whose fingerprint is unsalted and stays as made.
   */
  agreementSalt?: string;
  state: LicenseState;
  createdAt: number;
  breederSignedAt?: number;
  licenseeSignedAt?: number;
  /** Party id (one-way hash of the holder key) of the browser that issued it. */
  issuedByParty?: string;
  /** Party id of the browser that marked it counter-signed. */
  countersignedByParty?: string;
  revokedAt?: number;
  revokedReason?: string;
  supersedesId?: string;
  royaltyLog: RoyaltyEntry[];
  /**
   * The royalty on offspring this agreement carries is not registered with VeilCore yet
   * (round 4, F4): the obligation was sent when it was counter-signed and the registry hasn't
   * confirmed it. Until then the public lineage check calls the record clean, so the page says
   * "Royalty protection pending", and this browser sends it again on each sync.
   */
  obligationPending?: boolean;
  /** When the registry confirmed the royalty obligation (round 4, F4). */
  obligationRegisteredAt?: number;
  /**
   * The real license on chain, between two browsers (license-invites.ts), where this site
   * sends transactions. Absent: a practice agreement, as before.
   */
  onChain?: OnChainLicense;
};

/**
 * The issuer's side of a real license: the invite it sent, what the licensee answered, and
 * each transaction, checked on chain before it is kept (license-invites.ts verify*).
 */
export type OnChainLicense = {
  readonly inviteId: string;
  /** The licensee's link token, kept so the issuer can show the link again. */
  readonly acceptToken: string;
  /** The issuer's own token: only it can post the issue. */
  readonly issuerToken: string;
  /** The issuing record's on-chain identity, hex. */
  readonly identity: string;
  readonly label: string;
  readonly invitedAt: number;
  /** The licensee's first step, as this page saw it when it answered with its nonce. */
  readonly commitHash?: string;
  /**
   * This side's public key for the deal (deal.ts), which is also its nonce for the read-aloud
   * code: made and kept before it is posted, never replaced.
   */
  readonly issuerNonce?: string;
  /** The secret half of that key: signs this side's messages and opens the deal's channel. Secret. */
  readonly partySecret?: string;
  /** When the agreement's terms went to the licensee over the deal's channel. */
  readonly termsSentAt?: number;
  /** From the licensee's reveal, checked against commitHash and this record's own head. */
  readonly commitment?: string;
  readonly issuerRecord?: string;
  readonly licenseeNonce?: string;
  /** When this page read the license on chain itself (PENDING or ACTIVE): issued, even if issueTx was lost. */
  readonly issueSeenAt?: number;
  /** When this page read the license gone from the chain after it was issued: revoked or cancelled elsewhere. */
  readonly goneSeenAt?: number;
  readonly issueTx?: string;
  readonly issuedAt?: number;
  /** Set only once the licensee's countersign was read from the chain and left the license ACTIVE. */
  readonly activateTx?: string;
  readonly activatedAt?: number;
  /**
   * When this page read the license ACTIVE on chain itself, under this record's own head,
   * without (or before) a posted transaction that checked out: a junk post can't stall it.
   */
  readonly activeSeenAt?: number;
  readonly revokeTx?: string;
  readonly revokedAt?: number;
  /**
   * Revoked with "Revoke for non-payment", for the report signed `revokedForStatement`. Only so
   * this page can send the signed `revoked` notice again if the first send didn't land: what the
   * record's public check page says is worked out from that notice in the deal, never from this
   * (license-notices.ts dealNotices). Absent for any other revocation, whose reason stays private.
   */
  readonly revokedFor?: 'non-payment';
  readonly revokedForStatement?: string;
  /** Handing this license on to a new holder, while it is under way (hand-on.ts). */
  readonly handOn?: HandOnInvite;
  /** Who held it before, oldest first: each earlier holder's deal, kept for its signed history. */
  readonly previous?: readonly OnChainLicense[];
};

/**
 * The issuer's side of handing a live license on (hand-on.ts): an invite to the new holder,
 * the same handshake as a new license, then the current holder's proposal and this side's
 * approval on chain.
 */
export type HandOnInvite = {
  readonly inviteId: string;
  readonly acceptToken: string;
  readonly issuerToken: string;
  readonly label: string;
  readonly invitedAt: number;
  readonly commitHash?: string;
  /** This side's deal key with the NEW holder (public half = its nonce for the code). */
  readonly issuerNonce?: string;
  readonly partySecret?: string;
  /** The new holder's reveal, checked against commitHash and built on the license's own record. */
  readonly commitment?: string;
  readonly licenseeNonce?: string;
  /** When the terms went to the new holder. */
  readonly termsSentAt?: number;
  /** When the signed 'handon' message went to the current holder. */
  readonly askedAt?: number;
  readonly approveTx?: string;
};

/** A license live on chain: issued and countersigned by the other party's own secret, checked here, not revoked. */
export const liveOnChain = (l: License): boolean =>
  Boolean((l.onChain?.activateTx || l.onChain?.activeSeenAt) && !l.onChain.revokeTx && !l.onChain.goneSeenAt);

/**
 * A stored agreement, checked on the way in.
 *
 * `type` is not required: agreements saved before the field existed are treated as
 * license agreements a few lines below, and demanding it here would delete them.
 */
const isLicense = (v: unknown): v is License => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const l = v as Record<string, unknown>;
  if (typeof l.id !== 'string') return false;
  const str = (x: unknown) => x === undefined || typeof x === 'string';
  const num = (x: unknown) => x === undefined || typeof x === 'number';
  return (
    str(l.type) &&
    str(l.recordId) &&
    str(l.recordFingerprint) &&
    str(l.agreementFingerprint) &&
    str(l.state) &&
    str(l.dnaFingerprint) &&
    num(l.createdAt) &&
    // Terms are needed to show an agreement at all (round 3, L5): one without them is counted
    // as unreadable rather than drawn, where it blanked the whole Agreements page.
    typeof l.terms === 'object' &&
    l.terms !== null &&
    !Array.isArray(l.terms) &&
    (l.royaltyLog === undefined || Array.isArray(l.royaltyLog)) &&
    (l.onChain === undefined || (typeof l.onChain === 'object' && l.onChain !== null && !Array.isArray(l.onChain)))
  );
};

const KEY = 'veilcore.licenses.v1';

let licenses: License[] = [];
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((l) => l());

/**
 * Each agreement as VeilCore has it, as far as this page knows. One that differs from it has a change
 * VeilCore doesn't have yet, which is only on this page: a read joins it onto VeilCore's copy, never
 * replaces it, and it is sent again until VeilCore has it or refuses it by name.
 */
const known = new Map<string, License>();
const unsaved = (l: License): boolean => !sameContents(known.get(l.id), l);

/** Who signed what when, and the real license on chain: each goes with its state. */
const STATE = [
  'state',
  'breederSignedAt',
  'licenseeSignedAt',
  'issuedByParty',
  'countersignedByParty',
  'revokedAt',
  'revokedReason',
] as const;

/**
 * What changed here (`mine`, since `base`) on top of VeilCore's newer copy (kept-copy.ts is the same for
 * records). Royalties add up, and a revocation stands whoever made it. Where both changed the same
 * thing, VeilCore's stays and `clash` says so.
 */
export const joinAgreement = (
  base: License | undefined,
  mine: License,
  theirs: License,
): { joined: License; clash: boolean } => {
  type Fields = Record<string, unknown>;
  const was = (base ?? {}) as Fields;
  let clash = false;
  const pick = (into: Fields, m: Fields, t: Fields, b: Fields, keys: readonly string[]): void => {
    const alike = (x: Fields, y: Fields) => keys.every((k) => same(x[k], y[k]));
    if (alike(m, b) || alike(m, t)) return;
    if (!alike(t, b)) {
      clash = true;
      return;
    }
    for (const k of keys)
      if (m[k] === undefined) delete into[k];
      else into[k] = m[k];
  };
  const out: Fields = { ...theirs };
  const m = mine as unknown as Fields;
  const t = theirs as unknown as Fields;
  const log = theirs.royaltyLog ?? [];
  const added = (mine.royaltyLog ?? []).filter((e) => !log.some((x) => same(x, e)));
  out.royaltyLog = [...added, ...log].sort((a, b) => b.at - a.at);
  if (mine.state === 'revoked' && theirs.state !== 'revoked') for (const k of STATE) out[k] = m[k] ?? t[k];
  else if (theirs.state !== 'revoked') pick(out, m, t, was, STATE);
  else if (mine.state !== 'revoked' && base && mine.state !== base.state) clash = true;
  const a = mine.onChain;
  const c = theirs.onChain;
  if (a && c && a.inviteId === c.inviteId) {
    const chain: Fields = { ...c };
    const b = (base?.onChain?.inviteId === a.inviteId ? base.onChain : {}) as Fields;
    for (const k of new Set([...Object.keys(a), ...Object.keys(c)]))
      if (c[k as keyof OnChainLicense] === undefined && b[k] === undefined) chain[k] = a[k as keyof OnChainLicense];
      else pick(chain, a as unknown as Fields, c as unknown as Fields, b, [k]);
    out.onChain = chain;
  } else pick(out, m, t, was, ['onChain']);
  const rest = new Set([...Object.keys(m), ...Object.keys(t)]);
  for (const k of [...STATE, 'onChain', 'royaltyLog', 'rev', 'id']) rest.delete(k);
  for (const k of rest) if (k !== 'obligationRegisteredAt' || t[k] === undefined) pick(out, m, t, was, [k]);
  return { joined: out as unknown as License, clash };
};

/** Agreements where a change made here gave way to VeilCore's newer copy: said with the next save. */
const clashes = new Set<string>();
/** What VeilCore sent, with what it doesn't have yet put on top. */
const takeIn = (loaded: readonly License[]): void => {
  const mine = new Map(licenses.filter(unsaved).map((l) => [l.id, l]));
  const next = loaded.map((l: License) => {
    // Back-compat: agreements saved before types existed are license agreements.
    const theirs: License = { ...l, type: l.type ?? 'license' };
    const here = mine.get(l.id);
    mine.delete(l.id);
    // VeilCore took a save of this page's after this read was asked for: that copy is the newer one.
    const saved = known.get(l.id);
    if (saved && savedSinceRead(KEY, l.id)) return here ?? saved;
    const base = isOwnCopy(KEY, l.id) ? theirs : saved;
    known.set(l.id, theirs);
    if (!here) return theirs;
    const { joined, clash } = joinAgreement(base, here, theirs);
    if (clash) clashes.add(l.id);
    return joined;
  });
  for (const l of licenses) if (!next.some((x) => x.id === l.id) && savedSinceRead(KEY, l.id)) mine.set(l.id, l);
  // New ones VeilCore doesn't have yet, and a change to one it no longer has (it says so when sent).
  licenses = [...mine.values(), ...next];
};

const hydrate = async (): Promise<void> => {
  let loaded: License[];
  try {
    loaded = await store.load(KEY, isLicense);
  } catch {
    return; // the registry could not answer now: keep what is shown
  }
  takeIn(loaded);
  notify();
  applyIssuerDeals();
  await convertLegacy();
  void retryPendingObligations();
};
let convertTried = false;

/**
 * Agreements the registry still holds in plain text (saved before sealing) are saved again,
 * sealed (api-store.ts), once per session: a refusal is said, not retried in a loop. Only
 * once the vault key is in a checked backup (CONTRACT.md #23); with no key and nothing
 * sealed anywhere, one is made so it can be backed up.
 */
const convertLegacy = async (): Promise<void> => {
  if (convertTried || !licenses.some((l) => rowStateOf(KEY, l.id) === 'legacy')) return;
  if (!vaultKeyIfAny()) {
    await makeVaultIfSafe();
    return;
  }
  if (vaultNeedsBackup()) return;
  convertTried = true;
  persist();
};
onVaultChange(() => {
  if (vaultKeyIfAny() && !vaultNeedsBackup()) void convertLegacy();
});

/**
 * Agreements this browser can't open (sealed records, CONTRACT.md #11): sealed with a vault
 * key it doesn't have, or emptied by the registry's purge. Only their id is known. Shown as
 * locked, never sent back by a save (api-store.ts), never edited; they can be deleted.
 */
let locked: readonly LockedRow[] = [];
onSealedStateChange(() => {
  // Every load (records' sync included) is a sync: a royalty obligation still pending is
  // sent again (round 4, F4). After the load has been taken in (this is called from inside
  // it), so the record it is about is there to read.
  setTimeout(() => void retryPendingObligations(), 0);
  const now = lockedRowsOf(KEY);
  if (now.length === locked.length && now.every((r, i) => r.id === locked[i].id)) return;
  locked = now;
  notify();
});
export const lockedLicenses = (): readonly LockedRow[] => locked;
export const useLockedLicenses = (): readonly LockedRow[] =>
  useSyncExternalStore(
    subscribe,
    () => locked,
    () => locked,
  );

/**
 * "Use this copy" for an agreement (round 4, F1, as records.ts adoptOlderCopy): the registry
 * sent an older copy than this browser had seen, and this browser has no newer one. The
 * holder takes the registry's copy; from then on it is shown, and changes to it are saved.
 */
export const adoptOlderLicense = (id: string): boolean => {
  const v = takeOlderCopy(KEY, id);
  if (!v || !isLicense(v)) return false;
  const theirs: License = { ...v, type: v.type ?? 'license' };
  known.set(id, theirs);
  licenses = [theirs, ...licenses.filter((l) => l.id !== id)];
  notify();
  return true;
};

/** Delete a locked agreement from VeilCore's registry: the one thing a locked agreement allows. */
export const deleteLockedLicense = async (id: string): Promise<{ ok: true } | { error: string; unanswered?: true }> => {
  if (!locked.some((l) => l.id === id)) return { error: 'that agreement isn’t locked' };
  const out = await deleteLicenses([id]);
  if ('error' in out) return out.unanswered ? { error: out.error, unanswered: true } : { error: out.error };
  // Not removed now: an earlier try whose answer was lost may have deleted it already, and then
  // it is no longer in this holder's set. If that can't be read, nobody knows.
  if (!out.removed.includes(id)) {
    const state = await licenseStateOnRegistry(id);
    if (state === 'unknown') return { error: UNANSWERED_REASON, unanswered: true };
    if (state === 'there') return { error: 'no such agreement under this holder key' };
  }
  await hydrate();
  return { ok: true };
};

/**
 * Load from the registry. Started by the pages that show agreements, not on import:
 * every page used to load agreements, with a holder key minted for the purpose
 * (attack round D).
 */
let started = false;
/** Forget the agreements shown, after this browser stops using a holder key. Saves nothing. */
export const clearLoadedLicenses = (): void => {
  licenses = [];
  known.clear();
  clashes.clear();
  notify();
};

export const startLicenseSync = (): void => {
  // Not on a prove page (round 6, CONTRACT.md #36): it never sends the holder key. Started by
  // the next app page instead.
  if (started || holderRequestsPaused()) return;
  started = true;
  // A change VeilCore hasn't taken is only on this page: sent when signal is back, and the browser
  // asks before the page closes.
  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      if (licenses.some(unsaved)) persist();
    });
    window.addEventListener('beforeunload', (e) => {
      if (licenses.some(unsaved)) e.preventDefault();
    });
  }
  void hydrate();
};

/**
 * Agreements the registry refused because their holder deleted them (code "deleted", another
 * tab or device): removed from this browser too, as the words say (ninth review KH9-7: the words
 * said "removed here too" while the agreement stayed, and every later save sent it again). The
 * refusal is still said, in an agreement's words.
 */
export const withoutDeleted = (
  list: readonly License[],
  result: SaveResult,
): { readonly list: License[]; readonly result: SaveResult } => {
  const gone = new Set(result.refused.filter((r) => r.deleted).map((r) => r.id));
  if (!gone.size) return { list: [...list], result };
  return {
    list: list.filter((l) => !gone.has(l.id)),
    result: {
      ...result,
      refused: result.refused.map((r) => (r.deleted ? { ...r, words: 'app.lic.deletedGone' as const } : r)),
    },
  };
};

/** How often a save is joined and sent again when others get there first, before it waits for the next. */
const OLDER_TRIES = 3;

/**
 * Send what VeilCore doesn't have yet. Taken: this page's copy is built on it from here. An older copy
 * than VeilCore's: read, joined and sent again. Any other refusal is said and VeilCore's copy shown
 * again, rather than left looking saved (attack round 11). Rows held for the backup are refused the
 * same way (round 3, L3): the pages don't offer a change before the backup is checked. Offline, or
 * still on its way: it stays on this page, and goes with the next save or when signal is back.
 */
const persist = (tries = 0): void => {
  const sent = new Map(licenses.map((l) => [l.id, l]));
  void store.save(KEY, licenses).then(async (saved) => {
    for (const id of saved.accepted ?? []) {
      const l = sent.get(id);
      if (!l) continue;
      const rev = saved.revs?.[id] ?? 0;
      known.set(id, { ...l, rev });
      licenses = licenses.map((x) => (x.id === id ? { ...x, rev } : x));
    }
    const { list, result } = withoutDeleted(licenses, saved);
    if (list.length !== licenses.length) {
      licenses = list;
      notify();
    }
    const older = new Set(result.refused.filter((r) => r.words === OLDER_COPY_WORDS).map((r) => r.id));
    if (older.size && tries < OLDER_TRIES) {
      const others = result.refused.filter((r) => !older.has(r.id));
      if (others.length) reportSave('agreements', { ...result, refused: others });
      await hydrate();
      if (licenses.some(unsaved) || clashes.size) persist(tries + 1);
      return;
    }
    const held = result.held ?? [];
    const no = [
      // Still waiting on this page after the tries above: not lost, so not said to be.
      ...result.refused.filter((r) => !older.has(r.id)),
      ...held.map((id) => ({ id, reason: BACKUP_FIRST_REASON, words: 'app.sealed.refuse.backupFirst' as const })),
      ...[...clashes].map((id) => ({ id, reason: enT.t(OLDER_COPY_WORDS), words: OLDER_COPY_WORDS })),
    ];
    clashes.clear();
    reportSave('agreements', { ...result, ok: result.ok && no.length === 0, refused: no });
    if (result.offline || no.length === 0) return;
    // Refused as sent: VeilCore's copy is shown again. A change made since stays, to be sent.
    const all = no.some((r) => r.id === '*') ? new Set(result.pending ?? []) : new Set<string>();
    for (const r of no) all.add(r.id);
    licenses = licenses.flatMap((l) => {
      if (!all.has(l.id) || l !== sent.get(l.id)) return [l];
      const was = known.get(l.id);
      return was ? [was] : [];
    });
    notify();
    await hydrate();
  });
  notify();
};
onRowsFree(KEY, () => persist());

/**
 * Whether a change to agreements has to wait for a checked backup (round 3, L1, L3): the key
 * that would lock it isn't in one yet, or there's no key here yet. The pages show the backup
 * prompt in place of the change; every change below refuses until then.
 */
export const agreementsWaitForBackup = (): boolean => !vaultKeyIfAny() || vaultNeedsBackup();
export const useAgreementsWaitForBackup = (): boolean => {
  useVaultNeedsBackup();
  return agreementsWaitForBackup();
};

/** Thrown by a change made before the backup is checked (the pages don't offer one). */
export class BackupFirstError extends Error {}
const refuseBeforeBackup = (): void => {
  if (agreementsWaitForBackup()) throw new BackupFirstError(enT.t('app.sealed.backupFirstAction'));
};

// 128 random bits: a guessable id could be stored first by someone else, and the
// holder's save of it would then be refused.
const genId = (): string =>
  'LIC-' +
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();

/** The true, current status — computes expiry from the terms so state is never stale. */
export const effectiveState = (l: License): LicenseState => {
  if (l.state === 'active' && l.terms?.endDate && Date.parse(l.terms.endDate) < Date.now()) return 'expired';
  return l.state;
};

export type NewLicenseInput = {
  type: AgreementType;
  recordId: string;
  recordFingerprint: string;
  dnaFingerprint?: string;
  terms: LicenseTerms;
  agreementFingerprint: string;
  agreementSalt?: string;
};

export const AGREEMENT_FINGERPRINT_V2 = 'veilcore/agreement/v2';

/**
 * The agreement fingerprint: SHA-256 over the canonical form of the type, the terms, the
 * record's fingerprint and a random salt (attack round D).
 *
 * It used to be the commit circuit over JSON.stringify of the same three things, with no
 * salt. The public face of a license shows the fingerprint, the record and the type, and
 * the remaining terms are few and guessable (licensee, territory, a royalty percentage),
 * so the private terms came back from about 700 guesses. JSON.stringify also follows key
 * order, so the same terms could fingerprint differently. The salt is kept with the
 * license and disclosed only with the full terms, which is what anyone recomputing it
 * needs.
 *
 * Checked before changing it: this value does not reach the Midnight contract (the
 * contract's license commitment is licenseCommit(secret, record), made from the
 * licensee's own secret) nor the record format (an envelope's Terms.termsHash is not
 * filled from it). The registry stores it as an opaque obligation id. Agreements made
 * before keep the fingerprint they were made with.
 */
export const sealAgreement = async (
  type: AgreementType,
  terms: LicenseTerms,
  recordFingerprint: string,
  salt: string = newNonce(),
): Promise<{ agreementFingerprint: string; agreementSalt: string }> => {
  // Unset optional terms are omitted, which is what canonicalisation requires of an
  // absent value (it refuses undefined rather than guess between absent and null).
  const definedTerms = JSON.parse(JSON.stringify(terms)) as Record<string, unknown>;
  const payload = canonicalise({
    v: AGREEMENT_FINGERPRINT_V2,
    type,
    terms: definedTerms,
    record: recordFingerprint,
    salt,
  });
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
  const agreementFingerprint = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return { agreementFingerprint, agreementSalt: salt };
};

/**
 * No agreement is made from, or changed for, a record kept on this device only
 * (docs/device-only-records.md): an agreement's terms go to the registry (locked), and for a
 * royalty on offspring the record's proof code is tied to it there. Checked here, for every
 * caller, by the record's id in this browser's own store.
 */
const refuseForDeviceOnly = (recordId: string | undefined): void => {
  if (recordId && keptOnDeviceOnly(recordId)) throw new Error(enT.t('app.doc.local.staysHere'));
};

export const createLicense = (input: NewLicenseInput): License => {
  refuseForDeviceOnly(input.recordId);
  refuseBeforeBackup();
  const lic: License = { id: genId(), state: 'draft', createdAt: Date.now(), royaltyLog: [], ...input };
  licenses = [lic, ...licenses];
  persist();
  return lic;
};

const update = (id: string, patch: (l: License) => License): License | undefined => {
  refuseForDeviceOnly(licenses.find((l) => l.id === id)?.recordId);
  refuseBeforeBackup();
  let out: License | undefined;
  licenses = licenses.map((l) => {
    if (l.id !== id) return l;
    out = patch(l);
    return out;
  });
  if (out) persist();
  return out;
};

/** Breeder signs and issues → awaiting counter-signature. */
export const issueLicense = async (id: string): Promise<License | undefined> => {
  const party = await holderPartyId();
  return update(id, (l) => ({ ...l, state: 'sent', breederSignedAt: Date.now(), issuedByParty: party }));
};

/**
 * Whether two different parties are on record as having acted on this agreement.
 *
 * Nothing here is a cryptographic signature, and the counter-sign page can only load an
 * agreement from the issuer's own registry set, so in this app it is always the issuer
 * who presses "counter-sign" (attack round D). "Both parties have signed" is shown only
 * when the issue and the counter-signature came from two different holder keys, which
 * this version cannot produce; until counter-signing goes through the registry with the
 * other party's own key, an active agreement says it was marked active by the issuer.
 */
export const signedByTwoParties = (l: License): boolean =>
  Boolean(l.issuedByParty && l.countersignedByParty && l.issuedByParty !== l.countersignedByParty);

/** Whether this browser is the one that issued the agreement. */
export const isIssuer = async (l: License): Promise<boolean> =>
  !l.issuedByParty || l.issuedByParty === (await holderPartyId());

/**
 * Licensee counter-signs → Active only when both signatures exist.
 *
 * An agreement carrying an offspring royalty creates a heritable obligation at this
 * moment, using the agreement fingerprint as the commitment. The obligation is a
 * consequence of the agreement rather than a separate thing to remember — nobody
 * should have to attach one by hand.
 */
export const countersignLicense = async (id: string): Promise<License | undefined> => {
  const party = await holderPartyId();
  const out = update(id, (l) => {
    const state: LicenseState = l.breederSignedAt ? 'active' : l.state;
    return {
      ...l,
      licenseeSignedAt: Date.now(),
      countersignedByParty: party,
      state,
      // Pending until the registry confirms it (round 4, F4): it used to be sent once, its
      // answer ignored and never retried, so one dropped request left an active royalty
      // license that the public lineage check called clean, for good.
      ...(state === 'active' && createsHeritableObligation(l.type, l.terms) ? { obligationPending: true } : {}),
    };
  });
  if (out?.obligationPending) return (await registerObligation(out.id)) ?? out;
  return out;
};

/** The obligation's answer that says it is registered already (an earlier send arrived). */
const ALREADY_IN_FORCE = /already in force/;
const registering = new Set<string>();

/**
 * Send an agreement's royalty obligation (POST /lineage/obligations) and wait for the
 * registry's answer (round 4, F4). Confirmed (or already in force: an earlier send arrived and
 * its answer was lost), the agreement is marked registered and saved; otherwise it stays
 * pending and is sent again on the next sync. Under a per-record beneficiary id made from the
 * vault key (round 3, P5), never the holder's party id, so the registry's obligations don't
 * link one holder's licenses. Returns the agreement as it is now.
 */
const registerObligation = async (id: string): Promise<License | undefined> => {
  const l = licenses.find((x) => x.id === id);
  if (!l?.obligationPending || l.state !== 'active' || registering.has(id)) return l;
  // The record's fingerprint, as countersigning used: wait for the record to load.
  const rec = getRecord(l.recordId);
  if (!rec) return l;
  registering.add(id);
  try {
    const beneficiary = await beneficiaryId(rec.recordFingerprint).catch(() => undefined);
    const answer = await encumberWithAnswer(rec.recordFingerprint, l.agreementFingerprint, beneficiary);
    const confirmed = answer.ok || ALREADY_IN_FORCE.test(answer.error);
    if (!confirmed) return licenses.find((x) => x.id === id);
    // A change through the same path as any other: sealed, with its rev, and refused as an
    // older copy if another tab changed it meanwhile (that tab then retries).
    if (agreementsWaitForBackup()) return licenses.find((x) => x.id === id);
    return update(id, (x) => {
      const { obligationPending: _p, ...rest } = x;
      void _p;
      return { ...rest, obligationRegisteredAt: Date.now() };
    });
  } finally {
    registering.delete(id);
  }
};

/** Send every royalty obligation still pending (round 4, F4): on each sync, one at a time. */
let retrying: Promise<void> | null = null;
const retryPendingObligations = (): Promise<void> => {
  if (retrying) return retrying;
  const pending = licenses.filter((l) => l.obligationPending && l.state === 'active').map((l) => l.id);
  if (pending.length === 0) return Promise.resolve();
  retrying = (async () => {
    for (const id of pending) await registerObligation(id);
  })().finally(() => {
    retrying = null;
  });
  return retrying;
};

/** Whether an agreement's royalty on offspring is still waiting for the registry (round 4, F4). */
export const royaltyProtectionPending = (l: License): boolean => l.obligationPending === true && l.state === 'active';

/** Revoking an agreement discharges the obligation it created. */
export const revokeLicense = (id: string, reason: string): License | undefined => {
  const before = licenses.find((l) => l.id === id);
  const out = update(id, (l) => ({ ...l, state: 'revoked', revokedAt: Date.now(), revokedReason: reason }));
  if (before && createsHeritableObligation(before.type, before.terms)) {
    const rec = getRecord(before.recordId);
    if (rec) void dischargeRecord(rec.recordFingerprint, before.agreementFingerprint);
  }
  return out;
};

/** Record a step of the real license on chain (the issuer's side). */
export const setOnChain = (
  id: string,
  change: (c: OnChainLicense | undefined) => OnChainLicense,
): License | undefined =>
  update(id, (l) => {
    const onChain = change(l.onChain);
    // Live on chain: the agreement is active, signed by two parties' own keys on chain.
    if ((onChain.revokeTx || onChain.goneSeenAt) && l.state !== 'revoked')
      return {
        ...l,
        onChain,
        state: 'revoked',
        revokedAt: onChain.revokedAt ?? Date.now(),
        revokedReason: l.revokedReason ?? 'Revoked on chain',
      };
    if ((onChain.activateTx || onChain.activeSeenAt) && !onChain.revokeTx && l.state !== 'active')
      return { ...l, onChain, state: 'active', licenseeSignedAt: onChain.activatedAt ?? Date.now() };
    if ((onChain.issueTx || onChain.issueSeenAt) && l.state === 'draft')
      return { ...l, onChain, state: 'sent', breederSignedAt: onChain.issuedAt ?? Date.now() };
    return { ...l, onChain };
  });

/** Start over with a new link: only before anything was issued on chain. */
export const clearOnChain = (id: string): License | undefined =>
  update(id, (l) => {
    if (l.onChain?.issueTx || l.onChain?.issueSeenAt) throw new Error('Already issued on chain: cancel it instead.');
    const { onChain: _gone, ...rest } = l;
    return { ...rest, state: 'draft' };
  });

/** Renewal/amendment: supersede rather than mutate a signed license. */
export const renewLicense = (
  id: string,
  terms: LicenseTerms,
  agreementFingerprint: string,
  agreementSalt?: string,
): License | undefined => {
  const prev = licenses.find((l) => l.id === id);
  if (!prev) return undefined;
  const next = createLicense({
    type: prev.type,
    recordId: prev.recordId,
    recordFingerprint: prev.recordFingerprint,
    dnaFingerprint: prev.dnaFingerprint,
    terms,
    agreementFingerprint,
    ...(agreementSalt ? { agreementSalt } : {}),
  });
  return update(next.id, (l) => ({ ...l, supersedesId: id }));
};

export const addRoyalty = (id: string, input: number, amountOwed: number, note: string): License | undefined =>
  update(id, (l) => ({ ...l, royaltyLog: [{ at: Date.now(), input, amountOwed, note }, ...l.royaltyLog] }));

export const getLicense = (id: string): License | undefined => licenses.find((l) => l.id === id);
export const allLicenses = (): License[] => licenses;
export const licensesForRecord = (recordId: string): License[] => licenses.filter((l) => l.recordId === recordId);
export const activeLicenseCount = (recordId: string): number =>
  licenses.filter((l) => l.recordId === recordId && effectiveState(l) === 'active').length;

const subscribe = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useLicenses = (): License[] => useSyncExternalStore(subscribe, () => licenses);

/** The deal value a royalty report represents: reported sales (percent) or units × fee (flat). */
export const dealValueOf = (l: License, input: number): number =>
  l.terms?.royaltyType === 'percent' ? input : input * (Number(l.terms?.royaltyAmount) || 0);

// display helpers: each in the reader's language (English by default, for the tests and files)
export const rightsLabel = (r: Rights, tr: Translator = enT): string => labelOr(tr, `app.lic.rights.${r}`, r);
export const stateLabel = (s: LicenseState, tr: Translator = enT): string => tr.t(`app.lic.state.${s}` as AppKey);
export const RIGHTS_LABEL = Object.fromEntries(
  [...new Set(Object.values(RIGHTS_FOR).flat())].map((r) => [r, rightsLabel(r)]),
) as Record<Rights, string>;
export const STATE_LABEL: Record<LicenseState, string> = {
  draft: stateLabel('draft'),
  sent: stateLabel('sent'),
  active: stateLabel('active'),
  expired: stateLabel('expired'),
  revoked: stateLabel('revoked'),
};

// ---- agreement types ----
export const agreementType = (l: License): AgreementType => l.type ?? 'license';

/**
 * Whether an agreement creates an obligation that descendants inherit.
 *
 * A license with no offspring royalty is commercial but binds only the signatories — nothing rides down the lineage. An
 * obligation is heritable exactly when it attaches to offspring, whatever the
 * agreement is called.
 */
export const createsHeritableObligation = (type: AgreementType, terms?: LicenseTerms): boolean =>
  hasOffspringRoyalty(terms);

export const agreementLabel = (t: AgreementType, tr: Translator = enT): string => labelOr(tr, `app.lic.type.${t}`, t);
export const agreementTagline = (t: AgreementType, tr: Translator = enT): string =>
  tr.t(`app.lic.tagline.${t}` as AppKey);
export const AGREEMENT_LABEL: Record<AgreementType, string> = {
  license: agreementLabel('license'),
  'lab-transfer': agreementLabel('lab-transfer'),
  'breeder-share': agreementLabel('breeder-share'),
};

/** The verb-y action label surfaced on the record page and dashboard card. */
export const AGREEMENT_ACTION: Record<AgreementType, string> = {
  license: enT.t('app.lic.action.license'),
  'lab-transfer': enT.t('app.lic.action.lab-transfer'),
  'breeder-share': enT.t('app.lic.action.breeder-share'),
};

export const AGREEMENT_TAGLINE: Record<AgreementType, string> = {
  license: agreementTagline('license'),
  'lab-transfer': agreementTagline('lab-transfer'),
  'breeder-share': agreementTagline('breeder-share'),
};

export const labPurposeLabel = (p: LabPurpose, tr: Translator = enT): string => labelOr(tr, `app.lic.purpose.${p}`, p);
export const LAB_PURPOSE_LABEL: Record<LabPurpose, string> = {
  'tissue-culture': labPurposeLabel('tissue-culture'),
  propagation: labPurposeLabel('propagation'),
  'dna-testing': labPurposeLabel('dna-testing'),
  storage: labPurposeLabel('storage'),
};

/** What to call the counterparty for a given agreement type. */
export const counterpartyLabel = (type: AgreementType, tr: Translator = enT): string =>
  tr.t(
    type === 'lab-transfer'
      ? 'app.lic.who.lab'
      : type === 'breeder-share'
        ? 'app.lic.who.breeder'
        : 'app.lic.who.licensee',
  );

/** The royalty on offspring in words: old terms as they always read, new ones with their rule and term. */
const offspringWords = (t: LicenseTerms, tr: Translator): string => {
  const o = offspringOf(t);
  if (!o) return tr.t('app.lic.none');
  if (!t.offspring) return tr.t('app.lic.row.offspringValue', { pct: String(t.offspringRoyaltyPct) });
  const rule = ruleText(o.rule, currencyOf(t), tr, isControlledTerms(t));
  return o.years
    ? tr.t('app.roy.row.for', { rule, n: tr.tp('app.roy.years', o.years) })
    : o.generations
      ? tr.t('app.roy.row.for', { rule, n: tr.tp('app.roy.generations', o.generations) })
      : rule;
};

/** The money terms only new agreements carry: none of these rows shows on an old one. */
const royaltyRows = (t: LicenseTerms, tr: Translator): { k: string; v: string }[] => {
  const rows: { k: string; v: string }[] = [];
  const r = ruleOf(t);
  if (r?.kind === 'per-unit' && r.unitDefinition) rows.push({ k: tr.t('app.roy.row.counts'), v: r.unitDefinition });
  // The farmers'-rights line as sealed (royalty-terms.ts withFarmersRights); never added to older terms.
  if (t.farmersRights) rows.push({ k: tr.t('app.roy.row.farmersRights'), v: t.farmersRights });
  if (t.currency) rows.push({ k: tr.t('app.roy.row.currency'), v: t.currency });
  if (t.yearlyMinimum)
    rows.push({ k: tr.t('app.roy.row.minimum'), v: formatMoney(t.yearlyMinimum, currencyOf(t), tr.locale) });
  const s = scheduleOf(t);
  if (s)
    rows.push(
      {
        k: tr.t('app.roy.row.reporting'),
        v: tr.t('app.roy.row.reportingValue', {
          every: periodLabel(s.every, tr),
          n: tr.tp('app.roy.days', s.reportDueDays),
        }),
      },
      {
        k: tr.t('app.roy.row.payment'),
        v: tr.t('app.roy.row.paymentValue', { n: tr.tp('app.roy.days', s.paymentDueDays) }),
      },
    );
  if (t.bankFees) rows.push({ k: tr.t('app.roy.row.fees'), v: labelOr(tr, `app.roy.fees.${t.bankFees}`, t.bankFees) });
  if (t.fxSource) rows.push({ k: tr.t('app.roy.row.fx'), v: t.fxSource });
  if (t.recordsYears)
    rows.push({
      k: tr.t('app.roy.row.records'),
      v: tr.t('app.roy.row.recordsValue', {
        years: tr.tp('app.roy.years', t.recordsYears),
        days: tr.tp('app.roy.days', t.checkNoticeDays ?? 0),
      }),
    });
  if (t.governingLaw) rows.push({ k: tr.t('app.roy.row.law'), v: t.governingLaw });
  if (t.disputes) rows.push({ k: tr.t('app.roy.row.disputes'), v: t.disputes });
  if (t.licensor) rows.push({ k: tr.t('app.roy.row.licensor'), v: t.licensor });
  return rows;
};

/** A royalty's basis in words ('per unit sold'); anything else as it was saved. */
export const basisLabel = (b: string | undefined, tr: Translator = enT): string =>
  b !== undefined && ALL_BASES.includes(b)
    ? tr.t(`app.lic.basis.${b}` as AppKey)
    : b
      ? tr.t('app.lic.other', { value: b })
      : '';

/**
 * The plain-language term rows for an agreement, computed once and reused by the
 * breeder's detail view and the counterparty's counter-sign page so both always agree.
 * Labels in the reader's language; the values as the parties wrote them.
 */
export const agreementRows = (l: License, reader: Translator = enT): { k: string; v: string }[] => {
  const t = l.terms ?? {};
  // In the words of what the record is about: an animal's offspring, a strain's derived strains.
  const tr = forKind(reader, subjectOf(t));
  const type = agreementType(l);
  const yesNo = (b?: boolean): string => tr.t(b ? 'app.lic.yes' : 'app.lic.no');
  const term = tr.t('app.lic.row.termValue', { from: t.startDate ?? '', to: t.endDate ?? '' });
  const rows: { k: string; v: string }[] = [{ k: counterpartyLabel(type, tr), v: t.licensee || '—' }];

  if (type === 'license') {
    rows.push(
      { k: tr.t('app.lic.row.rights'), v: rightsLabel(t.rights, tr) },
      { k: tr.t('app.lic.row.territory'), v: t.territory || '—' },
      { k: tr.t('app.lic.row.term'), v: term },
      {
        k: tr.t('app.lic.row.royalty'),
        v: isNewTerms(t)
          ? ruleText(ruleOf(t)!, currencyOf(t), tr, isControlledTerms(t))
          : t.royaltyType === 'percent'
            ? `${t.royaltyAmount || '—'}% ${basisLabel(t.unitBasis, tr)}`
            : `${formatMoney(t.royaltyAmount || '0', currencyOf(t), tr.locale)} ${basisLabel(t.unitBasis, tr)}`,
      },
      // Shown explicitly because it is the one term that binds beyond the signatories:
      // it carries to descendants declared from the record, so a counter-signer has to see it.
      { k: tr.t('app.lic.row.offspring'), v: offspringWords(t, tr) },
      { k: tr.t('app.lic.row.exclusivity'), v: tr.t(t.exclusive ? 'app.lic.exclusive' : 'app.lic.nonExclusive') },
      { k: tr.t('app.lic.row.sublicensing'), v: tr.t(t.sublicensable ? 'app.lic.allowed' : 'app.lic.notAllowed') },
      ...royaltyRows(t, tr),
    );
  } else if (type === 'lab-transfer') {
    rows.push(
      { k: tr.t('app.lic.row.purpose'), v: labPurposeLabel(t.labPurpose ?? 'tissue-culture', tr) },
      {
        k: tr.t('app.lic.row.beyondPurpose'),
        v: tr.t(t.noPropagationBeyondPurpose ? 'app.lic.notPermitted' : 'app.lic.permitted'),
      },
      {
        k: tr.t('app.lic.row.onCompletion'),
        v: tr.t(t.onCompletion === 'destroy' ? 'app.lic.destroy' : 'app.lic.return'),
      },
      { k: tr.t('app.lic.row.confidentiality'), v: yesNo(t.confidentiality) },
      { k: tr.t('app.lic.row.term'), v: term },
    );
  } else {
    const offspring = offspringOf(t);
    rows.push(
      { k: tr.t('app.lic.row.mayBreed'), v: yesNo(t.mayBreed) },
      { k: tr.t('app.lic.row.mayDistribute'), v: yesNo(t.mayDistribute) },
      { k: tr.t('app.lic.row.attribution'), v: yesNo(t.attributionRequired) },
      {
        k: tr.t('app.lic.row.offspring'),
        v: !offspring ? tr.t('app.lic.none') : t.offspring ? offspringWords(t, tr) : `${t.offspringRoyaltyPct}%`,
      },
    );
    rows.push({ k: tr.t('app.lic.row.term'), v: term });
    if (offspring) rows.push(...royaltyRows(t, tr));
  }

  if (t.extraTerms) rows.push({ k: tr.t('app.lic.row.extra'), v: t.extraTerms });
  return rows;
};

// ---- the issuer's deal keys, in the backup file (review round 3, L5) ----
// A real license's onChain part holds the issuer's secret key for the deal's channel
// (partySecret). The license itself is kept sealed at the registry, so a registry that lost
// or withheld the row would take the channel with it. So the backup file carries each one too,
// and a restore puts it back on its license when that license is there (now or once it loads).

const DEALS_KEY = 'veilcore.issuer-deals.v1';
const HEX64_RE = /^[0-9a-f]{64}$/;

const isDealEntry = (v: unknown): v is OnChainLicense =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as OnChainLicense).inviteId === 'string' &&
  typeof (v as OnChainLicense).partySecret === 'string' &&
  HEX64_RE.test((v as OnChainLicense).partySecret!);

const storedDeals = (): Record<string, OnChainLicense> => {
  try {
    const raw = localStorage.getItem(DEALS_KEY);
    const v: unknown = raw ? JSON.parse(raw) : {};
    return typeof v === 'object' && v !== null
      ? (Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, d]) => isDealEntry(d))) as Record<
          string,
          OnChainLicense
        >)
      : {};
  } catch {
    return {};
  }
};

/** What goes in the backup file: every license's deal keys this browser has, by license id. */
export const issuerDealsForBackup = (): Record<string, OnChainLicense> => {
  const out = { ...storedDeals() };
  for (const l of licenses) if (l.onChain && isDealEntry(l.onChain)) out[l.id] = l.onChain;
  return out;
};

/** Licenses whose deal keys a backup file doesn't hold (or holds different ones). */
export const issuerDealsMissingFrom = (fromFile: unknown): string[] => {
  const file = typeof fromFile === 'object' && fromFile !== null ? (fromFile as Record<string, unknown>) : {};
  return licenses
    .filter((l) => l.onChain?.partySecret)
    .filter((l) => {
      const f = file[l.id];
      return !isDealEntry(f) || f.partySecret !== l.onChain!.partySecret;
    })
    .map((l) => l.id);
};

/** A license that has lost its deal keys gets them back from what a restore kept. */
const applyIssuerDeals = (): void => {
  const kept = storedDeals();
  for (const l of licenses) {
    const d = kept[l.id];
    if (!d || l.onChain?.partySecret) continue;
    // Only the key goes back onto a license that still has its chain state (the file's copy of the
    // rest may be older); a license with none takes the file's whole copy (review round 3, N4).
    const next = l.onChain
      ? l.onChain.inviteId === d.inviteId
        ? { ...l.onChain, partySecret: d.partySecret }
        : undefined
      : d;
    if (!next) continue;
    try {
      update(l.id, (x) => ({ ...x, onChain: next }));
    } catch {
      // Saving is held until the vault is backed up: kept here, tried again on the next load.
    }
  }
};

// Which licenses' deal keys a checked backup holds (review round 3, N5): a new key prompts a new backup.
const DEALS_BACKED_UP = 'veilcore.issuer-deals-backed-up.v1';
const backedUpDeals = (key = DEALS_BACKED_UP): Record<string, string> => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
    return typeof v === 'object' && v !== null ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
};

// The same, for the account copy (account-copy.ts): kept apart so it can go when the copy does
// (security review S1) without touching what a checked file holds.
const DEALS_BACKED_UP_COPY = 'veilcore.issuer-deals-backed-up.copy.v1';

/** Backup check: remember which deal keys the checked file (or, `via: 'copy'`, the account copy) holds. */
export const markIssuerDealsBackedUp = (fromFile: unknown, via?: 'copy'): void => {
  const file = typeof fromFile === 'object' && fromFile !== null ? (fromFile as Record<string, unknown>) : {};
  const key = via === 'copy' ? DEALS_BACKED_UP_COPY : DEALS_BACKED_UP;
  const marks = backedUpDeals(key);
  for (const [id, d] of Object.entries(file)) if (isDealEntry(d)) marks[id] = d.partySecret!;
  try {
    localStorage.setItem(key, JSON.stringify(marks));
  } catch {
    /* private window */
  }
};

/** The account copy is gone (S1): the deal keys only it held ask for a backup again. */
export const clearIssuerDealsCopyMarks = (): void => {
  try {
    localStorage.removeItem(DEALS_BACKED_UP_COPY);
  } catch {
    /* nothing kept */
  }
};

/**
 * Licenses given whose deal keys (issuerDealsForBackup: kept here, or loaded) no checked backup
 * holds, by license id. Read from storage as well as memory, so a page that never loaded the
 * licenses still counts them.
 */
export const issuerDealsNotBackedUp = (): string[] => {
  const file = backedUpDeals();
  const copy = backedUpDeals(DEALS_BACKED_UP_COPY);
  return Object.entries(issuerDealsForBackup())
    .filter(([id, d]) => !!d.partySecret && file[id] !== d.partySecret && copy[id] !== d.partySecret)
    .map(([id]) => id);
};

/** Whether a checked backup (a file or the account copy) holds this license's current deal key. */
export const issuerDealBackedUp = (l: License): boolean =>
  !l.onChain?.partySecret ||
  backedUpDeals()[l.id] === l.onChain.partySecret ||
  backedUpDeals(DEALS_BACKED_UP_COPY)[l.id] === l.onChain.partySecret;

/** Restore: keep the file's deal keys (never replacing any already here), then put them back. */
export const mergeIssuerDeals = (fromFile: unknown): number => {
  const file = typeof fromFile === 'object' && fromFile !== null ? (fromFile as Record<string, unknown>) : {};
  const kept = storedDeals();
  let added = 0;
  for (const [id, d] of Object.entries(file)) {
    if (isDealEntry(d) && !kept[id]) {
      kept[id] = d;
      added++;
    }
  }
  try {
    localStorage.setItem(DEALS_KEY, JSON.stringify(kept));
  } catch {
    /* a private window: applied below for this tab */
  }
  applyIssuerDeals();
  return added;
};

// ---- licenses this issuer revoked (our own check, 1 Dec 2026, gap 4) ----
// The contract keeps no record of a revocation: revokeLicense deletes the entry, so the same
// commitment could be issued again, or approved as a hand-on's new holder, and the old license
// secret would then work again. The CLI refuses both from its private state (revokedLicenses,
// contract/src/witnesses.ts); this is the same rule for the site. Kept in this browser only, and
// in the backup file (backup.ts revokedLicenses), never sent to the registry. A revoked license's
// own row (sealed at the registry) says so too, and is read as well.

const REVOKED_KEY = 'veilcore.issuer-revoked.v1';

const revokedHere = (): string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(REVOKED_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && HEX64_RE.test(x)) : [];
  } catch {
    return [];
  }
};

const keepRevoked = (list: readonly string[]): void => {
  try {
    localStorage.setItem(REVOKED_KEY, JSON.stringify([...new Set(list)].sort()));
  } catch {
    /* a private window: the license's own row still says it was revoked */
  }
};

/** An agreement's chain state that says its license was revoked or cancelled. */
const endedOnChain = (oc: OnChainLicense | undefined): string | undefined =>
  oc?.commitment && (oc.revokeTx || oc.goneSeenAt || oc.revokedAt) ? oc.commitment.toLowerCase() : undefined;

/**
 * Remember a license commitment as revoked by this issuer. Called before the revocation is sent,
 * as the CLI does: even a revocation whose answer is lost is never undone from here.
 */
export const rememberRevokedLicense = (commitment: string): void => {
  const c = commitment.toLowerCase();
  if (!HEX64_RE.test(c)) return;
  const now = revokedHere();
  if (!now.includes(c)) keepRevoked([...now, c]);
};

/** Every license commitment this issuer revoked: kept here, on its agreements, or from a restored file. */
export const revokedLicensesForBackup = (): string[] => {
  const out = new Set(revokedHere());
  for (const l of licenses) {
    const c = endedOnChain(l.onChain);
    if (c) out.add(c);
  }
  for (const d of Object.values(storedDeals())) {
    const c = endedOnChain(d);
    if (c) out.add(c);
  }
  return [...out].sort();
};

/** Whether this issuer revoked this license commitment before: it is never issued or approved again. */
export const revokedBefore = (commitment: string | undefined): boolean =>
  !!commitment && revokedLicensesForBackup().includes(commitment.toLowerCase());

/** Thrown when an issue or a hand-on approval names a license commitment this issuer revoked. */
export class RevokedBeforeError extends Error {}

/** Refuse a commitment this issuer revoked before. Nothing is sent. */
export const refuseRevokedBefore = (commitment: string, words: string): void => {
  if (revokedBefore(commitment)) throw new RevokedBeforeError(words);
};

/**
 * The revoked commitments a backup file holds: its `revokedLicenses`, and those its own deal
 * entries (`issuerDeals`) show revoked or gone. A file made before `revokedLicenses` existed
 * still holds the licenses that ended before then, in their deal entries.
 */
const revokedInFile = (list: unknown, deals: unknown): Set<string> => {
  const out = new Set(
    Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string').map((x) => x.toLowerCase()) : [],
  );
  if (typeof deals === 'object' && deals !== null)
    for (const d of Object.values(deals as Record<string, unknown>)) {
      const c = isDealEntry(d) ? endedOnChain(d) : undefined;
      if (c) out.add(c);
    }
  return out;
};

/** Revoked commitments kept here that a backup file doesn't hold (its list or its deal entries). */
export const revokedLicensesMissingFrom = (fromFile: unknown, fileDeals?: unknown): string[] => {
  const file = revokedInFile(fromFile, fileDeals);
  return revokedLicensesForBackup().filter((c) => !file.has(c));
};

/** Restore: add the file's revoked commitments (its list and its deal entries) to the ones kept here, never removing one. */
export const mergeRevokedLicenses = (fromFile: unknown, fileDeals?: unknown): number => {
  const now = revokedHere();
  const add = [...revokedInFile(fromFile, fileDeals)].filter((x) => HEX64_RE.test(x) && !now.includes(x));
  if (add.length) keepRevoked([...now, ...add]);
  return new Set(add).size;
};
